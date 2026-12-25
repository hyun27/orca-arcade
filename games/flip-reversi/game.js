/* Flip Reversi - 8×8 원반 뒤집기 전략 게임. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.flipReversi.best'; // AI를 이긴 누적 횟수
  const MUTE_KEY = 'orcaArcade.muted';

  const SIZE = 8;
  const CELLS = SIZE * SIZE;
  const EMPTY = 0;
  const INK = 1;
  const RED = -1; // 상대편은 항상 부호를 뒤집은 값이다.
  const AI_SIDE = RED;
  const START_DISCS = [[3, 3, RED], [3, 4, INK], [4, 3, INK], [4, 4, RED]];
  const SIDE_NAME = { [INK]: '먹', [RED]: '주홍' };

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FLIP_MS = REDUCED_MOTION ? 0 : 320;
  const FLIP_STAGGER_MS = REDUCED_MOTION ? 0 : 45; // 놓은 자리에서 한 칸 멀어질 때마다 늦게 뒤집힌다.
  const AI_THINK_MS = 480;
  const AI_AFTER_PASS_MS = 1300; // 패스 안내를 읽을 시간
  const RESULT_DELAY_MS = 700;

  // AI: 깊게 읽을수록 강하다. 빈칸이 적으면 끝까지 읽는다.
  const AI_DEPTH = 3;
  const AI_ENDGAME_EMPTIES = 7;
  const MOBILITY_WEIGHT = 6;
  const TERMINAL_WEIGHT = 1000;
  // 귀퉁이는 크게 노리고, 귀퉁이를 내주기 쉬운 옆 칸은 피한다.
  const POSITION_WEIGHT = [
    120, -20, 20, 5, 5, 20, -20, 120,
    -20, -40, -5, -5, -5, -5, -40, -20,
    20, -5, 15, 3, 3, 15, -5, 20,
    5, -5, 3, 3, 3, 3, -5, 5,
    5, -5, 3, 3, 3, 3, -5, 5,
    20, -5, 15, 3, 3, 15, -5, 20,
    -20, -40, -5, -5, -5, -5, -40, -20,
    120, -20, 20, 5, 5, 20, -20, 120,
  ];
  const TAKEN_CORNER_NEIGHBOR_WEIGHT = 10;

  const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), status: $('status'), best: $('best'), share: $('shareInk'),
    plate: { [INK]: $('inkPlate'), [RED]: $('redPlate') },
    name: { [INK]: $('inkName'), [RED]: $('redName') },
    score: { [INK]: $('inkScore'), [RED]: $('redScore') },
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
  const melody = (notes, volume) => notes.forEach((f, i) => tone('triangle', f, f, 0.2, volume, i * 0.13));

  const sfx = {
    place: (side) => tone('triangle', side === INK ? 240 : 320, 90, 0.09, 0.22),
    flip: (step) => tone('square', 420 + step * 60, 300 + step * 60, 0.05, 0.035, (step * FLIP_STAGGER_MS + FLIP_MS / 2) / 1000),
    invalid: () => tone('triangle', 150, 110, 0.08, 0.1),
    undo: () => tone('triangle', 500, 320, 0.1, 0.08),
    pass: () => { tone('triangle', 520, 500, 0.12, 0.1, 0.3); tone('triangle', 390, 370, 0.18, 0.1, 0.44); },
    win: () => melody([523, 659, 784, 1047], 0.12),
    lose: () => melody([392, 330, 262], 0.12),
    draw: () => melody([440, 440], 0.12),
  };

  // ---------- 규칙 ----------
  // RAYS[칸] = 그 칸에서 여덟 방향으로 판 끝까지 이어지는 칸 목록
  const RAYS = Array.from({ length: CELLS }, (_, i) => {
    const rays = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const ray = [];
        let r = Math.floor(i / SIZE) + dr;
        let c = (i % SIZE) + dc;
        for (; r >= 0 && r < SIZE && c >= 0 && c < SIZE; r += dr, c += dc) ray.push(r * SIZE + c);
        if (ray.length > 1) rays.push(ray);
      }
    }
    return rays;
  });

  function flipsFor(board, index, side) {
    const flips = [];
    if (board[index] !== EMPTY) return flips;
    for (const ray of RAYS[index]) {
      let n = 0;
      while (n < ray.length && board[ray[n]] === -side) n++;
      if (n > 0 && n < ray.length && board[ray[n]] === side) flips.push(...ray.slice(0, n));
    }
    return flips;
  }

  function movesFor(board, side) {
    const moves = [];
    for (let index = 0; index < CELLS; index++) {
      const flips = flipsFor(board, index, side);
      if (flips.length) moves.push({ index, flips });
    }
    return moves;
  }

  function applyMove(board, { index, flips }, side) {
    const next = board.slice();
    next[index] = side;
    for (const i of flips) next[i] = side;
    return next;
  }

  const count = (board, value) => board.reduce((n, v) => n + (v === value), 0);

  // ---------- AI (위치 가중치 + 둘 수 있는 자리 수 + 알파베타 탐색) ----------
  const cornerNear = (i) => {
    const r = Math.floor(i / SIZE) < SIZE / 2 ? 0 : SIZE - 1;
    const c = i % SIZE < SIZE / 2 ? 0 : SIZE - 1;
    return r * SIZE + c;
  };
  const CORNER_OF = POSITION_WEIGHT.map((weight, i) => (weight <= -20 ? cornerNear(i) : -1));

  function evaluate(board, side, mobility) {
    let total = 0;
    for (let i = 0; i < CELLS; i++) {
      if (!board[i]) continue;
      // 귀퉁이가 이미 찼다면 그 옆 칸은 더 이상 위험하지 않다.
      const safe = CORNER_OF[i] >= 0 && board[CORNER_OF[i]] !== EMPTY;
      total += board[i] * side * (safe ? TAKEN_CORNER_NEIGHBOR_WEIGHT : POSITION_WEIGHT[i]);
    }
    return total + mobility * MOBILITY_WEIGHT;
  }

  function search(board, side, depth, alpha, beta) {
    const moves = movesFor(board, side);
    if (!moves.length || depth <= 0) {
      const replies = movesFor(board, -side);
      if (!moves.length && !replies.length) return (count(board, side) - count(board, -side)) * TERMINAL_WEIGHT;
      if (depth <= 0) return evaluate(board, side, moves.length - replies.length);
      return -search(board, -side, depth, -beta, -alpha); // 패스는 깊이를 쓰지 않는다.
    }
    let value = -Infinity;
    for (const move of orderMoves(moves)) {
      value = Math.max(value, -search(applyMove(board, move, side), -side, depth - 1, -beta, -alpha));
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  }

  const orderMoves = (moves) => moves.sort((a, b) => POSITION_WEIGHT[b.index] - POSITION_WEIGHT[a.index]);

  function chooseMove(board, side) {
    const empties = count(board, EMPTY);
    const depth = empties <= AI_ENDGAME_EMPTIES ? empties : AI_DEPTH;
    let bestValue = -Infinity;
    let choice = null;
    for (const move of orderMoves(movesFor(board, side))) {
      const value = -search(applyMove(board, move, side), -side, depth - 1, -Infinity, -bestValue);
      if (value > bestValue) { bestValue = value; choice = move; }
    }
    return choice;
  }

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let solo = true;
  let wins = loadWins();
  let board = [];
  let turn = INK;     // 0이면 대국 종료
  let last = -1;
  let passed = 0;     // 방금 패스한 쪽
  let history = [];   // { board, turn, last, passed }
  let ready = false;  // 뒤집기가 끝나 사람이 둘 수 있는 상태
  let cursor = 0;     // 방향키로 고른 칸
  let cells = [];     // { el, disc }

  const isHumanTurn = () => turn !== 0 && !(solo && turn === AI_SIDE);

  // 다음 진행은 한 번에 하나만 예약한다. 일시정지하면 멈췄다가 다시 시작한다.
  let pending = null;
  function schedule(run, delay) {
    cancelPending();
    pending = { run, delay, timer: 0 };
    startPending();
  }
  function startPending() {
    if (!pending) return;
    const job = pending;
    job.timer = setTimeout(() => { pending = null; job.run(); }, job.delay);
  }
  function stopPending() { if (pending) clearTimeout(pending.timer); }
  function cancelPending() { stopPending(); pending = null; }

  // ---------- 진행 ----------
  function resetGame() {
    cancelPending();
    board = new Array(CELLS).fill(EMPTY);
    for (const [r, c, side] of START_DISCS) board[r * SIZE + c] = side;
    turn = INK;
    last = -1;
    passed = 0;
    history = [];
    cursor = 2 * SIZE + 3; // 첫 수로 둘 수 있는 칸
    ready = false;
    for (const cell of cells) setDisc(cell, EMPTY, 0);
  }

  function beginTurn() {
    if (turn === 0) { schedule(finishGame, RESULT_DELAY_MS); return; }
    ready = isHumanTurn();
    if (!ready) schedule(() => place(chooseMove(board, turn)), passed ? AI_AFTER_PASS_MS : AI_THINK_MS);
    render();
  }

  function place(move) {
    const side = turn;
    history.push({ board, turn, last, passed });
    board = applyMove(board, move, side);
    last = move.index;
    passed = 0;
    if (movesFor(board, -side).length) turn = -side;
    else if (movesFor(board, side).length) passed = -side;
    else turn = 0;

    const reach = Math.max(...move.flips.map((i) => distance(i, move.index)));
    sfx.place(side);
    for (let step = 1; step <= reach; step++) sfx.flip(step);
    if (passed) sfx.pass();
    ready = false;
    render();
    schedule(beginTurn, FLIP_MS + reach * FLIP_STAGGER_MS);
  }

  function tryPlace(index) {
    if (mode !== 'playing' || !ready) return;
    cursor = index;
    const flips = flipsFor(board, index, turn);
    if (flips.length) place({ index, flips });
    else { sfx.invalid(); render(); }
  }

  function undo() {
    if (mode !== 'playing' || !history.length) return;
    cancelPending();
    // AI 대전에서는 내가 마지막으로 둔 수까지 함께 되돌린다.
    do ({ board, turn, last, passed } = history.pop()); while (!isHumanTurn());
    sfx.undo();
    beginTurn();
  }

  function finishGame() {
    const ink = count(board, INK);
    const red = count(board, RED);
    const winner = Math.sign(ink - red);
    let title = '무승부';
    if (winner && solo) title = winner === AI_SIDE ? 'AI 승리' : '승리!';
    else if (winner) title = `${SIDE_NAME[winner]} 승리!`;

    if (solo && winner === -AI_SIDE) {
      wins = Math.max(wins, loadWins()) + 1;
      save(BEST_KEY, wins);
    }
    if (!winner) sfx.draw();
    else if (solo && winner === AI_SIDE) sfx.lose();
    else sfx.win();
    showOverlay(title, `먹 ${ink} : ${red} 주홍`, '다시 하기', 'Enter 또는 R로 다시 시작');
    setMode('gameover');
  }

  // ---------- 화면 ----------
  const distance = (a, b) => Math.max(
    Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)), Math.abs((a % SIZE) - (b % SIZE)));
  const cellName = (i) => `${'abcdefgh'[i % SIZE]}${Math.floor(i / SIZE) + 1}`;

  function span(className) {
    const el = document.createElement('span');
    el.className = className;
    return el;
  }

  function buildCell(index) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'cell';
    el.addEventListener('click', () => { unlockAudio(); tryPlace(index); });
    ui.board.append(el);
    return { el, disc: null };
  }

  function setDisc(cell, side, delay) {
    if (side === EMPTY) {
      if (cell.disc) { cell.disc.remove(); cell.disc = null; }
      return;
    }
    if (!cell.disc) {
      cell.disc = span('disc placed');
      cell.disc.append(span('face face-ink'), span('face face-red'));
      cell.disc.classList.toggle('red', side === RED);
      cell.el.append(cell.disc);
      return;
    }
    cell.disc.style.setProperty('--flip-delay', `${delay}ms`);
    cell.disc.classList.toggle('red', side === RED);
  }

  function statusText() {
    if (mode === 'start') return solo ? '먹으로 먼저 둡니다. AI는 주홍입니다.' : '두 사람이 번갈아 둡니다. 먹이 먼저입니다.';
    if (turn === 0) return '더 둘 곳이 없습니다. 대국 종료!';
    if (passed) return `${SIDE_NAME[passed]} 패스! 둘 곳이 없어 ${SIDE_NAME[turn]}이 한 번 더 둡니다.`;
    if (!solo) return `${SIDE_NAME[turn]} 차례입니다.`;
    return isHumanTurn() ? '내 차례입니다.' : 'AI가 생각하는 중…';
  }

  function render() {
    const legal = new Set(ready ? movesFor(board, turn).map((m) => m.index) : []);
    cells.forEach((cell, i) => {
      setDisc(cell, board[i], last >= 0 ? distance(i, last) * FLIP_STAGGER_MS : 0);
      const isLegal = legal.has(i);
      cell.el.classList.toggle('legal', isLegal);
      cell.el.classList.toggle('last', i === last);
      cell.el.tabIndex = i === cursor ? 0 : -1;
      const content = board[i] ? SIDE_NAME[board[i]] : isLegal ? '둘 수 있음' : '빈 칸';
      cell.el.setAttribute('aria-label', `${cellName(i)} ${content}`);
    });

    const score = { [INK]: count(board, INK), [RED]: count(board, RED) };
    for (const side of [INK, RED]) {
      ui.score[side].textContent = score[side];
      ui.plate[side].classList.toggle('active', mode === 'playing' && turn === side);
    }
    ui.name[INK].textContent = solo ? '먹 (나)' : '먹';
    ui.name[RED].textContent = solo ? '주홍 (AI)' : '주홍';
    ui.share.style.width = `${(score[INK] / (score[INK] + score[RED])) * 100}%`;

    const status = statusText();
    if (ui.status.textContent !== status) ui.status.textContent = status;
    ui.status.classList.toggle('pass', passed !== 0);
    ui.best.textContent = wins;
    ui.solo.setAttribute('aria-pressed', String(solo));
    ui.duo.setAttribute('aria-pressed', String(!solo));
    ui.undo.disabled = mode !== 'playing' || !history.length;
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.overlay.classList.toggle('result', mode === 'gameover');
    ui.board.classList.toggle('concealed', mode === 'start' || mode === 'paused');
    ui.board.inert = mode !== 'playing';
    render();
  }

  function togglePause() {
    if (mode === 'playing') {
      stopPending();
      showOverlay('일시정지', '준비되면 이어서 진행하세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
      setMode('paused');
    } else if (mode === 'paused') {
      setMode('playing');
      startPending();
    }
  }

  function newGame() {
    resetGame();
    setMode('playing');
    beginTurn();
  }

  function setSolo(value) {
    if (solo === value) return;
    solo = value;
    if (mode === 'start') render(); else newGame(); // 대전 방식을 바꾸면 새 판을 시작한다.
  }

  function setMuted(value) {
    muted = value;
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
  }

  function toggleMute() {
    setMuted(!muted);
    save(MUTE_KEY, muted ? '1' : '0');
    unlockAudio();
  }

  function moveCursor([dr, dc]) {
    // 현재 칸에 포커스가 없으면 먼저 그 칸을 보여 주고, 그다음부터 움직인다.
    if (document.activeElement === cells[cursor].el) {
      const clamp = (n) => Math.min(SIZE - 1, Math.max(0, n));
      cursor = clamp(Math.floor(cursor / SIZE) + dr) * SIZE + clamp((cursor % SIZE) + dc);
    }
    render();
    cells[cursor].el.focus();
  }

  // ---------- 입력과 실행 ----------
  const overlayAction = () => (mode === 'paused' ? togglePause() : newGame());
  const KEY_ACTIONS = {
    KeyM: toggleMute,
    KeyP: togglePause,
    Escape: togglePause,
    KeyZ: undo,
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
  bindClick(ui.solo, () => setSolo(true));
  bindClick(ui.duo, () => setSolo(false));
  bindClick(ui.undo, undo);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  ui.board.style.setProperty('--flip-ms', `${FLIP_MS}ms`);
  cells = Array.from({ length: CELLS }, (_, i) => buildCell(i));
  resetGame();
  setMuted(muted);
  showOverlay('플립 리버시', '상대 말을 내 말 사이에 끼우면 모두 내 색으로 뒤집힙니다. 가로·세로·대각선으로 노려 마지막에 더 많은 말을 남기세요.', '게임 시작', 'Space 또는 Enter로 시작');
  setMode('start');
})();
