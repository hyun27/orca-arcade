/* Core Turret - 360도 회전 포탑 방어 슈팅. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.coreTurret.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120; // 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const TAU = Math.PI * 2;
  const CENTER = { x: W / 2, y: H / 2 };
  const ARENA_R = 282;
  const CORE_R = 30;
  const SHIELD_R = 43;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
  const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
  const RIGHT_KEYS = ['ArrowRight', 'KeyD'];

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#efe8d8', muted: '#52504a', dot: 'rgba(20, 20, 20, 0.14)', ring: 'rgba(20, 20, 20, 0.22)',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const MAX_HP = 3;
  const INVULN_TIME = 1.5;
  const FLASH_TIME = 0.35;
  const POPUP_TIME = 0.8;
  const ENDING_TIME = 1;
  const INTRO_TIME = 1.3;
  const CLEAR_TIME = 1.4;

  // 키보드 조준은 짧게 누르면 세밀하게, 길게 누르면 빠르게 돈다.
  const TURN = { slow: 1.5, fast: 4.8, ramp: 0.28 };
  const SHOT = { speed: 640, cooldown: 0.16, r: 4, muzzle: 50 };
  const RECOIL_TIME = 0.1;

  // 적은 코어를 중심으로 한 극좌표(거리, 각도)로 움직인다.
  const ENEMY = {
    dart: { name: '다트', hp: 1, r: 13, speed: 92, score: 20, color: COLOR.vermilion },
    square: { name: '블록', hp: 2, r: 16, speed: 46, score: 50, color: COLOR.cobalt },
    splitter: { name: '분열체', hp: 1, r: 17, speed: 56, score: 40, color: COLOR.plum },
    shard: { name: '조각', hp: 1, r: 9, speed: 74, score: 15, color: COLOR.plum },
  };
  const LEGEND = ['dart', 'square', 'splitter'];
  const WARN_TIME = 0.55;       // 테두리에 출현 방향을 예고하는 시간
  const SPAWN_SPREAD = 0.7;     // 연속 출현 사이의 최소 각도 차
  const SHARD_KICK = { spin: 0.95, push: 95, settle: 0.5 };
  const HIT_PADDING = 3;
  const WAVE_BONUS = 100;

  // 웨이브 번호로 난이도를 계산한다. 밸런스 조정은 여기서만 한다.
  const waveConfig = (n) => ({
    count: Math.min(7 + (n - 1) * 2, 36),
    interval: Math.max(0.36, 1.2 - (n - 1) * 0.09),
    speed: Math.min(1.9, 1 + (n - 1) * 0.07),
    squareChance: Math.min(0.34, 0.2 + (n - 1) * 0.03),
    splitterChance: n < 2 ? 0 : Math.min(0.32, 0.16 + (n - 2) * 0.03),
  });

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const backCtx = backdrop.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), wave: $('wave'), hp: $('hp'),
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
    fire: () => tone('triangle', 760, 300, 0.07, 0.07),
    dent: () => tone('square', 300, 210, 0.07, 0.06),
    kill: () => { tone('triangle', 420, 760, 0.1, 0.11); noise(0.12, 1500, 0.07); },
    split: () => tone('square', 640, 330, 0.13, 0.06),
    hit: () => { noise(0.4, 520, 0.3); tone('sawtooth', 190, 46, 0.4, 0.12); },
    clear: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f * 1.01, 0.2, 0.12, i * 0.09)),
    gameOver: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, i * 0.22)),
  };

  // ---------- 상태 ----------
  let mode = 'start';  // start | playing | paused | gameover
  let phase = 'fight'; // fight | clear | ending
  let phaseTime = 0;
  let clock = 0;
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let savedBest = best;
  let bestAtStart = best;
  let wave = 1;
  let config = waveConfig(1);
  let hp = MAX_HP;
  let invuln = 0;
  let flash = 0;
  let toSpawn = 0;
  let spawnTimer = 0;
  let lastSpawnAngle = 0;
  let enemies = [];
  let shots = [];
  let particles = [];
  let popups = [];
  const turret = { angle: -Math.PI / 2, cooldown: 0, recoil: 0, turnTime: 0 };
  const held = new Set();
  let pointerFiring = false;

  function startWave(n) {
    wave = n;
    config = waveConfig(n);
    toSpawn = config.count;
    spawnTimer = INTRO_TIME - WARN_TIME;
    phase = 'fight';
    phaseTime = 0;
  }

  function resetGame() {
    score = 0;
    bestAtStart = best;
    hp = MAX_HP;
    invuln = 0;
    flash = 0;
    enemies = [];
    shots = [];
    particles = [];
    popups = [];
    Object.assign(turret, { angle: -Math.PI / 2, cooldown: 0, recoil: 0, turnTime: 0 });
    startWave(1);
  }

  function updateHud() {
    setText(ui.score, pad6(score));
    setText(ui.best, pad6(best));
    setText(ui.wave, String(wave));
    setText(ui.hp, `${hp}/${MAX_HP}`);
    ui.hp.classList.toggle('low', hp <= 1);
  }

  function addScore(points) {
    score += points;
    best = Math.max(best, score);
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

  // ---------- 시뮬레이션 ----------
  const polar = (angle, r) => ({ x: CENTER.x + Math.cos(angle) * r, y: CENTER.y + Math.sin(angle) * r });

  function pickType() {
    const roll = Math.random();
    if (roll < config.splitterChance) return 'splitter';
    return roll < config.splitterChance + config.squareChance ? 'square' : 'dart';
  }

  function addEnemy(type, angle, dist, extra) {
    const spec = ENEMY[type];
    enemies.push({
      type, spec, angle, dist, hp: spec.hp, speed: spec.speed * config.speed,
      warn: 0, kick: 0, kickDir: 0, dent: 0, spin: Math.random() * TAU, ...polar(angle, dist), ...extra,
    });
  }

  function spawnEnemy() {
    const angle = lastSpawnAngle + SPAWN_SPREAD + Math.random() * (TAU - SPAWN_SPREAD * 2);
    lastSpawnAngle = angle % TAU;
    const type = pickType();
    addEnemy(type, lastSpawnAngle, ARENA_R - ENEMY[type].r, { warn: WARN_TIME });
  }

  function aimWithKeys(dt) {
    const pressed = (codes) => codes.some((code) => held.has(code));
    const dir = Number(pressed(RIGHT_KEYS)) - Number(pressed(LEFT_KEYS));
    if (!dir) { turret.turnTime = 0; return; }
    turret.turnTime += dt;
    const ramp = Math.min(1, turret.turnTime / TURN.ramp);
    turret.angle += dir * (TURN.slow + (TURN.fast - TURN.slow) * ramp) * dt;
  }

  function updateFiring(dt) {
    turret.cooldown = Math.max(0, turret.cooldown - dt);
    turret.recoil = Math.max(0, turret.recoil - dt);
    if (turret.cooldown > 0 || !(pointerFiring || held.has('Space'))) return;
    shots.push({ angle: turret.angle, dist: SHOT.muzzle, ...polar(turret.angle, SHOT.muzzle) });
    turret.cooldown = SHOT.cooldown;
    turret.recoil = RECOIL_TIME;
    sfx.fire();
  }

  function damageEnemy(enemy) {
    enemy.hp -= 1;
    if (enemy.hp > 0) {
      enemy.dent = 0.12;
      burst(enemy.x, enemy.y, enemy.spec.color, 5, 110);
      sfx.dent();
      return;
    }
    addScore(enemy.spec.score);
    addPopup(enemy.x, enemy.y - 18, `+${enemy.spec.score}`, COLOR.ink);
    burst(enemy.x, enemy.y, enemy.spec.color, 12, 170);
    if (enemy.type === 'splitter') {
      sfx.split();
      for (const kickDir of [-1, 1]) addEnemy('shard', enemy.angle, enemy.dist, { kick: SHARD_KICK.settle, kickDir });
    } else sfx.kill();
  }

  function updateShots(dt) {
    for (const shot of shots) {
      shot.dist += SHOT.speed * dt;
      Object.assign(shot, polar(shot.angle, shot.dist));
      const target = enemies.find((e) => e.hp > 0 && !e.warn && Math.hypot(e.x - shot.x, e.y - shot.y) < e.spec.r + SHOT.r + HIT_PADDING);
      if (!target) continue;
      shot.dist = Infinity;
      damageEnemy(target);
    }
    shots = shots.filter((s) => s.dist < ARENA_R);
    enemies = enemies.filter((e) => e.hp > 0);
  }

  function hitCore(enemy) {
    enemy.hp = 0;
    burst(enemy.x, enemy.y, enemy.spec.color, 14, 190);
    if (invuln > 0 || phase === 'ending') return;
    hp -= 1;
    invuln = INVULN_TIME;
    flash = FLASH_TIME;
    sfx.hit();
    if (hp > 0) return;
    phase = 'ending';
    phaseTime = 0;
    shots = [];
    burst(CENTER.x, CENTER.y, COLOR.ochre, 34, 280);
    burst(CENTER.x, CENTER.y, COLOR.ink, 22, 220);
  }

  function updateEnemies(dt) {
    for (const e of enemies) {
      e.dent = Math.max(0, e.dent - dt);
      if (e.warn > 0) { e.warn = Math.max(0, e.warn - dt); continue; }
      e.spin += dt * 1.6;
      if (e.kick > 0) {
        // 갈라진 조각은 잠시 바깥 양옆으로 튕겨 나갔다가 다시 접근한다.
        e.kick = Math.max(0, e.kick - dt);
        const power = e.kick / SHARD_KICK.settle;
        e.angle += e.kickDir * SHARD_KICK.spin * power * dt;
        e.dist = Math.min(ARENA_R - e.spec.r, e.dist + SHARD_KICK.push * power * dt);
      } else e.dist -= e.speed * dt;
      Object.assign(e, polar(e.angle, e.dist));
      if (e.dist < CORE_R + e.spec.r * 0.7) hitCore(e);
    }
    enemies = enemies.filter((e) => e.hp > 0);
  }

  function updateWave(dt) {
    if (toSpawn > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        toSpawn -= 1;
        spawnTimer = config.interval * (0.75 + Math.random() * 0.5);
      }
    } else if (!enemies.length) {
      const bonus = WAVE_BONUS * wave;
      addScore(bonus);
      phase = 'clear';
      phaseTime = 0;
      sfx.clear();
    }
  }

  function finishGame() {
    saveBest();
    setMode('gameover');
    sfx.gameOver();
    const record = score > bestAtStart ? ' 최고 기록을 새로 세웠습니다!' : '';
    showOverlay('게임 오버', `웨이브 ${wave}까지 버텨 ${score}점을 얻었습니다.${record}`, '다시 하기', 'Enter 또는 R로 다시 시작');
  }

  function update(dt) {
    if (mode !== 'playing') return;
    clock += dt;
    phaseTime += dt;
    updateEffects(dt);
    if (phase === 'ending') {
      if (phaseTime >= ENDING_TIME) finishGame();
      return;
    }
    invuln = Math.max(0, invuln - dt);
    aimWithKeys(dt);
    updateFiring(dt);
    updateShots(dt);
    updateEnemies(dt);
    if (phase === 'fight') updateWave(dt);
    else if (phase === 'clear' && phaseTime >= CLEAR_TIME) startWave(wave + 1);
  }

  // ---------- 그리기 ----------
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }

  // (0,0)을 중심으로 그린다. +x 방향이 진행 방향이다.
  function drawShape(c, type, r, fill) {
    c.beginPath();
    if (type === 'dart') {
      c.moveTo(r * 1.25, 0);
      c.lineTo(-r * 0.9, r * 0.8);
      c.lineTo(-r * 0.45, 0);
      c.lineTo(-r * 0.9, -r * 0.8);
    } else if (type === 'square') {
      c.rect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
    } else {
      const sides = type === 'splitter' ? 6 : 3;
      for (let i = 0; i < sides; i++) c.lineTo(Math.cos((i / sides) * TAU) * r * 1.1, Math.sin((i / sides) * TAU) * r * 1.1);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = COLOR.ink;
    c.lineWidth = 2.5;
    c.lineJoin = 'miter';
    c.stroke();
    if (type === 'splitter') {
      // 가운데 절취선으로 둘로 갈라지는 적임을 알린다.
      c.beginPath();
      c.moveTo(-r * 1.1, 0);
      c.lineTo(r * 1.1, 0);
      c.strokeStyle = COLOR.card;
      c.lineWidth = 3;
      c.stroke();
    }
  }

  function drawBackdrop(c) {
    c.fillStyle = COLOR.sand;
    c.fillRect(0, 0, W, H);
    c.fillStyle = COLOR.dot;
    for (let y = 10; y < H; y += 20) for (let x = 10; x < W; x += 20) c.fillRect(x, y, 2, 2);

    circle(c, CENTER.x + 6, CENTER.y + 6, ARENA_R);
    c.fillStyle = COLOR.ink;
    c.fill();
    circle(c, CENTER.x, CENTER.y, ARENA_R);
    c.fillStyle = COLOR.card;
    c.fill();
    c.fill(); // 큰 원을 나눠 칠할 때 생기는 이음새로 그림자가 비치지 않게 한 번 더 칠한다.

    c.strokeStyle = COLOR.ring;
    c.lineWidth = 1.5;
    for (const r of [95, 160, 225]) { circle(c, CENTER.x, CENTER.y, r); c.stroke(); }
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const from = polar((i / 4) * TAU, 62);
      const to = polar((i / 4) * TAU, ARENA_R - 22);
      c.moveTo(from.x, from.y);
      c.lineTo(to.x, to.y);
    }
    c.stroke();

    c.strokeStyle = COLOR.ink;
    for (let i = 0; i < 72; i++) {
      const major = i % 6 === 0;
      const from = polar((i / 72) * TAU, ARENA_R - (major ? 22 : 14));
      const to = polar((i / 72) * TAU, ARENA_R - 8);
      c.lineWidth = major ? 2.5 : 1;
      c.beginPath();
      c.moveTo(from.x, from.y);
      c.lineTo(to.x, to.y);
      c.stroke();
    }

    // 왼쪽 아래 여백: 적 종류와 점수 안내
    LEGEND.forEach((type, i) => {
      const y = 502 + i * 34;
      c.save();
      c.translate(30, y);
      drawShape(c, type, 10, ENEMY[type].color);
      c.restore();
      c.fillStyle = COLOR.ink;
      c.font = `800 17px ${SANS}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`${ENEMY[type].score}점`, 50, y + 1);
    });
  }

  // 테두리 띠: 이번 웨이브에서 처리한 적의 비율
  function drawWaveRing() {
    const waiting = toSpawn + enemies.filter((e) => e.type !== 'shard').length;
    const progress = phase === 'clear' ? 1 : 1 - waiting / config.count;
    if (progress > 0) {
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, ARENA_R - 3.5, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
      ctx.strokeStyle = COLOR.ochre;
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    circle(ctx, CENTER.x, CENTER.y, ARENA_R);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawEnemy(e) {
    ctx.save();
    if (e.warn > 0) {
      // 출현 예고: 테두리 안쪽을 가리키는 쐐기
      const grow = 1 - e.warn / WARN_TIME;
      ctx.translate(CENTER.x, CENTER.y);
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(ARENA_R - 8 - 22 * grow, 0);
      ctx.lineTo(ARENA_R, -13);
      ctx.lineTo(ARENA_R, 13);
      ctx.closePath();
      ctx.fillStyle = e.spec.color;
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.translate(e.x, e.y);
    ctx.rotate(e.type === 'dart' || e.type === 'shard' ? e.angle + Math.PI : e.spin);
    drawShape(ctx, e.type, e.spec.r, e.dent > 0 ? COLOR.card : e.spec.color);
    if (e.type === 'square' && e.hp > 1) {
      // 남은 체력 2를 안쪽 사각형으로 표시하고, 한 번 맞으면 사라진다.
      ctx.strokeStyle = COLOR.card;
      ctx.lineWidth = 3;
      ctx.strokeRect(-6, -6, 12, 12);
    }
    ctx.restore();
  }

  function drawTurret() {
    if (phase === 'ending') return;
    const blink = invuln > 0 && Math.floor(invuln * 12) % 2 === 0;

    // 보호막 세 조각 = HP
    const gap = 0.16;
    for (let i = 0; i < MAX_HP; i++) {
      const from = -Math.PI / 2 + (i / MAX_HP) * TAU + gap;
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, SHIELD_R, from, from + TAU / MAX_HP - gap * 2);
      ctx.strokeStyle = i < hp ? COLOR.ink : COLOR.ring;
      ctx.lineWidth = i < hp ? 9 : 2;
      ctx.stroke();
      if (i >= hp) continue;
      ctx.strokeStyle = blink ? COLOR.card : COLOR.forest;
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(CENTER.x, CENTER.y);
    ctx.rotate(turret.angle);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.moveTo(SHOT.muzzle + 12, 0);
    ctx.lineTo(ARENA_R - 24, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.lineWidth = 2.5;
    const kick = (turret.recoil / RECOIL_TIME) * 7;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(10 - kick, -8, 46, 16);
    ctx.fillStyle = COLOR.ochre;
    ctx.fillRect(12 - kick, -5.5, 34, 11);
    circle(ctx, 0, 0, CORE_R - 3);
    ctx.fillStyle = blink ? COLOR.vermilion : COLOR.ochre;
    ctx.fill();
    ctx.stroke();
    circle(ctx, 0, 0, 11);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    ctx.fillStyle = COLOR.card;
    ctx.fillRect(2, -2.5, 7, 5);
    ctx.restore();
  }

  function render() {
    ctx.drawImage(backdrop, 0, 0, W, H);
    drawWaveRing();
    for (const e of enemies) drawEnemy(e);
    ctx.lineCap = 'round';
    for (const s of shots) {
      const tail = polar(s.angle, Math.max(SHOT.muzzle, s.dist - 14));
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(s.x, s.y);
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = SHOT.r * 1.5;
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    drawTurret();
    drawEffects();
    if (mode === 'start') return;
    if (phase === 'fight' && phaseTime < INTRO_TIME) drawBanner(`웨이브 ${wave}`, 170);
    if (phase === 'clear') drawBanner(`웨이브 완료 +${WAVE_BONUS * wave}`, 170);
  }

  // ---------- 조작 ----------
  function releaseInput() {
    held.clear();
    pointerFiring = false;
  }

  const pressKey = (code) => held.add(code);
  window.addEventListener('keyup', (e) => held.delete(e.code));

  function aimAtPointer(e) {
    if (mode !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width) * W - CENTER.x;
    const dy = ((e.clientY - rect.top) / rect.height) * H - CENTER.y;
    if (Math.hypot(dx, dy) > 4) turret.angle = Math.atan2(dy, dx);
  }
  // 무대 밖으로 살짝 나가도 조준이 끊기지 않도록 창 전체에서 받는다.
  window.addEventListener('pointermove', aimAtPointer);
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || mode !== 'playing') return;
    unlockAudio();
    aimAtPointer(e);
    pointerFiring = true;
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { pointerFiring = false; });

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
