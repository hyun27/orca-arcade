/* Tri Dice - 주사위 3개의 합과 트리플을 맞히는 비밀 라운지 게임. 무료 연습 칩 전용, 외부 의존성 없음. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const SVG_NS = 'http://www.w3.org/2000/svg'; // SVG 요소 생성용 이름공간 (네트워크 요청 아님)
  const KEYS = {
    chips: 'orcaArcade.triDice.chips',
    best: 'orcaArcade.triDice.best',
    muted: 'orcaArcade.muted',
    lang: 'orcaArcade.lang',
  };
  const CONFIG = {
    startChips: 500,
    refillChips: 500,    // 파산했을 때 받는 무료 칩 (최고 칩 기록에는 넣지 않는다)
    minBaseBet: 10,      // ×1 배수의 가장 작은 칩 (index.html의 첫 칩과 같다)
    defaultBet: 25,
    historyMax: 10,
    dice: 3,
    faces: 6,
    tickMs: 80,          // 구르는 동안 눈이 바뀌는 간격
    stopTicks: [7, 11, 16], // 주사위가 왼쪽부터 하나씩 멈추는 시점(틱)
    settleMs: 260,       // 마지막 주사위가 멈춘 뒤 판정까지
  };
  // pay: 적중했을 때 돌려받는 총액 배수(건 칩 포함). from~to: 이 결과가 되는 합
  const PICKS = {
    small: { pay: 2, from: 4, to: 10, ko: '소', en: 'SMALL', tag: 'S' },
    big: { pay: 2, from: 11, to: 17, ko: '대', en: 'BIG', tag: 'B' },
    triple: { pay: 24, ko: '트리플', en: 'TRIPLE', tag: 'T' },
  };
  const PICK_IDS = Object.keys(PICKS);
  const PIPS = {
    1: [[50, 50]],
    2: [[27, 27], [73, 73]],
    3: [[27, 27], [50, 50], [73, 73]],
    4: [[27, 27], [73, 27], [27, 73], [73, 73]],
    5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
    6: [[27, 25], [73, 25], [27, 50], [73, 50], [27, 75], [73, 75]],
  };
  const PIP_STYLE = { ink: '#1f1b17', ace: '#b3261e', radius: 9.5, aceRadius: 15 };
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
  const pickName = (id) => t(PICKS[id].ko, PICKS[id].en);

  /* ===== 3. 효과음 (Web Audio 합성) ===== */
  const chime = (notes, gap) => notes.map((freq, i) => ({ type: 'triangle', from: freq, to: freq, dur: 0.18, vol: 0.11, at: i * gap }));
  const SFX = {
    chip: [{ type: 'triangle', from: 880, to: 1250, dur: 0.05, vol: 0.09 }],
    rattle: [{ type: 'square', from: 210, to: 130, dur: 0.03, vol: 0.03 }],
    stop: [{ type: 'triangle', from: 300, to: 120, dur: 0.09, vol: 0.16 }],
    win: chime([392, 523, 659], 0.09),
    jackpot: chime([392, 523, 659, 784, 1047, 1319], 0.08),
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
    };
  })();

  /* ===== 4. 규칙 (순수 함수, 결과는 모두 Math.random) ===== */
  const rollDie = () => 1 + Math.floor(Math.random() * CONFIG.faces);
  const rollDice = () => Array.from({ length: CONFIG.dice }, rollDie);
  const sumOf = (dice) => dice.reduce((sum, value) => sum + value, 0);
  /** 트리플을 가장 먼저 가려내므로 소·대에는 트리플이 섞이지 않는다 */
  function outcomeOf(dice) {
    if (dice.every((value) => value === dice[0])) return 'triple';
    return sumOf(dice) <= PICKS.small.to ? 'small' : 'big';
  }
  const payoutOf = (pick, stake) => stake * PICKS[pick].pay;

  /* ===== 5. 상태 ===== */
  const state = {
    phase: 'ready',        // ready | rolling | result
    paused: false,
    pausedByGuide: false,  // 설명 창 때문에 멈췄으면 창을 닫을 때 이어서 진행한다
    chips: Store.loadCount(KEYS.chips, CONFIG.startChips),
    best: 0,
    pick: 'small',
    bet: CONFIG.defaultBet,
    streak: 0,
    round: null,           // { pick, stake, dice, outcome, tick } 굴리는 순간 고정한 값
    faces: Array(CONFIG.dice).fill(0), // 화면에 보이는 눈. 0은 아직 굴리지 않음
    message: null,         // { title, detail, tone }
    history: [],
  };
  state.best = Math.max(state.chips, CONFIG.startChips, Store.loadCount(KEYS.best, 0));

  /** 예약은 한 번에 하나. 일시정지하면 남은 시간만큼 멈췄다가 이어 간다. */
  const Flow = (() => {
    let timer = 0;
    let job = null;
    let startedAt = 0;
    const arm = () => {
      startedAt = performance.now();
      timer = setTimeout(() => { const { run } = job; job = null; run(); }, job.remaining);
    };
    return {
      after(delay, run) { clearTimeout(timer); job = { run, remaining: delay }; if (!state.paused) arm(); },
      cancel() { clearTimeout(timer); job = null; },
      hold() {
        if (!job) return;
        clearTimeout(timer);
        job.remaining = Math.max(0, job.remaining - (performance.now() - startedAt));
      },
      resume() { if (job) arm(); },
    };
  })();

  /* ===== 6. 화면 요소 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), streak: $('streak'), best: $('best'),
    reset: $('resetBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    stage: $('stage'), tray: $('tray'), message: $('message'), rail: $('rail'), history: $('history'),
    overlay: $('overlay'), resume: $('resumeBtn'),
    betDesk: $('betDesk'), pickList: $('pickList'), betChips: $('betChips'), betStatus: $('betStatus'), roll: $('rollBtn'),
    refillDesk: $('refillDesk'), refillTitle: $('refillTitle'), refill: $('refillBtn'),
  };
  const dieNodes = [...ui.tray.querySelectorAll('.die')];
  const chipButtons = [...ui.betChips.querySelectorAll('.chip-btn')];

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }
  function svg(tag, attrs, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...children);
    return node;
  }

  function dieFace(value) {
    const dots = (PIPS[value] || []).map(([cx, cy]) => svg('circle', {
      cx, cy,
      r: value === 1 ? PIP_STYLE.aceRadius : PIP_STYLE.radius,
      fill: value === 1 ? PIP_STYLE.ace : PIP_STYLE.ink,
    }));
    return svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, dots);
  }

  const pickButtons = PICK_IDS.map((id, i) => {
    const { pay, from, to } = PICKS[id];
    const button = element('button', 'pick');
    button.type = 'button';
    button.dataset.pick = id;
    const name = element('span', 'pick-name', pickName(id));
    const range = from ? t(`합 ${from}~${to}`, `Sum ${from}–${to}`) : t('세 눈이 같음', '3 of a kind');
    const note = from ? t('트리플 제외', 'No triples') : t('특수 고배당', 'High payout');
    const key = element('span', 'pick-key', String(i + 1));
    key.setAttribute('aria-hidden', 'true');
    button.append(key, name, element('span', 'pick-pay', `${pay}×`), element('span', 'pick-range', range), element('span', 'pick-note', note));
    ui.pickList.append(button);
    return button;
  });

  /** 합 눈금: 왼쪽 묶음이 소, 오른쪽 묶음이 대. 양 끝 3과 18은 트리플로만 나온다. */
  const railCells = new Map();
  [['small', 3, 10], ['big', 11, 18]].forEach(([id, from, to]) => {
    const cells = element('div', 'rail-cells');
    for (let sum = from; sum <= to; sum += 1) {
      const cell = element('span', sum < PICKS[id].from || sum > PICKS[id].to ? 'only-triple' : '', String(sum));
      railCells.set(sum, cell);
      cells.append(cell);
    }
    const group = element('div', `rail-group ${id}`);
    group.append(element('span', 'rail-name', pickName(id)), cells);
    ui.rail.append(group);
  });

  /* ===== 7. 그리기 ===== */
  const isGuideOpen = () => document.querySelector('.orca-ig-backdrop:not([hidden])') !== null;
  /** 굴리는 중에는 아직 정산 전이므로 파산으로 보지 않는다 */
  const isBroke = () => state.phase !== 'rolling' && state.chips < CONFIG.minBaseBet;
  const can = {
    select: () => !state.paused && state.phase !== 'rolling' && !isBroke(),
    roll: () => can.select() && state.chips >= state.bet,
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

  function renderDice() {
    dieNodes.forEach((node, i) => {
      const value = state.faces[i];
      const rolling = state.phase === 'rolling' && state.round.tick < CONFIG.stopTicks[i];
      if (node.dataset.value !== String(value)) {
        node.dataset.value = String(value);
        node.replaceChildren(value ? dieFace(value) : element('span', 'die-blank', '?'));
      }
      node.classList.toggle('rolling', rolling);
      node.classList.toggle('triple', state.phase === 'result' && state.round.outcome === 'triple');
      const shown = rolling ? t('구르는 중', 'rolling') : value || t('굴리기 전', 'not rolled');
      node.setAttribute('aria-label', t(`주사위 ${i + 1}: ${shown}`, `Die ${i + 1}: ${shown}`));
    });
    const settled = state.phase === 'result';
    railCells.forEach((cell, sum) => {
      const hit = settled && sum === sumOf(state.round.dice);
      cell.classList.toggle('hit', hit);
      cell.classList.toggle('hit-triple', hit && state.round.outcome === 'triple');
    });
  }

  function renderMessage() {
    const { title, detail, tone } = state.message || {
      title: isBroke() ? t('보유 칩이 부족해요', 'Not enough chips') : t('소 · 대 · 트리플 중 하나를 고르세요', 'Pick SMALL, BIG or TRIPLE'),
      detail: isBroke() ? t('아래에서 칩을 채워 주세요.', 'Top up your chips below.') : t('칩을 고르고 굴리면 세 주사위의 합으로 결정됩니다.', 'Choose a chip and roll. The sum of three dice decides.'),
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
      ui.history.replaceChildren(element('span', 'history-empty', t('아직 기록이 없어요', 'No rolls yet')));
      return;
    }
    ui.history.replaceChildren(...state.history.map(({ dice, outcome, hit }) => {
      const pill = element('span', `hist-pill ${outcome}${hit ? ' hit' : ''}`, `${t(PICKS[outcome].ko.slice(0, 1), PICKS[outcome].tag)}${sumOf(dice)}`);
      const text = `${dice.join(' + ')} = ${sumOf(dice)} · ${pickName(outcome)} · ${hit ? t('적중', 'hit') : t('빗나감', 'miss')}`;
      pill.setAttribute('role', 'listitem');
      pill.setAttribute('aria-label', text);
      pill.title = text;
      return pill;
    }));
  }

  function renderDesk() {
    const broke = isBroke();
    const rolling = state.phase === 'rolling';
    // 굴리는 동안에는 고정한 값만 보여 준다
    const { pick, stake } = rolling ? state.round : { pick: state.pick, stake: state.bet };
    pickButtons.forEach((button) => {
      button.disabled = !can.select();
      button.setAttribute('aria-pressed', String(button.dataset.pick === pick));
    });
    // shared/bet-multiplier.js는 칩 버튼이 모두 disabled이면 배수 버튼도 잠근다
    chipButtons.forEach((button) => {
      const active = Number(button.dataset.bet) === stake;
      button.disabled = !can.select();
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const short = !rolling && state.chips < stake;
    ui.betStatus.classList.toggle('short', short);
    ui.betStatus.textContent = short
      ? t(`${fmt(stake)}칩 · 보유 칩 부족`, `${fmt(stake)} chips · not enough`)
      : t(`${pickName(pick)}에 ${fmt(stake)}칩 → 적중 시 ${fmt(payoutOf(pick, stake))}칩`, `${pickName(pick)} ${fmt(stake)} → pays ${fmt(payoutOf(pick, stake))}`);
    ui.roll.disabled = !can.roll();
    ui.betDesk.hidden = broke;
    ui.refillDesk.hidden = !broke;
    ui.refillTitle.textContent = t(`보유 칩 ${fmt(state.chips)}칩`, `You have ${fmt(state.chips)} chips`);
    ui.refill.textContent = t(`무료 칩 받기 (+${fmt(CONFIG.refillChips)})`, `Free chips (+${fmt(CONFIG.refillChips)})`);
    ui.refill.disabled = !can.refill();
  }

  function render() {
    if (state.phase !== 'rolling') fitBet();
    ui.chips.textContent = fmt(state.chips);
    ui.streak.textContent = fmt(state.streak);
    ui.best.textContent = fmt(state.best);
    ui.reset.disabled = !can.reset();
    ui.reset.textContent = state.phase === 'rolling' ? t('라운드 포기', 'Fold Round') : t('라운드 초기화', 'Reset Round');
    ui.pause.disabled = !can.pause();
    ui.pause.textContent = state.paused ? t('계속하기', 'Resume') : t('일시정지', 'Pause');
    ui.mute.textContent = Sound.isMuted() ? t('소리 끔', 'Sound Off') : t('소리 켬', 'Sound On');
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
    ui.stage.classList.toggle('covered', state.paused);
    ui.overlay.hidden = !state.paused;
    renderDice();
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

  function selectPick(id) {
    if (!can.select()) return;
    state.pick = id;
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
  function roll() {
    if (!can.roll()) return;
    const { pick, bet: stake } = state; // 차감·정산·표시는 모두 이 값만 쓴다
    if (Store.loadCount(KEYS.chips, state.chips) < stake) { syncChips(); return; } // 다른 탭에서 이미 써 버린 경우
    const dice = rollDice();
    changeChips(-stake); // 먼저 차감해 새로고침으로 패배를 무를 수 없게 한다
    state.round = { pick, stake, dice, outcome: outcomeOf(dice), tick: 0 };
    state.phase = 'rolling';
    state.message = {
      title: t('굴리는 중…', 'Rolling…'),
      detail: t(`${pickName(pick)}에 ${fmt(stake)}칩을 걸었습니다.`, `${fmt(stake)} chips on ${pickName(pick)}.`),
      tone: '',
    };
    showFaces();
    render();
    Flow.after(CONFIG.tickMs, tick);
  }

  /** 멈춘 주사위는 결과를, 구르는 주사위는 장식용 눈을 보여 준다 */
  function showFaces() {
    const { dice, tick: now } = state.round;
    state.faces = dice.map((value, i) => {
      if (now >= CONFIG.stopTicks[i]) return value;
      return REDUCED_MOTION ? 0 : rollDie();
    });
  }

  function tick() {
    const { round } = state;
    round.tick += 1;
    showFaces();
    renderDice();
    Sound.play(CONFIG.stopTicks.includes(round.tick) ? 'stop' : 'rattle');
    if (round.tick >= Math.max(...CONFIG.stopTicks)) Flow.after(CONFIG.settleMs, settle);
    else Flow.after(CONFIG.tickMs, tick);
  }

  function describe({ pick, stake, dice, outcome }, hit) {
    const total = `${dice.join(' + ')} = ${sumOf(dice)}`;
    if (hit) {
      const payout = payoutOf(pick, stake);
      return {
        title: t(`${pickName(pick)} 적중! +${fmt(payout - stake)}칩`, `${pickName(pick)} hits! +${fmt(payout - stake)} chips`),
        detail: t(`${total} · 건 ${fmt(stake)}칩 포함 ${fmt(payout)}칩을 받았습니다.`, `${total} · ${fmt(payout)} chips back, bet included.`),
        tone: 'win',
      };
    }
    return {
      title: t(`${pickName(outcome)} · 빗나감 −${fmt(stake)}칩`, `${pickName(outcome)} · Miss −${fmt(stake)} chips`),
      detail: outcome === 'triple'
        ? t(`${total} · 트리플이라 소·대는 빗나감입니다.`, `${total} · A triple loses SMALL and BIG.`)
        : t(`${total} · 내 선택은 ${pickName(pick)}`, `${total} · You picked ${pickName(pick)}`),
      tone: 'lose',
    };
  }

  function settle() {
    const { round } = state;
    const hit = round.pick === round.outcome;
    if (hit) changeChips(payoutOf(round.pick, round.stake));
    if (state.chips > state.best) {
      state.best = state.chips;
      Store.save(KEYS.best, state.best);
    }
    state.streak = hit ? state.streak + 1 : 0;
    state.phase = 'result';
    state.message = describe(round, hit);
    state.history = [{ dice: round.dice, outcome: round.outcome, hit }, ...state.history].slice(0, CONFIG.historyMax);
    if (hit) Sound.play(round.pick === 'triple' ? 'jackpot' : 'win'); else Sound.play('lose');
    render();
  }

  function clearTable() {
    Flow.cancel();
    state.phase = 'ready';
    state.round = null;
    state.message = null;
    state.faces = Array(CONFIG.dice).fill(0);
  }

  /** 결과가 나온 뒤에는 테이블만 치우고, 굴리는 중이면 건 칩을 잃고 포기한다. 보유 칩은 되돌리지 않는다. */
  function reset() {
    if (!can.reset()) return;
    const forfeited = state.phase === 'rolling' ? state.round.stake : 0;
    clearTable();
    if (forfeited) {
      state.streak = 0;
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
    if (value) Flow.hold(); else Flow.resume();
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
  /** 마우스로 누른 버튼은 포커스를 놓아 이어지는 Space/Enter가 '굴리기'가 되게 한다 */
  function bind(button, action) {
    button.addEventListener('click', (event) => {
      if (event.isTrusted) Sound.unlock(); // 배수 버튼이 대신 누르는 합성 클릭으로는 소리를 켜지 않는다
      if (event.detail > 0) button.blur();
      action();
    });
  }
  const primaryAction = () => { if (state.paused) setPaused(false); else roll(); };
  const toggleMute = () => { Sound.toggle(); render(); };

  const SHORTCUTS = {
    Space: primaryAction, Enter: primaryAction, NumpadEnter: primaryAction,
    KeyR: reset, KeyM: toggleMute, KeyP: togglePause, Escape: togglePause,
  };
  PICK_IDS.forEach((id, i) => {
    SHORTCUTS[`Digit${i + 1}`] = () => selectPick(id);
    SHORTCUTS[`Numpad${i + 1}`] = () => selectPick(id);
  });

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

  pickButtons.forEach((button) => bind(button, () => selectPick(button.dataset.pick)));
  chipButtons.forEach((button) => bind(button, () => selectChip(button)));
  bind(ui.roll, roll);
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
  render();
})();
