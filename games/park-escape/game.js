/* Park Escape - original sliding-block parking puzzle. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    size: 6,
    cell: 80,
    margin: 20,          // 주차장 외벽 여백
    exitWidth: 60,       // 출구 진입로 폭
    heroId: 'X',
    dragThreshold: 6,    // 클릭과 드래그를 구분하는 이동량(SVG 단위)
    clearDelay: 650,     // 탈출 애니메이션 후 결과를 띄우기까지의 시간(ms)
  };
  const KEYS = { best: 'orcaArcade.parkEscape.best', muted: 'orcaArcade.muted' };
  const PALETTE = {
    ink: '#141414', paper: '#f5f0e6', asphalt: '#ebe3d3', line: '#c9bea6', card: '#fffdf8',
    hero: '#d93b2b', ochre: '#f5b82e', forest: '#166534',
    vehicles: ['#1d4ed8', '#f5b82e', '#166534', '#ee7d22', '#6d28d9', '#0e9aa7'],
  };

  // 자체 생성 배치. X = 탈출 차량, 다른 글자 = 막고 있는 차량, . = 빈칸.
  // 목표 이동 수는 Solver가 스테이지를 열 때 계산하므로 여기에 적지 않는다.
  const STAGES = [
    ['CC....', '..DE.A', 'XXDE.A', '......', '......', 'BB....'],
    ['...ABB', '...AGD', 'XX.FGD', 'CC.FE.', '...FE.', '......'],
    ['...D..', '...DFF', 'XX.D..', 'CHAAAG', 'CHBB.G', 'EE....'],
    ['B.AE..', 'B.AEFG', 'XXA.FG', '.HII.G', '.H.D..', 'CCCD..'],
    ['BBBHEA', 'JJGHEA', 'XXG.EF', '..D..F', '..D.II', 'CCC...'],
    ['CCJJD.', 'HHHADE', 'XXKADE', '..K.GG', 'FFF..B', '.II..B'],
    ['J.CCEE', 'J.F..A', 'XXFDBA', '.GGDBI', 'HHHDBI', 'KK....'],
    ['CCCDDA', 'KKBBBA', 'XXF..J', 'G.FEEJ', 'GIIH..', '.LLH..'],
  ];

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
  };

  /* ===== 3. 주차장 규칙 (DOM 비의존) ===== */
  const Lot = {
    // 차량 정의(불변)와 위치 배열(가변)을 분리한다.
    parse(rows) {
      const found = new Map();
      rows.forEach((row, r) => [...row].forEach((id, c) => {
        if (id === '.') return;
        const v = found.get(id);
        if (v) { v.length += 1; v.horizontal = v.row === r; } else found.set(id, { id, row: r, col: c, length: 1, horizontal: true });
      }));
      const vehicles = [...found.values()].map((v) => ({
        id: v.id, length: v.length, horizontal: v.horizontal,
        lane: v.horizontal ? v.row : v.col, start: v.horizontal ? v.col : v.row,
      }));
      return { vehicles, positions: vehicles.map((v) => v.start), hero: vehicles.findIndex((v) => v.id === CONFIG.heroId) };
    },
    occupancy(vehicles, positions) {
      const grid = new Array(CONFIG.size ** 2).fill(false);
      vehicles.forEach((v, i) => {
        for (let k = 0; k < v.length; k++) grid[Lot.index(v, positions[i] + k)] = true;
      });
      return grid;
    },
    index: (v, along) => (v.horizontal ? v.lane * CONFIG.size + along : along * CONFIG.size + v.lane),
    range(vehicles, positions, i, grid = Lot.occupancy(vehicles, positions)) {
      const v = vehicles[i];
      let min = positions[i];
      let max = positions[i];
      while (min > 0 && !grid[Lot.index(v, min - 1)]) min -= 1;
      while (max + v.length < CONFIG.size && !grid[Lot.index(v, max + v.length)]) max += 1;
      return { min, max };
    },
    isEscaped: (lot, positions) => positions[lot.hero] + lot.vehicles[lot.hero].length === CONFIG.size,
  };

  /* ===== 4. BFS 풀이 검증기: 최소 이동 수를 반환, 풀 수 없으면 null ===== */
  const Solver = {
    minMoves(lot) {
      const seen = new Set([lot.positions.join('')]);
      let frontier = [lot.positions];
      for (let depth = 0; frontier.length; depth++) {
        const next = [];
        for (const positions of frontier) {
          if (Lot.isEscaped(lot, positions)) return depth;
          const grid = Lot.occupancy(lot.vehicles, positions);
          for (let i = 0; i < positions.length; i++) {
            const { min, max } = Lot.range(lot.vehicles, positions, i, grid);
            for (let to = min; to <= max; to++) {
              if (to === positions[i]) continue;
              const moved = positions.slice();
              moved[i] = to;
              const key = moved.join('');
              if (!seen.has(key)) { seen.add(key); next.push(moved); }
            }
          }
        }
        frontier = next;
      }
      return null;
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
      slide: () => tone('triangle', 190, 260, 0.08, 0.12),
      bump: () => tone('square', 110, 80, 0.07, 0.05),
      undo: () => tone('triangle', 260, 170, 0.09, 0.1),
      clear: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f * 1.01, 0.16, 0.13, i * 0.09)),
    };
  })();

  /* ===== 6. 상태 ===== */
  const state = {
    status: 'ready',     // ready | playing | paused | cleared
    stage: 0,
    lot: null,
    positions: [],
    history: [],         // { i, from } - 길이가 곧 이동 수
    par: 0,
    selected: -1,
    best: Math.min(STAGES.length, Math.max(0, parseInt(Store.load(KEYS.best), 10) || 0)),
  };
  let clearTimer = 0;
  let drag = null;

  /* ===== 7. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), wrap: $('boardWrap'), stages: $('stages'),
    moves: $('moves'), par: $('par'), best: $('best'),
    undo: $('undoBtn'), restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  const LOT_PX = CONFIG.size * CONFIG.cell;
  const VIEW = { w: CONFIG.margin + LOT_PX + CONFIG.exitWidth, h: LOT_PX + CONFIG.margin * 2 };
  let vehicleEls = [];

  function svg(tag, attrs, parent) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  }

  function drawLot(exitRow) {
    const { cell, margin: m, size } = CONFIG;
    ui.board.setAttribute('viewBox', `0 0 ${VIEW.w} ${VIEW.h}`);
    svg('rect', { width: VIEW.w, height: VIEW.h, fill: PALETTE.paper }, ui.board);
    svg('rect', { x: m, y: m, width: LOT_PX, height: LOT_PX, fill: PALETTE.asphalt }, ui.board);
    for (let i = 1; i < size; i++) {
      const d = m + i * cell;
      const line = { stroke: PALETTE.line, 'stroke-width': 2, 'stroke-dasharray': '10 10' };
      svg('line', { x1: d, y1: m + 5, x2: d, y2: m + LOT_PX, ...line }, ui.board);
      svg('line', { x1: m + 5, y1: d, x2: m + LOT_PX, y2: d, ...line }, ui.board);
    }
    const right = m + LOT_PX;
    const top = m + exitRow * cell;
    const bottom = top + cell;
    svg('rect', { x: right, y: top, width: CONFIG.exitWidth, height: cell, fill: PALETTE.ochre }, ui.board);
    for (const dx of [14, 32]) {
      svg('path', { d: `M${right + dx} ${top + 24}l14 16l-14 16`, fill: 'none', stroke: PALETTE.ink, 'stroke-width': 5 }, ui.board);
    }
    // 출구 행만 비워 둔 외벽
    svg('path', {
      d: `M${VIEW.w} ${top}H${right}V${m}H${m}V${m + LOT_PX}H${right}V${bottom}H${VIEW.w}`,
      fill: 'none', stroke: PALETTE.ink, 'stroke-width': 7, 'stroke-linejoin': 'miter',
    }, ui.board);
    const label = svg('text', {
      x: right + CONFIG.exitWidth / 2 + 2, y: bottom + 24, fill: PALETTE.ink,
      'text-anchor': 'middle', 'font-size': 17, 'font-weight': 900,
    }, ui.board);
    label.textContent = 'EXIT';
  }

  // 가로 방향(앞쪽이 오른쪽) 기준으로 그린 뒤 세로 차량은 90도 회전한다.
  function drawVehicle(v, i, color) {
    const { cell } = CONFIG;
    const len = v.length * cell;
    const kind = v.length === 3 ? '트럭' : '승용차';
    const isHero = v.id === CONFIG.heroId;
    const g = svg('g', {
      class: 'vehicle', tabindex: 0, role: 'button', 'data-vehicle': v.id,
      'aria-label': isHero ? '탈출할 빨간 차' : `${v.horizontal ? '가로' : '세로'} ${kind} ${v.id}`,
    }, ui.board);
    const body = svg('g', v.horizontal ? {} : { transform: `translate(${cell} 0) rotate(90)` }, g);
    const ink = { stroke: PALETTE.ink, 'stroke-width': 3 };
    svg('rect', { width: len, height: cell, fill: 'transparent' }, body);
    // 그림자는 회전과 무관하게 항상 오른쪽 아래로 떨어진다.
    const shadow = v.horizontal ? { x: 11, y: 15 } : { x: 11, y: 7 };
    svg('rect', { ...shadow, width: len - 14, height: cell - 22, rx: 12, fill: PALETTE.ink }, body);
    for (const x of [20, len - 38]) {
      for (const y of [7, cell - 14]) svg('rect', { x, y, width: 18, height: 7, fill: PALETTE.ink }, body);
    }
    svg('rect', { x: 7, y: 11, width: len - 14, height: cell - 22, rx: 12, fill: color, ...ink }, body);
    const glass = { fill: PALETTE.card, ...ink, 'stroke-width': 2.5 };
    if (v.length === 3) {
      svg('rect', { x: 14, y: 17, width: len - 88, height: cell - 34, fill: PALETTE.card, ...ink, 'stroke-width': 2.5 }, body);
      for (let x = 40; x < len - 80; x += 28) svg('line', { x1: x, y1: 18, x2: x, y2: cell - 18, stroke: color, 'stroke-width': 8 }, body);
      svg('path', { d: `M${len - 50} 19h13q6 21 0 42h-13z`, ...glass }, body);
    } else {
      if (isHero) for (const y of [29, 43]) svg('rect', { x: 9, y, width: len - 18, height: 8, fill: PALETTE.card }, body);
      svg('path', { d: `M${len - 64} 21l18 -3q9 22 0 44l-18 -3z`, ...glass }, body);
      svg('path', { d: 'M46 21l-15 -2q-7 21 0 42l15 -2z', ...glass }, body);
    }
    for (const y of [17, cell - 26]) svg('rect', { x: len - 16, y, width: 6, height: 9, fill: PALETTE.ochre, stroke: PALETTE.ink, 'stroke-width': 1.5 }, body);
    svg('rect', {
      class: 'select-ring', x: 2, y: 4, width: len - 4, height: cell - 8, rx: 16,
      fill: 'none', stroke: PALETTE.ink, 'stroke-width': 3, 'stroke-dasharray': '9 6',
    }, body);
    g.addEventListener('focus', () => select(i));
    return g;
  }

  function buildBoard() {
    ui.board.replaceChildren();
    const { vehicles, hero } = state.lot;
    drawLot(vehicles[hero].lane);
    let colorIndex = 0;
    vehicleEls = vehicles.map((v, i) => drawVehicle(
      v, i, i === hero ? PALETTE.hero : PALETTE.vehicles[colorIndex++ % PALETTE.vehicles.length],
    ));
  }

  function place(i, along) {
    const v = state.lot.vehicles[i];
    const x = CONFIG.margin + (v.horizontal ? along : v.lane) * CONFIG.cell;
    const y = CONFIG.margin + (v.horizontal ? v.lane : along) * CONFIG.cell;
    vehicleEls[i].style.transform = `translate(${x}px, ${y}px)`;
  }

  function render() {
    state.positions.forEach((p, i) => place(i, p));
    vehicleEls.forEach((el, i) => el.classList.toggle('selected', i === state.selected));
    ui.moves.textContent = String(state.history.length);
    ui.par.textContent = String(state.par);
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
      title: 'Park Escape',
      text: '차는 놓인 방향으로만 움직입니다.\n길을 막은 차를 치우고 빨간 차를 오른쪽 출구로 빼내세요.',
      button: '시작',
      hint: '같은 차를 이어서 밀면 이동 1회로 셉니다',
    }),
    paused: () => ({ title: '일시정지', text: '쉬는 동안 주차장은 가려 둡니다.', button: '계속하기', hint: 'Esc 또는 P로 계속, R로 다시 시작' }),
    cleared: () => {
      const moves = state.history.length;
      const last = state.stage === STAGES.length - 1;
      return {
        title: last ? '모든 단계 완료' : `${state.stage + 1}단계 탈출 성공`,
        text: moves <= state.par ? `${moves}번 만에 탈출했습니다. 최소 이동 기록입니다!` : `${moves}번 만에 탈출했습니다. 목표는 ${state.par}번입니다.`,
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

  /* ===== 8. 게임 진행 ===== */
  function loadStage(index, status = 'playing') {
    clearTimeout(clearTimer);
    drag = null;
    state.stage = index;
    state.lot = Lot.parse(STAGES[index]);
    state.positions = state.lot.positions.slice();
    state.history = [];
    state.selected = -1;
    state.par = Solver.minMoves(state.lot);
    if (state.par === null) console.error(`Park Escape: ${index + 1}단계는 풀 수 없습니다.`);
    state.status = status;
    buildBoard();
    render();
    showOverlay(status === 'playing' ? null : status);
  }

  function select(i) {
    if (state.status !== 'playing' || state.selected === i) return;
    state.selected = i;
    render();
  }

  // 같은 차를 연속으로 밀면 하나의 이동으로 합쳐 BFS의 이동 단위와 일치시킨다.
  function moveTo(i, to) {
    const from = state.positions[i];
    if (state.status !== 'playing' || to === from) return false;
    const last = state.history[state.history.length - 1];
    if (!last || last.i !== i) state.history.push({ i, from });
    else if (last.from === to) state.history.pop();
    state.positions[i] = to;
    if (Lot.isEscaped(state.lot, state.positions)) finish();
    else { Sound.slide(); render(); }
    return true;
  }

  function finish() {
    state.status = 'cleared';
    state.selected = -1;
    if (state.stage + 1 > state.best) {
      state.best = state.stage + 1;
      Store.save(KEYS.best, state.best);
    }
    Sound.clear();
    render();
    vehicleEls[state.lot.hero].classList.add('leaving');
    place(state.lot.hero, CONFIG.size + 1);
    clearTimer = setTimeout(() => showOverlay('cleared'), CONFIG.clearDelay);
  }

  function undo() {
    if (state.status !== 'playing' || !state.history.length) return;
    cancelDrag();
    const { i, from } = state.history.pop();
    state.positions[i] = from;
    state.selected = i;
    Sound.undo();
    render();
  }

  function togglePause() {
    if (state.status === 'playing') { cancelDrag(); state.status = 'paused'; } else if (state.status === 'paused') state.status = 'playing';
    else return;
    render();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; render(); showOverlay(null); } else if (state.status === 'paused') togglePause();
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

  /* ===== 9. 입력 ===== */
  function toBoard(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ui.board.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }

  function cancelDrag() {
    if (!drag) return;
    vehicleEls[drag.i].classList.remove('dragging');
    drag = null;
    render();
  }

  // 선택한 차와 같은 줄의 빈칸을 누르면 그쪽으로 갈 수 있는 데까지 미끄러진다.
  function slideToward(point) {
    const i = state.selected;
    if (i < 0) return;
    const v = state.lot.vehicles[i];
    const col = Math.floor((point.x - CONFIG.margin) / CONFIG.cell);
    const row = Math.floor((point.y - CONFIG.margin) / CONFIG.cell);
    if ((v.horizontal ? row : col) !== v.lane) return;
    const target = v.horizontal ? col : row;
    const { min, max } = Lot.range(state.lot.vehicles, state.positions, i);
    const wanted = target > state.positions[i] ? target - v.length + 1 : target;
    if (!moveTo(i, Math.max(min, Math.min(max, wanted)))) Sound.bump();
  }

  ui.board.addEventListener('pointerdown', (e) => {
    if (state.status !== 'playing' || e.button !== 0 || drag) return;
    Sound.unlock();
    const el = e.target.closest('.vehicle');
    const point = toBoard(e);
    if (!el) { slideToward(point); return; }
    const i = vehicleEls.indexOf(el);
    select(i);
    const horizontal = state.lot.vehicles[i].horizontal;
    drag = {
      i, pointer: e.pointerId, axis: horizontal ? 'x' : 'y', origin: horizontal ? point.x : point.y,
      range: Lot.range(state.lot.vehicles, state.positions, i), along: state.positions[i], active: false,
    };
    ui.board.setPointerCapture(e.pointerId);
  });

  ui.board.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const delta = toBoard(e)[drag.axis] - drag.origin;
    if (!drag.active && Math.abs(delta) < CONFIG.dragThreshold) return;
    drag.active = true;
    vehicleEls[drag.i].classList.add('dragging');
    drag.along = Math.max(drag.range.min, Math.min(drag.range.max, state.positions[drag.i] + delta / CONFIG.cell));
    place(drag.i, drag.along);
  });

  ui.board.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const { i, along } = drag;
    cancelDrag();
    moveTo(i, Math.round(along));
  });
  ui.board.addEventListener('pointercancel', cancelDrag);

  const ARROWS = {
    ArrowLeft: { horizontal: true, step: -1 }, ArrowRight: { horizontal: true, step: 1 },
    ArrowUp: { horizontal: false, step: -1 }, ArrowDown: { horizontal: false, step: 1 },
  };
  function nudge({ horizontal, step }) {
    if (state.status !== 'playing' || drag) return;
    if (state.selected < 0) select(state.lot.hero);
    const i = state.selected;
    const to = state.positions[i] + step;
    const { min, max } = Lot.range(state.lot.vehicles, state.positions, i);
    if (state.lot.vehicles[i].horizontal !== horizontal || to < min || to > max) Sound.bump();
    else moveTo(i, to);
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (ARROWS[e.code]) { e.preventDefault(); nudge(ARROWS[e.code]); return; }
    if (e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') loadStage(state.stage);
    else if (e.code === 'KeyZ') undo();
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
