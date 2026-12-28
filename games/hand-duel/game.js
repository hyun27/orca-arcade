/* Hand Duel - 비밀 라운지 가위바위보 대결. 무료 연습 칩 전용, 외부 의존성 없음. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const SVG_NS = 'http://www.w3.org/2000/svg'; // SVG 요소 생성용 XML 네임스페이스 (네트워크 요청 아님)
  const BANK = window.ORCA_CHIP_BANK;
  const KEYS = {
    best: 'orcaArcade.handDuel.best',
    muted: 'orcaArcade.muted',
    lang: 'orcaArcade.lang',
  };
  const CONFIG = {
    refillChips: 500,       // 파산 시 무료 리필 (최고 연승 기록에는 넣지 않음)
    minBaseBet: 10,         // ×1 배수에서 고를 수 있는 가장 작은 칩 (index.html의 첫 칩과 동일)
    defaultBet: 25,
    historyMax: 10,         // 최근 10판 결과 배지
    payout: { win: 2, tie: 1, loss: 0 }, // 건 칩 포함 회수 배수: 승리 2×, 무승부 1× 반환, 패배 0
    timing: {
      tick: 100,            // 셔플 틱 간격 (ms)
      ticks: 6,             // 6틱 셔플 후 상대 손 공개 (약 600ms)
      settle: 460,          // 공개 후 판정까지 (ms)
    },
  };

  // 손 데이터: beats = 이 손이 이기는 상대 손
  const HANDS = {
    scissors: { key: '1', ko: '가위', en: 'Scissors', beats: 'paper' },
    rock: { key: '2', ko: '바위', en: 'Rock', beats: 'scissors' },
    paper: { key: '3', ko: '보', en: 'Paper', beats: 'rock' },
  };
  const HAND_ORDER = ['scissors', 'rock', 'paper'];
  const HAND_KEYS = {
    Digit1: 'scissors', Numpad1: 'scissors',
    Digit2: 'rock', Numpad2: 'rock',
    Digit3: 'paper', Numpad3: 'paper',
  };
  const HISTORY_MARK = {
    win: { ko: '승', en: 'W' },
    tie: { ko: '무', en: 'T' },
    loss: { ko: '패', en: 'L' },
  };

  /* ===== 2. 저장소 · 언어 (localStorage가 막혀도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
    /** 0 이상의 안전한 정수만 인정하고, 없거나 손상된 값은 fallback */
    loadCount(key, fallback) {
      const raw = Store.load(key);
      return raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : fallback;
    },
  };

  const LANG = Store.load(KEYS.lang) === 'en' ? 'en' : 'ko';
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;
  const t = (ko, en) => (isEn ? en : ko);

  /** HTML에 적어 둔 한국어 정적 문구를 영어 모드에서 한 번에 바꾼다 */
  function applyStaticLanguage() {
    if (!isEn) return;
    document.querySelectorAll('[data-en]').forEach((el) => { el.textContent = el.dataset.en; });
    document.querySelectorAll('[data-en-aria]').forEach((el) => { el.setAttribute('aria-label', el.dataset.enAria); });
  }

  /* ===== 3. 효과음 (Web Audio 합성, 외부 오디오 파일 없음) ===== */
  const melody = (notes, dur, gap) => notes.map((f, i) => ({ type: 'triangle', from: f, to: f * 1.01, dur, vol: 0.11, at: i * gap }));
  const SFX = {
    chip: [{ type: 'triangle', from: 880, to: 1250, dur: 0.05, vol: 0.1 }, { type: 'triangle', from: 1250, to: 990, dur: 0.06, vol: 0.075, at: 0.05 }],
    tick: [{ type: 'triangle', from: 520, to: 620, dur: 0.035, vol: 0.05 }],
    reveal: [{ type: 'triangle', from: 440, to: 880, dur: 0.11, vol: 0.1 }],
    win: melody([523, 659, 784, 1047], 0.16, 0.08),
    tie: [{ type: 'triangle', from: 440, to: 440, dur: 0.15, vol: 0.09 }, { type: 'triangle', from: 440, to: 392, dur: 0.2, vol: 0.085, at: 0.14 }],
    lose: [{ type: 'triangle', from: 294, to: 220, dur: 0.2, vol: 0.11 }, { type: 'triangle', from: 220, to: 147, dur: 0.3, vol: 0.11, at: 0.17 }],
  };

  const Sound = (() => {
    let ctx = null;
    let muted = Store.load(KEYS.muted) === '1';
    function unlock() {
      if (muted) return;
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    function tone({ type, from, to, dur, vol, at = 0 }) {
      if (muted || !ctx) return;
      try {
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
      } catch { /* 오디오 실패는 게임 진행에 영향 없음 */ }
    }
    return {
      unlock,
      isMuted: () => muted,
      setMuted(value) {
        muted = value;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (muted && ctx) ctx.suspend().catch(() => {});
        else unlock();
      },
      play(name) { if (!muted && ctx) SFX[name].forEach(tone); },
    };
  })();

  /* ===== 4. 손 그림 (자체 SVG 라인 아이콘, viewBox 100 x 100) ===== */
  const HandArt = (() => {
    const LINE = { fill: 'none', stroke: 'currentColor', 'stroke-width': 5.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    const SHAPES = {
      scissors: [
        ['path', { d: 'M16 10 L50 48 L66 69', ...LINE }],
        ['path', { d: 'M84 10 L50 48 L34 69', ...LINE }],
        ['circle', { cx: 76, cy: 80, r: 11.5, ...LINE }],
        ['circle', { cx: 24, cy: 80, r: 11.5, ...LINE }],
        ['circle', { cx: 50, cy: 48, r: 3.6, fill: 'currentColor' }],
      ],
      rock: [
        ['path', { d: 'M24 49 V68 C24 82 34 90 48 90 H52 C66 90 76 82 76 68 V49', ...LINE }],
        ['path', { d: 'M27 50 V34 a6.5 6.5 0 0 1 13 0 V50', ...LINE }],
        ['path', { d: 'M40 50 V30 a6.5 6.5 0 0 1 13 0 V50', ...LINE }],
        ['path', { d: 'M53 50 V31 a6.5 6.5 0 0 1 13 0 V50', ...LINE }],
        ['path', { d: 'M66 50 V36 a5.5 5.5 0 0 1 10 0 V50', ...LINE }],
        ['path', { d: 'M30 67 C41 61 55 62 65 70', ...LINE, 'stroke-width': 6 }],
        ['path', { d: 'M35 92 H65', ...LINE, 'stroke-width': 4, opacity: 0.55 }],
      ],
      paper: [
        ['path', { d: 'M31 70 V76 C31 85 39 90 48 90 H54 C65 90 73 83 73 73 V66', ...LINE }],
        ['path', { d: 'M35 68 L32 47', ...LINE, 'stroke-width': 7 }],
        ['path', { d: 'M46 66 L44 34', ...LINE, 'stroke-width': 7 }],
        ['path', { d: 'M57 66 L57 25', ...LINE, 'stroke-width': 7 }],
        ['path', { d: 'M68 68 L69 39', ...LINE, 'stroke-width': 7 }],
        ['path', { d: 'M34 74 C25 68 20 60 16 52', ...LINE, 'stroke-width': 7 }],
      ],
    };
    return {
      svg(hand) {
        const root = document.createElementNS(SVG_NS, 'svg');
        root.setAttribute('viewBox', '0 0 100 100');
        root.setAttribute('aria-hidden', 'true');
        root.setAttribute('focusable', 'false');
        (SHAPES[hand] || []).forEach(([tag, attrs]) => {
          const node = document.createElementNS(SVG_NS, tag);
          Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
          root.appendChild(node);
        });
        return root;
      },
    };
  })();

  /* ===== 5. 규칙 (순수 함수, 상대 손은 순수 Math.random) ===== */
  const Rules = {
    /** 상대 손: 0 이상 1 미만의 난수 하나로 가위·바위·보를 같은 확률로 뽑는다 (확률 조작 없음) */
    randomHand() {
      const index = Math.min(HAND_ORDER.length - 1, Math.floor(Math.random() * HAND_ORDER.length));
      return HAND_ORDER[Math.max(0, index)];
    },
    /** hand: 내가 낸 손, rival: 상대 손 → 'win' | 'tie' | 'loss' */
    outcome(hand, rival) {
      if (hand === rival) return 'tie';
      return HANDS[hand].beats === rival ? 'win' : 'loss';
    },
    /**
     * 라운드 정산(순수 함수). hand·stake는 라운드 시작 때 고정한 스냅샷만 받는다.
     * returned = 건 칩을 포함해 돌려받는 총액, net = 순손익. 승리 2×, 무승부 1× 반환, 패배 0.
     */
    settle(hand, stake, outcome) {
      const returned = stake * CONFIG.payout[outcome];
      return { returned, net: returned - stake };
    },
  };

  /* ===== 6. 상태 ===== */
  const state = {
    phase: 'ready',           // ready | dealing | result
    paused: false,
    chips: BANK.getBalance(),
    best: Math.max(0, Store.loadCount(KEYS.best, 0)), // 최고 연승 기록
    hand: 'scissors',
    bet: CONFIG.defaultBet,   // 지금 고른 칩. 라운드 중에는 round.stake 스냅샷만 사용한다
    streak: 0,
    round: null,              // { hand, stake, rival, outcome, revealed, settled, tick, preview, result }
    message: null,            // { title, detail, tone }
    history: [],              // 최근 10판 { hand, rival, outcome, stake, net, returned }
  };

  /* ===== 7. 진행 타이머 (예약은 한 번에 하나, 일시정지 동안 남은 시간만큼 멈춤) ===== */
  const Flow = (() => {
    let timer = 0;
    let job = null; // { fn, remaining }
    let startedAt = 0;
    const arm = () => {
      startedAt = performance.now();
      timer = setTimeout(() => { const run = job; job = null; run.fn(); }, job.remaining);
    };
    return {
      after(delay, fn) {
        clearTimeout(timer);
        job = { fn, remaining: delay };
        if (!state.paused) arm();
      },
      cancel() { clearTimeout(timer); job = null; },
      hold() {
        if (!job) return;
        clearTimeout(timer);
        job.remaining = Math.max(0, job.remaining - (performance.now() - startedAt));
      },
      resume() { if (job) arm(); },
    };
  })();

  /* ===== 8. 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), streak: $('streak'), best: $('best'),
    reset: $('resetBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    stage: $('stage'), table: $('table'),
    youSeat: $('youSeat'), rivalSeat: $('rivalSeat'),
    youHand: $('youHand'), rivalHand: $('rivalHand'),
    youIcon: $('youIcon'), rivalIcon: $('rivalIcon'),
    message: $('message'), history: $('history'),
    overlay: $('overlay'), resume: $('resumeBtn'),
    betDesk: $('betDesk'), refillDesk: $('refillDesk'),
    handList: $('handList'), betChips: $('betChips'),
    deal: $('dealBtn'), betStatus: $('betStatus'),
    refill: $('refillBtn'), refillTitle: $('refillTitle'), refillText: $('refillText'),
  };
  const chipButtons = [...ui.betChips.querySelectorAll('.chip-btn')];
  const shown = { you: null, rival: null }; // 지금 그려 둔 손 아이콘

  const fmt = (n) => Number(n).toLocaleString('en-US');
  const handName = (hand) => (isEn ? HANDS[hand].en : HANDS[hand].ko);

  function buildHandButtons() {
    return HAND_ORDER.map((hand) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hand';
      button.dataset.hand = hand;
      button.setAttribute('aria-pressed', 'false');

      const key = document.createElement('span');
      key.className = 'hand-key';
      key.setAttribute('aria-hidden', 'true');
      key.textContent = HANDS[hand].key;

      const art = document.createElement('span');
      art.className = 'hand-art';
      art.setAttribute('aria-hidden', 'true');
      art.appendChild(HandArt.svg(hand));

      const name = document.createElement('span');
      name.className = 'hand-name';
      name.textContent = handName(hand);

      button.append(key, art, name);
      ui.handList.appendChild(button);
      return button;
    });
  }
  const handButtons = buildHandButtons();

  function chipValues() {
    return chipButtons.map((b) => Number(b.dataset.bet)).filter((n) => Number.isFinite(n) && n > 0);
  }
  /** 현재 배수에서 고를 수 있는 가장 작은 칩 금액 (배수 변경 시 DOM의 data-bet이 바뀐다) */
  function smallestChip() {
    const values = chipValues();
    return values.length ? Math.min(...values) : CONFIG.minBaseBet;
  }
  /** dealing 중에는 스냅샷을 정산하기 전이므로 파산으로 보지 않는다. 배수가 높으면 최소 칩도 함께 올라간다. */
  const isBroke = () => state.phase !== 'dealing' && state.chips < smallestChip();
  const isGuideOpen = () => !!document.querySelector('.orca-ig-backdrop:not([hidden])');

  const can = {
    select: () => !state.paused && state.phase !== 'dealing' && !isBroke(),
    bet: () => can.select() && state.chips >= state.bet,
    refill: () => !state.paused && isBroke(),
    reset: () => !state.paused && !isBroke() && (state.phase === 'dealing' || state.phase === 'result'),
    pause: () => !isBroke() || state.phase === 'dealing',
  };

  /** 지금 배수·보유 칩에 맞춰 베팅액을 실제 칩 버튼 금액 중 하나로 맞춘다 */
  function fitBet() {
    const values = chipValues();
    if (!values.length) return;
    const affordable = values.filter((v) => v <= state.chips);
    if (!values.includes(state.bet)) {
      // 배수가 바뀐 직후처럼 아직 배율이 반영되지 않은 금액이면 가장 작은 금액부터 다시 시작
      state.bet = affordable.length ? Math.min(...affordable) : Math.min(...values);
    } else if (state.bet > state.chips) {
      state.bet = affordable.length ? Math.max(...affordable) : Math.min(...values);
    }
  }

  function setChips(value) {
    state.chips = Math.max(0, Math.floor(value));
    BANK.setBalance(state.chips);
  }

  function renderFighters() {
    const round = state.round;
    const ownHand = round ? round.hand : state.hand;
    const rivalHand = round && round.revealed ? round.rival : null;
    const preview = round && !round.revealed ? round.preview : null;
    const settled = !!(round && round.settled);

    // 내 손 (라운드 중에는 스냅샷 손을 그대로 보여 준다)
    if (shown.you !== ownHand) {
      ui.youIcon.replaceChildren(HandArt.svg(ownHand));
      shown.you = ownHand;
    }
    ui.youHand.setAttribute('aria-label', t(`내 손: ${handName(ownHand)}`, `Your hand: ${handName(ownHand)}`));

    // 상대 손: 공개 전에는 '?' 또는 셔플 미리보기, 공개 후에는 실제 손
    const nextRival = rivalHand || preview;
    if (nextRival !== shown.rival) {
      if (nextRival) ui.rivalIcon.replaceChildren(HandArt.svg(nextRival));
      else ui.rivalIcon.replaceChildren();
      shown.rival = nextRival;
    }
    const revealed = !!rivalHand;
    if (revealed) {
      if (!ui.rivalHand.classList.contains('revealed')) {
        ui.rivalHand.classList.remove('shuffling');
        void ui.rivalHand.offsetWidth; // 같은 공개 애니메이션을 매 라운드 처음부터 재생
        ui.rivalHand.classList.add('revealed');
      }
    } else {
      ui.rivalHand.classList.remove('revealed');
    }
    ui.rivalHand.classList.toggle('shuffling', !!preview);
    ui.rivalHand.classList.toggle('hidden-hand', !revealed);
    const rivalLabel = rivalHand
      ? t(`상대 손: ${handName(rivalHand)}`, `Rival hand: ${handName(rivalHand)}`)
      : preview
        ? t('상대 손: 섞는 중', 'Rival hand: shuffling')
        : t('상대 손: 공개 전', 'Rival hand: hidden');
    ui.rivalHand.setAttribute('aria-label', rivalLabel);

    // 승·무·패 표시 (판정 후에만)
    const playerWin = settled && round.outcome === 'win';
    const rivalWin = settled && round.outcome === 'loss';
    const tied = settled && round.outcome === 'tie';
    ui.youSeat.classList.toggle('winner', playerWin);
    ui.youSeat.classList.toggle('tied', tied);
    ui.rivalSeat.classList.toggle('winner', rivalWin);
    ui.rivalSeat.classList.toggle('tied', tied);
  }

  function currentMessage() {
    if (state.message) return state.message;
    if (isBroke()) {
      return {
        title: t('보유 칩이 부족해요', 'Not enough chips'),
        detail: t('무료 칩을 받거나 라운지 일감에서 칩을 벌어 다시 도전하세요.', 'Take free chips or earn more at the lounge jobs.'),
        tone: '',
      };
    }
    return {
      title: t('가위 · 바위 · 보 중 하나를 고르세요', 'Pick scissors, rock, or paper'),
      detail: t('고른 손은 대결 전까지 바꿀 수 있습니다. 이기면 2×, 비기면 1× 반환!', 'You can change your hand before the duel. Win pays 2×, tie returns 1×!'),
      tone: '',
    };
  }

  function renderMessage() {
    const { title, detail, tone } = currentMessage();
    ui.message.className = `message${tone ? ` ${tone}` : ''}`;
    const key = `${title}|${detail}`;
    if (ui.message.dataset.shown === key) return; // 같은 문구를 다시 낭독하지 않게 한다
    ui.message.dataset.shown = key;
    const strong = document.createElement('strong');
    const detailEl = document.createElement('span');
    strong.textContent = title;
    detailEl.textContent = detail;
    ui.message.replaceChildren(strong, detailEl);
  }

  function historyLabel(item) {
    const matchup = t(
      `나 ${handName(item.hand)} vs 상대 ${handName(item.rival)}`,
      `You ${handName(item.hand)} vs Rival ${handName(item.rival)}`,
    );
    if (item.outcome === 'win') return `${matchup} · ${t('승리', 'Win')} +${fmt(item.net)}${t('칩', ' chips')}`;
    if (item.outcome === 'tie') return `${matchup} · ${t('무승부', 'Tie')} ${fmt(item.returned)}${t('칩 반환', ' chips returned')}`;
    return `${matchup} · ${t('패배', 'Loss')} ${fmt(item.net)}${t('칩', ' chips')}`;
  }

  function renderHistory() {
    ui.history.replaceChildren();
    if (!state.history.length) {
      const empty = document.createElement('span');
      empty.className = 'history-empty';
      empty.textContent = t('아직 기록이 없어요. 첫 대결을 시작해 보세요!', 'No duels yet — start your first one!');
      ui.history.appendChild(empty);
      return;
    }
    state.history.forEach((item) => {
      const pill = document.createElement('span');
      pill.className = `hist-pill ${item.outcome}`;
      pill.textContent = isEn ? HISTORY_MARK[item.outcome].en : HISTORY_MARK[item.outcome].ko;
      const label = historyLabel(item);
      pill.setAttribute('aria-label', label);
      pill.title = label;
      ui.history.appendChild(pill);
    });
  }

  function render() {
    if (state.phase !== 'dealing' && !isBroke()) fitBet();

    const broke = isBroke();
    const paused = state.paused;
    const dealing = state.phase === 'dealing';
    const selectable = can.select();

    ui.chips.textContent = fmt(state.chips);
    ui.streak.textContent = fmt(state.streak);
    ui.best.textContent = fmt(state.best);

    renderFighters();
    renderMessage();
    renderHistory();

    handButtons.forEach((button) => {
      button.disabled = !selectable;
      button.setAttribute('aria-pressed', String(button.dataset.hand === state.hand));
    });
    // 칩 버튼은 진행 중·일시정지·파산일 때만 잠근다. shared/bet-multiplier.js는
    // 이 버튼들이 모두 disabled이면 배수 버튼도 잠그는 신호로 읽는다.
    chipButtons.forEach((button) => {
      button.disabled = dealing || paused || broke;
      button.classList.toggle('active', Number(button.dataset.bet) === state.bet);
    });
    ui.deal.disabled = !can.bet();

    ui.betDesk.hidden = broke;
    ui.refillDesk.hidden = !broke;
    if (broke) {
      ui.refillTitle.textContent = state.chips === 0
        ? t('칩을 모두 잃었어요!', 'Out of chips!')
        : t('보유 칩이 부족해요', 'Not enough chips');
      ui.refillText.textContent = t(
        `보유 칩 ${fmt(state.chips)}칩. 무료 칩을 받거나, 라운지 일감에서 칩을 벌어 다시 도전하세요.`,
        `You have ${fmt(state.chips)} chips. Take free chips or earn more at the lounge jobs.`,
      );
      ui.refill.disabled = !can.refill();
      ui.refill.textContent = t(`무료 칩 받기 (+${fmt(CONFIG.refillChips)})`, `Free chips (+${fmt(CONFIG.refillChips)})`);
    } else {
      const shortage = !dealing && state.chips < state.bet;
      ui.betStatus.classList.toggle('short', shortage);
      ui.betStatus.textContent = `${handName(state.hand)} · ${fmt(state.bet)}${t('칩', ' chips')}${shortage ? t(' · 보유 칩 부족', ' · not enough chips') : ''}`;
    }

    ui.reset.disabled = !can.reset();
    ui.reset.textContent = dealing ? t('라운드 포기', 'Fold Round') : t('라운드 초기화', 'Reset Round');
    ui.pause.disabled = !can.pause();
    ui.pause.textContent = paused ? t('계속하기', 'Resume') : t('일시정지', 'Pause');
    ui.mute.textContent = Sound.isMuted() ? t('소리 끔', 'Sound Off') : t('소리 켬', 'Sound On');
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));

    ui.table.dataset.phase = state.phase;
    ui.stage.classList.toggle('covered', paused);
    ui.overlay.hidden = !paused;
  }

  /* ===== 9. 손·칩 선택 ===== */
  function selectHand(hand) {
    if (!HANDS[hand] || !can.select()) return;
    state.hand = hand;
    // 손을 고른 뒤 이어지는 Space/Enter가 '대결'로 동작하도록 손 버튼 포커스를 놓는다
    if (document.activeElement instanceof Element && document.activeElement.closest('.hand')) document.activeElement.blur();
    Sound.play('chip');
    render();
  }

  function selectChip(button) {
    if (!can.select()) return;
    const value = Number(button.dataset.bet);
    if (!Number.isFinite(value) || value <= 0) return;
    state.bet = value;
    Sound.play('chip');
    render();
  }

  /* ===== 10. 라운드 진행 ===== */
  function clearTable() {
    state.round = null;
    state.message = null;
  }

  function prepareArena() {
    shown.rival = null;
    ui.rivalIcon.replaceChildren();
    ui.rivalHand.classList.remove('revealed', 'shuffling');
    ui.rivalHand.classList.add('hidden-hand');
    ui.youSeat.classList.remove('winner', 'tied');
    ui.rivalSeat.classList.remove('winner', 'tied');
    void ui.rivalHand.offsetWidth; // 공개 애니메이션을 새 라운드에서 처음부터 재생
  }

  function deal() {
    if (!can.bet()) return;
    const hand = state.hand;
    const stake = state.bet; // 스냅샷: 차감·정산·표시는 모두 이 값 하나만 쓴다
    const rival = Rules.randomHand();
    const outcome = Rules.outcome(hand, rival);

    prepareArena();
    state.round = { hand, stake, rival, outcome, revealed: false, settled: false, tick: 0, preview: null, result: null };
    state.phase = 'dealing';
    state.message = {
      title: t('상대의 손을 섞는 중…', "Shuffling the rival's hand…"),
      detail: t(`${handName(hand)}에 ${fmt(stake)}칩 · 대결 중에는 손·칩·배수가 잠깁니다`, `${handName(hand)} · ${fmt(stake)} chips locked for this duel`),
      tone: '',
    };
    setChips(state.chips - stake); // 먼저 차감해 새로고침으로 패배를 무를 수 없게 한다
    render();
    Sound.play('chip');
    Flow.after(CONFIG.timing.tick, shuffleTick);
  }

  function shuffleTick() {
    const round = state.round;
    if (!round || round.settled || round.revealed) return;
    round.tick += 1;
    if (round.tick > CONFIG.timing.ticks) {
      revealRival();
      return;
    }
    // 공개 전까지는 실제 상대 손과 무관하게 가위→바위→보 순서로만 섞어 결과를 흘리지 않는다
    round.preview = HAND_ORDER[(round.tick - 1) % HAND_ORDER.length];
    Sound.play('tick');
    renderFighters();
    Flow.after(CONFIG.timing.tick, shuffleTick);
  }

  function revealRival() {
    const round = state.round;
    if (!round || round.settled || round.revealed) return;
    round.revealed = true;
    round.preview = null;
    state.message = {
      title: t(`상대의 손: ${handName(round.rival)}!`, `Rival shows ${handName(round.rival)}!`),
      detail: t(`${handName(round.hand)} vs ${handName(round.rival)} · 누가 이겼는지 확인하는 중…`, `${handName(round.hand)} vs ${handName(round.rival)} · Checking who wins…`),
      tone: '',
    };
    Sound.play('reveal');
    render();
    Flow.after(CONFIG.timing.settle, settle);
  }

  function describeRound(round) {
    const { hand, rival, stake, outcome, result } = round;
    const matchup = t(`나 ${handName(hand)} vs 상대 ${handName(rival)}`, `You ${handName(hand)} vs Rival ${handName(rival)}`);
    if (outcome === 'win') {
      return {
        title: t(`승리! +${fmt(result.net)}칩 (2×)`, `Win! +${fmt(result.net)} chips (2×)`),
        detail: t(
          `${matchup} · ${fmt(stake)}칩 → ${fmt(result.returned)}칩 회수 · 연승 ${state.streak}`,
          `${matchup} · ${fmt(stake)} → ${fmt(result.returned)} chips · streak ${state.streak}`,
        ),
        tone: 'win',
      };
    }
    if (outcome === 'tie') {
      return {
        title: t(`무승부 · ${fmt(result.returned)}칩 반환 (1×)`, `Tie · ${fmt(result.returned)} chips returned (1×)`),
        detail: t(`${matchup} · 건 칩 그대로 돌려받았습니다 · 연승 유지`, `${matchup} · stake returned in full · streak kept`),
        tone: 'tie',
      };
    }
    return {
      title: t(`패배 −${fmt(stake)}칩`, `Loss −${fmt(stake)} chips`),
      detail: t(`${matchup} · 상대 승리 · 연승 초기화`, `${matchup} · Rival wins · streak reset`),
      tone: 'lose',
    };
  }

  function settle() {
    const round = state.round;
    if (!round || round.settled) return;
    const { hand, stake, outcome } = round;
    const result = Rules.settle(hand, stake, outcome); // 스냅샷(hand·stake)만 사용

    round.settled = true;
    round.result = result;
    setChips(state.chips + result.returned);
    if (outcome === 'win') {
      state.streak += 1;
      if (state.streak > state.best) {
        state.best = state.streak;
        Store.save(KEYS.best, state.best);
      }
    } else if (outcome === 'loss') {
      state.streak = 0; // 무승부는 연승을 끊지 않고 유지한다
    }

    state.phase = 'result';
    state.message = describeRound(round);
    state.history.unshift({ hand, rival: round.rival, outcome, stake, net: result.net, returned: result.returned });
    if (state.history.length > CONFIG.historyMax) state.history.pop();

    Sound.play(outcome === 'win' ? 'win' : outcome === 'tie' ? 'tie' : 'lose');
    render();
  }

  /** 결과가 나온 뒤에는 테이블만 치우고, 진행 중에는 건 칩을 잃고 포기한다 */
  function reset() {
    if (!can.reset()) return;
    const forfeited = state.phase === 'dealing';
    const lost = forfeited && state.round ? state.round.stake : 0;
    Flow.cancel();
    clearTable();
    state.phase = 'ready';
    if (forfeited) {
      state.streak = 0;
      state.message = {
        title: t('라운드 포기', 'Round forfeited'),
        detail: t(`건 칩 ${fmt(lost)}칩은 돌려받지 못합니다.`, `Your ${fmt(lost)}-chip stake is not returned.`),
        tone: 'lose',
      };
      Sound.play('lose');
    }
    fitBet();
    render();
  }

  function refill() {
    if (!can.refill()) return;
    Flow.cancel();
    clearTable();
    state.phase = 'ready';
    setChips(state.chips + CONFIG.refillChips); // 리필로 늘어난 칩은 최고 연승 기록과 무관
    fitBet();
    Sound.play('chip');
    render();
  }

  /* ===== 11. 일시정지 · 소리 ===== */
  function setPaused(value) {
    if (state.paused === value) return;
    if (value && !can.pause()) return;
    state.paused = value;
    if (value) Flow.hold(); else Flow.resume();
    if (!value && document.activeElement === ui.resume) ui.resume.blur();
    render();
    if (value && !isGuideOpen()) ui.resume.focus({ preventScroll: true });
  }

  const togglePause = () => setPaused(!state.paused);
  const autoPause = () => { setPaused(true); };

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    render();
  }

  /* ===== 12. 입력 ===== */
  /** 마우스로 누른 버튼은 포커스를 놓아 이어지는 Space/Enter가 '대결'로 동작하게 한다 */
  function bind(button, action) {
    button.addEventListener('click', (event) => {
      // shared/bet-multiplier.js가 배수 변경 때 칩 버튼을 대신 클릭한다. 합성 클릭으로는
      // 오디오를 열지 않아야 자동재생 경고가 나지 않는다.
      if (event.isTrusted) Sound.unlock();
      if (event.detail > 0) button.blur();
      action(event);
    });
  }

  function primaryAction() {
    if (state.paused) { setPaused(false); return; }
    if (state.phase === 'dealing') return;
    deal();
  }

  const KEY_ACTIONS = {
    KeyM: toggleMute,
    KeyR: reset,
    KeyP: togglePause,
    Escape: togglePause,
  };

  function onKeyDown(event) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (isGuideOpen()) return; // 인게임 설명 모달이 열려 있으면 게임 단축키를 막는다
    if (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter') {
      // 키보드 포커스가 버튼·링크에 있으면 Enter/Space의 기본 활성화에 맡긴다
      if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) return;
      event.preventDefault();
      Sound.unlock();
      primaryAction();
      return;
    }
    const hand = HAND_KEYS[event.code];
    if (hand) {
      event.preventDefault();
      Sound.unlock();
      selectHand(hand);
      return;
    }
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    event.preventDefault();
    Sound.unlock();
    action();
  }

  /* ===== 13. 시작 ===== */
  applyStaticLanguage();

  handButtons.forEach((button) => bind(button, () => selectHand(button.dataset.hand)));
  chipButtons.forEach((button) => bind(button, () => selectChip(button)));
  bind(ui.deal, deal);
  bind(ui.reset, reset);
  bind(ui.pause, togglePause);
  bind(ui.resume, () => setPaused(false));
  bind(ui.mute, toggleMute);
  bind(ui.refill, refill);

  // 공용 배수 버튼도 마우스로 누르면 포커스를 놓아, 이어지는 Space/Enter가 '대결'로 동작하게 한다.
  document.addEventListener('click', (event) => {
    if (!event.isTrusted || event.detail <= 0 || !(event.target instanceof Element)) return;
    const multButton = event.target.closest('.orca-mult-btn');
    if (multButton) multButton.blur();
  });

  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  // 공용 배수 컨트롤이 칩 금액(data-bet)을 바꾸면 다시 그린다.
  // ×10 등 높은 배수에서 보유 칩이 최소 칩보다 적어져 파산 안내가 필요해지는 경우를 포함한다.
  new MutationObserver(() => render()).observe(ui.betChips, {
    subtree: true, attributes: true, attributeFilter: ['data-bet'],
  });

  // 인게임 설명 모달(? 설명)이 열리면 자동 일시정지하고, 닫히면 계속하기 버튼으로 포커스를 돌린다.
  let guideWasOpen = isGuideOpen();
  function syncGuidePause() {
    const open = isGuideOpen();
    if (open && !state.paused) setPaused(true);
    else if (!open && guideWasOpen && state.paused) ui.resume.focus({ preventScroll: true });
    guideWasOpen = open;
  }
  new MutationObserver(syncGuidePause).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'],
  });

  fitBet();
  BANK.onChange((balance) => { state.chips = balance; fitBet(); render(); });
  render();
})();
