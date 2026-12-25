/* Five Line - 15×15 다섯 줄 잇기 전략 게임. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.fiveLine.best'; // AI를 이긴 누적 횟수
  const MUTE_KEY = 'orcaArcade.muted';

  const SIZE = 15;
  const CELLS = SIZE * SIZE;
  const CENTER = (CELLS - 1) / 2;
  const GOAL = 5; // 여섯 개 이상 이어져도 승리로 친다.
  const REACH = GOAL - 1; // 한 점을 지나는 다섯 줄이 닿을 수 있는 거리
  const STAR_LINES = [3, 7, 11];

  const EMPTY = 0;
  const INK = 1;
  const RED = -1; // 상대편은 항상 부호를 뒤집은 값이다.
  const AI_SIDE = RED;
  const SIDE_NAME = { [INK]: '먹', [RED]: '주홍' };
  const SIDE_CLASS = { [INK]: 'ink', [RED]: 'red' };

  const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const AI_THINK_MS = 420;

  // AI 모양 등급 (클수록 강함). 열린 4는 다섯을 만들 자리가 두 곳 이상이라 막을 수 없다.
  const SHAPE = { NONE: 0, ONE: 1, TWO: 2, OPEN_TWO: 3, THREE: 4, OPEN_THREE: 5, FOUR: 6, OPEN_FOUR: 7, FIVE: 8 };
  // 한 수를 더해 만들 수 있는 최고 모양 → 지금 모양
  const SHAPE_BEFORE = {
    [SHAPE.OPEN_FOUR]: SHAPE.OPEN_THREE,
    [SHAPE.FOUR]: SHAPE.THREE,
    [SHAPE.OPEN_THREE]: SHAPE.OPEN_TWO,
    [SHAPE.THREE]: SHAPE.TWO,
    [SHAPE.OPEN_TWO]: SHAPE.ONE,
    [SHAPE.TWO]: SHAPE.ONE,
  };
  const SHAPE_SCORE = {
    [SHAPE.NONE]: 0, [SHAPE.ONE]: 2, [SHAPE.TWO]: 12, [SHAPE.OPEN_TWO]: 70, [SHAPE.THREE]: 60,
    [SHAPE.OPEN_THREE]: 600, [SHAPE.FOUR]: 400, [SHAPE.OPEN_FOUR]: 0, [SHAPE.FIVE]: 0,
  };
  // 승부를 가르는 위협의 우선순위: 내 5 > 상대 5 막기 > 내 필승 4 > 상대 필승 4 막기 > 내 3-3 > 상대 3-3
  const THREAT_SCORE = {
    attack: { five: 1e7, winningFour: 1e5, doubleThree: 1.5e4 },
    defend: { five: 1e6, winningFour: 4e4, doubleThree: 8e3 },
  };
  const DEFEND_WEIGHT = 0.8;
  const CANDIDATE_RADIUS = 2; // 놓인 말에서 이 거리 안의 빈 점만 살핀다.
  const FOUR_CHAIN_DEPTH = 4; // 4를 연달아 만들어 이기는 수순을 몇 번까지 읽을지
  const SAFE_CHECK_LIMIT = 10; // 상대의 연속 4 필승을 막는지 확인할 후보 수

  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), status: $('status'), best: $('best'), moves: $('moves'), again: $('againBtn'),
    plate: { [INK]: $('inkPlate'), [RED]: $('redPlate') },
    name: { [INK]: $('inkName'), [RED]: $('redName') },
    solo: $('soloBtn'), duo: $('duoBtn'),
    undo: $('undoBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  // ---------- 저장소 (사생활 보호 모드 등에서 막혀도 게임은 계속된다) ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 시 무시 */ } }
  const loadWins = () => Math.max(0, parseInt(load(BEST_KEY), 10) || 0);

  // ---------- 합성 사운드 ----------
  let audio = null;
  let muted = load(MUTE_KEY) === '1';

  // 브라우저는 사용자 입력 이후에만 소리를 허용하므로 입력 핸들러에서 호출한다.
  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function tone(type, from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }
  const melody = (notes) => notes.forEach((f, i) => tone('triangle', f, f, 0.2, 0.12, 0.12 + i * 0.13));

  const sfx = {
    place: (side) => { tone('triangle', side === INK ? 260 : 340, 90, 0.08, 0.24); tone('square', 1500, 700, 0.02, 0.04); },
    invalid: () => tone('triangle', 150, 110, 0.08, 0.1),
    undo: () => tone('triangle', 500, 320, 0.1, 0.08),
    win: () => melody([523, 659, 784, 1047]),
    lose: () => melody([392, 330, 262]),
    draw: () => melody([440, 440]),
  };

  // ---------- 규칙 ----------
  const rowOf = (i) => Math.floor(i / SIZE);
  const colOf = (i) => i % SIZE;
  const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

  /** index에 놓인 말을 지나 다섯 개 이상 이어진 줄의 칸 목록 (없으면 null) */
  function winningLine(board, index) {
    const side = board[index];
    for (const [dr, dc] of DIRECTIONS) {
      const line = [index];
      for (const sign of [1, -1]) {
        let r = rowOf(index) + dr * sign;
        let c = colOf(index) + dc * sign;
        for (; inside(r, c) && board[r * SIZE + c] === side; r += dr * sign, c += dc * sign) {
          if (sign > 0) line.push(r * SIZE + c); else line.unshift(r * SIZE + c);
        }
      }
      if (line.length >= GOAL) return line;
    }
    return null;
  }

  // ---------- AI (한 점을 지나는 네 방향의 모양을 공격·수비 양쪽으로 채점) ----------
  // 줄은 '.'(빈 점) 'o'(내 말) 'x'(막힘) 9글자로 나타내고, 모양 판정은 줄마다 한 번만 계산한다.
  const FIVE_TEXT = 'o'.repeat(GOAL);
  const shapeCache = new Map();
  const fillAt = (line, i) => `${line.slice(0, i)}o${line.slice(i + 1)}`;

  function shapeOf(line) {
    if (shapeCache.has(line)) return shapeCache.get(line);
    let shape = SHAPE.NONE;
    if (line.includes(FIVE_TEXT)) shape = SHAPE.FIVE;
    else {
      const next = [];
      for (let i = 0; i < line.length; i++) if (line[i] === '.') next.push(shapeOf(fillAt(line, i)));
      const fiveSpots = next.filter((s) => s === SHAPE.FIVE).length;
      if (fiveSpots) shape = fiveSpots > 1 ? SHAPE.OPEN_FOUR : SHAPE.FOUR;
      else shape = SHAPE_BEFORE[Math.max(SHAPE.NONE, ...next)] || SHAPE.NONE;
    }
    shapeCache.set(line, shape);
    return shape;
  }

  /** side가 index에 둔다고 가정했을 때 그 점을 지나는 9칸 줄 */
  function lineThrough(board, index, side, [dr, dc]) {
    let line = '';
    for (let step = -REACH; step <= REACH; step++) {
      const r = rowOf(index) + dr * step;
      const c = colOf(index) + dc * step;
      if (step === 0) line += 'o';
      else if (!inside(r, c)) line += 'x';
      else {
        const value = board[r * SIZE + c];
        line += value === EMPTY ? '.' : value === side ? 'o' : 'x';
      }
    }
    return line;
  }

  const shapesAt = (board, index, side) => DIRECTIONS.map((direction) => shapeOf(lineThrough(board, index, side, direction)));
  const countShape = (shapes, shape) => shapes.filter((s) => s === shape).length;
  const isWinningFour = (shapes) => {
    const fours = countShape(shapes, SHAPE.FOUR);
    return shapes.includes(SHAPE.OPEN_FOUR) || fours > 1 || (fours === 1 && shapes.includes(SHAPE.OPEN_THREE));
  };

  function pointScore(board, index, side, threats) {
    const shapes = shapesAt(board, index, side);
    const score = shapes.reduce((sum, shape) => sum + SHAPE_SCORE[shape], 0);
    if (shapes.includes(SHAPE.FIVE)) return score + threats.five;
    if (isWinningFour(shapes)) return score + threats.winningFour;
    return countShape(shapes, SHAPE.OPEN_THREE) > 1 ? score + threats.doubleThree : score;
  }

  function candidates(board) {
    const found = new Set();
    board.forEach((value, i) => {
      if (value === EMPTY) return;
      for (let dr = -CANDIDATE_RADIUS; dr <= CANDIDATE_RADIUS; dr++) {
        for (let dc = -CANDIDATE_RADIUS; dc <= CANDIDATE_RADIUS; dc++) {
          const r = rowOf(i) + dr;
          const c = colOf(i) + dc;
          if (inside(r, c) && board[r * SIZE + c] === EMPTY) found.add(r * SIZE + c);
        }
      }
    });
    if (found.size) return [...found];
    // 가까운 빈 점이 없으면 (첫 수 등) 중앙, 그다음은 아무 빈 점
    return board[CENTER] === EMPTY ? [CENTER] : board.flatMap((value, i) => (value === EMPTY ? [i] : []));
  }

  /** 4를 연달아 만들어(상대는 매번 막을 수밖에 없다) 이기는 첫 수. 없으면 -1 */
  function findFourWin(board, side, depth) {
    const points = candidates(board).map((index) => ({ index, shapes: shapesAt(board, index, side) }));
    const five = points.find(({ shapes }) => shapes.includes(SHAPE.FIVE));
    if (five) return five.index;
    // 상대가 다섯을 만들 자리가 있으면 그 자리를 막으면서 4를 만들 때만 이어 갈 수 있다.
    const mustBlock = points.filter(({ index }) => shapesAt(board, index, -side).includes(SHAPE.FIVE));
    if (mustBlock.length > 1) return -1;
    const options = mustBlock.length ? mustBlock : points;
    for (const { index, shapes } of options) {
      if (shapes.includes(SHAPE.OPEN_FOUR) || countShape(shapes, SHAPE.FOUR) > 1) return index;
    }
    if (depth <= 1) return -1;
    for (const { index, shapes } of options) {
      if (!shapes.includes(SHAPE.FOUR)) continue;
      const next = board.slice();
      next[index] = side;
      const reply = candidates(next).find((i) => shapesAt(next, i, side).includes(SHAPE.FIVE));
      next[reply] = -side;
      if (findFourWin(next, side, depth - 1) >= 0) return index;
    }
    return -1;
  }

  function chooseMove(board, side) {
    const win = findFourWin(board, side, FOUR_CHAIN_DEPTH);
    if (win >= 0) return win;
    const ranked = candidates(board).map((index) => ({
      index,
      score: pointScore(board, index, side, THREAT_SCORE.attack)
        + pointScore(board, index, -side, THREAT_SCORE.defend) * DEFEND_WEIGHT
        - distance(index, CENTER) // 비슷하면 중앙 쪽
        + Math.random(),          // 같은 점수면 매번 다르게
    })).sort((a, b) => b.score - a.score);
    // 점수가 높은 순서로, 상대에게 연속 4 필승을 내주지 않는 첫 수를 고른다.
    const safe = ranked.slice(0, SAFE_CHECK_LIMIT).find(({ index }) => {
      const next = board.slice();
      next[index] = side;
      return findFourWin(next, -side, FOUR_CHAIN_DEPTH) < 0;
    });
    return (safe || ranked[0]).index;
  }

  const distance = (a, b) => Math.max(Math.abs(rowOf(a) - rowOf(b)), Math.abs(colOf(a) - colOf(b)));

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let solo = true;
  let wins = loadWins();
  let board = new Array(CELLS).fill(EMPTY);
  let turn = INK;
  let history = [];   // 둔 순서대로 칸 번호
  let line = null;    // 이긴 줄
  let cursor = CENTER; // 방향키로 고른 칸
  let cells = [];
  let winLayer = null;

  const isHumanTurn = () => !(solo && turn === AI_SIDE);

  // ---------- 진행 ----------
  let aiTimer = 0;
  const stopAi = () => clearTimeout(aiTimer);
  function wakeAi() {
    stopAi();
    if (mode === 'playing' && !isHumanTurn()) aiTimer = setTimeout(() => place(chooseMove(board, turn)), AI_THINK_MS);
  }

  function place(index) {
    board[index] = turn;
    history.push(index);
    sfx.place(turn);
    line = winningLine(board, index);
    if (line || history.length === CELLS) { finishGame(); return; }
    turn = -turn;
    render();
    wakeAi();
  }

  function tryPlace(index) {
    if (mode !== 'playing' || !isHumanTurn()) return;
    cursor = index;
    if (board[index] === EMPTY) place(index);
    else { sfx.invalid(); render(); }
  }

  function undo() {
    if (mode !== 'playing' || !history.length) return;
    stopAi();
    // AI 대전에서는 내가 마지막으로 둔 수까지 함께 되돌린다.
    do {
      board[history.pop()] = EMPTY;
      turn = -turn;
    } while (!isHumanTurn());
    sfx.undo();
    render();
  }

  function finishGame() {
    if (!line) sfx.draw();
    else if (solo && turn === AI_SIDE) sfx.lose();
    else sfx.win();
    if (line && solo && turn !== AI_SIDE) {
      wins = Math.max(wins, loadWins()) + 1;
      save(BEST_KEY, wins);
    }
    setMode('gameover');
  }

  function newGame() {
    stopAi();
    board = new Array(CELLS).fill(EMPTY);
    turn = INK;
    history = [];
    line = null;
    cursor = CENTER;
    setMode('playing');
  }

  function togglePause() {
    if (mode === 'playing') {
      stopAi();
      showOverlay('일시정지', '판은 잠시 가려 두었습니다.', '계속하기', 'Esc 또는 P로 계속 · R로 다시 시작');
      setMode('paused');
    } else if (mode === 'paused') {
      setMode('playing');
      wakeAi();
    }
  }

  function setSolo(value) {
    if (solo === value) return;
    solo = value;
    if (mode === 'start') render(); else newGame(); // 대전 방식을 바꾸면 새 판을 시작한다.
  }

  // ---------- 화면 ----------
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...children);
    return node;
  }
  const makeLayer = (children) => svg('svg', { class: 'layer', viewBox: `0 0 ${SIZE} ${SIZE}`, 'aria-hidden': 'true' }, children);
  const mid = (n) => n + 0.5; // 칸 번호 → 교차점 좌표
  const svgLine = (className, x1, y1, x2, y2) => svg('line', { class: className, x1, y1, x2, y2 });

  function buildBoard() {
    const first = mid(0);
    const end = mid(SIZE - 1);
    const lines = [];
    for (let n = 1; n < SIZE - 1; n++) {
      lines.push(svgLine('grid-line', first, mid(n), end, mid(n)), svgLine('grid-line', mid(n), first, mid(n), end));
    }
    const stars = STAR_LINES.flatMap((r) => STAR_LINES.map((c) => svg('circle', { class: 'grid-star', cx: mid(c), cy: mid(r), r: 0.11 })));
    const frame = svg('rect', { class: 'grid-frame', x: first, y: first, width: end - first, height: end - first });
    winLayer = makeLayer([]);
    cells = Array.from({ length: CELLS }, (_, index) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.addEventListener('click', () => { unlockAudio(); tryPlace(index); });
      return cell;
    });
    ui.board.style.setProperty('--lines', SIZE);
    ui.board.append(makeLayer([...lines, frame, ...stars]), ...cells, winLayer);
  }

  function renderCell(cell, i) {
    const side = board[i];
    const disc = cell.firstElementChild;
    if (!side) { if (disc) disc.remove(); }
    else if (!disc) {
      const el = document.createElement('span');
      el.className = `disc ${SIDE_CLASS[side]}`;
      cell.append(el);
    } else disc.className = `disc ${SIDE_CLASS[side]}`;
    const isLast = i === history[history.length - 1];
    const won = Boolean(line && line.includes(i));
    cell.className = `cell${side ? ' filled' : ''}${isLast ? ' last' : ''}${won ? ' won' : ''}`;
    cell.tabIndex = i === cursor ? 0 : -1;
    const name = `${String.fromCharCode(97 + colOf(i))}${rowOf(i) + 1}`;
    cell.setAttribute('aria-label', `${name} ${side ? SIDE_NAME[side] : '빈 점'}${isLast ? ', 마지막 수' : ''}`);
  }

  function renderWinLine() {
    if (!line) { winLayer.replaceChildren(); return; }
    const [a, b] = [line[0], line[line.length - 1]];
    const ends = [mid(colOf(a)), mid(rowOf(a)), mid(colOf(b)), mid(rowOf(b))];
    winLayer.replaceChildren(svgLine('win-edge', ...ends), svgLine('win-core', ...ends));
  }

  function statusText() {
    if (mode === 'start') return solo ? '먹으로 먼저 둡니다.' : '먹이 먼저 둡니다.';
    if (mode === 'gameover') {
      if (!line) return '무승부';
      if (solo) return turn === AI_SIDE ? 'AI 승리' : '승리!';
      return `${SIDE_NAME[turn]} 승리!`;
    }
    if (!solo) return `${SIDE_NAME[turn]} 차례입니다.`;
    return isHumanTurn() ? '내 차례입니다.' : 'AI가 생각하는 중…';
  }

  function render() {
    const over = mode === 'gameover';
    cells.forEach(renderCell);
    renderWinLine();
    ui.board.classList.toggle('ready', mode === 'playing' && isHumanTurn());
    for (const side of [INK, RED]) {
      ui.plate[side].classList.toggle('active', mode === 'playing' && turn === side);
      ui.board.classList.toggle(`turn-${SIDE_CLASS[side]}`, turn === side);
    }
    ui.name[INK].textContent = solo ? '먹 (나)' : '먹';
    ui.name[RED].textContent = solo ? '주홍 (AI)' : '주홍';

    const status = statusText();
    if (ui.status.textContent !== status) ui.status.textContent = status;
    ui.status.classList.toggle('result', over);
    ui.again.hidden = !over;
    ui.moves.textContent = history.length;
    ui.best.textContent = wins;
    ui.solo.setAttribute('aria-pressed', String(solo));
    ui.duo.setAttribute('aria-pressed', String(!solo));
    ui.undo.disabled = mode !== 'playing' || !history.length;
    ui.pause.disabled = mode === 'start' || over;
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  // 결과는 이긴 줄이 가려지지 않도록 판 위가 아니라 옆 패널에 보여 준다.
  function setMode(next) {
    mode = next;
    const covered = mode === 'start' || mode === 'paused';
    ui.overlay.hidden = !covered;
    ui.board.classList.toggle('concealed', covered);
    ui.board.inert = mode !== 'playing';
    render();
  }

  function renderMute() {
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
  }

  function toggleMute() {
    muted = !muted;
    save(MUTE_KEY, muted ? '1' : '0');
    if (muted && audio) audio.suspend().catch(() => {});
    unlockAudio();
    renderMute();
  }

  function moveCursor([dr, dc]) {
    // 현재 칸에 포커스가 없으면 먼저 그 칸을 보여 주고, 그다음부터 움직인다.
    if (document.activeElement === cells[cursor]) {
      const r = rowOf(cursor) + dr;
      const c = colOf(cursor) + dc;
      if (inside(r, c)) cursor = r * SIZE + c;
    }
    render();
    cells[cursor].focus();
  }

  // ---------- 입력과 실행 ----------
  const overlayAction = () => (mode === 'paused' ? togglePause() : newGame());
  const KEY_ACTIONS = {
    KeyM: toggleMute,
    KeyP: togglePause,
    Escape: togglePause,
    KeyZ: undo,
    KeyT: () => setSolo(!solo),
    KeyR: () => { if (mode !== 'start') newGame(); },
    Enter: () => { if (mode !== 'playing') overlayAction(); },
    Space: () => { if (mode === 'start') newGame(); },
  };

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ARROWS[e.code] && mode === 'playing') { e.preventDefault(); moveCursor(ARROWS[e.code]); return; }
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat || !KEY_ACTIONS[e.code]) return;
    unlockAudio();
    KEY_ACTIONS[e.code]();
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, overlayAction);
  bindClick(ui.again, newGame);
  bindClick(ui.solo, () => setSolo(true));
  bindClick(ui.duo, () => setSolo(false));
  bindClick(ui.undo, undo);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  buildBoard();
  renderMute();
  showOverlay('다섯을 먼저 이으세요', '번갈아 한 수씩 두어 가로·세로·대각선으로 다섯 개를 먼저 이으면 이깁니다. 여섯 개 이상도 승리이고, 금지된 수는 없습니다.', '게임 시작', 'Space 또는 Enter로 시작');
  setMode('start');
})();
