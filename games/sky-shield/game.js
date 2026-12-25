/* Sky Shield - 유성 요격 방어 슈팅. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.skyShield.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120; // 고정 시뮬레이션 간격
  const GROUND_Y = 530;
  const AIM_FLOOR = GROUND_Y - 75; // 이보다 낮게는 조준할 수 없다
  const AIM_MARGIN = 12;
  const AIM_KEY_SPEED = 430;
  const DOT_GAP = 20;
  const SUN = { x: 610, y: 190, r: 120 };
  const BANNER_W = 400;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#efe8d8', muted: '#52504a', dot: 'rgba(20, 20, 20, 0.13)', sun: '#f8ead0',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const TOWERS = [
    { x: 105, color: COLOR.cobalt },
    { x: 250, color: COLOR.forest },
    { x: 550, color: COLOR.plum },
    { x: 695, color: COLOR.ochre },
  ];
  const TOWER_H = 62;
  const LAUNCHER = { x: W / 2, muzzleY: GROUND_Y - 34 };
  const LAUNCHER_HIT_AMMO = 3; // 발사대가 맞으면 잃는 요격탄 수

  const ROCKET_SPEED = 560;
  const BLAST = { radius: 50, grow: 0.32, hold: 0.22, shrink: 0.34 };
  const CHAIN_RADIUS = 40;
  const METEOR_R = 5;
  const SPLITTER_R = 8;

  const SCORE = { meteor: 25, splitter: 60, maxChain: 8, tower: 100, ammo: 5 };
  const TALLY_TIME = 2.6;
  const INTRO_TIME = 1.4;
  const ENDING_TIME = 1.3;
  const EMPTY_RUSH = 2.4; // 요격탄이 바닥나면 남은 유성을 빠르게 진행시키는 배율

  // 웨이브 번호로 난이도를 계산한다. 밸런스 조정은 여기서만 한다.
  const waveConfig = (n) => ({
    meteors: Math.min(8 + (n - 1) * 2, 30),
    speed: Math.min(44 + (n - 1) * 7, 135),
    interval: Math.max(0.42, 1.5 - (n - 1) * 0.11),
    splitChance: n < 3 ? 0 : Math.min(0.4, 0.14 + (n - 3) * 0.04),
    splitInto: n < 7 ? 2 : 3,
    launcherChance: n < 2 ? 0 : 0.12,
  });
  // 살아남은 송신탑이 많을수록 다음 보급이 늘어난다.
  const ammoFor = (n, towers) => waveConfig(n).meteors + towers * 2;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), wave: $('wave'), ammo: $('ammo'), towers: $('towers'),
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
    fire: () => tone('triangle', 260, 920, 0.16, 0.13),
    empty: () => tone('square', 140, 110, 0.07, 0.05),
    blast: () => noise(0.3, 1100, 0.18),
    kill: (chain) => tone('triangle', 330 * 1.12 ** chain, 330 * 1.12 ** chain * 1.4, 0.14, 0.12),
    split: () => tone('square', 700, 380, 0.12, 0.05),
    impact: () => { noise(0.6, 480, 0.34); tone('sawtooth', 170, 40, 0.5, 0.12); },
    clear: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f * 1.01, 0.2, 0.13, i * 0.1)),
    gameOver: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, i * 0.22)),
  };

  // ---------- 상태 ----------
  let mode = 'start';   // start | playing | paused | gameover
  let phase = 'fight';  // fight | tally | ending
  let phaseTime = 0;
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let wave = 1;
  let config = waveConfig(1);
  let ammo = 0;
  let towers = [];      // 각 송신탑의 생존 여부
  let toSpawn = 0;
  let spawnTimer = 0;
  let meteors = [];
  let rockets = [];
  let blasts = [];
  let popups = [];
  let particles = [];
  let tally = null;
  const aim = { x: W / 2, y: 260 };

  const towersLeft = () => towers.filter(Boolean).length;

  function startWave(n) {
    wave = n;
    config = waveConfig(n);
    ammo = ammoFor(n, towersLeft());
    toSpawn = config.meteors;
    spawnTimer = INTRO_TIME;
    phase = 'fight';
    phaseTime = 0;
    updateHud();
  }

  function resetGame() {
    score = 0;
    towers = TOWERS.map(() => true);
    meteors = [];
    rockets = [];
    blasts = [];
    popups = [];
    particles = [];
    startWave(1);
  }

  function updateHud() {
    ui.score.textContent = pad6(score);
    ui.best.textContent = pad6(best);
    ui.wave.textContent = String(wave);
    ui.ammo.textContent = String(ammo);
    ui.ammo.classList.toggle('low', ammo <= LAUNCHER_HIT_AMMO);
    ui.towers.textContent = `${towersLeft()}/${TOWERS.length}`;
    ui.towers.classList.toggle('low', towersLeft() <= 1);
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

  function addPopup(x, y, text, color) { popups.push({ x, y, text, color, life: 1 }); }

  // ---------- 시뮬레이션 ----------
  function pickTargets(count) {
    const alive = TOWERS.map((t, i) => i).filter((i) => towers[i]);
    for (let i = alive.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [alive[i], alive[j]] = [alive[j], alive[i]];
    }
    return alive.slice(0, count);
  }

  // target: 송신탑 번호, 발사대는 -1
  function addMeteor(x, y, target, speed, splitter) {
    const goalX = target < 0 ? LAUNCHER.x : TOWERS[target].x;
    const goalY = target < 0 ? LAUNCHER.muzzleY : GROUND_Y - TOWER_H * 0.6;
    const distance = Math.hypot(goalX - x, goalY - y);
    meteors.push({
      x, y, startX: x, startY: y, target, goalY, splitter,
      vx: ((goalX - x) / distance) * speed,
      vy: ((goalY - y) / distance) * speed,
      splitY: splitter ? 170 + Math.random() * 110 : Infinity,
    });
  }

  function spawnMeteor() {
    const target = Math.random() < config.launcherChance ? -1 : pickTargets(1)[0];
    const x = 30 + Math.random() * (W - 60);
    addMeteor(x, -10, target, config.speed * (0.85 + Math.random() * 0.35), Math.random() < config.splitChance);
  }

  function fire() {
    if (mode !== 'playing' || phase !== 'fight') return;
    if (ammo <= 0) { sfx.empty(); return; }
    ammo -= 1;
    const distance = Math.max(1, Math.hypot(aim.x - LAUNCHER.x, aim.y - LAUNCHER.muzzleY));
    rockets.push({
      x: LAUNCHER.x, y: LAUNCHER.muzzleY, goalX: aim.x, goalY: aim.y, left: distance,
      dx: (aim.x - LAUNCHER.x) / distance, dy: (aim.y - LAUNCHER.muzzleY) / distance,
    });
    sfx.fire();
    updateHud();
  }

  function addBlast(x, y, max, chain) { blasts.push({ x, y, max, chain, age: 0, r: 0 }); }

  const BLAST_LIFE = BLAST.grow + BLAST.hold + BLAST.shrink;
  function blastRadius({ age, max }) {
    if (age < BLAST.grow) return max * Math.sin((age / BLAST.grow) * (Math.PI / 2));
    if (age < BLAST.grow + BLAST.hold) return max;
    return max * Math.max(0, 1 - (age - BLAST.grow - BLAST.hold) / BLAST.shrink);
  }

  function hitGround(meteor) {
    sfx.impact();
    burst(meteor.x, meteor.y, COLOR.vermilion, 20, 170);
    if (meteor.target < 0) {
      const lost = Math.min(ammo, LAUNCHER_HIT_AMMO);
      ammo -= lost;
      if (lost) addPopup(LAUNCHER.x, LAUNCHER.muzzleY - 24, `요격탄 -${lost}`, COLOR.vermilion);
    } else if (towers[meteor.target]) {
      towers[meteor.target] = false;
      burst(meteor.x, meteor.y + 20, COLOR.ink, 26, 210);
      if (!towersLeft()) { phase = 'ending'; phaseTime = 0; }
    }
    updateHud();
  }

  function updateRockets(dt) {
    rockets = rockets.filter((r) => {
      const travel = Math.min(r.left, ROCKET_SPEED * dt);
      r.x += r.dx * travel;
      r.y += r.dy * travel;
      r.left -= travel;
      if (r.left > 0) return true;
      addBlast(r.goalX, r.goalY, BLAST.radius, 0);
      sfx.blast();
      return false;
    });
  }

  function updateBlasts(dt) {
    for (const b of blasts) { b.age += dt; b.r = blastRadius(b); }
    blasts = blasts.filter((b) => b.age < BLAST_LIFE);
  }

  function destroyMeteor(meteor, sourceChain) {
    const chain = sourceChain + 1;
    const points = (meteor.splitter ? SCORE.splitter : SCORE.meteor) * Math.min(chain, SCORE.maxChain);
    addBlast(meteor.x, meteor.y, CHAIN_RADIUS, chain);
    burst(meteor.x, meteor.y, meteor.splitter ? COLOR.plum : COLOR.vermilion, 8, 120);
    addPopup(meteor.x, meteor.y - 14, chain > 1 ? `연쇄 ×${chain}  +${points}` : `+${points}`, chain > 1 ? COLOR.cobalt : COLOR.ink);
    sfx.kill(Math.min(chain, SCORE.maxChain));
    addScore(points);
  }

  function updateMeteors(dt) {
    const rush = ammo === 0 && !rockets.length && !blasts.length ? EMPTY_RUSH : 1;
    const current = meteors;
    meteors = []; // 분열 조각은 addMeteor가 이 배열에 바로 추가한다
    for (const m of current) {
      m.x += m.vx * dt * rush;
      m.y += m.vy * dt * rush;
      const reach = m.splitter ? SPLITTER_R : METEOR_R;
      const blast = blasts.find((b) => b.r > 0 && Math.hypot(b.x - m.x, b.y - m.y) <= b.r + reach);
      if (blast) destroyMeteor(m, blast.chain);
      else if (m.y >= m.goalY) hitGround(m);
      else if (m.y >= m.splitY && towersLeft()) {
        sfx.split();
        burst(m.x, m.y, COLOR.plum, 10, 110);
        const speed = Math.hypot(m.vx, m.vy);
        for (const target of pickTargets(config.splitInto)) addMeteor(m.x, m.y, target, speed, false);
      } else meteors.push(m);
    }
  }

  function finishWave() {
    const alive = towersLeft();
    tally = { towers: alive * SCORE.tower, ammo: ammo * SCORE.ammo, alive, left: ammo };
    addScore(tally.towers + tally.ammo);
    phase = 'tally';
    phaseTime = 0;
    sfx.clear();
  }

  function endGame() {
    setMode('gameover');
    const record = score > 0 && score === best ? ' 최고 기록입니다!' : '';
    showOverlay('게임 오버', `송신탑이 모두 무너졌습니다. 웨이브 ${wave}까지 버텨 ${score}점을 얻었습니다.${record}`, '다시 하기', 'R 또는 Enter로 다시 시작');
    sfx.gameOver();
  }

  function moveAim(x, y) {
    aim.x = Math.max(AIM_MARGIN, Math.min(W - AIM_MARGIN, x));
    aim.y = Math.max(AIM_MARGIN, Math.min(AIM_FLOOR, y));
  }

  function update(dt) {
    if (mode === 'paused') return;
    updateParticles(dt);
    for (const p of popups) { p.life -= dt; p.y -= 26 * dt; }
    popups = popups.filter((p) => p.life > 0);
    if (mode !== 'playing') return;

    phaseTime += dt;
    const dx = isHeld('right') - isHeld('left');
    const dy = isHeld('down') - isHeld('up');
    if (dx || dy) moveAim(aim.x + dx * AIM_KEY_SPEED * dt, aim.y + dy * AIM_KEY_SPEED * dt);

    updateRockets(dt);
    updateBlasts(dt);
    if (phase === 'ending') {
      if (phaseTime >= ENDING_TIME) endGame();
      return;
    }
    if (phase === 'tally') {
      if (phaseTime >= TALLY_TIME) startWave(wave + 1);
      return;
    }

    spawnTimer -= dt;
    if (toSpawn > 0 && spawnTimer <= 0) {
      spawnMeteor();
      toSpawn -= 1;
      spawnTimer = config.interval * (0.6 + Math.random() * 0.8);
    }
    updateMeteors(dt);
    if (phase === 'fight' && !toSpawn && !meteors.length && !rockets.length && !blasts.length) finishWave();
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
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'fire',
  };
  function releaseKeys() { held.clear(); }
  function press(code) { if (KEY_MAP[code] === 'fire') fire(); else held.add(code); }

  function aimAt(e) {
    const box = canvas.getBoundingClientRect();
    moveAim(((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H);
  }
  canvas.addEventListener('pointermove', aimAt);
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    unlockAudio();
    aimAt(e);
    fire();
  });

  // ---------- 렌더링 ----------
  const HILLS = [[0, 470], [90, 440], [190, 482], [300, 452], [400, 490], [520, 446], [640, 486], [730, 450], [800, 474]];

  function drawTower({ x, color }, alive) {
    ctx.save();
    ctx.translate(x, GROUND_Y);
    ctx.lineWidth = 2.5;
    if (!alive) {
      polygon([[-24, 0], [-15, -13], [-6, -7], [3, -18], [12, -6], [24, 0]], COLOR.muted);
      ctx.beginPath();
      ctx.moveTo(4, -15);
      ctx.lineTo(18, -30);
      ctx.stroke();
      ctx.restore();
      return;
    }
    // 격자 철탑 + 색 띠 + 신호등
    polygon([[-18, 0], [-6, -TOWER_H + 12], [6, -TOWER_H + 12], [18, 0]], COLOR.card);
    polygon([[-14, -16], [-10.5, -30], [10.5, -30], [14, -16]], color);
    ctx.beginPath();
    ctx.moveTo(-10, -30); ctx.lineTo(7, -46);
    ctx.moveTo(10, -30); ctx.lineTo(-7, -46);
    ctx.moveTo(0, -TOWER_H + 12); ctx.lineTo(0, -TOWER_H);
    ctx.stroke();
    disc(0, -TOWER_H - 3, 5, color);
    ctx.lineWidth = 2;
    for (const r of [12, 18]) {
      ctx.beginPath();
      ctx.arc(0, -TOWER_H - 3, r, -0.6, 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -TOWER_H - 3, r, Math.PI - 0.6, Math.PI + 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLauncher() {
    ctx.save();
    ctx.translate(LAUNCHER.x, GROUND_Y);
    ctx.lineWidth = 2.5;
    ctx.save();
    ctx.translate(0, -18);
    ctx.rotate(Math.atan2(aim.x - LAUNCHER.x, LAUNCHER.muzzleY - aim.y));
    ctx.fillStyle = COLOR.ochre;
    ctx.fillRect(-7, -28, 14, 28);
    ctx.strokeRect(-7, -28, 14, 28);
    ctx.restore();
    polygon([[-38, 0], [-26, -20], [26, -20], [38, 0]], COLOR.vermilion);
    ctx.restore();

    // 지면에 남은 요격탄을 눈금으로 표시한다.
    const perRow = 19;
    for (let i = 0; i < ammo; i++) {
      const inRow = Math.min(perRow, ammo - Math.floor(i / perRow) * perRow);
      ctx.fillStyle = COLOR.ink;
      ctx.fillRect(LAUNCHER.x - inRow * 5 + (i % perRow) * 10 + 2, GROUND_Y + 12 + Math.floor(i / perRow) * 18, 6, 13);
    }
  }

  function drawMeteor(m) {
    const color = m.splitter ? COLOR.plum : COLOR.vermilion;
    const r = m.splitter ? SPLITTER_R : METEOR_R;
    const length = Math.hypot(m.x - m.startX, m.y - m.startY) || 1;
    const nx = -(m.y - m.startY) / length;
    const ny = (m.x - m.startX) / length;
    polygon([[m.startX, m.startY], [m.x + nx * r * 0.7, m.y + ny * r * 0.7], [m.x - nx * r * 0.7, m.y - ny * r * 0.7]], color, false);
    ctx.lineWidth = 2;
    disc(m.x, m.y, r, color);
    if (m.splitter) disc(m.x, m.y, 3, COLOR.card, false);
  }

  function drawBlast(b) {
    if (b.r <= 0) return;
    disc(b.x, b.y, b.r, b.chain ? COLOR.vermilion : COLOR.ochre, false);
    disc(b.x, b.y, b.r * 0.62, COLOR.card, false);
    ctx.lineWidth = 2.5;
    disc(b.x, b.y, b.r, null);
  }

  function drawAim() {
    ctx.lineWidth = 2.5;
    disc(aim.x, aim.y, 11, null);
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(aim.x + dx * 6, aim.y + dy * 6);
      ctx.lineTo(aim.x + dx * 18, aim.y + dy * 18);
    }
    ctx.stroke();
  }

  function render() {
    drawPaper();
    ctx.strokeStyle = COLOR.ink;
    ctx.lineJoin = 'round';

    polygon([[0, GROUND_Y], ...HILLS, [W, GROUND_Y]], COLOR.sand, false);
    ctx.fillStyle = COLOR.sand;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(0, GROUND_Y, W, 3);

    meteors.forEach(drawMeteor);
    TOWERS.forEach((tower, i) => drawTower(tower, towers[i]));
    drawLauncher();
    blasts.forEach(drawBlast);
    for (const r of rockets) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COLOR.cobalt;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(LAUNCHER.x, LAUNCHER.muzzleY);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(r.goalX - 5, r.goalY - 5 * s);
        ctx.lineTo(r.goalX + 5, r.goalY + 5 * s);
      }
      ctx.stroke();
      ctx.strokeStyle = COLOR.ink;
      disc(r.x, r.y, 4.5, COLOR.cobalt);
    }
    drawParticles();

    ctx.textAlign = 'center';
    ctx.font = `900 19px ${SANS}`;
    ctx.lineWidth = 5;
    for (const p of popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.strokeStyle = COLOR.card;
      const x = Math.max(75, Math.min(W - 75, p.x));
      ctx.strokeText(p.text, x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = COLOR.ink;

    if (mode !== 'playing') return;
    if (phase === 'tally') {
      drawBanner([`웨이브 ${wave} 방어 성공`, `송신탑 ${tally.alive}기  +${tally.towers}`, `남은 요격탄 ${tally.left}발  +${tally.ammo}`], 240, COLOR.forest);
    } else if (phase === 'fight' && phaseTime < INTRO_TIME) {
      drawBanner([`웨이브 ${wave}`, `유성 ${config.meteors}개 접근 · 요격탄 ${ammo}발`], 240, COLOR.cobalt);
    }
    if (phase === 'fight') drawAim();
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
