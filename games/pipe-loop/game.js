/* Pipe Loop - original rotating pipe network puzzle. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    cell: 80,
    margin: 14,
    gridLine: 1.5,
    pipeWidth: 20,
    outline: 4,          // 배관 테두리 두께
    branchChance: 0.35,  // 가지치기 확률. 높을수록 갈림길이 많아진다.
    minTwisted: 0.6,     // 시작할 때 정답 방향에서 어긋나 있어야 하는 배관 비율
    clearDelay: 900,     // 완성된 배관을 보여준 뒤 결과를 띄우기까지의 시간(ms)
  };
  // fromStage 이상에서 해당 크기를 쓴다. 단계는 끝없이 이어진다.
  const STAGES = [
    { fromStage: 1, size: 5 },
    { fromStage: 3, size: 6 },
    { fromStage: 6, size: 7 },
  ];
  const KEYS = { best: 'orcaArcade.pipeLoop.best', muted: 'orcaArcade.muted' };
  const PALETTE = {
    ink: '#141414', paper: '#f5f0e6', card: '#fffdf8', grid: '#c9bea6',
    dryFill: '#ddd5c5', dryLine: '#9a9384',
    wet: '#1d4ed8', wetEnd: '#0e9aa7', source: '#f5b82e',
  };
  // 비트 순서가 시계 방향이라 90° 회전은 4비트 순환 이동과 같다.
  const DIRS = [
    { bit: 1, dr: -1, dc: 0, name: '북' },
    { bit: 2, dr: 0, dc: 1, name: '동' },
    { bit: 4, dr: 1, dc: 0, name: '남' },
    { bit: 8, dr: 0, dc: -1, name: '서' },
  ];

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
  };

  /* ===== 3. 배관 규칙 (DOM 비의존) ===== */
  const Pipes = {
    rotate(mask, turns) {
      const t = turns % 4;
      return ((mask << t) | (mask >> (4 - t))) & 15;
    },
    opposite: (d) => (d + 2) % 4,
    neighbor(size, i, d) {
      const r = Math.floor(i / size) + DIRS[d].dr;
      const c = (i % size) + DIRS[d].dc;
      return r < 0 || c < 0 || r >= size || c >= size ? -1 : r * size + c;
    },
    openCount: (mask) => DIRS.filter((d) => mask & d.bit).length,
    center: (size) => Math.floor(size / 2) * (size + 1),
    // 수원에서 BFS. 맞닿은 두 배관이 서로를 향해 열려 있어야 물이 흐른다.
    flow(size, masks, source) {
      const wet = new Set([source]);
      for (const i of wet) {
        DIRS.forEach((dir, d) => {
          const n = Pipes.neighbor(size, i, d);
          if (n >= 0 && masks[i] & dir.bit && masks[n] & DIRS[Pipes.opposite(d)].bit) wet.add(n);
        });
      }
      return wet;
    },
    // 열린 끝은 모두 2(N-1)개이고 N칸을 잇는 데 최소 N-1개의 연결이 필요하므로,
    // 전부 이어졌다면 열린 끝이 남김없이 쓰인 것이다. 누수·고리 검사는 따로 필요 없다.
    isComplete: (wet, masks) => wet.size === masks.length,
  };

  /* ===== 4. 생성기: 무작위 신장 트리를 만든 뒤 돌려 섞는다 ===== */
  const Generator = {
    pick: (list) => list[Math.floor(Math.random() * list.length)],
    tree(size) {
      const masks = new Array(size * size).fill(0);
      const start = Pipes.center(size);
      const seen = new Set([start]);
      const active = [start];
      while (active.length) {
        const at = Math.random() < CONFIG.branchChance ? Math.floor(Math.random() * active.length) : active.length - 1;
        const i = active[at];
        const options = DIRS.map((_, d) => d).filter((d) => {
          const n = Pipes.neighbor(size, i, d);
          return n >= 0 && !seen.has(n);
        });
        if (!options.length) { active.splice(at, 1); continue; }
        const d = Generator.pick(options);
        const n = Pipes.neighbor(size, i, d);
        masks[i] |= DIRS[d].bit;
        masks[n] |= DIRS[Pipes.opposite(d)].bit;
        seen.add(n);
        active.push(n);
      }
      return masks;
    },
    scramble(size, solved) {
      const source = Pipes.center(size);
      const needed = Math.ceil(solved.length * CONFIG.minTwisted);
      for (;;) {
        const masks = solved.map((m) => Pipes.rotate(m, Math.floor(Math.random() * 4)));
        const twisted = masks.filter((m, i) => m !== solved[i]).length;
        if (twisted >= needed && !Pipes.isComplete(Pipes.flow(size, masks, source), masks)) return masks;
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
      turn: () => tone('square', 240, 170, 0.05, 0.05),
      link: () => tone('triangle', 330, 520, 0.12, 0.13),
      clear: () => [330, 415, 494, 659, 831].forEach((f, i) => tone('triangle', f, f * 1.01, 0.18, 0.13, i * 0.09)),
    };
  })();

  /* ===== 6. 상태 ===== */
  const state = {
    status: 'ready',     // ready | playing | paused | cleared
    stage: 1,
    size: 0,
    source: 0,
    start: [],           // 섞인 직후의 배치. 다시 시작할 때 그대로 되돌린다.
    turns: [],           // 칸마다 누적 회전 수(start 기준)
    wet: new Set(),
    moves: 0,
    cursor: 0,
    best: Math.max(0, parseInt(Store.load(KEYS.best), 10) || 0),
  };
  let clearTimer = 0;
  const currentMasks = () => state.start.map((m, i) => Pipes.rotate(m, state.turns[i]));

  /* ===== 7. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), wrap: $('boardWrap'),
    stage: $('stage'), moves: $('moves'), linked: $('linked'), best: $('best'),
    first: $('firstBtn'), restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  let tiles = [];        // { el, pipe, lines, fills, cap }

  function svg(tag, attrs, parent) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  }

  // 칸 중심을 원점으로 하는 배관 경로. 이웃한 두 방향은 곡관으로 그린다.
  function pipePath(mask) {
    const h = CONFIG.cell / 2;
    const ends = DIRS.filter((d) => mask & d.bit).map((d) => `${d.dc * h} ${d.dr * h}`);
    const straight = mask === 5 || mask === 10;
    if (ends.length === 2 && !straight) return `M${ends[0]}Q0 0 ${ends[1]}`;
    return ends.map((p) => `M${p}L0 0`).join('');
  }

  function drawTile(mask, i) {
    const { cell, margin, gridLine, pipeWidth, outline } = CONFIG;
    const x = margin + (i % state.size) * cell + cell / 2;
    const y = margin + Math.floor(i / state.size) * cell + cell / 2;
    const el = svg('g', { class: 'tile', role: 'button', transform: `translate(${x} ${y})` }, ui.board);
    // 칸 사이로 비치는 바탕색이 격자선이 된다. 선을 따로 그리면 이웃 배관 위를 지나간다.
    const face = cell - gridLine;
    svg('rect', { class: 'face', x: -face / 2, y: -face / 2, width: face, height: face, fill: PALETTE.card }, el);
    const pipe = svg('g', { class: 'pipe' }, el);
    const d = pipePath(mask);
    const wide = pipeWidth + outline * 2;
    const lines = svg('path', { d, fill: 'none', 'stroke-width': wide }, pipe);
    const isSource = i === state.source;
    const isEnd = Pipes.openCount(mask) === 1;
    const fills = svg('path', { d, fill: 'none', 'stroke-width': pipeWidth }, pipe);
    let cap = null;
    if (isEnd && !isSource) {
      cap = svg('circle', { r: 17, 'stroke-width': outline }, pipe);
      svg('circle', { r: 6, fill: PALETTE.card }, pipe);
    }
    if (isSource) {
      // 수원: 회전해도 모양이 같은 밸브 손잡이
      svg('circle', { r: 23, fill: PALETTE.source, stroke: PALETTE.ink, 'stroke-width': outline }, pipe);
      svg('path', { d: 'M0 -13V13M-13 0H13', stroke: PALETTE.ink, 'stroke-width': 6 }, pipe);
    }
    svg('rect', {
      class: 'focus-ring', x: -cell / 2 + 4, y: -cell / 2 + 4, width: cell - 8, height: cell - 8,
      fill: 'none', stroke: PALETTE.ink, 'stroke-width': 3, 'stroke-dasharray': '9 6',
    }, el);
    el.addEventListener('focus', () => setCursor(i));
    el.addEventListener('click', () => { Sound.unlock(); turn(i); });
    return { el, pipe, lines, fills, cap };
  }

  function buildBoard() {
    const full = state.size * CONFIG.cell;
    const view = full + CONFIG.margin * 2;
    ui.board.replaceChildren();
    ui.board.setAttribute('viewBox', `0 0 ${view} ${view}`);
    svg('rect', { width: view, height: view, fill: PALETTE.paper }, ui.board);
    svg('rect', { x: CONFIG.margin, y: CONFIG.margin, width: full, height: full, fill: PALETTE.grid }, ui.board);
    tiles = state.start.map(drawTile);
    svg('rect', {
      x: CONFIG.margin, y: CONFIG.margin, width: full, height: full,
      fill: 'none', stroke: PALETTE.ink, 'stroke-width': 4, 'pointer-events': 'none',
    }, ui.board);
  }

  function renderTile(tile, i, mask) {
    const wet = state.wet.has(i);
    const row = Math.floor(i / state.size) + 1;
    const col = (i % state.size) + 1;
    const open = DIRS.filter((d) => mask & d.bit).map((d) => d.name).join('');
    const line = wet ? PALETTE.ink : PALETTE.dryLine;
    tile.pipe.style.transform = `rotate(${state.turns[i] * 90}deg)`;
    tile.lines.setAttribute('stroke', line);
    tile.fills.setAttribute('stroke', wet ? PALETTE.wet : PALETTE.dryFill);
    if (tile.cap) {
      tile.cap.setAttribute('stroke', line);
      tile.cap.setAttribute('fill', wet ? PALETTE.wetEnd : PALETTE.dryFill);
    }
    tile.el.setAttribute('tabindex', i === state.cursor ? 0 : -1);
    tile.el.setAttribute('aria-label', `${row}행 ${col}열${i === state.source ? ' 수원' : ''}, 열림 ${open}, ${wet ? '연결됨' : '끊김'}`);
  }

  function render() {
    const masks = currentMasks();
    tiles.forEach((tile, i) => renderTile(tile, i, masks[i]));
    ui.board.classList.toggle('solved', state.status === 'cleared');
    ui.stage.textContent = String(state.stage);
    ui.moves.textContent = String(state.moves);
    ui.linked.textContent = `${state.wet.size}/${tiles.length}`;
    ui.best.textContent = String(state.best);
    ui.pause.disabled = state.status !== 'playing' && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
  }

  const OVERLAYS = {
    ready: () => ({
      title: 'Pipe Loop',
      text: '배관을 눌러 90°씩 돌리세요.\n노란 수원에서 시작해 모든 배관을 하나로 이으면 완성입니다.',
      button: `${state.stage}단계 시작`,
      hint: '이어진 배관은 파란색, 물이 닿은 끝은 청록색으로 바뀝니다',
    }),
    paused: () => ({ title: '일시정지', text: '쉬는 동안 배관판은 가려 둡니다.', button: '계속하기', hint: 'Esc 또는 P로 계속, R로 다시 시작' }),
    cleared: () => ({
      title: `${state.stage}단계 완성`,
      text: `${state.moves}번 돌려 배관 ${tiles.length}칸을 모두 이었습니다.`,
      button: '다음 단계',
      hint: 'Enter로 진행, R로 같은 배치 다시 도전',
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
    state.stage = stage;
    state.size = STAGES.filter((s) => stage >= s.fromStage).pop().size;
    state.source = Pipes.center(state.size);
    state.start = Generator.scramble(state.size, Generator.tree(state.size));
    state.cursor = state.source;
    begin(status);
  }

  // 지금 배치를 처음 섞인 상태로 연다. 다시 시작도 같은 길을 쓴다.
  function begin(status = 'playing') {
    clearTimeout(clearTimer);
    state.turns = state.start.map(() => 0);
    state.moves = 0;
    state.wet = Pipes.flow(state.size, state.start, state.source);
    state.status = status;
    buildBoard();
    render();
    showOverlay(status === 'playing' ? null : status);
  }

  function setCursor(i) {
    tiles[state.cursor].el.setAttribute('tabindex', -1);
    tiles[i].el.setAttribute('tabindex', 0);
    state.cursor = i;
  }

  function turn(i) {
    if (state.status !== 'playing') return;
    const before = state.wet.size;
    state.turns[i] += 1;
    state.moves += 1;
    const masks = currentMasks();
    state.wet = Pipes.flow(state.size, masks, state.source);
    if (Pipes.isComplete(state.wet, masks)) { finish(); return; }
    if (state.wet.size > before) Sound.link();
    else Sound.turn();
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
    if (state.status === 'playing') state.status = 'paused';
    else if (state.status === 'paused') state.status = 'playing';
    else return;
    render();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; render(); showOverlay(null); }
    else if (state.status === 'paused') togglePause();
    else if (state.status === 'cleared') loadStage(state.stage + 1);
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
  const ARROWS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };

  function moveCursor(d) {
    if (state.status !== 'playing') return;
    const n = Pipes.neighbor(state.size, state.cursor, d);
    tiles[n >= 0 ? n : state.cursor].el.focus({ preventScroll: true });
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (e.code in ARROWS) { e.preventDefault(); moveCursor(ARROWS[e.code]); return; }
    const onTile = !!e.target.closest('.tile');
    if (onTile && e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') begin();
    else if (onTile && (e.code === 'Space' || e.code === 'Enter') && state.status === 'playing') turn(state.cursor);
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('button, a')) proceed();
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
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  renderMute();
  loadStage(state.best + 1, 'ready');
})();
