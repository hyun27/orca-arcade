/* Cell Deck - 모든 카드를 펼쳐 놓고 푸는 여덟 줄 카드 퍼즐. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const KEYS = {
    best: 'orcaArcade.cellDeck.best',             // 누적 승리 수
    muted: 'orcaArcade.muted',
  };
  const COLUMNS = 8;             // 52장을 돌리면 앞 네 줄은 7장, 뒤 네 줄은 6장이 된다
  const CELLS = 4;
  const DOUBLE_CLICK_MS = 400;
  const DRAG_THRESHOLD = 6;      // 이만큼(px) 움직여야 끌기로 본다
  const MOTION = { move: 200, stagger: 45, winDelay: 500 }; // move는 style.css의 .card transition과 같은 값

  // 카드 크기와 간격. 별도 표기가 없으면 카드 폭(w) 또는 높이(h)에 대한 비율이다.
  const LAYOUT = {
    padding: 16, paddingNarrow: 8, narrow: 600, // px
    gapMin: 7, gapMax: 24, rowGap: 14,          // px
    labelHeight: 22, bandBottom: 12,            // px. 윗단의 글자 줄 높이와 아래 여백
    ratio: 1.4,
    tableRows: 4.3,       // 판 높이에 들어가야 하는 카드 높이의 수
    step: 0.27,           // 줄에서 겹친 카드가 드러나는 높이
  };

  const PALETTE = {
    ink: '#141414', red: '#d93b2b', card: '#fffdf8', paper: '#ebe3d3', ochre: '#f5b82e',
  };
  const SUITS = [
    { name: '스페이드', color: PALETTE.ink, path: 'M0 -11C2 -6 10 -2 10 4C10 8 4 9 1.5 5.5L3.5 11H-3.5L-1.5 5.5C-4 9 -10 8 -10 4C-10 -2 -2 -6 0 -11Z' },
    { name: '하트', color: PALETTE.red, path: 'M0 10C-13 1 -11 -9 -5.5 -9C-2.5 -9 0 -7 0 -4.5C0 -7 2.5 -9 5.5 -9C11 -9 13 1 0 10Z' },
    { name: '클럽', color: PALETTE.ink, path: 'M-4.8 -5.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM-10 2.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM0.4 2.5a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0ZM1.3 -2L-1.3 -2L-3.5 11H3.5Z' },
    { name: '다이아몬드', color: PALETTE.red, path: 'M0 -11L8.5 0L0 11L-8.5 0Z' },
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const KING = RANKS.length;

  const TEXT = {
    start: {
      title: 'Cell Deck', button: '게임 시작', hint: 'Enter로 시작',
      text: '52장이 모두 보이는 카드 퍼즐입니다. 색을 번갈아 큰 수에서 작은 수로 쌓고, 빈 셀 네 칸에 카드를 잠시 맡기며 네 무늬를 A부터 K까지 모으세요.',
    },
    paused: { title: '일시정지', button: '계속하기', hint: 'Esc 또는 P로 계속', text: '카드를 가려 두었습니다. 시간도 멈춰 있어요.' },
    won: { title: '완성!', button: '새 게임', hint: 'Enter 또는 R로 새 게임' },
    dealt: '카드를 골라 옮겨 보세요',
    illegal: '그 자리에는 놓을 수 없어요',
    noFoundation: '아직 완성 더미로 보낼 수 없어요',
    notRun: '색이 번갈아 이어진 카드만 함께 옮길 수 있어요',
    limit: (n) => `지금 그 자리로는 한 번에 ${n}장까지만 옮길 수 있어요`,
    noSafe: '지금 안전하게 정리할 카드가 없어요',
    stuck: '더 옮길 곳이 없어요. Z로 되돌리거나 R로 새로 시작하세요',
    undone: '한 수 되돌렸어요',
    collected: (n) => `${n}장을 완성 더미로 정리했어요`,
  };

  const SFX = {
    pick: [{ from: 520, to: 640, dur: 0.05, vol: 0.07 }],
    place: [{ from: 300, to: 170, dur: 0.08, vol: 0.16 }],
    foundation: [{ from: 587, to: 590, dur: 0.12, vol: 0.11 }, { from: 880, to: 884, dur: 0.16, vol: 0.1, at: 0.07 }],
    undo: [{ from: 360, to: 480, dur: 0.09, vol: 0.09 }],
    error: [{ from: 180, to: 150, dur: 0.12, vol: 0.13 }],
    win: [392, 523, 659, 784, 1047].map((f, i) => ({ from: f, to: f * 1.01, dur: 0.24, vol: 0.13, at: i * 0.11 })),
  };

  /* ===== 저장소 (차단돼도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
    /** 0 이상의 정수만 인정하고, 없거나 손상된 값은 0 */
    loadCount(key) {
      const value = Number(Store.load(key));
      return Number.isSafeInteger(value) && value > 0 ? value : 0;
    },
  };

  /* ===== 효과음 (Web Audio 합성) ===== */
  const Sound = (() => {
    let ctx = null;
    let muted = Store.load(KEYS.muted) === '1';
    /** 브라우저가 사용자 입력 이후에만 소리를 허용하므로 입력 처리 중에 호출한다. */
    function unlock() {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (muted || !Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    function tone({ from, to, dur, vol, at = 0 }) {
      const start = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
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
        if (!muted) unlock();
        else if (ctx) ctx.suspend().catch(() => {});
      },
      play(name) { if (!muted && ctx) SFX[name].forEach(tone); },
    };
  })();

  /* ===== 카드: 0~51 정수 id. 무늬 = id / 13, 숫자 = id % 13 + 1 ===== */
  const suitOf = (id) => Math.floor(id / KING);
  const rankOf = (id) => (id % KING) + 1;
  const isRed = (id) => suitOf(id) % 2 === 1;
  const cardName = (id) => `${SUITS[suitOf(id)].name} ${RANKS[rankOf(id) - 1]}`;

  /** Fisher-Yates */
  function shuffledDeck() {
    const deck = Array.from({ length: SUITS.length * KING }, (_, i) => i);
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  /* ===== 판: 더미 이름 → 카드 id 배열(마지막이 맨 위) ===== */
  const pileNames = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);
  const CELL_PILES = pileNames('c', CELLS);
  const FOUNDATIONS = pileNames('f', SUITS.length);
  const TABLEAU = pileNames('t', COLUMNS);
  const PILES = [...CELL_PILES, ...FOUNDATIONS, ...TABLEAU];
  const isCell = (pile) => pile[0] === 'c';
  const isFoundation = (pile) => pile[0] === 'f';
  const isTableau = (pile) => pile[0] === 't';
  const indexOf = (pile) => Number(pile.slice(1));

  let board = null;

  function deal() {
    const piles = Object.fromEntries(PILES.map((pile) => [pile, []]));
    shuffledDeck().forEach((id, i) => piles[TABLEAU[i % COLUMNS]].push(id));
    return piles;
  }

  const cloneBoard = (piles) => Object.fromEntries(PILES.map((pile) => [pile, piles[pile].slice()]));

  /* ===== 규칙 ===== */
  const isEmpty = (pile) => board[pile].length === 0;
  const topOf = (pile) => board[pile][board[pile].length - 1];
  /** upper(아래에 깔린 카드) 위에 lower를 이어 놓을 수 있는가 */
  const follows = (upper, lower) => isRed(upper) !== isRed(lower) && rankOf(upper) === rankOf(lower) + 1;

  /** index번째부터 맨 위까지 한 묶음으로 집을 수 있는가 */
  function isMovable(pile, index) {
    const list = board[pile];
    if (isFoundation(pile) || index < 0 || index >= list.length) return false;
    return list.slice(index + 1).every((id, i) => follows(list[index + i], id));
  }

  /**
   * 한 번에 옮길 수 있는 장수 = (1 + 빈 셀) x 2^(빈 줄).
   * 한 장씩 옮기는 과정을 줄인 것이므로, 도착지가 빈 줄이면 그 줄은 임시 자리로 세지 않는다.
   */
  function moveCapacity(to = null) {
    const freeCells = CELL_PILES.filter(isEmpty).length;
    const spareColumns = TABLEAU.filter((pile) => pile !== to && isEmpty(pile)).length;
    return (1 + freeCells) * 2 ** spareColumns;
  }

  /** 옮길 수 없는 이유. 옮길 수 있으면 null */
  function moveProblem(from, index, to) {
    if (from === to || !isMovable(from, index)) return 'illegal';
    const lead = board[from][index];
    const count = board[from].length - index;
    if (isCell(to)) return count === 1 && isEmpty(to) ? null : 'illegal';
    if (isFoundation(to)) {
      return count === 1 && suitOf(lead) === indexOf(to) && rankOf(lead) === board[to].length + 1 ? null : 'illegal';
    }
    if (!isEmpty(to) && !follows(topOf(to), lead)) return 'illegal';
    return count <= moveCapacity(to) ? null : 'limit';
  }
  const canMove = (from, index, to) => moveProblem(from, index, to) === null;
  const problemText = (problem, to) => (problem === 'limit' ? TEXT.limit(moveCapacity(to)) : TEXT.illegal);

  const moveCards = (from, index, to) => { board[to].push(...board[from].splice(index)); };

  /**
   * 자동 정리해도 손해가 없는 카드 한 장을 찾는다.
   * 반대 색의 한 단계 낮은 카드가 모두 완성 더미에 있으면 그 위에 받칠 카드가 더는 없으므로 안전하다.
   */
  function findSafeMove() {
    for (const from of [...CELL_PILES, ...TABLEAU]) {
      if (isEmpty(from)) continue;
      const index = board[from].length - 1;
      const id = topOf(from);
      const to = FOUNDATIONS[suitOf(id)];
      const supported = FOUNDATIONS.every((pile, suit) => (suit % 2 === 1) === isRed(id) || board[pile].length >= rankOf(id) - 1);
      if ((supported || rankOf(id) <= 2) && canMove(from, index, to)) return { from, index, to };
    }
    return null;
  }

  /** 여러 장 이동에는 빈 셀이나 빈 줄이 필요하므로 맨 위 카드만 확인하면 충분하다. */
  const isStuck = () => ![...CELL_PILES, ...TABLEAU].some((from) => !isEmpty(from)
    && PILES.some((to) => canMove(from, board[from].length - 1, to)));

  const isWon = () => FOUNDATIONS.every((pile) => board[pile].length === KING);

  /* ===== 상태 ===== */
  let mode = 'start';     // start | playing | paused | won
  let history = [];
  let selection = null;   // { pile, index }
  let drag = null;
  let lastClick = { id: null, time: 0 };
  let moves = 0;
  let wins = Store.loadCount(KEYS.best);
  let elapsed = 0;        // 멈추기 전까지 누적된 시간(ms)
  let resumedAt = 0;
  let winTimer = 0;
  let settleTimer = 0;

  /* ===== SVG 그림 (카드 viewBox 100 x 140) ===== */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...children);
    return node;
  }

  const Art = (() => {
    // 그림 카드 머리 장식 (도형만으로 구성한 자체 디자인)
    const HEADWEAR = {
      J: 'M37 40L39 30H61L64 40ZM58 30L70 19L64 34Z',
      Q: 'M37 40L35 29L43 34L50 25L57 34L65 29L63 40Z',
      K: 'M36 40V24L43 31L50 21L57 31L64 24V40Z',
    };
    const suitMark = (suit, x, y, scale) => svg('path', {
      d: SUITS[suit].path, fill: SUITS[suit].color, transform: `translate(${x} ${y}) scale(${scale})`,
    });
    const sheet = () => svg('rect', { x: 1.5, y: 1.5, width: 97, height: 137, rx: 5, fill: PALETTE.card, stroke: PALETTE.ink, 'stroke-width': 3 });
    const cardSvg = (parts) => svg('svg', { viewBox: '0 0 100 140', 'aria-hidden': 'true' }, parts);

    function court(suit, rank) {
      const shape = (d, fill) => svg('path', { d, fill, stroke: PALETTE.ink, 'stroke-width': 2, 'stroke-linejoin': 'round' });
      return [
        svg('rect', { x: 14, y: 42, width: 72, height: 86, fill: PALETTE.paper, stroke: PALETTE.ink, 'stroke-width': 2.5 }),
        svg('g', { transform: 'translate(-22 27.2) scale(1.44)' }, [
          shape(rank === 'Q' ? 'M36 40H64L68 60H32Z' : 'M38 40H62V54H38Z', PALETTE.ink),
          shape('M25 70L31 59L50 55L69 59L75 70Z', SUITS[suit].color),
          shape('M43 56L50 70L57 56Z', PALETTE.ochre),
          shape('M41 40H59V50L50 58L41 50Z', PALETTE.card),
          shape(HEADWEAR[rank], PALETTE.ochre),
          svg('path', { d: 'M45 45.5h2M53 45.5h2M48 52h4', stroke: PALETTE.ink, 'stroke-width': 1.8 }),
        ]),
      ];
    }

    return {
      /** 숫자와 무늬를 윗줄에 모아 겹쳐 쌓아도 읽히게 한다. */
      front(id) {
        const suit = suitOf(id);
        const rank = RANKS[rankOf(id) - 1];
        const label = svg('text', {
          x: 9, y: 29, fill: SUITS[suit].color, 'font-family': 'system-ui, sans-serif',
          'font-size': 30, 'font-weight': 900, 'letter-spacing': rank === '10' ? -2 : 0,
        });
        label.textContent = rank;
        const center = HEADWEAR[rank] ? court(suit, rank) : [suitMark(suit, 50, 86, rank === 'A' ? 3.6 : 2.7)];
        return cardSvg([sheet(), label, suitMark(suit, 79, 19, 1), ...center]);
      },
      emblem: (suit) => svg('svg', { viewBox: '-12 -12 24 24', 'aria-hidden': 'true' }, [
        svg('path', { d: SUITS[suit].path, fill: PALETTE.card }),
      ]),
    };
  })();

  /* ===== 화면 요소 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    time: $('time'), moves: $('moves'), best: $('best'), capacity: $('capacity'), status: $('status'), table: $('table'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'), undo: $('undoBtn'), auto: $('autoBtn'),
    overlay: $('overlay'), art: $('overlayArt'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  function tableButton(className, children) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    node.append(...children);
    ui.table.append(node);
    return node;
  }

  function slotName(pile) {
    if (isFoundation(pile)) return `${SUITS[indexOf(pile)].name} 완성 더미`;
    return isCell(pile) ? `빈 셀 ${indexOf(pile) + 1}` : `${indexOf(pile) + 1}번째 빈 줄`;
  }
  const slots = Object.fromEntries(PILES.map((pile) => {
    const node = tableButton('slot', isFoundation(pile) ? [Art.emblem(indexOf(pile))] : []);
    node.classList.toggle('foundation', isFoundation(pile));
    node.dataset.pile = pile;
    node.setAttribute('aria-label', slotName(pile));
    return [pile, node];
  }));
  const cards = Array.from({ length: SUITS.length * KING }, (_, id) => {
    const node = tableButton('card', [Art.front(id)]);
    node.dataset.id = id;
    return { node, x: 0, y: 0 };
  });

  /* ===== 배치 계산 ===== */
  let size = null; // { w, h, left, top, gap, tableauTop, tableauHeight }

  function measure() {
    const width = ui.table.clientWidth;
    const height = ui.table.clientHeight;
    const pad = width < LAYOUT.narrow ? LAYOUT.paddingNarrow : LAYOUT.padding;
    const top = LAYOUT.labelHeight;
    const byWidth = (width - pad * 2 - LAYOUT.gapMin * (COLUMNS - 1)) / COLUMNS;
    const byHeight = (height - top - LAYOUT.bandBottom - LAYOUT.rowGap - pad) / LAYOUT.tableRows / LAYOUT.ratio;
    const w = Math.floor(Math.min(byWidth, byHeight));
    const h = Math.round(w * LAYOUT.ratio);
    const gap = Math.min(LAYOUT.gapMax, (width - pad * 2 - w * COLUMNS) / (COLUMNS - 1));
    const left = (width - w * COLUMNS - gap * (COLUMNS - 1)) / 2;
    const band = top + h + LAYOUT.bandBottom;
    const tableauTop = band + LAYOUT.rowGap;
    size = { w, h, gap, left, top, tableauTop, tableauHeight: height - tableauTop - pad };
    Object.entries({ w, h, band, edge: left, 'half-gap': gap / 2 }).forEach(([name, value]) => {
      ui.table.style.setProperty(`--${name}`, `${value}px`);
    });
  }

  /** 윗단은 빈 셀 4칸 · 완성 더미 4칸, 아랫단은 여덟 줄. 모두 같은 여덟 열에 맞춘다. */
  function pileOrigin(pile) {
    const column = indexOf(pile) + (isFoundation(pile) ? CELLS : 0);
    return { x: size.left + column * (size.w + size.gap), y: isTableau(pile) ? size.tableauTop : size.top };
  }

  /** 줄이 길어져 판을 넘칠 것 같으면 겹치는 간격을 좁힌다. */
  function cardPositions(pile) {
    const { x, y } = pileOrigin(pile);
    const list = board[pile];
    const step = isTableau(pile)
      ? Math.min(LAYOUT.step * size.h, (size.tableauHeight - size.h) / Math.max(1, list.length - 1))
      : 0;
    return list.map((_, i) => ({ x, y: y + i * step }));
  }

  /* ===== 그리기 ===== */
  const LIFT = 100; // 움직이는 카드가 다른 카드 위로 지나가게 하는 z-index 가산값
  const place = (node, x, y) => { node.style.transform = `translate(${x}px, ${y}px)`; };

  const moving = new Set(); // 날아가는 중인 카드. 도착할 때까지 위에 그리고, 클릭은 아래로 통과시킨다.

  function settle() {
    moving.forEach((node) => {
      node.style.zIndex = Number(node.dataset.index) + 1;
      node.style.transitionDelay = '';
      node.classList.remove('moving');
    });
    moving.clear();
  }

  /** order: 차례로 날아가게 할 카드 id 목록(자동 정리용) */
  function renderBoard(order = []) {
    const isTarget = (pile) => selection !== null && canMove(selection.pile, selection.index, pile);
    let anyMoved = false;
    for (const pile of PILES) {
      const list = board[pile];
      const positions = cardPositions(pile);
      const origin = pileOrigin(pile);
      const target = isTarget(pile);
      place(slots[pile], origin.x, origin.y);
      slots[pile].tabIndex = list.length ? -1 : 0;
      slots[pile].classList.toggle('target', target && !list.length);

      list.forEach((id, i) => {
        const card = cards[id];
        const { node } = card;
        const { x, y } = positions[i];
        const top = i === list.length - 1;
        const movable = isMovable(pile, i);
        const moved = card.x !== x || card.y !== y;
        const turn = order.indexOf(id);
        card.x = x;
        card.y = y;
        node.dataset.pile = pile;
        node.dataset.index = i;
        node.classList.toggle('foundation', isFoundation(pile));
        node.classList.toggle('movable', movable);
        node.classList.toggle('selected', selection !== null && selection.pile === pile && i >= selection.index);
        node.classList.toggle('target', target && top);
        node.classList.remove('dragging');
        node.tabIndex = movable || top ? 0 : -1;
        node.setAttribute('aria-label', cardName(id));
        node.style.transitionDelay = turn > 0 ? `${turn * MOTION.stagger}ms` : '';
        if (moved) { moving.add(node); anyMoved = true; }
        node.classList.toggle('moving', moving.has(node));
        node.style.zIndex = i + 1 + (moving.has(node) ? LIFT : 0);
        place(node, x, y);
      });
    }
    if (!anyMoved) return;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, MOTION.move + order.length * MOTION.stagger);
  }

  function currentElapsed() {
    return elapsed + (mode === 'playing' ? performance.now() - resumedAt : 0);
  }
  function timeText() {
    const seconds = Math.floor(currentElapsed() / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
  function renderTime() { ui.time.textContent = timeText(); }

  function renderPanel() {
    const playing = mode === 'playing';
    renderTime();
    ui.moves.textContent = moves;
    ui.best.textContent = wins;
    ui.capacity.textContent = Math.min(KING, moveCapacity()); // 이어진 묶음은 K~A 13장이 최대
    ui.undo.disabled = !playing || !history.length;
    ui.auto.disabled = !playing || !findSafeMove();
    ui.pause.disabled = !playing && mode !== 'paused';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  function render(order) {
    renderBoard(order);
    renderPanel();
  }

  const say = (message) => { ui.status.textContent = message; };

  function showOverlay({ title, text, button, hint }) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
    ui.art.hidden = mode === 'paused';
    ui.overlay.hidden = false;
    ui.table.classList.add('concealed');
    ui.button.focus({ preventScroll: true });
  }
  function hideOverlay() {
    ui.overlay.hidden = true;
    ui.table.classList.remove('concealed');
  }

  /* ===== 플레이 ===== */
  /** 판을 바꾸는 모든 행동은 여기를 거친다. 한 번의 commit이 되돌리기 한 단계다. */
  function commit(change, { sound, count = 1, order } = {}) {
    history.push(cloneBoard(board));
    change();
    moves += count;
    selection = null;
    Sound.play(sound);
    if (isWon()) finish(order);
    else {
      render(order);
      if (isStuck()) say(TEXT.stuck);
    }
  }

  function tryMove(from, index, to) {
    if (!canMove(from, index, to)) return false;
    say('');
    commit(() => moveCards(from, index, to), { sound: isFoundation(to) ? 'foundation' : 'place' });
    return true;
  }

  function reject(message) {
    selection = null;
    say(message);
    Sound.play('error');
    render();
  }

  function autoCollect() {
    if (!findSafeMove()) { reject(TEXT.noSafe); return; }
    const order = [];
    const before = board;
    board = cloneBoard(before); // 몇 장이 움직이는지 먼저 계산한 뒤 한 단계로 확정한다
    for (let move = findSafeMove(); move; move = findSafeMove()) {
      order.push(board[move.from][move.index]);
      moveCards(move.from, move.index, move.to);
    }
    const after = board;
    board = before;
    say(TEXT.collected(order.length));
    commit(() => { board = after; }, { sound: 'foundation', count: order.length, order });
  }

  /** 판만 되돌린다. 이동 수는 실제로 둔 수를 세므로 줄이지 않는다. */
  function undo() {
    if (!history.length) return;
    board = history.pop();
    selection = null;
    say(TEXT.undone);
    Sound.play('undo');
    render();
  }

  /** 카드나 빈 자리를 눌렀을 때: 고른 카드가 있으면 옮기고, 아니면 고른다. */
  function activate(pile, index) {
    const id = index === null ? null : board[pile][index];
    const isDouble = id !== null && lastClick.id === id && performance.now() - lastClick.time < DOUBLE_CLICK_MS;
    lastClick = { id: isDouble ? null : id, time: performance.now() };

    if (isDouble && isMovable(pile, index)) {
      if (!tryMove(pile, index, FOUNDATIONS[suitOf(id)])) reject(TEXT.noFoundation);
      return;
    }
    if (selection) {
      const { pile: from, index: fromIndex } = selection;
      if (from === pile && fromIndex === index) {
        selection = null;
        render();
        return;
      }
      // 완성 더미는 어느 칸을 눌러도 고른 카드의 무늬 자리로 보낸다.
      const to = isFoundation(pile) ? FOUNDATIONS[suitOf(board[from][fromIndex])] : pile;
      const problem = moveProblem(from, fromIndex, to);
      if (!problem) {
        tryMove(from, fromIndex, to);
        lastClick.id = null;
        return;
      }
      if (problem === 'limit') { reject(problemText(problem, to)); return; }
    }
    if (index !== null && isMovable(pile, index)) {
      selection = { pile, index };
      say('');
      Sound.play('pick');
      render();
    } else if (selection) {
      reject(TEXT.illegal);
    } else if (index !== null && isTableau(pile)) {
      reject(TEXT.notRun);
    }
  }

  /* ===== 끌어서 옮기기 ===== */
  function dragCards() { return board[drag.pile].slice(drag.index); }

  function startDrag(event) {
    const node = event.target.closest('.card');
    if (mode !== 'playing' || drag || event.button !== 0 || !node || !node.classList.contains('movable')) return;
    drag = {
      node, pointer: event.pointerId, pile: node.dataset.pile, index: Number(node.dataset.index),
      startX: event.clientX, startY: event.clientY, dx: 0, dy: 0, active: false,
    };
  }

  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    drag.dx = event.clientX - drag.startX;
    drag.dy = event.clientY - drag.startY;
    if (!drag.active) {
      if (Math.hypot(drag.dx, drag.dy) < DRAG_THRESHOLD) return;
      drag.active = true;
      drag.node.setPointerCapture(drag.pointer);
      selection = { pile: drag.pile, index: drag.index };
      clearTimeout(settleTimer);
      settle();
      renderBoard();
    }
    dragCards().forEach((id, i) => {
      const { node, x, y } = cards[id];
      node.classList.add('dragging');
      node.style.zIndex = LIFT * 10 + i;
      place(node, x + drag.dx, y + drag.dy);
    });
  }

  /** 끌던 카드와 가장 많이 겹치는 더미. 놓을 수 있는 곳이 하나라도 겹치면 그곳을 우선한다. */
  function dropTarget() {
    const lead = cards[dragCards()[0]];
    const x = lead.x + drag.dx;
    const y = lead.y + drag.dy;
    let bestPile = null;
    let bestScore = 0;
    for (const pile of PILES) {
      if (pile === drag.pile) continue;
      const origin = pileOrigin(pile);
      const bottom = isTableau(pile) ? origin.y + size.tableauHeight : origin.y + size.h;
      const overlapX = Math.min(x, origin.x) + size.w - Math.max(x, origin.x);
      const overlapY = Math.min(y + size.h, bottom) - Math.max(y, origin.y);
      const area = Math.max(0, overlapX) * Math.max(0, overlapY);
      const score = canMove(drag.pile, drag.index, pile) ? area + size.w * size.h : area;
      if (area > 0 && score > bestScore) { bestScore = score; bestPile = pile; }
    }
    return bestPile;
  }

  let ignoreClick = false; // 끌기를 마칠 때 따라오는 click을 무시한다

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (!drag.active) { drag = null; return; }
    const { pile, index } = drag;
    const to = event.type === 'pointerup' ? dropTarget() : null;
    drag = null;
    ignoreClick = true;
    setTimeout(() => { ignoreClick = false; }, 0);
    selection = null;
    if (!to) render();
    else if (!tryMove(pile, index, to)) reject(problemText(moveProblem(pile, index, to), to));
  }

  function cancelDrag() {
    if (drag && drag.active) selection = null;
    drag = null;
  }

  /* ===== 진행 ===== */
  function newGame() {
    clearTimeout(winTimer);
    cancelDrag();
    board = deal();
    history = [];
    selection = null;
    moves = 0;
    elapsed = 0;
    resumedAt = performance.now();
    mode = 'playing';
    say(TEXT.dealt);
    hideOverlay();
    render();
  }

  function pause() {
    if (mode !== 'playing') return;
    cancelDrag();
    elapsed = currentElapsed();
    mode = 'paused';
    render();
    showOverlay(TEXT.paused);
  }

  function resume() {
    if (mode !== 'paused') return;
    resumedAt = performance.now();
    mode = 'playing';
    hideOverlay();
    render();
  }

  function finish(order = []) {
    elapsed = currentElapsed();
    mode = 'won';
    wins += 1;
    Store.save(KEYS.best, wins);
    render(order);
    const text = `${timeText()} 동안 ${moves}번 움직여 네 무늬를 모두 모았습니다.`;
    winTimer = setTimeout(() => {
      Sound.play('win');
      showOverlay({ ...TEXT.won, text });
    }, MOTION.winDelay + order.length * MOTION.stagger);
  }

  function toggleMute() { Sound.toggle(); renderPanel(); }
  const togglePause = () => (mode === 'paused' ? resume() : pause());
  const whilePlaying = (action) => () => { if (mode === 'playing' && !(drag && drag.active)) action(); };

  /* ===== 입력 ===== */
  // 한글 입력 상태에서도 동작하도록 key 대신 code를 쓴다.
  const SHORTCUTS = {
    Escape: togglePause, KeyP: togglePause, KeyR: newGame, KeyM: toggleMute,
    KeyZ: whilePlaying(undo), KeyA: whilePlaying(autoCollect),
  };
  document.addEventListener('keydown', (event) => {
    const undoCombo = event.code === 'KeyZ' && !event.shiftKey && !event.altKey;
    if ((event.ctrlKey || event.metaKey || event.altKey) && !undoCombo) return;
    const action = Object.hasOwn(SHORTCUTS, event.code) ? SHORTCUTS[event.code] : null;
    if (!action || (event.repeat && event.code !== 'KeyZ')) return;
    event.preventDefault();
    Sound.unlock();
    action();
  });

  document.addEventListener('pointerdown', Sound.unlock);
  ui.table.addEventListener('click', (event) => {
    const node = event.target.closest('[data-pile]');
    if (!node || mode !== 'playing' || ignoreClick) return;
    Sound.unlock();
    activate(node.dataset.pile, node.dataset.index === undefined ? null : Number(node.dataset.index));
  });
  ui.table.addEventListener('pointerdown', startDrag);
  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  ui.pause.addEventListener('click', togglePause);
  ui.restart.addEventListener('click', newGame);
  ui.mute.addEventListener('click', toggleMute);
  ui.undo.addEventListener('click', whilePlaying(undo));
  ui.auto.addEventListener('click', whilePlaying(autoCollect));
  ui.button.addEventListener('click', () => { Sound.unlock(); if (mode === 'paused') resume(); else newGame(); });

  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new ResizeObserver(() => { cancelDrag(); measure(); renderBoard(); }).observe(ui.table);
  setInterval(() => { if (mode === 'playing') renderTime(); }, 250);

  /* ===== 시작 ===== */
  ui.art.append(...SUITS.map((_, suit) => Art.front(suit * KING + [0, KING - 1, KING - 2, KING - 3][suit])));
  board = deal();
  measure();
  render();
  showOverlay(TEXT.start);
})();
