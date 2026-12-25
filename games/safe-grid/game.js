/* Safe Grid - original logic grid sweeper. No external dependencies. */
(() => {
  'use strict';

  const DIFFICULTIES = [
    { label: '9×9 (10)', rows: 9, cols: 9, mines: 10 },
    { label: '12×12 (22)', rows: 12, cols: 12, mines: 22 },
    { label: '16×12 (34)', rows: 12, cols: 16, mines: 34 },
  ];
  const BEST_KEY = 'orcaArcade.safeGrid.bestTime';
  const MUTE_KEY = 'orcaArcade.muted';

  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), minesLeft: $('minesLeft'), timer: $('timer'), best: $('best'),
    diffBtn: $('diffBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    status: $('status'), overlay: $('overlay'), title: $('overlayTitle'),
    text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, val) { try { localStorage.setItem(key, String(val)); } catch { /* ignore */ } }

  // Web Audio
  let audio = null;
  let muted = load(MUTE_KEY) === '1';
  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }
  function tone(type, from, to, dur, vol, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + dur);
  }
  const sfx = {
    open: () => tone('triangle', 480, 560, 0.04, 0.07),
    flag: () => tone('sine', 640, 420, 0.06, 0.08),
    boom: () => tone('sawtooth', 190, 45, 0.45, 0.16),
    win: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.16, 0.12, i * 0.08)),
  };

  let diffIndex = 0;
  let rows = 9;
  let cols = 9;
  let totalMines = 10;
  let cells = [];
  let buttons = [];
  let started = false;
  let paused = false;
  let ended = false;
  let elapsed = 0;
  let timerId = null;
  let bestTime = parseInt(load(BEST_KEY), 10) || null;

  function idx(r, c) { return r * cols + c; }
  function inBounds(r, c) { return r >= 0 && r < rows && c >= 0 && c < cols; }
  function neighbors(r, c) {
    const list = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr || dc) && inBounds(r + dr, c + dc)) list.push([r + dr, c + dc]);
      }
    }
    return list;
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function stopTimer() {
    if (timerId !== null) { clearInterval(timerId); timerId = null; }
  }

  function startTimer() {
    stopTimer();
    timerId = setInterval(() => {
      if (!paused && started && !ended) {
        elapsed = Math.min(999, elapsed + 1);
        ui.timer.textContent = String(elapsed).padStart(3, '0');
      }
    }, 1000);
  }

  function updateHud() {
    const flagged = cells.filter((c) => c.flagged).length;
    ui.minesLeft.textContent = String(totalMines - flagged);
    ui.timer.textContent = String(elapsed).padStart(3, '0');
    ui.best.textContent = bestTime === null ? '--' : String(bestTime);
    ui.pause.disabled = !started || ended;
    ui.pause.textContent = paused ? 'Resume' : 'Pause';
  }

  function placeMines(safeR, safeC) {
    const forbidden = new Set([idx(safeR, safeC)]);
    for (const [nr, nc] of neighbors(safeR, safeC)) forbidden.add(idx(nr, nc));

    let placed = 0;
    while (placed < totalMines) {
      const r = Math.floor(Math.random() * rows);
      const c = Math.floor(Math.random() * cols);
      const i = idx(r, c);
      if (forbidden.has(i) || cells[i].mine) continue;
      cells[i].mine = true;
      placed += 1;
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells[idx(r, c)].count = neighbors(r, c).filter(([nr, nc]) => cells[idx(nr, nc)].mine).length;
      }
    }
  }

  function renderCell(r, c) {
    const i = idx(r, c);
    const cell = cells[i];
    const btn = buttons[i];
    btn.className = 'cell';
    btn.textContent = '';

    if (cell.revealed) {
      btn.classList.add('revealed');
      if (cell.mine) {
        btn.classList.add('boom');
        btn.textContent = '✕';
      } else if (cell.count > 0) {
        btn.classList.add(`n${cell.count}`);
        btn.textContent = String(cell.count);
      }
    } else if (cell.flagged) {
      btn.classList.add('flagged');
      btn.textContent = '⚑';
    } else if (ended && cell.mine) {
      btn.classList.add('mine-shown');
      btn.textContent = '●';
    }
  }

  function renderAll() {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) renderCell(r, c);
    }
  }

  function reveal(r, c) {
    if (paused || ended) return;
    const cell = cells[idx(r, c)];
    if (cell.flagged) return;

    // Number chording if already revealed
    if (cell.revealed) {
      if (cell.count === 0) return;
      const adj = neighbors(r, c);
      const flags = adj.filter(([nr, nc]) => cells[idx(nr, nc)].flagged).length;
      if (flags === cell.count) {
        let hitMine = false;
        for (const [nr, nc] of adj) {
          const n = cells[idx(nr, nc)];
          if (!n.revealed && !n.flagged) {
            if (n.mine) { n.revealed = true; hitMine = true; }
            else floodOpen(nr, nc);
          }
        }
        if (hitMine) lose();
        else checkWin();
        renderAll();
        updateHud();
      }
      return;
    }

    if (!started) {
      started = true;
      placeMines(r, c);
      startTimer();
    }

    if (cell.mine) {
      cell.revealed = true;
      lose();
      renderAll();
      updateHud();
      return;
    }

    floodOpen(r, c);
    sfx.open();
    checkWin();
    renderAll();
    updateHud();
  }

  function floodOpen(startR, startC) {
    const stack = [[startR, startC]];
    while (stack.length) {
      const [r, c] = stack.pop();
      const cell = cells[idx(r, c)];
      if (cell.revealed || cell.flagged || cell.mine) continue;
      cell.revealed = true;
      if (cell.count === 0) {
        for (const [nr, nc] of neighbors(r, c)) {
          if (!cells[idx(nr, nc)].revealed) stack.push([nr, nc]);
        }
      }
    }
  }

  function toggleFlag(r, c) {
    if (paused || ended) return;
    const cell = cells[idx(r, c)];
    if (cell.revealed) return;
    cell.flagged = !cell.flagged;
    sfx.flag();
    renderCell(r, c);
    updateHud();
  }

  function lose() {
    ended = true;
    stopTimer();
    sfx.boom();
    ui.status.textContent = 'Hazard triggered! Press R or Restart to try again.';
  }

  function checkWin() {
    const unrevealedSafe = cells.filter((c) => !c.mine && !c.revealed).length;
    if (unrevealedSafe === 0 && !ended) {
      ended = true;
      stopTimer();
      sfx.win();
      cells.forEach((c) => { if (c.mine) c.flagged = true; });
      if (bestTime === null || elapsed < bestTime) {
        bestTime = elapsed;
        save(BEST_KEY, bestTime);
      }
      ui.status.textContent = `Grid cleared in ${elapsed}s! Press R or Restart to play again.`;
    }
  }

  function togglePause() {
    if (!started || ended) return;
    paused = !paused;
    ui.overlay.hidden = !paused;
    updateHud();
  }

  function newGame() {
    const diff = DIFFICULTIES[diffIndex];
    rows = diff.rows;
    cols = diff.cols;
    totalMines = diff.mines;
    ui.diffBtn.textContent = diff.label;

    stopTimer();
    started = false;
    paused = false;
    ended = false;
    elapsed = 0;
    ui.overlay.hidden = true;
    ui.status.textContent = 'First click is always safe. Right-click to flag. Click a revealed number to chord.';

    cells = Array.from({ length: rows * cols }, () => ({ mine: false, count: 0, revealed: false, flagged: false }));
    buttons = [];
    ui.board.textContent = '';
    ui.board.style.gridTemplateColumns = `repeat(${cols}, 34px)`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cell';
        btn.setAttribute('aria-label', `Row ${r + 1}, Column ${c + 1}`);
        btn.addEventListener('click', () => { unlockAudio(); reveal(r, c); });
        btn.addEventListener('contextmenu', (e) => { e.preventDefault(); unlockAudio(); toggleFlag(r, c); });
        ui.board.appendChild(btn);
        buttons.push(btn);
      }
    }
    updateHud();
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    unlockAudio();
    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
  });

  const autoPause = () => { if (started && !ended && !paused) togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); fn(); });
  }
  bindClick(ui.button, togglePause);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, () => setMuted(!muted));
  bindClick(ui.diffBtn, () => { diffIndex = (diffIndex + 1) % DIFFICULTIES.length; newGame(); });

  setMuted(muted);
  newGame();
})();
