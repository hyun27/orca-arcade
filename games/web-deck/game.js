/* Web Deck - 두 벌(104장)을 열 줄에 펼쳐 K부터 A까지 잇는 스파이더 카드. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const KEYS = {
    best: 'orcaArcade.webDeck.best',     // 완주했을 때의 최고 점수
    level: 'orcaArcade.webDeck.level',   // 마지막으로 고른 난이도
    muted: 'orcaArcade.muted',
  };
  const COLUMNS = 10;
  const RUNS = 8;                // 완성해야 하는 묶음 수. 카드도 13장짜리 여덟 벌이다
  const TABLEAU_CARDS = 54;      // 돌리고 나면 앞 네 줄은 6장, 뒤 여섯 줄은 5장이 된다
  const DOUBLE_CLICK_MS = 400;
  const DRAG_THRESHOLD = 6;      // 이만큼(px) 움직여야 끌기로 본다
  const DROP_OVERLAP = 0.3;      // 카드 폭의 이 비율 이상 겹친 줄에만 놓는다
  const HINT_MS = 3000;
  const MOTION = { move: 200, stagger: 35, winDelay: 500 }; // move는 style.css의 .card transition과 같은 값
  const SCORE = { start: 500, perMove: 1 }; // 묶음 보너스는 난이도별(LEVELS)

  // suits는 SUITS의 번호. 여덟 벌에 차례로 돌아가며 배정한다.
  const LEVELS = [
    { id: '1', label: '1슈트', suits: [0], runBonus: 100 },
    { id: '2', label: '2슈트', suits: [0, 1], runBonus: 150 },
  ];

  // 힌트 점수. 합이 0보다 큰 수만 쓸모 있는 수로 본다.
  const HINT = { sameSuit: 40, clearColumn: 35, reveal: 30, tidy: 5, toEmpty: -25, breakRun: -100 };

  // 카드 크기와 간격. 별도 표기가 없으면 카드 높이(h)에 대한 비율이다.
  const LAYOUT = {
    padding: 16, paddingNarrow: 6, narrow: 600, // px
    gapMin: 8, gapMinNarrow: 3, gapMax: 22, rowGap: 14, // px
    labelHeight: 22, bandBottom: 12,            // px. 윗단의 글자 줄 높이와 아래 여백
    ratio: 1.4,
    tableRows: 4.1,       // 판 높이에 들어가야 하는 카드 높이의 수
    compactWidth: 56,     // px. 카드 폭이 이보다 좁으면 간단한 얼굴을 쓴다
    step: { up: 0.27, down: 0.12 },         // 줄에서 겹친 카드가 드러나는 높이
    stepCompact: { up: 0.45, down: 0.16 },
    downStepMin: 3,       // px. 줄이 길어지면 뒷면 카드부터 이만큼까지 좁힌다
    stockColumns: 2,      // 윗단에서 대기 덱이 차지하는 열 수. 나머지는 완성 슬롯
    stockFan: 0.12,       // 대기 덱 한 회분마다 옆으로 밀리는 거리(카드 폭 대비)
  };

  const PALETTE = {
    ink: '#1d1a16', red: '#b3261c', card: '#fffdf8', paper: '#ebe0cc', ochre: '#f2b632', plum: '#5b2447', thread: '#e7c9b4',
  };
  const SUITS = [
    { name: '스페이드', color: PALETTE.ink, path: 'M0 -11C2 -6 10 -2 10 4C10 8 4 9 1.5 5.5L3.5 11H-3.5L-1.5 5.5C-4 9 -10 8 -10 4C-10 -2 -2 -6 0 -11Z' },
    { name: '하트', color: PALETTE.red, path: 'M0 10C-13 1 -11 -9 -5.5 -9C-2.5 -9 0 -7 0 -4.5C0 -7 2.5 -9 5.5 -9C11 -9 13 1 0 10Z' },
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const KING = RANKS.length;
  const TOTAL_CARDS = RUNS * KING;
  const DEALS = (TOTAL_CARDS - TABLEAU_CARDS) / COLUMNS;

  const TEXT = {
    start: {
      title: 'Web Deck', button: '게임 시작', hint: 'Enter로 시작',
      text: '두 벌의 카드를 열 줄에 펼친 스파이더 카드입니다. 1 큰 카드 위에 이어 쌓아, 같은 무늬 K부터 A까지 13장 묶음을 여덟 번 완성하세요.',
    },
    paused: { title: '일시정지', button: '계속하기', hint: 'Esc 또는 P로 계속', text: '카드를 가려 두었습니다. 시간도 멈춰 있어요.' },
    won: { title: '완성!', button: '새 게임', hint: 'Enter 또는 R로 새 게임' },
    wonText: (time, moves, score) => `${time} 동안 ${moves}번 움직여 여덟 묶음을 모두 완성했습니다. 점수 ${score}점`,
    wonRecord: ' (최고 기록!)',
    dealt: '카드를 골라 옮겨 보세요',
    illegal: '1 큰 카드 위나 빈 줄에만 놓을 수 있어요',
    notRun: '같은 무늬로 이어진 카드만 함께 옮길 수 있어요',
    faceDown: '뒤집힌 카드는 위의 카드를 치우면 열려요',
    noAuto: '이 카드를 옮길 곳이 없어요',
    stockDealt: (left) => `열 장을 나눠 놓았어요. 덱 ${left}회 남음`,
    stockEmptyColumn: (left) => `빈 줄에도 한 장씩 놓았어요. 덱 ${left}회 남음`,
    stockEmpty: '대기 덱을 모두 썼어요',
    runDone: (count) => `묶음 완성! ${count} / ${RUNS}`,
    undone: '한 수 되돌렸어요',
    hint: '표시한 카드를 옮겨 보세요. H로 다른 수 보기',
    hintDeal: '옮겨서 이득인 수가 없어요. D로 덱을 배분하세요',
    hintWeak: '큰 이득은 없지만 옮길 수는 있어요',
    stuck: '더 옮길 곳이 없어요. Z로 되돌리거나 R로 새로 시작하세요',
    stockLabel: (left) => `덱 ${left}회`,
    doneLabel: (count) => `완성 ${count} / ${RUNS}`,
    stockName: (left) => `대기 덱, ${left}회 남음`,
    faceDownName: '뒤집힌 카드',
    emptyColumn: (number) => `${number}번째 빈 줄`,
    doneSlot: (number) => `${number}번째 완성 슬롯`,
  };

  const SFX = {
    pick: [{ from: 520, to: 640, dur: 0.05, vol: 0.07 }],
    place: [{ from: 300, to: 170, dur: 0.08, vol: 0.16 }],
    deal: Array.from({ length: 5 }, (_, i) => ({ from: 420, to: 260, dur: 0.05, vol: 0.1, at: i * 0.065 })),
    run: [523, 659, 784, 1047].map((f, i) => ({ from: f, to: f * 1.01, dur: 0.18, vol: 0.12, at: i * 0.07 })),
    hint: [{ from: 700, to: 880, dur: 0.1, vol: 0.07 }],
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

  /* ===== 카드: 0~103 정수 id. 벌 = id / 13, 숫자 = id % 13 + 1. 무늬는 난이도에 따라 벌에 배정 ===== */
  let level = LEVELS.find(({ id }) => id === Store.load(KEYS.level)) || LEVELS[0];
  const suitOf = (id) => level.suits[Math.floor(id / KING) % level.suits.length];
  const rankOf = (id) => (id % KING) + 1;
  const cardName = (id) => `${SUITS[suitOf(id)].name} ${RANKS[rankOf(id) - 1]}`;

  /** Fisher-Yates */
  function shuffledDeck() {
    const deck = Array.from({ length: TOTAL_CARDS }, (_, i) => i);
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  /* ===== 판: 더미 이름 → 카드 id 배열(마지막이 맨 위) ===== */
  const pileNames = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);
  const STOCK = 's0';
  const DONE = pileNames('f', RUNS);
  const TABLEAU = pileNames('t', COLUMNS);
  const PILES = [STOCK, ...DONE, ...TABLEAU];
  const isDone = (pile) => pile[0] === 'f';
  const isTableau = (pile) => pile[0] === 't';
  const indexOf = (pile) => Number(pile.slice(1));

  let board = null;
  let down = null; // 줄 이름 → 아래쪽에 뒤집혀 있는 카드 수

  function deal() {
    const deck = shuffledDeck();
    board = Object.fromEntries(PILES.map((pile) => [pile, []]));
    deck.splice(0, TABLEAU_CARDS).forEach((id, i) => board[TABLEAU[i % COLUMNS]].push(id));
    board[STOCK] = deck;
    down = Object.fromEntries(TABLEAU.map((pile) => [pile, board[pile].length - 1]));
  }

  const snapshot = () => ({
    board: Object.fromEntries(PILES.map((pile) => [pile, board[pile].slice()])),
    down: { ...down },
  });

  /* ===== 규칙 ===== */
  const isEmpty = (pile) => board[pile].length === 0;
  const topOf = (pile) => board[pile][board[pile].length - 1];
  const isFaceDown = (pile, index) => pile === STOCK || (isTableau(pile) && index < down[pile]);
  const dealsLeft = () => board[STOCK].length / COLUMNS;
  const doneCount = () => DONE.filter((pile) => !isEmpty(pile)).length;
  const isWon = () => doneCount() === RUNS;

  /** 무늬와 상관없이 1 큰 카드 위에 놓을 수 있다. */
  const stacks = (upper, lower) => rankOf(upper) === rankOf(lower) + 1;
  /** 함께 움직이는 묶음은 무늬까지 같아야 한다. */
  const links = (upper, lower) => stacks(upper, lower) && suitOf(upper) === suitOf(lower);

  /** 맨 위 카드에서 같은 무늬로 이어진 묶음이 시작되는 위치 */
  function runStart(pile) {
    const list = board[pile];
    let start = list.length - 1;
    while (start > down[pile] && links(list[start - 1], list[start])) start -= 1;
    return start;
  }

  const isMovable = (pile, index) => isTableau(pile) && index < board[pile].length && index >= runStart(pile) && index >= 0;

  function canMove(from, index, to) {
    if (from === to || !isTableau(to) || !isMovable(from, index)) return false;
    return isEmpty(to) || stacks(topOf(to), board[from][index]);
  }

  function revealTop(pile) {
    if (!isEmpty(pile)) down[pile] = Math.min(down[pile], board[pile].length - 1);
  }

  function moveCards(from, index, to) {
    board[to].push(...board[from].splice(index));
    revealTop(from);
  }

  /** 완성된 K~A 묶음을 모두 완성 슬롯으로 옮기고, 옮긴 카드 id를 날아가는 순서로 돌려준다. */
  function collectRuns() {
    const collected = [];
    for (const pile of TABLEAU) {
      const start = board[pile].length - KING;
      if (start < 0 || runStart(pile) > start) continue;
      const run = board[pile].splice(start).reverse(); // A부터 옮겨 K가 맨 위에 보이게 한다
      board[DONE.find(isEmpty)] = run;
      revealTop(pile);
      collected.push(...run);
    }
    return collected;
  }

  /* ===== 수 찾기 (힌트·더블클릭·막힘 확인) ===== */
  /** 이 이동이 얼마나 쓸모 있는지. 0 이하는 제자리걸음이다. */
  function moveValue(from, index, to) {
    const list = board[from];
    const lead = list[index];
    const openBelow = index > down[from] ? list[index - 1] : null; // 바로 아래에 깔린 앞면 카드
    const joins = !isEmpty(to) && links(topOf(to), lead);
    let value = 0;
    if (openBelow !== null && links(openBelow, lead)) {
      // 이미 이어진 묶음을 쪼개는 수는 더 긴 묶음에 붙을 때만 의미가 있다.
      const gain = (board[to].length - runStart(to)) - (index - runStart(from));
      if (!joins || gain <= 0) return HINT.breakRun;
      return gain;
    }
    if (joins) value += HINT.sameSuit;
    if (index === 0) value += isEmpty(to) ? HINT.breakRun : HINT.clearColumn;
    else if (openBelow === null) value += HINT.reveal;
    else if (!stacks(openBelow, lead)) value += HINT.tidy;
    if (isEmpty(to)) value += HINT.toEmpty;
    return value;
  }

  /** 가능한 모든 수를 쓸모 있는 순서로. 빈 줄은 모두 같으므로 첫 줄만 센다. */
  function listMoves() {
    const firstEmpty = TABLEAU.find(isEmpty);
    const targets = TABLEAU.filter((pile) => !isEmpty(pile) || pile === firstEmpty);
    const found = [];
    for (const from of TABLEAU) {
      if (isEmpty(from)) continue;
      for (let index = runStart(from); index < board[from].length; index += 1) {
        for (const to of targets) {
          if (canMove(from, index, to)) found.push({ from, index, to, value: moveValue(from, index, to) });
        }
      }
    }
    return found.sort((a, b) => b.value - a.value);
  }

  /** 더블클릭한 카드를 보낼 곳: 같은 무늬 > 다른 무늬 > 빈 줄 */
  function autoTarget(pile, index) {
    const lead = board[pile][index];
    const rank = (to) => (isEmpty(to) ? 0 : links(topOf(to), lead) ? 2 : 1);
    return TABLEAU.filter((to) => canMove(pile, index, to)).sort((a, b) => rank(b) - rank(a))[0] || null;
  }

  const isStuck = () => isEmpty(STOCK) && !listMoves().length;

  /* ===== 상태 ===== */
  let mode = 'start';     // start | playing | paused | won
  let history = [];
  let selection = null;   // { pile, index }
  let hint = null;        // { from, index, to } 또는 { from: STOCK }
  let hintTurn = 0;       // H를 거듭 누르면 다음 수를 보여 준다
  let hintTimer = 0;
  let drag = null;
  let lastClick = { id: null, time: 0 };
  let moves = 0;
  let best = Store.loadCount(KEYS.best);
  let elapsed = 0;        // 멈추기 전까지 누적된 시간(ms)
  let resumedAt = 0;
  let winTimer = 0;
  let settleTimer = 0;

  /** 되돌리기도 한 번의 이동으로 세므로 점수는 늘 이동 수와 완성 묶음 수로 정해진다. */
  const score = () => Math.max(0, SCORE.start - moves * SCORE.perMove + doneCount() * level.runBonus);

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
    const sheet = (fill) => svg('rect', { x: 1.5, y: 1.5, width: 97, height: 137, rx: 5, fill, stroke: PALETTE.ink, 'stroke-width': 3 });
    const cardSvg = (className, parts) => svg('svg', { class: className, viewBox: '0 0 100 140', 'aria-hidden': 'true' }, parts);

    function rankLabel(suit, rank, x, y, fontSize) {
      const label = svg('text', {
        x, y, fill: SUITS[suit].color, 'font-family': 'system-ui, sans-serif',
        'font-size': fontSize, 'font-weight': 900, 'letter-spacing': rank === '10' ? -fontSize / 14 : 0,
      });
      label.textContent = rank;
      return label;
    }

    function court(suit, rank) {
      const shape = (d, fill) => svg('path', { d, fill, stroke: PALETTE.ink, 'stroke-width': 2, 'stroke-linejoin': 'round' });
      return [
        svg('rect', { x: 14, y: 42, width: 72, height: 86, fill: PALETTE.paper, stroke: PALETTE.ink, 'stroke-width': 2.5 }),
        svg('g', { transform: 'translate(-22 27.2) scale(1.44)' }, [
          shape(rank === 'Q' ? 'M36 40H64L68 60H32Z' : 'M38 40H62V54H38Z', PALETTE.ink),
          shape('M25 70L31 59L50 55L69 59L75 70Z', suit === 0 ? PALETTE.plum : SUITS[suit].color),
          shape('M43 56L50 70L57 56Z', PALETTE.ochre),
          shape('M41 40H59V50L50 58L41 50Z', PALETTE.card),
          shape(HEADWEAR[rank], PALETTE.ochre),
          svg('path', { d: 'M45 45.5h2M53 45.5h2M48 52h4', stroke: PALETTE.ink, 'stroke-width': 1.8 }),
        ]),
      ];
    }

    /** 거미줄: 가운데에서 뻗는 여덟 줄과 그 사이를 잇는 안쪽으로 휜 고리 */
    function web(cx, cy, radii) {
      const SPOKES = 8;
      const SAG = 0.8; // 고리가 안으로 처지는 정도
      const point = (radius, turn) => {
        const angle = (turn / SPOKES) * Math.PI * 2;
        return `${(cx + radius * Math.sin(angle)).toFixed(1)} ${(cy - radius * Math.cos(angle)).toFixed(1)}`;
      };
      const turns = Array.from({ length: SPOKES }, (_, i) => i);
      const spokes = turns.map((i) => `M${cx} ${cy}L${point(radii[radii.length - 1] * 1.12, i)}`);
      const rings = radii.map((r) => `M${point(r, 0)}${turns.map((i) => `Q${point(r * SAG, i + 0.5)} ${point(r, i + 1)}`).join('')}`);
      return svg('path', { d: [...spokes, ...rings].join(''), fill: 'none', stroke: PALETTE.thread, 'stroke-width': 2.5 });
    }

    return {
      /** 숫자와 무늬를 윗줄에 모아 겹쳐 쌓아도 읽히게 한다. */
      front(id) {
        const suit = suitOf(id);
        const rank = RANKS[rankOf(id) - 1];
        const center = HEADWEAR[rank] ? court(suit, rank) : [suitMark(suit, 50, 86, rank === 'A' ? 3.6 : 2.7)];
        return cardSvg('front', [
          sheet(PALETTE.card),
          svg('g', { class: 'face-large' }, [rankLabel(suit, rank, 9, 29, 30), suitMark(suit, 79, 19, 1), ...center]),
          svg('g', { class: 'face-small' }, [rankLabel(suit, rank, 6, 50, 56), suitMark(suit, 80, 30, 1.35), suitMark(suit, 50, 98, 2.8)]),
        ]);
      },
      back: () => cardSvg('back', [
        sheet(PALETTE.card),
        svg('rect', { x: 8, y: 8, width: 84, height: 124, fill: PALETTE.plum }),
        web(50, 70, [12, 23, 34]),
      ]),
    };
  })();

  /* ===== 화면 요소 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    time: $('time'), moves: $('moves'), score: $('score'), best: $('best'), status: $('status'), table: $('table'),
    stockLabel: $('stockLabel'), doneLabel: $('doneLabel'), levels: $('levels'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'), undo: $('undoBtn'), hint: $('hintBtn'), deal: $('dealBtn'),
    overlay: $('overlay'), art: $('overlayArt'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), overlayHint: $('overlayHint'),
  };

  function makeButton(parent, className, children) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    node.append(...children);
    parent.append(node);
    return node;
  }

  const slots = Object.fromEntries(PILES.map((pile) => {
    const node = makeButton(ui.table, isDone(pile) ? 'slot done' : 'slot', []);
    node.dataset.pile = pile;
    if (pile === STOCK) node.setAttribute('aria-label', TEXT.stockEmpty);
    else node.setAttribute('aria-label', (isDone(pile) ? TEXT.doneSlot : TEXT.emptyColumn)(indexOf(pile) + 1));
    return [pile, node];
  }));
  const cards = Array.from({ length: TOTAL_CARDS }, (_, id) => ({ node: makeButton(ui.table, 'card', []), id, x: 0, y: 0 }));
  const levelButtons = LEVELS.map((item) => {
    const node = makeButton(ui.levels, 'btn', [item.label]);
    node.addEventListener('click', () => chooseLevel(item));
    return { item, node };
  });

  /** 난이도가 바뀌면 같은 id라도 무늬가 달라지므로 카드 얼굴을 다시 그린다. */
  function paintCards() {
    cards.forEach(({ node, id }) => node.replaceChildren(Art.front(id), Art.back()));
    const lastDeck = (RUNS - 1) * KING; // 2슈트에서는 하트가 된다
    ui.art.replaceChildren(Art.back(), ...[KING, KING - 1, KING - 2].map((rank, i) => Art.front((i === 1 ? lastDeck : 0) + rank - 1)));
  }

  /* ===== 배치 계산 ===== */
  let size = null; // { w, h, left, top, gap, compact, tableauTop, tableauHeight }

  function measure() {
    const width = ui.table.clientWidth;
    const height = ui.table.clientHeight;
    const narrow = width < LAYOUT.narrow;
    const pad = narrow ? LAYOUT.paddingNarrow : LAYOUT.padding;
    const gapMin = narrow ? LAYOUT.gapMinNarrow : LAYOUT.gapMin;
    const top = LAYOUT.labelHeight;
    const byWidth = (width - pad * 2 - gapMin * (COLUMNS - 1)) / COLUMNS;
    const byHeight = (height - top - LAYOUT.bandBottom - LAYOUT.rowGap - pad) / LAYOUT.tableRows / LAYOUT.ratio;
    const w = Math.floor(Math.min(byWidth, byHeight));
    const h = Math.round(w * LAYOUT.ratio);
    const gap = Math.min(LAYOUT.gapMax, (width - pad * 2 - w * COLUMNS) / (COLUMNS - 1));
    const left = (width - w * COLUMNS - gap * (COLUMNS - 1)) / 2;
    const band = top + h + LAYOUT.bandBottom;
    const tableauTop = band + LAYOUT.rowGap;
    size = { w, h, gap, left, top, compact: w < LAYOUT.compactWidth, tableauTop, tableauHeight: height - tableauTop - pad };
    const split = left + LAYOUT.stockColumns * (w + gap) - gap / 2;
    Object.entries({ w, h, band, split, edge: left, 'half-gap': gap / 2 }).forEach(([name, value]) => {
      ui.table.style.setProperty(`--${name}`, `${value}px`);
    });
    ui.table.classList.toggle('compact', size.compact);
  }

  /** 윗단의 대기 덱·완성 슬롯과 아랫단 열 줄을 모두 같은 열에 맞춘다. */
  function pileOrigin(pile) {
    const column = indexOf(pile) + (isDone(pile) ? LAYOUT.stockColumns : 0);
    return { x: size.left + column * (size.w + size.gap), y: isTableau(pile) ? size.tableauTop : size.top };
  }

  /** 줄이 길어져 판을 넘칠 것 같으면 뒷면 카드 간격부터, 그다음 앞면 카드 간격을 좁힌다. */
  function columnSteps(pile) {
    const ratio = size.compact ? LAYOUT.stepCompact : LAYOUT.step;
    const hidden = down[pile];
    const open = Math.max(0, board[pile].length - 1 - hidden);
    const room = size.tableauHeight - size.h;
    const fit = (wanted, count, space) => (count ? Math.min(wanted, Math.max(0, space / count)) : wanted);
    const downStep = Math.max(LAYOUT.downStepMin, fit(ratio.down * size.h, hidden, room - open * ratio.up * size.h));
    return { downStep, upStep: fit(ratio.up * size.h, open, room - hidden * downStep) };
  }

  function cardPositions(pile) {
    const { x, y } = pileOrigin(pile);
    if (pile === STOCK) return board[pile].map((_, i) => ({ x: x + Math.floor(i / COLUMNS) * LAYOUT.stockFan * size.w, y }));
    if (isDone(pile)) return board[pile].map(() => ({ x, y }));
    const { downStep, upStep } = columnSteps(pile);
    return board[pile].map((_, i) => ({
      x, y: y + Math.min(i, down[pile]) * downStep + Math.max(0, i - down[pile]) * upStep,
    }));
  }

  /* ===== 그리기 ===== */
  const LIFT = 200; // 움직이는 카드가 다른 카드 위로 지나가게 하는 z-index 가산값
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

  function cardLabel(pile, id, faceDown) {
    if (pile === STOCK) return TEXT.stockName(dealsLeft());
    return faceDown ? TEXT.faceDownName : cardName(id);
  }

  /** order: 차례로 날아가게 할 카드 id 목록(덱 배분·묶음 완성용) */
  function renderBoard(order = []) {
    let anyMoved = false;
    for (const pile of PILES) {
      const list = board[pile];
      const positions = cardPositions(pile);
      const origin = pileOrigin(pile);
      const target = selection !== null && canMove(selection.pile, selection.index, pile);
      const hintTarget = hint !== null && hint.to === pile;
      place(slots[pile], origin.x, origin.y);
      slots[pile].tabIndex = list.length || isDone(pile) ? -1 : 0;
      slots[pile].classList.toggle('target', target && !list.length);
      slots[pile].classList.toggle('hinted', hintTarget && !list.length);

      list.forEach((id, i) => {
        const card = cards[id];
        const { node } = card;
        const { x, y } = positions[i];
        const top = i === list.length - 1;
        const faceDown = isFaceDown(pile, i);
        const movable = isMovable(pile, i);
        const moved = card.x !== x || card.y !== y;
        const turn = order.indexOf(id);
        const hintSource = hint !== null && hint.from === pile && (pile === STOCK ? top : i >= hint.index);
        card.x = x;
        card.y = y;
        node.dataset.pile = pile;
        node.dataset.index = i;
        node.classList.toggle('down', faceDown);
        node.classList.toggle('stock', pile === STOCK);
        node.classList.toggle('done', isDone(pile));
        node.classList.toggle('movable', movable);
        node.classList.toggle('selected', selection !== null && selection.pile === pile && i >= selection.index);
        node.classList.toggle('target', target && top);
        node.classList.toggle('hinted', hintSource || (hintTarget && top));
        node.classList.remove('dragging');
        node.tabIndex = movable || (top && !isDone(pile)) ? 0 : -1;
        node.setAttribute('aria-label', cardLabel(pile, id, faceDown));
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
    ui.score.textContent = score();
    ui.best.textContent = best;
    ui.stockLabel.textContent = TEXT.stockLabel(dealsLeft());
    ui.doneLabel.textContent = TEXT.doneLabel(doneCount());
    ui.undo.disabled = !playing || !history.length;
    ui.hint.disabled = !playing;
    ui.deal.disabled = !playing || isEmpty(STOCK);
    ui.pause.disabled = !playing && mode !== 'paused';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
    levelButtons.forEach(({ item, node }) => node.setAttribute('aria-pressed', String(item === level)));
  }

  function render(order) {
    renderBoard(order);
    renderPanel();
  }

  const say = (message) => { ui.status.textContent = message; };

  function showOverlay({ title, text, button, hint: note }) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.overlayHint.textContent = note;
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
  function clearHint() {
    clearTimeout(hintTimer);
    hint = null;
  }

  /** 판을 바꾸는 모든 행동은 여기를 거친다. 한 번의 commit이 되돌리기 한 단계다. */
  function commit(change, { sound, message = '', order = [] }) {
    history.push(snapshot());
    change();
    const collected = collectRuns();
    moves += 1;
    selection = null;
    clearHint();
    hintTurn = 0;
    lastClick.id = null;
    Sound.play(collected.length ? 'run' : sound);
    say(collected.length ? TEXT.runDone(doneCount()) : message);
    const flight = [...order.filter((id) => !collected.includes(id)), ...collected];
    if (isWon()) finish(flight);
    else {
      render(flight);
      if (isStuck()) say(TEXT.stuck);
    }
  }

  function tryMove(from, index, to) {
    if (!canMove(from, index, to)) return false;
    commit(() => moveCards(from, index, to), { sound: 'place' });
    return true;
  }

  function reject(message) {
    selection = null;
    clearHint();
    say(message);
    Sound.play('error');
    render();
  }

  /** 빈 줄이 있어도 배분을 막지 않는다. 카드가 열 장보다 적게 남아 진행이 막히는 판을 없애기 위해서다. */
  function dealStock() {
    if (isEmpty(STOCK)) { reject(TEXT.stockEmpty); return; }
    const hadEmpty = TABLEAU.some(isEmpty);
    const dealt = board[STOCK].slice(-COLUMNS).reverse();
    commit(() => {
      board[STOCK].splice(-COLUMNS);
      dealt.forEach((id, i) => board[TABLEAU[i]].push(id));
    }, { sound: 'deal', order: dealt, message: (hadEmpty ? TEXT.stockEmptyColumn : TEXT.stockDealt)(dealsLeft() - 1) });
  }

  /** 판만 되돌린다. 되돌리기도 이동 한 번으로 센다. */
  function undo() {
    if (!history.length) return;
    ({ board, down } = history.pop());
    moves += 1;
    selection = null;
    clearHint();
    hintTurn = 0;
    lastClick.id = null;
    say(TEXT.undone);
    Sound.play('undo');
    render();
  }

  function showHint() {
    const all = listMoves();
    const useful = all.filter(({ value }) => value > 0);
    const choices = useful.length || !isEmpty(STOCK) ? useful : all;
    if (!choices.length && isEmpty(STOCK)) { reject(TEXT.stuck); return; }
    selection = null;
    clearHint();
    hint = choices.length ? choices[hintTurn % choices.length] : { from: STOCK };
    hintTurn += 1;
    if (!choices.length) say(TEXT.hintDeal);
    else say(useful.length ? TEXT.hint : TEXT.hintWeak);
    Sound.play('hint');
    render();
    hintTimer = setTimeout(() => { clearHint(); renderBoard(); }, HINT_MS);
  }

  /** 카드나 빈 자리를 눌렀을 때: 고른 카드가 있으면 옮기고, 아니면 고른다. */
  function activate(pile, index) {
    clearHint();
    if (pile === STOCK) { dealStock(); return; }
    const id = index === null ? null : board[pile][index];
    const isDouble = id !== null && lastClick.id === id && performance.now() - lastClick.time < DOUBLE_CLICK_MS;
    lastClick = { id: isDouble ? null : id, time: performance.now() };

    if (isDouble && isMovable(pile, index)) {
      const to = autoTarget(pile, index);
      if (to) tryMove(pile, index, to);
      else reject(TEXT.noAuto);
      return;
    }
    if (selection) {
      const { pile: from, index: fromIndex } = selection;
      if (from === pile && fromIndex === index) {
        selection = null;
        render();
        return;
      }
      if (tryMove(from, fromIndex, pile)) return;
    }
    if (index !== null && isMovable(pile, index)) {
      selection = { pile, index };
      say('');
      Sound.play('pick');
      render();
    } else if (selection) {
      reject(TEXT.illegal);
    } else if (index !== null && isTableau(pile)) {
      reject(isFaceDown(pile, index) ? TEXT.faceDown : TEXT.notRun);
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
      clearHint();
      clearTimeout(settleTimer);
      settle();
      renderBoard();
    }
    dragCards().forEach((id, i) => {
      const { node, x, y } = cards[id];
      node.classList.add('dragging');
      node.style.zIndex = LIFT * 2 + i;
      place(node, x + drag.dx, y + drag.dy);
    });
  }

  /** 끌던 카드와 가장 많이 겹치는 줄. 놓을 수 있는 줄이 충분히 겹치면 그곳을 우선한다. 제자리면 null */
  function dropTarget() {
    const lead = cards[dragCards()[0]];
    const x = lead.x + drag.dx;
    const y = lead.y + drag.dy;
    if (y + size.h < size.tableauTop) return null;
    const candidates = TABLEAU
      .map((pile) => ({ pile, overlap: size.w - Math.abs(x - pileOrigin(pile).x), legal: canMove(drag.pile, drag.index, pile) }))
      .filter(({ overlap }) => overlap > size.w * DROP_OVERLAP)
      .sort((a, b) => b.legal - a.legal || b.overlap - a.overlap);
    return candidates.length && candidates[0].pile !== drag.pile ? candidates[0].pile : null;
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
    else if (!tryMove(pile, index, to)) reject(TEXT.illegal);
  }

  function cancelDrag() {
    if (drag && drag.active) selection = null;
    drag = null;
  }

  /* ===== 진행 ===== */
  function newGame() {
    clearTimeout(winTimer);
    cancelDrag();
    clearHint();
    deal();
    history = [];
    selection = null;
    hintTurn = 0;
    moves = 0;
    elapsed = 0;
    resumedAt = performance.now();
    mode = 'playing';
    say(TEXT.dealt);
    hideOverlay();
    render();
  }

  /** 시작 화면에서는 난이도만 바꾸고, 진행 중이면 새 판을 돌린다. */
  function chooseLevel(next) {
    if (next === level) return;
    level = next;
    Store.save(KEYS.level, level.id);
    paintCards();
    if (mode === 'start') render();
    else newGame();
  }

  function pause() {
    if (mode !== 'playing') return;
    cancelDrag();
    clearHint();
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

  function finish(order) {
    elapsed = currentElapsed();
    mode = 'won';
    const result = score();
    const isRecord = result > best;
    if (isRecord) {
      best = result;
      Store.save(KEYS.best, best);
    }
    render(order);
    const text = TEXT.wonText(timeText(), moves, result) + (isRecord ? TEXT.wonRecord : '');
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
    KeyZ: whilePlaying(undo), KeyD: whilePlaying(dealStock), KeyH: whilePlaying(showHint),
  };
  /** 설명 창이 열려 있는 동안 뒤의 판이 단축키로 바뀌지 않게 한다. */
  const isGuideOpen = () => document.querySelector('.orca-ig-backdrop:not([hidden])') !== null;

  document.addEventListener('keydown', (event) => {
    const undoCombo = event.code === 'KeyZ' && !event.shiftKey && !event.altKey;
    if ((event.ctrlKey || event.metaKey || event.altKey) && !undoCombo) return;
    const action = Object.hasOwn(SHORTCUTS, event.code) ? SHORTCUTS[event.code] : null;
    if (!action || (event.repeat && event.code !== 'KeyZ') || isGuideOpen()) return;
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
  ui.hint.addEventListener('click', whilePlaying(showHint));
  ui.deal.addEventListener('click', whilePlaying(dealStock));
  ui.button.addEventListener('click', () => { Sound.unlock(); if (mode === 'paused') resume(); else newGame(); });

  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new ResizeObserver(() => { cancelDrag(); measure(); renderBoard(); }).observe(ui.table);
  setInterval(() => { if (mode === 'playing') renderTime(); }, 250);

  /* ===== 시작 ===== */
  paintCards();
  deal();
  measure();
  render();
  showOverlay(TEXT.start);
})();
