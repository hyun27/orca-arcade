/* Mini Hockey - 탁상 에어하키 1P/2P 대결. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.miniHockey.best'; // 1P 모드 누적 승리 수
  const MUTE_KEY = 'orcaArcade.muted';

  const W = 800;
  const H = 500;
  const STEP = 1 / 240; // 빠른 퍽이 벽이나 스트라이커를 뚫지 않는 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const TAU = Math.PI * 2;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#efe8d8', muted: '#52504a', dot: 'rgba(20, 20, 20, 0.14)', ghost: 'rgba(20, 20, 20, 0.09)',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const RINK = { left: 36, right: 764, top: 28, bottom: 472, corner: 78 };
  const MID = { x: W / 2, y: H / 2 };
  const GOAL = { half: 74, depth: 36 }; // 골문 절반 높이와 골대 깊이
  const WIN_GOALS = 7;

  const PUCK = { r: 15, max: 1050, drag: 0.32, wall: 0.92, hit: 0.86 };
  const STRIKER = { r: 27, pointerSpeed: 1500, keySpeed: 540, keyAccel: 4200, transfer: 720 };
  const TOUCH_LIFT = 46;      // 손가락에 스트라이커가 가리지 않도록 띄우는 거리(CSS px)
  const STALL = { speed: 26, time: 2.5, push: 130 }; // 멈춘 퍽을 가운데로 살짝 밀어 준다

  const READY_TIME = 0.9;
  const GOAL_TIME = 1.3;
  const TRAIL_LENGTH = 14;

  const AI = {
    react: 0.1,          // 퍽 위치를 다시 보는 간격
    homeX: 668,
    guardX: 690,
    cruise: 400,
    defend: 520,
    strike: 700,
    accel: 3000,
    threat: 230,         // 이보다 빨리 다가오면 수비로 전환
    controllable: 420,   // 이보다 느린 퍽은 공격한다
    error: 20,           // 수비 위치 오차
    aligned: 0.86,       // 퍽 뒤에 제대로 섰는지 판단하는 코사인 값
    giveUp: 2.2,         // 공격이 이만큼 길어지면 물러섰다가 다시 시도
    retreat: 0.6,
  };

  const PLAYERS = [
    { name: '파랑', color: COLOR.cobalt, keys: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'] } },
    { name: '빨강', color: COLOR.vermilion, keys: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'] } },
  ];

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const backCtx = backdrop.getContext('2d');
  const ui = {
    scores: [$('p1Score'), $('p2Score')], labels: [$('p1Label'), $('p2Label')], best: $('best'),
    controls: [$('controlsP1'), $('controlsP2')],
    modeBtn: $('modeBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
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
    wall: (power) => tone('triangle', 300 + power * 160, 170, 0.06, 0.03 + power * 0.07),
    hit: (power) => { tone('square', 420 + power * 260, 220, 0.07, 0.03 + power * 0.05); noise(0.05, 2400, 0.04 + power * 0.1); },
    goal: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.01, 0.2, 0.13, i * 0.09)),
    conceded: () => [330, 247].forEach((f, i) => tone('triangle', f, f * 0.97, 0.26, 0.13, i * 0.14)),
    win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f * 1.01, 0.28, 0.13, i * 0.12)),
    lose: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, i * 0.22)),
  };

  // ---------- 상태 ----------
  let mode = 'start';  // start | playing | paused | gameover
  let phase = 'ready'; // ready | play | goal
  let phaseTime = 0;
  let twoPlayer = false;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let score = [0, 0];
  let lastScorer = 0;
  let stallTime = 0;
  let puck = { x: MID.x, y: MID.y, vx: 0, vy: 0 };
  let strikers = [makeStriker(0), makeStriker(1)];
  let ai = makeAi();
  let trail = [];
  let particles = [];
  const held = new Set();

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (min, max) => min + Math.random() * (max - min);

  // target 은 포인터가 가리키는 목표 지점이며 null 이면 키보드로 움직인다.
  function makeStriker(side) {
    return { side, x: side ? RINK.right - 110 : RINK.left + 110, y: MID.y, vx: 0, vy: 0, target: null, pointerId: null };
  }

  function makeAi() {
    return { look: 0, seen: { x: MID.x, y: MID.y, vx: 0, vy: 0 }, offset: 0, attackTime: 0, retreat: 0 };
  }

  function setPhase(next) { phase = next; phaseTime = 0; }

  // server: 퍽을 받는 쪽. null 이면 중앙에서 시작한다.
  function faceOff(server) {
    const x = server === null ? MID.x : MID.x + (server ? 1 : -1) * 70;
    puck = { x, y: MID.y, vx: 0, vy: 0 };
    trail = [];
    stallTime = 0;
    ai = makeAi();
    ai.seen.x = x;
    strikers = strikers.map((s, side) => Object.assign(makeStriker(side), { target: s.target, pointerId: s.pointerId }));
    setPhase('ready');
  }

  function resetGame() {
    score = [0, 0];
    particles = [];
    faceOff(null);
  }

  function updateHud() {
    ui.scores.forEach((el, side) => setText(el, String(score[side])));
    setText(ui.best, String(best));
  }

  // ---------- 화면 모드와 공용 UI ----------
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
    if (mode === 'start') {
      showOverlay('미니 하키', twoPlayer
        ? `한 화면에서 둘이 겨룹니다. 왼쪽은 WASD, 오른쪽은 방향키. 먼저 ${WIN_GOALS}골을 넣으면 이깁니다.`
        : `스트라이커를 휘둘러 퍽을 오른쪽 골문에 넣으세요. 빠르게 칠수록 세게 날아갑니다. 먼저 ${WIN_GOALS}골을 넣으면 이깁니다.`,
      '경기 시작', 'Space 또는 Enter로 시작 · T로 1P/2P 전환');
    }
  }

  function togglePause() {
    if (mode === 'playing') { releaseInput(); setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function newGame() {
    resetGame();
    releaseInput();
    setMode('playing');
  }

  function setTwoPlayer(value) {
    twoPlayer = value;
    ui.modeBtn.textContent = twoPlayer ? '2P 대전' : '1P vs AI';
    ui.modeBtn.setAttribute('aria-pressed', String(twoPlayer));
    ui.labels[0].textContent = twoPlayer ? 'P1' : '나';
    ui.labels[1].textContent = twoPlayer ? 'P2' : 'AI';
    ui.controls[0].textContent = twoPlayer ? 'P1 (왼쪽): W A S D' : '마우스·터치 / WASD / 방향키로 이동';
    ui.controls[1].textContent = 'P2 (오른쪽): 방향키';
    ui.controls[1].hidden = !twoPlayer;
  }

  // 모드를 바꾸면 진행 중인 경기는 접고 시작 화면으로 돌아간다.
  function toggleMode() {
    setTwoPlayer(!twoPlayer);
    strikers.forEach((s) => { s.target = null; s.pointerId = null; });
    resetGame();
    releaseInput();
    setMode('start');
  }

  function finishGame(winner) {
    const result = `최종 점수 ${score[0]} : ${score[1]}.`;
    const again = 'Enter 또는 R로 다시 시작 · T로 1P/2P 전환';
    setMode('gameover');
    if (twoPlayer) {
      sfx.win();
      showOverlay(`${PLAYERS[winner].name} P${winner + 1} 승리!`, result, '다시 하기', again);
    } else if (winner === 0) {
      best += 1;
      save(BEST_KEY, best);
      sfx.win();
      showOverlay('승리!', `${result} AI를 상대로 통산 ${best}승째입니다.`, '다시 하기', again);
    } else {
      sfx.lose();
      showOverlay('패배', `${result} 골문 앞을 비우지 말고 다시 도전해 보세요.`, '다시 하기', again);
    }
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

  // ---------- 링크 형태 ----------
  // 둥근 모서리 구간이면 원의 중심을, 아니면 null 을 돌려준다.
  function cornerCenter(x, y) {
    const cx = x < RINK.left + RINK.corner ? RINK.left + RINK.corner : x > RINK.right - RINK.corner ? RINK.right - RINK.corner : null;
    const cy = y < RINK.top + RINK.corner ? RINK.top + RINK.corner : y > RINK.bottom - RINK.corner ? RINK.bottom - RINK.corner : null;
    return cx === null || cy === null ? null : { x: cx, y: cy };
  }

  // 스트라이커를 자기 진영 안에 가둔다. 골문 안으로는 들어가지 못한다.
  function confine(s) {
    // s 는 스트라이커 또는 { side, x, y } 형태의 목표 지점
    const minX = s.side ? MID.x + STRIKER.r : RINK.left + STRIKER.r;
    const maxX = s.side ? RINK.right - STRIKER.r : MID.x - STRIKER.r;
    s.x = clamp(s.x, minX, maxX);
    s.y = clamp(s.y, RINK.top + STRIKER.r, RINK.bottom - STRIKER.r);
    const c = cornerCenter(s.x, s.y);
    if (!c) return;
    const dist = Math.hypot(s.x - c.x, s.y - c.y);
    const limit = RINK.corner - STRIKER.r;
    if (dist <= limit) return;
    s.x = c.x + ((s.x - c.x) / dist) * limit;
    s.y = c.y + ((s.y - c.y) / dist) * limit;
  }

  // 안쪽을 향하는 법선(nx, ny) 기준으로 퍽을 반사한다.
  function reflect(nx, ny) {
    const into = puck.vx * nx + puck.vy * ny;
    if (into >= 0) return;
    puck.vx -= (1 + PUCK.wall) * into * nx;
    puck.vy -= (1 + PUCK.wall) * into * ny;
    if (into < -60) {
      sfx.wall(Math.min(1, -into / PUCK.max));
      burst(puck.x - nx * PUCK.r, puck.y - ny * PUCK.r, COLOR.ink, 3, 90);
    }
  }

  const inMouth = () => Math.abs(puck.y - MID.y) < GOAL.half;
  const beyondLine = () => puck.x < RINK.left || puck.x > RINK.right;

  function collideWalls() {
    // 골라인을 넘은 퍽은 골대 안에서만 움직인다.
    if (beyondLine()) {
      const limit = GOAL.half - PUCK.r;
      if (Math.abs(puck.y - MID.y) > limit) {
        const n = puck.y > MID.y ? -1 : 1;
        puck.y = MID.y - n * limit;
        reflect(0, n);
      }
      return;
    }
    if (puck.y < RINK.top + PUCK.r) { puck.y = RINK.top + PUCK.r; reflect(0, 1); }
    if (puck.y > RINK.bottom - PUCK.r) { puck.y = RINK.bottom - PUCK.r; reflect(0, -1); }

    if (inMouth()) {
      // 골문을 지날 때는 양쪽 기둥 모서리만 단단하다.
      for (const x of [RINK.left, RINK.right]) {
        for (const y of [MID.y - GOAL.half, MID.y + GOAL.half]) {
          const dx = puck.x - x;
          const dy = puck.y - y;
          const dist = Math.hypot(dx, dy);
          if (dist >= PUCK.r || dist === 0) continue;
          puck.x = x + (dx / dist) * PUCK.r;
          puck.y = y + (dy / dist) * PUCK.r;
          reflect(dx / dist, dy / dist);
        }
      }
      return;
    }
    if (puck.x < RINK.left + PUCK.r) { puck.x = RINK.left + PUCK.r; reflect(1, 0); }
    if (puck.x > RINK.right - PUCK.r) { puck.x = RINK.right - PUCK.r; reflect(-1, 0); }

    const c = cornerCenter(puck.x, puck.y);
    if (!c) return;
    const dx = puck.x - c.x;
    const dy = puck.y - c.y;
    const dist = Math.hypot(dx, dy);
    const limit = RINK.corner - PUCK.r;
    if (dist <= limit) return;
    puck.x = c.x + (dx / dist) * limit;
    puck.y = c.y + (dy / dist) * limit;
    reflect(-dx / dist, -dy / dist);
  }

  function overlapWith(s) {
    const dx = puck.x - s.x;
    const dy = puck.y - s.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    return { nx: dx / dist, ny: dy / dist, depth: STRIKER.r + PUCK.r - dist };
  }

  function collideStriker(s) {
    const { nx, ny, depth } = overlapWith(s);
    if (depth <= 0) return;
    puck.x += nx * depth;
    puck.y += ny * depth;
    // 스트라이커를 질량이 무한한 원으로 보고 상대 속도를 반사한다.
    const fast = Math.hypot(s.vx, s.vy);
    const scale = fast > STRIKER.transfer ? STRIKER.transfer / fast : 1;
    const along = (puck.vx - s.vx * scale) * nx + (puck.vy - s.vy * scale) * ny;
    if (along >= 0) return;
    puck.vx -= (1 + PUCK.hit) * along * nx;
    puck.vy -= (1 + PUCK.hit) * along * ny;
    if (along < -40) {
      const power = Math.min(1, -along / PUCK.max);
      sfx.hit(power);
      burst(puck.x - nx * PUCK.r, puck.y - ny * PUCK.r, PLAYERS[s.side].color, 3 + Math.round(power * 8), 80 + power * 220);
    }
  }

  function updatePuck(dt) {
    const keep = Math.exp(-PUCK.drag * dt);
    puck.vx *= keep;
    puck.vy *= keep;
    puck.x += puck.vx * dt;
    puck.y += puck.vy * dt;
    for (const s of strikers) collideStriker(s);
    collideWalls();
    // 벽과 스트라이커 사이에 끼면 퍽 대신 스트라이커가 밀려난다.
    for (const s of strikers) {
      const { nx, ny, depth } = overlapWith(s);
      if (depth > 0) { s.x -= nx * depth; s.y -= ny * depth; confine(s); }
    }

    const speed = Math.hypot(puck.vx, puck.vy);
    if (speed > PUCK.max) { puck.vx *= PUCK.max / speed; puck.vy *= PUCK.max / speed; }
    stallTime = speed < STALL.speed ? stallTime + dt : 0;
    if (stallTime > STALL.time) {
      const dx = MID.x - puck.x;
      const dy = MID.y - puck.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 30) { puck.vx += (dx / dist) * STALL.push; puck.vy += (dy / dist) * STALL.push; }
      stallTime = 0;
    }
  }

  // ---------- 스트라이커 조작 ----------
  const isHeld = (codes) => codes.some((code) => held.has(code));

  function keyDirection(side) {
    // 1P 모드에서는 WASD와 방향키가 모두 내 스트라이커를 움직인다.
    const sets = twoPlayer ? [PLAYERS[side].keys] : PLAYERS.map((p) => p.keys);
    const pressed = (name) => sets.some((keys) => isHeld(keys[name]));
    const dx = pressed('right') - pressed('left');
    const dy = pressed('down') - pressed('up');
    const len = Math.hypot(dx, dy) || 1;
    return { dx: dx / len, dy: dy / len, any: dx !== 0 || dy !== 0 };
  }

  function steer(s, vx, vy, accel, dt) {
    const dx = vx - s.vx;
    const dy = vy - s.vy;
    const dist = Math.hypot(dx, dy);
    const step = Math.min(1, (accel * dt) / (dist || 1));
    s.vx += dx * step;
    s.vy += dy * step;
  }

  function seek(s, x, y, maxSpeed, gain = 14) {
    const dx = x - s.x;
    const dy = y - s.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = Math.min(maxSpeed, dist * gain);
    return { vx: (dx / dist) * speed, vy: (dy / dist) * speed };
  }

  function moveStriker(s, dt) {
    const dir = keyDirection(s.side);
    if (s.side === 1 && !twoPlayer) driveAi(s, dt);
    else if (dir.any || !s.target) {
      s.target = null;
      steer(s, dir.dx * STRIKER.keySpeed, dir.dy * STRIKER.keySpeed, STRIKER.keyAccel, dt);
    } else {
      const v = seek(s, s.target.x, s.target.y, STRIKER.pointerSpeed, 26);
      steer(s, v.vx, v.vy, STRIKER.pointerSpeed * 40, dt);
    }
    const from = { x: s.x, y: s.y };
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    confine(s);
    // 벽에 막힌 방향의 속도가 퍽에 전달되지 않도록 실제 이동량으로 되돌린다.
    s.vx = (s.x - from.x) / dt;
    s.vy = (s.y - from.y) / dt;
  }

  // ---------- AI ----------
  // 위아래 벽 반사를 접어서 퍽이 x에 도달할 때의 y를 예측한다.
  function predictY(p, x) {
    if (p.vx <= 0) return p.y;
    const top = RINK.top + PUCK.r;
    const span = RINK.bottom - PUCK.r - top;
    const raw = p.y + p.vy * ((x - p.x) / p.vx) - top;
    const folded = ((raw % (span * 2)) + span * 2) % (span * 2);
    return top + (folded > span ? span * 2 - folded : folded);
  }

  function driveAi(s, dt) {
    ai.look -= dt;
    if (ai.look <= 0) {
      ai.look = AI.react;
      ai.seen = { ...puck };
      ai.offset = rand(-AI.error, AI.error);
    }
    ai.retreat = Math.max(0, ai.retreat - dt);

    const p = ai.seen;
    const speed = Math.hypot(p.vx, p.vy);
    let goal;
    if (p.vx > AI.threat && p.x < s.x) {
      // 수비: 골문 앞에서 예상 도착 지점을 막는다.
      const reach = GOAL.half + 20;
      const y = clamp(predictY(p, AI.guardX) + ai.offset, MID.y - reach, MID.y + reach);
      goal = seek(s, AI.guardX, y, AI.defend);
      ai.attackTime = 0;
    } else if (p.x > MID.x - 4 && speed < AI.controllable && ai.retreat <= 0) {
      goal = attack(s, p);
      ai.attackTime += dt;
      if (ai.attackTime > AI.giveUp) { ai.attackTime = 0; ai.retreat = AI.retreat; }
    } else {
      // 대기: 퍽을 절반쯤 따라가며 골문 앞을 지킨다.
      const y = clamp(MID.y + (p.y - MID.y) * 0.5, MID.y - GOAL.half, MID.y + GOAL.half);
      goal = seek(s, p.x > MID.x ? AI.guardX : AI.homeX, y, AI.cruise);
      ai.attackTime = 0;
    }
    steer(s, goal.vx, goal.vy, AI.accel, dt);
  }

  // 공격: 자기 골문과 퍽 사이로 돌아 들어간 뒤 퍽을 밀어 친다.
  function attack(s, p) {
    const gx = RINK.right + 20 - p.x;
    const gy = MID.y - p.y;
    const gLen = Math.hypot(gx, gy) || 1;
    const ux = gx / gLen; // 퍽에서 자기 골문을 향하는 방향
    const uy = gy / gLen;
    const dx = s.x - p.x;
    const dy = s.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const facing = (dx * ux + dy * uy) / dist;
    const gap = STRIKER.r + PUCK.r + 14;
    const behind = { side: s.side, x: p.x + ux * gap, y: p.y + uy * gap };
    confine(behind);
    // 퍽이 벽에 붙어 완전히 뒤로 돌 수 없으면, 갈 수 있는 가장 뒤쪽에서 바로 친다.
    const arrived = Math.hypot(behind.x - s.x, behind.y - s.y) < 8;
    if (facing > AI.aligned || arrived) return seek(s, p.x - (dx / dist) * 60, p.y - (dy / dist) * 60, AI.strike);

    let { x: tx, y: ty } = behind;
    if (dist < gap + 14 && facing < 0.4) {
      // 퍽을 자기 골문으로 밀지 않도록 옆으로 비켜서 돌아간다.
      const side = dx * -uy + dy * ux >= 0 ? 1 : -1;
      tx = p.x + -uy * side * (gap + 20) + ux * 20;
      ty = p.y + ux * side * (gap + 20) + uy * 20;
    }
    return seek(s, tx, ty, AI.cruise);
  }

  // ---------- 진행 ----------
  function scoreGoal(side) {
    score[side] += 1;
    lastScorer = side;
    if (side === 0 || twoPlayer) sfx.goal(); else sfx.conceded();
    burst(side ? RINK.left : RINK.right, puck.y, PLAYERS[side].color, 34, 380);
    burst(side ? RINK.left : RINK.right, puck.y, COLOR.ochre, 16, 300);
    setPhase('goal');
  }

  function update(dt) {
    if (mode !== 'playing') return;
    phaseTime += dt;
    updateEffects(dt);
    if (phase === 'ready') {
      if (phaseTime >= READY_TIME) setPhase('play');
      return;
    }
    for (const s of strikers) moveStriker(s, dt);
    if (phase === 'goal') {
      if (phaseTime < GOAL_TIME) return;
      if (score[lastScorer] >= WIN_GOALS) finishGame(lastScorer);
      else faceOff(1 - lastScorer); // 실점한 쪽이 퍽을 받는다
      return;
    }
    updatePuck(dt);
    if (puck.x < RINK.left - PUCK.r) scoreGoal(1);
    else if (puck.x > RINK.right + PUCK.r) scoreGoal(0);
  }

  // ---------- 효과 ----------
  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = power * rand(0.25, 1);
      const life = rand(0.25, 0.65);
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, max: life, size: rand(3, 7), color });
    }
  }

  function updateEffects(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
  }

  // ---------- 그리기 ----------
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }

  function rinkPath(c, offset = 0) {
    const { left, right, top, bottom, corner } = RINK;
    const o = offset;
    c.beginPath();
    c.moveTo(left + corner + o, top + o);
    c.arcTo(right + o, top + o, right + o, bottom + o, corner);
    c.arcTo(right + o, bottom + o, left + o, bottom + o, corner);
    c.arcTo(left + o, bottom + o, left + o, top + o, corner);
    c.arcTo(left + o, top + o, right + o, top + o, corner);
    c.closePath();
  }

  function drawBackdrop(c) {
    c.fillStyle = COLOR.sand;
    c.fillRect(0, 0, W, H);
    c.fillStyle = COLOR.dot;
    for (let y = 10; y < H; y += 20) for (let x = 10; x < W; x += 20) c.fillRect(x, y, 2, 2);

    // 골대: 각 진영 색으로 칠한 주머니
    PLAYERS.forEach((p, side) => {
      const x = side ? RINK.right : RINK.left - GOAL.depth + 6;
      const width = GOAL.depth - 6;
      c.fillStyle = COLOR.ink;
      c.fillRect(x + 5, MID.y - GOAL.half + 5, width, GOAL.half * 2);
      c.fillStyle = p.color;
      c.fillRect(x, MID.y - GOAL.half, width, GOAL.half * 2);
      c.strokeStyle = COLOR.ink;
      c.lineWidth = 4;
      c.strokeRect(x, MID.y - GOAL.half, width, GOAL.half * 2);
    });

    c.fillStyle = COLOR.ink;
    rinkPath(c, 6);
    c.fill();
    c.fillStyle = COLOR.card;
    rinkPath(c);
    c.fill();

    // 바닥 표시선: 중앙선, 중앙원, 골 크리스
    c.save();
    rinkPath(c);
    c.clip();
    PLAYERS.forEach((p, side) => {
      c.strokeStyle = p.color;
      c.lineWidth = 4;
      circle(c, side ? RINK.right : RINK.left, MID.y, GOAL.half + 34);
      c.stroke();
    });
    c.strokeStyle = COLOR.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(MID.x, RINK.top);
    c.lineTo(MID.x, RINK.bottom);
    c.stroke();
    circle(c, MID.x, MID.y, 62);
    c.fillStyle = COLOR.card;
    c.fill();
    c.stroke();
    circle(c, MID.x, MID.y, 7);
    c.fillStyle = COLOR.ink;
    c.fill();
    c.restore();

    c.strokeStyle = COLOR.ink;
    c.lineWidth = 5;
    rinkPath(c);
    c.stroke();
    // 골문을 열고 골라인은 가는 점선으로 표시한다.
    [RINK.left, RINK.right].forEach((x, side) => {
      c.fillStyle = COLOR.card;
      c.fillRect(x - 4, MID.y - GOAL.half + 2, 8, GOAL.half * 2 - 4);
      c.strokeStyle = PLAYERS[side].color;
      c.lineWidth = 3;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(x, MID.y - GOAL.half + 6);
      c.lineTo(x, MID.y + GOAL.half - 4);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = COLOR.ink;
      for (const y of [MID.y - GOAL.half, MID.y + GOAL.half]) { circle(c, x, y, 5); c.fill(); }
    });
  }

  function drawScore() {
    ctx.font = `900 170px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLOR.ghost;
    ctx.fillText(String(score[0]), MID.x - 160, MID.y + 10);
    ctx.fillText(String(score[1]), MID.x + 160, MID.y + 10);
  }

  function drawDisc(x, y, r, color) {
    circle(ctx, x + 4, y + 4, r);
    ctx.fillStyle = COLOR.ink;
    ctx.fill();
    circle(ctx, x, y, r - 1);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLOR.ink;
    ctx.stroke();
  }

  function drawStriker(s) {
    drawDisc(s.x, s.y, STRIKER.r, PLAYERS[s.side].color);
    circle(ctx, s.x, s.y, STRIKER.r - 8);
    ctx.strokeStyle = COLOR.card;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    circle(ctx, s.x, s.y, 10);
    ctx.fillStyle = COLOR.card;
    ctx.fill();
    ctx.strokeStyle = COLOR.ink;
    ctx.stroke();
  }

  function drawPuck() {
    ctx.fillStyle = COLOR.ochre;
    trail.forEach((t, i) => {
      ctx.globalAlpha = ((i + 1) / trail.length) * 0.45;
      circle(ctx, t.x, t.y, PUCK.r * (0.35 + 0.6 * (i / trail.length)));
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    drawDisc(puck.x, puck.y, PUCK.r, COLOR.ochre);
    circle(ctx, puck.x, puck.y, 5);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawBanner(text, color, y) {
    ctx.font = `900 30px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(text).width + 48;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(MID.x - width / 2 + 5, y - 27, width, 64);
    ctx.fillStyle = color;
    ctx.fillRect(MID.x - width / 2, y - 32, width, 64);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(MID.x - width / 2, y - 32, width, 64);
    ctx.fillStyle = color === COLOR.ochre ? COLOR.ink : COLOR.card;
    ctx.fillText(text, MID.x, y + 1);
  }

  function render() {
    if (mode === 'playing' && phase === 'play') {
      trail.push({ x: puck.x, y: puck.y });
      if (trail.length > TRAIL_LENGTH) trail.shift();
    }
    ctx.drawImage(backdrop, 0, 0, W, H);
    drawScore();
    if (phase !== 'goal') drawPuck();
    for (const s of strikers) drawStriker(s);
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    if (mode === 'start') return;
    if (phase === 'ready') drawBanner('준비', COLOR.ochre, 120);
    if (phase === 'goal') drawBanner(`${twoPlayer ? `P${lastScorer + 1}` : ['나', 'AI'][lastScorer]} 골!`, PLAYERS[lastScorer].color, 120);
  }

  // ---------- 조작 ----------
  function releaseInput() { held.clear(); }

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const lift = e.pointerType === 'touch' && !twoPlayer ? TOUCH_LIFT : 0;
    return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - lift - rect.top) / rect.height) * H };
  }

  // 2P 터치는 처음 닿은 진영의 스트라이커를 잡는다. 마우스는 1P에서만 쓴다.
  function grabbedStriker(e) {
    if (e.pointerType === 'touch') return strikers.find((s) => s.pointerId === e.pointerId);
    return twoPlayer ? undefined : strikers[0];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing') return;
    unlockAudio();
    const point = canvasPoint(e);
    if (e.pointerType === 'touch') {
      const s = strikers[twoPlayer && point.x > MID.x ? 1 : 0];
      if (s.pointerId === null) s.pointerId = e.pointerId;
    }
    const s = grabbedStriker(e);
    if (s) s.target = point;
  });
  // 링크 밖으로 나가도 조작이 끊기지 않도록 창 전체에서 받는다.
  window.addEventListener('pointermove', (e) => {
    const s = mode === 'playing' && grabbedStriker(e);
    if (s) s.target = canvasPoint(e);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => {
      for (const s of strikers) if (s.pointerId === e.pointerId) { s.pointerId = null; s.target = null; }
    });
  }
  window.addEventListener('keyup', (e) => held.delete(e.code));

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
    else if (e.code === 'KeyT') toggleMode();
    else if (mode === 'playing') held.add(e.code);
    else if (e.code === 'Enter' && mode !== 'paused') newGame();
    else if (e.code === 'Space' && mode === 'start') newGame();
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('resize', resize);

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);
  bindClick(ui.modeBtn, toggleMode);

  // 움직이지 않는 링크는 크기가 바뀔 때만 다시 그려 둔다.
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
  setTwoPlayer(false);
  setMuted(muted);
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
