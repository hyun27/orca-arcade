/* Peak Duel - 해 vs 달 하이카드 대결 (비밀 라운지). 무료 연습 칩 전용, 외부 의존성 없음. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const SVG_NS = 'http://www.w3.org/2000/svg'; // SVG 요소 생성용 XML 네임스페이스 (네트워크 요청 아님)
  const BANK = window.ORCA_CHIP_BANK;
  const KEYS = {
    best: 'orcaArcade.peakDuel.best',
    muted: 'orcaArcade.muted',
    lang: 'orcaArcade.lang',
  };
  const CONFIG = {
    startChips: 500,
    refillChips: 500,       // 파산 시 무료 리필 (최고 칩 기록에는 넣지 않음)
    minBaseBet: 10,         // ×1 배수에서 고를 수 있는 가장 작은 칩 (index.html의 첫 칩과 동일)
    defaultBet: 25,
    historyMax: 10,         // 최근 10판 결과 배지
    tieRefundPercent: 50,   // SUN/MOON 베팅이 무승부로 끝나면 돌려주는 비율(%)
    timing: {
      revealSun: 560,       // 딜 후 SUN 카드 공개까지 (ms)
      revealMoon: 560,      // SUN 공개 후 MOON 카드 공개까지 (ms)
      settle: 640,          // MOON 공개 후 판정까지 (ms)
    },
  };
  // pay = 적중 시 돌려받는 총액 배수(건 칩 포함). SUN/MOON 2×, TIE 11×.
  const SIDES = {
    sun: { pay: 2, label: 'SUN', ko: '해' },
    tie: { pay: 11, label: 'TIE', ko: '무승부' },
    moon: { pay: 2, label: 'MOON', ko: '달' },
  };
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']; // 인덱스+1 = 값 (A=1 … K=13)
  const RANK_VALUE = Object.fromEntries(RANKS.map((rank, i) => [rank, i + 1]));
  const SUITS = {
    spade: { ko: '스페이드', en: 'Spades', color: '#1f1b17', path: 'M0 -11C2 -6 10 -2 10 4C10 8 4 9 1.5 5.5L3.5 11H-3.5L-1.5 5.5C-4 9 -10 8 -10 4C-10 -2 -2 -6 0 -11Z' },
    heart: { ko: '하트', en: 'Hearts', color: '#b3261e', path: 'M0 10C-13 1 -11 -9 -5.5 -9C-2.5 -9 0 -7 0 -4.5C0 -7 2.5 -9 5.5 -9C11 -9 13 1 0 10Z' },
    club: { ko: '클럽', en: 'Clubs', color: '#1f1b17', path: 'M-4.8 -5.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM-10 2.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM0.4 2.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM1.3 -2L-1.3 -2L-3.5 11H3.5Z' },
    diamond: { ko: '다이아몬드', en: 'Diamonds', color: '#b3261e', path: 'M0 -11L8.5 0L0 11L-8.5 0Z' },
  };
  const SUIT_ORDER = ['spade', 'heart', 'club', 'diamond'];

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
  const melody = (notes, dur, gap) => notes.map((f, i) => ({ type: 'triangle', from: f, to: f * 1.01, dur, vol: 0.12, at: i * gap }));
  const SFX = {
    chip: [{ type: 'triangle', from: 880, to: 1250, dur: 0.05, vol: 0.1 }, { type: 'triangle', from: 1250, to: 990, dur: 0.06, vol: 0.075, at: 0.05 }],
    flip: [{ type: 'triangle', from: 520, to: 760, dur: 0.07, vol: 0.1 }],
    win: melody([392, 523, 659], 0.17, 0.09),
    tie: melody([392, 523, 659, 784, 1047, 1319], 0.18, 0.08),
    refund: [{ type: 'sine', from: 440, to: 392, dur: 0.16, vol: 0.11 }, { type: 'sine', from: 392, to: 440, dur: 0.14, vol: 0.09, at: 0.14 }],
    lose: [{ type: 'triangle', from: 262, to: 196, dur: 0.18, vol: 0.12 }, { type: 'triangle', from: 196, to: 131, dur: 0.28, vol: 0.12, at: 0.16 }],
  };
  const CARD_NOISE = { dur: 0.07, vol: 0.2, freq: 2400 };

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
    /** 카드가 놓이는 소리: 감쇠하는 노이즈를 대역 필터로 거른다 */
    function card() {
      if (muted || !ctx) return;
      try {
        const buffer = ctx.createBuffer(1, Math.max(1, Math.ceil(ctx.sampleRate * CARD_NOISE.dur)), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        const source = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        source.buffer = buffer;
        filter.type = 'bandpass';
        filter.frequency.value = CARD_NOISE.freq;
        gain.gain.value = CARD_NOISE.vol;
        source.connect(filter).connect(gain).connect(ctx.destination);
        source.start();
      } catch { /* ignore */ }
    }
    return {
      unlock,
      card,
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

  /* ===== 4. 덱과 규칙 (순수 함수, 모든 결과는 Math.random) ===== */
  const Deck = {
    create() {
      const cards = [];
      SUIT_ORDER.forEach((suit) => RANKS.forEach((rank) => cards.push({ suit, rank, value: RANK_VALUE[rank] })));
      return cards;
    },
    /** Fisher-Yates 제자리 섞기 */
    shuffle(cards) {
      for (let i = cards.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      return cards;
    },
    /** 매 라운드 52장 덱을 새로 섞어 서로 다른 두 장을 SUN·MOON에 한 장씩 나눈다 */
    drawPair() {
      const deck = Deck.shuffle(Deck.create());
      return { sun: deck[0], moon: deck[1] };
    },
  };

  const Rules = {
    outcome(sun, moon) {
      if (sun.value === moon.value) return 'tie';
      return sun.value > moon.value ? 'sun' : 'moon';
    },
    /**
     * 라운드 정산(순수 함수). pick·stake는 라운드 시작 때 고정한 스냅샷만 받는다.
     * kind: 'win'(적중) | 'refund'(무승부로 50% 반환) | 'lose'(빗나감)
     */
    settle(pick, stake, outcome) {
      if (pick === outcome) {
        const returned = stake * SIDES[pick].pay;
        return { kind: 'win', returned, net: returned - stake };
      }
      if (outcome === 'tie') {
        const returned = Math.floor((stake * CONFIG.tieRefundPercent) / 100); // 25칩처럼 홀수면 내림
        return { kind: 'refund', returned, net: returned - stake };
      }
      return { kind: 'lose', returned: 0, net: -stake };
    },
  };

  /* ===== 5. 상태 ===== */
  const state = {
    phase: 'ready',           // ready | dealing | result
    paused: false,
    chips: BANK.getBalance(),
    best: 0,
    pick: 'sun',
    bet: CONFIG.defaultBet,   // 지금 고른 칩. 라운드 중에는 round.stake 스냅샷만 사용한다
    streak: 0,
    round: null,              // { pick, stake, sun, moon, outcome, showSun, showMoon, settled, result }
    message: null,            // { title, detail, tone }
    history: [],              // 최근 10판 { outcome, sun, moon, pick, hit, kind, net }
  };
  state.best = Math.max(state.chips, CONFIG.startChips, Store.loadCount(KEYS.best, 0));

  /* ===== 6. 진행 타이머 (예약은 한 번에 하나, 일시정지 동안 남은 시간만큼 멈춤) ===== */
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

  /* ===== 7. 카드 그림 (자체 SVG, viewBox 100 x 140) ===== */
  function svg(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...children);
    return node;
  }
  function svgText(content, attrs) {
    const node = svg('text', attrs);
    node.textContent = content;
    return node;
  }

  const CARD = { cream: '#fffdf8', ink: '#1f1b17', panel: '#2b241d', gold: '#f6d57a', brass: '#d4a644' };
  const PIP = { left: 33, right: 67, scale: 0.8 };
  const pair = (y) => [[PIP.left, y], [PIP.right, y]];
  const PIP_LAYOUT = {
    2: [[50, 30], [50, 110]],
    3: [[50, 30], [50, 70], [50, 110]],
    4: [...pair(30), ...pair(110)],
    5: [...pair(30), [50, 70], ...pair(110)],
    6: [...pair(30), ...pair(70), ...pair(110)],
    7: [...pair(30), [50, 50], ...pair(70), ...pair(110)],
    8: [...pair(30), [50, 50], ...pair(70), [50, 90], ...pair(110)],
    9: [...pair(28), ...pair(56), [50, 70], ...pair(84), ...pair(112)],
    10: [...pair(28), [50, 42], ...pair(56), ...pair(84), [50, 98], ...pair(112)],
  };

  const CardArt = (() => {
    const suitMark = (suit, x, y, scale, flipped = false) => svg('path', {
      d: SUITS[suit].path,
      fill: SUITS[suit].color,
      transform: `translate(${x} ${y})${flipped ? ' rotate(180)' : ''} scale(${scale})`,
    });

    function corner({ suit, rank }, flipped) {
      const index = svgText(rank, {
        x: 14, y: 25, 'text-anchor': 'middle', fill: SUITS[suit].color,
        'font-family': 'system-ui, "Malgun Gothic", sans-serif', 'font-size': rank === '10' ? 15 : 19, 'font-weight': 900,
      });
      return svg('g', flipped ? { transform: 'rotate(180 50 70)' } : {}, [index, suitMark(suit, 14, 36, 0.48)]);
    }

    /** J·Q·K: 짙은 라운지 패널 위에 금색 왕관과 큰 글자, 아래에 문양 */
    function court({ suit, rank }) {
      const frame = svg('rect', { x: 24, y: 17, width: 52, height: 106, rx: 5, fill: CARD.panel, stroke: CARD.brass, 'stroke-width': 2.5 });
      const crown = svg('path', { d: 'M37 34L41 25L46 31L50 22L54 31L59 25L63 34Z', fill: CARD.gold });
      const letter = svgText(rank, {
        x: 50, y: 86, 'text-anchor': 'middle', fill: CARD.gold,
        'font-family': 'Georgia, "Times New Roman", serif', 'font-size': 44, 'font-weight': 900,
      });
      return [frame, crown, letter, suitMark(suit, 50, 105, 0.6)];
    }

    function center(card) {
      const { suit, rank } = card;
      if (rank === 'A') return [suitMark(suit, 50, 70, 2.3)];
      if (PIP_LAYOUT[rank]) return PIP_LAYOUT[rank].map(([x, y]) => suitMark(suit, x, y, PIP.scale, y > 70));
      return court(card);
    }

    return {
      face(card) {
        const base = svg('rect', { x: 2, y: 2, width: 96, height: 136, rx: 8, fill: CARD.cream, stroke: CARD.ink, 'stroke-width': 3 });
        const inner = svg('rect', { x: 7, y: 7, width: 86, height: 126, rx: 5, fill: 'none', stroke: CARD.brass, 'stroke-width': 1, opacity: 0.55 });
        return svg('svg', { viewBox: '0 0 100 140', 'aria-hidden': 'true', focusable: 'false' }, [
          base, inner, ...center(card), corner(card, false), corner(card, true),
        ]);
      },
      back() {
        const parts = [
          svg('path', { d: 'M12 12L88 128M88 12L12 128', stroke: CARD.brass, 'stroke-width': 1, opacity: 0.3 }),
          svg('rect', { x: 3.5, y: 3.5, width: 93, height: 133, rx: 7, fill: CARD.panel, stroke: CARD.brass, 'stroke-width': 3 }),
          svg('rect', { x: 10, y: 10, width: 80, height: 120, rx: 4, fill: 'none', stroke: CARD.brass, 'stroke-width': 1.4, 'stroke-dasharray': '4 3', opacity: 0.8 }),
          svg('circle', { cx: 50, cy: 70, r: 21, fill: '#241f1a', stroke: CARD.gold, 'stroke-width': 2.5 }),
          svg('path', { d: 'M50 55L54.5 65.5L65 70L54.5 74.5L50 85L45.5 74.5L35 70L45.5 65.5Z', fill: CARD.gold }),
        ];
        [[20, 22], [80, 22], [20, 118], [80, 118]].forEach(([cx, cy]) => parts.push(svg('circle', { cx, cy, r: 3, fill: CARD.brass })));
        return svg('svg', { viewBox: '0 0 100 140', 'aria-hidden': 'true', focusable: 'false' }, parts);
      },
    };
  })();

  /* ===== 8. 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), streak: $('streak'), best: $('best'),
    reset: $('resetBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    stage: $('stage'), table: $('table'),
    sunSeat: $('sunSeat'), moonSeat: $('moonSeat'),
    sunSlot: $('sunSlot'), moonSlot: $('moonSlot'),
    sunFront: $('sunFront'), moonFront: $('moonFront'),
    sunBack: $('sunBack'), moonBack: $('moonBack'),
    sunRank: $('sunRank'), moonRank: $('moonRank'),
    message: $('message'), history: $('history'),
    overlay: $('overlay'), resume: $('resumeBtn'),
    betDesk: $('betDesk'), refillDesk: $('refillDesk'),
    sideList: $('sideList'), betChips: $('betChips'),
    deal: $('dealBtn'), betStatus: $('betStatus'),
    refill: $('refillBtn'), refillTitle: $('refillTitle'), refillText: $('refillText'),
  };
  const pickButtons = [...ui.sideList.querySelectorAll('.choice')];
  const chipButtons = [...ui.betChips.querySelectorAll('.chip-btn')];
  const seats = {
    sun: { box: ui.sunSeat, slot: ui.sunSlot, front: ui.sunFront, back: ui.sunBack, rank: ui.sunRank },
    moon: { box: ui.moonSeat, slot: ui.moonSlot, front: ui.moonFront, back: ui.moonBack, rank: ui.moonRank },
  };
  const shown = { sun: null, moon: null }; // 카드 앞면에 지금 그려 둔 카드 객체

  const fmt = (n) => Number(n).toLocaleString('en-US');
  const sideName = (side) => (isEn ? SIDES[side].label : SIDES[side].ko);
  const cardText = (card) => `${card.rank} (${card.value})`;
  const suitName = (suit) => (isEn ? SUITS[suit].en : SUITS[suit].ko);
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

  function chipValues() {
    return chipButtons.map((b) => Number(b.dataset.bet)).filter((n) => Number.isFinite(n) && n > 0);
  }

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

  function recordBest() {
    if (state.chips <= state.best) return;
    state.best = state.chips;
    Store.save(KEYS.best, state.best);
  }

  function ariaForCard(side, card, revealed) {
    const name = t(`${SIDES[side].label}(${SIDES[side].ko})`, SIDES[side].label);
    if (!card) return t(`${name} 카드 준비`, `${name} card ready`);
    if (!revealed) return t(`${name} 카드 뒷면`, `${name} card face down`);
    return t(`${name} ${suitName(card.suit)} ${card.rank} (${card.value})`, `${name} ${card.rank} of ${SUITS[card.suit].en} (${card.value})`);
  }

  function renderSeats() {
    const round = state.round;
    const settled = !!(round && round.settled);
    ['sun', 'moon'].forEach((side) => {
      const view = seats[side];
      const card = round ? round[side] : null;
      const revealed = !!(round && (settled || round[side === 'sun' ? 'showSun' : 'showMoon']));
      if (card && shown[side] !== card) {
        view.front.replaceChildren(CardArt.face(card));
        shown[side] = card;
      } else if (!card && shown[side] !== null) {
        view.front.replaceChildren();
        shown[side] = null;
      }
      view.slot.classList.toggle('revealed', revealed);
      view.rank.hidden = !revealed;
      if (revealed) view.rank.textContent = String(card.value);
      view.box.classList.toggle('winner', settled && round.outcome === side);
      view.box.classList.toggle('tied', settled && round.outcome === 'tie');
      view.slot.setAttribute('aria-label', ariaForCard(side, card, revealed));
    });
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
      title: t('해 또는 달, 혹은 무승부에 거세요', 'Back SUN, MOON, or TIE'),
      detail: t('한 장씩 공개해 높은 카드가 이깁니다. K(13)가 최강!', 'One card each — the higher card wins. K (13) is the peak!'),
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
      pill.className = `hist-pill ${item.outcome}${item.hit ? ' hit' : ''}`;
      pill.textContent = isEn ? SIDES[item.outcome].label : SIDES[item.outcome].ko.slice(0, 1);
      const verdict = item.hit
        ? t('적중', 'hit')
        : item.kind === 'refund' ? t('50% 반환', '50% refunded') : t('빗나감', 'miss');
      const label = t(
        `해 ${cardText(item.sun)} vs 달 ${cardText(item.moon)} · ${SIDES[item.outcome].ko} · ${verdict}`,
        `SUN ${cardText(item.sun)} vs MOON ${cardText(item.moon)} · ${SIDES[item.outcome].label} · ${verdict}`,
      );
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

    renderSeats();
    renderMessage();
    renderHistory();

    pickButtons.forEach((button) => {
      button.disabled = !selectable;
      button.setAttribute('aria-pressed', String(button.dataset.side === state.pick));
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
      ui.betStatus.textContent = `${sideName(state.pick)} · ${fmt(state.bet)}${t('칩', ' chips')}${shortage ? t(' · 보유 칩 부족', ' · not enough chips') : ''}`;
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

  /* ===== 9. 베팅 선택 ===== */
  function selectSide(side) {
    if (!SIDES[side] || !can.select()) return;
    state.pick = side;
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
  function prepareCardsForDeal() {
    ['sun', 'moon'].forEach((side) => {
      const { slot } = seats[side];
      slot.classList.add('instant');
      slot.classList.remove('revealed', 'enter');
    });
  }

  function startEnterAnimation() {
    ['sun', 'moon'].forEach((side) => {
      const { slot } = seats[side];
      slot.classList.remove('instant');
      void slot.offsetWidth; // 리플로우로 같은 애니메이션을 처음부터 다시 재생
      slot.classList.add('enter');
    });
  }

  function clearTable() {
    state.round = null;
    state.message = null;
  }

  function deal() {
    if (!can.bet()) return;
    const pick = state.pick;
    const stake = state.bet; // 스냅샷: 차감·정산·표시는 모두 이 값 하나만 쓴다
    const { sun, moon } = Deck.drawPair();
    const outcome = Rules.outcome(sun, moon);

    prepareCardsForDeal();
    state.round = { pick, stake, sun, moon, outcome, showSun: false, showMoon: false, settled: false, result: null };
    state.phase = 'dealing';
    state.message = {
      title: t('카드를 나누는 중…', 'Dealing…'),
      detail: t(`${sideName(pick)}에 ${fmt(stake)}칩 · 라운드 중에는 선택이 잠깁니다`, `${sideName(pick)} · ${fmt(stake)} chips locked for this round`),
      tone: '',
    };
    setChips(state.chips - stake); // 먼저 차감해 새로고침으로 패배를 무를 수 없게 한다
    render();
    startEnterAnimation();
    Sound.card();
    Flow.after(CONFIG.timing.revealSun, revealSunCard);
  }

  function revealSunCard() {
    if (!state.round) return;
    state.round.showSun = true;
    Sound.play('flip');
    Flow.after(CONFIG.timing.revealMoon, revealMoonCard);
    render();
  }

  function revealMoonCard() {
    if (!state.round) return;
    state.round.showMoon = true;
    Sound.play('flip');
    Flow.after(CONFIG.timing.settle, settle);
    render();
  }

  function describeRound(round) {
    const { pick, stake, outcome, sun, moon, result } = round;
    const detail = t(
      `해 ${cardText(sun)} vs 달 ${cardText(moon)} · 내 선택 ${sideName(pick)}`,
      `SUN ${cardText(sun)} vs MOON ${cardText(moon)} · Picked ${sideName(pick)}`,
    );
    if (result.kind === 'win') {
      return {
        title: t(`${sideName(outcome)} 적중! +${fmt(result.net)}칩`, `${sideName(outcome)} HIT! +${fmt(result.net)} chips`),
        detail,
        tone: 'win',
      };
    }
    if (result.kind === 'refund') {
      return {
        title: t(`무승부 · 베팅액 50% 반환 (+${fmt(result.returned)}칩)`, `Tie · 50% refunded (+${fmt(result.returned)} chips)`),
        detail,
        tone: 'refund',
      };
    }
    return {
      title: t(`${sideName(outcome)} 승리 · 빗나감 −${fmt(stake)}칩`, `${sideName(outcome)} wins · Miss −${fmt(stake)} chips`),
      detail,
      tone: 'lose',
    };
  }

  function settle() {
    const round = state.round;
    if (!round || round.settled) return;
    const { pick, stake, outcome, sun, moon } = round;
    const result = Rules.settle(pick, stake, outcome); // 스냅샷(pick·stake)만 사용

    round.settled = true;
    round.result = result;
    setChips(state.chips + result.returned);
    recordBest();
    if (result.kind === 'win') state.streak += 1;
    else state.streak = 0;

    state.phase = 'result';
    state.message = describeRound(round);
    state.history.unshift({ outcome, sun, moon, pick, hit: pick === outcome, kind: result.kind, net: result.net });
    if (state.history.length > CONFIG.historyMax) state.history.pop();

    if (result.kind === 'win') Sound.play(pick === 'tie' ? 'tie' : 'win');
    else if (result.kind === 'refund') Sound.play('refund');
    else Sound.play('lose');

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
    setChips(state.chips + CONFIG.refillChips); // 리필로 늘어난 칩은 최고 기록에 넣지 않는다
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
  const autoPause = () => { if (!isGuideOpen()) setPaused(true); };

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    render();
  }

  /* ===== 12. 입력 ===== */
  /** 마우스로 누른 버튼은 포커스를 놓아 이어지는 Space/Enter가 '딜'로 동작하게 한다 */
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
    Digit1: () => selectSide('sun'), Numpad1: () => selectSide('sun'),
    Digit2: () => selectSide('tie'), Numpad2: () => selectSide('tie'),
    Digit3: () => selectSide('moon'), Numpad3: () => selectSide('moon'),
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
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    event.preventDefault();
    Sound.unlock();
    action();
  }

  /* ===== 13. 시작 ===== */
  applyStaticLanguage();
  ui.sunBack.replaceChildren(CardArt.back());
  ui.moonBack.replaceChildren(CardArt.back());

  pickButtons.forEach((button) => bind(button, () => selectSide(button.dataset.side)));
  chipButtons.forEach((button) => bind(button, () => selectChip(button)));
  bind(ui.deal, deal);
  bind(ui.reset, reset);
  bind(ui.pause, togglePause);
  bind(ui.resume, () => setPaused(false));
  bind(ui.mute, toggleMute);
  bind(ui.refill, refill);

  // 공용 배수 버튼도 마우스로 누르면 포커스를 놓아, 이어지는 Space/Enter가 '딜'로 동작하게 한다.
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

  fitBet();
  BANK.onChange((balance) => { state.chips = balance; fitBet(); render(); });
  render();
})();
