/* Wave Bouncer - 바닥을 달리며 작살로 튀는 구슬을 쪼개는 슈팅. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.waveBouncer.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const TAU = Math.PI * 2;
  const STEP = 1 / 120;      // 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

  // 경기장은 화면 비율에 맞춰 모양이 바뀌되 넓이는 같게 유지한다.
  const ARENA = { area: 480000, minAspect: 0.78, maxAspect: 1.95, floor: 34, ceiling: 12 };

  const COLOR = {
    ink: '#141414', paper: '#f5f0e6', card: '#fffdf8', sand: '#efe8d8', dot: 'rgba(20, 20, 20, 0.12)',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const RUNNER = { w: 24, h: 46, speed: 300, accel: 16, lives: 3, invuln: 2.2 };
  const HARPOON = { speed: 820, max: 2, cooldown: 0.2, half: 3 };
  const GRAVITY = 620;

  // bounce: 바닥에서 튀어 오르는 높이. 크기마다 일정해서 궤적을 읽고 피할 수 있다.
  const ORB = {
    large: { r: 44, bounce: 285, vx: 92, score: 100, color: COLOR.plum, next: 'medium' },
    medium: { r: 28, bounce: 200, vx: 116, score: 150, color: COLOR.cobalt, next: 'small' },
    small: { r: 16, bounce: 125, vx: 138, score: 200, color: COLOR.vermilion, next: null },
  };
  const SPLIT_LIFT = 250;        // 쪼개진 구슬이 위로 튀는 속도
  const ORB_HIT_SLACK = 4;       // 그림보다 조금 너그러운 피격 판정

  const STAGES = [
    { orbs: ['large'], speed: 1 },
    { orbs: ['large', 'medium', 'medium'], speed: 1.04 },
    { orbs: ['large', 'large', 'small', 'small'], speed: 1.08 },
    { orbs: ['large', 'large', 'medium', 'medium', 'medium'], speed: 1.14 },
    { orbs: ['large', 'large', 'large', 'medium', 'small', 'small'], speed: 1.2 },
  ];
  const INTRO_TIME = 1.5;
  const CLEAR_TIME = 1.3;
  const SAFE_CENTER = 0.17;      // 시작할 때 가운데 주자 위(경기장 폭 비율)에는 구슬을 두지 않는다.

  const STREAK_BONUS = 20;       // 빗나가지 않고 연속 명중할 때마다 커지는 보너스
  const STREAK_MAX = 10;
  const TIME_BONUS = { start: 600, perSecond: 10 };
  const LIFE_BONUS = 1000;       // 전체 클리어 시 남은 목숨당

  const RESTART_LOCK_MS = 450;   // 연타하던 발사로 결과 창이 바로 닫히지 않게 한다.
  const POPUP_TIME = 0.8;
  const FLASH_TIME = 0.3;

  const MOVE_KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'] };
  const GAME_KEYS = new Set([...MOVE_KEYS.left, ...MOVE_KEYS.right, 'Space', 'ArrowUp', 'ArrowDown']);

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    stage: $('stage'), score: $('score'), best: $('best'), stageNo: $('stageNo'), lives: $('lives'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const random = (lo, hi) => lo + Math.random() * (hi - lo);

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
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }
  const melody = (notes, gap, duration) => notes.forEach((n, i) => tone('triangle', n, n, duration, 0.12, i * gap));

  const sfx = {
    fire: () => tone('square', 340, 880, 0.12, 0.045),
    split: (size) => {
      const f = { large: 170, medium: 260, small: 420 }[size];
      tone('triangle', f, f * 2.2, 0.13, 0.15);
      tone('square', f * 2, f, 0.07, 0.04);
    },
    hurt: () => { tone('sawtooth', 240, 50, 0.35, 0.15); tone('square', 120, 45, 0.3, 0.08); },
    clear: () => melody([523, 659, 784, 1047], 0.09, 0.14),
    win: () => melody([523, 659, 784, 659, 784, 1047], 0.12, 0.2),
    over: () => melody([392, 311, 247, 165], 0.13, 0.17),
  };

  // ---------- 상태 ----------
  let mode = 'start';  // start | playing | paused | gameover
  let phase = 'intro'; // playing 안에서의 단계: intro(구슬 정지) | action | clear
  let phaseTimer = 0;
  let best = loadBest();
  let newRecord = false;
  let runner, orbs, harpoons, particles, popups;
  let score, stage, lives, streak, stageTime, cooldown;
  let flash = 0;
  let overAt = 0;

  const held = new Set();
  const touch = { id: null, x: 0 }; // 누르고 있는 손가락의 경기장 x좌표
  // x, y: 경기장 왼쪽 위가 놓이는 화면 위치
  const view = { w: 960, h: 500, x: 0, y: 0, scale: 1, dpr: 1 };
  const floorY = () => view.h - ARENA.floor;

  function resetGame() {
    runner = { x: view.w / 2, vx: 0, facing: 1, stride: 0, invuln: 0 };
    particles = [];
    popups = [];
    score = 0;
    lives = RUNNER.lives;
    streak = 0;
    flash = 0;
    newRecord = false;
    startStage(0);
  }

  function makeOrb(size, x, y, dir, vy) {
    return { size, spec: ORB[size], x, y, dir, vy, squash: 0 };
  }

  function startStage(index) {
    stage = index;
    phase = 'intro';
    phaseTimer = INTRO_TIME;
    stageTime = 0;
    cooldown = 0;
    harpoons = [];
    const list = STAGES[index].orbs;
    // 좌우를 번갈아 가장자리부터 채워 가운데를 비워 둔다.
    const perSide = Math.ceil(list.length / 2);
    orbs = list.map((size, i) => {
      const { r, bounce } = ORB[size];
      const edge = r + 16;
      const inner = view.w * (0.5 - SAFE_CENTER) - r;
      const slot = perSide > 1 ? Math.floor(i / 2) / (perSide - 1) : 0.6;
      const offset = edge + Math.max(0, inner - edge) * slot;
      const left = i % 2 === 0;
      return makeOrb(size, left ? offset : view.w - offset, floorY() - r - bounce, left ? 1 : -1, 0);
    });
  }

  function addScore(points) {
    score += points;
    if (score > best) { best = score; newRecord = true; }
  }
  function saveBest() { if (newRecord) save(BEST_KEY, best); }

  // ---------- 진행 ----------
  function fire() {
    if (phase !== 'action' || cooldown > 0 || harpoons.length >= HARPOON.max) return;
    cooldown = HARPOON.cooldown;
    harpoons.push({ x: runner.x, tip: floorY() - RUNNER.h });
    sfx.fire();
  }

  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = power * random(0.4, 1.2);
      const life = random(0.3, 0.7);
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: random(4, 9), color, life, max: life,
      });
    }
  }

  function popup(x, y, text, color = COLOR.ink) { popups.push({ x, y, text, color, life: POPUP_TIME }); }

  function splitOrb(orb) {
    orbs.splice(orbs.indexOf(orb), 1);
    streak++;
    const points = orb.spec.score + STREAK_BONUS * Math.min(STREAK_MAX, streak - 1);
    addScore(points);
    popup(orb.x, orb.y, streak > 1 ? `+${points} 연속 ${streak}` : `+${points}`);
    burst(orb.x, orb.y, orb.spec.color, 12, orb.spec.r * 5);
    sfx.split(orb.size);
    if (!orb.spec.next) return;
    const r = ORB[orb.spec.next].r;
    for (const dir of [-1, 1]) {
      const x = clamp(orb.x + dir * r * 0.6, r, view.w - r);
      orbs.push(makeOrb(orb.spec.next, x, orb.y, dir, -SPLIT_LIFT));
    }
  }

  function updateRunner(dt) {
    const left = MOVE_KEYS.left.some((k) => held.has(k));
    const right = MOVE_KEYS.right.some((k) => held.has(k));
    let dir = Number(right) - Number(left);
    if (!dir && touch.id !== null) dir = clamp((touch.x - runner.x) / 24, -1, 1);
    runner.vx += (dir * RUNNER.speed - runner.vx) * Math.min(1, RUNNER.accel * dt);
    runner.x = clamp(runner.x + runner.vx * dt, RUNNER.w / 2 + 4, view.w - RUNNER.w / 2 - 4);
    runner.stride += Math.abs(runner.vx) * dt;
    if (dir) runner.facing = Math.sign(dir);
    runner.invuln = Math.max(0, runner.invuln - dt);
  }

  function updateOrbs(dt) {
    const speed = STAGES[stage].speed;
    const floor = floorY();
    for (const orb of orbs) {
      const { r, vx, bounce } = orb.spec;
      orb.squash = Math.max(0, orb.squash - dt * 6);
      orb.x += orb.dir * vx * speed * dt;
      if (orb.x < r) { orb.x = r; orb.dir = 1; }
      if (orb.x > view.w - r) { orb.x = view.w - r; orb.dir = -1; }
      orb.y += orb.vy * dt + 0.5 * GRAVITY * dt * dt;
      orb.vy += GRAVITY * dt;
      if (orb.y < ARENA.ceiling + r) { orb.y = ARENA.ceiling + r; orb.vy = Math.max(0, orb.vy); }
      if (orb.y > floor - r) {
        orb.y = floor - r;
        orb.vy = -Math.sqrt(2 * GRAVITY * bounce); // 매번 같은 높이로 튄다.
        orb.squash = 1;
      }
    }
  }

  // 작살은 바닥부터 끝까지 줄 전체가 판정이다. 한 발은 구슬 하나만 쪼갠다.
  function harpoonTarget(harpoon) {
    return orbs.find(({ x, y, spec }) => {
      const dx = Math.max(0, Math.abs(x - harpoon.x) - HARPOON.half);
      const dy = Math.max(0, harpoon.tip - y);
      return dx * dx + dy * dy < spec.r * spec.r;
    });
  }

  function updateHarpoons(dt) {
    cooldown = Math.max(0, cooldown - dt);
    harpoons = harpoons.filter((harpoon) => {
      harpoon.tip -= HARPOON.speed * dt;
      const orb = harpoonTarget(harpoon);
      if (orb) { splitOrb(orb); return false; }
      if (harpoon.tip > ARENA.ceiling) return true;
      streak = 0;
      burst(harpoon.x, ARENA.ceiling + 4, COLOR.ink, 4, 70);
      return false;
    });
  }

  function touchesRunner(orb) {
    const top = floorY() - RUNNER.h;
    const dx = Math.max(0, Math.abs(orb.x - runner.x) - RUNNER.w / 2);
    const dy = Math.max(0, top - orb.y);
    const reach = orb.spec.r - ORB_HIT_SLACK;
    return dx * dx + dy * dy < reach * reach;
  }

  function hurt() {
    lives--;
    streak = 0;
    flash = FLASH_TIME;
    runner.invuln = RUNNER.invuln;
    burst(runner.x, floorY() - RUNNER.h / 2, COLOR.forest, 14, 200);
    if (lives > 0) { popup(runner.x, floorY() - RUNNER.h - 24, '목숨 -1', COLOR.vermilion); sfx.hurt(); } else finish(false);
  }

  function clearStage() {
    phase = 'clear';
    phaseTimer = CLEAR_TIME;
    harpoons = [];
    const bonus = Math.max(0, TIME_BONUS.start - Math.floor(stageTime) * TIME_BONUS.perSecond);
    if (bonus) {
      addScore(bonus);
      popup(runner.x, floorY() - RUNNER.h - 24, `시간 보너스 +${bonus}`, COLOR.forest);
    }
    saveBest();
    sfx.clear();
  }

  function finish(won) {
    if (won) addScore(LIFE_BONUS * lives);
    saveBest();
    overAt = performance.now();
    releaseInput();
    const record = newRecord ? '최고 기록을 새로 썼습니다!' : `최고 점수 ${best}`;
    const summary = won
      ? `점수 ${score} · 남은 목숨 보너스 +${LIFE_BONUS * lives}`
      : `점수 ${score} · 스테이지 ${stage + 1}까지 도달`;
    showOverlay(won ? '전체 클리어!' : '게임 오버', `${summary}\n${record}`, '다시 하기', 'Space, Enter 또는 R로 다시 시작');
    mode = 'gameover';
    if (won) sfx.win(); else sfx.over();
    syncUi();
  }

  function updateEffects(dt) {
    flash = Math.max(0, flash - dt);
    for (const p of particles) {
      p.life -= dt;
      p.vy += GRAVITY * 0.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const p of popups) { p.life -= dt; p.y -= 34 * dt; }
    popups = popups.filter((p) => p.life > 0);
  }

  function update(dt) {
    if (mode === 'paused') return;
    updateEffects(dt);
    if (mode !== 'playing') return;
    updateRunner(dt);
    if (phase !== 'action') {
      phaseTimer -= dt;
      if (phaseTimer > 0) return;
      if (phase === 'intro') phase = 'action';
      else if (stage + 1 < STAGES.length) startStage(stage + 1);
      else finish(true);
      return;
    }
    stageTime += dt;
    updateOrbs(dt);
    updateHarpoons(dt);
    if (!orbs.length) clearStage();
    else if (runner.invuln <= 0 && orbs.some(touchesRunner)) hurt();
  }

  // ---------- 그리기 ----------
  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }

  function drawArena() {
    ctx.fillStyle = COLOR.card;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = COLOR.dot;
    for (let y = 30; y < view.h; y += 24) for (let x = 12; x < view.w; x += 24) ctx.fillRect(x, y, 1.5, 1.5);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLOR.sand;
    ctx.font = `900 ${Math.min(view.w, view.h) * 0.62}px ${SANS}`;
    ctx.fillText(String(stage + 1), view.w / 2, view.h * 0.42);

    // 겹친 물결 판화. 스테이지가 오를수록 파도가 높아진다.
    const floor = floorY();
    const swell = 10 + stage * 5;
    [[COLOR.sand, 92, 150], [COLOR.paper, 52, 110]].forEach(([color, height, length], layer) => {
      ctx.beginPath();
      ctx.moveTo(-5, floor);
      for (let x = -5; x <= view.w + 10; x += 10) ctx.lineTo(x, floor - height + Math.sin((x / length) * Math.PI + layer * 1.7) * swell);
      ctx.lineTo(view.w + 10, floor);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = COLOR.dot;
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(0, 0, view.w, ARENA.ceiling);
    ctx.fillStyle = COLOR.ochre;
    ctx.fillRect(0, floor, view.w, ARENA.floor);
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(0, floor, view.w, 4);
    for (let x = 14; x < view.w; x += 28) ctx.fillRect(x, floor + 16, 12, 4);
  }

  function drawHarpoon({ x, tip }) {
    const base = floorY();
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(x - 4, tip + 8, 8, base - tip - 8);
    ctx.fillStyle = COLOR.ochre;
    ctx.fillRect(x - 1.5, tip + 8, 3, base - tip - 8);
    ctx.beginPath();
    ctx.moveTo(x, tip - 4);
    ctx.lineTo(x + 10, tip + 15);
    ctx.lineTo(x, tip + 10);
    ctx.lineTo(x - 10, tip + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  function drawShadow(orb) {
    const height = floorY() - orb.y;
    ctx.fillStyle = COLOR.ink;
    const w = orb.spec.r * clamp(1.1 - height / 700, 0.4, 1);
    ctx.fillRect(orb.x - w, floorY() + 7, w * 2, 4);
  }

  function drawOrb(orb) {
    const { r, color } = orb.spec;
    ctx.save();
    ctx.translate(orb.x, orb.y + r);
    ctx.scale(1 + orb.squash * 0.1, 1 - orb.squash * 0.12);
    ctx.translate(0, -r);
    circle(0, 0, r - 1.5);
    ctx.fillStyle = color;
    ctx.fill();
    // 단색 면 분할: 아래쪽 초승달과 하이라이트
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.rect(-r, -r, r * 2, r * 2);
    ctx.arc(-r * 0.25, -r * 0.25, r * 1.02, 0, TAU, true);
    ctx.fillStyle = 'rgba(20, 20, 20, 0.35)';
    ctx.fill();
    ctx.restore();
    circle(-r * 0.36, -r * 0.38, r * 0.2);
    ctx.fillStyle = COLOR.card;
    ctx.fill();
    circle(0, 0, r - 1.5);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawRunner() {
    if (runner.invuln > 0 && mode === 'playing' && Math.floor(runner.invuln * 10) % 2) return;
    ctx.save();
    ctx.translate(runner.x, floorY());
    if (mode === 'gameover' && lives === 0) { ctx.translate(-20, -9); ctx.rotate(Math.PI / 2 * runner.facing); ctx.translate(0, 9); }
    ctx.scale(runner.facing, 1);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const moving = Math.abs(runner.vx) > 20;
    const swing = moving ? Math.sin(runner.stride * 0.07) * 9 : 5;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-3, -14); ctx.lineTo(-swing, -3);
    ctx.moveTo(3, -14); ctx.lineTo(swing, -3);
    ctx.stroke();
    ctx.lineWidth = 3;
    // 등에 멘 작살 발사관
    ctx.fillStyle = COLOR.ochre;
    ctx.beginPath();
    ctx.rect(-14, -44, 8, 30);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLOR.forest;
    ctx.beginPath();
    ctx.rect(-9, -31, 19, 19);
    ctx.fill();
    ctx.stroke();
    circle(2, -36, 10);
    ctx.fillStyle = COLOR.forest;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLOR.card;
    ctx.beginPath();
    ctx.rect(2, -40, 10, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.font = `900 18px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of popups) {
      const half = ctx.measureText(p.text).width / 2 + 6;
      const x = clamp(p.x, half, view.w - half);
      ctx.globalAlpha = Math.min(1, (p.life / POPUP_TIME) * 2);
      ctx.strokeStyle = COLOR.card;
      ctx.lineWidth = 5;
      ctx.strokeText(p.text, x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'miter';
  }

  function drawBanner(text, color, textColor) {
    const x = view.w / 2;
    const y = view.h * 0.42;
    ctx.font = `900 32px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(text).width + 56;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(x - width / 2 + 5, y - 27, width, 64);
    ctx.fillStyle = color;
    ctx.fillRect(x - width / 2, y - 32, width, 64);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - width / 2, y - 32, width, 64);
    ctx.fillStyle = textColor;
    ctx.fillText(text, x, y + 1);
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLOR.sand;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const scale = view.scale * view.dpr;
    ctx.setTransform(scale, 0, 0, scale, view.x * view.dpr, view.y * view.dpr);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, view.w, view.h);
    ctx.clip();
    drawArena();
    harpoons.forEach(drawHarpoon);
    orbs.forEach(drawShadow);
    drawRunner();
    orbs.forEach(drawOrb);
    drawEffects();
    if (flash > 0) {
      ctx.globalAlpha = (flash / FLASH_TIME) * 0.35;
      ctx.fillStyle = COLOR.vermilion;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalAlpha = 1;
    }
    if (mode === 'playing' && phase === 'intro') drawBanner(`스테이지 ${stage + 1}`, COLOR.ochre, COLOR.ink);
    if (mode === 'playing' && phase === 'clear') drawBanner('스테이지 클리어!', COLOR.forest, COLOR.card);
    ctx.restore();
    if (view.x > 1 || view.y > 1) { // 여백이 생기면 경기장 테두리를 그린다.
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, view.w, view.h);
    }
  }

  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function updateHud() {
    setText(ui.score, String(score));
    setText(ui.best, String(best));
    setText(ui.stageNo, `${stage + 1}/${STAGES.length}`);
    lifePips.forEach((pip, i) => pip.classList.toggle('full', i < lives));
    ui.lives.setAttribute('aria-label', `목숨 ${lives} / ${RUNNER.lives}`);
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function syncUi() {
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode !== 'playing' && mode !== 'paused';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
  }

  // ---------- 조작 ----------
  function releaseInput() {
    held.clear();
    touch.id = null;
  }

  function togglePause() {
    if (mode === 'playing') {
      releaseInput();
      showOverlay('일시정지', '구슬의 위치를 살펴보고 준비되면 이어서 하세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
      mode = 'paused';
    } else if (mode === 'paused') mode = 'playing';
    syncUi();
  }

  function newGame() {
    saveBest();
    releaseInput();
    resetGame();
    mode = 'playing';
    syncUi();
  }

  // 시작·계속·재시작을 겸하는 버튼 동작
  function overlayAction() {
    if (mode === 'paused') togglePause();
    else if (mode === 'start') newGame();
    else if (mode === 'gameover' && performance.now() - overAt > RESTART_LOCK_MS) newGame();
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

  const KEY_ACTIONS = {
    Space: () => { if (mode === 'playing') fire(); else overlayAction(); },
    Enter: overlayAction,
    KeyM: toggleMute,
    KeyP: togglePause,
    Escape: togglePause,
    KeyR: () => { if (mode !== 'start') newGame(); },
  };

  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (GAME_KEYS.has(e.code)) {
      e.preventDefault();
      // 누른 채로 일시정지를 풀어도 이동이 이어지도록 반복 입력도 받는다.
      if (mode === 'playing') held.add(e.code);
    }
    if (e.repeat) return;
    unlockAudio();
    if (KEY_ACTIONS[e.code]) KEY_ACTIONS[e.code]();
  });

  const arenaX = (e) => (e.clientX - canvas.getBoundingClientRect().left - view.x) / view.scale;
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing' || e.button !== 0) return;
    unlockAudio();
    if (e.pointerType === 'touch' && touch.id === null) { touch.id = e.pointerId; touch.x = arenaX(e); }
    fire();
  });
  window.addEventListener('pointermove', (e) => { if (e.pointerId === touch.id) touch.x = arenaX(e); });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => { if (e.pointerId === touch.id) touch.id = null; });
  }

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('pagehide', saveBest);

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, overlayAction);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  // ---------- 화면 구성 ----------
  const lifePips = Array.from({ length: RUNNER.lives }, () => {
    const pip = document.createElement('span');
    pip.className = 'pip';
    return pip;
  });
  ui.lives.append(...lifePips);

  // 진행 중에 창 크기가 바뀌면 물체를 새 경기장 비율에 맞춰 옮긴다.
  function rescaleWorld(oldW, oldH) {
    const kx = view.w / oldW;
    const oldSpan = oldH - ARENA.floor;
    const ky = floorY() / oldSpan;
    runner.x *= kx;
    for (const orb of orbs) {
      orb.x = clamp(orb.x * kx, orb.spec.r, view.w - orb.spec.r);
      orb.y = Math.min(orb.y * ky, floorY() - orb.spec.r);
    }
    for (const harpoon of harpoons) { harpoon.x *= kx; harpoon.tip *= ky; }
  }

  function resize() {
    const width = ui.stage.clientWidth || 1;
    const height = ui.stage.clientHeight || 1;
    const { w: oldW, h: oldH } = view;
    const aspect = clamp(width / height, ARENA.minAspect, ARENA.maxAspect);
    view.w = Math.sqrt(ARENA.area * aspect);
    view.h = ARENA.area / view.w;
    view.scale = Math.min(width / view.w, height / view.h);
    view.x = (width - view.w * view.scale) / 2;
    view.y = (height - view.h * view.scale) / 2;
    view.dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * view.dpr);
    canvas.height = Math.round(height * view.dpr);
    rescaleWorld(oldW, oldH);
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
  showOverlay('웨이브 바운서', '바닥을 달리며 작살을 쏘아 튀는 구슬을 쪼개세요. 큰 구슬은 중간, 중간은 작은 구슬 두 개로 갈라집니다. 모두 터뜨리면 다음 스테이지로 갑니다.', '게임 시작', 'Space 또는 Enter로 시작');
  syncUi();
  resize();
  new ResizeObserver(resize).observe(ui.stage);
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
