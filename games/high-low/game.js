/* High-Low - 무료 연습 칩으로 즐기는 높음/낮음 연승 카드 게임 (외부 의존성 없음) */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const CONFIG = {
    startChips: 500,
    refillChips: 500,
    stakes: [10, 25, 50, 100, 250, 500],
    reshuffleAt: 12,      // 예측 직전 남은 카드가 이보다 적으면 새로 섞는다
    returnRate: 0.96,     // 확률상 공정한 배수에 곱하는 환원율
    historySize: 8,
    revealDelay: 750,     // 결과를 보여 준 뒤 다음 예측까지의 간격(ms)
  };
  const PALETTE = {
    ink: '#141414', red: '#d93b2b', card: '#fffdf8', paper: '#ebe3d3',
    ochre: '#f5b82e', cobalt: '#1d4ed8', forest: '#166534',
  };
  const CHIP_TONES = [PALETTE.cobalt, PALETTE.forest, PALETTE.red, PALETTE.ink];
  const BANK = window.ORCA_CHIP_BANK;
  const KEYS = {
    best: 'orcaArcade.highLow.best',
    bestStreak: 'orcaArcade.highLow.bestStreak',
    muted: 'orcaArcade.muted',
  };
  const melody = (notes, step) => notes.map((f, i) => ({ type: 'triangle', from: f, to: f * 1.01, dur: 0.17, vol: 0.13, at: i * step }));
  const SFX = {
    chip: [{ type: 'triangle', from: 880, to: 1250, dur: 0.05, vol: 0.12 }, { type: 'triangle', from: 1250, to: 990, dur: 0.06, vol: 0.09, at: 0.05 }],
    push: [{ type: 'sine', from: 392, to: 390, dur: 0.18, vol: 0.12 }],
    win: melody([523, 659], 0.08),
    cash: melody([392, 523, 659, 784], 0.08),
    lose: [{ type: 'triangle', from: 262, to: 196, dur: 0.18, vol: 0.13 }, { type: 'triangle', from: 196, to: 131, dur: 0.28, vol: 0.13, at: 0.16 }],
  };
  const CARD_NOISE = { dur: 0.07, vol: 0.22, freq: 2600 };

  /* ===== 저장소 (차단돼도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
    /** 0 이상의 정수만 인정하고, 없거나 손상된 값은 fallback */
    loadCount(key, fallback) {
      const raw = Store.load(key);
      return raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : fallback;
    },
  };

  /* ===== 효과음 (Web Audio 합성) ===== */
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
    /** 종이 스치는 소리: 감쇠하는 노이즈를 대역 필터로 거른다 */
    function card() {
      if (muted || !ctx) return;
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * CARD_NOISE.dur), ctx.sampleRate);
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

  /* ===== 카드 덱 ===== */
  const SUITS = {
    spade: { name: '스페이드', color: PALETTE.ink, path: 'M0 -11C2 -6 10 -2 10 4C10 8 4 9 1.5 5.5L3.5 11H-3.5L-1.5 5.5C-4 9 -10 8 -10 4C-10 -2 -2 -6 0 -11Z' },
    heart: { name: '하트', color: PALETTE.red, path: 'M0 10C-13 1 -11 -9 -5.5 -9C-2.5 -9 0 -7 0 -4.5C0 -7 2.5 -9 5.5 -9C11 -9 13 1 0 10Z' },
    club: { name: '클럽', color: PALETTE.ink, path: 'M-4.8 -5.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM-10 2.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM0.4 2.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM1.3 -2L-1.3 -2L-3.5 11H3.5Z' },
    diamond: { name: '다이아몬드', color: PALETTE.red, path: 'M0 -11L8.5 0L0 11L-8.5 0Z' },
  };
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  const Deck = {
    create: () => Object.keys(SUITS).flatMap((suit) => RANKS.map((rank) => ({ suit, rank }))),
    /** Fisher-Yates (제자리 섞기) */
    shuffle(cards) {
      for (let i = cards.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      return cards;
    },
    /** A = 1(가장 낮음) ... K = 13(가장 높음) */
    value: (card) => RANKS.indexOf(card.rank) + 1,
  };

  const cardName = (card) => `${SUITS[card.suit].name} ${card.rank}`;

  /* ===== 규칙 (순수 함수, 배수는 오차가 없도록 1/100 단위 정수로 다룬다) ===== */
  const Rules = {
    /** 남은 카드로 확률과 배수를 구한다. 같은 숫자는 무승부라 배수 계산에서 뺀다. */
    odds(anchor, shoe) {
      const base = Deck.value(anchor);
      const high = shoe.filter((card) => Deck.value(card) > base).length;
      const low = shoe.filter((card) => Deck.value(card) < base).length;
      const quote = (wins) => ({
        possible: wins > 0,
        chance: wins / shoe.length,
        step: wins ? Math.max(100, Math.round(((high + low) / wins) * CONFIG.returnRate * 100)) : 0,
      });
      return { high: quote(high), low: quote(low) };
    },
    judge(guess, anchor, next) {
      const diff = Deck.value(next) - Deck.value(anchor);
      if (diff === 0) return 'push';
      return (diff > 0) === (guess === 'high') ? 'win' : 'lose';
    },
    grow: (multiplier, step) => Math.round((multiplier * step) / 100),
    pot: (stake, multiplier) => Math.floor((stake * multiplier) / 100),
  };

  /* ===== 상태 ===== */
  const MIN_STAKE = Math.min(...CONFIG.stakes);
  const state = {
    phase: 'betting',   // betting | guess | reveal
    paused: false,
    chips: BANK.getBalance(),
    best: 0,
    bestStreak: Store.loadCount(KEYS.bestStreak, 0),
    stake: MIN_STAKE,
    streak: 0,
    multiplier: 100,
    shoe: Deck.shuffle(Deck.create()),
    anchor: null,
    next: null,
    history: [],
    reshuffled: false,  // 직전에 덱을 새로 섞었는지 (안내 문구용)
    message: null,      // { title, text, tone }
  };
  state.best = Math.max(state.chips, CONFIG.startChips, Store.loadCount(KEYS.best, 0));

  function setChips(value) {
    state.chips = value;
    state.best = Math.max(state.best, value);
    BANK.setBalance(state.chips);
    Store.save(KEYS.best, state.best);
  }

  function drawCard() {
    const card = state.shoe.pop();
    state.history = [...state.history, card].slice(-CONFIG.historySize);
    Sound.card();
    return card;
  }

  /** 표시한 확률이 실제와 어긋나지 않도록 예측을 받기 전에 섞는다. 기준 카드는 덱에서 뺀다. */
  function ensureShoe() {
    state.reshuffled = state.shoe.length < CONFIG.reshuffleAt;
    if (!state.reshuffled) return;
    const { anchor } = state;
    state.shoe = Deck.shuffle(Deck.create().filter((card) => !(card.suit === anchor.suit && card.rank === anchor.rank)));
  }

  /* ===== 진행 타이머 (예약은 한 번에 하나, 일시정지 동안 멈춤) ===== */
  const Flow = (() => {
    let timer = 0;
    let pending = null;
    const arm = () => { timer = setTimeout(() => { const { fn } = pending; pending = null; fn(); }, pending.delay); };
    return {
      after(delay, fn) { clearTimeout(timer); pending = { delay, fn }; if (!state.paused) arm(); },
      cancel() { clearTimeout(timer); pending = null; },
      hold() { clearTimeout(timer); },
      resume() { if (pending) arm(); },
    };
  })();

  /* ===== SVG 카드 그리기 (viewBox 100 x 140) ===== */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...children);
    return node;
  }

  const PIP = { left: 32, mid: 50, right: 68, scale: 0.86 };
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
  // 그림 카드 머리 장식 (도형만으로 구성한 자체 디자인)
  const HEADWEAR = {
    J: 'M37 40L39 30H61L64 40ZM58 30L70 19L64 34Z',
    Q: 'M37 40L35 29L43 34L50 25L57 34L65 29L63 40Z',
    K: 'M36 40V24L43 31L50 21L57 31L64 24V40Z',
  };

  const CardArt = (() => {
    const suitMark = (suit, x, y, scale, flipped = false) => svg('path', {
      d: SUITS[suit].path,
      fill: SUITS[suit].color,
      transform: `translate(${x} ${y})${flipped ? ' rotate(180)' : ''} scale(${scale})`,
    });
    const sheet = (fill) => svg('rect', { x: 1.5, y: 1.5, width: 97, height: 137, rx: 5, fill, stroke: PALETTE.ink, 'stroke-width': 3 });

    function corner({ suit, rank }, flipped) {
      const text = svg('text', {
        x: 13, y: 21, 'text-anchor': 'middle', fill: SUITS[suit].color,
        'font-family': 'system-ui, sans-serif', 'font-size': 18, 'font-weight': 900,
        'letter-spacing': rank === '10' ? -2 : 0,
      });
      text.textContent = rank;
      return svg('g', flipped ? { transform: 'rotate(180 50 70)' } : {}, [text, suitMark(suit, 13, 31, 0.55)]);
    }

    /** 위쪽 반신. 아래쪽은 같은 그림을 180도 돌려 쓴다. */
    function courtHalf({ suit, rank }, flipped) {
      const { color } = SUITS[suit];
      const shape = (d, fill) => svg('path', { d, fill, stroke: PALETTE.ink, 'stroke-width': 2, 'stroke-linejoin': 'round' });
      const hair = rank === 'Q' ? 'M36 40H64L68 60H32Z' : 'M38 40H62V54H38Z';
      return svg('g', flipped ? { transform: 'rotate(180 50 70)' } : {}, [
        shape(hair, PALETTE.ink),
        shape('M25 70L31 59L50 55L69 59L75 70Z', color),
        shape('M43 56L50 70L57 56Z', PALETTE.ochre),
        shape('M41 40H59V50L50 58L41 50Z', PALETTE.card),
        shape(HEADWEAR[rank], PALETTE.ochre),
        svg('path', { d: 'M45 45.5h2M53 45.5h2M48 52h4', stroke: PALETTE.ink, 'stroke-width': 1.8 }),
        suitMark(suit, 31, 21, 0.38),
      ]);
    }

    function center(card) {
      const { suit, rank } = card;
      if (rank === 'A') return [suitMark(suit, 50, 70, 2.5)];
      if (HEADWEAR[rank]) {
        return [
          svg('rect', { x: 25, y: 14, width: 50, height: 112, fill: PALETTE.paper, stroke: PALETTE.ink, 'stroke-width': 2 }),
          courtHalf(card, false),
          courtHalf(card, true),
          svg('path', { d: 'M25 70H75', stroke: PALETTE.ink, 'stroke-width': 2 }),
        ];
      }
      return PIP_LAYOUT[rank].map(([x, y]) => suitMark(suit, x, y, PIP.scale, y > 70));
    }

    function back() {
      const marks = [];
      for (let row = 0; row < 9; row += 1) {
        for (let col = 0; col < 6; col += 1) {
          const x = 17.5 + col * 13;
          const y = 18 + row * 13;
          marks.push(`M${x} ${y - 4}l4 4l-4 4l-4 -4Z`);
        }
      }
      return [
        sheet(PALETTE.card),
        svg('rect', { x: 8, y: 8, width: 84, height: 124, fill: PALETTE.red, stroke: PALETTE.ink, 'stroke-width': 2 }),
        svg('path', { d: marks.join(''), fill: PALETTE.card, opacity: 0.55 }),
      ];
    }

    return {
      /** 기록 줄에 쓰는 작은 문양 */
      emblem: (suit) => svg('svg', { viewBox: '-12 -12 24 24', 'aria-hidden': 'true' }, [suitMark(suit, 0, 0, 1)]),
      create(card) {
        const faceDown = card === null;
        const label = faceDown ? '뒤집힌 카드' : cardName(card);
        const parts = faceDown ? back() : [sheet(PALETTE.card), corner(card, false), corner(card, true), ...center(card)];
        return svg('svg', { viewBox: '0 0 100 140', role: 'img', 'aria-label': label }, parts);
      },
    };
  })();

  /* ===== 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), best: $('best'), bestStreak: $('bestStreak'), shoe: $('shoe'),
    table: $('table'), overlay: $('overlay'), message: $('message'), ladder: $('ladder'), history: $('history'),
    anchor: $('anchorCard'), next: $('nextCard'),
    streak: $('streak'), multiplier: $('multiplier'), pot: $('pot'), potLabel: $('potLabel'),
    betRow: $('betRow'), actionRow: $('actionRow'), refillRow: $('refillRow'), chipList: $('chipList'),
    deal: $('dealBtn'), high: $('highBtn'), low: $('lowBtn'), cash: $('cashBtn'), refill: $('refillBtn'),
    highOdds: $('highOdds'), lowOdds: $('lowOdds'), cashAmount: $('cashAmount'),
    reset: $('resetBtn'), pause: $('pauseBtn'), resume: $('resumeBtn'), mute: $('muteBtn'),
  };
  const fmt = (n) => n.toLocaleString('ko-KR');
  const fmtTimes = (hundredths) => `×${(hundredths / 100).toLocaleString('ko-KR', { minimumFractionDigits: 2 })}`;
  const isBroke = () => state.chips < MIN_STAKE;
  const currentPot = () => Rules.pot(state.stake, state.multiplier);

  const can = {
    bet: () => !state.paused && state.phase === 'betting' && !isBroke(),
    guess: () => !state.paused && state.phase === 'guess',
    cashOut: () => can.guess() && state.streak > 0,
    refill: () => !state.paused && state.phase === 'betting' && isBroke(),
    reset: () => !state.paused && (state.phase !== 'betting' || state.anchor !== null),
  };

  /** 카드가 바뀐 자리만 다시 그린다. card가 null이면 뒷면. */
  function renderCard(holder, card) {
    const key = card ? `${card.suit}-${card.rank}` : 'back';
    if (holder.dataset.key === key) return;
    const node = document.createElement('div');
    node.className = card && holder === ui.next ? 'playing-card flip' : 'playing-card';
    node.appendChild(CardArt.create(card));
    holder.dataset.key = key;
    holder.replaceChildren(node);
  }

  function renderLadder() {
    const here = state.anchor ? Deck.value(state.anchor) : 0;
    [...ui.ladder.children].forEach((rung, i) => {
      const value = i + 1;
      const zone = !here ? '' : value === here ? ' here' : value < here ? ' below' : ' above';
      rung.className = `rung${zone}`;
    });
  }

  function renderHistory() {
    const nodes = Array.from({ length: CONFIG.historySize }, (_, i) => {
      const card = state.history[i];
      const item = document.createElement('li');
      item.className = 'mini blank';
      if (!card) {
        item.setAttribute('aria-hidden', 'true');
        return item;
      }
      const latest = i === state.history.length - 1;
      item.className = `mini${SUITS[card.suit].color === PALETTE.red ? ' red' : ''}${latest ? ' latest' : ''}`;
      const rank = document.createElement('span');
      rank.textContent = card.rank;
      item.append(rank, CardArt.emblem(card.suit));
      item.setAttribute('aria-label', cardName(card));
      return item;
    });
    ui.history.replaceChildren(...nodes);
  }

  function currentMessage() {
    if (state.message) return state.message;
    if (state.phase === 'guess') {
      const text = state.reshuffled ? '덱을 새로 섞었어요 · 같은 숫자는 무승부'
        : state.streak ? '계속 도전하거나 캐시아웃으로 칩을 챙기세요.' : '한 번 맞히면 캐시아웃할 수 있어요 · 같은 숫자는 무승부';
      return { title: `다음 카드는 ${state.anchor.rank}보다 높을까요, 낮을까요?`, text };
    }
    if (isBroke()) return { title: '칩이 모두 떨어졌어요', text: '무료 칩을 받고 다시 연습해 보세요.' };
    return { title: '칩을 고르고 시작하세요', text: 'A가 가장 낮고 K가 가장 높습니다 · 같은 숫자는 무승부' };
  }

  function renderMessage() {
    const { title, text, tone } = currentMessage();
    ui.message.className = `message${tone ? ` ${tone}` : ''}`;
    if (ui.message.dataset.shown === title + text) return; // 같은 문구를 다시 낭독하지 않게 한다
    ui.message.dataset.shown = title + text;
    const strong = document.createElement('strong');
    const span = document.createElement('span');
    strong.textContent = title;
    span.textContent = text;
    ui.message.replaceChildren(strong, span);
  }

  function renderActions() {
    const quotes = state.phase === 'guess' ? Rules.odds(state.anchor, state.shoe) : null;
    const show = (button, label, quote) => {
      button.disabled = !can.guess() || !quote.possible;
      if (!quote || state.paused) label.textContent = '–';
      else label.textContent = quote.possible ? `${fmtTimes(quote.step)} · ${Math.round(quote.chance * 100)}%` : '남은 카드 없음';
    };
    show(ui.high, ui.highOdds, quotes && quotes.high);
    show(ui.low, ui.lowOdds, quotes && quotes.low);
    ui.cash.disabled = !can.cashOut();
    ui.cashAmount.textContent = state.streak ? `${fmt(currentPot())}칩 받기` : '1연승부터';
  }

  function render() {
    const inRound = state.phase !== 'betting';
    ui.chips.textContent = fmt(state.chips);
    ui.best.textContent = fmt(state.best);
    ui.bestStreak.textContent = fmt(state.bestStreak);
    ui.shoe.textContent = String(state.shoe.length);
    ui.streak.textContent = fmt(state.streak);
    ui.multiplier.textContent = fmtTimes(state.multiplier);
    ui.potLabel.textContent = inRound && state.streak ? '쌓인 칩' : '베팅';
    ui.pot.textContent = fmt(inRound ? currentPot() : state.stake);
    renderCard(ui.anchor, state.anchor);
    renderCard(ui.next, state.next);
    renderLadder();
    renderHistory();
    renderMessage();
    renderActions();

    ui.betRow.hidden = inRound || isBroke();
    ui.actionRow.hidden = !inRound;
    ui.refillRow.hidden = inRound || !isBroke();
    [...ui.chipList.children].forEach((chip) => {
      const value = Number(chip.dataset.value);
      chip.disabled = !can.bet() || value > state.chips;
      chip.setAttribute('aria-pressed', String(value === state.stake));
    });
    ui.deal.disabled = !can.bet();
    ui.refill.disabled = !can.refill();
    ui.reset.disabled = !can.reset();
    ui.reset.textContent = inRound ? '라운드 포기' : '테이블 정리';

    ui.table.classList.toggle('covered', state.paused);
    ui.overlay.hidden = !state.paused;
    ui.pause.textContent = state.paused ? '계속하기' : '일시정지';
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  /* ===== 베팅 ===== */
  function clearTable() {
    state.anchor = null;
    state.next = null;
    state.streak = 0;
    state.multiplier = 100;
    state.message = null;
  }

  /** 보유 칩으로 걸 수 없는 베팅은 가능한 가장 큰 칩으로 낮춘다 */
  function fitStake() {
    if (state.stake <= state.chips || isBroke()) return;
    state.stake = Math.max(...CONFIG.stakes.filter((value) => value <= state.chips));
  }

  function selectStake(value) {
    if (!can.bet() || value > state.chips) return;
    clearTable();
    state.stake = value;
    Sound.play('chip');
    render();
  }

  function refill() {
    if (!can.refill()) return;
    clearTable();
    setChips(state.chips + CONFIG.refillChips);
    fitStake();
    Sound.play('chip');
    render();
  }

  /** 라운드 중이면 건 칩을 잃고 포기하고, 아니면 테이블만 비운다 */
  function reset() {
    if (!can.reset()) return;
    const forfeited = state.phase !== 'betting';
    Flow.cancel();
    clearTable();
    if (forfeited) endRound({ title: '라운드 포기', text: `건 칩 ${fmt(state.stake)}개를 잃었습니다.`, tone: 'lose' }, 'lose');
    else render();
  }

  /* ===== 라운드 ===== */
  function deal() {
    if (!can.bet()) return;
    clearTable();
    setChips(state.chips - state.stake); // 먼저 차감해 새로고침으로 패배를 무를 수 없게 한다
    state.anchor = drawCard();
    askGuess();
  }

  function askGuess() {
    ensureShoe();
    state.phase = 'guess';
    state.message = null;
    render();
  }

  function guess(side) {
    if (!can.guess()) return;
    const quote = Rules.odds(state.anchor, state.shoe)[side];
    if (!quote.possible) return;
    state.next = drawCard();
    const outcome = Rules.judge(side, state.anchor, state.next);
    const cards = `${state.anchor.rank} → ${state.next.rank}`;
    if (outcome === 'lose') {
      endRound({ title: '빗나갔어요', text: `${cards}${state.streak ? ` · ${fmt(state.streak)}연승에서 종료` : ''} · −${fmt(state.stake)}칩`, tone: 'lose' }, 'lose');
      return;
    }
    if (outcome === 'win') {
      state.streak += 1;
      state.multiplier = Rules.grow(state.multiplier, quote.step);
      if (state.streak > state.bestStreak) {
        state.bestStreak = state.streak;
        Store.save(KEYS.bestStreak, state.bestStreak);
      }
      state.message = { title: `적중! ${fmt(state.streak)}연승`, text: `${cards} · 쌓인 칩 ${fmt(currentPot())}`, tone: 'win' };
    } else {
      state.message = { title: '무승부', text: `${cards} · 연승은 그대로, 카드만 바뀝니다.`, tone: 'push' };
    }
    state.phase = 'reveal';
    Sound.play(outcome);
    Flow.after(CONFIG.revealDelay, advance);
    render();
  }

  /** 뒤집은 카드가 새 기준 카드가 된다 */
  function advance() {
    state.anchor = state.next;
    state.next = null;
    askGuess();
  }

  function cashOut() {
    if (!can.cashOut()) return;
    const pot = currentPot();
    const net = pot - state.stake;
    setChips(state.chips + pot);
    endRound({ title: `${fmt(pot)}칩 캐시아웃!`, text: `${fmt(state.streak)}연승 · ${net ? `순이익 +${fmt(net)}칩` : '본전'}`, tone: 'win' }, 'cash');
  }

  function endRound(message, sound) {
    state.phase = 'betting';
    state.message = message;
    fitStake();
    Sound.play(sound);
    render();
  }

  /* ===== 일시정지 · 소리 ===== */
  function setPaused(value) {
    if (state.paused === value) return;
    state.paused = value;
    if (value) Flow.hold();
    else Flow.resume();
    render();
    if (value) ui.resume.focus({ preventScroll: true });
  }

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    render();
  }

  /* ===== 입력 ===== */
  function buildStatic() {
    CONFIG.stakes.forEach((value, i) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.dataset.value = String(value);
      chip.style.setProperty('--tone', CHIP_TONES[i % CHIP_TONES.length]);
      chip.textContent = String(value);
      chip.setAttribute('aria-label', `${value}칩 베팅`);
      ui.chipList.appendChild(chip);
      bind(chip, () => selectStake(value));
    });
    RANKS.forEach((rank) => {
      const rung = document.createElement('span');
      rung.textContent = rank;
      ui.ladder.appendChild(rung);
    });
    ui.refill.textContent = `무료 칩 리필 (+${fmt(CONFIG.refillChips)})`;
  }

  /** 마우스로 누른 버튼은 포커스를 놓아 이어지는 Enter가 '시작'으로 동작하게 한다 */
  function bind(button, action) {
    button.addEventListener('click', (event) => {
      Sound.unlock();
      if (event.detail > 0) button.blur();
      action();
    });
  }

  const togglePause = () => setPaused(!state.paused);
  const guessHigh = () => guess('high');
  const guessLow = () => guess('low');
  const KEY_ACTIONS = {
    Space: deal, Enter: deal, NumpadEnter: deal,
    Digit1: guessHigh, Numpad1: guessHigh, ArrowUp: guessHigh,
    Digit2: guessLow, Numpad2: guessLow, ArrowDown: guessLow,
    Digit3: cashOut, Numpad3: cashOut,
    KeyR: reset, KeyM: toggleMute, KeyP: togglePause, Escape: togglePause,
  };

  function onKeyDown(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    // 라운드 밖에서는 방향키를 페이지 스크롤에 양보한다
    if (event.code.startsWith('Arrow') && state.phase === 'betting') return;
    // 키보드로 버튼·링크에 포커스를 둔 경우 Enter는 그 요소의 기본 동작에 맡긴다
    if (action === deal && event.code !== 'KeyD' && event.target.closest('button, a')) return;
    event.preventDefault();
    if (event.repeat) return;
    Sound.unlock();
    action();
  }

  buildStatic();
  fitStake();
  bind(ui.deal, deal);
  bind(ui.high, guessHigh);
  bind(ui.low, guessLow);
  bind(ui.cash, cashOut);
  bind(ui.refill, refill);
  bind(ui.reset, reset);
  bind(ui.pause, togglePause);
  bind(ui.resume, () => setPaused(false));
  bind(ui.mute, toggleMute);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase !== 'betting') setPaused(true);
  });
  BANK.onChange((balance) => {
    state.chips = balance;
    if (state.phase === 'betting') fitStake();
    render();
  });
  render();
})();
