/* Crate Push - original box-pushing warehouse puzzle. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    cell: 64,
    margin: 16,
    swipeThreshold: 24,  // 탭과 스와이프를 구분하는 이동량(화면 px)
    clearDelay: 700,     // 마지막 상자를 놓은 뒤 결과를 띄우기까지의 시간(ms)
  };
  const KEYS = { best: 'orcaArcade.cratePush.best', muted: 'orcaArcade.muted' };
  const PALETTE = {
    ink: '#141414', card: '#fffdf8', grid: '#e0d7c4',
    wall: '#1d4ed8', wallLine: '#143aa6',
    pad: '#d93b2b', crate: '#f5b82e', stored: '#166534',
    cap: '#d93b2b', body: '#6d28d9', skin: '#fffdf8',
  };
  const DIRS = {
    up: { dr: -1, dc: 0, angle: 0 },
    right: { dr: 0, dc: 1, angle: 90 },
    down: { dr: 1, dc: 0, angle: 180 },
    left: { dr: 0, dc: -1, angle: 270 },
  };

  // 자체 생성 배치. # 벽, . 목표 칸, $ 상자, * 목표 위 상자, @ 작업자, + 목표 위 작업자, 공백 = 바닥.
  // par는 한 칸 이동을 1로 센 BFS 최소 이동 수다. 배치를 바꾸면 par도 다시 구해야 한다.
  const STAGES = [
    {
      par: 10,
      map: [
        '#######',
        '#     #',
        '# $ . #',
        '# @   #',
        '# $ . #',
        '#######',
      ],
    },
    {
      par: 13,
      map: [
        '#######',
        '#    ##',
        '#  . @#',
        '# $$  #',
        '##   .#',
        '###   #',
        '#######',
      ],
    },
    {
      par: 23,
      map: [
        '#######',
        '##@ ###',
        '# $ $ #',
        '#   ..#',
        '#     #',
        '#######',
      ],
    },
    {
      par: 26,
      map: [
        '########',
        '## $  .#',
        '# $  $@#',
        '#.     #',
        '#     ##',
        '# . ####',
        '########',
      ],
    },
    {
      par: 36,
      map: [
        '########',
        '#     .#',
        '# ## . #',
        '#   $$@#',
        '#    $##',
        '#  .  ##',
        '########',
      ],
    },
    {
      par: 38,
      map: [
        '########',
        '#.     #',
        '#@ # $ #',
        '# $#   #',
        '## .$$.#',
        '#### . #',
        '########',
      ],
    },
    {
      par: 48,
      map: [
        '#########',
        '#      .#',
        '# $ $   #',
        '#  ##   #',
        '# $#@   #',
        '#  #. . #',
        '#########',
      ],
    },
    {
      par: 50,
      map: [
        '#########',
        '###    .#',
        '## $$ # #',
        '#   #$  #',
        '# . #@  #',
        '#       #',
        '#  #   .#',
        '#########',
      ],
    },
  ];

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
  };

  /* ===== 3. 창고 규칙 (DOM 비의존) ===== */
  const Depot = {
    // 벽·목표 칸(불변)과 작업자·상자 위치(가변)를 분리한다.
    parse(rows) {
      const width = rows[0].length;
      const cells = [...rows.join('')];
      const find = (chars) => cells.flatMap((c, i) => (chars.includes(c) ? [i] : []));
      return {
        width, height: rows.length,
        walls: new Set(find('#')), pads: new Set(find('.*+')),
        crates: find('$*'), worker: find('@+')[0],
      };
    },
    offset: (depot, dir) => dir.dr * depot.width + dir.dc,
    // 한 칸 이동을 계산한다. 막혔으면 null, 상자를 밀면 crate는 그 상자의 번호다.
    step(depot, worker, crates, dir) {
      const by = Depot.offset(depot, dir);
      const to = worker + by;
      if (depot.walls.has(to)) return null;
      const crate = crates.indexOf(to);
      if (crate >= 0 && (depot.walls.has(to + by) || crates.includes(to + by))) return null;
      return { to, crate, crateTo: to + by };
    },
    isCleared: (depot, crates) => crates.every((c) => depot.pads.has(c)),
  };

  /* ===== 4. 오디오 ===== */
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
      walk: () => tone('triangle', 210, 180, 0.05, 0.07),
      push: () => tone('square', 120, 85, 0.09, 0.06),
      store: () => tone('triangle', 420, 630, 0.13, 0.13),
      bump: () => tone('square', 90, 70, 0.06, 0.04),
      undo: () => tone('triangle', 260, 170, 0.09, 0.1),
      clear: () => [349, 440, 523, 698].forEach((f, i) => tone('triangle', f, f * 1.01, 0.16, 0.13, i * 0.09)),
    };
  })();

  /* ===== 5. 상태 ===== */
  const state = {
    status: 'ready',     // ready | playing | paused | cleared
    stage: 0,
    depot: null,
    worker: 0,
    crates: [],
    facing: 'down',
    history: [],         // { worker, facing, crate, crateFrom } - 길이가 곧 이동 수
    best: Math.min(STAGES.length, Math.max(0, parseInt(Store.load(KEYS.best), 10) || 0)),
  };
  let clearTimer = 0;
  const pushCount = () => state.history.filter((h) => h.crate >= 0).length;

  /* ===== 6. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), wrap: $('boardWrap'), stages: $('stages'),
    moves: $('moves'), pushes: $('pushes'), par: $('par'), best: $('best'),
    undo: $('undoBtn'), restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  let pieces = { worker: null, figure: null, crates: [] };

  function svg(tag, attrs, parent) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  }

  function cellXY(i) {
    const { width } = state.depot;
    return { x: CONFIG.margin + (i % width) * CONFIG.cell, y: CONFIG.margin + Math.floor(i / width) * CONFIG.cell };
  }

  function drawDepot() {
    const { cell, margin } = CONFIG;
    const { width, height, walls, pads } = state.depot;
    const w = width * cell;
    const h = height * cell;
    ui.board.setAttribute('viewBox', `0 0 ${w + margin * 2} ${h + margin * 2}`);
    // 벽을 통째로 깔고 바닥 칸을 얹어 벽 칸 사이에 이음선이 비치지 않게 한다.
    svg('rect', { x: margin, y: margin, width: w, height: h, fill: PALETTE.wall }, ui.board);
    for (let i = 0; i < width * height; i++) {
      const { x, y } = cellXY(i);
      if (walls.has(i)) {
        const half = cell / 2;
        svg('path', {
          d: `M${x} ${y + half}h${cell}M${x + half} ${y}v${half}M${x + half / 2} ${y + half}v${half}M${x + half * 1.5} ${y + half}v${half}`,
          stroke: PALETTE.wallLine, 'stroke-width': 2.5,
        }, ui.board);
      } else {
        svg('rect', { x, y, width: cell, height: cell, fill: PALETTE.card, stroke: PALETTE.grid, 'stroke-width': 1.5 }, ui.board);
      }
      if (pads.has(i)) {
        const at = { x: x + 11, y: y + 11, width: cell - 22, height: cell - 22 };
        svg('rect', { ...at, fill: 'none', stroke: PALETTE.pad, 'stroke-width': 4, 'stroke-dasharray': '12 9' }, ui.board);
        svg('circle', { cx: x + cell / 2, cy: y + cell / 2, r: 6, fill: PALETTE.pad }, ui.board);
      }
    }
    // 벽과 바닥이 만나는 모서리만 이어서 외곽선으로 쓴다.
    let edges = '';
    walls.forEach((i) => {
      const { x, y } = cellXY(i);
      const col = i % width;
      if (i >= width && !walls.has(i - width)) edges += `M${x} ${y}h${cell}`;
      if (i + width < width * height && !walls.has(i + width)) edges += `M${x} ${y + cell}h${cell}`;
      if (col > 0 && !walls.has(i - 1)) edges += `M${x} ${y}v${cell}`;
      if (col < width - 1 && !walls.has(i + 1)) edges += `M${x + cell} ${y}v${cell}`;
    });
    svg('path', { d: edges, stroke: PALETTE.ink, 'stroke-width': 4, 'stroke-linecap': 'square' }, ui.board);
    svg('rect', { x: margin, y: margin, width: w, height: h, fill: 'none', stroke: PALETTE.ink, 'stroke-width': 4 }, ui.board);
  }

  function drawCrate() {
    const { cell } = CONFIG;
    const el = svg('g', { class: 'piece' }, ui.board);
    const side = cell - 16;
    const ink = { stroke: PALETTE.ink, 'stroke-width': 3 };
    svg('rect', { x: 11, y: 11, width: side, height: side, fill: PALETTE.ink }, el);
    const face = svg('rect', { x: 7, y: 7, width: side, height: side, ...ink }, el);
    const slats = svg('path', { d: `M16 16L${cell - 18} ${cell - 18}M${cell - 18} 16L16 ${cell - 18}`, ...ink, 'stroke-width': 4 }, el);
    svg('rect', { x: 15, y: 15, width: side - 16, height: side - 16, fill: 'none', ...ink }, el);
    const check = svg('path', { d: 'M20 31l8 9l15 -18', fill: 'none', stroke: PALETTE.card, 'stroke-width': 6 }, el);
    return { el, face, slats, check };
  }

  // 위에서 내려다본 작업자. 위쪽을 보는 모습으로 그리고 바라보는 방향으로 돌린다.
  function drawWorker() {
    const { cell } = CONFIG;
    const el = svg('g', { class: 'piece' }, ui.board);
    const figure = svg('g', {}, el);
    const ink = { stroke: PALETTE.ink, 'stroke-width': 3 };
    const c = cell / 2;
    for (const x of [c - 19, c + 9]) svg('rect', { x, y: 9, width: 10, height: 20, rx: 5, fill: PALETTE.skin, ...ink }, figure);
    svg('rect', { x: 11, y: 24, width: cell - 22, height: 25, rx: 11, fill: PALETTE.body, ...ink }, figure);
    svg('path', { d: `M${c - 11} 23q11 -13 22 0z`, fill: PALETTE.cap, ...ink }, figure);
    svg('circle', { cx: c, cy: 33, r: 13, fill: PALETTE.cap, ...ink }, figure);
    svg('circle', { cx: c, cy: 33, r: 3, fill: PALETTE.ink }, figure);
    return { el, figure };
  }

  function buildBoard() {
    ui.board.replaceChildren();
    drawDepot();
    pieces = { ...drawWorker(), crates: state.crates.map(drawCrate) };
  }

  function place(el, i) {
    const { x, y } = cellXY(i);
    el.style.transform = `translate(${x}px, ${y}px)`;
  }

  function render() {
    state.crates.forEach((at, i) => {
      const piece = pieces.crates[i];
      const stored = state.depot.pads.has(at);
      place(piece.el, at);
      piece.face.setAttribute('fill', stored ? PALETTE.stored : PALETTE.crate);
      piece.slats.setAttribute('visibility', stored ? 'hidden' : 'inherit');
      piece.check.setAttribute('visibility', stored ? 'inherit' : 'hidden');
    });
    place(pieces.el, state.worker);
    const mid = CONFIG.cell / 2;
    pieces.figure.setAttribute('transform', `rotate(${DIRS[state.facing].angle} ${mid} ${mid})`);

    const stored = state.crates.filter((c) => state.depot.pads.has(c)).length;
    ui.board.setAttribute('aria-label', `${state.stage + 1}단계 창고, 상자 ${state.crates.length}개 중 ${stored}개 보관`);
    ui.moves.textContent = String(state.history.length);
    ui.pushes.textContent = String(pushCount());
    ui.par.textContent = String(STAGES[state.stage].par);
    ui.best.textContent = `${state.best}/${STAGES.length}`;
    const playing = state.status === 'playing';
    ui.undo.disabled = !playing || !state.history.length;
    ui.pause.disabled = !playing && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
    [...ui.stages.children].forEach((btn, i) => {
      btn.disabled = i > state.best;
      btn.setAttribute('aria-current', String(i === state.stage));
    });
  }

  const OVERLAYS = {
    ready: () => ({
      title: 'Crate Push',
      text: '상자를 밀어 빨간 점선 칸에 모두 올리세요.\n한 번에 하나만 밀 수 있고, 당길 수는 없습니다.',
      button: `${state.stage + 1}단계 시작`,
      hint: '구석에 몰린 상자는 꺼낼 수 없으니 Z로 되돌리세요',
    }),
    paused: () => ({ title: '일시정지', text: '쉬는 동안 창고는 가려 둡니다.', button: '계속하기', hint: 'Esc 또는 P로 계속, R로 다시 시작' }),
    cleared: () => {
      const moves = state.history.length;
      const { par } = STAGES[state.stage];
      const last = state.stage === STAGES.length - 1;
      return {
        title: last ? '모든 단계 완료' : `${state.stage + 1}단계 정리 완료`,
        text: `이동 ${moves}번, 밀기 ${pushCount()}번.\n${moves <= par ? '최소 이동 기록입니다!' : `목표는 이동 ${par}번입니다.`}`,
        button: last ? '1단계부터' : '다음 단계',
        hint: 'Enter로 진행, R로 이 단계 다시 도전',
      };
    },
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

  /* ===== 7. 게임 진행 ===== */
  function loadStage(index, status = 'playing') {
    clearTimeout(clearTimer);
    state.stage = index;
    state.depot = Depot.parse(STAGES[index].map);
    state.worker = state.depot.worker;
    state.crates = state.depot.crates.slice();
    state.facing = 'down';
    state.history = [];
    state.status = status;
    buildBoard();
    render();
    showOverlay(status === 'playing' ? null : status);
  }

  function move(name) {
    if (state.status !== 'playing') return;
    const step = Depot.step(state.depot, state.worker, state.crates, DIRS[name]);
    const record = { worker: state.worker, facing: state.facing, crate: -1, crateFrom: -1 };
    state.facing = name;
    if (!step) { Sound.bump(); render(); return; }
    if (step.crate >= 0) {
      record.crate = step.crate;
      record.crateFrom = step.to;
      state.crates[step.crate] = step.crateTo;
    }
    state.worker = step.to;
    state.history.push(record);
    if (Depot.isCleared(state.depot, state.crates)) { finish(); return; }
    if (step.crate < 0) Sound.walk();
    else if (state.depot.pads.has(step.crateTo)) Sound.store();
    else Sound.push();
    render();
  }

  function finish() {
    state.status = 'cleared';
    if (state.stage + 1 > state.best) {
      state.best = state.stage + 1;
      Store.save(KEYS.best, state.best);
    }
    Sound.clear();
    render();
    clearTimer = setTimeout(() => showOverlay('cleared'), CONFIG.clearDelay);
  }

  function undo() {
    if (state.status !== 'playing' || !state.history.length) return;
    const last = state.history.pop();
    state.worker = last.worker;
    state.facing = last.facing;
    if (last.crate >= 0) state.crates[last.crate] = last.crateFrom;
    Sound.undo();
    render();
  }

  function togglePause() {
    if (state.status === 'playing') state.status = 'paused';
    else if (state.status === 'paused') state.status = 'playing';
    else return;
    swipe = null;
    render();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; render(); showOverlay(null); }
    else if (state.status === 'paused') togglePause();
    else if (state.status === 'cleared') loadStage((state.stage + 1) % STAGES.length);
  }

  function renderMute() {
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    renderMute();
  }

  /* ===== 8. 입력 ===== */
  const MOVE_KEYS = {
    ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left',
    KeyW: 'up', KeyD: 'right', KeyS: 'down', KeyA: 'left',
  };
  let swipe = null;      // { pointer, x, y }

  function dirName(dr, dc) {
    return Object.keys(DIRS).find((k) => DIRS[k].dr === dr && DIRS[k].dc === dc);
  }

  // 작업자와 맞닿은 칸을 눌렀을 때만 움직인다.
  function tap(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ui.board.getScreenCTM().inverse());
    const { width } = state.depot;
    const col = Math.floor((p.x - CONFIG.margin) / CONFIG.cell);
    const row = Math.floor((p.y - CONFIG.margin) / CONFIG.cell);
    const name = dirName(row - Math.floor(state.worker / width), col - (state.worker % width));
    if (name) move(name);
  }

  ui.board.addEventListener('pointerdown', (e) => {
    if (state.status !== 'playing' || e.button !== 0 || swipe) return;
    Sound.unlock();
    swipe = { pointer: e.pointerId, x: e.clientX, y: e.clientY };
    ui.board.setPointerCapture(e.pointerId);
  });
  ui.board.addEventListener('pointerup', (e) => {
    if (!swipe || e.pointerId !== swipe.pointer) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < CONFIG.swipeThreshold) tap(e);
    else if (Math.abs(dx) > Math.abs(dy)) move(dirName(0, Math.sign(dx)));
    else move(dirName(Math.sign(dy), 0));
  });
  ui.board.addEventListener('pointercancel', () => { swipe = null; });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (MOVE_KEYS[e.code]) { e.preventDefault(); move(MOVE_KEYS[e.code]); return; }
    if (e.code === 'KeyZ') { undo(); return; }
    if (e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') loadStage(state.stage);
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('button, a')) proceed();
  });

  const autoPause = () => { if (state.status === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); Sound.unlock(); fn(); });
  }
  STAGES.forEach((_, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = String(i + 1);
    btn.setAttribute('aria-label', `${i + 1}단계`);
    bindClick(btn, () => loadStage(i));
    ui.stages.appendChild(btn);
  });
  bindClick(ui.button, proceed);
  bindClick(ui.undo, undo);
  bindClick(ui.restart, () => loadStage(state.stage));
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  renderMute();
  loadStage(Math.min(state.best, STAGES.length - 1), 'ready');
})();
