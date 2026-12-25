/* Pop Mole - 3×3 두더지 잡기 60초 반응 게임. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.popMole.best';
  const MUTE_KEY = 'orcaArcade.muted';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const ROUND_TIME = 60;
  const MAX_FRAME = 0.1;
  const LOW_TIME = 10;

  // 왼쪽 위부터 차례로. 숫자는 숫자 키패드의 실제 배열을 따른다.
  const HOLE_KEYS = [
    ['Q', '7'], ['W', '8'], ['E', '9'],
    ['A', '4'], ['S', '5'], ['D', '6'],
    ['Z', '1'], ['X', '2'], ['C', '3'],
  ];
  const KEY_TO_HOLE = new Map(HOLE_KEYS.flatMap(([letter, digit], i) => (
    [[`Key${letter}`, i], [`Digit${digit}`, i], [`Numpad${digit}`, i]])));

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#dccfb2', vermilion: '#d93b2b',
    cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', blush: '#f0b3aa',
  };

  // stay: 기본 노출 시간에 곱하는 비율, weight: 등장 비중
  const KINDS = {
    cobalt: { points: 100, stay: 1, weight: 36, fill: COLOR.cobalt },
    forest: { points: 100, stay: 1, weight: 34, fill: COLOR.forest },
    golden: { points: 300, stay: 0.68, weight: 10, fill: COLOR.ochre },
    hazard: { points: -150, stay: 1.1, weight: 20, fill: COLOR.vermilion },
  };
  const LEGEND = [
    { kind: 'cobalt', name: '두더지' }, { kind: 'forest', name: '두더지' },
    { kind: 'golden', name: '황금' }, { kind: 'hazard', name: '가시덩이' },
  ];

  // [시작 값, 종료 값]: 남은 시간이 줄수록 빨라진다.
  const STAY = [1.25, 0.62];
  const SPAWN_GAP = [0.8, 0.4];
  const MAX_UP = [2, 4];
  const FIRST_SPAWN = 0.5;
  const COMBO_STEP = 5;
  const COMBO_BONUS = 200;
  const HIT_TIME = 0.32;   // 맞은 표정과 점수를 보여 주는 시간
  const LEAVE_TIME = 0.14; // 막 숨은 굴을 눌러도 실수로 치지 않는 여유

  const $ = (id) => document.getElementById(id);
  const ui = {
    score: $('score'), best: $('best'), combo: $('combo'), time: $('time'), fill: $('timerFill'),
    board: $('board'), legend: $('legend'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  // ---------- 저장소 (사생활 보호 모드 등에서 막혀도 게임은 계속된다) ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 시 무시 */ } }

  // ---------- 합성 사운드 ----------
  let audio = null;
  let muted = load(MUTE_KEY) === '1';

  // 브라우저는 사용자 입력 이후에만 소리를 허용하므로 입력 핸들러에서 호출한다.
  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function envelope(volume, start, duration) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(audio.destination);
    return gain;
  }

  function tone(type, from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    osc.connect(envelope(volume, start, duration));
    osc.start(start);
    osc.stop(start + duration);
  }

  function noise(duration, cutoff, volume) {
    if (muted || !audio) return;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(envelope(volume, audio.currentTime, duration));
    source.start();
  }

  const sfx = {
    pop: () => tone('triangle', 260, 420, 0.06, 0.045),
    hit: () => { noise(0.06, 1400, 0.14); tone('square', 420 + Math.min(combo, 12) * 30, 260, 0.09, 0.06); },
    golden: () => [880, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.12, 0.1, i * 0.05)),
    combo: () => [659, 784, 988].forEach((f, i) => tone('triangle', f, f, 0.12, 0.09, 0.08 + i * 0.06)),
    hazard: () => { noise(0.25, 500, 0.24); tone('sawtooth', 180, 60, 0.28, 0.12); },
    empty: () => tone('triangle', 160, 110, 0.08, 0.1),
    tick: () => tone('square', 900, 880, 0.04, 0.035),
    end: () => [523, 392, 523, 784].forEach((f, i) => tone('triangle', f, f, 0.2, 0.12, i * 0.14)),
  };

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let remaining = ROUND_TIME;
  let spawnIn = FIRST_SPAWN;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let caught = 0;
  let lastHole = -1;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let savedBest = best;
  let bestAtStart = best;
  let holes = []; // { state: 'empty' | 'up' | 'hit' | 'miss' | 'leaving', kind, timer, el, target, pop }

  const lerp = ([from, to], t) => from + (to - from) * t;
  const progress = () => 1 - remaining / ROUND_TIME;

  // ---------- 그림 (모두 직접 그린 SVG) ----------
  function svg(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
    if (parent) parent.append(el);
    return el;
  }
  const INK = { stroke: COLOR.ink, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  const LINE = { ...INK, fill: 'none' };

  function drawHitEyes(parent) {
    const group = svg('g', { class: 'eyes-hit' }, parent);
    for (const x of [82, 118]) svg('path', { ...LINE, d: `M${x - 6} 62 l12 12 m0 -12 l-12 12` }, group);
  }

  function drawMole(parent, kind) {
    const { fill } = KINDS[kind];
    if (kind === 'golden') svg('path', { ...INK, fill: COLOR.vermilion, d: 'M76 38 L72 12 L88 24 L100 6 L112 24 L128 12 L124 38 Z' }, parent);
    else for (const x of [66, 134]) svg('circle', { ...INK, fill, cx: x, cy: 51, r: 10 }, parent);
    svg('path', { ...INK, fill, d: 'M54 170 V80 C54 48 74 32 100 32 C126 32 146 48 146 80 V170 Z' }, parent);
    svg('ellipse', { fill: COLOR.card, cx: 100, cy: 142, rx: 28, ry: 34 }, parent);
    const eyes = svg('g', { class: 'eyes' }, parent);
    for (const x of [82, 118]) {
      svg('circle', { ...INK, 'stroke-width': 3, fill: COLOR.card, cx: x, cy: 67, r: 9 }, eyes);
      svg('circle', { fill: COLOR.ink, cx: x + (x < 100 ? 2 : -2), cy: 68, r: 4.5 }, eyes);
    }
    drawHitEyes(parent);
    svg('path', { ...LINE, 'stroke-width': 3, d: 'M72 88 L50 83 M72 94 L50 97 M128 88 L150 83 M128 94 L150 97' }, parent);
    svg('rect', { ...INK, 'stroke-width': 3, fill: COLOR.card, x: 92, y: 98, width: 16, height: 14 }, parent);
    svg('path', { ...LINE, 'stroke-width': 3, d: 'M100 98 V112' }, parent);
    svg('ellipse', { ...INK, fill: COLOR.blush, cx: 100, cy: 91, rx: 24, ry: 13 }, parent);
    svg('ellipse', { fill: COLOR.ink, cx: 100, cy: 84, rx: 9, ry: 6 }, parent);
  }

  function drawHazard(parent) {
    const spikes = [];
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 42 : 64;
      spikes.push(`${(100 + Math.cos(angle) * r).toFixed(1)},${(82 + Math.sin(angle) * r).toFixed(1)}`);
    }
    svg('polygon', { ...INK, fill: COLOR.vermilion, points: spikes.join(' ') }, parent);
    svg('circle', { ...INK, fill: COLOR.ink, cx: 100, cy: 82, r: 33 }, parent);
    const eyes = svg('g', { class: 'eyes' }, parent);
    svg('path', { fill: COLOR.ochre, d: 'M76 66 L95 76 L79 83 Z M124 66 L105 76 L121 83 Z' }, eyes);
    const hit = svg('g', { class: 'eyes-hit' }, parent);
    svg('path', { fill: COLOR.ochre, d: 'M74 62 L96 74 L77 84 Z M126 62 L104 74 L123 84 Z' }, hit);
    svg('path', { ...LINE, stroke: COLOR.ochre, d: 'M82 99 L88 92 L94 99 L100 92 L106 99 L112 92 L118 99' }, parent);
  }

  function drawTarget(parent, kind) {
    parent.replaceChildren();
    if (kind === 'hazard') drawHazard(parent);
    else drawMole(parent, kind);
  }

  function buildHole(index) {
    const [letter, digit] = HOLE_KEYS[index];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'hole';
    el.setAttribute('aria-label', `굴 ${letter} 또는 ${digit}`);

    const art = svg('svg', { viewBox: '0 0 200 170', 'aria-hidden': 'true' }, el);
    const clip = svg('clipPath', { id: `burrow${index}` }, art);
    svg('path', { d: 'M0 -20 H200 V134 H162 A62 17 0 0 1 38 134 H0 Z' }, clip);
    svg('path', { ...INK, fill: COLOR.sand, d: 'M14 162 C20 132 38 114 100 114 C162 114 180 132 186 162 Z' }, art);
    svg('ellipse', { ...INK, fill: COLOR.ink, cx: 100, cy: 134, rx: 62, ry: 17 }, art);
    const opening = svg('g', { 'clip-path': `url(#burrow${index})` }, art);
    const target = svg('g', { class: 'squash' }, svg('g', { class: 'target' }, opening));
    svg('path', { ...LINE, d: 'M38 134 A62 17 0 0 0 162 134' }, art);
    svg('path', { ...LINE, 'stroke-width': 3, d: 'M34 152 h12 M150 155 h14 M92 158 h10' }, art);

    const keys = document.createElement('span');
    keys.className = 'keys';
    for (const key of [letter, digit]) {
      const cap = document.createElement('kbd');
      cap.textContent = key;
      keys.append(cap);
    }
    const pop = document.createElement('span');
    pop.className = 'pop';
    el.append(keys, pop);

    // 반응 속도를 위해 누르는 순간 판정하고, click은 키보드·보조기기 입력에만 쓴다.
    el.addEventListener('pointerdown', (e) => { if (e.button === 0) { unlockAudio(); whack(index); } });
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('click', (e) => { if (e.detail === 0) { unlockAudio(); whack(index); } });
    ui.board.append(el);
    return { state: 'empty', kind: null, timer: 0, el, target, pop };
  }

  function buildLegend() {
    for (const { kind, name } of LEGEND) {
      const item = document.createElement('span');
      item.className = kind === 'hazard' ? 'legend-item danger' : 'legend-item';
      drawTarget(svg('svg', { viewBox: '30 0 140 146', 'aria-hidden': 'true' }, item), kind);
      const points = document.createElement('b');
      points.textContent = signed(KINDS[kind].points);
      item.append(name, points);
      ui.legend.append(item);
    }
  }

  // ---------- 진행 ----------
  const signed = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

  function setHole(hole, state, timer = 0) {
    hole.state = state;
    hole.timer = timer;
    const { classList } = hole.el;
    classList.toggle('up', state === 'up');
    classList.toggle('hit', state === 'hit');
    classList.toggle('good', state === 'hit' && hole.kind !== 'hazard');
    classList.toggle('bad', state === 'miss' || (state === 'hit' && hole.kind === 'hazard'));
  }

  function resetGame() {
    bestAtStart = best;
    remaining = ROUND_TIME;
    spawnIn = FIRST_SPAWN;
    score = combo = maxCombo = caught = 0;
    lastHole = -1;
    for (const hole of holes) setHole(hole, 'empty');
  }

  function pickKind() {
    // 가시덩이는 한 번에 하나만 나온다.
    const hazardUp = holes.some((h) => h.state === 'up' && h.kind === 'hazard');
    const pool = Object.entries(KINDS).filter(([kind]) => kind !== 'hazard' || !hazardUp);
    let roll = Math.random() * pool.reduce((sum, [, k]) => sum + k.weight, 0);
    for (const [kind, { weight }] of pool) { roll -= weight; if (roll < 0) return kind; }
    return pool[0][0];
  }

  function popUp(index, kind) {
    const hole = holes[index];
    hole.kind = kind;
    drawTarget(hole.target, kind);
    setHole(hole, 'up', lerp(STAY, progress()) * KINDS[kind].stay);
    lastHole = index;
    sfx.pop();
  }

  function spawn() {
    const free = holes.map((_, i) => i).filter((i) => holes[i].state === 'empty' && i !== lastHole);
    const up = holes.filter((h) => h.state === 'up').length;
    if (!free.length || up >= Math.round(lerp(MAX_UP, progress()))) return;
    popUp(free[Math.floor(Math.random() * free.length)], pickKind());
  }

  function whack(index) {
    if (mode !== 'playing') return;
    const hole = holes[index];
    if (hole.state === 'empty') {
      combo = 0;
      hole.pop.textContent = '헛침';
      setHole(hole, 'miss', HIT_TIME);
      sfx.empty();
      return;
    }
    if (hole.state !== 'up') return; // 이미 맞았거나 막 숨은 굴

    let gain = KINDS[hole.kind].points;
    if (hole.kind === 'hazard') {
      combo = 0;
      sfx.hazard();
    } else {
      combo++;
      caught++;
      maxCombo = Math.max(maxCombo, combo);
      if (hole.kind === 'golden') sfx.golden(); else sfx.hit();
      if (combo % COMBO_STEP === 0) { gain += COMBO_BONUS; sfx.combo(); }
    }
    score = Math.max(0, score + gain);
    best = Math.max(best, score);
    hole.pop.textContent = signed(gain);
    setHole(hole, 'hit', HIT_TIME);
  }

  function update(dt) {
    if (mode !== 'playing') return;
    const before = Math.ceil(remaining);
    remaining = Math.max(0, remaining - dt);
    if (remaining === 0) { endGame(); return; }
    if (remaining < LOW_TIME && Math.ceil(remaining) < before) sfx.tick();

    for (const hole of holes) {
      if (hole.state === 'empty') continue;
      hole.timer -= dt;
      if (hole.timer > 0) continue;
      if (hole.state === 'up' || hole.state === 'hit') setHole(hole, 'leaving', LEAVE_TIME);
      else setHole(hole, 'empty');
    }
    spawnIn -= dt;
    if (spawnIn <= 0) {
      spawn();
      spawnIn += lerp(SPAWN_GAP, progress());
    }
  }

  function endGame() {
    saveBest();
    for (const hole of holes) setHole(hole, 'empty');
    setMode('gameover');
    const record = score > bestAtStart ? ' 최고 기록입니다!' : '';
    showOverlay('시간 종료', `${score}점. ${caught}마리 잡고 최대 ${maxCombo}콤보를 이었습니다.${record}`, '다시 하기', 'Enter 또는 R로 다시 시작');
    sfx.end();
  }

  function updateHud() {
    setText(ui.score, pad6(score));
    setText(ui.best, pad6(best));
    setText(ui.combo, String(combo));
    setText(ui.time, (Math.ceil(remaining * 10) / 10).toFixed(1));
    const low = remaining <= LOW_TIME;
    ui.time.classList.toggle('low', low);
    ui.fill.classList.toggle('low', low);
    ui.fill.style.transform = `scaleX(${remaining / ROUND_TIME})`;
  }

  // ---------- 화면 모드와 공용 UI ----------
  const pad6 = (n) => String(n).padStart(6, '0');
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    if (mode === 'paused') showOverlay('일시정지', '준비되면 이어서 진행하세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
  }

  function togglePause() {
    if (mode === 'playing') { saveBest(); setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function newGame() {
    saveBest();
    resetGame();
    setMode('playing');
  }

  function saveBest() {
    if (best > savedBest) { savedBest = best; save(BEST_KEY, best); }
  }

  function setMuted(value) {
    muted = value;
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
  }

  function toggleMute() {
    setMuted(!muted);
    save(MUTE_KEY, muted ? '1' : '0');
    unlockAudio();
  }

  // ---------- 입력과 실행 ----------
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') { if (mode !== 'start') newGame(); }
    else if (e.code === 'Enter' && (mode === 'start' || mode === 'gameover')) newGame();
    else if (e.code === 'Space' && mode === 'start') newGame();
    else if (KEY_TO_HOLE.has(e.code)) whack(KEY_TO_HOLE.get(e.code));
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('pagehide', saveBest);

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  let last = 0;
  function frame(now) {
    update(Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000)));
    last = now;
    updateHud();
    requestAnimationFrame(frame);
  }

  holes = HOLE_KEYS.map((_, i) => buildHole(i));
  buildLegend();
  resetGame();
  setMuted(muted);
  setMode('start');
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
