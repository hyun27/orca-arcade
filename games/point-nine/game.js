/* Point Nine - 무료 연습 칩으로 즐기는 9점 카드 비교 게임 (외부 의존성 없음) */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const PALETTE = {
    ink: '#141414', red: '#d93b2b', card: '#fffdf8', paper: '#ebe3d3',
    ochre: '#f5b82e', cobalt: '#1d4ed8', forest: '#166534',
  };
  const CONFIG = {
    startChips: 500,
    refillChips: 500,
    stakes: [10, 25, 50, 100, 250, 500],
    natural: 8,               // 처음 두 장이 이 값 이상이면 바로 승부
    drawMax: 5,               // 이 값 이하면 세 번째 카드를 받는다
    reshuffleAt: 12,          // 딜 직전 남은 카드가 이보다 적으면 새로 섞는다 (한 라운드 최대 6장)
    dealDelay: 280,
    thirdDelay: 850,
    settleDelay: 600,
  };
  const MIN_STAKE = Math.min(...CONFIG.stakes);
  // 배당은 부동소수 오차가 없도록 퍼센트 정수로 둔다
  const SIDES = {
    player: { name: '플레이어', pay: '1:1', percent: 100, tone: PALETTE.cobalt, onTone: '#ffffff' },
    banker: { name: '뱅커', pay: '0.95:1', percent: 95, tone: PALETTE.red, onTone: '#ffffff' },
    tie: { name: '무승부', pay: '8:1', percent: 800, tone: PALETTE.ochre, onTone: PALETTE.ink },
  };
  // 플레이어가 세 번째 카드를 받았을 때, 뱅커 합별로 뱅커도 받게 되는 카드 값 (0–2는 항상, 7은 받지 않음)
  const BANKER_DRAWS_ON = {
    3: [0, 1, 2, 3, 4, 5, 6, 7, 9],
    4: [2, 3, 4, 5, 6, 7],
    5: [4, 5, 6, 7],
    6: [6, 7],
  };
  const BANKER_ALWAYS_DRAWS_MAX = 2;
  const CHIP_TONES = [PALETTE.cobalt, PALETTE.forest, PALETTE.red, PALETTE.ink];
  const BANK = window.ORCA_CHIP_BANK;
  const KEYS = {
    best: 'orcaArcade.pointNine.best',
    muted: 'orcaArcade.muted',
  };
  const melody = (notes, dur, gap) => notes.map((f, i) => ({ type: 'triangle', from: f, to: f * 1.01, dur, vol: 0.13, at: i * gap }));
  const SFX = {
    chip: [{ type: 'triangle', from: 880, to: 1250, dur: 0.05, vol: 0.12 }, { type: 'triangle', from: 1250, to: 990, dur: 0.06, vol: 0.09, at: 0.05 }],
    push: [{ type: 'sine', from: 392, to: 390, dur: 0.18, vol: 0.12 }],
    win: melody([392, 523, 659], 0.17, 0.09),
    tie: melody([392, 523, 659, 784, 1047], 0.18, 0.08),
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
  };

  /* ===== 규칙 (순수 함수) ===== */
  const Rules = {
    /** A=1, 2–9=숫자, 10·J·Q·K=0 */
    value: ({ rank }) => (rank === 'A' ? 1 : Number(rank) % 10 || 0),
    total: (cards) => cards.reduce((sum, card) => sum + Rules.value(card), 0) % 10,
    isNatural: (cards) => cards.length === 2 && Rules.total(cards) >= CONFIG.natural,
    playerDraws: (player) => Rules.total(player) <= CONFIG.drawMax,
    bankerDraws(banker, playerThird) {
      const total = Rules.total(banker);
      if (!playerThird) return total <= CONFIG.drawMax;
      if (total <= BANKER_ALWAYS_DRAWS_MAX) return true;
      return (BANKER_DRAWS_ON[total] || []).includes(Rules.value(playerThird));
    },
    winner(player, banker) {
      const diff = Rules.total(player) - Rules.total(banker);
      if (diff === 0) return 'tie';
      return diff > 0 ? 'player' : 'banker';
    },
    /** 건 칩을 포함해 돌려받는 칩. 무승부면 플레이어·뱅커에 건 칩은 그대로 돌아온다. */
    payout(side, winner, stake) {
      if (side === winner) return stake + Math.floor((stake * SIDES[side].percent) / 100);
      return winner === 'tie' ? stake : 0;
    },
  };

  /* ===== 상태 ===== */
  const state = {
    dealing: false,
    paused: false,
    chips: BANK.getBalance(),
    best: 0,
    side: 'player',
    stake: MIN_STAKE,   // 고른 칩 (라운드가 시작되면 이미 차감된 칩)
    shoe: Deck.shuffle(Deck.create()),
    player: [],
    banker: [],
    winner: null,
    message: null,      // { title, text, tone }
  };
  state.best = Math.max(state.chips, CONFIG.startChips, Store.loadCount(KEYS.best, 0));

  function setChips(value) {
    state.chips = value;
    BANK.setBalance(value);
  }

  function recordBest() {
    state.best = Math.max(state.best, state.chips);
    Store.save(KEYS.best, state.best);
  }

  /** 남은 칩으로 걸 수 없는 금액이면 가능한 가장 큰 금액으로 낮춘다 */
  function fitStake() {
    if (state.stake <= state.chips) return;
    state.stake = Math.max(MIN_STAKE, ...CONFIG.stakes.filter((value) => value <= state.chips));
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

    return {
      create(card) {
        const label = `${SUITS[card.suit].name} ${card.rank}`;
        const parts = [sheet(PALETTE.card), corner(card, false), corner(card, true), ...center(card)];
        return svg('svg', { viewBox: '0 0 100 140', role: 'img', 'aria-label': label }, parts);
      },
    };
  })();

  /* ===== 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), stake: $('stake'), best: $('best'),
    table: $('table'), overlay: $('overlay'), message: $('message'),
    seat: { player: $('playerSeat'), banker: $('bankerSeat') },
    hand: { player: $('playerHand'), banker: $('bankerHand') },
    total: { player: $('playerTotal'), banker: $('bankerTotal') },
    betDesk: $('betDesk'), refillDesk: $('refillDesk'), sideList: $('sideList'), chipList: $('chipList'),
    deal: $('dealBtn'), refill: $('refillBtn'), reset: $('resetBtn'), pause: $('pauseBtn'), resume: $('resumeBtn'), mute: $('muteBtn'),
  };
  const HAND_SLOTS = 3;
  const fmt = (n) => n.toLocaleString('ko-KR');
  const isBroke = () => !state.dealing && state.chips < MIN_STAKE;

  const can = {
    bet: () => !state.paused && !state.dealing && state.chips >= MIN_STAKE,
    refill: () => !state.paused && isBroke(),
    reset: () => !state.paused && (state.dealing || state.player.length > 0),
  };

  /** 이미 놓인 카드는 그대로 두고 바뀐 자리만 갈아 끼운다 */
  function renderHand(root, cards) {
    for (let i = 0; i < HAND_SLOTS; i += 1) {
      const card = cards[i];
      const key = card ? `${card.suit}-${card.rank}` : 'empty';
      const old = root.children[i];
      if (old && old.dataset.key === key) continue;
      const node = document.createElement('div');
      node.className = card ? 'playing-card' : 'slot';
      node.dataset.key = key;
      if (card) node.appendChild(CardArt.create(card));
      if (old) old.replaceWith(node);
      else root.appendChild(node);
    }
  }

  function currentMessage() {
    if (state.message) return state.message;
    if (isBroke()) return { title: '걸 수 있는 칩이 없어요', text: '무료 칩을 받고 다시 연습해 보세요.' };
    return { title: '어느 쪽이 9에 가까울까요?', text: '이길 쪽과 칩을 고르고 딜을 누르세요.' };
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

  function render() {
    ui.chips.textContent = fmt(state.chips);
    ui.stake.textContent = fmt(state.dealing ? state.stake : 0);
    ui.best.textContent = fmt(state.best);
    ['player', 'banker'].forEach((seat) => {
      const cards = state[seat];
      renderHand(ui.hand[seat], cards);
      ui.total[seat].textContent = cards.length ? String(Rules.total(cards)) : '';
      ui.seat[seat].classList.toggle('winner', state.winner === seat);
    });
    renderMessage();

    const canBet = can.bet();
    ui.betDesk.hidden = isBroke();
    ui.refillDesk.hidden = !isBroke();
    [...ui.sideList.children].forEach((button) => {
      button.disabled = !canBet;
      button.setAttribute('aria-pressed', String(button.dataset.side === state.side));
    });
    [...ui.chipList.children].forEach((button) => {
      const value = Number(button.dataset.value);
      button.disabled = !canBet || value > state.chips;
      button.setAttribute('aria-pressed', String(value === state.stake));
    });
    ui.deal.disabled = !canBet;
    ui.refill.disabled = !can.refill();
    ui.reset.disabled = !can.reset();
    ui.reset.textContent = state.dealing ? '라운드 포기' : '라운드 초기화';

    ui.table.classList.toggle('covered', state.paused);
    ui.overlay.hidden = !state.paused;
    ui.pause.textContent = state.paused ? '계속하기' : '일시정지';
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  /* ===== 베팅 ===== */
  function clearTable() {
    state.player = [];
    state.banker = [];
    state.winner = null;
    state.message = null;
  }

  function selectSide(side) {
    if (!can.bet()) return;
    state.side = side;
    Sound.play('chip');
    render();
  }

  function selectStake(value) {
    if (!can.bet() || value > state.chips) return;
    state.stake = value;
    Sound.play('chip');
    render();
  }

  function refill() {
    if (!can.refill()) return;
    clearTable();
    setChips(state.chips + CONFIG.refillChips); // 리필로 늘어난 칩은 최고 기록에 넣지 않는다
    Sound.play('chip');
    render();
  }

  /** 결과가 나온 뒤에는 테이블만 치우고, 라운드 중에는 건 칩을 잃고 포기한다 */
  function reset() {
    if (!can.reset()) return;
    const forfeited = state.dealing;
    Flow.cancel();
    clearTable();
    state.dealing = false;
    if (forfeited) {
      state.message = { title: '라운드 포기', text: `건 칩 ${fmt(state.stake)}개를 잃었습니다.`, tone: 'lose' };
      Sound.play('lose');
    }
    fitStake();
    render();
  }

  /* ===== 라운드 ===== */
  function giveCard(hand) {
    hand.push(state.shoe.pop());
    Sound.card();
  }

  function deal() {
    if (!can.bet()) return;
    clearTable();
    if (state.shoe.length < CONFIG.reshuffleAt) state.shoe = Deck.shuffle(Deck.create());
    state.dealing = true;
    setChips(state.chips - state.stake); // 먼저 차감해 새로고침으로 패배를 무를 수 없게 한다
    state.message = { title: '카드를 나누는 중', text: `${SIDES[state.side].name}에 ${fmt(state.stake)}칩` };
    dealStep([state.player, state.banker, state.player, state.banker]);
  }

  function dealStep([hand, ...rest]) {
    giveCard(hand);
    Flow.after(CONFIG.dealDelay, rest.length ? () => dealStep(rest) : playerTurn);
    render();
  }

  function playerTurn() {
    const { player, banker } = state;
    if (Rules.isNatural(player) || Rules.isNatural(banker)) {
      state.message = { title: '내추럴!', text: '더 받지 않고 바로 승부합니다.' };
      Flow.after(CONFIG.settleDelay, settle);
    } else {
      const total = Rules.total(player);
      const draws = Rules.playerDraws(player);
      announceDraw('player', total, draws);
      Flow.after(CONFIG.thirdDelay, () => {
        if (draws) giveCard(player);
        bankerTurn();
      });
    }
    render();
  }

  function bankerTurn() {
    const { player, banker } = state;
    const draws = Rules.bankerDraws(banker, player[2]);
    announceDraw('banker', Rules.total(banker), draws);
    Flow.after(CONFIG.thirdDelay, () => {
      if (draws) giveCard(banker);
      Flow.after(CONFIG.settleDelay, settle);
      render();
    });
    render();
  }

  function announceDraw(seat, total, draws) {
    state.message = { title: `${SIDES[seat].name} ${total}점`, text: draws ? '세 번째 카드를 받습니다.' : '받지 않고 멈춥니다.' };
  }

  function settle() {
    const { side, stake } = state;
    state.winner = Rules.winner(state.player, state.banker);
    const payout = Rules.payout(side, state.winner, stake);
    setChips(state.chips + payout);
    recordBest();
    state.dealing = false;
    state.message = describe(payout - stake);
    fitStake(); // 같은 칩으로 바로 이어 할 수 있게 유지
    if (payout > stake) Sound.play(side === 'tie' ? 'tie' : 'win');
    else Sound.play(payout ? 'push' : 'lose');
    render();
  }

  function describe(net) {
    const { side, winner } = state;
    const title = winner === 'tie' ? '무승부!' : `${SIDES[winner].name} 승리!`;
    const picked = `${SIDES[side].name}에 걸어`;
    if (net > 0) return { title, text: `${picked} +${fmt(net)}칩`, tone: 'win' };
    if (net === 0) return { title, text: '건 칩을 돌려받았습니다.' };
    return { title, text: `${picked} −${fmt(-net)}칩`, tone: 'lose' };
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
  /** 마우스로 누른 버튼은 포커스를 놓아 이어지는 Enter가 '딜'로 동작하게 한다 */
  function bind(button, action) {
    button.addEventListener('click', (event) => {
      Sound.unlock();
      if (event.detail > 0) button.blur();
      action();
    });
  }

  function makeButton(className, tone, parent, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.style.setProperty('--tone', tone);
    parent.appendChild(button);
    bind(button, action);
    return button;
  }

  function buildDesk() {
    Object.entries(SIDES).forEach(([side, { name, pay, tone, onTone }]) => {
      const button = makeButton('side', tone, ui.sideList, () => selectSide(side));
      button.dataset.side = side;
      button.style.setProperty('--on-tone', onTone);
      const nameEl = document.createElement('span');
      const payEl = document.createElement('span');
      nameEl.className = 'side-name';
      nameEl.textContent = name;
      payEl.className = 'side-pay';
      payEl.textContent = pay;
      button.append(nameEl, payEl);
    });
    CONFIG.stakes.forEach((value, i) => {
      const button = makeButton('chip', CHIP_TONES[i % CHIP_TONES.length], ui.chipList, () => selectStake(value));
      button.dataset.value = String(value);
      button.textContent = String(value);
      button.setAttribute('aria-label', `${value}칩`);
    });
    ui.refill.textContent = `무료 칩 리필 (+${fmt(CONFIG.refillChips)})`;
  }

  const togglePause = () => setPaused(!state.paused);
  const KEY_ACTIONS = {
    Space: deal, Enter: deal, NumpadEnter: deal,
    Digit1: () => selectSide('player'), Numpad1: () => selectSide('player'),
    Digit2: () => selectSide('banker'), Numpad2: () => selectSide('banker'),
    Digit3: () => selectSide('tie'), Numpad3: () => selectSide('tie'),
    KeyR: reset, KeyM: toggleMute, KeyP: togglePause, Escape: togglePause,
  };
  // 1~3은 사이드 선택이므로 칩은 그다음 숫자(4~9)부터 배정한다
  const FIRST_STAKE_KEY = Object.keys(SIDES).length + 1;
  CONFIG.stakes.forEach((value, i) => {
    const key = FIRST_STAKE_KEY + i;
    KEY_ACTIONS[`Digit${key}`] = () => selectStake(value);
    KEY_ACTIONS[`Numpad${key}`] = KEY_ACTIONS[`Digit${key}`];
  });

  function onKeyDown(event) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    // 키보드로 버튼·링크에 포커스를 둔 경우 Enter는 그 요소의 기본 동작에 맡긴다
    if (event.code.endsWith('Enter') && event.target instanceof Element && event.target.closest('button, a')) return;
    event.preventDefault();
    Sound.unlock();
    action();
  }

  buildDesk();
  bind(ui.deal, deal);
  bind(ui.refill, refill);
  bind(ui.reset, reset);
  bind(ui.pause, togglePause);
  bind(ui.resume, () => setPaused(false));
  bind(ui.mute, toggleMute);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', () => setPaused(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
  fitStake();
  BANK.onChange((balance) => {
    state.chips = balance;
    if (!state.dealing) fitStake();
    render();
  });
  render();
})();
