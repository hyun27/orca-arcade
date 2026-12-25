/* Ring Jump - 원형 트랙을 달리며 가시를 뛰어넘는 원버튼 액션. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.ringJump.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const STEP = 1 / 120;      // 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const VIEW_HALF = 392;     // 화면 중심에서 짧은 변 끝까지의 논리 거리
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const MONO = 'ui-monospace, Consolas, Menlo, monospace';

  const COLOR = {
    ink: '#141414', paper: '#f5f0e6', card: '#fffdf8', sand: '#efe8d8', muted: '#52504a',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e',
  };

  const RING = { r: 225, width: 14 };
  const RUNNER = { r: 15, hitR: 10, jump: 540, airJump: 485, gravity: 1900, maxJumps: 2, buffer: 0.1 };
  // 트랙 위 이동 속도(px/s). 한 바퀴를 돌 때마다 목표 속도가 오르고, 실제 속도는 부드럽게 따라간다.
  const SPEED = { base: 225, perLap: 15, max: 430, accel: 26 };
  const speedForLap = (lap) => Math.min(SPEED.max, SPEED.base + lap * SPEED.perLap);

  const SPIKE = { low: { base: 30, h: 34 }, tall: { base: 36, h: 90 } };
  // 가시 묶음. minLap부터 등장하고 weight 비율로 뽑힌다. 높은 가시는 2단 점프가 필요하다.
  const PATTERNS = [
    { kind: 'low', count: 1, minLap: 0, weight: 5 },
    { kind: 'low', count: 2, minLap: 1, weight: 4 },
    { kind: 'tall', count: 1, minLap: 2, weight: 3 },
    { kind: 'low', count: 3, minLap: 4, weight: 3 },
  ];
  // 가시 묶음 사이 간격(초). 바퀴가 쌓일수록 좁아지되 착지하고 반응할 시간은 남긴다.
  const GAP = { min: 1.0, max: 1.75, shrink: 0.03, floorMin: 0.8, floorMax: 1.2, afterTall: 0.25 };

  // 앞쪽 생성 범위 + 뒤쪽 제거 범위 + 묶음 폭이 한 바퀴를 넘지 않아야 서로 겹치지 않는다.
  const AHEAD = 280 * DEG;
  const BEHIND = 40 * DEG;
  const FIRST_SPIKE = 130 * DEG;
  const GROW_TIME = 0.3;

  const TOKEN = {
    dot: { r: 9, score: 20 }, star: { r: 13, score: 50 },
    reach: 5, groundAlt: 17, highAlt: 100, overSpike: 44, spacing: 30,
    overChance: 0.4, gapChance: 0.75, highChance: 0.35,
  };
  const COMBO = { step: 4, max: 5 }; // 토큰을 놓치지 않고 4개 모을 때마다 배율 +1
  const comboMultiplier = (combo) => Math.min(COMBO.max, 1 + Math.floor(combo / COMBO.step));
  const VAULT_SCORE = 10;
  const LAP_SCORE = 100;

  const CRASH_TIME = 0.6;        // 충돌 장면을 보여 준 뒤 결과 창을 연다.
  const RESTART_LOCK_MS = 350;   // 연타하던 점프로 결과 창이 바로 닫히지 않게 한다.
  const POPUP_TIME = 0.8;
  const LAP_FLASH_TIME = 1.1;
  const RAYS = 32;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    stage: $('stage'), score: $('score'), best: $('best'), laps: $('laps'), tokens: $('tokens'),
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
    jump: () => tone('square', 260, 520, 0.11, 0.05),
    airJump: () => tone('square', 390, 780, 0.12, 0.05),
    land: () => tone('sine', 130, 80, 0.06, 0.1),
    token: (combo) => { const f = 620 * 2 ** (Math.min(combo, 16) / 12); tone('triangle', f, f * 1.5, 0.1, 0.11); },
    lap: () => melody([523, 659, 784], 0.08, 0.14),
    crash: () => { tone('sawtooth', 260, 45, 0.4, 0.15); tone('square', 110, 40, 0.3, 0.08); },
    over: () => melody([392, 311, 247], 0.12, 0.16),
  };

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | crash | gameover
  let best = loadBest();
  let newRecord = false;
  let runner;         // pos: 출발점부터 누적한 각도(rad), alt: 트랙 표면에서 발까지의 높이
  let spikes, tokens, particles, popups;
  let nextPos;        // 다음 가시 묶음이 놓일 누적 각도
  let score, laps, tokenCount, combo;
  let lapFlash = 0;
  let crashTimer = 0;
  let overAt = 0;
  const view = { w: 1, h: 1, scale: 1, dpr: 1 };

  function resetGame() {
    runner = { pos: 0, alt: 0, vy: 0, jumps: 0, speed: SPEED.base, buffer: 0, flip: 0, stride: 0 };
    spikes = [];
    tokens = [];
    particles = [];
    popups = [];
    nextPos = FIRST_SPIKE;
    score = 0;
    laps = 0;
    tokenCount = 0;
    combo = 0;
    lapFlash = 0;
    newRecord = false;
    generate();
  }

  function addScore(points) {
    score += points;
    if (score > best) { best = score; newRecord = true; }
  }
  function saveBest() { if (newRecord) save(BEST_KEY, best); }

  // ---------- 트랙 생성 ----------
  function pickPattern(lap) {
    const pool = PATTERNS.filter((p) => lap >= p.minLap);
    let roll = Math.random() * pool.reduce((sum, p) => sum + p.weight, 0);
    return pool.find((p) => (roll -= p.weight) < 0) || pool[0];
  }

  function addToken(kind, pos, alt) {
    tokens.push({ kind, pos, alt, age: 0, phase: Math.random() * TAU });
  }

  function generate() {
    while (nextPos < runner.pos + AHEAD) {
      const lap = Math.floor(nextPos / TAU);
      const speed = speedForLap(lap);
      const pattern = pickPattern(lap);
      const spec = SPIKE[pattern.kind];
      const width = spec.base * pattern.count;
      for (let i = 0; i < pattern.count; i++) {
        spikes.push({ spec, pos: nextPos + ((i + 0.5) * spec.base) / RING.r, age: 0, passed: false });
      }
      if (Math.random() < TOKEN.overChance) addToken('star', nextPos + width / 2 / RING.r, spec.h + TOKEN.overSpike);

      const lo = Math.max(GAP.floorMin, GAP.min - lap * GAP.shrink);
      const hi = Math.max(GAP.floorMax, GAP.max - lap * GAP.shrink);
      const seconds = random(lo, hi) + (pattern.kind === 'tall' ? GAP.afterTall : 0);
      const gapPx = seconds * speed;
      if (Math.random() < TOKEN.gapChance) {
        const middle = nextPos + (width + gapPx / 2) / RING.r;
        if (Math.random() < TOKEN.highChance) addToken('star', middle, TOKEN.highAlt);
        else {
          const count = 1 + Math.floor(Math.random() * 3);
          for (let i = 0; i < count; i++) {
            addToken('dot', middle + ((i - (count - 1) / 2) * TOKEN.spacing) / RING.r, TOKEN.groundAlt);
          }
        }
      }
      nextPos += (width + gapPx) / RING.r;
    }
  }

  // ---------- 진행 ----------
  function jump() {
    if (runner.jumps >= RUNNER.maxJumps) { runner.buffer = RUNNER.buffer; return; }
    const inAir = runner.jumps > 0;
    runner.vy = inAir ? RUNNER.airJump : RUNNER.jump;
    runner.jumps++;
    runner.buffer = 0;
    if (inAir) { runner.flip = 1; sfx.airJump(); } else sfx.jump();
    burst(runner.pos, runner.alt, inAir ? COLOR.ochre : COLOR.ink, inAir ? 8 : 5, 90);
  }

  function burst(pos, alt, color, count, power) {
    const r = RING.r + alt;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = power * random(0.4, 1.2);
      const life = random(0.3, 0.65);
      particles.push({
        x: Math.sin(pos) * r, y: -Math.cos(pos) * r,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: random(4, 8), color, life, max: life,
      });
    }
  }

  function popup(pos, alt, text, color) {
    const r = RING.r + alt + 26;
    popups.push({ x: Math.sin(pos) * r, y: -Math.cos(pos) * r, text, color, life: POPUP_TIME });
  }

  const segmentDistance = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  };

  // 가시 기준 좌표계(x: 진행 방향, y: 바깥 방향)에서 원과 삼각형의 겹침을 본다. 그림과 판정이 일치한다.
  function hitsSpike(spike) {
    const delta = runner.pos - spike.pos;
    if (Math.abs(delta) > 0.5) return false;
    const r = RING.r + runner.alt + RUNNER.r;
    const x = Math.abs(r * Math.sin(delta));
    const y = r * Math.cos(delta) - RING.r;
    const half = spike.spec.base / 2;
    const inside = y >= 0 && x < half * (1 - y / spike.spec.h);
    return inside || segmentDistance(x, y, half, 0, 0, spike.spec.h) < RUNNER.hitR;
  }

  function touchesToken(token) {
    const delta = runner.pos - token.pos;
    if (Math.abs(delta) > 0.5) return false;
    const a = RING.r + runner.alt + RUNNER.r;
    const b = RING.r + token.alt;
    const distance = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(delta));
    return distance < RUNNER.r + TOKEN[token.kind].r + TOKEN.reach;
  }

  function crash() {
    mode = 'crash';
    crashTimer = CRASH_TIME;
    runner.vy = RUNNER.jump * 0.8;
    burst(runner.pos, runner.alt + RUNNER.r, COLOR.vermilion, 16, 230);
    burst(runner.pos, runner.alt + RUNNER.r, COLOR.cobalt, 8, 180);
    saveBest();
    sfx.crash();
    syncUi();
  }

  function finish() {
    overAt = performance.now();
    showOverlay('게임 오버',
      `점수 ${score} · ${laps}바퀴 · 토큰 ${tokenCount}개\n${newRecord ? '최고 기록을 새로 썼습니다!' : `최고 점수 ${best}`}`,
      '다시 하기', 'Space, Enter 또는 R로 다시 시작');
    mode = 'gameover';
    sfx.over();
    syncUi();
  }

  function updateRunner(dt) {
    const target = speedForLap(laps);
    runner.speed += clamp(target - runner.speed, 0, SPEED.accel * dt);
    runner.pos += (runner.speed / RING.r) * dt;
    runner.stride += runner.speed * dt;
    runner.flip = Math.max(0, runner.flip - dt * 2.6);
    runner.buffer = Math.max(0, runner.buffer - dt);
    if (runner.jumps > 0) {
      runner.vy -= RUNNER.gravity * dt;
      runner.alt += runner.vy * dt;
      if (runner.alt <= 0) {
        runner.alt = 0;
        runner.vy = 0;
        runner.jumps = 0;
        runner.flip = 0;
        sfx.land();
        if (runner.buffer > 0) jump(); // 착지 직전에 누른 점프를 살려 준다.
      }
    }
  }

  function updateLap() {
    const done = Math.floor(runner.pos / TAU);
    if (done <= laps) return;
    laps = done;
    lapFlash = LAP_FLASH_TIME;
    addScore(LAP_SCORE * laps);
    popup(runner.pos, runner.alt + 20, `+${LAP_SCORE * laps}`, COLOR.forest);
    sfx.lap();
  }

  function updateTokens(dt) {
    tokens = tokens.filter((token) => {
      token.age += dt;
      if (touchesToken(token)) {
        combo++;
        tokenCount++;
        const points = TOKEN[token.kind].score * comboMultiplier(combo);
        addScore(points);
        popup(token.pos, token.alt, `+${points}`, COLOR.ink);
        burst(token.pos, token.alt, COLOR.ochre, 7, 120);
        sfx.token(combo);
        return false;
      }
      if (!token.missed && runner.pos - token.pos > 0.2) {
        token.missed = true;
        combo = 0;
      }
      return runner.pos - token.pos < BEHIND;
    });
  }

  function updateSpikes(dt) {
    for (const spike of spikes) {
      spike.age += dt;
      if (hitsSpike(spike)) { crash(); return; }
      if (!spike.passed && runner.pos - spike.pos > 0.12) {
        spike.passed = true;
        addScore(VAULT_SCORE);
      }
    }
    spikes = spikes.filter((s) => runner.pos - s.pos < BEHIND);
  }

  function updateEffects(dt) {
    lapFlash = Math.max(0, lapFlash - dt);
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.5 * dt;
      p.vy *= 1 - 2.5 * dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const p of popups) p.life -= dt;
    popups = popups.filter((p) => p.life > 0);
  }

  function update(dt) {
    if (mode === 'paused') return;
    if (mode === 'playing') {
      updateRunner(dt);
      updateLap();
      updateTokens(dt);
      generate();
      updateSpikes(dt);
    } else if (mode === 'crash' || mode === 'gameover') { // 결과 창이 열린 뒤에도 트랙까지 떨어진다.
      runner.vy -= RUNNER.gravity * 0.6 * dt;
      runner.alt = Math.max(0, runner.alt + runner.vy * dt);
      crashTimer -= dt;
      if (mode === 'crash' && crashTimer <= 0) finish();
    } else if (mode === 'start') runner.stride += SPEED.base * dt;
    updateEffects(dt);
  }

  // ---------- 그리기 ----------
  // 트랙 위의 한 점으로 원점을 옮긴다. 이후 위쪽(-y)이 트랙 바깥 방향이 된다.
  function atTrack(pos, alt, draw) {
    ctx.save();
    ctx.rotate(pos);
    ctx.translate(0, -(RING.r + alt));
    draw();
    ctx.restore();
  }

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }

  function starPath(r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 ? r * 0.5 : r;
      const angle = (i * Math.PI) / 5;
      ctx.lineTo(Math.sin(angle) * radius, -Math.cos(angle) * radius);
    }
    ctx.closePath();
  }

  function drawBackdrop() {
    ctx.fillStyle = COLOR.sand;
    ctx.fillRect(-view.w / 2, -view.h / 2, view.w, view.h);
    const reach = Math.hypot(view.w, view.h);
    ctx.fillStyle = COLOR.paper;
    ctx.beginPath();
    for (let i = 0; i < RAYS; i += 2) {
      const a = ((i - 0.5) * TAU) / RAYS;
      const b = ((i + 0.5) * TAU) / RAYS;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(a) * reach, -Math.cos(a) * reach);
      ctx.lineTo(Math.sin(b) * reach, -Math.cos(b) * reach);
      ctx.closePath();
    }
    ctx.fill();
  }

  function drawRing() {
    circle(0, 0, RING.r - RING.width / 2);
    ctx.fillStyle = COLOR.card;
    ctx.fill();
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = RING.width;
    ctx.stroke();

    const gaugeR = RING.r - 34;
    ctx.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      ctx.save();
      ctx.rotate((i * TAU) / 60);
      ctx.beginPath();
      ctx.moveTo(0, -(RING.r - RING.width - 5));
      ctx.lineTo(0, -(RING.r - RING.width - (major ? 13 : 9)));
      ctx.stroke();
      ctx.restore();
    }
    // 이번 바퀴의 진행률
    const progress = (runner.pos % TAU) - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(0, 0, gaugeR, 0, TAU);
    ctx.strokeStyle = COLOR.sand;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, gaugeR, -Math.PI / 2, progress);
    ctx.strokeStyle = COLOR.ochre;
    ctx.stroke();

    // 출발선: 트랙 띠 위의 체크무늬
    ctx.fillStyle = COLOR.card;
    const cell = 5;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        if ((row + col) % 2 === 0) ctx.fillRect((col - 2) * cell, -(RING.r - 2) + row * cell, cell, cell);
      }
    }
  }

  function drawDial() {
    const flash = lapFlash > 0;
    if (flash) {
      circle(0, 0, 118);
      ctx.fillStyle = COLOR.ochre;
      ctx.fill();
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = flash ? COLOR.ink : COLOR.muted;
    ctx.font = `800 19px ${SANS}`;
    ctx.fillText(flash ? '바퀴 완주!' : '완주한 바퀴', 0, -66);
    ctx.fillStyle = COLOR.ink;
    ctx.font = `900 104px ${SANS}`;
    ctx.fillText(String(laps), 0, 4);
    ctx.font = `700 17px ${MONO}`;
    ctx.fillText(`속도 ×${(runner.speed / SPEED.base).toFixed(2)}`, 0, 70);
    if (combo > 1) {
      const text = `콤보 ${combo} · 토큰 ×${comboMultiplier(combo)}`;
      ctx.font = `900 16px ${SANS}`;
      const width = ctx.measureText(text).width + 22;
      ctx.fillStyle = COLOR.ink;
      ctx.fillRect(-width / 2, 92, width, 28);
      ctx.fillStyle = COLOR.ochre;
      ctx.fillText(text, 0, 107);
    }
  }

  function drawSpike(spike) {
    atTrack(spike.pos, 0, () => {
      const grow = Math.min(1, spike.age / GROW_TIME);
      const half = spike.spec.base / 2;
      const height = spike.spec.h * grow;
      ctx.beginPath();
      ctx.moveTo(-half, 2);
      ctx.lineTo(0, -height);
      ctx.lineTo(half, 2);
      ctx.closePath();
      ctx.fillStyle = COLOR.vermilion;
      ctx.fill();
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 3;
      ctx.stroke();
      if (spike.spec === SPIKE.tall && grow === 1) { // 2단 점프가 필요한 높은 가시는 줄무늬로 구분한다.
        ctx.beginPath();
        for (const t of [0.32, 0.55]) {
          const w = half * (1 - t);
          ctx.moveTo(-w, -height * t);
          ctx.lineTo(w, -height * t);
        }
        ctx.stroke();
      }
    });
  }

  function drawToken(token) {
    const bob = Math.sin(token.age * 4 + token.phase) * 2;
    atTrack(token.pos, token.alt + bob, () => {
      const scale = Math.min(1, token.age / GROW_TIME);
      ctx.scale(scale, scale);
      if (token.kind === 'star') starPath(TOKEN.star.r + 2);
      else circle(0, 0, TOKEN.dot.r);
      ctx.globalAlpha = token.missed ? 0.35 : 1;
      ctx.fillStyle = COLOR.ochre;
      ctx.fill();
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }

  function drawRunner() {
    const crashed = mode === 'crash' || mode === 'gameover';
    const airborne = runner.alt > 0;
    // 트랙 위 그림자로 착지 지점을 알려 준다.
    if (airborne) {
      atTrack(runner.pos, 0, () => {
        const w = Math.max(5, 14 - runner.alt * 0.06);
        ctx.fillStyle = COLOR.ochre;
        ctx.fillRect(-w, 2, w * 2, 5);
      });
    }
    atTrack(runner.pos, runner.alt + RUNNER.r, () => {
      const swing = airborne ? 0.9 : Math.sin(runner.stride * 0.085);
      if (crashed) ctx.rotate(-1.9);
      else if (runner.flip > 0) ctx.rotate((1 - runner.flip) * TAU);
      else if (airborne) ctx.rotate(-0.18);
      ctx.strokeStyle = COLOR.ink;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (const side of [1, -1]) {
        ctx.moveTo(side * 3, 7);
        ctx.lineTo(side * swing * 9, RUNNER.r - (airborne ? 1 : Math.max(0, side * Math.cos(runner.stride * 0.085)) * 5) - 2);
      }
      ctx.stroke();
      // 뒤로 날리는 머리띠
      const wave = Math.sin(runner.stride * 0.06) * 3;
      ctx.beginPath();
      ctx.moveTo(-9, -9);
      ctx.lineTo(-25, -13 + wave);
      ctx.lineTo(-22, -5 + wave);
      ctx.closePath();
      ctx.fillStyle = COLOR.ochre;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.stroke();
      circle(0, -4, 13);
      ctx.fillStyle = COLOR.cobalt;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = COLOR.ochre;
      ctx.fillRect(-10.5, -12, 21, 4);
      if (crashed) {
        ctx.strokeStyle = COLOR.card;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(2, -6); ctx.lineTo(8, 0);
        ctx.moveTo(8, -6); ctx.lineTo(2, 0);
        ctx.stroke();
      } else {
        circle(5.5, -3, 4);
        ctx.fillStyle = COLOR.card;
        ctx.fill();
        circle(7, -3, 1.9);
        ctx.fillStyle = COLOR.ink;
        ctx.fill();
      }
    });
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.font = `900 19px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of popups) {
      const y = p.y - (1 - p.life / POPUP_TIME) * 22;
      ctx.globalAlpha = Math.min(1, (p.life / POPUP_TIME) * 2);
      ctx.strokeStyle = COLOR.card;
      ctx.lineWidth = 5;
      ctx.strokeText(p.text, p.x, y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, y);
    }
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'miter';
  }

  function render() {
    const scale = view.scale * view.dpr;
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    drawBackdrop();
    ctx.lineJoin = 'round';
    spikes.forEach(drawSpike);
    drawRing();
    drawDial();
    tokens.forEach(drawToken);
    drawRunner();
    drawEffects();
  }

  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function updateHud() {
    setText(ui.score, String(score));
    setText(ui.best, String(best));
    setText(ui.laps, String(laps));
    setText(ui.tokens, String(tokenCount));
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function syncUi() {
    ui.overlay.hidden = mode === 'playing' || mode === 'crash';
    ui.pause.disabled = mode !== 'playing' && mode !== 'paused';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
  }

  // ---------- 조작 ----------
  function togglePause() {
    if (mode === 'playing') {
      showOverlay('일시정지', '숨을 고르고 준비되면 이어서 달리세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
      mode = 'paused';
    } else if (mode === 'paused') mode = 'playing';
    syncUi();
  }

  function newGame() {
    saveBest();
    resetGame();
    mode = 'playing';
    syncUi();
  }

  // 원버튼 게임이므로 점프 키가 시작·계속·재시작도 겸한다.
  function primaryAction() {
    if (mode === 'playing') jump();
    else if (mode === 'paused') togglePause();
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
    Space: primaryAction,
    ArrowUp: primaryAction,
    Enter: () => { if (mode !== 'playing') primaryAction(); },
    KeyM: toggleMute,
    KeyP: togglePause,
    Escape: togglePause,
    KeyR: () => { if (mode !== 'start') newGame(); },
  };
  const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown']);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();
    if (KEY_ACTIONS[e.code]) KEY_ACTIONS[e.code]();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing' || e.button !== 0) return;
    unlockAudio();
    jump();
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('pagehide', saveBest);

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, primaryAction);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  // ---------- 화면 구성 ----------
  function resize() {
    const width = ui.stage.clientWidth || 1;
    const height = ui.stage.clientHeight || 1;
    view.dpr = Math.min(3, window.devicePixelRatio || 1);
    view.scale = Math.min(width, height) / (VIEW_HALF * 2);
    view.w = width / view.scale;
    view.h = height / view.scale;
    canvas.width = Math.round(width * view.dpr);
    canvas.height = Math.round(height * view.dpr);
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
  showOverlay('링 점프', '둥근 트랙을 달리며 빨간 가시를 뛰어넘으세요. 줄무늬가 있는 높은 가시는 2단 점프로 넘습니다. 토큰을 놓치지 않고 모으면 콤보 배율이 오릅니다.', '게임 시작', 'Space 또는 Enter로 시작');
  syncUi();
  resize();
  new ResizeObserver(resize).observe(ui.stage);
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
