/* Pair Match - original memory card game with procedural glyphs. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    mismatchDelay: 850,  // 틀린 두 장을 보여주는 시간(ms)
    clearDelay: 800,     // 마지막 쌍을 보여준 뒤 결과를 띄우기까지의 시간(ms)
    tick: 250,           // 시계 표시 갱신 주기(ms)
    glyphView: 100,      // 무늬 좌표계 한 변
  };
  // ratio는 카드의 가로/세로 비율. 열이 많은 판은 세로로 긴 카드를 써 판 높이를 확보한다.
  const LEVELS = [
    { id: 'small', cols: 4, rows: 3, ratio: 1 },
    { id: 'medium', cols: 4, rows: 4, ratio: 1 },
    { id: 'large', cols: 6, rows: 4, ratio: 0.75 },
  ].map((level) => {
    const pairs = (level.cols * level.rows) / 2;
    return { ...level, pairs, label: `${level.cols}×${level.rows} (${pairs}쌍)` };
  });
  const KEYS = { best: 'orcaArcade.pairMatch.best', muted: 'orcaArcade.muted' };
  const PALETTE = {
    ink: '#141414', card: '#fffdf8',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534',
    ochre: '#f5b82e', plum: '#6d28d9', teal: '#0e9aa7',
  };

  // 중심이 원점인 정다각형·별 꼭짓점. radii를 돌아가며 쓰면 별이 된다.
  function radial(count, radii, turn = -90) {
    return Array.from({ length: count }, (_, i) => {
      const angle = ((i * 360) / count + turn) * (Math.PI / 180);
      const r = radii[i % radii.length];
      return `${(50 + Math.cos(angle) * r).toFixed(1)},${(50 + Math.sin(angle) * r).toFixed(1)}`;
    }).join(' ');
  }

  // 무늬는 [태그, 속성] 도형의 목록이다. 색이 겹쳐도 윤곽만으로 구별되게 그린다.
  const GLYPHS = [
    { name: '마름모', shapes: [
      ['polygon', { points: '50,8 88,50 50,92 12,50', fill: PALETTE.vermilion }],
      ['polygon', { points: '50,30 68,50 50,70 32,50', fill: PALETTE.card }],
    ] },
    { name: '물결', shapes: [22, 50, 78].map((y, i) => ['path', {
      d: `M8 ${y + 8}Q22 ${y - 20} 36 ${y}T64 ${y}T92 ${y - 8}`, fill: 'none',
      stroke: i === 1 ? PALETTE.ink : PALETTE.cobalt, 'stroke-width': 11, 'stroke-linejoin': 'round',
    }]) },
    { name: '왕관', shapes: [
      ['polygon', { points: '12,74 12,26 32,46 50,16 68,46 88,26 88,74', fill: PALETTE.ochre }],
      ['rect', { x: 12, y: 74, width: 76, height: 14, fill: PALETTE.vermilion }],
    ] },
    { name: '해돋이 산', shapes: [
      ['circle', { cx: 66, cy: 34, r: 22, fill: PALETTE.vermilion }],
      ['polygon', { points: '42,26 82,88 6,88', fill: PALETTE.teal }],
    ] },
    { name: '번개', shapes: [
      ['polygon', { points: '58,6 20,56 46,56 38,94 80,40 53,40', fill: PALETTE.ochre }],
    ] },
    { name: '모래시계', shapes: [
      ['polygon', { points: '20,16 80,16 50,50', fill: PALETTE.card }],
      ['polygon', { points: '20,84 80,84 50,50', fill: PALETTE.plum }],
      ['path', { d: 'M14 14H86M14 86H86', fill: 'none', 'stroke-width': 10 }],
    ] },
    { name: '클로버', shapes: [
      ['path', { d: 'M50 54Q50 80 64 92', fill: 'none', 'stroke-width': 8 }],
      ...[[50, 28], [29, 58], [71, 58]].map(([cx, cy]) => ['circle', { cx, cy, r: 19, fill: PALETTE.forest }]),
    ] },
    { name: '고리', shapes: [
      ['circle', { cx: 50, cy: 50, r: 40, fill: PALETTE.teal }],
      ['circle', { cx: 50, cy: 50, r: 21, fill: PALETTE.card }],
    ] },
    { name: '별', shapes: [
      ['polygon', { points: radial(10, [44, 19]), fill: PALETTE.cobalt }],
    ] },
    { name: '화살표', shapes: [
      ['polygon', { points: '50,8 88,48 64,48 64,92 36,92 36,48 12,48', fill: PALETTE.vermilion }],
    ] },
    { name: '달', shapes: [
      ['path', { d: 'M62 10A41 41 0 1 0 90 66A34 34 0 0 1 62 10Z', fill: PALETTE.plum }],
    ] },
    { name: '십자', shapes: [
      ['polygon', { points: '36,10 64,10 64,36 90,36 90,64 64,64 64,90 36,90 36,64 10,64 10,36 36,36', fill: PALETTE.forest }],
    ] },
  ];
  // 뒷면은 어떤 무늬와도 헷갈리지 않도록 윤곽 없는 점 격자로 둔다
  const BACK = { name: '뒷면', shapes: [26, 50, 74].flatMap((cy) => [26, 50, 74].map((cx) => (
    ['circle', { cx, cy, r: cx === 50 && cy === 50 ? 9 : 5, fill: cx === 50 && cy === 50 ? PALETTE.ochre : PALETTE.card, stroke: 'none' }]
  ))) };

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
  };

  /* ===== 3. 카드 규칙 (DOM 비의존) ===== */
  const Deck = {
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    // 무늬 번호가 두 번씩 들어간 섞인 카드 더미
    deal(pairs) {
      const picks = Deck.shuffle(GLYPHS.map((_, i) => i)).slice(0, pairs);
      return Deck.shuffle([...picks, ...picks]);
    },
  };

  /* ===== 4. 시계: 일시정지한 시간은 세지 않는다 ===== */
  const Clock = (() => {
    let banked = 0;
    let since = null;
    const elapsed = () => banked + (since === null ? 0 : performance.now() - since);
    return {
      elapsed,
      isRunning: () => since !== null,
      start() { if (since === null) since = performance.now(); },
      stop() { banked = elapsed(); since = null; },
      reset() { banked = 0; since = null; },
      text() {
        const total = Math.floor(elapsed() / 1000);
        return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
      },
    };
  })();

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
      flip: () => tone('square', 420, 300, 0.05, 0.05),
      match: () => [523, 784].forEach((f, i) => tone('triangle', f, f * 1.01, 0.14, 0.13, i * 0.08)),
      miss: () => tone('sawtooth', 190, 120, 0.16, 0.05),
      clear: () => [392, 494, 587, 784, 988].forEach((f, i) => tone('triangle', f, f * 1.01, 0.18, 0.13, i * 0.09)),
    };
  })();

  /* ===== 6. 상태 ===== */
  const state = {
    status: 'ready',     // ready | playing | paused | cleared
    level: LEVELS[0],
    deck: [],            // 칸마다 무늬 번호
    open: [],            // 지금 뒤집어 둔 칸 (최대 두 장)
    matched: new Set(),
    moves: 0,
    cursor: 0,
    best: Math.max(0, parseInt(Store.load(KEYS.best), 10) || 0),   // 지금까지 완성한 판 수
  };
  let mismatchTimer = 0;
  let clearTimer = 0;
  const pairsFound = () => state.matched.size / 2;

  /* ===== 7. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), wrap: $('boardWrap'), levels: $('levels'),
    pairs: $('pairs'), moves: $('moves'), time: $('time'), best: $('best'),
    restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  let cards = [];        // 카드 버튼 요소

  function drawGlyph(glyph) {
    const make = (tag, attrs) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      return el;
    };
    const root = make('svg', {
      viewBox: `0 0 ${CONFIG.glyphView} ${CONFIG.glyphView}`, 'aria-hidden': 'true',
      stroke: PALETTE.ink, 'stroke-width': 4, 'stroke-linejoin': 'miter',
    });
    glyph.shapes.forEach(([tag, attrs]) => root.appendChild(make(tag, attrs)));
    return root;
  }

  function element(tag, className, ...children) {
    const el = document.createElement(tag);
    el.className = className;
    el.append(...children);
    return el;
  }

  function drawCard(glyphIndex, i) {
    const card = element('button', 'card', element('span', 'card-inner',
      element('span', 'side back', drawGlyph(BACK)),
      element('span', 'side front', drawGlyph(GLYPHS[glyphIndex]))));
    card.type = 'button';
    card.addEventListener('focus', () => setCursor(i));
    card.addEventListener('click', () => { Sound.unlock(); flip(i); });
    return card;
  }

  function buildBoard() {
    const { cols, rows, ratio } = state.level;
    ui.board.style.setProperty('--cols', cols);
    ui.board.style.setProperty('--rows', rows);
    ui.board.style.setProperty('--card-ratio', ratio);
    cards = state.deck.map(drawCard);
    ui.board.replaceChildren(...cards);
  }

  function renderCard(card, i) {
    const matched = state.matched.has(i);
    const open = matched || state.open.includes(i);
    card.classList.toggle('open', open);
    card.classList.toggle('matched', matched);
    card.classList.toggle('wrong', !matched && state.open.length === 2 && open);
    card.tabIndex = i === state.cursor ? 0 : -1;
    const { cols } = state.level;
    const face = open ? GLYPHS[state.deck[i]].name : '뒷면';
    card.setAttribute('aria-label', `${Math.floor(i / cols) + 1}행 ${(i % cols) + 1}열, ${face}${matched ? ', 짝 찾음' : ''}`);
  }

  function render() {
    cards.forEach(renderCard);
    ui.pairs.textContent = `${pairsFound()}/${state.level.pairs}`;
    ui.moves.textContent = String(state.moves);
    ui.best.textContent = String(state.best);
    ui.pause.disabled = state.status !== 'playing' && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
    for (const button of ui.levels.children) {
      button.setAttribute('aria-pressed', String(button.dataset.level === state.level.id));
    }
    renderTime();
  }

  function renderTime() { ui.time.textContent = Clock.text(); }

  const OVERLAYS = {
    ready: () => ({
      title: 'Pair Match',
      text: '카드를 두 장씩 뒤집어 같은 무늬를 찾으세요.\n모든 쌍을 찾으면 완성입니다.',
      button: '시작',
      hint: '시계는 첫 카드를 뒤집을 때부터 움직입니다',
    }),
    paused: () => ({ title: '일시정지', text: '쉬는 동안 카드와 시계를 멈춰 둡니다.', button: '계속하기', hint: 'Esc 또는 P로 계속, R로 새로 섞기' }),
    cleared: () => ({
      title: '모두 찾았습니다',
      text: `${state.level.pairs}쌍을 ${state.moves}번 만에, ${Clock.text()} 걸려 찾았습니다.`,
      button: '한 판 더',
      hint: 'Enter 또는 R로 카드를 새로 섞습니다',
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
  // 카드를 새로 섞어 판을 연다. 같은 배치를 다시 주면 외운 자리로 풀 수 있어 되돌리지 않는다.
  function begin(status = 'playing') {
    clearTimeout(mismatchTimer);
    clearTimeout(clearTimer);
    Clock.reset();
    state.deck = Deck.deal(state.level.pairs);
    state.open = [];
    state.matched = new Set();
    state.moves = 0;
    state.cursor = 0;
    state.status = status;
    buildBoard();
    render();
    showOverlay(status === 'playing' ? null : status);
  }

  function chooseLevel(level) {
    state.level = level;
    begin(state.status === 'ready' ? 'ready' : 'playing');
  }

  function setCursor(i) {
    cards[state.cursor].tabIndex = -1;
    cards[i].tabIndex = 0;
    state.cursor = i;
  }

  function flip(i) {
    if (state.status !== 'playing' || state.open.length === 2) return;
    if (state.open.includes(i) || state.matched.has(i)) return;
    Clock.start();
    state.open.push(i);
    if (state.open.length === 2) judge();
    else Sound.flip();
    render();
  }

  function judge() {
    const [a, b] = state.open;
    state.moves += 1;
    if (state.deck[a] !== state.deck[b]) {
      Sound.miss();
      scheduleHide();
      return;
    }
    state.matched.add(a).add(b);
    state.open = [];
    if (state.matched.size === state.deck.length) finish();
    else Sound.match();
  }

  function scheduleHide() {
    mismatchTimer = setTimeout(() => { state.open = []; render(); }, CONFIG.mismatchDelay);
  }

  function finish() {
    Clock.stop();
    state.status = 'cleared';
    state.best += 1;
    Store.save(KEYS.best, state.best);
    Sound.clear();
    clearTimer = setTimeout(() => showOverlay('cleared'), CONFIG.clearDelay);
  }

  function togglePause() {
    if (state.status === 'playing') {
      state.status = 'paused';
      Clock.stop();
      clearTimeout(mismatchTimer);
    } else if (state.status === 'paused') {
      state.status = 'playing';
      if (state.moves > 0 || state.open.length > 0) Clock.start();
      if (state.open.length === 2) scheduleHide();
    } else return;
    render();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; render(); showOverlay(null); }
    else if (state.status === 'paused') togglePause();
    else if (state.status === 'cleared') begin();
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
  const ARROWS = { ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowDown: [1, 0], ArrowLeft: [0, -1] };

  function moveCursor([dr, dc]) {
    if (state.status !== 'playing') return;
    const { cols, rows } = state.level;
    const r = Math.floor(state.cursor / cols) + dr;
    const c = (state.cursor % cols) + dc;
    const inside = r >= 0 && c >= 0 && r < rows && c < cols;
    cards[inside ? r * cols + c : state.cursor].focus({ preventScroll: true });
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (e.code in ARROWS) { e.preventDefault(); moveCursor(ARROWS[e.code]); return; }
    if (e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') begin();
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('button, a')) proceed();
  });

  const autoPause = () => { if (state.status === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); Sound.unlock(); fn(); });
  }
  LEVELS.forEach((level) => {
    const button = element('button', '', level.label);
    button.type = 'button';
    button.dataset.level = level.id;
    bindClick(button, () => chooseLevel(level));
    ui.levels.appendChild(button);
  });
  bindClick(ui.button, proceed);
  bindClick(ui.restart, () => begin());
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  setInterval(() => { if (Clock.isRunning()) renderTime(); }, CONFIG.tick);
  renderMute();
  begin('ready');
})();
