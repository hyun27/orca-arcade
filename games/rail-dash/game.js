/* Rail Dash - 세 갈래 선로 고속 회피 러너. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.railDash.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120; // 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const TAU = Math.PI * 2;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
  const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
  const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
  const JUMP_KEYS = new Set(['ArrowUp', 'KeyW', 'Space']);

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#efe8d8', sandDark: '#e4dac4', muted: '#52504a', dot: 'rgba(20, 20, 20, 0.13)',
    vermilion: '#d93b2b', vermilionDark: '#a82a1d', cobalt: '#1d4ed8', cobaltDark: '#163a9e', cobaltLight: '#7d9bee',
    forest: '#166534', forestLight: '#5f9a74', ochre: '#f5b82e', plum: '#6d28d9',
  };

  // 원근 투영: 가로는 선로 단위(-1, 0, 1), 앞뒤는 m, 높이는 기체 위치 기준 px
  const VIEW = { horizon: 185, ground: 505, laneWidth: 185, focal: 6, far: 72, near: -2.4, follow: 0.35 };
  const LANES = [-1, 0, 1];
  const TRACK_HALF = 1.5;
  const TRACK_END = 900; // 선로 자체는 지평선에 닿을 만큼 멀리 그린다
  const TIE_LENGTH = 2;
  const TREE_GAP = 11;
  const FADE_IN = 10; // 지평선 근처에서 물체가 서서히 나타나는 구간(m)

  // 속도는 시간이 지날수록 최고 속도에 부드럽게 가까워진다.
  const SPEED = { min: 17, max: 42, ease: 48, display: 3.6 };
  const LANE_TIME = 0.13;
  const JUMP = { time: 0.62, height: 125, buffer: 0.14 };

  const BLOCK = { height: 165, half: 0.41, depth: 1.4 };
  const BAR = { height: 46, half: 0.45, depth: 0.5 };
  const HIT = { lane: 0.62, depth: 0.6 };
  const COIN = { r: 21, height: 40, score: 25, gap: 2.6, reachZ: 0.9, reachH: 58 };

  const FIRST_ROW = 48;
  const ROW_TIME = { start: 1.35, min: 0.86, ease: 40 }; // 장애물 줄 사이의 시간 간격(초)

  // 줄 구성: B = 벽(선로 변경), b = 가로대(점프 가능), . = 빈 선로. 모든 줄에 지나갈 수 있는 선로가 하나 이상 있다.
  const PATTERNS = [
    { from: 0, weight: 3, row: 'B..' }, { from: 0, weight: 3, row: '.B.' }, { from: 0, weight: 3, row: '..B' },
    { from: 0, weight: 2, row: 'b..' }, { from: 0, weight: 2, row: '.b.' }, { from: 0, weight: 2, row: '..b' },
    { from: 6, weight: 2, row: 'bbb' }, { from: 6, weight: 3, row: 'B.b' }, { from: 6, weight: 3, row: 'b.B' },
    { from: 12, weight: 4, row: 'BB.' }, { from: 12, weight: 4, row: '.BB' }, { from: 12, weight: 4, row: 'B.B' },
    { from: 20, weight: 3, row: 'BbB' }, { from: 20, weight: 3, row: 'bBB' }, { from: 20, weight: 3, row: 'BBb' },
  ];
  const COIN_CHANCE = 0.65;

  const FLASH_TIME = 0.35;
  const POPUP_TIME = 0.7;
  const CRASH_TIME = 0.9;
  const INTRO_TIME = 1.4;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const backCtx = backdrop.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), coins: $('coins'), speed: $('speed'),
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
    lane: () => tone('triangle', 340, 520, 0.08, 0.08),
    jump: () => tone('triangle', 280, 720, 0.2, 0.11),
    land: () => noise(0.08, 420, 0.12),
    coin: () => { tone('triangle', 880, 890, 0.07, 0.09); tone('triangle', 1320, 1330, 0.12, 0.09, 0.06); },
    crash: () => { noise(0.5, 620, 0.32); tone('sawtooth', 200, 42, 0.45, 0.13); },
    gameOver: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, i * 0.22)),
  };

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let phase = 'run';  // run | crash
  let time = 0;       // 달린 시간
  let crashTime = 0;
  let distance = 0;
  let speed = SPEED.min;
  let coins = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let savedBest = best;
  let bestAtStart = best;
  let flash = 0;
  let nextRow = FIRST_ROW;
  let obstacles = []; // { kind: 'block' | 'bar', lane, at }
  let tokens = [];    // { lane, at, height }
  let particles = [];
  let popups = [];
  const craft = { lane: 0, x: 0, height: 0, air: 0, buffer: 0 };

  const score = () => Math.floor(distance) + coins * COIN.score;

  function resetGame() {
    bestAtStart = best;
    phase = 'run';
    time = 0;
    crashTime = 0;
    distance = 0;
    speed = SPEED.min;
    coins = 0;
    flash = 0;
    nextRow = FIRST_ROW;
    obstacles = [];
    tokens = [];
    particles = [];
    popups = [];
    Object.assign(craft, { lane: 0, x: 0, height: 0, air: 0, buffer: 0 });
    fillTrack();
  }

  function updateHud() {
    setText(ui.score, pad6(score()));
    setText(ui.best, pad6(best));
    setText(ui.coins, String(coins));
    setText(ui.speed, String(mode === 'start' ? 0 : Math.round(speed * SPEED.display)));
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
    if (mode === 'playing') { releaseInput(); saveBest(); setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function newGame() {
    saveBest();
    resetGame();
    releaseInput();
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

  // ---------- 파편과 점수 표시 ----------
  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = power * (0.25 + Math.random() * 0.75);
      const life = 0.3 + Math.random() * 0.45;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, max: life, size: 3 + Math.random() * 4, color });
    }
  }

  function addPopup(x, y, text, color) { popups.push({ x, y, text, color, life: POPUP_TIME }); }

  function updateEffects(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for (const p of popups) { p.y -= 34 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    popups = popups.filter((p) => p.life > 0);
    flash = Math.max(0, flash - dt);
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.font = `900 20px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of popups) {
      ctx.globalAlpha = Math.min(1, (p.life / POPUP_TIME) * 2);
      ctx.strokeStyle = COLOR.card;
      ctx.lineWidth = 5;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    if (flash > 0) {
      ctx.globalAlpha = (flash / FLASH_TIME) * 0.4;
      ctx.fillStyle = COLOR.vermilion;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(text, y) {
    ctx.font = `900 30px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(text).width + 48;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(W / 2 - width / 2 + 5, y - 25 + 5, width, 50);
    ctx.fillStyle = COLOR.card;
    ctx.fillRect(W / 2 - width / 2, y - 25, width, 50);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(W / 2 - width / 2, y - 25, width, 50);
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(text, W / 2, y + 1);
  }

  // ---------- 코스 생성 ----------
  function pickPattern() {
    const pool = PATTERNS.filter((p) => time >= p.from);
    let roll = Math.random() * pool.reduce((sum, p) => sum + p.weight, 0);
    return pool.find((p) => (roll -= p.weight) < 0) || pool[0];
  }

  const jumpHeight = (t) => Math.max(0, 4 * JUMP.height * (t / JUMP.time) * (1 - t / JUMP.time));

  function addCoins(row, at, gap) {
    const open = LANES.filter((lane, i) => row[i] !== 'B');
    const lane = open[Math.floor(Math.random() * open.length)];
    if (row[lane + 1] === 'b') {
      // 가로대 위에는 점프 궤적을 따라 코인을 놓는다.
      for (const step of [-1, 0, 1]) {
        const offset = step * COIN.gap;
        tokens.push({ lane, at: at + offset, height: COIN.height + jumpHeight(JUMP.time / 2 + offset / speed) });
      }
      return;
    }
    const count = Math.min(5, Math.floor((gap * 0.55) / COIN.gap));
    for (let i = 0; i < count; i++) tokens.push({ lane, at: at - i * COIN.gap, height: COIN.height });
  }

  function fillTrack() {
    while (nextRow < distance + VIEW.far) {
      const { row } = pickPattern();
      LANES.forEach((lane, i) => {
        if (row[i] !== '.') obstacles.push({ kind: row[i] === 'B' ? 'block' : 'bar', lane, at: nextRow });
      });
      const seconds = ROW_TIME.min + (ROW_TIME.start - ROW_TIME.min) * Math.exp(-time / ROW_TIME.ease);
      const gap = speed * seconds;
      if (Math.random() < COIN_CHANCE) addCoins(row, nextRow, gap);
      nextRow += gap;
    }
  }

  // ---------- 시뮬레이션 ----------
  function switchLane(dir) {
    const lane = Math.max(-1, Math.min(1, craft.lane + dir));
    if (lane === craft.lane) return;
    craft.lane = lane;
    sfx.lane();
  }

  function updateCraft(dt) {
    const move = dt / LANE_TIME;
    craft.x += Math.max(-move, Math.min(move, craft.lane - craft.x));
    craft.buffer = Math.max(0, craft.buffer - dt);
    if (craft.air > 0) {
      craft.air = Math.max(0, craft.air - dt);
      craft.height = jumpHeight(JUMP.time - craft.air);
      if (craft.air === 0) sfx.land();
    }
    // 착지 직전에 누른 점프도 받아 준다.
    if (craft.air === 0 && craft.buffer > 0) {
      craft.buffer = 0;
      craft.air = JUMP.time;
      sfx.jump();
    }
  }

  function collectCoins() {
    tokens = tokens.filter((coin) => {
      const z = coin.at - distance;
      if (z < VIEW.near) return false;
      const near = Math.abs(z) < COIN.reachZ && Math.abs(coin.lane - craft.x) < HIT.lane
        && Math.abs(coin.height - COIN.height - craft.height) < COIN.reachH;
      if (!near) return true;
      coins += 1;
      const p = project(coin.lane, coin.height, 0);
      addPopup(p.x, p.y - 46, `+${COIN.score}`, COLOR.ink);
      burst(p.x, p.y, COLOR.ochre, 7, 150);
      sfx.coin();
      return false;
    });
  }

  function findCollision() {
    return obstacles.find((o) => {
      const { depth, height } = o.kind === 'block' ? BLOCK : BAR;
      const z = o.at - distance;
      return z < HIT.depth && z + depth > -HIT.depth && Math.abs(o.lane - craft.x) < HIT.lane && craft.height < height;
    });
  }

  function crash() {
    phase = 'crash';
    crashTime = 0;
    flash = FLASH_TIME;
    const p = project(craft.x, craft.height + 30, 0);
    burst(p.x, p.y, COLOR.forest, 20, 280);
    burst(p.x, p.y, COLOR.vermilion, 14, 240);
    burst(p.x, p.y, COLOR.ink, 14, 200);
    sfx.crash();
    saveBest();
  }

  function finishGame() {
    setMode('gameover');
    sfx.gameOver();
    const record = score() > bestAtStart ? ' 최고 기록을 새로 세웠습니다!' : '';
    showOverlay('게임 오버', `${Math.floor(distance)}m를 달리고 코인 ${coins}개를 모아 ${score()}점을 얻었습니다.${record}`, '다시 하기', 'Enter 또는 R로 다시 시작');
  }

  function update(dt) {
    if (mode !== 'playing') return;
    updateEffects(dt);
    if (phase === 'crash') {
      crashTime += dt;
      if (crashTime >= CRASH_TIME) finishGame();
      return;
    }
    time += dt;
    speed = SPEED.max - (SPEED.max - SPEED.min) * Math.exp(-time / SPEED.ease);
    distance += speed * dt;
    updateCraft(dt);
    collectCoins();
    obstacles = obstacles.filter((o) => o.at - distance > VIEW.near);
    fillTrack();
    best = Math.max(best, score());
    if (findCollision()) crash();
  }

  // ---------- 그리기 ----------
  function project(x, height, z) {
    const scale = VIEW.focal / (VIEW.focal + z);
    return {
      x: W / 2 + (x - craft.x * VIEW.follow) * VIEW.laneWidth * scale,
      y: VIEW.horizon + (VIEW.ground - VIEW.horizon - height) * scale,
      scale,
    };
  }

  function polygon(c, points, fill, line = 0) {
    c.beginPath();
    for (const p of points) c.lineTo(p.x, p.y);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (line) { c.strokeStyle = COLOR.ink; c.lineWidth = line; c.lineJoin = 'round'; c.stroke(); }
  }

  const lineFor = (scale) => Math.max(0.8, Math.min(3, 3 * scale));

  function drawBackdrop(c) {
    c.fillStyle = COLOR.card;
    c.fillRect(0, 0, W, H);
    c.fillStyle = COLOR.dot;
    for (let y = 10; y < VIEW.horizon; y += 20) for (let x = 10; x < W; x += 20) c.fillRect(x, y, 2, 2);

    // 해: 인쇄물처럼 아래로 갈수록 가로줄로 잘린다.
    c.beginPath();
    c.arc(W / 2, VIEW.horizon, 118, Math.PI, 0);
    c.fillStyle = COLOR.ochre;
    c.fill();
    c.strokeStyle = COLOR.ink;
    c.lineWidth = 2.5;
    c.stroke();
    c.fillStyle = COLOR.card;
    for (let i = 0; i < 4; i++) c.fillRect(W / 2 - 116, VIEW.horizon - 20 - i * 19, 232, 7 - i * 1.4);

    const hills = [
      { color: COLOR.forestLight, points: [[-10, 0], [-10, 62], [70, 104], [150, 48], [205, 76], [310, 0]] },
      { color: COLOR.forestLight, points: [[500, 0], [590, 70], [640, 46], [730, 112], [810, 58], [810, 0]] },
      { color: COLOR.forest, points: [[-10, 0], [-10, 26], [60, 50], [165, 18], [240, 0]] },
      { color: COLOR.forest, points: [[570, 0], [650, 28], [740, 54], [810, 24], [810, 0]] },
    ];
    for (const hill of hills) polygon(c, hill.points.map(([x, up]) => ({ x, y: VIEW.horizon - up })), hill.color, 2.5);
  }

  function drawGround() {
    ctx.fillStyle = COLOR.sand;
    ctx.fillRect(0, VIEW.horizon, W, H - VIEW.horizon);

    const strip = (from, to, z0, z1) => [project(from, 0, z0), project(to, 0, z0), project(to, 0, z1), project(from, 0, z1)];
    const wide = 16;
    const first = -(distance % (TIE_LENGTH * 4));
    for (let z = first + Math.ceil(VIEW.far / 8) * 8; z >= first - 8; z -= TIE_LENGTH * 4) {
      const near = Math.max(VIEW.near, z);
      if (z + 4 > near) polygon(ctx, strip(-wide, wide, near, z + 4), COLOR.sandDark);
    }
    polygon(ctx, strip(-TRACK_HALF, TRACK_HALF, VIEW.near, TRACK_END), COLOR.card);

    // 침목: 속도감을 만드는 가로 띠
    const tie = -(distance % TIE_LENGTH);
    for (let z = tie - TIE_LENGTH; z < VIEW.far * 0.7; z += TIE_LENGTH) {
      const near = Math.max(VIEW.near, z);
      if (z + 0.6 <= near) continue;
      for (const lane of LANES) polygon(ctx, strip(lane - 0.38, lane + 0.38, near, z + 0.6), COLOR.sandDark);
    }
    for (const edge of [-1.5, -0.5, 0.5, 1.5]) {
      const half = Math.abs(edge) > 1 ? 0.035 : 0.016;
      polygon(ctx, strip(edge - half, edge + half, VIEW.near, TRACK_END), COLOR.ink);
    }
    for (const lane of LANES) for (const side of [-0.27, 0.27]) {
      polygon(ctx, strip(lane + side - 0.012, lane + side + 0.012, VIEW.near, TRACK_END), COLOR.muted);
    }
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(0, VIEW.horizon - 1.25, W, 2.5);
  }

  function drawTree({ side, z }) {
    const base = project(side * 2.5, 0, z);
    const s = base.scale;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(base.x - 5 * s, base.y - 36 * s, 10 * s, 36 * s);
    polygon(ctx, [{ x: base.x - 44 * s, y: base.y - 30 * s }, { x: base.x, y: base.y - 180 * s }, { x: base.x + 44 * s, y: base.y - 30 * s }], COLOR.forest, lineFor(s));
  }

  function drawBox(lane, z, { half, depth, height }, base, colors) {
    const front = Math.max(VIEW.near, z);
    const back = z + depth;
    const at = (x, h, d) => project(lane + x, h, d);
    const line = lineFor(project(0, 0, front).scale);
    const view = lane - craft.x * VIEW.follow;
    if (Math.abs(view) > half) {
      const x = view > 0 ? -half : half;
      polygon(ctx, [at(x, base, front), at(x, base, back), at(x, height, back), at(x, height, front)], colors.side, line);
    }
    polygon(ctx, [at(-half, height, front), at(half, height, front), at(half, height, back), at(-half, height, back)], colors.top, line);
    polygon(ctx, [at(-half, base, front), at(half, base, front), at(half, height, front), at(-half, height, front)], colors.front, line);
    return (u, v) => at(-half + u * half * 2, base + v * (height - base), front);
  }

  function drawObstacle({ kind, lane, z }) {
    if (kind === 'block') {
      const face = drawBox(lane, z, BLOCK, 0, { front: COLOR.cobalt, side: COLOR.cobaltDark, top: COLOR.cobaltLight });
      // X 표시: 뛰어넘을 수 없음
      polygon(ctx, [face(0.2, 0.3), face(0.3, 0.2), face(0.8, 0.7), face(0.7, 0.8)], COLOR.card);
      polygon(ctx, [face(0.7, 0.2), face(0.8, 0.3), face(0.3, 0.8), face(0.2, 0.7)], COLOR.card);
      return;
    }
    for (const x of [-0.36, 0.36]) {
      const foot = project(lane + x, 0, Math.max(VIEW.near, z));
      ctx.fillStyle = COLOR.ink;
      ctx.fillRect(foot.x - 4 * foot.scale, foot.y - 22 * foot.scale, 8 * foot.scale, 22 * foot.scale);
    }
    const face = drawBox(lane, z, BAR, 14, { front: COLOR.vermilion, side: COLOR.vermilionDark, top: COLOR.vermilionDark });
    for (const u of [0.12, 0.42, 0.72]) polygon(ctx, [face(u, 0), face(u + 0.1, 0), face(u + 0.18, 1), face(u + 0.08, 1)], COLOR.card);
  }

  function drawCoin({ lane, z, height, at }) {
    const p = project(lane, height, z);
    const r = COIN.r * p.scale;
    const turn = Math.max(0.22, Math.abs(Math.cos(time * 4 + at * 0.35)));
    const ground = project(lane, 0, z);
    ctx.fillStyle = COLOR.dot;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, r * 0.8, r * 0.22, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * turn, r, 0, 0, TAU);
    ctx.fillStyle = COLOR.ochre;
    ctx.fill();
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = lineFor(p.scale);
    ctx.stroke();
    if (turn > 0.45) {
      ctx.fillStyle = COLOR.ink;
      ctx.fillRect(p.x - 2.5 * p.scale * turn, p.y - r * 0.5, 5 * p.scale * turn, r);
    }
  }

  function drawCraft() {
    const ground = project(craft.x, 0, 0);
    const lift = 1 - (craft.height / JUMP.height) * 0.45;
    ctx.fillStyle = 'rgba(20, 20, 20, 0.28)';
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y + 4, 58 * lift, 11 * lift, 0, 0, TAU);
    ctx.fill();
    if (phase === 'crash' && Math.floor(crashTime * 14) % 2) return;

    const p = project(craft.x, craft.height + 12, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(phase === 'crash' ? crashTime * 0.5 : (craft.lane - craft.x) * 0.24);
    const shape = (points, fill) => polygon(ctx, points.map(([x, y]) => ({ x, y })), fill, 2.5);
    if (phase === 'run') {
      const flame = 13 + Math.sin(time * 55) * 5;
      for (const x of [-26, 26]) shape([[x - 8, -4], [x + 8, -4], [x, flame]], COLOR.vermilion);
    }
    shape([[-60, -4], [-46, -26], [46, -26], [60, -4]], COLOR.forest);   // 날개
    shape([[-60, -4], [-64, -40], [-50, -26]], COLOR.ochre);             // 꼬리날개
    shape([[60, -4], [64, -40], [50, -26]], COLOR.ochre);
    shape([[-30, -4], [-22, -44], [22, -44], [30, -4]], COLOR.card);     // 동체
    shape([[-16, -42], [-10, -58], [10, -58], [16, -42]], COLOR.ink);    // 조종석
    shape([[-37, -14], [-15, -14], [-15, 0], [-37, 0]], COLOR.ink);      // 추진기
    shape([[15, -14], [37, -14], [37, 0], [15, 0]], COLOR.ink);
    ctx.restore();
  }

  function render() {
    ctx.drawImage(backdrop, 0, 0, W, H);
    drawGround();

    const scene = [];
    for (const o of obstacles) scene.push({ draw: drawObstacle, ...o, z: o.at - distance });
    for (const c of tokens) scene.push({ draw: drawCoin, ...c, z: c.at - distance });
    for (let z = TREE_GAP - (distance % TREE_GAP); z < VIEW.far; z += TREE_GAP) {
      for (const side of [-1, 1]) scene.push({ draw: drawTree, side, z });
    }
    if (mode !== 'start') scene.push({ draw: drawCraft, z: 0 });
    // 먼 것부터. 같은 줄에서는 바깥 선로를 먼저 그려 옆면이 올바르게 겹친다.
    scene.sort((a, b) => b.z - a.z || Math.abs(b.lane || 0) - Math.abs(a.lane || 0));
    for (const item of scene) {
      if (item.z <= VIEW.near || item.z > VIEW.far) continue;
      ctx.globalAlpha = Math.min(1, (VIEW.far - item.z) / FADE_IN);
      item.draw(item);
    }
    ctx.globalAlpha = 1;
    drawEffects();
    if (mode !== 'start' && phase === 'run' && time < INTRO_TIME) drawBanner('출발!', 120);
  }

  // ---------- 조작 ----------
  const SWIPE = 28; // 터치 밀기로 인정하는 최소 거리(px)
  let swipe = null;

  function releaseInput() {
    craft.buffer = 0;
    swipe = null;
  }

  function jump() { craft.buffer = JUMP.buffer; }

  function pressKey(code) {
    if (phase !== 'run') return;
    if (LEFT_KEYS.has(code)) switchLane(-1);
    else if (RIGHT_KEYS.has(code)) switchLane(1);
    else if (JUMP_KEYS.has(code)) jump();
  }

  // 터치 화면: 좌우로 밀면 선로 변경, 위로 밀거나 톡 치면 점프
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing' || phase !== 'run') return;
    unlockAudio();
    swipe = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', (e) => {
    if (!swipe || phase !== 'run') return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    if (Math.abs(dx) > Math.abs(dy)) switchLane(Math.sign(dx));
    else if (dy < 0) jump();
    swipe = null;
  });
  window.addEventListener('pointerup', () => {
    if (swipe && phase === 'run') jump();
    swipe = null;
  });
  window.addEventListener('pointercancel', () => { swipe = null; });

  // ---------- 공용 입력과 실행 ----------
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'playing') pressKey(e.code);
    else if (e.code === 'Enter' && mode !== 'paused') newGame();
    else if (e.code === 'Space' && mode === 'start') newGame();
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('pagehide', saveBest);
  window.addEventListener('resize', resize);

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  // 움직이지 않는 배경은 크기가 바뀔 때만 다시 그려 둔다.
  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    for (const [target, context] of [[canvas, ctx], [backdrop, backCtx]]) {
      target.width = Math.round(W * scale);
      target.height = Math.round(H * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
    }
    drawBackdrop(backCtx);
  }

  let last = 0;
  let pending = 0;
  function frame(now) {
    pending += Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    while (pending >= STEP) { update(STEP); pending -= STEP; }
    updateHud();
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  setMuted(muted);
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
