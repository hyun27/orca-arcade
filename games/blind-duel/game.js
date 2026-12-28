/* Blind Duel - original one-card bluffing duel. Free practice chips only. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    ranks: 10,
    sets: 2,
    ante: 20,
    raises: [20, 50],
    maxRaises: 4,         // 한 라운드에서 양쪽을 합친 레이즈 횟수
    startChips: 500,
    refill: 500,
    penaltyRank: 10,
    foldPenalty: 50,
    minDeck: 10,          // 이보다 적게 남으면 다시 섞는다 (마지막 카드가 뻔해지는 것을 막음)
    thinkMs: [650, 1250], // AI가 고민하는 시간 범위
  };
  // AI 성향. 확률은 0~1, noise는 기대값 판단에 섞는 칩 단위 흔들림이다.
  const AI = {
    strong: 0.66, fair: 0.45,
    openStrong: 0.72, openFair: 0.22, openBluff: 0.16,
    reraiseStrong: 0.5, reraiseBluff: 0.06,
    respect: 0.07,        // 상대가 레이즈할 때마다 자기 승률을 낮춰 보는 정도
    noise: 16,
    bigStrong: 0.55, bigBluff: 0.35,
  };
  const BANK = window.ORCA_CHIP_BANK;
  const KEYS = { best: 'orcaArcade.blindDuel.best', muted: 'orcaArcade.muted' };
  const PALETTE = {
    ink: '#141414', card: '#fffdf8', parchment: '#ebe3d3',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', ochre: '#f5b82e',
  };
  const SETS = [
    { name: '원', color: PALETTE.cobalt, shape: 'circle' },
    { name: '마름모', color: PALETTE.vermilion, shape: 'diamond' },
  ];
  const RULES = [
    { text: `매 라운드 양쪽이 ${CONFIG.ante}칩씩 냅니다. 상대 카드만 보이고, 내 카드는 승부가 끝나야 열립니다.` },
    { text: '높은 숫자가 판돈을 가져가고, 같은 숫자면 나눠 갖습니다. AI도 내 카드만 보고 판단합니다.' },
    { strong: `${CONFIG.penaltyRank} 폴드 벌칙: `, text: `내 카드가 ${CONFIG.penaltyRank}인데 폴드하면 ${CONFIG.foldPenalty}칩을 더 잃습니다. AI가 그러면 내가 ${CONFIG.foldPenalty}칩을 받습니다.` },
  ];

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
    number(key, fallback) {
      const value = parseInt(Store.load(key), 10);
      return Number.isFinite(value) && value >= 0 ? value : fallback;
    },
  };

  /* ===== 3. 덱 (DOM 비의존) ===== */
  const Deck = {
    create: () => SETS.slice(0, CONFIG.sets).flatMap((_, set) => (
      Array.from({ length: CONFIG.ranks }, (__, i) => ({ rank: i + 1, set })))),
    shuffle(list, rng = Math.random) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };

  /* ===== 4. AI: 자기 카드는 인자로 받지 않는다. 사람과 똑같이 상대 카드와 지나간 카드만 안다. ===== */
  const Brain = {
    // 아직 못 본 카드 중 무엇이 내 카드일지로 승률과 벌칙 카드일 확률을 센다
    estimate(foe, discards) {
      const seen = [foe, ...discards];
      const unseen = Deck.create().filter((c) => !seen.some((s) => s.rank === c.rank && s.set === c.set));
      const score = unseen.reduce((sum, c) => sum + (c.rank > foe.rank ? 1 : c.rank === foe.rank ? 0.5 : 0), 0);
      const risky = unseen.filter((c) => c.rank === CONFIG.penaltyRank).length;
      return { win: score / unseen.length, risk: risky / unseen.length };
    },
    decide({ foe, discards, pot, toCall, canRaise, foeRaises }, rng = Math.random) {
      const { win: base, risk } = Brain.estimate(foe, discards);
      const win = Math.max(0, base - AI.respect * foeRaises);
      const [small, big] = CONFIG.raises;
      const raise = (bigChance) => ({ type: 'raise', amount: rng() < bigChance ? big : small });
      if (canRaise) {
        const roll = rng();
        if (toCall === 0) {
          if (win >= AI.strong && roll < AI.openStrong) return raise(AI.bigStrong);
          if (win >= AI.fair && win < AI.strong && roll < AI.openFair) return raise(AI.bigBluff);
          if (win < AI.fair && roll < AI.openBluff) return raise(AI.bigBluff);
        } else if (roll < (win >= AI.strong ? AI.reraiseStrong : AI.reraiseBluff)) {
          return raise(win >= AI.strong ? AI.bigStrong : AI.bigBluff);
        }
      }
      if (toCall === 0) return { type: 'call' };
      const callValue = win * pot - (1 - win) * toCall;
      const foldValue = -risk * CONFIG.foldPenalty;
      const noise = (rng() * 2 - 1) * AI.noise;
      return { type: callValue + noise >= foldValue ? 'call' : 'fold' };
    },
  };

  /* ===== 5. 멈출 수 있는 예약 실행: AI가 고민하는 중에도 일시정지가 된다 ===== */
  const Later = (() => {
    let timer = 0;
    let job = null;
    let left = 0;
    let since = 0;
    const run = () => { const fn = job; job = null; fn(); };
    const arm = () => { since = performance.now(); timer = setTimeout(run, left); };
    return {
      set(fn, ms) { clearTimeout(timer); job = fn; left = ms; arm(); },
      cancel() { clearTimeout(timer); job = null; },
      hold() { if (job) { clearTimeout(timer); left = Math.max(0, left - (performance.now() - since)); } },
      release() { if (job) arm(); },
    };
  })();

  /* ===== 6. 오디오 ===== */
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
      deal: () => [0, 0.09].forEach((d) => tone('square', 480, 260, 0.05, 0.04, d)),
      call: () => tone('triangle', 520, 660, 0.07, 0.1),
      raise: () => [620, 830].forEach((f, i) => tone('triangle', f, f * 1.1, 0.08, 0.11, i * 0.06)),
      win: () => melody([523, 659, 784], 'triangle', 0.09),
      lose: () => tone('sawtooth', 240, 110, 0.3, 0.05),
      tie: () => melody([440, 440], 'triangle', 0.12),
    };
  })();

  /* ===== 7. 상태 ===== */
  const state = {
    phase: 'ready',      // ready | me | ai | result | broke
    paused: false,
    chips: BANK.getBalance(),
    best: Math.max(BANK.getBalance(), Store.number(KEYS.best, CONFIG.startChips)),
    deck: Deck.shuffle(Deck.create()),
    discards: [],
    round: 0,
    cards: { me: null, ai: null },
    bets: { me: 0, ai: 0 },
    tags: { me: '', ai: '' },
    raises: { me: 0, ai: 0 },
    checks: 0,
    chipsBefore: 0,
    winner: null,        // me | ai | tie
    message: '',
  };
  const other = (who) => (who === 'me' ? 'ai' : 'me');
  const potOf = () => state.bets.me + state.bets.ai;
  const toCall = (who) => Math.max(0, state.bets[other(who)] - state.bets[who]);
  const raisesLeft = () => state.raises.me + state.raises.ai < CONFIG.maxRaises;
  const canRaise = (amount) => raisesLeft() && state.chips >= toCall('me') + amount;
  const inRound = () => state.phase === 'me' || state.phase === 'ai';

  function setChips(value) {
    state.chips = value;
    BANK.setBalance(value);
  }
  function pay(who, amount) {
    state.bets[who] += amount;
    if (who === 'me') setChips(state.chips - amount);
  }

  /* ===== 8. 라운드 진행 ===== */
  function startRound() {
    Later.cancel();
    if (state.chips < CONFIG.ante) { goBroke(); return; }
    if (state.deck.length < CONFIG.minDeck) {
      state.deck = Deck.shuffle(Deck.create());
      state.discards = [];
    }
    state.round += 1;
    state.cards = { me: state.deck.pop(), ai: state.deck.pop() };
    state.bets = { me: 0, ai: 0 };
    state.tags = { me: '', ai: '' };
    state.raises = { me: 0, ai: 0 };
    state.checks = 0;
    state.winner = null;
    state.chipsBefore = state.chips;
    pay('me', CONFIG.ante);
    pay('ai', CONFIG.ante);
    Sound.deal();
    // 먼저 말하는 쪽을 번갈아 바꾼다
    passTurn(state.round % 2 === 1 ? 'me' : 'ai');
  }

  function goBroke() {
    state.phase = 'broke';
    state.message = `남은 칩이 ${state.chips}칩이라 참가비 ${CONFIG.ante}칩을 낼 수 없습니다.\n무료로 채우고 계속하세요.`;
    render();
  }

  function passTurn(who) {
    state.phase = who;
    if (who === 'me') {
      const need = toCall('me');
      state.message = need ? `AI가 올렸습니다. ${Math.min(need, state.chips)}칩을 내면 승부합니다.` : '내 카드는 몇일까요? 행동을 고르세요.';
    } else {
      state.message = 'AI가 고민하고 있습니다.';
      const [min, max] = CONFIG.thinkMs;
      Later.set(aiTurn, min + Math.random() * (max - min));
    }
    render();
  }

  function aiTurn() {
    const { type, amount } = Brain.decide({
      foe: state.cards.me,
      discards: state.discards,
      pot: potOf(),
      toCall: toCall('ai'),
      canRaise: raisesLeft() && state.chips > 0,
      foeRaises: state.raises.me,
    });
    act('ai', type, amount);
  }

  function act(who, type, amount = 0) {
    const need = toCall(who);
    if (type === 'fold') {
      state.tags[who] = '폴드';
      settle(other(who), who);
      return;
    }
    if (type === 'raise') {
      pay(who, need + amount);
      state.raises[who] += 1;
      state.tags[who] = `레이즈 +${amount}`;
      Sound.raise();
      passTurn(other(who));
      return;
    }
    state.tags[who] = need ? '콜' : '체크';
    Sound.call();
    if (need) {
      pay(who, who === 'me' ? Math.min(need, state.chips) : need);
      // 칩이 모자란 올인 콜이면 AI가 더 낸 만큼은 판돈에서 뺀다
      state.bets.ai = Math.min(state.bets.ai, state.bets.me);
      showdown();
      return;
    }
    state.checks += 1;
    if (state.checks === 2) showdown();
    else passTurn(other(who));
  }

  function showdown() {
    const diff = state.cards.me.rank - state.cards.ai.rank;
    settle(diff > 0 ? 'me' : diff < 0 ? 'ai' : 'tie', null);
  }

  function settle(winner, folder) {
    Later.cancel();
    const { me, ai } = state.cards;
    let gain = 0;
    if (winner === 'me') gain = potOf();
    else if (winner === 'tie') gain = potOf() / 2;
    let penalty = 0;
    if (folder && state.cards[folder].rank === CONFIG.penaltyRank) {
      penalty = folder === 'me' ? Math.min(CONFIG.foldPenalty, state.chips) : CONFIG.foldPenalty;
      gain += folder === 'me' ? -penalty : penalty;
    }
    setChips(state.chips + gain);
    if (state.chips > state.best) {
      state.best = state.chips;
      Store.save(KEYS.best, state.best);
    }
    state.discards.push(me, ai);
    state.winner = winner;
    state.phase = 'result';
    state.message = describe(winner, folder, penalty);
    Sound[{ me: 'win', ai: 'lose', tie: 'tie' }[winner]]();
    render();
  }

  function describe(winner, folder, penalty) {
    const { me, ai } = state.cards;
    const net = state.chips - state.chipsBefore;
    const change = net === 0 ? '칩 변화 없음' : `${net > 0 ? '+' : '−'}${Math.abs(net)}칩`;
    if (folder) {
      const line = folder === 'me' ? `폴드했습니다. 내 카드는 ${me.rank}, AI는 ${ai.rank}` : `AI가 폴드했습니다. 내 카드는 ${me.rank}`;
      const extra = penalty ? `${CONFIG.penaltyRank} 폴드 벌칙 ${penalty}칩 포함, ` : '';
      return `${line}\n${extra}${change}`;
    }
    const line = { me: '이겼습니다', ai: '졌습니다', tie: '비겼습니다. 판돈을 나눕니다' }[winner];
    return `${line}. 나 ${me.rank}, AI ${ai.rank}\n${change}`;
  }

  function refill() {
    if (state.phase !== 'broke') return;
    setChips(state.chips + CONFIG.refill);
    startRound();
  }

  /* ===== 9. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    chips: $('chips'), best: $('best'), deck: $('deck'), pot: $('pot'),
    slots: { me: $('myCard'), ai: $('aiCard') },
    tags: { me: $('myTag'), ai: $('aiTag') },
    bets: { me: $('myBet'), ai: $('aiBet') },
    message: $('message'), tally: $('tally'), rules: $('rules'),
    call: $('callBtn'), fold: $('foldBtn'), next: $('nextBtn'), actions: $('actions'),
    restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'), wrap: $('boardWrap'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  const raiseButtons = CONFIG.raises.map((amount) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `레이즈 +${amount}`;
    ui.actions.insertBefore(button, ui.fold);
    return { button, amount };
  });

  function svg(tag, attrs, ...children) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...children);
    return el;
  }

  const CardArt = {
    root: (label, ...children) => svg('svg', { viewBox: '0 0 100 140', preserveAspectRatio: 'xMidYMid slice', role: 'img', 'aria-label': label }, ...children),
    number: (text, fill) => svg('text', {
      x: 50, y: 69, 'text-anchor': 'middle', 'font-size': 70, 'font-weight': 900, 'letter-spacing': -4, fill,
    }, text),
    pip(shape, x, y, fill) {
      const line = { fill, stroke: PALETTE.ink, 'stroke-width': 2 };
      return shape === 'circle'
        ? svg('circle', { cx: x, cy: y, r: 6.5, ...line })
        : svg('path', { d: `M${x} ${y - 8}l8 8l-8 8l-8 -8Z`, ...line });
    },
    // 위는 큰 숫자, 아래는 숫자만큼 채워지는 열 칸
    face({ rank, set }) {
      const { name, color, shape } = SETS[set];
      const pips = Array.from({ length: CONFIG.ranks }, (_, i) => (
        CardArt.pip(shape, 14 + (i % 5) * 18, 104 + Math.floor(i / 5) * 21, i < rank ? color : PALETTE.parchment)));
      return CardArt.root(`${name} ${rank}`,
        svg('rect', { width: 100, height: 88, fill: color }),
        svg('rect', { y: 86, width: 100, height: 3, fill: PALETTE.ink }),
        CardArt.number(String(rank), PALETTE.card), ...pips);
    },
    back() {
      const stripes = Array.from({ length: 9 }, (_, i) => svg('rect', { y: i * 16, width: 100, height: 8, fill: PALETTE.parchment }));
      return CardArt.root('뒷면',
        svg('rect', { width: 100, height: 140, fill: PALETTE.card }), ...stripes,
        svg('circle', { cx: 50, cy: 70, r: 32, fill: PALETTE.ochre, stroke: PALETTE.ink, 'stroke-width': 3 }),
        svg('text', { x: 50, y: 87, 'text-anchor': 'middle', 'font-size': 48, 'font-weight': 900, fill: PALETTE.ink }, '?'));
    },
  };

  const shown = { me: {}, ai: {} };   // 지금 그려 둔 카드
  function renderCard(who) {
    const card = state.cards[who];
    const open = !!card && (who === 'ai' || !inRound());
    const slot = ui.slots[who];
    slot.classList.toggle('winner', state.phase === 'result' && state.winner === who);
    if (shown[who].card === card && shown[who].open === open) return;
    shown[who] = { card, open };
    slot.replaceChildren(open ? CardArt.face(card) : CardArt.back());
    slot.classList.remove('dealt');
    void slot.offsetWidth;   // 같은 애니메이션을 다시 재생
    slot.classList.add('dealt');
  }

  function render() {
    ui.chips.textContent = String(state.chips);
    ui.best.textContent = String(state.best);
    ui.deck.textContent = String(state.deck.length);
    ui.pot.textContent = String(potOf());
    for (const who of ['me', 'ai']) {
      renderCard(who);
      ui.tags[who].textContent = state.tags[who];
      ui.bets[who].textContent = String(state.bets[who]);
    }
    ui.message.textContent = state.message;
    renderActions();
    [...ui.tally.children].forEach((cell, i) => {
      const seen = state.discards.filter((c) => c.rank === i + 1).length;
      cell.dataset.seen = String(seen);
      cell.setAttribute('aria-label', `${i + 1}: ${seen}장 나옴`);
    });
    ui.pause.disabled = state.phase === 'ready';
    ui.pause.textContent = state.paused ? '계속하기' : '일시정지';
    ui.restart.disabled = state.phase === 'broke';
  }

  function renderActions() {
    const done = state.phase === 'result' || state.phase === 'broke';
    const mine = state.phase === 'me';
    const need = toCall('me');
    [ui.call, ui.fold, ...raiseButtons.map((r) => r.button)].forEach((b) => { b.hidden = done; b.disabled = !mine; });
    raiseButtons.forEach(({ button, amount }) => { button.disabled = !mine || !canRaise(amount); });
    if (!need) ui.call.textContent = '체크';
    else ui.call.textContent = need >= state.chips ? `올인 콜 ${state.chips}` : `콜 ${need}`;
    ui.next.hidden = !done;
    ui.next.textContent = state.phase === 'broke' ? `무료 칩 리필 (+${CONFIG.refill})` : '다음 라운드';
  }

  const OVERLAYS = {
    ready: () => ({
      title: 'Blind Duel',
      text: '내 카드는 나만 모릅니다.\nAI의 카드와 행동을 보고 승부할지 물러날지 정하세요.',
      button: '시작',
      hint: `라운드마다 참가비 ${CONFIG.ante}칩, 모두 무료 연습 칩입니다`,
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

  function renderStatic() {
    ui.tally.replaceChildren(...Array.from({ length: CONFIG.ranks }, (_, i) => {
      const cell = document.createElement('span');
      cell.textContent = String(i + 1);
      cell.setAttribute('role', 'img');
      return cell;
    }));
    ui.rules.replaceChildren(...RULES.map(({ strong, text }) => {
      const item = document.createElement('li');
      if (strong) {
        const head = document.createElement('strong');
        head.textContent = strong;
        item.append(head);
      }
      item.append(text);
      return item;
    }));
  }

  /* ===== 10. 조작 ===== */
  function playerAct(type, amount) {
    if (state.paused || state.phase !== 'me') return;
    if (type === 'raise' && !canRaise(amount)) return;
    act('me', type, amount);
  }

  function setPaused(value) {
    if (state.phase === 'ready' || state.paused === value) return;
    state.paused = value;
    if (value) Later.hold(); else Later.release();
    render();
    showOverlay(value ? 'paused' : null);
  }

  // 불리한 판을 공짜로 무르지 못하도록, 진행 중 재시작은 폴드(벌칙 포함)로 정산한다
  function restart() {
    if (state.phase === 'ready') { begin(); return; }
    setPaused(false);
    if (state.phase === 'broke') return;
    const folding = inRound();
    if (folding) act('me', 'fold');
    const outcome = state.message.replace('\n', ', ');
    startRound();
    if (!folding || !inRound()) return;
    state.message = `지난 판: ${outcome}\n${state.message}`;
    render();
  }

  function begin() {
    showOverlay(null);
    startRound();
  }

  function proceed() {
    if (state.phase === 'ready') begin();
    else if (state.paused) setPaused(false);
    else if (state.phase === 'result') startRound();
    else if (state.phase === 'broke') refill();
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
    Digit1: () => playerAct('call'),
    Numpad1: () => playerAct('call'),
    Digit4: () => playerAct('fold'),
    Numpad4: () => playerAct('fold'),
  };
  CONFIG.raises.forEach((amount, i) => {
    KEYMAP[`Digit${i + 2}`] = KEYMAP[`Numpad${i + 2}`] = () => playerAct('raise', amount);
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

  const autoPause = () => { if (inRound()) setPaused(true); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    // 마우스로 누른 버튼에 초점이 남으면 Space가 그 버튼을 다시 누르게 된다
    el.addEventListener('click', (e) => { if (e.detail) el.blur(); Sound.unlock(); fn(); });
  }
  bindClick(ui.button, proceed);
  bindClick(ui.next, proceed);
  bindClick(ui.call, () => playerAct('call'));
  bindClick(ui.fold, () => playerAct('fold'));
  raiseButtons.forEach(({ button, amount }) => bindClick(button, () => playerAct('raise', amount)));
  bindClick(ui.restart, restart);
  bindClick(ui.pause, () => setPaused(!state.paused));
  bindClick(ui.mute, toggleMute);

  renderStatic();
  renderMute();
  BANK.onChange((balance) => { state.chips = balance; render(); });
  render();
  showOverlay('ready');
})();
