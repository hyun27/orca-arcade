/* Bow Target - 거리와 바람을 읽고 열 발을 쏘는 과녁 양궁. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const KEYS = { best: 'orcaArcade.bowTarget.best', muted: 'orcaArcade.muted' };
  const SHOTS = 10;
  const DEG = Math.PI / 180;

  // 길이 단위는 m, 위쪽이 +y, 지면이 y = 0. 과녁은 보기 좋게 실제보다 크게 잡았다.
  const WORLD = {
    width: 100,              // 화면 가로에 담는 거리
    ground: 0.17,            // 화면 아래쪽에서 지면이 차지하는 비율
    groundWide: 0.2,
    archerX: 9, bowY: 9.5,
    gravity: 24,
    windForce: 1.5,          // 바람 1 m/s가 화살에 주는 가속도(m/s²)
    speedMin: 24, speedMax: 66,
    step: 1 / 240,           // 물리 계산 간격(초)
    exitX: 135, maxFlight: 8,
  };
  const RANGES = [
    { name: '가까움', distance: 40 },
    { name: '중간', distance: 59 },
    { name: '멂', distance: 78 },
  ];
  const RANGE_JITTER = 3;
  const TARGET = { radius: 6.5, heightMin: 9.5, heightMax: 16, squash: 0.42 }; // squash: 비스듬히 본 가로 비율
  // 바깥 반지름 비율이 작은 것부터. 화살 끝이 들어간 가장 안쪽 고리의 점수를 준다.
  const RINGS = [
    { points: 10, size: 0.2, color: '#f2b632' },
    { points: 8, size: 0.4, color: '#c9432a' },
    { points: 6, size: 0.6, color: '#7d98a1' },
    { points: 4, size: 0.8, color: '#3f5660' },
    { points: 2, size: 1, color: '#fffdf8' },
  ];
  const COMBO = { from: 8, maxBonus: 3 }; // 8점 이상이 이어지면 두 번째부터 +1, +2, +3
  const WIND = { base: 2, growth: 0.45, maxTilt: 40 }; // 뒤로 갈수록 세진다. tilt는 수평에서 기우는 각도
  const AIM = {
    min: -5, max: 75, start: 20,  // 도
    keySpeed: 24, keyTap: 0.5,    // 누르고 있을 때 초당 각도, 한 번 누를 때 각도
    lockPx: 12,                   // 이만큼 끌면 당기기/겨누기 중 하나로 정한다
    dragPx: 170, dragRatio: 0.42, // 힘이 100%가 되는 거리
    minPower: 0.08,               // 이보다 약하게 놓으면 취소
    tapMs: 220,                   // Space를 이보다 짧게 누르면 두 번 누르기 방식
    chargeSec: 1.25,              // 힘이 0에서 100%까지 차는 시간
    guideSec: 0.42, guideDots: 9, guidePower: 0.7,
  };
  const TIME = { landed: 1.7, missed: 1.1, zoomIn: 0.22, zoomOut: 0.35, slide: 0.3 };
  const ZOOM = 1.5; // 명중 순간 과녁으로 다가가는 추가 배율
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLOR = {
    ink: '#1d1a16', card: '#fffdf8', paper: '#f5efe2', sky: '#efe5cd', sun: '#f2b632', cloud: '#fffaf0',
    far: '#c3c9a4', near: '#9dab7c', field: '#7d8b56', furrow: '#6b7848', leaf: '#5b6838', trunk: '#6b4a32',
    wood: '#9a6a3f', red: '#c9432a', slate: '#3f5660', skin: '#e8b48c', cloth: '#b8371f',
  };

  const TEXT = {
    start: {
      title: 'Bow Target', button: '게임 시작', hint: 'Space 또는 Enter로 시작',
      text: '발마다 바뀌는 거리와 바람을 읽고 열 발을 쏘세요. 화살을 뒤로 당겼다 놓거나, 방향키로 각도를 맞추고 Space로 힘을 채워 쏩니다.',
    },
    paused: { title: '일시정지', button: '계속하기', hint: 'P 또는 Esc로 계속 · R로 다시 시작', text: '준비되면 이어서 진행하세요.' },
    over: { title: '경기 종료', button: '다시 하기', hint: 'Enter 또는 R로 다시 시작' },
    result: (total, best) => `합계 ${total}점 · 최고 ${best}점`,
    record: (total) => `합계 ${total}점 · 최고 기록 갱신!`,
    miss: '빗나감',
    shotStatus: (shot, points, total) => `${shot}번째 발 ${points}점, 합계 ${total}점`,
    windNames: { tail: '뒷바람', head: '맞바람' },
  };

  const SFX = {
    draw: [{ from: 150, to: 210, dur: 0.12, vol: 0.05 }],
    loose: [{ from: 520, to: 130, dur: 0.13, vol: 0.2 }, { from: 1400, to: 500, dur: 0.18, vol: 0.03, at: 0.03 }],
    hit: [{ from: 190, to: 58, dur: 0.16, vol: 0.32 }, { from: 90, to: 60, dur: 0.22, vol: 0.12, at: 0.05 }],
    gold: [784, 988, 1319].map((f, i) => ({ from: f, to: f * 1.01, dur: 0.22, vol: 0.11, at: 0.08 + i * 0.08 })),
    combo: [{ from: 660, to: 670, dur: 0.12, vol: 0.09, at: 0.1 }, { from: 880, to: 890, dur: 0.16, vol: 0.09, at: 0.19 }],
    miss: [{ from: 170, to: 80, dur: 0.2, vol: 0.14 }],
    over: [523, 659, 784].map((f, i) => ({ from: f, to: f * 1.01, dur: 0.24, vol: 0.12, at: i * 0.12 })),
    record: [523, 659, 784, 1047, 1319].map((f, i) => ({ from: f, to: f * 1.01, dur: 0.26, vol: 0.12, at: i * 0.1 })),
  };

  /* ===== 저장소 (차단돼도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
    loadCount(key) {
      const value = Number(Store.load(key));
      return Number.isSafeInteger(value) && value > 0 ? value : 0;
    },
  };

  /* ===== 효과음 (Web Audio 합성) ===== */
  const Sound = (() => {
    let ctx = null;
    let muted = Store.load(KEYS.muted) === '1';
    /** 브라우저가 사용자 입력 이후에만 소리를 허용하므로 입력 처리 중에 호출한다. */
    function unlock() {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (muted || !Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    function tone({ from, to, dur, vol, at = 0 }) {
      const start = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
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
      toggle() {
        muted = !muted;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (!muted) unlock();
        else if (ctx) ctx.suspend().catch(() => {});
      },
      play(name) { if (!muted && ctx) SFX[name].forEach(tone); },
    };
  })();

  /* ===== 물리와 점수 ===== */
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const between = (min, max) => min + Math.random() * (max - min);
  const windVector = (wind) => ({ x: Math.cos(wind.angle) * wind.speed, y: Math.sin(wind.angle) * wind.speed });

  /** angle은 도, power는 0~1 */
  function createArrow(angle, power) {
    const speed = WORLD.speedMin + (WORLD.speedMax - WORLD.speedMin) * power;
    return { x: WORLD.archerX, y: WORLD.bowY, vx: Math.cos(angle * DEG) * speed, vy: Math.sin(angle * DEG) * speed, time: 0 };
  }

  function stepArrow(arrow, wind, dt) {
    const push = windVector(wind);
    arrow.vx += push.x * WORLD.windForce * dt;
    arrow.vy += (push.y * WORLD.windForce - WORLD.gravity) * dt;
    arrow.x += arrow.vx * dt;
    arrow.y += arrow.vy * dt;
    arrow.time += dt;
  }

  /** 중심에서 떨어진 거리로 점수를 매긴다. 과녁 밖이면 0 */
  function pointsAt(offset) {
    const ring = RINGS.find(({ size }) => Math.abs(offset) <= size * TARGET.radius);
    return ring ? ring.points : 0;
  }

  const comboBonus = (count) => clamp(count - 1, 0, COMBO.maxBonus);

  /** 이번 발의 거리·과녁 높이·바람 */
  function createCondition(shot) {
    const range = RANGES[Math.floor(Math.random() * RANGES.length)];
    const distance = range.distance + between(-RANGE_JITTER, RANGE_JITTER);
    const heading = Math.random() < 0.5 ? 0 : Math.PI;
    return {
      name: range.name,
      distance,
      target: { x: WORLD.archerX + distance, y: between(TARGET.heightMin, TARGET.heightMax) },
      wind: {
        speed: Math.round(between(0, WIND.base + shot * WIND.growth) * 10) / 10,
        angle: heading + between(-WIND.maxTilt, WIND.maxTilt) * DEG,
      },
    };
  }

  /* ===== 상태 ===== */
  let mode = 'start';   // start | playing | paused | gameover
  let phase = 'aim';    // aim | fly | land
  let condition = createCondition(0);
  let slideFrom = condition.target;
  let shots = [];       // { points, bonus }
  let streak = 0;
  let best = Store.loadCount(KEYS.best);
  let angle = AIM.start;
  let power = 0;
  let lastPower = null; // 직전 발의 힘. 게이지에 눈금으로 남겨 조절하기 쉽게 한다
  let charge = null;    // { time, pressedAt, latched }
  let drag = null;      // { id, x, y, dx, dy, pull }
  let arrow = null;     // 날아가거나 꽂힌 화살
  let trail = [];
  let landing = null;   // { points, bonus, streak, hit }
  let phaseTime = 0;
  let clock = 0;        // 일시정지하면 멈추는 게임 시간
  let bits = [];        // 명중할 때 튀는 짚 조각
  const held = new Set();

  const total = () => shots.reduce((sum, { points, bonus }) => sum + points + bonus, 0);
  const canAim = () => mode === 'playing' && phase === 'aim';

  /* ===== 화면 요소 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    total: $('total'), streak: $('streak'), best: $('best'), range: $('range'), wind: $('wind'), windName: $('windName'), windArrow: $('windArrow'),
    angle: $('angle'), power: $('power'), stage: $('stage'), view: $('view'), card: $('card'), status: $('status'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), summary: $('summary'), art: $('overlayArt'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  const g = ui.view.getContext('2d');

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  const setText = (node, text) => { if (node.textContent !== String(text)) node.textContent = text; };

  function scoreCells(showCurrent) {
    return Array.from({ length: SHOTS }, (_, i) => {
      const shot = shots[i];
      const cell = element('li', 'shot');
      cell.classList.toggle('gold', Boolean(shot) && shot.points === RINGS[0].points);
      cell.classList.toggle('now', showCurrent && i === shots.length);
      cell.append(
        element('span', 'no', String(i + 1)),
        element('span', 'pts', shot ? String(shot.points) : ''),
        element('span', 'plus', shot && shot.bonus ? `+${shot.bonus}` : ''),
      );
      return cell;
    });
  }

  function renderAim() {
    setText(ui.angle, `${angle.toFixed(1)}°`);
    setText(ui.power, `${Math.round(power * 100)}%`);
  }

  function renderPanel() {
    setText(ui.total, total());
    setText(ui.streak, streak);
    setText(ui.best, best);
    setText(ui.range, `${condition.name} ${Math.round(condition.distance)} m`);
    setText(ui.windName, Math.cos(condition.wind.angle) > 0 ? TEXT.windNames.tail : TEXT.windNames.head);
    setText(ui.wind, `${condition.wind.speed.toFixed(1)} m/s`);
    ui.windArrow.style.transform = `rotate(${-condition.wind.angle}rad)`;
    ui.card.replaceChildren(...scoreCells(mode !== 'gameover'));
    ui.pause.disabled = mode !== 'playing' && mode !== 'paused';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
    renderAim();
  }

  function showOverlay({ title, text, button, hint }) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
    ui.summary.hidden = mode !== 'gameover';
    ui.art.toggleAttribute('hidden', mode === 'gameover');
    ui.overlay.hidden = false;
    ui.overlay.scrollTop = 0;
  }

  /* ===== 진행 ===== */
  function cancelAim() {
    drag = null;
    charge = null;
    power = 0;
    held.clear();
  }

  function nextShot() {
    slideFrom = condition.target;
    condition = createCondition(shots.length);
    phase = 'aim';
    phaseTime = 0;
    arrow = null;
    landing = null;
    trail = [];
    bits = [];
    charge = null;
    drag = null;
    power = 0;
    renderPanel();
  }

  function newGame() {
    cancelAim();
    shots = [];
    streak = 0;
    angle = AIM.start;
    lastPower = null;
    mode = 'playing';
    ui.overlay.hidden = true;
    nextShot();
  }

  function pause() {
    if (mode !== 'playing') return;
    cancelAim();
    mode = 'paused';
    renderPanel();
    showOverlay(TEXT.paused);
  }

  function resume() {
    mode = 'playing';
    ui.overlay.hidden = true;
    renderPanel();
  }
  const togglePause = () => { if (mode === 'paused') resume(); else pause(); };

  function fire() {
    const strength = power;
    drag = null;
    charge = null;
    power = 0;
    if (strength < AIM.minPower) { renderAim(); return; }
    lastPower = strength;
    arrow = createArrow(angle, strength);
    trail = [];
    phase = 'fly';
    phaseTime = 0;
    Sound.play('loose');
    renderAim();
  }

  function land(points, hit) {
    streak = points >= COMBO.from ? streak + 1 : 0;
    const bonus = comboBonus(streak);
    shots.push({ points, bonus });
    landing = { points, bonus, streak, hit };
    phase = 'land';
    phaseTime = 0;
    if (hit) burst();
    Sound.play(hit ? 'hit' : 'miss');
    if (points === RINGS[0].points) Sound.play('gold');
    else if (bonus) Sound.play('combo');
    ui.status.textContent = TEXT.shotStatus(shots.length, points + bonus, total());
    renderPanel();
  }

  function finish() {
    const result = total();
    const isRecord = result > best;
    if (isRecord) {
      best = result;
      Store.save(KEYS.best, best);
    }
    mode = 'gameover';
    const table = element('ol', 'card');
    table.append(...scoreCells(false));
    ui.summary.replaceChildren(table);
    renderPanel();
    Sound.play(isRecord ? 'record' : 'over');
    showOverlay({ ...TEXT.over, text: isRecord ? TEXT.record(result) : TEXT.result(result, best) });
  }

  function burst() {
    if (REDUCED_MOTION) return;
    bits = Array.from({ length: 14 }, () => ({
      x: arrow.x, y: arrow.y, vx: between(-16, -3), vy: between(-4, 14), spin: between(0, Math.PI), size: between(0.3, 0.8),
    }));
  }

  /** 화살을 한 간격 움직이고, 과녁 면을 지나거나 땅에 닿았는지 본다. */
  function advanceArrow() {
    const { x, y } = arrow;
    stepArrow(arrow, condition.wind, WORLD.step);
    const { target } = condition;
    if (x < target.x && arrow.x >= target.x) {
      const hitY = y + (arrow.y - y) * ((target.x - x) / (arrow.x - x));
      const points = pointsAt(hitY - target.y);
      if (points) {
        arrow.x = target.x;
        arrow.y = hitY;
        land(points, true);
        return;
      }
    }
    if (arrow.y <= 0) { arrow.y = 0; land(0, false); return; }
    if (arrow.x > WORLD.exitX || arrow.x < -WORLD.archerX || arrow.time > WORLD.maxFlight) land(0, false);
  }

  let leftover = 0;
  function update(dt) {
    clock += dt;
    phaseTime += dt;
    if (phase === 'aim') {
      const turn = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
      if (turn && !drag) angle = clamp(angle + turn * AIM.keySpeed * dt, AIM.min, AIM.max);
      if (charge) {
        charge.time += dt;
        const cycle = (charge.time / AIM.chargeSec) % 2; // 가득 차면 다시 줄어든다
        power = cycle <= 1 ? cycle : 2 - cycle;
      }
      if (turn || charge) renderAim();
    } else if (phase === 'fly') {
      leftover += dt;
      while (leftover >= WORLD.step && phase === 'fly') {
        leftover -= WORLD.step;
        advanceArrow();
      }
      trail.push([arrow.x, arrow.y]);
      if (phase !== 'fly') leftover = 0;
    } else if (phaseTime >= (landing.hit ? TIME.landed : TIME.missed)) {
      if (shots.length >= SHOTS) finish(); else nextShot();
    }
    for (const bit of bits) {
      bit.vy -= WORLD.gravity * dt;
      bit.x += bit.vx * dt;
      bit.y = Math.max(0, bit.y + bit.vy * dt);
    }
  }

  /* ===== 그리기 ===== */
  let size = { w: 0, h: 0, unit: 1, groundY: 0, ratio: 1 };

  function measure() {
    const w = ui.stage.clientWidth;
    const h = ui.stage.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    ui.view.width = Math.round(w * ratio);
    ui.view.height = Math.round(h * ratio);
    size = { w, h, ratio, unit: w / WORLD.width, groundY: h * (1 - (w > h ? WORLD.groundWide : WORLD.ground)) };
  }

  const sx = (x) => x * size.unit;
  const sy = (y) => size.groundY - y * size.unit;
  const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;

  function shape(points, fill) {
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }
  function stroke(points, color, width) {
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function disc(x, y, rx, ry, fill, line = 0) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    if (line) { g.strokeStyle = COLOR.ink; g.lineWidth = line; g.stroke(); }
  }

  /** 능선 하나. 두 물결을 겹쳐 손으로 오린 듯한 윤곽을 만든다. */
  function hills(base, height, wave, shift, fill) {
    const points = [[-size.w, size.groundY + 2]];
    for (let x = -10; x <= WORLD.width + 10; x += 2) {
      points.push([sx(x), sy(base + height * (Math.sin(x / wave + shift) * 0.6 + Math.sin(x / (wave * 0.43) + shift * 2) * 0.4))]);
    }
    points.push([size.w * 2, size.groundY + 2]);
    shape(points, fill);
  }

  function tree(x, height) {
    const u = size.unit;
    stroke([[sx(x), sy(0)], [sx(x), sy(height * 0.6)]], COLOR.trunk, u * 0.9);
    disc(sx(x), sy(height * 0.72), u * height * 0.24, u * height * 0.34, COLOR.leaf);
    disc(sx(x) + u * 0.5, sy(height * 0.72) - u * 0.4, u * height * 0.24, u * height * 0.34, 'rgba(29, 26, 22, 0.12)');
  }

  function drawScene() {
    const { w, h, unit: u, groundY } = size;
    g.fillStyle = COLOR.sky;
    g.fillRect(-w, -h, w * 3, h * 3);
    disc(w * 0.72, h * 0.2, u * 5, u * 5, COLOR.sun);
    // 구름은 바람 방향으로 흐른다
    const drift = windVector(condition.wind).x;
    cloudShift += (clock - cloudClock) * drift * 0.5;
    cloudClock = clock;
    [[14, 0.14, 1], [52, 0.24, 0.75], [88, 0.1, 0.9]].forEach(([x, y, scale]) => {
      const span = WORLD.width + 30;
      const left = sx(((((x + cloudShift) % span) + span) % span) - 15);
      const top = h * y;
      [[0, 0, 5], [4.5, -1.6, 4], [8.5, 0, 4.2]].forEach(([dx, dy, r]) => disc(left + dx * u * scale, top + dy * u * scale, r * u * scale, r * u * scale * 0.5, COLOR.cloud));
    });
    hills(11, 4, 15, 0.6, COLOR.far);
    hills(5, 3, 10, 2.1, COLOR.near);
    [[25, 11], [30, 8], [97, 12]].forEach(([x, height]) => tree(x, height));
    g.fillStyle = COLOR.field;
    g.fillRect(-w, groundY, w * 3, h * 2);
    for (let row = 0; row < 5; row += 1) {
      const y = groundY + u * (1.6 + row * row * 0.9 + row * 1.8);
      for (let x = (row % 2) * 4 - 8; x < WORLD.width + 8; x += 9) stroke([[sx(x), y], [sx(x + 3 + row), y]], COLOR.furrow, Math.max(1.5, u * 0.35));
    }
    stroke([[-w, groundY], [w * 2, groundY]], COLOR.ink, 2);
  }
  let cloudShift = 0;
  let cloudClock = 0;

  /** 바람에 날리는 잎. 많을수록, 빠를수록 센 바람이다. */
  function drawLeaves() {
    const push = windVector(condition.wind);
    const count = Math.round(condition.wind.speed * 1.6);
    const spanX = WORLD.width + 10;
    const spanY = 26;
    const wrap = (value, span) => ((value % span) + span) % span;
    for (let i = 0; i < count; i += 1) {
      const x = wrap(i * 37.7 + clock * push.x * 4, spanX) - 5;
      const y = 4 + wrap(i * 11.3 + clock * push.y * 4 + Math.sin(clock * 2 + i) * 0.8, spanY);
      g.save();
      g.translate(sx(x), sy(y));
      g.rotate(-condition.wind.angle + Math.sin(clock * 3 + i) * 0.5);
      disc(0, 0, size.unit * 0.75, size.unit * 0.3, i % 3 ? COLOR.leaf : COLOR.red);
      g.restore();
    }
  }

  function targetPosition() {
    const { target } = condition;
    if (phase !== 'aim' || REDUCED_MOTION) return target;
    const t = ease(phaseTime / TIME.slide);
    return { x: slideFrom.x + (target.x - slideFrom.x) * t, y: slideFrom.y + (target.y - slideFrom.y) * t };
  }

  function drawTarget() {
    const u = size.unit;
    const { x, y } = targetPosition();
    const r = TARGET.radius * u;
    const cx = sx(x);
    const cy = sy(y);
    disc(cx + u, sy(0) + u * 0.6, u * 5, u * 0.7, 'rgba(29, 26, 22, 0.25)');
    [[-2.4, 0], [3.6, 0], [1.4, 1]].forEach(([foot, lift]) => {
      stroke([[cx + u * 0.6, cy - r * 0.4], [cx + foot * u, sy(lift)]], COLOR.ink, u * 1.1);
      stroke([[cx + u * 0.6, cy - r * 0.4], [cx + foot * u, sy(lift)]], COLOR.wood, u * 0.6);
    });
    const line = Math.max(1, u * 0.16);
    disc(cx + u * 1.3, cy, r * TARGET.squash * 1.06, r * 1.05, COLOR.wood, line * 1.6); // 짚 받침의 두께
    [...RINGS].reverse().forEach(({ size: ratio, color }) => disc(cx, cy, r * ratio * TARGET.squash, r * ratio, color, line));
    const mark = u * 0.42;
    stroke([[cx - mark * 0.6, cy - mark], [cx + mark * 0.6, cy + mark]], COLOR.ink, line);
    stroke([[cx + mark * 0.6, cy - mark], [cx - mark * 0.6, cy + mark]], COLOR.ink, line);
  }

  /** tip이 화살촉 끝. direction은 화면 좌표의 라디안 */
  function drawArrow(tipX, tipY, direction, sunk = 0) {
    const u = size.unit;
    const length = 6.4 * u;
    g.save();
    g.translate(tipX, tipY);
    g.rotate(direction);
    stroke([[-length, 0], [sunk ? 0 : -u * 0.6, 0]], COLOR.ink, Math.max(2, u * 0.42));
    if (!sunk) shape([[0, 0], [-u * 1.3, -u * 0.55], [-u * 1.3, u * 0.55]], COLOR.ink);
    for (const side of [-1, 1]) shape([[-length + u * 1.7, 0], [-length + u * 0.8, side * u * 0.85], [-length - u * 0.5, side * u * 0.85], [-length, 0]], side < 0 ? COLOR.red : COLOR.sun);
    g.restore();
  }

  function drawArcher() {
    const u = size.unit;
    const x = sx(WORLD.archerX);
    const y = sy(WORLD.bowY);
    const pull = phase === 'aim' ? power : 0;
    const width = Math.max(1.5, u * 0.3);
    const bodyX = x - u * 3.2;
    disc(bodyX, sy(0) + u * 0.5, u * 3.4, u * 0.6, 'rgba(29, 26, 22, 0.25)');
    // 다리, 몸, 머리
    [[-1.7, 0], [1.5, 0]].forEach(([foot]) => stroke([[bodyX, sy(5)], [bodyX + foot * u, sy(0.2)]], COLOR.ink, u * 1.5));
    shape([[bodyX - u * 1.5, sy(10.6)], [bodyX + u * 1.4, sy(10.6)], [bodyX + u * 1.2, sy(4.4)], [bodyX - u * 1.4, sy(4.4)]], COLOR.cloth);
    shape([[bodyX - u * 1.45, sy(6)], [bodyX + u * 1.25, sy(6)], [bodyX + u * 1.2, sy(5.2)], [bodyX - u * 1.42, sy(5.2)]], COLOR.ink);
    disc(bodyX + u * 0.2, sy(12.4), u * 1.45, u * 1.6, COLOR.skin, width * 0.8);
    shape([[bodyX - u * 1.9, sy(12.9)], [bodyX + u * 2.6, sy(12.7)], [bodyX + u * 0.9, sy(14.6)], [bodyX - u * 1.1, sy(14.5)]], COLOR.leaf);
    stroke([[bodyX - u * 0.6, sy(14.2)], [bodyX - u * 2.4, sy(15.8)]], COLOR.red, u * 0.6);

    // 활은 화살 방향으로 돌고, 시위는 힘만큼 당겨진다
    g.save();
    g.translate(x, y);
    g.rotate(-angle * DEG);
    const nock = -u * (1 + pull * 3.6);
    const limb = u * 5.4;
    const bend = -u * (1 + pull * 1.5);
    stroke([[-u * 3, -u * 0.6], [u * 1.1, 0]], COLOR.cloth, u * 1.1); // 활을 쥔 팔
    stroke([[bend, -limb], [nock, 0], [bend, limb]], COLOR.ink, Math.max(1, u * 0.14));
    for (const [color, lineWidth] of [[COLOR.ink, u * 1.05], [COLOR.wood, u * 0.6]]) {
      g.beginPath();
      g.moveTo(bend, -limb);
      g.quadraticCurveTo(u * 2.6, -limb * 0.45, u * 1.2, 0);
      g.quadraticCurveTo(u * 2.6, limb * 0.45, bend, limb);
      g.strokeStyle = color;
      g.lineWidth = lineWidth;
      g.stroke();
    }
    if (phase === 'aim') drawArrow(nock + u * 6.4, 0, 0);
    disc(u * 1.2, 0, u * 0.6, u * 0.6, COLOR.skin, width * 0.6);
    disc(nock, 0, u * 0.6, u * 0.6, COLOR.skin, width * 0.6);
    g.restore();
  }

  /** 처음 짧은 구간의 궤적만 보여 준다. 바람은 반영하지만 어디에 맞을지는 직접 가늠해야 한다. */
  function drawGuide() {
    const ghost = createArrow(angle, power || AIM.guidePower);
    const steps = Math.round(AIM.guideSec / WORLD.step);
    const every = Math.floor(steps / AIM.guideDots);
    g.globalAlpha = power ? 1 : 0.45;
    for (let i = 1; i <= steps; i += 1) {
      stepArrow(ghost, condition.wind, WORLD.step);
      if (i % every === 0 && i > every) disc(sx(ghost.x), sy(ghost.y), Math.max(1.6, size.unit * 0.32), Math.max(1.6, size.unit * 0.32), COLOR.ink);
    }
    g.globalAlpha = 1;
  }

  function drawGauge() {
    const height = Math.max(10, size.unit * 1.8);
    const width = Math.min(size.w * 0.42, 300);
    const x = size.w * 0.03;
    const y = size.h - height - Math.max(8, size.unit * 1.6);
    g.fillStyle = COLOR.ink;
    g.fillRect(x - 2, y - 2, width + 4, height + 4);
    g.fillStyle = COLOR.card;
    g.fillRect(x, y, width, height);
    g.fillStyle = power > 0.85 ? COLOR.red : COLOR.sun;
    g.fillRect(x, y, width * power, height);
    g.fillStyle = COLOR.ink;
    for (let i = 1; i < 4; i += 1) g.fillRect(x + (width * i) / 4 - 0.5, y + height * 0.6, 1, height * 0.4);
    if (lastPower !== null) shape([[x + width * lastPower, y + 2], [x + width * lastPower - 5, y - 7], [x + width * lastPower + 5, y - 7]], COLOR.card);
  }

  function label(text, x, y, fontSize, fill) {
    g.font = `900 ${fontSize}px "Pretendard", "Malgun Gothic", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = fontSize * 0.24;
    g.strokeStyle = COLOR.ink;
    g.strokeText(text, x, y);
    g.fillStyle = fill;
    g.fillText(text, x, y);
  }

  function drawFlight() {
    const flown = trail.slice(-16);
    flown.forEach(([x, y], i) => disc(sx(x), sy(y), size.unit * 0.3 * (i / flown.length), size.unit * 0.3 * (i / flown.length), COLOR.card));
    const direction = Math.atan2(-arrow.vy, arrow.vx);
    if (phase === 'fly') { drawArrow(sx(arrow.x), sy(arrow.y), direction); return; }
    // 꽂힌 화살은 촉을 축으로 흔들리다 멈춘다
    const wobble = REDUCED_MOTION ? 0 : 0.2 * Math.exp(-4.5 * phaseTime) * Math.sin(48 * phaseTime);
    drawArrow(sx(arrow.x), sy(arrow.y), direction + wobble, 1);
    bits.forEach((bit) => {
      g.save();
      g.translate(sx(bit.x), sy(bit.y));
      g.rotate(bit.spin + bit.x);
      g.fillStyle = COLOR.sun;
      g.fillRect(-bit.size * size.unit, -size.unit * 0.12, bit.size * 2 * size.unit, size.unit * 0.24);
      g.restore();
    });
  }

  function drawPopup() {
    const rise = ease(phaseTime / 0.35);
    const fontSize = clamp(size.w * 0.055, 24, 50);
    const x = clamp(sx(landing.hit ? condition.target.x : arrow.x), size.w * 0.16, size.w * 0.8);
    const y = Math.max(fontSize * 2.3, landing.hit ? size.h * 0.32 - rise * size.h * 0.07 : sy(8) - rise * size.h * 0.05);
    g.globalAlpha = clamp(phaseTime / 0.08, 0, 1);
    if (landing.hit) label(landing.points === RINGS[0].points ? `X ${landing.points}` : String(landing.points), x, y, fontSize * 1.35, landing.points >= COMBO.from ? COLOR.sun : COLOR.card);
    else label(TEXT.miss, x, y, fontSize, COLOR.card);
    if (landing.bonus) label(`${landing.streak}콤보! +${landing.bonus}`, x, y + fontSize * 0.95, fontSize * 0.55, COLOR.card);
    g.globalAlpha = 1;
  }

  /** 명중하면 과녁 쪽으로 잠깐 다가가 어디에 꽂혔는지 크게 보여 준다. */
  function applyCamera() {
    if (phase !== 'land' || !landing.hit || REDUCED_MOTION) return;
    const amount = Math.min(ease(phaseTime / TIME.zoomIn), ease((TIME.landed - phaseTime) / TIME.zoomOut));
    const zoom = 1 + ZOOM * amount;
    const cx = sx(condition.target.x);
    const cy = sy(condition.target.y);
    // 과녁을 화면 가운데 쪽으로 옮기며 확대한다
    g.translate(cx + (size.w * 0.55 - cx) * amount, cy + (size.h * 0.62 - cy) * amount);
    g.scale(zoom, zoom);
    g.translate(-cx, -cy);
  }

  function draw() {
    g.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.save();
    applyCamera();
    drawScene();
    drawTarget();
    if (phase === 'aim') drawGuide();
    drawArcher();
    if (arrow) drawFlight();
    drawLeaves();
    g.restore();
    if (phase === 'aim') drawGauge();
    if (phase === 'land') drawPopup();
  }

  const MAX_FRAME = 0.05; // 탭이 멈췄다 돌아와도 한꺼번에 진행하지 않는다
  let previous = performance.now();
  function frame(now) {
    const dt = clamp((now - previous) / 1000, 0, MAX_FRAME);
    previous = now;
    if (mode === 'playing') update(dt);
    if (mode === 'playing') draw();
    requestAnimationFrame(frame);
  }

  /* ===== 마우스·터치 조준 ===== */
  function startDrag(event) {
    if (!canAim() || drag || event.button !== 0) return;
    charge = null;
    power = 0;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, pull: null };
    ui.view.setPointerCapture(event.pointerId);
    Sound.play('draw');
    renderAim();
  }

  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag.dx = event.clientX - drag.x;
    drag.dy = event.clientY - drag.y;
    const length = Math.hypot(drag.dx, drag.dy);
    if (drag.pull === null) {
      if (length < AIM.lockPx) return;
      drag.pull = drag.dx < 0; // 왼쪽으로 끌면 시위를 당기는 것, 오른쪽이면 겨누는 것
    }
    const sign = drag.pull ? -1 : 1;
    angle = clamp(Math.atan2(-drag.dy * sign, Math.max(1, drag.dx * sign)) / DEG, AIM.min, AIM.max);
    power = clamp(length / Math.min(AIM.dragPx, size.w * AIM.dragRatio), 0, 1);
    renderAim();
  }

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.type === 'pointerup' && canAim() && drag.pull !== null) { fire(); return; }
    drag = null;
    power = 0;
    renderAim();
  }

  /* ===== 키보드 조준 ===== */
  function pressCharge() {
    if (!canAim() || drag) return;
    if (charge) { if (charge.latched) fire(); return; }
    charge = { time: 0, pressedAt: performance.now(), latched: false };
    Sound.play('draw');
  }
  /** 길게 눌렀다 떼면 발사, 짧게 눌렀다 떼면 다음에 누를 때까지 게이지가 계속 움직인다. */
  function releaseCharge() {
    if (!charge || charge.latched) return;
    if (performance.now() - charge.pressedAt < AIM.tapMs) charge.latched = true;
    else fire();
  }

  /* ===== 입력 ===== */
  const overlayAction = () => { if (mode === 'paused') resume(); else if (mode !== 'playing') newGame(); };
  function toggleMute() { Sound.toggle(); renderPanel(); }

  // 한글 입력 상태에서도 동작하도록 key 대신 code를 쓴다.
  const TURN_KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
  const SHORTCUTS = {
    Escape: togglePause, KeyP: togglePause, KeyM: toggleMute, Enter: overlayAction,
    KeyR: () => { if (mode !== 'start') newGame(); },
    Space: () => { if (mode === 'start') newGame(); else pressCharge(); },
  };
  /** 설명 창이 열려 있는 동안 뒤의 게임이 단축키로 움직이지 않게 한다. */
  const isGuideOpen = () => document.querySelector('.orca-ig-backdrop:not([hidden])') !== null;

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isGuideOpen()) return;
    const turn = TURN_KEYS[event.code];
    if (turn && mode === 'playing') {
      event.preventDefault();
      if (!event.repeat && canAim() && !drag) {
        angle = clamp(angle + (turn === 'up' ? AIM.keyTap : -AIM.keyTap), AIM.min, AIM.max);
        renderAim();
      }
      held.add(turn);
      return;
    }
    const action = Object.hasOwn(SHORTCUTS, event.code) ? SHORTCUTS[event.code] : null;
    if (!action) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((event.code === 'Space' || event.code === 'Enter') && event.target instanceof Element && event.target.closest('button, a')) return;
    event.preventDefault();
    if (event.repeat) return;
    Sound.unlock();
    action();
  });
  window.addEventListener('keyup', (event) => {
    if (TURN_KEYS[event.code]) held.delete(TURN_KEYS[event.code]);
    if (event.code === 'Space') releaseCharge();
  });

  ui.view.addEventListener('pointerdown', (event) => { Sound.unlock(); startDrag(event); });
  ui.view.addEventListener('pointermove', moveDrag);
  ui.view.addEventListener('pointerup', endDrag);
  ui.view.addEventListener('pointercancel', endDrag);

  function bindClick(node, handler) {
    node.addEventListener('click', () => { node.blur(); Sound.unlock(); handler(); });
  }
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);
  bindClick(ui.button, overlayAction);

  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new ResizeObserver(() => { measure(); draw(); }).observe(ui.stage);

  /* ===== 시작 ===== */
  measure();
  renderPanel();
  showOverlay(TEXT.start);
  draw();
  requestAnimationFrame(frame);
})();
