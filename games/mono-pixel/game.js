/* Mono Pixel - 행·열 숫자 단서로 그림을 찾는 논리 퍼즐 (외부 의존성 없음) */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const CONFIG = {
    guideEvery: 4,     // 굵은 안내선 간격
    clearDelay: 900,
  };
  const KEYS = {
    best: 'orcaArcade.monoPixel.best',       // 허브 표시용: 완성한 퍼즐 수
    cleared: 'orcaArcade.monoPixel.cleared', // 완성한 퍼즐 id 배열
    muted: 'orcaArcade.muted',
  };
  const PALETTE = { vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9' };
  const SFX = {
    fill: { type: 'triangle', from: 220, to: 300, dur: 0.07, vol: 0.12 },
    mark: { type: 'square', from: 520, to: 420, dur: 0.04, vol: 0.03 },
    erase: { type: 'triangle', from: 200, to: 150, dur: 0.07, vol: 0.1 },
    undo: { type: 'sine', from: 240, to: 160, dur: 0.1, vol: 0.12 },
    clearNotes: [392, 494, 587, 784, 988],
  };
  // 직접 그린 원본 도안. '#' = 채움. 단서는 여기서 계산하며, 모든 도안은 추측 없이 줄 논리만으로 풀려야 한다.
  const PUZZLES = [
    { id: 'heart', name: '하트', color: PALETTE.vermilion, rows: [
      '.#.#.',
      '#####',
      '#####',
      '.###.',
      '..#..',
    ] },
    { id: 'arrow', name: '화살표', color: PALETTE.cobalt, rows: [
      '..#..',
      '.###.',
      '#.#.#',
      '..#..',
      '..#..',
    ] },
    { id: 'tree', name: '나무', color: PALETTE.forest, rows: [
      '..#..',
      '.###.',
      '#####',
      '..#..',
      '..#..',
    ] },
    { id: 'house', name: '집', color: PALETTE.ochre, rows: [
      '..#..',
      '.###.',
      '#####',
      '##.##',
      '##.##',
    ] },
    { id: 'cup', name: '컵', color: PALETTE.vermilion, rows: [
      '.#..#...',
      '..#..#..',
      '######..',
      '########',
      '######.#',
      '########',
      '.####...',
      '######..',
    ] },
    { id: 'crown', name: '왕관', color: PALETTE.ochre, rows: [
      '...##...',
      '#..##..#',
      '##.##.##',
      '########',
      '########',
      '#.#..#.#',
      '########',
      '########',
    ] },
    { id: 'anchor', name: '닻', color: PALETTE.cobalt, rows: [
      '..####..',
      '..#..#..',
      '..####..',
      '...##...',
      '.######.',
      '#..##..#',
      '##.##.##',
      '.######.',
    ] },
    { id: 'star', name: '별', color: PALETTE.ochre, rows: [
      '...##...',
      '...##...',
      '########',
      '.######.',
      '..####..',
      '.######.',
      '.##..##.',
      '##....##',
    ] },
    { id: 'fish', name: '물고기', color: PALETTE.cobalt, rows: [
      '........',
      '..###..#',
      '.#####.#',
      '##.#####',
      '########',
      '.#####.#',
      '..###..#',
      '........',
    ] },
    { id: 'umbrella', name: '우산', color: PALETTE.plum, rows: [
      '...##...',
      '..####..',
      '.######.',
      '########',
      '...#....',
      '...#....',
      '.#.#....',
      '.###....',
    ] },
    { id: 'mushroom', name: '버섯', color: PALETTE.vermilion, rows: [
      '..####..',
      '.##..##.',
      '##.##.##',
      '########',
      '..#..#..',
      '..#..#..',
      '..#..#..',
      '..####..',
    ] },
    { id: 'cat', name: '고양이', color: PALETTE.plum, rows: [
      '#......#',
      '##....##',
      '########',
      '#.####.#',
      '########',
      '###..###',
      '.######.',
      '..####..',
    ] },
    { id: 'boat', name: '돛단배', color: PALETTE.forest, rows: [
      '...#....',
      '...##...',
      '...###..',
      '...####.',
      '...#....',
      '########',
      '.######.',
      '..####..',
    ] },
  ];

  /* ===== 저장소 (차단돼도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
    loadJson(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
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
    function tone({ type, from, to, dur, vol }, delay = 0) {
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
    return {
      unlock,
      isMuted: () => muted,
      setMuted(value) {
        muted = value;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (muted && ctx) ctx.suspend().catch(() => {});
        else unlock();
      },
      play: (name) => tone(SFX[name]),
      clear: () => SFX.clearNotes.forEach((f, i) => tone({ type: 'triangle', from: f, to: f * 1.01, dur: 0.16, vol: 0.13 }, i * 0.09)),
    };
  })();

  /* ===== 퍼즐 논리 (순수 함수) ===== */
  const EMPTY = 0;
  const FILLED = 1;
  const MARKED = 2;

  const Clues = {
    /** 한 줄의 연속 채움 길이. 채움이 없으면 [0] */
    runs(line) {
      const runs = [];
      line.forEach((cell, i) => {
        if (cell !== FILLED) return;
        if (line[i - 1] === FILLED) runs[runs.length - 1] += 1;
        else runs.push(1);
      });
      return runs.length ? runs : [0];
    },
    /** 빈칸을 만나기 전까지 앞에서부터 확정된 단서 수 */
    settledPrefix(clue, line) {
      let count = 0;
      let run = 0;
      for (let i = 0; i <= line.length; i += 1) {
        if (line[i] === EMPTY) break;
        if (line[i] === FILLED) { run += 1; continue; }
        if (run) {
          if (run !== clue[count]) break;
          count += 1;
          run = 0;
        }
      }
      return count;
    },
    /** 단서별 완료 여부. 정답이 아니라 플레이어가 놓은 칸만 보고 판단한다. */
    done(clue, line) {
      const runs = Clues.runs(line);
      if (runs.length === clue.length && runs.every((run, i) => run === clue[i])) return clue.map(() => true);
      const head = Clues.settledPrefix(clue, line);
      const tail = Clues.settledPrefix(clue.slice().reverse(), line.slice().reverse());
      return clue.map((_, i) => i < head || i >= clue.length - tail);
    },
  };

  const Grid = {
    parse: (rows) => rows.flatMap((row) => [...row].map((ch) => (ch === '#' ? FILLED : EMPTY))),
    row: (cells, size, r) => cells.slice(r * size, (r + 1) * size),
    col: (cells, size, c) => cells.filter((_, i) => i % size === c),
    matches: (cells, target) => target.every((want, i) => (cells[i] === FILLED) === (want === FILLED)),
    count: (cells) => cells.filter((cell) => cell === FILLED).length,
  };

  function createPuzzle({ rows }) {
    const size = rows.length;
    const target = Grid.parse(rows);
    const lines = [...Array(size).keys()];
    const rowClues = lines.map((r) => Clues.runs(Grid.row(target, size, r)));
    const colClues = lines.map((c) => Clues.runs(Grid.col(target, size, c)));
    return { size, target, rowClues, colClues, depth: Math.max(...[...rowClues, ...colClues].map((clue) => clue.length)) };
  }

  /* ===== 상태 ===== */
  function loadCleared() {
    const saved = Store.loadJson(KEYS.cleared);
    return new Set(Array.isArray(saved) ? saved.filter((id) => PUZZLES.some((p) => p.id === id)) : []);
  }

  const state = {
    status: 'ready',   // ready | playing | paused | cleared
    stage: 0,
    puzzle: null,
    cells: [],
    brush: FILLED,     // 왼쪽 클릭·터치가 칠하는 값
    history: [],       // 한 번의 클릭·드래그 = [{ i, from }]
    cleared: loadCleared(),
  };
  let stroke = null;   // 진행 중인 드래그 { pointer, from, to, changes }
  let clearTimer = 0;
  let cells = [];
  let clueEls = { rows: [], cols: [] };
  let stageBtns = [];
  let cursor = 0;

  /* ===== 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    stage: $('stage'), filled: $('filled'), best: $('best'), stages: $('stages'), fillMode: $('fillMode'), markMode: $('markMode'),
    undo: $('undoBtn'), restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    wrap: $('boardWrap'), board: $('board'), overlay: $('overlay'), print: $('print'), title: $('overlayTitle'),
    text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  const OVERLAYS = {
    ready: () => ({
      title: 'Mono Pixel', button: '시작',
      text: '숫자는 그 줄에서 연속으로 채울 칸의 길이입니다.\n단서를 맞춰 칸을 채우면 숨은 그림이 나타납니다.',
      hint: '채우지 않을 칸에는 × 표시를 해 두세요. 누른 채 끌면 여러 칸을 칠합니다.',
    }),
    paused: () => ({ title: '일시정지', button: '계속하기', text: '판은 잠시 가려 두었습니다.', hint: 'Esc 또는 P로 돌아가기' }),
    cleared: () => ({
      title: PUZZLES[state.stage].name,
      button: isLastStage() ? '처음 퍼즐로' : '다음 퍼즐',
      text: state.cleared.size === PUZZLES.length
        ? `그림 ${PUZZLES.length}점을 모두 완성했습니다!`
        : `그림 완성! 지금까지 ${state.cleared.size}/${PUZZLES.length}점을 모았습니다.`,
      hint: 'Enter 다음 퍼즐 · R 같은 퍼즐 다시',
    }),
  };
  const isLastStage = () => state.stage === PUZZLES.length - 1;

  function el(tag, className, parent) {
    const node = document.createElement(tag);
    node.className = className;
    if (tag === 'button') node.type = 'button';
    if (parent) parent.appendChild(node);
    return node;
  }

  function showOverlay(name) {
    ui.overlay.hidden = !name;
    ui.wrap.classList.toggle('covered', Boolean(name));
    if (!name) return;
    const view = OVERLAYS[name]();
    ui.print.hidden = name !== 'cleared';
    if (name === 'cleared') renderPrint();
    ui.title.textContent = view.title;
    ui.text.textContent = view.text;
    ui.button.textContent = view.button;
    ui.hint.textContent = view.hint;
  }

  function renderPrint() {
    ui.print.textContent = '';
    ui.print.style.setProperty('--n', state.puzzle.size);
    state.puzzle.target.forEach((cell) => el('span', cell === FILLED ? 'on' : '', ui.print));
  }

  function buildClue(clue, kind) {
    const box = el('div', `clue ${kind}`, ui.board);
    clue.forEach((n) => { el('span', '', box).textContent = String(n); });
    return box;
  }

  function buildBoard() {
    const { size, depth, rowClues, colClues } = state.puzzle;
    ui.board.textContent = '';
    ui.board.style.setProperty('--n', size);
    ui.board.style.setProperty('--depth', depth);
    ui.wrap.style.setProperty('--picture', PUZZLES[state.stage].color);
    el('div', 'corner', ui.board);
    clueEls = { rows: [], cols: colClues.map((clue) => buildClue(clue, 'col')) };
    cells = [];
    cursor = 0;
    const isGuide = (n) => (n + 1) % CONFIG.guideEvery === 0 && size > CONFIG.guideEvery + 1;
    for (let r = 0; r < size; r += 1) {
      clueEls.rows.push(buildClue(rowClues[r], 'row'));
      for (let c = 0; c < size; c += 1) {
        const i = cells.length;
        const cell = el('button', 'cell', ui.board);
        cell.classList.toggle('first-row', r === 0);
        cell.classList.toggle('first-col', c === 0);
        cell.classList.toggle('guide-row', r === size - 1 || isGuide(r));
        cell.classList.toggle('guide-col', c === size - 1 || isGuide(c));
        cell.tabIndex = i === cursor ? 0 : -1;
        cell.addEventListener('focus', () => { setCursor(i); highlight(i); });
        cells.push(cell);
      }
    }
  }

  function setCursor(i) {
    cells[cursor].tabIndex = -1;
    cursor = i;
    cells[cursor].tabIndex = 0;
  }

  function highlight(i) {
    const { size } = state.puzzle;
    clueEls.rows.forEach((box, r) => box.classList.toggle('active', i >= 0 && r === Math.floor(i / size)));
    clueEls.cols.forEach((box, c) => box.classList.toggle('active', i >= 0 && c === i % size));
  }

  function renderClue(box, clue, line) {
    Clues.done(clue, line).forEach((done, i) => box.children[i].classList.toggle('done', done));
  }

  const CELL_LABELS = { [EMPTY]: '빈칸', [FILLED]: '채움', [MARKED]: '× 표시' };
  function render() {
    const { size, target, rowClues, colClues } = state.puzzle;
    ui.stage.textContent = String(state.stage + 1);
    ui.filled.textContent = `${Grid.count(state.cells)}/${Grid.count(target)}`;
    ui.best.textContent = `${state.cleared.size}/${PUZZLES.length}`;
    ui.undo.disabled = state.status !== 'playing' || !state.history.length;
    ui.pause.disabled = state.status !== 'playing' && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
    ui.fillMode.setAttribute('aria-pressed', String(state.brush === FILLED));
    ui.markMode.setAttribute('aria-pressed', String(state.brush === MARKED));
    ui.board.classList.toggle('solved', state.status === 'cleared');
    stageBtns.forEach((btn, i) => {
      const done = state.cleared.has(PUZZLES[i].id);
      btn.classList.toggle('done', done);
      btn.setAttribute('aria-current', String(i === state.stage));
      btn.setAttribute('aria-label', `${i + 1}번 퍼즐${done ? `, 완성: ${PUZZLES[i].name}` : ''}`);
    });
    cells.forEach((cell, i) => {
      cell.classList.toggle('filled', state.cells[i] === FILLED);
      cell.classList.toggle('marked', state.cells[i] === MARKED);
      cell.setAttribute('aria-label', `${Math.floor(i / size) + 1}행 ${(i % size) + 1}열, ${CELL_LABELS[state.cells[i]]}`);
    });
    clueEls.rows.forEach((box, r) => renderClue(box, rowClues[r], Grid.row(state.cells, size, r)));
    clueEls.cols.forEach((box, c) => renderClue(box, colClues[c], Grid.col(state.cells, size, c)));
  }

  function renderMute() {
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  /* ===== 진행 ===== */
  function loadStage(stage, status = 'playing') {
    clearTimeout(clearTimer);
    stroke = null;
    state.stage = stage;
    state.status = status;
    state.puzzle = createPuzzle(PUZZLES[stage]);
    state.cells = state.puzzle.target.map(() => EMPTY);
    state.history = [];
    buildBoard();
    render();
    showOverlay(status === 'playing' ? null : status);
  }
  const restart = () => loadStage(state.stage);

  /** 첫 칸이 드래그 전체의 동작을 정한다: 같은 값이면 지우고, 아니면 칠한다. */
  function beginStroke(i, brush, pointer) {
    if (state.status !== 'playing' || stroke) return;
    const from = state.cells[i];
    const to = from === brush ? EMPTY : brush;
    stroke = { pointer, from, to, changes: [] };
    state.history.push(stroke.changes);
    Sound.play({ [EMPTY]: 'erase', [FILLED]: 'fill', [MARKED]: 'mark' }[to]);
    paint(i);
  }

  /** 첫 칸과 같은 상태였던 칸만 바꿔, 끌다가 다른 표시를 덮어쓰지 않게 한다. */
  function paint(i) {
    if (!stroke || state.cells[i] !== stroke.from) return;
    stroke.changes.push({ i, from: stroke.from });
    state.cells[i] = stroke.to;
    if (Grid.matches(state.cells, state.puzzle.target)) finish();
    else render();
  }

  function finish() {
    stroke = null;
    state.status = 'cleared';
    state.cleared.add(PUZZLES[state.stage].id);
    Store.save(KEYS.cleared, JSON.stringify([...state.cleared]));
    Store.save(KEYS.best, state.cleared.size);
    Sound.clear();
    highlight(-1);
    render();
    clearTimer = setTimeout(() => showOverlay('cleared'), CONFIG.clearDelay);
  }

  function undo() {
    if (state.status !== 'playing' || !state.history.length) return;
    stroke = null;
    for (const { i, from } of state.history.pop()) state.cells[i] = from;
    Sound.play('undo');
    render();
  }

  function togglePause() {
    stroke = null;
    if (state.status === 'playing') state.status = 'paused';
    else if (state.status === 'paused') state.status = 'playing';
    else return;
    render();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; render(); showOverlay(null); }
    else if (state.status === 'paused') togglePause();
    else if (state.status === 'cleared') loadStage((state.stage + 1) % PUZZLES.length);
  }

  function setBrush(brush) {
    state.brush = brush;
    render();
  }
  const toggleBrush = () => setBrush(state.brush === FILLED ? MARKED : FILLED);

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    renderMute();
  }

  /* ===== 입력 ===== */
  const cellAt = (e) => cells.indexOf(document.elementFromPoint(e.clientX, e.clientY));

  ui.board.addEventListener('pointerdown', (e) => {
    const i = cellAt(e);
    if (i < 0 || (e.button !== 0 && e.button !== 2)) return;
    Sound.unlock();
    beginStroke(i, e.button === 2 ? MARKED : state.brush, e.pointerId);
  });
  window.addEventListener('pointermove', (e) => {
    if (state.status !== 'playing') return;
    if (stroke ? e.pointerId !== stroke.pointer : e.pointerType !== 'mouse') return;
    const i = cellAt(e);
    highlight(i);
    if (i >= 0) paint(i);
  });
  const endStroke = (e) => { if (stroke && e.pointerId === stroke.pointer) stroke = null; };
  window.addEventListener('pointerup', endStroke);
  window.addEventListener('pointercancel', endStroke);
  ui.board.addEventListener('contextmenu', (e) => e.preventDefault());
  // detail === 0 은 키보드(Space/Enter)·보조기기 클릭. 마우스·터치는 pointerdown에서 이미 처리했다.
  ui.board.addEventListener('click', (e) => {
    const i = cells.indexOf(e.target);
    if (e.detail !== 0 || i < 0) return;
    beginStroke(i, state.brush, null);
    stroke = null;
  });

  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function moveCursor([dCol, dRow]) {
    const { size } = state.puzzle;
    if (!cells.includes(document.activeElement)) { cells[cursor].focus(); return; }
    const col = Math.max(0, Math.min(size - 1, (cursor % size) + dCol));
    const row = Math.max(0, Math.min(size - 1, Math.floor(cursor / size) + dRow));
    cells[row * size + col].focus();
  }

  const SHORTCUTS = { KeyM: toggleMute, KeyP: togglePause, Escape: togglePause, KeyR: restart, KeyZ: undo, KeyX: toggleBrush };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (ARROWS[e.code]) {
      if (state.status === 'playing') { e.preventDefault(); moveCursor(ARROWS[e.code]); }
      return;
    }
    if (e.repeat) { if (e.code === 'Enter') e.preventDefault(); return; }
    if (SHORTCUTS[e.code]) SHORTCUTS[e.code]();
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('.btn, a')) { e.preventDefault(); proceed(); }
  });

  const autoPause = () => { if (state.status === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); Sound.unlock(); fn(); });
  }

  function buildStages() {
    const groups = new Map();
    stageBtns = PUZZLES.map(({ rows }, i) => {
      const size = rows.length;
      if (!groups.has(size)) {
        const group = el('div', 'stage-group', ui.stages);
        el('span', 'stage-size', group).textContent = `${size}×${size}`;
        groups.set(size, group);
      }
      const btn = el('button', 'btn', groups.get(size));
      btn.textContent = String(i + 1);
      bindClick(btn, () => loadStage(i));
      return btn;
    });
  }

  buildStages();
  bindClick(ui.button, proceed);
  bindClick(ui.fillMode, () => setBrush(FILLED));
  bindClick(ui.markMode, () => setBrush(MARKED));
  bindClick(ui.undo, undo);
  bindClick(ui.restart, restart);
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  renderMute();
  loadStage(Math.max(0, PUZZLES.findIndex((p) => !state.cleared.has(p.id))), 'ready');
})();
