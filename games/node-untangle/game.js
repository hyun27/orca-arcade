/* Node Untangle - original planar graph untangling puzzle. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    view: 640,           // SVG 좌표계 한 변
    padding: 34,         // 점이 판 가장자리에 붙지 않도록 두는 여백
    nodeRadius: 15,
    hitRadius: 34,       // 손가락으로도 잡히도록 점보다 넓게 잡는다
    clearance: 17,       // 선이 남의 점에 이보다 가까우면 겹친 것으로 본다 (점 반지름 + 테두리)
    scrambleRadius: 262,
    spacing: 0.6,        // 기준 배치에서 점 사이 최소 간격 (고르게 폈을 때 간격 대비)
    spacingDecay: 0.98,  // 자리를 못 찾을 때마다 간격을 줄이는 비율
    minCrossRatio: 0.5,  // 시작 교차 수 하한 = 점 수 × 비율
    shuffleTries: 40,
    keyStep: 16,
    moveThreshold: 3,    // 이보다 적게 끌면 이동으로 세지 않는다
    edgeWidth: 4,
    crossedWidth: 7,
    clearDelay: 900,     // 풀린 그래프를 보여준 뒤 결과를 띄우기까지의 시간(ms)
  };
  // 단계별 점 개수와 점당 선 밀도. 마지막 항목 이후로는 같은 크기의 새 그래프가 이어진다.
  const STAGES = [
    { nodes: 6, density: 1.5 },
    { nodes: 7, density: 1.6 },
    { nodes: 8, density: 1.6 },
    { nodes: 10, density: 1.6 },
    { nodes: 12, density: 1.65 },
    { nodes: 14, density: 1.7 },
    { nodes: 16, density: 1.75 },
    { nodes: 18, density: 1.8 },
    { nodes: 20, density: 1.85 },
  ];
  const KEYS = { best: 'orcaArcade.nodeUntangle.best', muted: 'orcaArcade.muted' };
  const PALETTE = {
    ink: '#141414', card: '#fffdf8', dot: '#ddd5c5',
    crossed: '#d93b2b', clean: '#141414', solved: '#166534',
    nodeFree: '#166534', nodeTangled: '#fffdf8', nodeActive: '#f5b82e',
  };

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
  };

  /* ===== 3. 기하 (DOM 비의존) ===== */
  const Geometry = {
    side: (a, b, p) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)),
    distance: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    toSegment(p, a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = dx * dx + dy * dy;
      const t = len ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
      return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    },
    // 두 선이 가로지르거나, 한 선이 다른 선의 끝점 위를 지나면 교차다.
    // 뒤 조건이 없으면 점을 한 줄로 포개 놓는 것만으로 퍼즐이 풀려 버린다.
    conflict(points, [a, b], [c, d]) {
      const [A, B, C, D] = [points[a], points[b], points[c], points[d]];
      const touches = (i, from, to) => Geometry.toSegment(points[i], from, to) < CONFIG.clearance;
      if (c !== a && c !== b && touches(c, A, B)) return true;
      if (d !== a && d !== b && touches(d, A, B)) return true;
      if (a !== c && a !== d && touches(a, C, D)) return true;
      if (b !== c && b !== d && touches(b, C, D)) return true;
      if (a === c || a === d || b === c || b === d) return false;
      return Geometry.side(A, B, C) !== Geometry.side(A, B, D)
        && Geometry.side(C, D, A) !== Geometry.side(C, D, B);
    },
    // 교차 쌍의 수와, 교차에 걸린 선의 번호
    analyze(points, edges) {
      const crossed = new Set();
      let count = 0;
      for (let i = 0; i < edges.length; i++) {
        for (let j = i + 1; j < edges.length; j++) {
          if (!Geometry.conflict(points, edges[i], edges[j])) continue;
          count += 1;
          crossed.add(i).add(j);
        }
      }
      return { count, crossed };
    },
    clamp(p) {
      const hold = (v) => Math.min(CONFIG.view - CONFIG.padding, Math.max(CONFIG.padding, v));
      return { x: hold(p.x), y: hold(p.y) };
    },
  };

  /* ===== 4. 생성기: 교차 없는 기준 배치에서 선을 긋고, 점만 원 위로 흩는다 ===== */
  const Generator = {
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    layout(n) {
      const span = CONFIG.view - CONFIG.padding * 2;
      const roll = () => CONFIG.padding + Math.random() * span;
      let gap = (span / Math.sqrt(n)) * CONFIG.spacing;
      const points = [];
      while (points.length < n) {
        const p = { x: roll(), y: roll() };
        if (points.every((q) => Geometry.distance(p, q) >= gap)) points.push(p);
        else gap *= CONFIG.spacingDecay ** (1 / n);
      }
      return points;
    },
    // 짧은 선부터 교차하지 않는 것만 받아들이는 탐욕 삼각분할.
    // 게임 판정과 같은 conflict()를 쓰므로 기준 배치는 언제나 교차 0인 정답이다.
    triangulate(points) {
      const length = ([a, b]) => Geometry.distance(points[a], points[b]);
      const candidates = [];
      points.forEach((_, a) => { for (let b = a + 1; b < points.length; b++) candidates.push([a, b]); });
      // 남의 점 위를 지나는 선은 그 점에 아직 선이 없어도 미리 버린다
      const clear = ([a, b]) => points.every((p, i) => i === a || i === b
        || Geometry.toSegment(p, points[a], points[b]) >= CONFIG.clearance);
      const edges = [];
      candidates.filter(clear).sort((e, f) => length(e) - length(f)).forEach((edge) => {
        if (edges.every((other) => !Geometry.conflict(points, edge, other))) edges.push(edge);
      });
      return edges;
    },
    // 모든 점이 이어져 있고 선이 둘 이상 달려 있는가
    isSound(n, edges) {
      const links = Array.from({ length: n }, () => []);
      edges.forEach(([a, b]) => { links[a].push(b); links[b].push(a); });
      const seen = new Set([0]);
      for (const i of seen) links[i].forEach((j) => seen.add(j));
      return seen.size === n && links.every((l) => l.length >= 2);
    },
    thin(n, edges, target) {
      let kept = edges;
      for (const edge of Generator.shuffle(edges)) {
        if (kept.length <= target) break;
        const rest = kept.filter((e) => e !== edge);
        if (Generator.isSound(n, rest)) kept = rest;
      }
      return kept;
    },
    scramble(n, edges) {
      const mid = CONFIG.view / 2;
      const ring = Array.from({ length: n }, (_, i) => {
        const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
        return { x: mid + Math.cos(angle) * CONFIG.scrambleRadius, y: mid + Math.sin(angle) * CONFIG.scrambleRadius };
      });
      for (let i = 0; i < CONFIG.shuffleTries; i++) {
        const points = Generator.shuffle(ring);
        if (Geometry.analyze(points, edges).count >= n * CONFIG.minCrossRatio) return points;
      }
      return null;
    },
    create({ nodes, density }) {
      for (;;) {
        const solution = Generator.layout(nodes);
        const full = Generator.triangulate(solution);
        if (!Generator.isSound(nodes, full)) continue;
        const edges = Generator.thin(nodes, full, Math.round(nodes * density));
        const start = Generator.scramble(nodes, edges);
        if (start) return { solution, edges, start };
      }
    },
  };

  /* ===== 5. 오디오 ===== */
  const Sound = (() => {
    let ctx = null;
    let muted = Store.load(KEYS.muted) === '1';
    function unlock() {
      if (muted) return;
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    function tone(type, from, to, dur, vol, delay = 0) {
      if (muted || !ctx) return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + dur);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    }
    return {
      unlock,
      isMuted: () => muted,
      setMuted(value) {
        muted = value;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (muted && ctx) ctx.suspend().catch(() => {});
        else unlock();
      },
      grab: () => tone('square', 300, 360, 0.04, 0.04),
      drop: () => tone('square', 240, 170, 0.05, 0.05),
      loosen: () => tone('triangle', 330, 520, 0.12, 0.13),
      clear: () => [330, 415, 494, 659, 831].forEach((f, i) => tone('triangle', f, f * 1.01, 0.18, 0.13, i * 0.09)),
    };
  })();

  /* ===== 6. 상태 ===== */
  const state = {
    status: 'ready',     // ready | playing | paused | cleared
    stage: 1,
    edges: [],           // [점, 점] 목록
    start: [],           // 섞인 직후의 좌표. 다시 시작할 때 그대로 되돌린다.
    points: [],
    crossings: 0,
    crossed: new Set(),
    moves: 0,
    best: Math.max(0, parseInt(Store.load(KEYS.best), 10) || 0),
  };
  // 진행 중인 조작 하나. 마우스 드래그와 방향키 이동이 같은 길을 쓴다.
  let grip = null;       // { node, pointerId, offset, from, before }
  let clearTimer = 0;

  /* ===== 7. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), wrap: $('boardWrap'),
    stage: $('stage'), crossings: $('crossings'), moves: $('moves'), best: $('best'),
    first: $('firstBtn'), restart: $('restartBtn'), next: $('nextBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  let lines = [];        // 선 요소
  let nodes = [];        // { el, face }

  function svg(tag, attrs, parent) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  }

  function drawBackdrop() {
    const step = CONFIG.view / 16;
    let dots = '';
    for (let y = step; y < CONFIG.view; y += step) {
      for (let x = step; x < CONFIG.view; x += step) dots += `M${x} ${y}h0`;
    }
    svg('path', { d: dots, stroke: PALETTE.dot, 'stroke-width': 3, 'stroke-linecap': 'round' }, ui.board);
  }

  function drawNode(_, i) {
    const r = CONFIG.nodeRadius;
    const el = svg('g', { class: 'node', role: 'button', tabindex: 0, 'data-node': i }, ui.board);
    svg('circle', { r: CONFIG.hitRadius, fill: 'transparent' }, el);
    svg('circle', { cx: 3, cy: 3, r, fill: PALETTE.ink }, el);
    const face = svg('circle', { class: 'face', r, stroke: PALETTE.ink, 'stroke-width': 4 }, el);
    svg('circle', {
      class: 'focus-ring', r: r + 9, fill: 'none', stroke: PALETTE.ink, 'stroke-width': 3, 'stroke-dasharray': '7 5',
    }, el);
    return { el, face };
  }

  function buildBoard() {
    ui.board.replaceChildren();
    ui.board.setAttribute('viewBox', `0 0 ${CONFIG.view} ${CONFIG.view}`);
    drawBackdrop();
    const layer = svg('g', { 'stroke-linecap': 'round' }, ui.board);
    lines = state.edges.map(([a, b]) => svg('line', { class: 'edge', 'data-edge': `${a}-${b}` }, layer));
    nodes = state.points.map(drawNode);
  }

  function renderGraph() {
    const solved = state.status === 'cleared';
    const tangled = new Set();
    state.edges.forEach(([a, b], i) => {
      const crossed = state.crossed.has(i);
      if (crossed) tangled.add(a).add(b);
      const line = lines[i];
      line.setAttribute('x1', state.points[a].x);
      line.setAttribute('y1', state.points[a].y);
      line.setAttribute('x2', state.points[b].x);
      line.setAttribute('y2', state.points[b].y);
      line.setAttribute('stroke', crossed ? PALETTE.crossed : solved ? PALETTE.solved : PALETTE.clean);
      line.setAttribute('stroke-width', crossed ? CONFIG.crossedWidth : CONFIG.edgeWidth);
    });
    nodes.forEach(({ el, face }, i) => {
      const { x, y } = state.points[i];
      const active = grip && grip.node === i;
      el.setAttribute('transform', `translate(${x} ${y})`);
      el.setAttribute('aria-label', `점 ${i + 1}, ${tangled.has(i) ? '교차한 선 있음' : '교차 없음'}`);
      face.setAttribute('fill', active ? PALETTE.nodeActive : tangled.has(i) ? PALETTE.nodeTangled : PALETTE.nodeFree);
    });
    ui.board.classList.toggle('dragging', !!grip && grip.pointerId !== null);
    ui.board.classList.toggle('solved', solved);
  }

  function render() {
    renderGraph();
    ui.stage.textContent = String(state.stage);
    ui.crossings.textContent = String(state.crossings);
    ui.crossings.classList.toggle('alert', state.crossings > 0);
    ui.crossings.classList.toggle('done', state.crossings === 0);
    ui.moves.textContent = String(state.moves);
    ui.best.textContent = String(state.best);
    ui.next.disabled = state.stage > state.best;
    ui.pause.disabled = state.status !== 'playing' && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
  }

  const OVERLAYS = {
    ready: () => ({
      title: 'Node Untangle',
      text: '점을 끌어 옮겨 엉킨 선을 푸세요.\n서로 교차하는 선이 하나도 없으면 완성입니다.',
      button: `${state.stage}단계 시작`,
      hint: '교차한 선은 굵은 빨강, 다 풀린 점은 초록으로 바뀝니다.\n선이 다른 점 위를 지나도 교차로 셉니다.',
    }),
    paused: () => ({ title: '일시정지', text: '쉬는 동안 그래프는 가려 둡니다.', button: '계속하기', hint: 'Esc 또는 P로 계속, R로 다시 시작' }),
    cleared: () => ({
      title: `${state.stage}단계 완성`,
      text: `${state.moves}번 옮겨 점 ${state.points.length}개와 선 ${state.edges.length}개를 모두 풀었습니다.`,
      button: '다음 단계',
      hint: 'Enter로 진행, R로 같은 그래프 다시 도전',
    }),
  };

  function showOverlay(kind) {
    const view = kind && OVERLAYS[kind]();
    ui.overlay.hidden = !view;
    ui.wrap.classList.toggle('covered', !!view);
    if (!view) return;
    ui.title.textContent = view.title;
    ui.text.textContent = view.text;
    ui.button.textContent = view.button;
    ui.hint.textContent = view.hint;
    ui.button.focus({ preventScroll: true });
  }

  /* ===== 8. 게임 진행 ===== */
  function loadStage(stage, status = 'playing') {
    const puzzle = Generator.create(STAGES[Math.min(stage, STAGES.length) - 1]);
    state.stage = stage;
    state.edges = puzzle.edges;
    state.start = puzzle.start;
    begin(status);
  }

  // 지금 그래프를 처음 섞인 상태로 연다. 다시 시작도 같은 길을 쓴다.
  function begin(status = 'playing') {
    clearTimeout(clearTimer);
    grip = null;
    state.points = state.start.map((p) => ({ ...p }));
    state.moves = 0;
    state.status = status;
    measure();
    buildBoard();
    render();
    showOverlay(status === 'playing' ? null : status);
  }

  function measure() {
    const { count, crossed } = Geometry.analyze(state.points, state.edges);
    state.crossings = count;
    state.crossed = crossed;
  }

  function takeNode(node, pointerId = null, offset = { x: 0, y: 0 }) {
    grip = { node, pointerId, offset, from: state.points[node], before: state.crossings };
  }

  function moveNode(point) {
    state.points[grip.node] = Geometry.clamp(point);
    measure();
    render();
  }

  // 조작을 끝내고 이동 수와 완성 여부를 확정한다. 끄는 도중 스친 교차 0은 완성으로 치지 않는다.
  function releaseNode() {
    if (!grip) return;
    const { node, from, before } = grip;
    grip = null;
    if (Geometry.distance(from, state.points[node]) < CONFIG.moveThreshold) {
      state.points[node] = from;
      measure();
      render();
      return;
    }
    state.moves += 1;
    if (state.crossings === 0) { finish(); return; }
    if (state.crossings < before) Sound.loosen();
    else Sound.drop();
    render();
  }

  function finish() {
    state.status = 'cleared';
    if (state.stage > state.best) {
      state.best = state.stage;
      Store.save(KEYS.best, state.best);
    }
    Sound.clear();
    render();
    clearTimer = setTimeout(() => showOverlay('cleared'), CONFIG.clearDelay);
  }

  function togglePause() {
    releaseNode();
    if (state.status === 'playing') state.status = 'paused';
    else if (state.status === 'paused') state.status = 'playing';
    else return;
    render();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function nextStage() {
    if (state.stage <= state.best) loadStage(state.stage + 1);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; render(); showOverlay(null); }
    else if (state.status === 'paused') togglePause();
    else if (state.status === 'cleared') nextStage();
  }

  function renderMute() {
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    renderMute();
  }

  /* ===== 9. 입력 ===== */
  const ARROWS = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };

  function toBoard(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ui.board.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }

  // 잡는 범위가 겹칠 수 있으므로 요소가 아니라 가장 가까운 점을 고른다
  function nearestNode(p) {
    const gaps = state.points.map((q) => Geometry.distance(p, q));
    const node = gaps.indexOf(Math.min(...gaps));
    return gaps[node] <= CONFIG.hitRadius ? node : -1;
  }

  ui.board.addEventListener('pointerdown', (e) => {
    if (state.status !== 'playing' || e.button !== 0 || (grip && grip.pointerId !== null)) return;
    Sound.unlock();
    releaseNode();
    if (state.status !== 'playing') return;
    const p = toBoard(e);
    const node = nearestNode(p);
    if (node < 0) return;
    const at = state.points[node];
    takeNode(node, e.pointerId, { x: at.x - p.x, y: at.y - p.y });
    ui.board.setPointerCapture(e.pointerId);
    Sound.grab();
    render();
  });
  ui.board.addEventListener('pointermove', (e) => {
    if (!grip || grip.pointerId !== e.pointerId) return;
    const p = toBoard(e);
    moveNode({ x: p.x + grip.offset.x, y: p.y + grip.offset.y });
  });
  const dropPointer = (e) => { if (grip && grip.pointerId === e.pointerId) releaseNode(); };
  ui.board.addEventListener('pointerup', dropPointer);
  ui.board.addEventListener('pointercancel', dropPointer);
  ui.board.addEventListener('lostpointercapture', dropPointer);

  function nudge(node, [dx, dy]) {
    if (state.status !== 'playing' || (grip && grip.pointerId !== null)) return;
    if (grip && grip.node !== node) releaseNode();
    if (state.status !== 'playing') return;
    if (!grip) takeNode(node);
    const at = state.points[node];
    moveNode({ x: at.x + dx * CONFIG.keyStep, y: at.y + dy * CONFIG.keyStep });
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    const target = e.target.closest('.node');
    if (target && e.code in ARROWS) { e.preventDefault(); nudge(Number(target.dataset.node), ARROWS[e.code]); return; }
    if (e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') begin();
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('button, a')) proceed();
  });
  // 방향키를 누르고 있는 동안은 한 번의 이동으로 묶는다
  window.addEventListener('keyup', (e) => {
    if (e.code in ARROWS && grip && grip.pointerId === null) releaseNode();
  });

  const autoPause = () => { if (state.status === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); Sound.unlock(); fn(); });
  }
  bindClick(ui.button, proceed);
  bindClick(ui.first, () => loadStage(1));
  bindClick(ui.restart, () => begin());
  bindClick(ui.next, nextStage);
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  renderMute();
  loadStage(state.best + 1, 'ready');
})();
