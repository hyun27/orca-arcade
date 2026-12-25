/* Swarm Dodge - 몰려오는 도형 떼를 피하며 쏘는 탑다운 생존 슈팅. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.swarmDodge.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const WORLD = { w: 1600, h: 1200 };
  const VIEW_AREA = 620000;  // 화면 비율이 달라도 보이는 넓이는 같게 유지한다.
  const VIEW_MARGIN = 28;    // 경기장 끝에서 바깥이 보이는 폭
  const STEP = 1 / 120;      // 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const TAU = Math.PI * 2;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const MOVE_KEYS = {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  };
  const GAME_KEYS = new Set([...Object.values(MOVE_KEYS).flat(), 'Space']);

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#efe8d8', dot: 'rgba(20, 20, 20, 0.16)', line: 'rgba(20, 20, 20, 0.07)',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const PLAYER = { r: 13, hitR: 10, hp: 3, speed: 215, accel: 14, turn: 22, invuln: 1.8, muzzle: 20 };
  const GUN = { cooldown: 0.3, speed: 640, range: 620, r: 4.5, damage: 1, sideAngle: 0.2 };
  const TOUCH_RADIUS = 46; // 손가락을 이만큼 끌면 최고 속도

  // 도형마다 움직임이 다르다. turn: 초당 방향 전환량(rad)
  const ENEMY = {
    dart: { r: 12, hp: 1, speed: 205, turn: 1.9, score: 10, xp: 1, mass: 1, color: COLOR.vermilion },
    block: { r: 21, hp: 4, speed: 66, turn: 9, score: 30, xp: 3, mass: 5, color: COLOR.cobalt },
    flanker: { r: 14, hp: 2, speed: 158, turn: 5, score: 20, xp: 2, mass: 1.5, color: COLOR.plum },
  };
  const FLANK = { far: 260, near: 90, angle: 1.15 }; // 멀리서는 옆으로 돌고, 가까워지면 파고든다.

  const WAVE = {
    intro: 1.5,
    count: (n) => 8 + n * 4 + Math.floor(n * n * 0.2),
    interval: (n) => Math.max(0.12, 0.92 / (1 + (n - 1) * 0.16)),
    speed: (n) => 1 + Math.min(1.2, (n - 1) * 0.07),
    bonusHp: (n) => ({ dart: 0, block: Math.floor((n - 1) / 2), flanker: Math.floor((n - 1) / 5) }),
    pack: (n) => 1 + Math.floor(n / 5), // 한 번에 함께 등장하는 수
    maxAlive: 60,
    clearBonus: 50,
    // 웨이브가 오를수록 단단한 도형과 돌아드는 도형의 비중이 커진다.
    weights: (n) => ({ dart: 6, block: n < 2 ? 0 : Math.min(4, n), flanker: n < 3 ? 0 : Math.min(5, n - 1) }),
  };

  const TOKEN = { r: 8, life: 14, blink: 3, magnet: 105, pull: 420, score: 5 };
  const xpNeeded = (level) => 6 + (level - 1) * 5;
  const FULL_POWER_SCORE = 200;

  const UPGRADES = [
    { id: 'rate', name: '연사 속도', max: 5, desc: () => '발사 간격이 14% 짧아집니다.' },
    { id: 'speed', name: '이동 속도', max: 4, desc: () => '이동 속도가 12% 빨라집니다.' },
    { id: 'spread', name: '3방향 확산탄', max: 3, desc: (level) => [
      '양옆으로 약한 탄을 함께 쏩니다.', '양옆 탄도 온전한 위력이 됩니다.', '모든 탄이 적 하나를 꿰뚫습니다.'][level] },
  ];
  const RATE_FACTOR = 0.86;
  const SPEED_FACTOR = 0.12;
  const WEAK_SIDE_DAMAGE = 0.5;
  const UPGRADE_LOCK_MS = 300;   // 연타하던 클릭으로 잘못 고르지 않게 한다.
  const UPGRADE_INVULN = 0.7;

  const HIT_BLAST = { r: 150, push: 460 }; // 맞으면 주변 적을 밀어내 빠져나갈 틈을 준다.
  const FLASH_TIME = 0.35;
  const POPUP_TIME = 0.8;
  const SPAWN_GAP = 34;
  const POINTER_SLACK = 60;      // 포인터가 무대를 이보다 멀리 벗어나면 자동 조준

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    stage: $('stage'), score: $('score'), best: $('best'), wave: $('wave'), time: $('time'), hp: $('hp'),
    level: $('levelLabel'), xp: $('xp'),
    auto: $('autoBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
    upgrade: $('upgrade'), cards: $('cards'),
  };

  // ---------- 저장소 (사생활 보호 모드 등에서 막혀도 게임은 계속된다) ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 시 무시 */ } }
  const loadBest = () => Math.max(0, parseInt(load(BEST_KEY), 10) || 0);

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

  function tone(type, from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }
  const melody = (notes, volume, gap = 0.09) => notes.forEach((f, i) => tone('triangle', f, f, 0.16, volume, i * gap));

  const sfx = {
    fire: () => tone('triangle', 520, 210, 0.06, 0.05),
    hit: () => tone('square', 300, 200, 0.04, 0.03),
    kill: (r) => tone('sawtooth', 3600 / r, 60, 0.14, 0.07),
    token: () => tone('triangle', 760, 1140, 0.07, 0.07),
    hurt: () => { tone('sawtooth', 220, 50, 0.35, 0.16); tone('square', 120, 45, 0.3, 0.08); },
    power: () => melody([523, 659, 880], 0.1, 0.07),
    wave: () => melody([392, 523], 0.1),
    over: () => melody([392, 311, 247, 165], 0.13, 0.15),
  };

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | upgrade | paused | gameover
  let resumeMode = 'playing';
  let best = loadBest();
  let newRecord = false;
  let autoFire = true;

  let player, enemies, bullets, tokens, particles, popups;
  let levels;         // 강화 단계 { rate, speed, spread }
  let score, time, wave, queue, spawnTimer, introTimer;
  let power, xp;      // 파워 레벨과 다음 레벨까지 모은 토큰
  let flash = 0;
  let upgradeAt = 0;

  const held = new Set();
  const pointer = { x: 0, y: 0, active: false, firing: false };           // 화면 좌표
  const touch = { id: null, startX: 0, startY: 0, dx: 0, dy: 0 };         // 끌어서 이동
  const view = { x: 0, y: 0, w: 1, h: 1, scale: 1, dpr: 1 };

  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const angleDiff = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const turnToward = (from, to, max) => from + clamp(angleDiff(from, to), -max, max);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const isDown = (dir) => MOVE_KEYS[dir].some((code) => held.has(code));

  function resetGame() {
    player = { x: WORLD.w / 2, y: WORLD.h / 2, vx: 0, vy: 0, angle: -Math.PI / 2, hp: PLAYER.hp, invuln: 0, cooldown: 0 };
    enemies = [];
    bullets = [];
    tokens = [];
    particles = [];
    popups = [];
    levels = { rate: 0, speed: 0, spread: 0 };
    score = 0;
    time = 0;
    power = 1;
    xp = 0;
    flash = 0;
    newRecord = false;
    startWave(1);
    moveCamera();
  }

  // ---------- 웨이브 ----------
  function startWave(n) {
    wave = n;
    introTimer = WAVE.intro;
    spawnTimer = 0;
    const weights = Object.entries(WAVE.weights(n));
    const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
    queue = Array.from({ length: WAVE.count(n) }, () => {
      let pick = Math.random() * total;
      return weights.find(([, weight]) => (pick -= weight) < 0)[0];
    });
  }

  // 화면 바로 바깥에서 등장한다. 경기장 울타리 밖에서 넘어 들어올 수도 있다.
  function spawn(type) {
    const spec = ENEMY[type];
    const along = Math.random();
    const [x, y] = [
      [view.x + along * view.w, view.y - SPAWN_GAP],
      [view.x + along * view.w, view.y + view.h + SPAWN_GAP],
      [view.x - SPAWN_GAP, view.y + along * view.h],
      [view.x + view.w + SPAWN_GAP, view.y + along * view.h],
    ][Math.floor(Math.random() * 4)];
    enemies.push({
      type, spec, x, y, vx: 0, vy: 0, pushX: 0, pushY: 0,
      hp: spec.hp + WAVE.bonusHp(wave)[type],
      heading: Math.atan2(player.y - y, player.x - x),
      speed: spec.speed * WAVE.speed(wave) * random(0.92, 1.08),
      turn: spec.turn * WAVE.speed(wave), // 빨라져도 회전 반경은 그대로다.
      side: Math.random() < 0.5 ? -1 : 1,
      hurt: 0,
    });
  }

  function updateWave(dt) {
    if (introTimer > 0) { introTimer -= dt; return; }
    spawnTimer -= dt;
    if (queue.length && spawnTimer <= 0 && enemies.length < WAVE.maxAlive) {
      for (const type of queue.splice(-WAVE.pack(wave))) spawn(type);
      spawnTimer = WAVE.interval(wave);
    }
    if (!queue.length && !enemies.length) {
      addScore(WAVE.clearBonus * wave);
      popup(`웨이브 클리어 +${WAVE.clearBonus * wave}`, player.x, player.y - 34, COLOR.forest);
      startWave(wave + 1);
      sfx.wave();
    }
  }

  // ---------- 플레이어 ----------
  function nearestEnemy() {
    let nearest = null;
    let min = GUN.range;
    for (const e of enemies) {
      const d = distance(e, player);
      if (d < min) { min = d; nearest = e; }
    }
    return nearest;
  }

  function aimAngle(target) {
    if (pointer.active) return Math.atan2(view.y + pointer.y / view.scale - player.y, view.x + pointer.x / view.scale - player.x);
    if (target) {
      const lead = distance(target, player) / GUN.speed; // 움직이는 적의 앞을 겨눈다.
      return Math.atan2(target.y + target.vy * lead - player.y, target.x + target.vx * lead - player.x);
    }
    return Math.hypot(player.vx, player.vy) > 40 ? Math.atan2(player.vy, player.vx) : player.angle;
  }

  function updatePlayer(dt) {
    let dx = isDown('right') - isDown('left');
    let dy = isDown('down') - isDown('up');
    if (touch.id !== null) { dx = touch.dx; dy = touch.dy; }
    const length = Math.max(1, Math.hypot(dx, dy));
    const speed = PLAYER.speed * (1 + levels.speed * SPEED_FACTOR);
    const ease = 1 - Math.exp(-PLAYER.accel * dt);
    player.vx += ((dx / length) * speed - player.vx) * ease;
    player.vy += ((dy / length) * speed - player.vy) * ease;
    player.x = clamp(player.x + player.vx * dt, PLAYER.r, WORLD.w - PLAYER.r);
    player.y = clamp(player.y + player.vy * dt, PLAYER.r, WORLD.h - PLAYER.r);
    player.invuln = Math.max(0, player.invuln - dt);
    player.cooldown = Math.max(0, player.cooldown - dt);

    const target = nearestEnemy();
    const goal = aimAngle(target);
    player.angle = turnToward(player.angle, goal, PLAYER.turn * dt);
    // 자동 발사는 사거리 안에 적이 있을 때만 쏜다.
    const wantsFire = pointer.firing || held.has('Space') || (autoFire && target);
    if (wantsFire && player.cooldown <= 0 && Math.abs(angleDiff(player.angle, goal)) < 0.15) fire();
  }

  function fire() {
    player.cooldown = GUN.cooldown * RATE_FACTOR ** levels.rate;
    const shots = levels.spread ? [0, -GUN.sideAngle, GUN.sideAngle] : [0];
    for (const offset of shots) {
      const angle = player.angle + offset;
      bullets.push({
        x: player.x + Math.cos(angle) * PLAYER.muzzle,
        y: player.y + Math.sin(angle) * PLAYER.muzzle,
        angle,
        vx: Math.cos(angle) * GUN.speed,
        vy: Math.sin(angle) * GUN.speed,
        damage: offset && levels.spread < 2 ? WEAK_SIDE_DAMAGE : GUN.damage,
        pierce: levels.spread >= 3 ? 1 : 0,
        left: GUN.range,
        struck: null,
      });
    }
    sfx.fire();
  }

  function hurtPlayer() {
    player.hp--;
    player.invuln = PLAYER.invuln;
    flash = FLASH_TIME;
    burst(player.x, player.y, COLOR.ochre, 18);
    for (const e of enemies) {
      const d = distance(e, player);
      if (d > HIT_BLAST.r) continue;
      const force = HIT_BLAST.push / Math.sqrt(e.spec.mass);
      e.pushX = ((e.x - player.x) / (d || 1)) * force;
      e.pushY = ((e.y - player.y) / (d || 1)) * force;
    }
    sfx.hurt();
    if (player.hp <= 0) endGame();
  }

  // ---------- 적 ----------
  function steer(e) {
    const direct = Math.atan2(player.y - e.y, player.x - e.x);
    if (e.type !== 'flanker') return direct;
    const t = clamp((distance(e, player) - FLANK.near) / (FLANK.far - FLANK.near), 0, 1);
    return direct + e.side * FLANK.angle * t;
  }

  function updateEnemies(dt) {
    const friction = Math.exp(-5 * dt);
    for (const e of enemies) {
      e.heading = turnToward(e.heading, steer(e), e.turn * dt);
      e.vx = Math.cos(e.heading) * e.speed + e.pushX;
      e.vy = Math.sin(e.heading) * e.speed + e.pushY;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.pushX *= friction;
      e.pushY *= friction;
      e.hurt = Math.max(0, e.hurt - dt);
    }
    // 서로 겹치지 않게 밀어낸다. 무거운 도형은 덜 밀린다.
    for (let i = 0; i < enemies.length; i++) {
      for (let j = i + 1; j < enemies.length; j++) {
        const a = enemies[i];
        const b = enemies[j];
        const gap = a.spec.r + b.spec.r;
        const d = distance(a, b);
        if (d >= gap || d === 0) continue;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        const share = b.spec.mass / (a.spec.mass + b.spec.mass);
        const push = (gap - d) * 0.3;
        a.x -= nx * push * share;
        a.y -= ny * push * share;
        b.x += nx * push * (1 - share);
        b.y += ny * push * (1 - share);
      }
    }
    if (player.invuln <= 0 && enemies.some((e) => distance(e, player) < e.spec.r * 0.85 + PLAYER.hitR)) hurtPlayer();
  }

  function updateBullets(dt) {
    for (const b of bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.left -= GUN.speed * dt;
      const target = enemies.find((e) => e.hp > 0 && e !== b.struck && distance(e, b) < e.spec.r + GUN.r);
      if (!target) continue;
      b.struck = target;
      if (b.pierce-- <= 0) b.left = 0;
      target.hp -= b.damage;
      target.hurt = 0.08;
      target.pushX += (b.vx * 0.16) / target.spec.mass;
      target.pushY += (b.vy * 0.16) / target.spec.mass;
      if (target.hp <= 0) killEnemy(target);
      else sfx.hit();
    }
    bullets = bullets.filter((b) => b.left > 0);
    enemies = enemies.filter((e) => e.hp > 0);
  }

  function killEnemy(e) {
    addScore(e.spec.score);
    popup(`+${e.spec.score}`, e.x, e.y - e.spec.r, COLOR.ink);
    burst(e.x, e.y, e.spec.color, 6 + Math.round(e.spec.r / 2));
    // 울타리 밖에서 쓰러져도 토큰은 주울 수 있는 곳에 떨어진다.
    tokens.push({
      x: clamp(e.x, TOKEN.r * 2, WORLD.w - TOKEN.r * 2),
      y: clamp(e.y, TOKEN.r * 2, WORLD.h - TOKEN.r * 2),
      xp: e.spec.xp, life: TOKEN.life,
    });
    sfx.kill(e.spec.r);
  }

  // ---------- 토큰과 강화 ----------
  function updateTokens(dt) {
    for (const t of tokens) {
      t.life -= dt;
      const d = distance(t, player);
      if (d < TOKEN.magnet) {
        const pull = Math.min(d, TOKEN.pull * (1.25 - d / TOKEN.magnet) * dt);
        t.x += ((player.x - t.x) / (d || 1)) * pull;
        t.y += ((player.y - t.y) / (d || 1)) * pull;
      }
      if (d < PLAYER.r + TOKEN.r) {
        t.life = 0;
        xp += t.xp;
        addScore(TOKEN.score * t.xp);
        sfx.token();
      }
    }
    tokens = tokens.filter((t) => t.life > 0);
    if (xp >= xpNeeded(power)) {
      xp -= xpNeeded(power);
      power++;
      sfx.power();
      if (UPGRADES.some((u) => levels[u.id] < u.max)) openUpgrade();
      else {
        addScore(FULL_POWER_SCORE);
        popup(`최대 파워 +${FULL_POWER_SCORE}`, player.x, player.y - 34, COLOR.forest);
      }
    }
  }

  function openUpgrade() {
    upgradeAt = performance.now();
    UPGRADES.forEach((u, i) => {
      const { el, desc, pips } = cards[i];
      const level = levels[u.id];
      el.disabled = level >= u.max;
      desc.textContent = level >= u.max ? '최고 단계입니다.' : u.desc(level);
      pips.forEach((pip, n) => pip.classList.toggle('full', n < level));
      el.setAttribute('aria-label', `${u.name}, 현재 ${level}단계 / 최고 ${u.max}단계. ${desc.textContent}`);
    });
    setMode('upgrade');
  }

  function chooseUpgrade(index) {
    if (mode !== 'upgrade' || performance.now() - upgradeAt < UPGRADE_LOCK_MS) return;
    const upgrade = UPGRADES[index];
    if (levels[upgrade.id] >= upgrade.max) return;
    levels[upgrade.id]++;
    player.invuln = Math.max(player.invuln, UPGRADE_INVULN);
    popup(`${upgrade.name} Lv ${levels[upgrade.id]}`, player.x, player.y - 34, COLOR.cobalt);
    setMode('playing');
  }

  // ---------- 효과와 점수 ----------
  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = random(60, 260);
      const life = random(0.25, 0.55);
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: random(4, 9), life, max: life, color });
    }
  }
  function popup(text, x, y, color) { popups.push({ text, x, y, color, life: POPUP_TIME }); }

  function updateEffects(dt) {
    flash = Math.max(0, flash - dt);
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    for (const p of popups) { p.y -= 34 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    popups = popups.filter((p) => p.life > 0);
  }

  function addScore(points) {
    score += points;
    if (score > best) { best = score; newRecord = true; }
  }
  function saveBest() { if (newRecord) save(BEST_KEY, Math.max(best, loadBest())); }

  function endGame() {
    saveBest();
    sfx.over();
    const record = newRecord ? '최고 기록을 새로 썼습니다! ' : '';
    showOverlay('게임 오버', `${record}웨이브 ${wave}까지 ${formatTime(time)} 동안 버티며 ${score.toLocaleString('ko-KR')}점을 얻었습니다.`, '다시 하기', 'Enter 또는 R로 다시 시작');
    setMode('gameover');
  }

  function update(dt) {
    // 게임이 끝난 뒤에도 파편은 마저 흩어진다.
    if (mode === 'gameover') { updateEffects(dt); return; }
    if (mode !== 'playing') return;
    time += dt;
    updatePlayer(dt);
    updateWave(dt);
    updateBullets(dt);
    updateEffects(dt);
    updateEnemies(dt);
    if (mode === 'playing') updateTokens(dt);
    moveCamera();
  }

  // ---------- 화면 ----------
  function moveCamera() {
    const axis = (center, size, world) => (size >= world + VIEW_MARGIN * 2
      ? (world - size) / 2
      : clamp(center - size / 2, -VIEW_MARGIN, world + VIEW_MARGIN - size));
    view.x = axis(player.x, view.w, WORLD.w);
    view.y = axis(player.y, view.h, WORLD.h);
  }

  function drawArena() {
    ctx.fillStyle = COLOR.sand;
    ctx.fillRect(view.x, view.y, view.w, view.h);
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(7, 7, WORLD.w, WORLD.h);
    ctx.fillStyle = COLOR.card;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);

    const big = 200;
    ctx.strokeStyle = COLOR.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = big; x < WORLD.w; x += big) { ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.h); }
    for (let y = big; y < WORLD.h; y += big) { ctx.moveTo(0, y); ctx.lineTo(WORLD.w, y); }
    ctx.stroke();

    const small = 40;
    ctx.fillStyle = COLOR.dot;
    const endX = Math.min(WORLD.w - 1, view.x + view.w);
    const endY = Math.min(WORLD.h - 1, view.y + view.h);
    for (let x = Math.max(1, Math.floor(view.x / small)) * small; x <= endX; x += small) {
      for (let y = Math.max(1, Math.floor(view.y / small)) * small; y <= endY; y += small) ctx.fillRect(x - 1, y - 1, 2.5, 2.5);
    }
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, WORLD.w, WORLD.h);
  }

  function polygon(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }

  // 원점 기준 도형. 하드 오프셋 그림자를 먼저 찍고 그 위에 본체를 올린다.
  function printShape(x, y, angle, points, fill, shadow = 3) {
    for (const [offset, color] of [[shadow, COLOR.ink], [0, fill]]) {
      ctx.save();
      ctx.translate(x + offset, y + offset);
      ctx.rotate(angle);
      polygon(points);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  const SHAPE = {
    player: [[20, 0], [-12, 13], [-6, 0], [-12, -13]],
    dart: [[17, 0], [-10, 10], [-5, 0], [-10, -10]],
    block: [[18, -18], [18, 18], [-18, 18], [-18, -18]],
    flanker: [[17, 0], [0, 12], [-17, 0], [0, -12]],
    token: [[9, 0], [0, 9], [-9, 0], [0, -9]],
  };

  function drawEnemy(e) {
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2.5;
    printShape(e.x, e.y, e.heading, SHAPE[e.type], e.hurt > 0 ? COLOR.card : e.spec.color);
    if (e.type === 'dart') return;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.heading);
    ctx.fillStyle = e.hurt > 0 ? e.spec.color : COLOR.card;
    if (e.type === 'block') {
      // 남은 체력만큼 줄이 새겨져 있다.
      const bars = Math.ceil(e.hp);
      const width = 24 / (bars * 2 - 1);
      for (let i = 0; i < bars; i++) ctx.fillRect(-12 + i * width * 2, -10, width, 20);
    } else ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  function drawToken(t) {
    if (t.life < TOKEN.blink && Math.floor(t.life * 8) % 2) return;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    const scale = 0.85 + t.xp * 0.15;
    printShape(t.x, t.y, 0, SHAPE.token.map(([x, y]) => [x * scale, y * scale]), COLOR.ochre, 2);
  }

  function drawBullet(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    const weak = b.damage < GUN.damage;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(-9, weak ? -2.5 : -4, 18, weak ? 5 : 8);
    ctx.fillStyle = COLOR.ochre;
    ctx.fillRect(-6, weak ? -0.8 : -1.8, 13, weak ? 1.6 : 3.6);
    ctx.restore();
  }

  function drawPlayer() {
    if (player.invuln > 0 && Math.floor(player.invuln * 10) % 2) return;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    printShape(player.x, player.y, player.angle, SHAPE.player, COLOR.ochre, 4);
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.font = `900 17px ${SANS}`;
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
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'miter';
  }

  // 화면 밖 적이 어느 쪽에 있는지 가장자리 화살표로 알려 준다.
  function drawEdgeMarkers() {
    const inset = 14;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.5;
    for (const e of enemies) {
      const x = clamp(e.x, view.x + inset, view.x + view.w - inset);
      const y = clamp(e.y, view.y + inset, view.y + view.h - inset);
      if (Math.hypot(e.x - x, e.y - y) < inset + e.spec.r) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(e.y - y, e.x - x));
      polygon([[8, 0], [-5, 7], [-5, -7]]);
      ctx.fillStyle = e.spec.color;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBanner(text) {
    const x = view.x + view.w / 2;
    const y = view.y + view.h * 0.24;
    ctx.font = `900 30px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(text).width + 52;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(x - width / 2 + 5, y - 25, width, 60);
    ctx.fillStyle = COLOR.ochre;
    ctx.fillRect(x - width / 2, y - 30, width, 60);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - width / 2, y - 30, width, 60);
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(text, x, y + 1);
  }

  function render() {
    const scale = view.scale * view.dpr;
    ctx.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale);
    drawArena();
    tokens.forEach(drawToken);
    bullets.forEach(drawBullet);
    enemies.forEach(drawEnemy);
    if (mode !== 'gameover') drawPlayer();
    drawEffects();
    drawEdgeMarkers();
    if (flash > 0) {
      ctx.globalAlpha = (flash / FLASH_TIME) * 0.35;
      ctx.fillStyle = COLOR.vermilion;
      ctx.fillRect(view.x, view.y, view.w, view.h);
      ctx.globalAlpha = 1;
    }
    if (mode === 'playing' && introTimer > 0) drawBanner(`웨이브 ${wave}`);
  }

  const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function updateHud() {
    setText(ui.score, String(score));
    setText(ui.best, String(best));
    setText(ui.wave, String(wave));
    setText(ui.time, formatTime(time));
    setText(ui.level, `파워 Lv ${power}`);
    ui.xp.style.width = `${Math.min(100, (xp / xpNeeded(power)) * 100)}%`;
    hpPips.forEach((pip, i) => pip.classList.toggle('full', i < player.hp));
    ui.hp.setAttribute('aria-label', `체력 ${player.hp} / ${PLAYER.hp}`);
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing' || mode === 'upgrade';
    ui.upgrade.hidden = mode !== 'upgrade';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
  }

  // ---------- 조작 ----------
  function releaseInput() {
    held.clear();
    pointer.firing = false;
    touch.id = null;
    touch.dx = 0;
    touch.dy = 0;
  }

  function togglePause() {
    if (mode === 'playing' || mode === 'upgrade') {
      resumeMode = mode;
      releaseInput();
      showOverlay('일시정지', '숨을 고르고 준비되면 이어서 버티세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
      setMode('paused');
    } else if (mode === 'paused') setMode(resumeMode);
  }

  function newGame() {
    saveBest();
    releaseInput();
    resetGame();
    setMode('playing');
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

  function toggleAutoFire() {
    autoFire = !autoFire;
    ui.auto.textContent = autoFire ? '자동 발사 켬' : '자동 발사 끔';
    ui.auto.setAttribute('aria-pressed', String(autoFire));
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      if (e.pointerId !== touch.id) return;
      const dx = (e.clientX - touch.startX) / TOUCH_RADIUS;
      const dy = (e.clientY - touch.startY) / TOUCH_RADIUS;
      const length = Math.max(1, Math.hypot(dx, dy));
      touch.dx = dx / length;
      touch.dy = dy / length;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = pointer.x > -POINTER_SLACK && pointer.x < rect.width + POINTER_SLACK
      && pointer.y > -POINTER_SLACK && pointer.y < rect.height + POINTER_SLACK;
  });
  document.documentElement.addEventListener('pointerleave', () => { pointer.active = false; });

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing') return;
    unlockAudio();
    if (e.pointerType === 'touch') {
      if (touch.id !== null) return;
      Object.assign(touch, { id: e.pointerId, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0 });
      pointer.active = false;
    } else if (e.button === 0) pointer.firing = true;
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => {
      if (e.pointerType !== 'touch') pointer.firing = false;
      else if (e.pointerId === touch.id) { touch.id = null; touch.dx = 0; touch.dy = 0; }
    });
  }

  const KEY_ACTIONS = {
    KeyM: toggleMute,
    KeyP: togglePause,
    Escape: togglePause,
    KeyF: toggleAutoFire,
    KeyR: () => { if (mode !== 'start') newGame(); },
    Enter: () => { if (mode === 'paused') togglePause(); else if (mode === 'start' || mode === 'gameover') newGame(); },
    Space: () => { if (mode === 'start') newGame(); },
  };
  UPGRADES.forEach((_, i) => {
    for (const prefix of ['Digit', 'Numpad']) KEY_ACTIONS[prefix + (i + 1)] = () => chooseUpgrade(i);
  });

  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (GAME_KEYS.has(e.code)) {
      e.preventDefault();
      // 누른 채로 일시정지를 풀거나 강화를 골라도 이동이 이어지도록 반복 입력도 받는다.
      if (mode === 'playing' || mode === 'upgrade') held.add(e.code);
    }
    if (e.repeat) return;
    unlockAudio();
    if (KEY_ACTIONS[e.code]) KEY_ACTIONS[e.code]();
  });

  const autoPause = () => { if (mode === 'playing' || mode === 'upgrade') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('pagehide', saveBest);

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  bindClick(ui.auto, toggleAutoFire);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  // ---------- 화면 구성 ----------
  function span(className, text = '') {
    const el = document.createElement('span');
    el.className = className;
    el.textContent = text;
    return el;
  }

  const hpPips = Array.from({ length: PLAYER.hp }, () => span('pip'));
  ui.hp.append(...hpPips);

  const cards = UPGRADES.map((u, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'card';
    const desc = span('card-desc');
    const pips = Array.from({ length: u.max }, () => span('pip'));
    const pipRow = span('card-pips');
    pipRow.append(...pips);
    const key = document.createElement('kbd');
    key.textContent = i + 1;
    const foot = span('card-foot');
    foot.append(pipRow, key);
    el.append(span('card-name', u.name), desc, foot);
    bindClick(el, () => chooseUpgrade(i));
    ui.cards.append(el);
    return { el, desc, pips };
  });

  function resize() {
    const width = ui.stage.clientWidth || 1;
    const height = ui.stage.clientHeight || 1;
    view.dpr = Math.min(3, window.devicePixelRatio || 1);
    view.scale = Math.sqrt((width * height) / VIEW_AREA);
    view.w = width / view.scale;
    view.h = height / view.scale;
    canvas.width = Math.round(width * view.dpr);
    canvas.height = Math.round(height * view.dpr);
    moveCamera();
    render();
  }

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
  showOverlay('스웜 닷지', '사방에서 몰려오는 도형 떼를 피하며 쏘세요. 떨어진 노란 토큰을 모으면 연사·이동·확산탄 중 하나를 강화합니다.', '게임 시작', 'Space 또는 Enter로 시작');
  setMode('start');
  resize();
  new ResizeObserver(resize).observe(ui.stage);
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
