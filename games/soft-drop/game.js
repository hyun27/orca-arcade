/* Soft Drop - 관성 착륙 액션. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.softDrop.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120; // 고정 시뮬레이션 간격
  const PX_PER_M = 10;  // 화면 10px = 계기판 1m
  const DOT_GAP = 20;
  const SUN = { x: 170, y: 150, r: 95 };
  const BANNER_W = 440;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#efe8d8', muted: '#52504a', dot: 'rgba(20, 20, 20, 0.13)', sun: '#f8ead0',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const RAD = Math.PI / 180;
  const THRUST = 54;            // px/s²
  const TURN_SPEED = 115 * RAD; // rad/s
  const MAX_TILT = 100 * RAD;
  const FUEL_MAX = 100;
  const BURN_RATE = 9;          // 초당 연료 소모
  const LOW_FUEL = 20;

  // 안전 착륙 한계 (m/s, m/s, 도). 계기판 색과 착륙 판정이 같은 값을 쓴다.
  const LIMIT = { vy: 3, vx: 1.5, tilt: 10 };

  // 스테이지 번호로 난이도를 계산한다. 밸런스 조정은 여기서만 한다.
  const stageConfig = (n) => ({
    gravity: Math.min(17 + (n - 1) * 1.2, 30),
    drift: Math.min(18 + (n - 1) * 4, 50),
    ridge: Math.min(35 + (n - 1) * 8, 95),
    padShrink: Math.min((n - 1) * 3, 18),
  });

  const PADS = {
    1: { width: 104, top: 420, bottom: 460, color: COLOR.forest },
    2: { width: 78, top: 455, bottom: 500, color: COLOR.cobalt },
    3: { width: 60, top: 500, bottom: 535, color: COLOR.vermilion },
  };
  const TERRAIN = { minY: 330, maxY: 560, step: 22, jitter: 16, edgeTop: 390, edgeBottom: 460 };

  const SCORE = { landing: 100, stage: 25, fuel: 1, precision: 50 };
  const REFUEL = { base: 30, perMultiplier: 8 };
  const LANDED_TIME = 2.6;
  const CRASH_TIME = 1.4;
  const INTRO_TIME = 1.6;

  // 착륙선 좌표: 중심 (0,0), 위쪽이 -y
  const FOOT = { x: 15, y: 15 };
  const HULL = [[-FOOT.x, FOOT.y], [-11, 2], [-8, -12], [0, -16], [8, -12], [11, 2], [FOOT.x, FOOT.y], [0, 9]];

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), stage: $('stage'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  const gauges = Object.fromEntries(['gAlt', 'gVy', 'gVx', 'gTilt', 'gFuel'].map((id) => {
    const box = $(id);
    return [id, { box, value: box.querySelector('.value') }];
  }));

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

  function noiseSource(duration, cutoff) {
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    return { source, filter };
  }

  function noise(duration, cutoff, volume) {
    if (muted || !audio) return;
    const { source, filter } = noiseSource(duration, cutoff);
    filter.connect(envelope(volume, audio.currentTime, duration));
    source.start();
  }

  const sfx = {
    land: () => [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.01, 0.22, 0.13, i * 0.1)),
    crash: () => { noise(0.8, 520, 0.36); tone('sawtooth', 190, 36, 0.6, 0.12); },
    lowFuel: () => [0, 0.16].forEach((delay) => tone('square', 620, 600, 0.08, 0.05, delay)),
    gameOver: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, i * 0.22)),
  };

  // 분사음은 누르고 있는 동안만 반복 재생한다.
  let engine = null;
  function setEngine(on) {
    const wanted = on && !muted && !!audio;
    if (wanted === !!engine) return;
    if (engine) { engine.stop(); engine = null; return; }
    const { source, filter } = noiseSource(1, 420);
    const gain = audio.createGain();
    gain.gain.value = 0.16;
    source.loop = true;
    filter.connect(gain);
    gain.connect(audio.destination);
    source.start();
    engine = source;
  }

  // ---------- 상태 ----------
  let mode = 'start';   // start | playing | paused | gameover
  let phase = 'flight'; // flight | landed | crashed
  let phaseTime = 0;
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let stage = 1;
  let config = stageConfig(1);
  let fuel = FUEL_MAX;
  let terrain = [];     // x 오름차순 꼭짓점 [x, y]
  let pads = [];
  let ship = null;
  let thrusting = false;
  let particles = [];
  let result = null;    // 착륙 보너스 또는 추락 원인

  const random = (min, max) => min + Math.random() * (max - min);

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // ---------- 지형 ----------
  // 화면을 착륙장 수만큼 나눠 하나씩 배치하고, 그 사이를 들쭉날쭉한 능선으로 잇는다.
  function buildTerrain() {
    const multipliers = shuffle(Math.random() < 0.4 ? [1, 3] : [1, 2, 3]);
    const slot = W / multipliers.length;
    pads = multipliers.map((multiplier, i) => {
      const spec = PADS[multiplier];
      const width = spec.width - config.padShrink;
      const x1 = slot * i + random(40, slot - 40 - width);
      return { x1, x2: x1 + width, y: random(spec.top, spec.bottom), multiplier, color: spec.color };
    });

    terrain = [[0, random(TERRAIN.edgeTop, TERRAIN.edgeBottom)]];
    for (const pad of pads) {
      addRidge(pad.x1, pad.y);
      terrain.push([pad.x1, pad.y], [pad.x2, pad.y]);
    }
    const endY = random(TERRAIN.edgeTop, TERRAIN.edgeBottom);
    addRidge(W, endY);
    terrain.push([W, endY]);
  }

  function addRidge(toX, toY) {
    const [fromX, fromY] = terrain[terrain.length - 1];
    const count = Math.max(2, Math.round((toX - fromX) / TERRAIN.step));
    const height = random(0.6, 1) * config.ridge;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const y = fromY + (toY - fromY) * t - Math.sin(t * Math.PI) * height + random(-TERRAIN.jitter, TERRAIN.jitter);
      terrain.push([fromX + (toX - fromX) * t, Math.max(TERRAIN.minY, Math.min(TERRAIN.maxY, y))]);
    }
  }

  function groundAt(x) {
    const clamped = Math.max(0, Math.min(W, x));
    const i = Math.max(1, terrain.findIndex(([px]) => px >= clamped));
    const [ax, ay] = terrain[i - 1];
    const [bx, by] = terrain[i];
    return ay + ((by - ay) * (clamped - ax)) / (bx - ax || 1);
  }

  // ---------- 진행 ----------
  function startStage(n) {
    stage = n;
    config = stageConfig(n);
    buildTerrain();
    const fromLeft = Math.random() < 0.5;
    ship = { x: fromLeft ? random(90, 220) : random(580, 710), y: 60, vx: (fromLeft ? 1 : -1) * config.drift, vy: 0, angle: 0 };
    phase = 'flight';
    phaseTime = 0;
    thrusting = false;
    result = null;
    updateHud();
  }

  function resetGame() {
    score = 0;
    fuel = FUEL_MAX;
    particles = [];
    startStage(1);
  }

  const readings = () => ({
    altitude: Math.max(0, groundAt(ship.x) - ship.y - FOOT.y) / PX_PER_M,
    vy: ship.vy / PX_PER_M, // 양수 = 하강
    vx: ship.vx / PX_PER_M,
    tilt: ship.angle / RAD,
  });
  const checks = ({ vy, vx, tilt }) => ({
    vy: vy <= LIMIT.vy, vx: Math.abs(vx) <= LIMIT.vx, tilt: Math.abs(tilt) <= LIMIT.tilt,
  });

  function setGauge(id, text, safe) {
    const { box, value } = gauges[id];
    if (value.textContent !== text) value.textContent = text;
    box.classList.toggle('safe', safe === true);
    box.classList.toggle('danger', safe === false);
  }

  function updateGauges() {
    const now = readings();
    const ok = checks(now);
    const arrow = (v, plus, minus) => (Math.abs(v) < 0.05 ? '' : v > 0 ? plus : minus);
    setGauge('gAlt', `${now.altitude.toFixed(1)}m`);
    setGauge('gVy', `${arrow(now.vy, '↓', '↑')}${Math.abs(now.vy).toFixed(1)}`, ok.vy);
    setGauge('gVx', `${arrow(now.vx, '→', '←')}${Math.abs(now.vx).toFixed(1)}`, ok.vx);
    setGauge('gTilt', `${Math.round(now.tilt)}°`, ok.tilt);
    setGauge('gFuel', `${Math.ceil(fuel)}%`, fuel > LOW_FUEL);
  }

  function updateHud() {
    ui.score.textContent = pad6(score);
    ui.best.textContent = pad6(best);
    ui.stage.textContent = String(stage);
  }

  // ---------- 화면 모드와 공용 UI ----------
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
    if (mode === 'playing') { releaseKeys(); setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function newGame() {
    resetGame();
    releaseKeys();
    setMode('playing');
  }

  function addScore(points) {
    score += points;
    if (score > best) { best = score; save(BEST_KEY, best); }
    updateHud();
  }

  const pad6 = (n) => String(n).padStart(6, '0');

  function updateMuteButton() {
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
  }

  function setMuted(value) {
    muted = value;
    save(MUTE_KEY, muted ? '1' : '0');
    updateMuteButton();
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  // ---------- 파편 ----------
  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.25 + Math.random() * 0.75);
      const life = 0.35 + Math.random() * 0.5;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, max: life, size: 3 + Math.random() * 4, color });
    }
  }

  function updateParticles(dt) {
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
  }

  // ---------- 시뮬레이션 ----------
  function toWorld([x, y]) {
    const cos = Math.cos(ship.angle);
    const sin = Math.sin(ship.angle);
    return [ship.x + x * cos - y * sin, ship.y + x * sin + y * cos];
  }

  // 선체 외곽선을 촘촘히 표본화해 뾰족한 바위도 놓치지 않는다.
  const OUTLINE = HULL.flatMap(([ax, ay], i) => {
    const [bx, by] = HULL[(i + 1) % HULL.length];
    return [0, 0.25, 0.5, 0.75].map((t) => [ax + (bx - ax) * t, ay + (by - ay) * t]);
  });
  const touchesGround = () => OUTLINE.some((point) => {
    const [x, y] = toWorld(point);
    return y >= groundAt(x);
  });

  function resolveContact() {
    const feet = [toWorld([-FOOT.x, FOOT.y])[0], toWorld([FOOT.x, FOOT.y])[0]];
    const pad = pads.find((p) => Math.min(...feet) >= p.x1 && Math.max(...feet) <= p.x2);
    const now = readings();
    const ok = checks(now);
    if (!pad) crash('착륙장을 벗어나 바위에 부딪혔습니다.');
    else if (!ok.tilt) crash(`기울기 ${Math.abs(Math.round(now.tilt))}°로 넘어졌습니다. 한계는 ${LIMIT.tilt}°입니다.`);
    else if (!ok.vy) crash(`수직 속도 ${now.vy.toFixed(1)}m/s로 너무 빨랐습니다. 한계는 ${LIMIT.vy}m/s입니다.`);
    else if (!ok.vx) crash(`수평 속도 ${Math.abs(now.vx).toFixed(1)}m/s로 미끄러졌습니다. 한계는 ${LIMIT.vx}m/s입니다.`);
    else land(pad, now);
  }

  function land(pad, now) {
    // 한계 대비 여유가 클수록 정밀 보너스가 커진다.
    const used = (Math.max(0, now.vy) / LIMIT.vy + Math.abs(now.vx) / LIMIT.vx + Math.abs(now.tilt) / LIMIT.tilt) / 3;
    const base = SCORE.landing + (stage - 1) * SCORE.stage + Math.floor(fuel) * SCORE.fuel + Math.round((1 - used) * SCORE.precision);
    const points = base * pad.multiplier;
    const before = fuel;
    fuel = Math.min(FUEL_MAX, fuel + REFUEL.base + REFUEL.perMultiplier * pad.multiplier);
    result = { base, points, pad, refuel: Math.round(fuel - before) };
    Object.assign(ship, { y: pad.y - FOOT.y, vx: 0, vy: 0, angle: 0 });
    phase = 'landed';
    phaseTime = 0;
    thrusting = false;
    burst(ship.x - FOOT.x, pad.y - 3, COLOR.muted, 6, 60);
    burst(ship.x + FOOT.x, pad.y - 3, COLOR.muted, 6, 60);
    sfx.land();
    addScore(points);
  }

  function crash(reason) {
    result = { reason };
    phase = 'crashed';
    phaseTime = 0;
    thrusting = false;
    for (const color of [COLOR.vermilion, COLOR.ochre, COLOR.ink]) burst(ship.x, ship.y, color, 18, 190);
    sfx.crash();
  }

  function endGame() {
    setMode('gameover');
    const record = score > 0 && score === best ? ' 최고 기록입니다!' : '';
    showOverlay('추락', `${result.reason} 스테이지 ${stage}, ${score}점.${record}`, '다시 하기', 'R 또는 Enter로 다시 시작');
    sfx.gameOver();
  }

  function burnFuel(dt) {
    const before = fuel;
    fuel = Math.max(0, fuel - BURN_RATE * dt);
    if (before > LOW_FUEL && fuel <= LOW_FUEL) sfx.lowFuel();
  }

  function fly(dt) {
    const turn = isHeld('right') - isHeld('left');
    ship.angle = Math.max(-MAX_TILT, Math.min(MAX_TILT, ship.angle + turn * TURN_SPEED * dt));
    thrusting = isHeld('thrust') && fuel > 0;
    if (thrusting) {
      burnFuel(dt);
      ship.vx += Math.sin(ship.angle) * THRUST * dt;
      ship.vy -= Math.cos(ship.angle) * THRUST * dt;
    }
    ship.vy += config.gravity * dt;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // 화면 좌우와 위쪽은 부드러운 벽으로 막는다.
    const edge = FOOT.x + 5;
    if (ship.x < edge || ship.x > W - edge) { ship.x = Math.max(edge, Math.min(W - edge, ship.x)); ship.vx = 0; }
    if (ship.y < edge) { ship.y = edge; ship.vy = Math.max(0, ship.vy); }
    if (touchesGround()) resolveContact();
  }

  function update(dt) {
    if (mode === 'paused') return;
    updateParticles(dt);
    if (mode !== 'playing') return;
    phaseTime += dt;
    if (phase === 'flight') fly(dt);
    else if (phase === 'landed' && phaseTime >= LANDED_TIME) startStage(stage + 1);
    else if (phase === 'crashed' && phaseTime >= CRASH_TIME) endGame();
  }

  // ---------- 그리기 도우미 ----------
  function polygon(points, fill, stroke = true) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) ctx.stroke();
  }

  function disc(x, y, r, fill, stroke = true) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) ctx.stroke();
  }

  function drawPaper() {
    ctx.fillStyle = COLOR.card;
    ctx.fillRect(0, 0, W, H);
    disc(SUN.x, SUN.y, SUN.r, COLOR.sun, false);
    ctx.fillStyle = COLOR.dot;
    for (let y = DOT_GAP / 2; y < H; y += DOT_GAP) {
      for (let x = DOT_GAP / 2; x < W; x += DOT_GAP) ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  // 전단지 스티커 모양 안내판. 첫 줄은 제목, 나머지는 본문이다.
  function drawBanner(lines, centerY, accent) {
    const height = 34 + lines.length * 32;
    const width = BANNER_W;
    const x = (W - width) / 2;
    const y = centerY - height / 2;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(x + 5, y + 5, width, height);
    ctx.fillStyle = COLOR.card;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, width, 8);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOR.ink;
    lines.forEach((line, i) => {
      ctx.font = i ? `700 20px ${SANS}` : `900 28px ${SANS}`;
      ctx.fillText(line, W / 2, y + 44 + i * 32);
    });
  }

  // 표시 크기에 맞춰 백버퍼를 키워 선을 또렷하게 유지한다.
  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  // ---------- 입력 ----------
  const held = new Set();
  const isHeld = (action) => [...held].some((code) => KEY_MAP[code] === action);
  const KEY_MAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'thrust', KeyW: 'thrust', Space: 'thrust',
    TouchLeft: 'left', TouchRight: 'right', TouchThrust: 'thrust', // 화면 버튼용 가상 키
  };
  const TOUCH_CODE = { left: 'TouchLeft', right: 'TouchRight', thrust: 'TouchThrust' };
  const touchButtons = [...document.querySelectorAll('.touchpad button')];

  function press(code) { held.add(code); }
  function releaseKeys() {
    held.clear();
    touchButtons.forEach((button) => button.classList.remove('held'));
  }

  for (const button of touchButtons) {
    const code = TOUCH_CODE[button.dataset.action];
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlockAudio();
      if (mode !== 'playing') return;
      button.setPointerCapture(e.pointerId);
      press(code);
      button.classList.add('held');
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, () => { held.delete(code); button.classList.remove('held'); });
    }
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------- 렌더링 ----------
  function drawTerrain() {
    polygon([[-5, H + 5], [-5, terrain[0][1]], ...terrain, [W + 5, terrain[terrain.length - 1][1]], [W + 5, H + 5]], COLOR.sand);
    // 판화처럼 능선 아래에 짧은 해칭을 넣는다.
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 1; i < terrain.length; i++) {
      const [ax, ay] = terrain[i - 1];
      const [bx, by] = terrain[i];
      if (by <= ay) continue; // 내리막 면만 그늘로 표현
      for (let t = 0.2; t < 1; t += 0.3) {
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t;
        ctx.moveTo(x, y + 5);
        ctx.lineTo(x - 9, y + 25);
      }
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `900 22px ${SANS}`;
    for (const pad of pads) {
      ctx.fillStyle = pad.color;
      ctx.fillRect(pad.x1, pad.y, pad.x2 - pad.x1, 9);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(pad.x1, pad.y, pad.x2 - pad.x1, 9);
      ctx.fillText(`${pad.multiplier}×`, (pad.x1 + pad.x2) / 2, pad.y + 34);
    }
  }

  function drawShip() {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.lineWidth = 2.5;
    if (thrusting && mode === 'playing') {
      const flame = 16 + Math.random() * 12;
      polygon([[-6, 9], [6, 9], [0, 9 + flame]], COLOR.vermilion);
      polygon([[-3, 9], [3, 9], [0, 9 + flame * 0.5]], COLOR.ochre, false);
    }
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 9, 2);
      ctx.lineTo(side * FOOT.x, FOOT.y);
      ctx.moveTo(side * (FOOT.x - 4), FOOT.y);
      ctx.lineTo(side * (FOOT.x + 3), FOOT.y);
    }
    ctx.stroke();
    polygon([[-6, 9], [-4, 3], [4, 3], [6, 9]], COLOR.muted);
    polygon([[-11, 4], [-8, -12], [0, -16], [8, -12], [11, 4]], COLOR.ochre);
    disc(0, -5, 4.5, COLOR.cobalt);
    ctx.restore();
  }

  function render() {
    setEngine(mode === 'playing' && thrusting);
    updateGauges();
    drawPaper();
    ctx.strokeStyle = COLOR.ink;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    drawTerrain();
    if (phase !== 'crashed') drawShip();
    drawParticles();

    if (mode !== 'playing') return;
    if (phase === 'landed') {
      drawBanner(['착륙 성공', `${result.base} × ${result.pad.multiplier}배 = +${result.points}점`, `보급 연료 +${result.refuel}%`], 200, result.pad.color);
    } else if (phase === 'flight' && phaseTime < INTRO_TIME) {
      drawBanner([`스테이지 ${stage}`, `수직 ${LIMIT.vy} · 수평 ${LIMIT.vx} · 기울기 ${LIMIT.tilt}° 이하로 착륙`], 200, COLOR.cobalt);
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R 같은 브라우저 단축키는 그대로 둔다
    const confirm = e.code === 'Enter' || e.code === 'Space';
    // 플레이 중이 아닐 때 초점이 있는 버튼·링크는 브라우저 기본 동작을 따른다.
    if (confirm && e.target instanceof Element && e.target.closest('button, a') && !(e.code === 'Space' && mode === 'playing')) return;

    if (KEY_MAP[e.code]) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && confirm) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing' && KEY_MAP[e.code]) press(e.code);
  });

  window.addEventListener('keyup', (e) => { if (held.delete(e.code)) e.preventDefault(); });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('resize', resize);

  function onClick(button, action) {
    button.addEventListener('click', () => {
      button.blur(); // 초점이 남으면 Space가 버튼을 다시 누르게 된다
      unlockAudio();
      action();
    });
  }
  onClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  onClick(ui.pause, togglePause);
  onClick(ui.restart, newGame);
  onClick(ui.mute, () => setMuted(!muted));

  // ---------- 메인 루프 ----------
  let last = 0;
  let pending = 0;
  function frame(now) {
    pending += Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    while (pending >= STEP) { update(STEP); pending -= STEP; }
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  updateMuteButton();
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
