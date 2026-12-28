/* Draw Poker - original five-card draw table. Free practice chips only. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    handSize: 5,
    bets: [10, 25, 50, 100],
    startChips: 500,
    refill: 500,
    minPairRank: 11,     // 잭 이상 원페어부터 배당
  };
  const MIN_BET = Math.min(...CONFIG.bets);
  const BANK = window.ORCA_CHIP_BANK;
  const KEYS = { best: 'orcaArcade.drawPoker.best', muted: 'orcaArcade.muted' };
  const PALETTE = {
    ink: '#141414', card: '#fffdf8', parchment: '#ebe3d3',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', ochre: '#f5b82e',
  };
  // 배수는 낸 베팅을 포함해 돌려받는 총액 기준이다. 높은 족보부터.
  const PAYOUTS = [
    { id: 'royalFlush', name: '로열 플러시', mult: 250 },
    { id: 'straightFlush', name: '스트레이트 플러시', mult: 50 },
    { id: 'fourKind', name: '포카드', mult: 25 },
    { id: 'fullHouse', name: '풀하우스', mult: 9 },
    { id: 'flush', name: '플러시', mult: 6 },
    { id: 'straight', name: '스트레이트', mult: 4 },
    { id: 'threeKind', name: '트리플', mult: 3 },
    { id: 'twoPair', name: '투페어', mult: 2 },
    { id: 'highPair', name: '잭 이상 원페어', mult: 1 },
  ];
  // 문양 경로는 원점 중심, 반지름 10 안팎의 좌표계
  const SUITS = [
    { name: '스페이드', color: PALETTE.ink, path: 'M0 -10C2 -6 9.5 -1 9.5 4A4.6 4.6 0 0 1 1.5 6.5L3.5 10H-3.5L-1.5 6.5A4.6 4.6 0 0 1 -9.5 4C-9.5 -1 -2 -6 0 -10Z' },
    { name: '하트', color: PALETTE.vermilion, path: 'M0 10C-2 6 -9.8 1 -9.8 -4A4.9 4.9 0 0 1 0 -5.5A4.9 4.9 0 0 1 9.8 -4C9.8 1 2 6 0 10Z' },
    { name: '다이아몬드', color: PALETTE.vermilion, path: 'M0 -10.5L8 0L0 10.5L-8 0Z' },
    { name: '클럽', color: PALETTE.ink, path: 'M-4.7 -5a4.7 4.7 0 1 0 9.4 0a4.7 4.7 0 1 0 -9.4 0ZM-9.8 2.8a4.7 4.7 0 1 0 9.4 0a4.7 4.7 0 1 0 -9.4 0ZM0.4 2.8a4.7 4.7 0 1 0 9.4 0a4.7 4.7 0 1 0 -9.4 0ZM0 -3L-3.5 10H3.5Z' },
  ];
  const RANKS = { min: 2, ace: 14, names: { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } };
  const rankName = (rank) => RANKS.names[rank] || String(rank);

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
    number(key, fallback) {
      const value = parseInt(Store.load(key), 10);
      return Number.isFinite(value) && value >= 0 ? value : fallback;
    },
  };

  /* ===== 3. 덱과 족보 판정 (DOM 비의존) ===== */
  const Deck = {
    create: () => SUITS.flatMap((_, suit) => (
      Array.from({ length: RANKS.ace - RANKS.min + 1 }, (__, i) => ({ rank: RANKS.min + i, suit })))),
    shuffle(list, rng = Math.random) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };

  const Evaluator = {
    // 스트레이트의 가장 높은 숫자. A-2-3-4-5는 5로 본다. 아니면 0.
    straightHigh(ranks) {
      const sorted = [...new Set(ranks)].sort((a, b) => a - b);
      if (sorted.length !== CONFIG.handSize) return 0;
      if (sorted[4] - sorted[0] === 4) return sorted[4];
      return sorted[4] === RANKS.ace && sorted[3] === 5 ? 5 : 0;
    },
    // { id, ranks } - ranks는 족보를 이루는 숫자들. 배당이 없으면 id가 null.
    evaluate(cards) {
      const ranks = cards.map((c) => c.rank);
      const flush = cards.every((c) => c.suit === cards[0].suit);
      const high = Evaluator.straightHigh(ranks);
      if (flush && high === RANKS.ace) return { id: 'royalFlush', ranks };
      if (flush && high) return { id: 'straightFlush', ranks };

      const counts = new Map();
      ranks.forEach((r) => counts.set(r, (counts.get(r) || 0) + 1));
      const withCount = (n) => [...counts.keys()].filter((r) => counts.get(r) === n);
      const [four, three, pairs] = [withCount(4), withCount(3), withCount(2)];
      if (four.length) return { id: 'fourKind', ranks: four };
      if (three.length && pairs.length) return { id: 'fullHouse', ranks };
      if (flush) return { id: 'flush', ranks };
      if (high) return { id: 'straight', ranks };
      if (three.length) return { id: 'threeKind', ranks: three };
      if (pairs.length === 2) return { id: 'twoPair', ranks: pairs };
      if (pairs.length === 1 && pairs[0] >= CONFIG.minPairRank) return { id: 'highPair', ranks: pairs };
      return { id: null, ranks: [] };
    },
    payout: (id) => PAYOUTS.find((p) => p.id === id) || null,
  };

  /* ===== 4. 오디오 ===== */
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
    function tone(type, from, to, dur, vol, delay = 0) {
      if (muted || !ctx) return;
      const start = ctx.currentTime + delay;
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
    const melody = (notes, type, gap) => notes.forEach((f, i) => tone(type, f, f * 1.01, 0.16, 0.12, i * gap));
    return {
      unlock,
      isMuted: () => muted,
      setMuted(value) {
        muted = value;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (muted && ctx) ctx.suspend().catch(() => {});
        else unlock();
      },
      deal: (count) => { for (let i = 0; i < count; i++) tone('square', 480, 260, 0.05, 0.04, i * 0.06); },
      hold: (on) => tone('triangle', on ? 520 : 420, on ? 680 : 320, 0.06, 0.1),
      win: (mult) => melody([392, 523, 659, 784, 1047].slice(0, mult >= 9 ? 5 : 3), 'triangle', 0.09),
      lose: () => tone('sawtooth', 240, 130, 0.22, 0.05),
    };
  })();

  /* ===== 5. 상태 ===== */
  const state = {
    phase: 'ready',      // ready | bet | hold | broke
    paused: false,
    chips: BANK.getBalance(),
    best: Math.max(BANK.getBalance(), Store.number(KEYS.best, CONFIG.startChips)),
    bet: CONFIG.bets[0],
    deck: [],
    hand: [],
    held: new Set(),
    result: null,        // 드로우가 끝난 뒤의 판정
    message: '',
  };

  function setChips(value) {
    state.chips = value;
    BANK.setBalance(value);
  }

  /* ===== 6. 게임 진행 ===== */
  function openBetting(message) {
    state.phase = state.chips < MIN_BET ? 'broke' : 'bet';
    if (state.phase === 'bet' && state.bet > state.chips) {
      state.bet = Math.max(...CONFIG.bets.filter((b) => b <= state.chips));
    }
    state.message = state.phase === 'broke' ? `${message} 칩이 모자랍니다. 무료로 채우고 계속하세요.` : message;
    render();
  }

  function deal() {
    if (state.phase !== 'bet' || state.bet > state.chips) return;
    setChips(state.chips - state.bet);
    state.deck = Deck.shuffle(Deck.create());
    state.hand = state.deck.splice(0, CONFIG.handSize);
    state.held = new Set();
    state.result = null;
    state.phase = 'hold';
    state.message = '남길 카드를 고른 뒤 드로우하세요.';
    Sound.deal(CONFIG.handSize);
    render();
  }

  function toggleHold(i) {
    if (state.paused || state.phase !== 'hold') return;
    const on = !state.held.has(i);
    if (on) state.held.add(i); else state.held.delete(i);
    Sound.hold(on);
    render();
  }

  function draw() {
    if (state.phase !== 'hold') return;
    state.hand = state.hand.map((card, i) => (state.held.has(i) ? card : state.deck.shift()));
    Sound.deal(CONFIG.handSize - state.held.size);
    state.result = Evaluator.evaluate(state.hand);
    const payout = Evaluator.payout(state.result.id);
    if (!payout) {
      Sound.lose();
      openBetting('맞은 족보가 없습니다.');
      return;
    }
    const prize = payout.mult * state.bet;
    setChips(state.chips + prize);
    if (state.chips > state.best) {
      state.best = state.chips;
      Store.save(KEYS.best, state.best);
    }
    Sound.win(payout.mult);
    openBetting(`${payout.name}! ${prize}칩을 받았습니다.`);
  }

  function refill() {
    if (state.phase !== 'broke') return;
    setChips(state.chips + CONFIG.refill);
    clearTable('칩을 채웠습니다. 베팅을 고르고 딜을 누르세요.');
  }

  function clearTable(message) {
    state.hand = [];
    state.held = new Set();
    state.result = null;
    openBetting(message);
  }

  /* ===== 7. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), best: $('best'), hand: $('hand'), message: $('message'),
    payouts: $('payouts'), bets: $('bets'), main: $('mainBtn'),
    restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'), wrap: $('boardWrap'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  function element(tag, className, ...children) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (tag === 'button') el.type = 'button';
    el.append(...children);
    return el;
  }

  function svg(tag, attrs, ...children) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...children);
    return el;
  }

  // 숫자 카드의 문양 자리 [x, y]. 아래쪽 절반은 거꾸로 찍는다.
  const [LEFT, MID, RIGHT] = [43, 59, 75];
  const pair = (y) => [[LEFT, y], [RIGHT, y]];
  const PIPS = {
    2: [[MID, 30], [MID, 110]],
    3: [[MID, 30], [MID, 70], [MID, 110]],
    4: [...pair(30), ...pair(110)],
    5: [...pair(30), [MID, 70], ...pair(110)],
    6: [...pair(30), ...pair(70), ...pair(110)],
    7: [...pair(30), [MID, 50], ...pair(70), ...pair(110)],
    8: [...pair(30), [MID, 50], ...pair(70), [MID, 90], ...pair(110)],
    9: [...pair(28), ...pair(56), [MID, 70], ...pair(84), ...pair(112)],
    10: [...pair(28), [MID, 42], ...pair(56), ...pair(84), [MID, 98], ...pair(112)],
  };
  // J·Q·K 머리 장식 (문양 위에 얹는 기하 도형)
  const CROWNS = {
    11: 'M40 48L59 28L78 48Z',
    12: 'M40 48V36A9.5 9.5 0 0 1 59 36A9.5 9.5 0 0 1 78 36V48Z',
    13: 'M40 48V26L50 37L59 24L68 37L78 26V48Z',
  };

  const CardArt = {
    root: (...children) => svg('svg', { viewBox: '0 0 100 140', 'aria-hidden': 'true' }, ...children),
    suit: ({ path, color }, x, y, scale, flip = false) => svg('path', {
      d: path, fill: color, transform: `translate(${x} ${y}) scale(${scale})${flip ? ' rotate(180)' : ''}`,
    }),
    center(rank, suit) {
      if (rank === RANKS.ace) return [CardArt.suit(suit, MID, 76, 3)];
      if (rank in CROWNS) {
        const line = { stroke: PALETTE.ink, 'stroke-width': 3, 'stroke-linejoin': 'miter' };
        return [
          svg('rect', { x: 36, y: 52, width: 46, height: 66, fill: suit.color === PALETTE.ink ? PALETTE.parchment : '#fae0df', ...line }),
          svg('path', { d: CROWNS[rank], fill: PALETTE.ochre, ...line }),
          CardArt.suit(suit, MID, 85, 1.9),
        ];
      }
      return PIPS[rank].map(([x, y]) => CardArt.suit(suit, x, y, 0.92, y > 70));
    },
    face({ rank, suit: index }) {
      const suit = SUITS[index];
      const name = rankName(rank);
      return CardArt.root(
        svg('text', {
          x: 15, y: 27, 'text-anchor': 'middle', 'font-size': name.length > 1 ? 24 : 27, 'font-weight': 900,
          'letter-spacing': name.length > 1 ? -3 : 0, fill: suit.color,
        }, name),
        CardArt.suit(suit, 15, 42, 0.95), ...CardArt.center(rank, suit));
    },
    back() {
      const dots = Array.from({ length: 35 }, (_, i) => svg('circle', {
        cx: 18 + (i % 5) * 16, cy: 22 + Math.floor(i / 5) * 16, r: 3.4, fill: i === 17 ? PALETTE.ochre : PALETTE.card,
      }));
      return CardArt.root(
        svg('rect', { width: 100, height: 140, fill: PALETTE.card }),
        svg('rect', { x: 7, y: 7, width: 86, height: 126, fill: PALETTE.cobalt }), ...dots);
    },
  };

  const slots = Array.from({ length: CONFIG.handSize }, (_, i) => {
    const button = element('button', 'card');
    const badge = element('span', 'hold', 'HOLD');
    badge.setAttribute('aria-hidden', 'true');
    ui.hand.append(element('div', 'slot', button, badge));
    return { button, badge, card: undefined };
  });

  function renderSlot(slot, i) {
    const card = state.hand[i] || null;
    const held = state.held.has(i);
    // 바뀐 카드만 다시 그려야 남긴 카드가 깜빡이지 않는다
    if (slot.card !== card) {
      slot.card = card;
      slot.button.replaceChildren(card ? CardArt.face(card) : CardArt.back());
      slot.button.classList.toggle('dealt', !!card);
    }
    slot.button.disabled = state.phase !== 'hold';
    slot.button.classList.toggle('scoring', !!card && !!state.result && state.result.ranks.includes(card.rank));
    slot.button.setAttribute('aria-pressed', String(held));
    slot.button.setAttribute('aria-label', card ? `${i + 1}번 카드, ${SUITS[card.suit].name} ${rankName(card.rank)}${held ? ', 홀드' : ''}` : `${i + 1}번 카드, 뒷면`);
    slot.badge.classList.toggle('on', held);
  }

  const payoutRows = PAYOUTS.map(({ id, name, mult }) => {
    const amount = element('span', 'amount');
    const row = element('li', '', element('span', '', name), element('span', 'mult', `${mult}×`), amount);
    ui.payouts.append(row);
    return { id, mult, row, amount };
  });
  const betButtons = CONFIG.bets.map((bet) => {
    const button = element('button', '', String(bet));
    ui.bets.append(button);
    return { bet, button };
  });

  function render() {
    ui.chips.textContent = String(state.chips);
    ui.best.textContent = String(state.best);
    ui.message.textContent = state.message;
    slots.forEach(renderSlot);
    payoutRows.forEach(({ id, mult, row, amount }) => {
      amount.textContent = String(mult * state.bet);
      row.classList.toggle('hit', !!state.result && state.result.id === id);
    });
    betButtons.forEach(({ bet, button }) => {
      button.disabled = state.phase !== 'bet' || bet > state.chips;
      button.setAttribute('aria-pressed', String(bet === state.bet));
    });
    ui.main.textContent = { hold: '드로우', broke: `무료 칩 리필 (+${CONFIG.refill})` }[state.phase] || '딜';
    ui.pause.disabled = state.phase === 'ready';
    ui.pause.textContent = state.paused ? '계속하기' : '일시정지';
    ui.restart.disabled = state.phase === 'broke';
  }

  const OVERLAYS = {
    ready: () => ({
      title: 'Draw Poker',
      text: '다섯 장을 받고, 남길 카드를 골라 나머지를 한 번 바꿉니다.\n잭 이상 원페어부터 배당을 받습니다.',
      button: '시작',
      hint: '모두 무료 연습 칩입니다',
    }),
    paused: () => ({ title: '일시정지', text: '쉬는 동안 카드를 가려 둡니다.', button: '계속하기', hint: 'Esc 또는 P로 계속' }),
  };

  function showOverlay(kind) {
    ui.overlay.hidden = !kind;
    ui.wrap.classList.toggle('covered', !!kind);
    if (!kind) return;
    const view = OVERLAYS[kind]();
    ui.title.textContent = view.title;
    ui.text.textContent = view.text;
    ui.button.textContent = view.button;
    ui.hint.textContent = view.hint;
    ui.button.focus({ preventScroll: true });
  }

  /* ===== 8. 조작 ===== */
  function setPaused(value) {
    if (state.phase === 'ready' || state.paused === value) return;
    state.paused = value;
    render();
    showOverlay(value ? 'paused' : null);
  }

  function chooseBet(bet) {
    if (state.paused || state.phase !== 'bet' || bet > state.chips) return;
    state.bet = bet;
    render();
  }

  // 나쁜 패를 공짜로 무르지 못하도록, 진행 중에 새로 시작하면 낸 베팅은 돌려주지 않는다
  function restart() {
    if (state.phase === 'broke') { setPaused(false); return; }
    const forfeited = state.phase === 'hold';
    showOverlay(null);
    state.paused = false;
    clearTable(forfeited ? `이번 판을 포기했습니다. 베팅 ${state.bet}칩은 돌아오지 않습니다.` : '베팅을 고르고 딜을 누르세요.');
  }

  function proceed() {
    if (state.phase === 'ready') restart();
    else if (state.paused) setPaused(false);
    else if (state.phase === 'bet') deal();
    else if (state.phase === 'hold') draw();
    else refill();
  }

  function renderMute() {
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }
  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    renderMute();
  }

  const KEYMAP = {
    KeyM: toggleMute,
    KeyP: () => setPaused(!state.paused),
    Escape: () => setPaused(!state.paused),
    KeyR: restart,
  };
  slots.forEach((_, i) => {
    KEYMAP[`Digit${i + 1}`] = KEYMAP[`Numpad${i + 1}`] = () => toggleHold(i);
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const confirm = e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter';
    if (e.repeat) { if (confirm) e.preventDefault(); return; }
    Sound.unlock();
    if (confirm) {
      if (e.target.closest('button, a')) return;   // 초점이 있는 버튼은 브라우저가 누른다
      e.preventDefault();
      proceed();
    } else if (Object.hasOwn(KEYMAP, e.code)) KEYMAP[e.code]();
  });

  const autoPause = () => { if (state.phase === 'hold') setPaused(true); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    // 마우스로 누른 버튼에 초점이 남으면 Space가 그 버튼을 다시 누르게 된다
    el.addEventListener('click', (e) => { if (e.detail) el.blur(); Sound.unlock(); fn(); });
  }
  bindClick(ui.button, proceed);
  bindClick(ui.main, proceed);
  slots.forEach(({ button }, i) => bindClick(button, () => toggleHold(i)));
  betButtons.forEach(({ bet, button }) => bindClick(button, () => chooseBet(bet)));
  bindClick(ui.restart, restart);
  bindClick(ui.pause, () => setPaused(!state.paused));
  bindClick(ui.mute, toggleMute);

  renderMute();
  BANK.onChange((balance) => { state.chips = balance; render(); });
  render();
  showOverlay('ready');
})();
