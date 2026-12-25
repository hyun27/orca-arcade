/* Four Row - 7×6 판에 말을 떨어뜨려 넷을 잇는 전략 게임. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.fourRow.best'; // AI를 이긴 누적 횟수
  const MUTE_KEY = 'orcaArcade.muted';

  const COLS = 7;
  const ROWS = 6;
  const GOAL = 4;
  const CELLS = COLS * ROWS;
  const EMPTY = 0;
  const RED = 1;
  const BLUE = -1; // 상대편은 항상 부호를 뒤집은 값이다.
  const AI_SIDE = BLUE;
  const SIDE = {
    [RED]: { name: '주홍', className: 'red' },
    [BLUE]: { name: '파랑', className: 'blue' },
  };

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FALL_MS_PER_ROOT_ROW = REDUCED_MOTION ? 0 : 175; // 낙하 시간은 거리의 제곱근에 비례한다.
  const BOUNCE_MS = REDUCED_MOTION ? 0 : 170;
  const BOUNCE_HEIGHT = 0.16; // 칸 단위
  const AI_THINK_MS = 420;

  // AI 평가: 아직 이을 수 있는 네 칸 줄마다, 채운 개수에 따른 점수
  const LINE_SCORE = [0, 1, 5, 30];
  const THREAT_DEFENSE = 1.2; // 상대 줄은 조금 더 크게 본다.
  const CENTER_SCORE = [0, 1, 3, 6, 3, 1, 0];
  const WIN_SCORE = 100000;
  const DOUBLE_THREAT_SCORE = 5000;
  const CENTER_FIRST = [3, 2, 4, 1, 5, 0, 6];

  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), discs: $('discs'), columns: $('columns'),
    status: $('status'), statusBox: $('statusBox'), again: $('againBtn'), best: $('best'),
    plate: { [RED]: $('redPlate'), [BLUE]: $('bluePlate') },
    name: { [RED]: $('redName'), [BLUE]: $('blueName') },
    score: { [RED]: $('redScore'), [BLUE]: $('blueScore') },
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
    release: () => tone('triangle', 620, 380, 0.07, 0.07),
    land: (side, delay) => {
      tone('triangle', side === RED ? 250 : 200, 80, 0.1, 0.24, delay);
      tone('triangle', side === RED ? 220 : 180, 90, 0.06, 0.08, delay + BOUNCE_MS / 1000);
    },
    invalid: () => tone('triangle', 150, 110, 0.08, 0.12),
    undo: () => tone('triangle', 320, 560, 0.1, 0.08),
    win: () => melody([523, 659, 784, 1047], 0.13),
    lose: () => melody([392, 330, 262], 0.13),
    draw: () => melody([440, 440], 0.13),
  };

  // ---------- 규칙 (판은 왼쪽 위부터 한 줄로 펼친 배열) ----------
  const colOf = (index) => index % COLS;
  const rowOf = (index) => Math.floor(index / COLS);

  // 판 위에서 네 칸이 이어지는 모든 줄(69개)
  const LINES = [];
  for (let index = 0; index < CELLS; index++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const endRow = rowOf(index) + dr * (GOAL - 1);
      const endCol = colOf(index) + dc * (GOAL - 1);
      if (endRow >= ROWS || endCol >= COLS || endCol < 0) continue;
      LINES.push(Array.from({ length: GOAL }, (_, step) => index + step * (dr * COLS + dc)));
    }
  }
  const LINES_AT = Array.from({ length: CELLS }, (_, index) => LINES.filter((line) => line.includes(index)));

  // 그 열에 놓으면 멈추는 칸. 가득 찼으면 -1
  function landing(board, col) {
    for (let index = CELLS - COLS + col; index >= 0; index -= COLS) if (board[index] === EMPTY) return index;
    return -1;
  }

  // 방금 놓은 칸을 지나는 완성된 줄의 칸들
  function winningCells(board, index) {
    const side = board[index];
    return [...new Set(LINES_AT[index].filter((line) => line.every((i) => board[i] === side)).flat())];
  }

  // ---------- AI: 즉시 승리 → 즉시 방어 → 두 수 앞(내 수 + 상대의 최선 응수) 비교 ----------
  function withMove(board, index, side) {
    const next = board.slice();
    next[index] = side;
    return next;
  }
  const isWin = (board, index, side) => LINES_AT[index].some((line) => line.every((i) => i === index || board[i] === side));
  const landings = (board) => CENTER_FIRST.map((col) => landing(board, col)).filter((index) => index >= 0);
  const findWin = (board, side) => landings(board).find((index) => isWin(board, index, side));

  function evaluate(board, side) {
    let total = 0;
    for (const line of LINES) {
      let mine = 0;
      let theirs = 0;
      for (const i of line) {
        if (board[i] === side) mine++;
        else if (board[i] === -side) theirs++;
      }
      if (!theirs) total += LINE_SCORE[mine];
      else if (!mine) total -= LINE_SCORE[theirs] * THREAT_DEFENSE;
    }
    for (let i = 0; i < CELLS; i++) total += board[i] * side * CENTER_SCORE[colOf(i)];
    return total;
  }

  function valueAfterReply(board, side) {
    if (findWin(board, -side) !== undefined) return -WIN_SCORE;
    let worst = Infinity;
    for (const reply of landings(board)) {
      const next = withMove(board, reply, -side);
      // 상대가 어떻게 막아도 이길 자리가 남으면 이중 위협이다.
      const threat = findWin(next, side) !== undefined ? DOUBLE_THREAT_SCORE : 0;
      worst = Math.min(worst, evaluate(next, side) + threat);
    }
    return worst === Infinity ? 0 : worst;
  }

  function chooseMove(board, side) {
    const urgent = findWin(board, side) ?? findWin(board, -side);
    if (urgent !== undefined) return urgent;
    let bestValue = -Infinity;
    let choices = [];
    for (const index of landings(board)) {
      const value = valueAfterReply(withMove(board, index, side), side);
      if (value > bestValue) { bestValue = value; choices = []; }
      if (value === bestValue) choices.push(index);
    }
    return choices[Math.floor(Math.random() * choices.length)];
  }

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let solo = true;
  let wins = loadWins();
  let session = { [RED]: 0, [BLUE]: 0 }; // 지금 대전 방식에서 이긴 판 수
  let board = [];
  let turn = RED;
  let moves = [];     // 놓은 칸의 순서. 무르기와 마지막 수 표시에 쓴다.
  let line = [];      // 이긴 줄
  let ready = false;  // 말이 다 떨어져 사람이 둘 수 있는 상태
  let current = CENTER_FIRST[0]; // 마우스나 방향키로 고른 열
  const discs = new Map(); // 칸 → 말 요소
  let ghost = null;
  let columns = [];

  const isHumanTurn = () => !(solo && turn === AI_SIDE);
  const isOver = () => line.length > 0 || moves.length === CELLS;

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
    turn = RED;
    moves = [];
    line = [];
    ready = false;
  }

  function beginTurn() {
    if (isOver()) { finishGame(); return; }
    ready = isHumanTurn();
    if (!ready) schedule(() => place(chooseMove(board, turn)), AI_THINK_MS);
    render();
  }

  function place(index) {
    const side = turn;
    board[index] = side;
    moves.push(index);
    line = winningCells(board, index);
    turn = -side;
    ready = false;
    const fallMs = FALL_MS_PER_ROOT_ROW * Math.sqrt(rowOf(index) + 1);
    sfx.release();
    sfx.land(side, fallMs / 1000);
    render();
    dropDisc(discs.get(index), rowOf(index), fallMs);
    schedule(beginTurn, fallMs + BOUNCE_MS);
  }

  function tryPlace(col) {
    if (mode !== 'playing' || !ready) return;
    current = col;
    const index = landing(board, col);
    if (index >= 0) place(index);
    else { sfx.invalid(); render(); }
  }

  function undo() {
    if (mode !== 'playing' || !moves.length) return;
    cancelPending();
    // AI 대전에서는 내가 마지막으로 둔 수까지 함께 되돌린다.
    do {
      board[moves.pop()] = EMPTY;
      turn = -turn;
    } while (!isHumanTurn());
    line = [];
    sfx.undo();
    beginTurn();
  }

  function finishGame() {
    const winner = line.length ? board[line[0]] : EMPTY;
    if (winner) session[winner]++;
    if (solo && winner === -AI_SIDE) {
      wins = Math.max(wins, loadWins()) + 1;
      save(BEST_KEY, wins);
    }
    if (!winner) sfx.draw();
    else if (solo && winner === AI_SIDE) sfx.lose();
    else sfx.win();
    setMode('gameover');
  }

  // ---------- 화면 ----------
  function element(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    return el;
  }

  function buildDisc(side, col, className) {
    const el = element('div', `disc ${className}`);
    el.append(element('span', `chip ${side ? SIDE[side].className : ''}`));
    el.style.left = `${(col / COLS) * 100}%`;
    return el;
  }

  function buildColumn(col) {
    const el = element('button', 'column');
    const label = document.createElement('span');
    label.textContent = col + 1;
    el.type = 'button';
    el.append(label);
    el.addEventListener('click', () => { unlockAudio(); tryPlace(col); });
    el.addEventListener('pointerenter', () => { current = col; render(); });
    el.addEventListener('focus', () => { current = col; render(); });
    ui.columns.append(el);
    return el;
  }

  function dropDisc(el, row, fallMs) {
    if (!fallMs) return;
    const total = fallMs + BOUNCE_MS;
    const at = (cells) => `translateY(${-cells * 100}%)`;
    el.animate([
      { transform: at(row + 0.95), easing: 'cubic-bezier(0.33, 0, 0.67, 0.33)' },
      { transform: at(0), offset: fallMs / total, easing: 'cubic-bezier(0.33, 0.67, 0.67, 1)' },
      { transform: at(BOUNCE_HEIGHT), offset: (fallMs + BOUNCE_MS / 2) / total, easing: 'cubic-bezier(0.33, 0, 0.67, 0.33)' },
      { transform: at(0) },
    ], total);
  }

  function syncDiscs() {
    const over = mode === 'gameover';
    board.forEach((side, index) => {
      let el = discs.get(index);
      if (el && !side) { el.remove(); discs.delete(index); }
      if (!side) return;
      if (!el) {
        el = buildDisc(side, colOf(index), '');
        el.style.top = `${(rowOf(index) / ROWS) * 100}%`;
        ui.discs.append(el);
        discs.set(index, el);
      }
      el.classList.toggle('win', over && line.includes(index));
    });
    ui.board.classList.toggle('over', over && line.length > 0);
  }

  function statusText() {
    if (mode === 'start') return solo ? '주홍 말로 먼저 둡니다.' : '두 사람이 번갈아 둡니다. 주홍이 먼저입니다.';
    if (mode === 'gameover') {
      if (!line.length) return '무승부!';
      const winner = board[line[0]];
      if (solo) return winner === AI_SIDE ? 'AI 승리' : '승리!';
      return `${SIDE[winner].name} 승리!`;
    }
    if (isOver()) return '';
    if (ready && landing(board, current) < 0) return `${current + 1}번 열은 가득 찼습니다. 다른 열을 고르세요.`;
    if (!solo) return `${SIDE[turn].name} 차례입니다.`;
    return isHumanTurn() ? '내 차례입니다.' : 'AI가 생각하는 중…';
  }

  function render() {
    syncDiscs();
    const over = mode === 'gameover';
    const last = moves.length ? colOf(moves[moves.length - 1]) : -1;
    columns.forEach((el, col) => {
      const height = board.reduce((n, side, i) => n + (side !== EMPTY && colOf(i) === col), 0);
      const open = ready && mode === 'playing' && height < ROWS;
      el.classList.toggle('open', open);
      el.classList.toggle('current', col === current);
      el.classList.toggle('last', col === last);
      el.tabIndex = col === current ? 0 : -1;
      el.setAttribute('aria-label', `${col + 1}번 열, ${height === ROWS ? '가득 참' : `말 ${height}개`}`);
    });

    ghost.hidden = !(ready && mode === 'playing' && landing(board, current) >= 0);
    ghost.style.left = `${(current / COLS) * 100}%`;
    ghost.firstChild.className = `chip ${SIDE[turn].className}`;

    for (const side of [RED, BLUE]) {
      const active = over ? line.length > 0 && board[line[0]] === side : mode !== 'start' && turn === side && !isOver();
      ui.plate[side].classList.toggle('active', active);
      ui.score[side].textContent = session[side];
    }
    ui.name[RED].textContent = solo ? '주홍 (나)' : '주홍';
    ui.name[BLUE].textContent = solo ? '파랑 (AI)' : '파랑';

    const status = statusText();
    if (ui.status.textContent !== status) ui.status.textContent = status;
    ui.statusBox.classList.toggle('done', over);
    ui.again.hidden = !over;
    ui.best.textContent = wins;
    ui.solo.setAttribute('aria-pressed', String(solo));
    ui.duo.setAttribute('aria-pressed', String(!solo));
    ui.undo.disabled = mode !== 'playing' || !moves.length;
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

  // 결과는 이긴 줄을 가리지 않도록 판 위가 아니라 점수판에 표시한다.
  function setMode(next) {
    mode = next;
    const covered = mode === 'start' || mode === 'paused';
    ui.overlay.hidden = !covered;
    ui.board.classList.toggle('concealed', covered);
    render();
  }

  function togglePause() {
    if (mode === 'playing') {
      stopPending();
      showOverlay('일시정지', '판은 잠시 가려 두었습니다. 준비되면 이어서 두세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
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
    session = { [RED]: 0, [BLUE]: 0 };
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

  function moveCurrent(step) {
    current = Math.min(COLS - 1, Math.max(0, current + step));
    columns[current].focus();
    render();
  }

  // ---------- 입력과 실행 ----------
  const overlayAction = () => (mode === 'paused' ? togglePause() : newGame());
  const KEY_ACTIONS = {
    KeyM: toggleMute,
    KeyP: togglePause,
    Escape: togglePause,
    KeyT: () => setSolo(!solo),
    KeyZ: undo,
    KeyR: () => { if (mode !== 'start') newGame(); },
    Enter: () => { if (mode !== 'playing') overlayAction(); },
    Space: () => { if (mode === 'start') newGame(); },
  };
  for (let col = 0; col < COLS; col++) {
    for (const prefix of ['Digit', 'Numpad']) KEY_ACTIONS[prefix + (col + 1)] = () => tryPlace(col);
  }
  const ARROW_STEP = { ArrowLeft: -1, ArrowRight: 1 };

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ARROW_STEP[e.code] && mode === 'playing') { e.preventDefault(); moveCurrent(ARROW_STEP[e.code]); return; }
    // Tab이나 방향키로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    // 단, 끝난 판의 열 버튼에 남은 포커스는 '다시 시작'을 가로막지 않게 한다.
    if (e.code === 'Space' || e.code === 'Enter') {
      const control = e.target instanceof Element && e.target.closest('button, a');
      if (control && !(mode === 'gameover' && control.closest('.column'))) return;
      e.preventDefault();
    }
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

  ghost = buildDisc(EMPTY, current, 'ghost');
  ui.discs.append(ghost);
  columns = Array.from({ length: COLS }, (_, col) => buildColumn(col));
  resetGame();
  setMuted(muted);
  showOverlay('포 로우', '번갈아 말을 떨어뜨려 가로·세로·대각선으로 네 개를 먼저 이으면 이깁니다.', '게임 시작', 'Space 또는 Enter로 시작 · T로 1P/2P 전환');
  setMode('start');
})();
