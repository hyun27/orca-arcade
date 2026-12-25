/* Jet Scroll - 협곡 횡스크롤 슈팅. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.jetScroll.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const W = 900;
  const H = 600;
  const STEP = 1 / 120; // 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const TAU = Math.PI * 2;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

  const KEYS = {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], fire: ['Space'],
  };
  const GAME_KEYS = new Set(Object.values(KEYS).flat());

  const COLOR = {
    ink: '#141414', paper: '#f5f0e6', card: '#fffdf8', sand: '#efe8d8', sandDark: '#dccfb2', dot: 'rgba(20, 20, 20, 0.13)',
    vermilion: '#d93b2b', sun: '#f2c4b4', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const PX_PER_M = 10;
  const WAVE_LENGTH = 400; // m
  const SCROLL = { base: 165, perWave: 18, max: 330, ease: 60 }; // px/s, ease는 px/s²
  const LIVES = 3;
  const SCORE = { straight: 100, sine: 150, turret: 200, wave: 500 };

  const JET = { x: 150, speed: 310, minX: 45, maxX: W * 0.72, safeTime: 2, clamp: 20 };
  // 기체 판정: 지형은 외곽 점, 적·적탄은 원 두 개로 근사한다.
  const JET_POINTS = [[34, 1], [-4, -12], [-28, -18], [-28, 9], [-8, 13]];
  const JET_CIRCLES = [[14, 0, 8], [-11, 0, 12]];
  const SHOT = { speed: 720, cooldown: 0.16, half: 11 };
  const ENEMY_SHOT = { base: 215, perWave: 10, max: 330, r: 6 };

  // 협곡: 일정 간격의 제어점을 직선으로 잇는다. 중심선 기울기를 제한해 언제나 통과할 수 있다.
  const CANYON = {
    seg: 60, ahead: 500, flat: W, hardAt: 3200, edge: 34,
    half: [205, 132], slope: [0.22, 0.42], halfStep: 14, rough: 7,
  };

  const DRONE = { r: 17, margin: 6, speed: { straight: 95, sine: 55 }, sineAmp: 62, sineRate: 2.7, gap: 58 };
  const DRONE_FIRE_WAVE = 2; // 이 웨이브부터 사인파 드론이 사격한다.
  const DRONE_FIRE = [1.4, 2.8];
  const SPAWN = { first: 1.2, base: 1.75, perWave: 0.13, min: 0.65 };
  const TURRET = { r: 17, hp: 2, first: 900, gap: [900, 420], fire: [2.1, 1.2], sight: 60 };

  const POPUP_TIME = 0.7;
  const DEATH_TIME = 0.9;
  const BANNER_TIME = 1.4;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), distance: $('distance'), wave: $('wave'), lives: $('lives'),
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
    shoot: () => tone('square', 760, 300, 0.07, 0.035),
    tink: () => tone('triangle', 520, 380, 0.05, 0.08),
    boom: () => { noise(0.22, 900, 0.18); tone('triangle', 240, 70, 0.18, 0.12); },
    enemyShot: () => tone('sawtooth', 300, 160, 0.12, 0.04),
    hit: () => { noise(0.45, 600, 0.3); tone('sawtooth', 190, 45, 0.4, 0.12); },
    wave: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.14, 0.1, i * 0.09)),
    gameOver: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, i * 0.22)),
  };

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let time = 0;
  let scroll = 0;     // 지나온 거리(px)
  let speed = SCROLL.base;
  let wave = 1;
  let bonus = 0;      // 거리 외 점수
  let lives = LIVES;
  let safe = 0;       // 피격 직후 무적 시간
  let dying = 0;      // 마지막 폭발 연출 시간
  let cooldown = 0;
  let spawnIn = SPAWN.first;
  let nextTurret = TURRET.first;
  let banner = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let savedBest = best;
  let bestAtStart = best;
  let points = [];    // 협곡 제어점 { top, bottom }
  let firstPoint = 0; // points[0]의 전체 순번
  let canyon = { center: H / 2, half: CANYON.half[0], goal: H / 2, hold: 0 };
  let enemies = [];   // { kind: 'straight' | 'sine' | 'turret', x, y, ... }
  let shots = [];
  let enemyShots = [];
  let particles = [];
  let popups = [];
  const jet = { x: JET.x, y: H / 2, tilt: 0 };
  const held = new Set();
  let drag = null;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const meters = () => Math.floor(scroll / PX_PER_M);
  const score = () => meters() + bonus;
  const hardness = (px) => clamp(px / PX_PER_M / CANYON.hardAt, 0, 1);

  function resetGame() {
    bestAtStart = best;
    time = scroll = bonus = safe = dying = cooldown = 0;
    speed = SCROLL.base;
    wave = 1;
    lives = LIVES;
    spawnIn = SPAWN.first;
    nextTurret = TURRET.first;
    banner = BANNER_TIME;
    points = [];
    firstPoint = 0;
    canyon = { center: H / 2, half: CANYON.half[0], goal: H / 2, hold: 0 };
    enemies = [];
    shots = [];
    enemyShots = [];
    particles = [];
    popups = [];
    Object.assign(jet, { x: JET.x, y: H / 2, tilt: 0 });
    fillCanyon();
  }

  // ---------- 협곡 ----------
  function addCanyonPoint() {
    const px = (firstPoint + points.length) * CANYON.seg;
    const hard = hardness(px);
    if (px > CANYON.flat) {
      const halfGoal = lerp(CANYON.half[0], CANYON.half[1], hard) + rand(-8, 24);
      canyon.half += clamp(halfGoal - canyon.half, -CANYON.halfStep, CANYON.halfStep);
      if (canyon.hold-- <= 0) {
        const room = CANYON.edge + canyon.half;
        canyon.goal = rand(room, H - room);
        canyon.hold = Math.floor(rand(4, 9));
      }
      const step = CANYON.seg * lerp(CANYON.slope[0], CANYON.slope[1], hard);
      canyon.center += clamp(canyon.goal - canyon.center, -step, step);
    }
    const rough = () => rand(-CANYON.rough, CANYON.rough);
    points.push({
      top: Math.max(CANYON.edge / 2, canyon.center - canyon.half + rough()),
      bottom: Math.min(H - CANYON.edge / 2, canyon.center + canyon.half + rough()),
    });
  }

  function fillCanyon() {
    while ((firstPoint + 1) * CANYON.seg < scroll - CANYON.seg) { points.shift(); firstPoint++; }
    while ((firstPoint + points.length) * CANYON.seg < scroll + W + CANYON.ahead) addCanyonPoint();
  }

  // 화면 x에서의 천장·바닥 높이
  function wallsAt(x) {
    const at = (scroll + x) / CANYON.seg - firstPoint;
    const i = clamp(Math.floor(at), 0, points.length - 2);
    const t = clamp(at - i, 0, 1);
    const a = points[i];
    const b = points[i + 1];
    return { top: lerp(a.top, b.top, t), bottom: lerp(a.bottom, b.bottom, t) };
  }

  function inWall(x, y) {
    const walls = wallsAt(x);
    return y <= walls.top || y >= walls.bottom;
  }

  // ---------- 적 ----------
  function spawnFormation() {
    const x = W + 40;
    const walls = wallsAt(x);
    const pad = DRONE.r + DRONE.margin + 10;
    const y = rand(walls.top + pad, walls.bottom - pad);
    const sine = Math.random() < Math.min(0.55, 0.25 + wave * 0.06);
    const count = Math.random() < Math.min(0.75, 0.25 + wave * 0.1) ? 3 : 1;
    for (let i = 0; i < count; i++) {
      enemies.push({
        kind: sine ? 'sine' : 'straight', x: x + i * DRONE.gap, y, base: y, hp: 1,
        phase: -i * 0.75, fire: rand(DRONE_FIRE[0], DRONE_FIRE[1]),
      });
    }
  }

  function spawnTurret() {
    const hard = hardness(scroll);
    enemies.push({ kind: 'turret', x: W + 40, y: 0, side: Math.random() < 0.5 ? 'top' : 'bottom', hp: TURRET.hp, fire: 0.9, aim: Math.PI });
    nextTurret = scroll + lerp(TURRET.gap[0], TURRET.gap[1], hard) * rand(0.8, 1.3);
  }

  function enemyFire(e, angle) {
    const v = Math.min(ENEMY_SHOT.max, ENEMY_SHOT.base + ENEMY_SHOT.perWave * wave);
    enemyShots.push({ x: e.x + Math.cos(angle) * 24, y: e.y + Math.sin(angle) * 24, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v });
    sfx.enemyShot();
  }

  function updateTurret(e, dt) {
    e.x -= speed * dt;
    const walls = wallsAt(e.x);
    e.y = e.side === 'top' ? walls.top + 9 : walls.bottom - 9;
    e.aim = Math.atan2(jet.y - e.y, jet.x - e.x);
    e.fire -= dt;
    if (e.fire <= 0 && e.x < W - 10 && e.x > jet.x + TURRET.sight) {
      e.fire = lerp(TURRET.fire[0], TURRET.fire[1], hardness(scroll));
      enemyFire(e, e.aim);
    }
  }

  function updateDrone(e, dt) {
    e.x -= (speed + DRONE.speed[e.kind]) * dt;
    let y = e.base;
    if (e.kind === 'sine') {
      e.phase += DRONE.sineRate * dt;
      y += Math.sin(e.phase) * DRONE.sineAmp;
      e.fire -= dt;
      if (wave >= DRONE_FIRE_WAVE && e.fire <= 0 && e.x < W && e.x > jet.x + 180) {
        e.fire = rand(DRONE_FIRE[0], DRONE_FIRE[1]);
        enemyFire(e, Math.PI);
      }
    }
    // 드론은 암벽을 따라 비켜 간다.
    const walls = wallsAt(e.x);
    const pad = DRONE.r + DRONE.margin;
    e.y = clamp(y, walls.top + pad, walls.bottom - pad);
  }

  function updateEnemies(dt) {
    spawnIn -= dt;
    if (spawnIn <= 0) {
      spawnFormation();
      spawnIn = Math.max(SPAWN.min, SPAWN.base - SPAWN.perWave * wave) * rand(0.8, 1.25);
    }
    if (scroll >= nextTurret) spawnTurret();
    for (const e of enemies) (e.kind === 'turret' ? updateTurret : updateDrone)(e, dt);
  }

  const ENEMY_COLOR = { straight: COLOR.cobalt, sine: COLOR.plum, turret: COLOR.forest };

  function damageEnemy(e) {
    e.hp--;
    if (e.hp > 0) { burst(e.x, e.y, COLOR.card, 5, 130); sfx.tink(); return; }
    bonus += SCORE[e.kind];
    burst(e.x, e.y, ENEMY_COLOR[e.kind], 16, 230);
    popups.push({ x: e.x, y: e.y - 22, text: `+${SCORE[e.kind]}`, life: POPUP_TIME });
    sfx.boom();
  }

  function updateShots(dt) {
    for (const s of shots) {
      s.x += SHOT.speed * dt;
      const target = enemies.find((e) => e.hp > 0 && e.x < W + DRONE.r && Math.abs(e.x - s.x) < DRONE.r + SHOT.half && Math.abs(e.y - s.y) < DRONE.r + 3);
      if (target) { s.dead = true; damageEnemy(target); }
      else if (s.x < W && inWall(s.x + SHOT.half, s.y)) { s.dead = true; burst(s.x + SHOT.half, s.y, COLOR.ink, 4, 90); }
      else if (s.x > W + 20) s.dead = true;
    }
    for (const s of enemyShots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < -20 || s.x > W + 20 || inWall(s.x, s.y)) s.dead = true;
    }
  }

  // ---------- 플레이어 ----------
  const isHeld = (action) => KEYS[action].some((code) => held.has(code));
  const axis = (minus, plus) => Number(isHeld(plus)) - Number(isHeld(minus));

  function updateJet(dt) {
    let dx = axis('left', 'right');
    let dy = axis('up', 'down');
    const length = Math.hypot(dx, dy) || 1;
    dx = (dx / length) * JET.speed * dt;
    dy = (dy / length) * JET.speed * dt;
    if (drag) {
      const reach = JET.speed * 1.6 * dt;
      dx = clamp(drag.x - jet.x, -reach, reach);
      dy = clamp(drag.y - jet.y, -reach, reach);
    }
    jet.x = clamp(jet.x + dx, JET.minX, JET.maxX);
    jet.y += dy;
    jet.tilt += (clamp(dy / dt / JET.speed, -1, 1) * 0.2 - jet.tilt) * Math.min(1, dt * 12);

    // 무적 시간에는 암벽 안으로 들어가지 않게 밀어 준다.
    if (safe > 0) {
      const spans = [-28, 0, 34].map((off) => wallsAt(jet.x + off));
      jet.y = clamp(jet.y, Math.max(...spans.map((s) => s.top)) + JET.clamp, Math.min(...spans.map((s) => s.bottom)) - JET.clamp);
      safe = Math.max(0, safe - dt);
    }

    cooldown = Math.max(0, cooldown - dt);
    if (cooldown === 0 && (isHeld('fire') || drag)) {
      cooldown = SHOT.cooldown;
      shots.push({ x: jet.x + 40, y: jet.y + 1 });
      sfx.shoot();
    }
  }

  const touchesJet = (x, y, r) => JET_CIRCLES.some(([ox, oy, cr]) => Math.hypot(jet.x + ox - x, jet.y + oy - y) < cr + r);

  function checkJet() {
    if (safe > 0) return;
    const enemy = enemies.find((e) => e.hp > 0 && touchesJet(e.x, e.y, DRONE.r - 2));
    const shot = enemyShots.find((s) => !s.dead && touchesJet(s.x, s.y, ENEMY_SHOT.r));
    const wall = JET_POINTS.some(([x, y]) => inWall(jet.x + x, jet.y + y));
    if (!enemy && !shot && !wall) return;
    if (enemy) { enemy.hp = 0; burst(enemy.x, enemy.y, ENEMY_COLOR[enemy.kind], 12, 200); }
    loseLife();
  }

  function loseLife() {
    lives--;
    burst(jet.x, jet.y, COLOR.vermilion, 26, 290);
    burst(jet.x, jet.y, COLOR.ochre, 12, 200);
    enemyShots = [];
    sfx.hit();
    if (lives <= 0) { dying = DEATH_TIME; return; }
    safe = JET.safeTime;
    const walls = wallsAt(jet.x);
    jet.y = (walls.top + walls.bottom) / 2;
    if (drag) drag.y = jet.y;
  }

  // ---------- 진행 ----------
  function advanceWave() {
    const next = Math.floor(meters() / WAVE_LENGTH) + 1;
    if (next === wave) return;
    wave = next;
    bonus += SCORE.wave;
    banner = BANNER_TIME;
    sfx.wave();
  }

  function update(dt) {
    if (mode === 'paused' || mode === 'start') return;
    updateEffects(dt);
    if (mode !== 'playing') return;
    if (dying > 0) {
      dying -= dt;
      if (dying <= 0) endGame();
      return;
    }
    time += dt;
    banner = Math.max(0, banner - dt);
    const target = Math.min(SCROLL.max, SCROLL.base + SCROLL.perWave * (wave - 1));
    speed = Math.min(target, speed + SCROLL.ease * dt);
    scroll += speed * dt;
    fillCanyon();
    advanceWave();
    updateJet(dt);
    updateEnemies(dt);
    updateShots(dt);
    checkJet();
    enemies = enemies.filter((e) => e.hp > 0 && e.x > -40);
    shots = shots.filter((s) => !s.dead);
    enemyShots = enemyShots.filter((s) => !s.dead);
    best = Math.max(best, score());
  }

  function endGame() {
    saveBest();
    releaseInput();
    setMode('gameover');
    const record = score() > bestAtStart ? ' 최고 기록입니다!' : '';
    showOverlay('게임 오버', `${meters()}m 비행, 웨이브 ${wave}, ${score()}점.${record}`, '다시 하기', 'Enter 또는 R로 다시 시작');
    sfx.gameOver();
  }

  function updateHud() {
    setText(ui.score, pad6(score()));
    setText(ui.best, pad6(best));
    setText(ui.distance, `${meters()}m`);
    setText(ui.wave, String(wave));
    setText(ui.lives, String(lives));
    ui.lives.classList.toggle('low', lives <= 1);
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
      const v = power * rand(0.25, 1);
      const life = rand(0.3, 0.75);
      particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life, max: life, size: rand(3, 7), color });
    }
  }

  function updateEffects(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for (const p of popups) { p.y -= 34 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    popups = popups.filter((p) => p.life > 0);
  }

  // ---------- 그리기 ----------
  function shape(list, fill, width = 2.5) {
    ctx.beginPath();
    for (const [x, y] of list) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (width) { ctx.lineWidth = width; ctx.strokeStyle = COLOR.ink; ctx.stroke(); }
  }

  function circle(x, y, r, fill, width = 2.5) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    if (width) { ctx.lineWidth = width; ctx.strokeStyle = COLOR.ink; ctx.stroke(); }
  }

  // 멀리 보이는 바위 탑: 층마다 다른 속도로 흐른다.
  const RIDGES = [
    { rate: 0.12, gap: 210, width: 130, low: 235, high: 110, fill: COLOR.sand },
    { rate: 0.3, gap: 290, width: 100, low: 175, high: 70, fill: COLOR.sandDark },
  ];

  function drawSky() {
    ctx.fillStyle = COLOR.paper;
    ctx.fillRect(0, 0, W, H);
    circle(660, 235, 120, COLOR.sun, 0);
    ctx.fillStyle = COLOR.dot;
    for (let y = 9; y < H; y += 18) for (let x = 9; x < W; x += 18) ctx.fillRect(x, y, 1.5, 1.5);
    for (const r of RIDGES) {
      const offset = scroll * r.rate;
      for (let i = Math.floor(offset / r.gap) - 1; i * r.gap - offset < W; i++) {
        const x = i * r.gap - offset;
        const h = r.high + ((((i * 7919) % 11) + 11) % 11) / 10 * (r.low - r.high);
        shape([[x, H], [x + 14, H / 2 + 60 - h], [x + r.width - 22, H / 2 + 60 - h], [x + r.width, H]], r.fill, 0);
      }
    }
  }

  function wallPath(side, depth) {
    const sign = side === 'top' ? -1 : 1;
    const edge = side === 'top' ? -10 : H + 10;
    const list = points.map((p, i) => [(firstPoint + i) * CANYON.seg - scroll, p[side] + sign * depth]);
    list.push([list[list.length - 1][0], edge], [list[0][0], edge]);
    return list;
  }

  function drawCanyon() {
    for (const side of ['top', 'bottom']) {
      shape(wallPath(side, 0), COLOR.ochre, 3);
      shape(wallPath(side, 20), COLOR.sandDark, 2);
      shape(wallPath(side, 58), COLOR.sand, 2);
      shape(wallPath(side, 104), COLOR.sandDark, 2);
    }
  }

  function drawJet() {
    if (mode === 'start' || dying > 0 || lives <= 0) return;
    if (safe > 0 && Math.floor(safe * 12) % 2) return;
    ctx.save();
    ctx.translate(jet.x, jet.y);
    ctx.rotate(jet.tilt);
    const flame = 17 + Math.sin(time * 60) * 6;
    shape([[-27, -5], [-27, 7], [-27 - flame, 1]], COLOR.ochre, 2);
    shape([[-30, -20], [-19, -20], [-4, -6], [-24, -6]], COLOR.vermilion);          // 꼬리날개
    shape([[38, 2], [12, -7], [-26, -7], [-28, 8], [10, 8]], COLOR.card);            // 동체
    shape([[20, -4], [9, -11], [-3, -7]], COLOR.cobalt, 2);                          // 조종석
    shape([[15, 3], [-20, 15], [-33, 15], [-23, 3]], COLOR.vermilion);               // 삼각 날개
    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.kind === 'straight') {
      shape([[-21, 0], [0, -15], [19, -9], [11, 0], [19, 9], [0, 15]], COLOR.cobalt);
      circle(-3, 0, 5, COLOR.card, 2);
    } else if (e.kind === 'sine') {
      ctx.rotate(Math.sin(e.phase) * 0.35);
      shape([0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * TAU / 6) * 19, Math.sin(i * TAU / 6) * 19]), COLOR.plum);
      shape([[-10, 0], [0, -7], [10, 0], [0, 7]], COLOR.ochre, 2);
    } else {
      ctx.save();
      ctx.rotate(e.aim);
      shape([[4, -5], [28, -5], [28, 5], [4, 5]], COLOR.card);
      ctx.restore();
      ctx.scale(1, e.side === 'top' ? -1 : 1);
      ctx.beginPath();
      ctx.arc(0, 2, 16, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = COLOR.forest;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COLOR.ink;
      ctx.stroke();
      shape([[-22, 2], [22, 2], [26, 14], [-26, 14]], COLOR.ink, 0);
    }
    ctx.restore();
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const p of popups) outlinedText(p.text, p.x, p.y, 20);
  }

  function outlinedText(text, x, y, size) {
    ctx.font = `900 ${size}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = COLOR.card;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(text, x, y);
  }

  function drawBanner(text) {
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(W / 2 - 105, 96, 220, 56);
    ctx.fillStyle = COLOR.card;
    ctx.fillRect(W / 2 - 110, 91, 220, 56);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = COLOR.ink;
    ctx.strokeRect(W / 2 - 110, 91, 220, 56);
    outlinedText(text, W / 2, 120, 28);
  }

  function render() {
    ctx.lineJoin = 'round';
    drawSky();
    drawCanyon();
    enemies.forEach(drawEnemy);
    for (const s of shots) shape([[s.x - SHOT.half, s.y - 3], [s.x + SHOT.half, s.y - 3], [s.x + SHOT.half, s.y + 3], [s.x - SHOT.half, s.y + 3]], COLOR.ink, 0);
    for (const s of enemyShots) circle(s.x, s.y, ENEMY_SHOT.r, COLOR.vermilion, 2);
    drawJet();
    drawEffects();
    if (mode !== 'start' && banner > 0) drawBanner(`웨이브 ${wave}`);
  }

  // ---------- 조작 ----------
  function releaseInput() {
    held.clear();
    drag = null;
  }

  // 터치·마우스: 누른 지점과 기체의 간격을 유지하며 끌어서 이동한다.
  function toStage(e) {
    const box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width * W, y: (e.clientY - box.top) / box.height * H };
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing' || drag) return;
    unlockAudio();
    const p = toStage(e);
    drag = { id: e.pointerId, fromX: p.x, fromY: p.y, x: jet.x, y: jet.y };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = toStage(e);
    drag.x = clamp(drag.x + p.x - drag.fromX, JET.minX, JET.maxX);
    drag.y = clamp(drag.y + p.y - drag.fromY, 0, H);
    drag.fromX = p.x;
    drag.fromY = p.y;
  });
  const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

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
    else if (e.code === 'KeyR') { if (mode !== 'start') newGame(); }
    else if (e.code === 'Enter' && (mode === 'start' || mode === 'gameover')) newGame();
    else if (GAME_KEYS.has(e.code)) {
      if (mode === 'start' && e.code === 'Space') newGame();
      if (mode === 'playing') held.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));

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

  function resize() {
    const scale = clamp(((canvas.clientWidth || W) / W) * (window.devicePixelRatio || 1), 1, 3);
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  window.addEventListener('resize', resize);

  let last = 0;
  let pending = 0;
  function frame(now) {
    pending += clamp((now - last) / 1000, 0, MAX_FRAME);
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
