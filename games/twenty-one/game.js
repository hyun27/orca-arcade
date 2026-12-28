/* Twenty-One - 무료 연습 칩으로 즐기는 21 카드 게임 (외부 의존성 없음) */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const CONFIG = {
    startChips: 500,
    refillChips: 500,
    betChips: [10, 25, 50, 100, 250, 500],
    target: 21,
    dealerStand: 17,
    reshuffleAt: 15,          // 딜 직전 남은 카드가 이보다 적으면 새로 섞는다
    returns: { natural: 2.5, win: 2, push: 1, lose: 0 }, // 건 칩 대비 돌려받는 배수
    dealDelay: 260,
    dealerDelay: 620,
    settleDelay: 380,
  };
  const PALETTE = {
    ink: '#141414', red: '#d93b2b', card: '#fffdf8', paper: '#ebe3d3',
    ochre: '#f5b82e', cobalt: '#1d4ed8', forest: '#166534',
  };
  const CHIP_TONES = [PALETTE.cobalt, PALETTE.forest, PALETTE.red, PALETTE.ink];
  const BANK = window.ORCA_CHIP_BANK;
  const KEYS = {
    best: 'orcaArcade.twentyOne.best',
    muted: 'orcaArcade.muted',
  };
  const SFX = {
    chip: [{ type: 'triangle', from: 880, to: 1250, dur: 0.05, vol: 0.12 }, { type: 'triangle', from: 1250, to: 990, dur: 0.06, vol: 0.09, at: 0.05 }],
    push: [{ type: 'sine', from: 392, to: 390, dur: 0.18, vol: 0.12 }],
    win: [392, 523, 659].map((f, i) => ({ type: 'triangle', from: f, to: f * 1.01, dur: 0.17, vol: 0.13, at: i * 0.09 })),
    natural: [392, 523, 659, 784, 1047].map((f, i) => ({ type: 'triangle', from: f, to: f * 1.01, dur: 0.18, vol: 0.13, at: i * 0.08 })),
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
    same: (a, b) => a.suit === b.suit && a.rank === b.rank,
  };

  /* ===== 패 계산 (순수 함수) ===== */
  const Hand = {
    rankValue: (rank) => (rank === 'A' ? 1 : Math.min(10, Number(rank) || 10)),
    /** 버스트하지 않는 한 에이스 한 장을 11로 센다 */
    evaluate(cards) {
      const hard = cards.reduce((sum, { rank }) => sum + Hand.rankValue(rank), 0);
      const soft = cards.some(({ rank }) => rank === 'A') && hard + 10 <= CONFIG.target;
      const total = soft ? hard + 10 : hard;
      return { total, soft, bust: total > CONFIG.target, natural: cards.length === 2 && total === CONFIG.target };
    },
    compare(playerCards, dealerCards) {
      const player = Hand.evaluate(playerCards);
      const dealer = Hand.evaluate(dealerCards);
      if (player.bust) return 'lose';
      if (player.natural || dealer.natural) {
        if (player.natural && dealer.natural) return 'push';
        return player.natural ? 'natural' : 'lose';
      }
      if (dealer.bust || player.total > dealer.total) return 'win';
      return player.total === dealer.total ? 'push' : 'lose';
    },
  };

  /* ===== 상태 ===== */
  const state = {
    phase: 'betting',   // betting | dealing | player | dealer
    paused: false,
    chips: BANK.getBalance(),
    best: 0,
    bet: 0,             // 선택한 기본 베팅
    stake: 0,           // 이번 라운드에 실제로 건 칩 (더블 다운 포함)
    shoe: Deck.shuffle(Deck.create()),
    player: [],
    dealer: [],
    holeHidden: true,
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
    if (!state.shoe.length) { // 라운드 도중 바닥나면 테이블 위 카드를 뺀 나머지를 다시 섞는다
      const onTable = [...state.player, ...state.dealer];
      state.shoe = Deck.shuffle(Deck.create().filter((card) => !onTable.some((used) => Deck.same(card, used))));
    }
    return state.shoe.pop();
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
      create(card, faceDown) {
        const label = faceDown ? '뒤집힌 카드' : `${SUITS[card.suit].name} ${card.rank}`;
        const parts = faceDown ? back() : [sheet(PALETTE.card), corner(card, false), corner(card, true), ...center(card)];
        return svg('svg', { viewBox: '0 0 100 140', role: 'img', 'aria-label': label }, parts);
      },
    };
  })();

  /* ===== 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), bet: $('bet'), best: $('best'), shoe: $('shoe'),
    table: $('table'), overlay: $('overlay'), message: $('message'),
    dealerHand: $('dealerHand'), playerHand: $('playerHand'), dealerTotal: $('dealerTotal'), playerTotal: $('playerTotal'),
    betRow: $('betRow'), actionRow: $('actionRow'), refillRow: $('refillRow'), chipList: $('chipList'),
    deal: $('dealBtn'), hit: $('hitBtn'), stand: $('standBtn'), double: $('doubleBtn'), refill: $('refillBtn'),
    reset: $('resetBtn'), pause: $('pauseBtn'), resume: $('resumeBtn'), mute: $('muteBtn'),
  };
  const fmt = (n) => n.toLocaleString('ko-KR');

  const can = {
    bet: () => !state.paused && state.phase === 'betting' && state.chips > 0,
    deal: () => can.bet() && state.bet > 0,
    act: () => !state.paused && state.phase === 'player',
    double: () => can.act() && state.player.length === 2 && state.chips >= state.stake,
    refill: () => !state.paused && state.phase === 'betting' && state.chips === 0,
    reset: () => !state.paused && (state.phase !== 'betting' || state.bet > 0 || state.player.length > 0),
  };

  /** 이미 놓인 카드는 그대로 두고 새 카드나 뒤집힌 카드만 갈아 끼운다 */
  function renderHand(root, cards, hiddenIndex) {
    const keys = cards.map((card, i) => (i === hiddenIndex ? 'back' : `${card.suit}-${card.rank}`));
    const nodes = keys.map((key, i) => {
      const old = root.children[i];
      if (old && old.dataset.key === key) return old;
      const node = document.createElement('div');
      node.className = old && old.dataset.key === 'back' ? 'playing-card flip' : 'playing-card';
      node.dataset.key = key;
      node.appendChild(CardArt.create(cards[i], i === hiddenIndex));
      return node;
    });
    if (!nodes.length) {
      if (root.firstElementChild && root.firstElementChild.className === 'slot') return;
      const slot = document.createElement('div');
      slot.className = 'slot';
      nodes.push(slot);
    }
    root.style.setProperty('--gaps', Math.max(1, cards.length - 1));
    nodes.forEach((node, i) => {
      if (root.children[i] === node) return;
      if (root.children[i]) root.children[i].replaceWith(node);
      else root.appendChild(node);
    });
    while (root.children.length > nodes.length) root.lastElementChild.remove();
  }

  function totalText(cards) {
    if (!cards.length) return '';
    const { total, soft, bust, natural } = Hand.evaluate(cards);
    if (bust) return `${total} 버스트`;
    return soft && !natural && total < CONFIG.target ? `소프트 ${total}` : String(total);
  }

  function currentMessage() {
    if (state.phase === 'betting') {
      if (state.message) return state.message;
      if (!state.chips) return { title: '칩이 모두 떨어졌어요', text: '무료 칩을 받고 다시 연습해 보세요.' };
      return state.bet
        ? { title: `베팅 ${fmt(state.bet)}칩`, text: '딜을 눌러 카드를 받으세요.' }
        : { title: '칩을 골라 베팅하세요', text: '내추럴 21은 3:2 · 딜러는 17 이상에서 멈춤' };
    }
    if (state.phase === 'player') return { title: '어떻게 할까요?', text: '21을 넘지 않게 딜러보다 높은 합을 만드세요.' };
    return { title: state.phase === 'dealer' ? '딜러 차례' : '카드를 나누는 중', text: '' };
  }

  function renderMessage() {
    const { title, text, tone } = currentMessage();
    ui.message.className = `message${tone ? ` result ${tone}` : ''}`;
    if (ui.message.dataset.shown === title + text) return; // 같은 문구를 다시 낭독하지 않게 한다
    ui.message.dataset.shown = title + text;
    const strong = document.createElement('strong');
    const span = document.createElement('span');
    strong.textContent = title;
    span.textContent = text;
    ui.message.replaceChildren(strong, span);
  }

  function render() {
    const inRound = state.phase !== 'betting';
    const hiddenIndex = state.holeHidden ? 1 : -1;
    ui.chips.textContent = fmt(state.chips);
    ui.bet.textContent = fmt(inRound ? state.stake : state.bet);
    ui.best.textContent = fmt(state.best);
    ui.shoe.textContent = String(state.shoe.length);
    renderHand(ui.dealerHand, state.dealer, hiddenIndex);
    renderHand(ui.playerHand, state.player, -1);
    ui.dealerTotal.textContent = totalText(state.dealer.filter((_, i) => i !== hiddenIndex));
    ui.playerTotal.textContent = totalText(state.player);
    renderMessage();

    ui.betRow.hidden = inRound || state.chips === 0;
    ui.actionRow.hidden = !inRound;
    ui.refillRow.hidden = inRound || state.chips > 0;
    [...ui.chipList.children].forEach((chip) => {
      const value = Number(chip.dataset.value);
      chip.disabled = !can.bet() || (value ? state.bet + value > state.chips : state.bet === state.chips);
    });
    ui.deal.disabled = !can.deal();
    ui.hit.disabled = !can.act();
    ui.stand.disabled = !can.act();
    ui.double.disabled = !can.double();
    ui.refill.disabled = !can.refill();
    ui.reset.disabled = !can.reset();
    ui.reset.textContent = inRound ? '라운드 포기' : '베팅 초기화';

    ui.table.classList.toggle('covered', state.paused);
    ui.overlay.hidden = !state.paused;
    ui.pause.textContent = state.paused ? '계속하기' : '일시정지';
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  /* ===== 베팅 ===== */
  function clearTable() {
    state.player = [];
    state.dealer = [];
    state.holeHidden = true;
    state.message = null;
  }

  /** value가 0이면 올인 */
  function addBet(value) {
    if (!can.bet()) return;
    const next = value ? state.bet + value : state.chips;
    if (next > state.chips) return;
    if (state.player.length) clearTable();
    state.bet = next;
    state.message = null;
    Sound.play('chip');
    render();
  }

  function refill() {
    if (!can.refill()) return;
    clearTable();
    setChips(CONFIG.refillChips);
    Sound.play('chip');
    render();
  }

  /** 베팅 중에는 베팅을 비우고, 라운드 중에는 건 칩을 잃고 포기한다 */
  function reset() {
    if (!can.reset()) return;
    const forfeited = state.phase === 'betting' ? 0 : state.stake;
    Flow.cancel();
    clearTable();
    state.phase = 'betting';
    state.bet = 0;
    state.stake = 0;
    if (forfeited) {
      state.message = { title: '라운드 포기', text: `건 칩 ${fmt(forfeited)}개를 잃었습니다.`, tone: 'lose' };
      Sound.play('lose');
    }
    render();
  }

  /* ===== 라운드 ===== */
  function giveCard(hand) {
    hand.push(drawCard());
    Sound.card();
  }

  function deal() {
    if (!can.deal()) return;
    clearTable();
    if (state.shoe.length < CONFIG.reshuffleAt) state.shoe = Deck.shuffle(Deck.create());
    state.phase = 'dealing';
    state.stake = state.bet;
    setChips(state.chips - state.stake); // 먼저 차감해 새로고침으로 패배를 무를 수 없게 한다
    dealStep([state.player, state.dealer, state.player, state.dealer]);
  }

  function dealStep([hand, ...rest]) {
    giveCard(hand);
    if (rest.length) Flow.after(CONFIG.dealDelay, () => dealStep(rest));
    else Flow.after(CONFIG.dealDelay, afterDeal);
    render();
  }

  function afterDeal() {
    // 딜러의 내추럴도 바로 확인하므로 더블 다운한 칩까지 잃는 일은 없다
    if (Hand.evaluate(state.player).natural || Hand.evaluate(state.dealer).natural) return revealHole();
    state.phase = 'player';
    render();
  }

  function hit() {
    if (!can.act()) return;
    giveCard(state.player);
    if (Hand.evaluate(state.player).total >= CONFIG.target) endPlayerTurn();
    render();
  }

  function stand() {
    if (!can.act()) return;
    revealHole();
  }

  function doubleDown() {
    if (!can.double()) return;
    setChips(state.chips - state.stake);
    state.stake *= 2;
    Sound.play('chip');
    giveCard(state.player);
    endPlayerTurn();
    render();
  }

  function endPlayerTurn() {
    state.phase = 'dealer';
    Flow.after(CONFIG.dealerDelay, revealHole);
  }

  function revealHole() {
    state.phase = 'dealer';
    state.holeHidden = false;
    Sound.card();
    dealerNext();
    render();
  }

  function dealerNext() {
    const decided = Hand.evaluate(state.player).bust
      || Hand.evaluate(state.player).natural
      || Hand.evaluate(state.dealer).total >= CONFIG.dealerStand;
    if (decided) Flow.after(CONFIG.settleDelay, settle);
    else Flow.after(CONFIG.dealerDelay, () => { giveCard(state.dealer); dealerNext(); render(); });
  }

  function settle() {
    const outcome = Hand.compare(state.player, state.dealer);
    const payout = Math.floor(state.stake * CONFIG.returns[outcome]);
    state.message = describe(outcome, payout - state.stake);
    setChips(state.chips + payout);
    state.stake = 0;
    state.bet = Math.min(state.bet, state.chips); // 같은 베팅으로 바로 이어 할 수 있게 유지
    state.phase = 'betting';
    Sound.play(outcome);
    render();
  }

  function describe(outcome, net) {
    const player = Hand.evaluate(state.player);
    const dealer = Hand.evaluate(state.dealer);
    const score = `${player.total} 대 ${dealer.total}`;
    if (outcome === 'natural') return { title: '내추럴 21!', text: `3:2 배당 · +${fmt(net)}칩`, tone: 'win' };
    if (outcome === 'win') return { title: dealer.bust ? '딜러 버스트, 승리!' : '승리!', text: `${score} · +${fmt(net)}칩`, tone: 'win' };
    if (outcome === 'push') return { title: '무승부', text: `${score} · 베팅을 돌려받았습니다.`, tone: 'push' };
    const title = player.bust ? '버스트' : dealer.natural ? '딜러 내추럴 21' : '패배';
    return { title, text: `${score} · −${fmt(-net)}칩`, tone: 'lose' };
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
  function buildChips() {
    const add = (value, text, label, tone) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.dataset.value = String(value);
      chip.style.setProperty('--tone', tone);
      chip.textContent = text;
      chip.setAttribute('aria-label', label);
      ui.chipList.appendChild(chip);
      bind(chip, () => addBet(value));
    };
    CONFIG.betChips.forEach((value, i) => add(value, String(value), `${value}칩 추가`, CHIP_TONES[i % CHIP_TONES.length]));
    add(0, '올인', '올인', PALETTE.ochre);
    ui.refill.textContent = `무료 칩 리필 (+${fmt(CONFIG.refillChips)})`;
  }

  /** 마우스로 누른 버튼은 포커스를 놓아 이어지는 Enter가 '딜'로 동작하게 한다 */
  function bind(button, action) {
    button.addEventListener('click', (event) => {
      Sound.unlock();
      if (event.detail > 0) button.blur();
      action();
    });
  }

  const togglePause = () => setPaused(!state.paused);
  const KEY_ACTIONS = {
    Space: deal, Enter: deal, NumpadEnter: deal,
    Digit1: hit, Numpad1: hit,
    Digit2: stand, Numpad2: stand,
    Digit3: doubleDown, Numpad3: doubleDown,
    KeyR: reset, KeyM: toggleMute, KeyP: togglePause, Escape: togglePause,
  };

  function onKeyDown(event) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    // 키보드로 버튼·링크에 포커스를 둔 경우 Enter는 그 요소의 기본 동작에 맡긴다
    if (action === deal && event.code !== 'KeyD' && event.target.closest('button, a')) return;
    event.preventDefault();
    Sound.unlock();
    action();
  }

  buildChips();
  bind(ui.deal, deal);
  bind(ui.hit, hit);
  bind(ui.stand, stand);
  bind(ui.double, doubleDown);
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
    if (state.phase === 'betting') state.bet = Math.min(state.bet, balance);
    render();
  });
  render();
})();
