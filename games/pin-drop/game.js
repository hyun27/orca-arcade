/* Pin Drop - 핀 8줄 사이로 공을 떨어뜨리는 비밀 라운지 게임. 무료 연습 칩 전용, 외부 의존성 없음. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const KEYS = {
    chips: 'orcaArcade.pinDrop.chips',
    best: 'orcaArcade.pinDrop.best',
    muted: 'orcaArcade.muted',
    lang: 'orcaArcade.lang',
  };
  const CONFIG = {
    startChips: 500,
    refillChips: 500,    // 파산했을 때 받는 무료 칩 (최고 칩 기록에는 넣지 않는다)
    minBaseBet: 10,      // ×1 배수의 가장 작은 칩 (index.html의 첫 칩과 같다)
    defaultBet: 25,
    historyMax: 10,
    stepSec: 1 / 480,    // 물리 계산 간격
    maxFrameSec: 0.05,   // 화면이 끊겨도 한 번에 이보다 많이 진행하지 않는다
  };
  // 배율은 부동소수 오차가 없도록 10배 정수로 둔다. 돌려받는 총액 = 건 칩 × 배율 (소수점 버림)
  const SLOTS = [80, 30, 15, 10, 5, 10, 15, 30, 80];
  /* 판의 길이 단위는 핀 사이 간격 = 슬롯 너비 = 1. 원점은 첫 줄 가운데 핀이고 y는 아래로 커진다.
   * 줄마다 양 끝 핀은 비스듬한 벽에 박혀 있다. */
  const BOARD = {
    rows: 8, topPins: 3, rowGap: 0.84, pin: 0.115, ball: 0.28,
    top: 1.05, side: 0.3, floor: 0.95, // 첫 줄 위, 좌우, 마지막 줄 아래의 여백
  };
  /* 슬롯별 확률은 정해 두지 않는다. 이 값들로 시뮬레이션했을 때 어느 투하 위치에서도
   * 평균 환급률이 100%를 조금 밑돌도록 공 크기·마찰·공기저항만 맞췄다. */
  const PHYSICS = {
    gravity: 69, drag: 10,
    bounce: 0.35, wallBounce: 0.45, floorBounce: 0.25,
    friction: 0.4,       // 핀에 부딪힐 때 접선 속도가 줄어드는 비율
    scatter: 2.5,        // 핀에 부딪힐 때 접선 방향으로 흔들리는 최대 속도
    release: 0.03,       // 놓는 순간의 손떨림
    restSpeed: 1.2,      // 바닥에서 이보다 느리면 멈춘 것으로 본다
    hitSpeed: 1.75,      // 이보다 약하면 충돌이 아니라 구르는 것으로 본다
  };
  const AIMS = [
    { x: -0.5, ko: '좌2', en: 'L2' }, { x: -0.25, ko: '좌1', en: 'L1' }, { x: 0, ko: '중앙', en: 'MID' },
    { x: 0.25, ko: '우1', en: 'R1' }, { x: 0.5, ko: '우2', en: 'R2' },
  ];
  const GLOW_SEC = 0.35;
  const TRAIL_MAX = 14;
  const COLOR = { felt: '#17130f', wood: '#33271a', brass: '#d4a644', gold: '#f6d57a', pin: '#cdbd9d', glow: '#fff4cf', ball: '#e2553f', ballEdge: '#7d1f12', line: '#5c4b2d' };
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===== 2. 저장소 · 언어 (localStorage가 막혀도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
    /** 0 이상의 안전한 정수만 인정하고, 없거나 손상된 값은 fallback */
    loadCount(key, fallback) {
      const raw = Store.load(key);
      return raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : fallback;
    },
  };
  const isEn = Store.load(KEYS.lang) === 'en';
  document.documentElement.lang = isEn ? 'en' : 'ko';
  const t = (ko, en) => (isEn ? en : ko);
  const fmt = (n) => n.toLocaleString('en-US');
  const timesText = (tenths) => `${tenths / 10}×`;
  const aimName = (index) => t(AIMS[index].ko, AIMS[index].en);

  /* ===== 3. 효과음 (Web Audio 합성) ===== */
  const chime = (notes, gap) => notes.map((freq, i) => ({ type: 'triangle', from: freq, to: freq, dur: 0.18, vol: 0.11, at: i * gap }));
  const SFX = {
    chip: [{ type: 'triangle', from: 880, to: 1250, dur: 0.05, vol: 0.09 }],
    win: chime([392, 523, 659], 0.09),
    jackpot: chime([392, 523, 659, 784, 1047, 1319], 0.08),
    even: chime([440, 440], 0.1),
    lose: [{ type: 'triangle', from: 262, to: 131, dur: 0.32, vol: 0.11 }],
  };
  const Sound = (() => {
    let ctx = null;
    let muted = Store.load(KEYS.muted) === '1';
    function unlock() {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (muted || !Ctor) return;
      try {
        ctx = ctx || new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    function tone({ type, from, to, dur, vol, at = 0 }) {
      const start = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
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
        if (muted && ctx) ctx.suspend().catch(() => {}); else unlock();
      },
      play(name) {
        if (muted || !ctx) return;
        try { SFX[name].forEach(tone); } catch { /* 소리 실패는 게임에 영향 없음 */ }
      },
      /** 핀 타격음: 아래 줄로 갈수록 높아지고 세게 부딪힐수록 크다 */
      pin(row, speed) {
        if (muted || !ctx) return;
        const freq = 620 + row * 70;
        try { tone({ type: 'triangle', from: freq, to: freq * 0.8, dur: 0.05, vol: Math.min(0.14, 0.03 + speed * 0.02) }); } catch { /* 위와 같음 */ }
      },
    };
  })();

  /* ===== 4. 물리 (결과를 미리 정하지 않고, 공이 실제로 도착한 슬롯으로 정산한다) ===== */
  const LAST_ROW_Y = (BOARD.rows - 1) * BOARD.rowGap;
  const FLOOR_Y = LAST_ROW_Y + BOARD.floor;
  const HALF_WIDTH = SLOTS.length / 2;
  const pinCount = (row) => BOARD.topPins + row;
  const pinX = (row, index) => index - (pinCount(row) - 1) / 2;
  const slotAt = (x) => Math.min(SLOTS.length - 1, Math.max(0, Math.floor(x + HALF_WIDTH)));
  const LOW_SLOT = SLOTS.indexOf(Math.min(...SLOTS));
  const HIGH_SLOT = SLOTS.indexOf(Math.max(...SLOTS));
  const tierOf = (tenths) => (tenths > 10 ? (tenths >= 30 ? 'high' : 'up') : tenths === 10 ? 'even' : 'low');
  const payoutOf = (stake, slot) => Math.floor((stake * SLOTS[slot]) / 10);
  /** 벽은 줄마다 양 끝 핀을 잇는 직선. 안쪽을 향한 법선은 미리 구해 둔다. */
  const WALL = (() => {
    const slope = 0.5 / BOARD.rowGap;
    const length = Math.hypot(1, slope);
    return { slope, nx: 1 / length, ny: -slope / length, base: (BOARD.topPins - 1) / 2 };
  })();

  const newBall = (aim) => ({
    x: AIMS[aim].x + (Math.random() * 2 - 1) * PHYSICS.release,
    y: -BOARD.top + BOARD.ball + 0.1, vx: 0, vy: 0, slot: -1, done: false,
  });

  /** 법선 방향 속도를 되튕긴다. 부딪힌 속도를 돌려준다(멀어지는 중이면 0). */
  function reflect(ball, nx, ny, bounce) {
    const into = -(ball.vx * nx + ball.vy * ny);
    if (into <= 0) return 0;
    ball.vx += nx * into * (1 + bounce);
    ball.vy += ny * into * (1 + bounce);
    return into;
  }

  function hitPins(ball, onHit) {
    const row = Math.min(BOARD.rows - 1, Math.max(0, Math.round(ball.y / BOARD.rowGap)));
    const index = Math.min(pinCount(row) - 1, Math.max(0, Math.round(ball.x - pinX(row, 0))));
    const dx = ball.x - pinX(row, index);
    const dy = ball.y - row * BOARD.rowGap;
    const reach = BOARD.pin + BOARD.ball;
    const distance = Math.hypot(dx, dy);
    if (distance >= reach || distance === 0) return;
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x += nx * (reach - distance);
    ball.y += ny * (reach - distance);
    const speed = reflect(ball, nx, ny, PHYSICS.bounce);
    if (speed < PHYSICS.hitSpeed) return; // 핀 위를 구르는 중
    // 접선 속도는 마찰로 줄고, 핀의 미세한 떨림만큼 좌우 똑같은 확률로 흔들린다
    const along = -ball.vx * ny + ball.vy * nx;
    const change = (Math.random() * 2 - 1) * PHYSICS.scatter - along * PHYSICS.friction;
    ball.vx -= ny * change;
    ball.vy += nx * change;
    onHit(row, index, speed);
  }

  function hitWalls(ball) {
    if (ball.y >= LAST_ROW_Y) return;
    for (const side of [-1, 1]) {
      // 벽까지의 수직 거리. 첫 줄 위에서는 벽이 똑바로 서 있다.
      const above = ball.y < 0;
      const nx = above ? 1 : WALL.nx;
      const ny = above ? 0 : WALL.ny;
      const gap = (WALL.base + (above ? 0 : ball.y * WALL.slope) - side * ball.x) * nx;
      if (gap >= BOARD.ball) continue;
      ball.x -= side * nx * (BOARD.ball - gap);
      ball.y += ny * (BOARD.ball - gap);
      reflect(ball, -side * nx, ny, PHYSICS.wallBounce);
    }
  }

  /** 마지막 줄을 지나면 칸막이 사이에 갇힌다 */
  function settleInSlot(ball) {
    if (ball.slot < 0) ball.slot = slotAt(ball.x);
    const left = ball.slot - HALF_WIDTH + BOARD.ball;
    const right = left + 1 - BOARD.ball * 2;
    if (ball.x < left) { ball.x = left; reflect(ball, 1, 0, PHYSICS.wallBounce); }
    if (ball.x > right) { ball.x = right; reflect(ball, -1, 0, PHYSICS.wallBounce); }
    const rest = FLOOR_Y - BOARD.ball;
    if (ball.y < rest) return;
    ball.y = rest;
    reflect(ball, 0, -1, PHYSICS.floorBounce);
    if (Math.abs(ball.vy) < PHYSICS.restSpeed) ball.done = true;
  }

  function stepBall(ball, dt, onHit) {
    const drag = 1 - PHYSICS.drag * dt;
    ball.vx *= drag;
    ball.vy = ball.vy * drag + PHYSICS.gravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.slot < 0) { hitPins(ball, onHit); hitWalls(ball); }
    if (ball.slot >= 0 || ball.y > LAST_ROW_Y + BOARD.pin) settleInSlot(ball);
  }

  /* ===== 5. 상태 ===== */
  const state = {
    phase: 'ready',        // ready | falling | result
    paused: false,
    pausedByGuide: false,  // 설명 창 때문에 멈췄으면 창을 닫을 때 이어서 진행한다
    chips: Store.loadCount(KEYS.chips, CONFIG.startChips),
    best: 0,
    aim: Math.floor(AIMS.length / 2),
    bet: CONFIG.defaultBet,
    round: null,           // { stake, aim } 떨어뜨리는 순간 고정한 값
    ball: null,
    trail: [],
    glows: new Map(),      // '줄-번호' → 남은 빛 시간(초)
    landed: -1,            // 마지막으로 공이 들어간 슬롯
    message: null,         // { title, detail, tone }
    history: [],
  };
  state.best = Math.max(state.chips, CONFIG.startChips, Store.loadCount(KEYS.best, 0));

  /* ===== 6. 화면 요소 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), best: $('best'),
    reset: $('resetBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    stage: $('stage'), board: $('board'), view: $('view'), slots: $('slots'), popup: $('popup'), message: $('message'), history: $('history'),
    overlay: $('overlay'), resume: $('resumeBtn'),
    betDesk: $('betDesk'), aimRow: $('aimRow'), betChips: $('betChips'), betStatus: $('betStatus'), drop: $('dropBtn'),
    refillDesk: $('refillDesk'), refillTitle: $('refillTitle'), refill: $('refillBtn'),
  };
  const g = ui.view.getContext('2d');
  const chipButtons = [...ui.betChips.querySelectorAll('.chip-btn')];

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }

  const slotNodes = SLOTS.map((tenths) => {
    const node = element('span', `slot ${tierOf(tenths)}`, timesText(tenths));
    node.setAttribute('role', 'listitem');
    ui.slots.append(node);
    return node;
  });
  const aimButtons = AIMS.map((_, i) => {
    const button = element('button', 'aim-btn', aimName(i));
    button.type = 'button';
    ui.aimRow.append(button);
    return button;
  });

  /* ===== 7. 그리기 ===== */
  const isGuideOpen = () => document.querySelector('.orca-ig-backdrop:not([hidden])') !== null;
  /** 떨어지는 중에는 아직 정산 전이므로 파산으로 보지 않는다 */
  const isBroke = () => state.phase !== 'falling' && state.chips < CONFIG.minBaseBet;
  const can = {
    select: () => !state.paused && state.phase !== 'falling' && !isBroke(),
    drop: () => can.select() && state.chips >= state.bet,
    refill: () => !state.paused && isBroke(),
    reset: () => !state.paused && !isBroke() && state.phase !== 'ready',
    pause: () => !isBroke(),
  };

  /** 베팅액을 지금 화면에 있는 칩 금액이면서 보유 칩으로 걸 수 있는 값으로 맞춘다 */
  function fitBet() {
    const values = chipButtons.map((button) => Number(button.dataset.bet));
    if (values.includes(state.bet) && state.bet <= state.chips) return;
    const affordable = values.filter((value) => value <= state.chips);
    state.bet = affordable.length ? Math.max(...affordable) : Math.min(...values);
  }

  /* 캔버스: 핀과 공만 그리고, 읽어야 하는 배율은 바로 아래 HTML 슬롯에 둔다 */
  const VIEW = { width: SLOTS.length + BOARD.side * 2, height: BOARD.top + FLOOR_Y };
  let scale = 1;
  function measure() {
    const width = ui.view.clientWidth;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    ui.view.width = Math.round(width * ratio);
    ui.view.height = Math.round((width * ratio * VIEW.height) / VIEW.width);
    scale = (width * ratio) / VIEW.width;
  }
  function disc(x, y, r, fill) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  }
  function line(points, color, width) {
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }

  function drawBoard() {
    const { base } = WALL;
    const outline = [[-base, -BOARD.top], [-base, 0], [-HALF_WIDTH, LAST_ROW_Y], [-HALF_WIDTH, FLOOR_Y], [HALF_WIDTH, FLOOR_Y], [HALF_WIDTH, LAST_ROW_Y], [base, 0], [base, -BOARD.top]];
    g.beginPath();
    outline.forEach(([x, y]) => g.lineTo(x, y));
    g.fillStyle = COLOR.felt;
    g.fill();
    line(outline, COLOR.brass, 0.07);
    for (let i = 1; i < SLOTS.length; i += 1) line([[i - HALF_WIDTH, LAST_ROW_Y], [i - HALF_WIDTH, FLOOR_Y]], COLOR.line, 0.06);
    for (let row = 0; row < BOARD.rows; row += 1) {
      for (let i = 0; i < pinCount(row); i += 1) {
        const glow = (state.glows.get(`${row}-${i}`) || 0) / GLOW_SEC;
        const y = row * BOARD.rowGap;
        if (glow > 0) {
          g.globalAlpha = glow * 0.45;
          disc(pinX(row, i), y, BOARD.pin * 2.6, COLOR.gold);
          g.globalAlpha = 1;
        }
        disc(pinX(row, i), y, BOARD.pin, glow > 0 ? COLOR.glow : COLOR.pin);
      }
    }
  }

  function drawBall({ x, y }) {
    state.trail.forEach((dot, i) => {
      g.globalAlpha = (i / state.trail.length) * 0.35;
      disc(dot.x, dot.y, BOARD.ball * (i / state.trail.length), COLOR.ball);
    });
    g.globalAlpha = 1;
    disc(x, y, BOARD.ball, COLOR.ballEdge);
    disc(x, y, BOARD.ball * 0.86, COLOR.ball);
    disc(x - BOARD.ball * 0.3, y - BOARD.ball * 0.32, BOARD.ball * 0.24, '#ffd9cf');
  }

  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = COLOR.wood;
    g.fillRect(0, 0, ui.view.width, ui.view.height);
    g.setTransform(scale, 0, 0, scale, (HALF_WIDTH + BOARD.side) * scale, BOARD.top * scale);
    drawBoard();
    if (state.phase !== 'falling') {
      // 다음 공이 떨어질 자리와 고를 수 있는 다섯 자리
      const y = -BOARD.top + BOARD.ball + 0.1;
      AIMS.forEach((aim) => disc(aim.x, y + 0.36, 0.045, COLOR.brass));
      drawBall({ x: AIMS[state.aim].x, y });
    }
    if (state.ball) drawBall(state.ball);
  }

  function renderMessage() {
    const { title, detail, tone } = state.message || {
      title: isBroke() ? t('보유 칩이 부족해요', 'Not enough chips') : t('공을 떨어뜨려 보세요', 'Drop the ball'),
      detail: isBroke() ? t('칩을 채우면 이어서 할 수 있어요.', 'Top up your chips to keep playing.') : t('도착한 슬롯의 배율만큼 받습니다.', 'You get your bet times the slot it lands in.'),
      tone: '',
    };
    const key = `${title}|${detail}`;
    ui.message.className = `message ${tone}`;
    if (ui.message.dataset.shown === key) return; // 같은 문구를 다시 낭독하지 않게 한다
    ui.message.dataset.shown = key;
    ui.message.replaceChildren(element('strong', '', title), element('span', '', detail));
  }

  function renderHistory() {
    if (!state.history.length) {
      ui.history.replaceChildren(element('span', 'history-empty', t('아직 기록이 없어요', 'No drops yet')));
      return;
    }
    ui.history.replaceChildren(...state.history.map(({ slot, stake, payout }) => {
      const pill = element('span', `hist-pill ${tierOf(SLOTS[slot])}`, timesText(SLOTS[slot]));
      const text = t(`${timesText(SLOTS[slot])} · ${fmt(stake)}칩 걸고 ${fmt(payout)}칩 받음`, `${timesText(SLOTS[slot])} · bet ${fmt(stake)}, got ${fmt(payout)}`);
      pill.setAttribute('role', 'listitem');
      pill.setAttribute('aria-label', text);
      pill.title = text;
      return pill;
    }));
  }

  function renderDesk() {
    const broke = isBroke();
    const falling = state.phase === 'falling';
    // 떨어지는 동안에는 고정한 값만 보여 준다
    const { stake, aim } = falling ? state.round : { stake: state.bet, aim: state.aim };
    aimButtons.forEach((button, i) => {
      button.disabled = !can.select();
      button.setAttribute('aria-pressed', String(i === aim));
    });
    // shared/bet-multiplier.js는 칩 버튼이 모두 disabled이면 배수 버튼도 잠근다
    chipButtons.forEach((button) => {
      const active = Number(button.dataset.bet) === stake;
      button.disabled = !can.select();
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const short = !falling && state.chips < stake;
    ui.betStatus.classList.toggle('short', short);
    ui.betStatus.textContent = short
      ? t(`${fmt(stake)}칩 · 보유 칩 부족`, `${fmt(stake)} chips · not enough`)
      : t(`${fmt(stake)}칩 → ${fmt(payoutOf(stake, LOW_SLOT))}~${fmt(payoutOf(stake, HIGH_SLOT))}칩`, `${fmt(stake)} chips → pays ${fmt(payoutOf(stake, LOW_SLOT))}–${fmt(payoutOf(stake, HIGH_SLOT))}`);
    ui.drop.disabled = !can.drop();
    ui.betDesk.hidden = broke;
    ui.refillDesk.hidden = !broke;
    ui.refillTitle.textContent = t(`보유 칩 ${fmt(state.chips)}칩`, `You have ${fmt(state.chips)} chips`);
    ui.refill.textContent = t(`무료 칩 받기 (+${fmt(CONFIG.refillChips)})`, `Free chips (+${fmt(CONFIG.refillChips)})`);
    ui.refill.disabled = !can.refill();
  }

  function render() {
    if (state.phase !== 'falling') fitBet();
    ui.chips.textContent = fmt(state.chips);
    ui.best.textContent = fmt(state.best);
    ui.reset.disabled = !can.reset();
    ui.reset.textContent = state.phase === 'falling' ? t('라운드 포기', 'Fold Round') : t('라운드 초기화', 'Reset Round');
    ui.pause.disabled = !can.pause();
    ui.pause.textContent = state.paused ? t('계속하기', 'Resume') : t('일시정지', 'Pause');
    ui.mute.textContent = Sound.isMuted() ? t('소리 끔', 'Sound Off') : t('소리 켬', 'Sound On');
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
    ui.stage.classList.toggle('covered', state.paused);
    ui.overlay.hidden = !state.paused;
    slotNodes.forEach((node, i) => node.classList.toggle('hit', i === state.landed));
    draw();
    renderMessage();
    renderHistory();
    renderDesk();
  }

  /* ===== 8. 칩과 선택 ===== */
  /** 다른 탭의 일감 게임에서 번 칩을 덮어쓰지 않도록 저장된 값에 더하고 뺀다 */
  function changeChips(delta) {
    state.chips = Math.max(0, Store.loadCount(KEYS.chips, state.chips) + delta);
    Store.save(KEYS.chips, state.chips);
  }
  function syncChips() {
    state.chips = Store.loadCount(KEYS.chips, state.chips);
    render();
  }

  function selectAim(index) {
    if (!can.select() || index < 0 || index >= AIMS.length || index === state.aim) return;
    state.aim = index;
    Sound.play('chip');
    render();
  }
  function selectChip(button) {
    if (!can.select()) return;
    state.bet = Number(button.dataset.bet);
    Sound.play('chip');
    render();
  }

  /* ===== 9. 라운드 ===== */
  function drop() {
    if (!can.drop()) return;
    const { bet: stake, aim } = state; // 차감·정산·표시는 모두 이 값만 쓴다
    if (Store.loadCount(KEYS.chips, state.chips) < stake) { syncChips(); return; } // 다른 탭에서 이미 써 버린 경우
    clearTable();
    changeChips(-stake); // 먼저 차감해 새로고침으로 패배를 무를 수 없게 한다
    state.round = { stake, aim };
    state.ball = newBall(aim);
    state.phase = 'falling';
    state.message = {
      title: t('떨어지는 중…', 'Falling…'),
      detail: t(`${fmt(stake)}칩을 걸었습니다.`, `${fmt(stake)} chips in play.`),
      tone: '',
    };
    render();
  }

  function onHit(row, index, speed) {
    state.glows.set(`${row}-${index}`, GLOW_SEC);
    Sound.pin(row, speed);
  }

  let lastFrame = 0;
  let backlog = 0;
  function frame(now) {
    const elapsed = Math.min(CONFIG.maxFrameSec, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!state.paused && (state.phase === 'falling' || state.glows.size)) {
      state.glows.forEach((left, key) => { if (left > elapsed) state.glows.set(key, left - elapsed); else state.glows.delete(key); });
      if (state.phase === 'falling') advance(elapsed);
      draw();
    }
    requestAnimationFrame(frame);
  }
  function advance(elapsed) {
    const { ball } = state;
    if (!REDUCED_MOTION) state.trail = [...state.trail, { x: ball.x, y: ball.y }].slice(-TRAIL_MAX);
    for (backlog += elapsed; backlog >= CONFIG.stepSec && !ball.done; backlog -= CONFIG.stepSec) stepBall(ball, CONFIG.stepSec, onHit);
    if (ball.done) settle(ball.slot);
  }

  function describe(stake, slot, payout) {
    const times = timesText(SLOTS[slot]);
    const net = payout - stake;
    const detail = t(`건 ${fmt(stake)}칩 × ${SLOTS[slot] / 10} → ${fmt(payout)}칩을 받았습니다.`, `Bet ${fmt(stake)} × ${SLOTS[slot] / 10} → ${fmt(payout)} chips back.`);
    if (net > 0) return { title: t(`${times} 도착! +${fmt(net)}칩`, `${times}! +${fmt(net)} chips`), detail, tone: 'win' };
    if (net === 0) return { title: t(`${times} 도착 · 본전`, `${times} · Even`), detail, tone: '' };
    return { title: t(`${times} 도착 · −${fmt(-net)}칩`, `${times} · −${fmt(-net)} chips`), detail, tone: 'lose' };
  }

  function settle(slot) {
    const { stake } = state.round;
    const payout = payoutOf(stake, slot);
    changeChips(payout);
    if (state.chips > state.best) {
      state.best = state.chips;
      Store.save(KEYS.best, state.best);
    }
    state.phase = 'result';
    state.landed = slot;
    state.trail = [];
    state.message = describe(stake, slot, payout);
    state.history = [{ slot, stake, payout }, ...state.history].slice(0, CONFIG.historyMax);
    ui.popup.replaceChildren(element('strong', '', timesText(SLOTS[slot])), element('span', '', t(`${fmt(payout)}칩`, `${fmt(payout)} chips`)));
    ui.popup.className = `popup ${tierOf(SLOTS[slot])}`;
    ui.popup.hidden = false;
    if (payout > stake) Sound.play(slot === 0 || slot === SLOTS.length - 1 ? 'jackpot' : 'win');
    else Sound.play(payout === stake ? 'even' : 'lose');
    render();
  }

  function clearTable() {
    state.phase = 'ready';
    state.round = null;
    state.ball = null;
    state.trail = [];
    state.glows.clear();
    state.landed = -1;
    state.message = null;
    backlog = 0;
    ui.popup.hidden = true;
  }

  /** 결과가 나온 뒤에는 테이블만 치우고, 떨어지는 중이면 건 칩을 잃고 포기한다. 보유 칩은 되돌리지 않는다. */
  function reset() {
    if (!can.reset()) return;
    const forfeited = state.phase === 'falling' ? state.round.stake : 0;
    clearTable();
    if (forfeited) {
      state.message = {
        title: t('라운드 포기', 'Round forfeited'),
        detail: t(`건 ${fmt(forfeited)}칩은 돌려받지 못합니다.`, `Your ${fmt(forfeited)}-chip bet is not returned.`),
        tone: 'lose',
      };
      Sound.play('lose');
    }
    render();
  }

  function refill() {
    if (!can.refill()) return;
    clearTable();
    changeChips(CONFIG.refillChips);
    state.bet = CONFIG.defaultBet;
    Sound.play('chip');
    render();
  }

  /* ===== 10. 일시정지 ===== */
  function setPaused(value, byGuide = false) {
    if (state.paused === value || (value && !can.pause())) return;
    state.paused = value;
    state.pausedByGuide = value && byGuide;
    if (!value && document.activeElement === ui.resume) ui.resume.blur();
    render();
    if (value && !byGuide) ui.resume.focus({ preventScroll: true });
  }
  const togglePause = () => setPaused(!state.paused);
  const autoPause = () => { if (!isGuideOpen()) setPaused(true); };
  /** 공용 설명 창이 열리면 멈추고, 그 때문에 멈췄다면 닫을 때 이어 간다 */
  function followGuide() {
    if (isGuideOpen()) setPaused(true, true);
    else if (state.pausedByGuide) setPaused(false);
  }

  /* ===== 11. 입력 ===== */
  /** 마우스로 누른 버튼은 포커스를 놓아 이어지는 Space/Enter가 '떨어뜨리기'가 되게 한다 */
  function bind(button, action) {
    button.addEventListener('click', (event) => {
      if (event.isTrusted) Sound.unlock(); // 배수 버튼이 대신 누르는 합성 클릭으로는 소리를 켜지 않는다
      if (event.detail > 0) button.blur();
      action();
    });
  }
  const primaryAction = () => { if (state.paused) setPaused(false); else drop(); };
  const toggleMute = () => { Sound.toggle(); render(); };

  const SHORTCUTS = {
    Space: primaryAction, Enter: primaryAction, NumpadEnter: primaryAction,
    KeyR: reset, KeyM: toggleMute, KeyP: togglePause, Escape: togglePause,
    ArrowLeft: () => selectAim(state.aim - 1), ArrowRight: () => selectAim(state.aim + 1),
  };
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isGuideOpen()) return;
    if (!Object.hasOwn(SHORTCUTS, event.code)) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다
    if (SHORTCUTS[event.code] === primaryAction && event.target instanceof Element && event.target.closest('button, a')) return;
    event.preventDefault();
    if (event.repeat) return;
    Sound.unlock();
    SHORTCUTS[event.code]();
  });

  aimButtons.forEach((button, i) => bind(button, () => selectAim(i)));
  bind(ui.view, drop);
  chipButtons.forEach((button) => bind(button, () => selectChip(button)));
  bind(ui.drop, drop);
  bind(ui.reset, reset);
  bind(ui.pause, togglePause);
  bind(ui.resume, () => setPaused(false));
  bind(ui.mute, toggleMute);
  bind(ui.refill, refill);

  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('storage', (event) => { if (event.key === KEYS.chips) syncChips(); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) syncChips(); });
  new MutationObserver(followGuide).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

  /* ===== 12. 시작 ===== */
  if (isEn) {
    document.querySelectorAll('[data-en]').forEach((node) => { node.textContent = node.dataset.en; });
    document.querySelectorAll('[data-en-aria]').forEach((node) => { node.setAttribute('aria-label', node.dataset.enAria); });
  }
  new ResizeObserver(() => { measure(); draw(); }).observe(ui.view);
  measure();
  render();
  requestAnimationFrame(frame);
})();
