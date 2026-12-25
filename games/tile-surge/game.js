/* Tile Surge - original sliding merge puzzle. No external dependencies. */
(() => {
  'use strict';

  const SIZE = 4;
  const BEST_KEY = 'orcaArcade.tileSurge.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), score: $('score'), best: $('best'),
    undo: $('undoBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'),
    button: $('overlayBtn'), hint: $('overlayHint'),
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
    slide: () => tone('sine', 240, 310, 0.04, 0.06),
    merge: (val) => tone('triangle', Math.min(900, 320 + Math.log2(val) * 45), Math.min(1100, 400 + Math.log2(val) * 55), 0.09, 0.11),
    over: () => tone('sawtooth', 240, 70, 0.35, 0.13),
  };

  let grid = [];
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let prevState = null;
  let paused = false;
  let ended = false;
  let reached2048 = false;

  const cloneGrid = (g) => g.map((row) => row.slice());

  function emptyCells() {
    const out = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) out.push([r, c]);
      }
    }
    return out;
  }

  function addRandomTile() {
    const free = emptyCells();
    if (!free.length) return;
    const [r, c] = free[Math.floor(Math.random() * free.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
  }

  function render() {
    ui.board.textContent = '';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const val = grid[r][c];
        const el = document.createElement('div');
        el.className = 'tile';
        if (val > 0) {
          el.classList.add(val <= 2048 ? `v${val}` : 'vhigh');
          el.textContent = String(val);
        }
        ui.board.appendChild(el);
      }
    }
    ui.score.textContent = String(score);
    ui.best.textContent = String(best);
    ui.undo.disabled = !prevState || paused || ended;
    ui.pause.disabled = ended;
    ui.pause.textContent = paused ? 'Resume' : 'Pause';
  }

  function slideLine(line) {
    const nonZero = line.filter((v) => v !== 0);
    const out = [];
    let gained = 0;
    let maxMerged = 0;
    for (let i = 0; i < nonZero.length; i++) {
      if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
        const merged = nonZero[i] * 2;
        out.push(merged);
        gained += merged;
        maxMerged = Math.max(maxMerged, merged);
        i += 1;
      } else {
        out.push(nonZero[i]);
      }
    }
    while (out.length < SIZE) out.push(0);
    return { out, gained, maxMerged };
  }

  function hasMoves() {
    if (emptyCells().length) return true;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = grid[r][c];
        if (c + 1 < SIZE && grid[r][c + 1] === v) return true;
        if (r + 1 < SIZE && grid[r + 1][c] === v) return true;
      }
    }
    return false;
  }

  function move(dir) {
    if (paused || ended) return;
    const before = cloneGrid(grid);
    const beforeScore = score;
    let moved = false;
    let totalGain = 0;
    let maxMerged = 0;

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < SIZE; r++) {
        const raw = dir === 'left' ? grid[r].slice() : grid[r].slice().reverse();
        const { out, gained, maxMerged: mm } = slideLine(raw);
        const nextRow = dir === 'left' ? out : out.reverse();
        if (nextRow.some((v, i) => v !== grid[r][i])) moved = true;
        grid[r] = nextRow;
        totalGain += gained;
        maxMerged = Math.max(maxMerged, mm);
      }
    } else {
      for (let c = 0; c < SIZE; c++) {
        const col = [];
        for (let r = 0; r < SIZE; r++) col.push(grid[r][c]);
        const raw = dir === 'up' ? col : col.reverse();
        const { out, gained, maxMerged: mm } = slideLine(raw);
        const nextCol = dir === 'up' ? out : out.reverse();
        for (let r = 0; r < SIZE; r++) {
          if (nextCol[r] !== grid[r][c]) moved = true;
          grid[r][c] = nextCol[r];
        }
        totalGain += gained;
        maxMerged = Math.max(maxMerged, mm);
      }
    }

    if (!moved) return;
    prevState = { grid: before, score: beforeScore };
    score += totalGain;
    if (score > best) { best = score; save(BEST_KEY, best); }
    addRandomTile();

    if (maxMerged >= 2048 && !reached2048) {
      reached2048 = true;
      sfx.merge(2048);
    } else if (maxMerged > 0) {
      sfx.merge(maxMerged);
    } else {
      sfx.slide();
    }

    if (!hasMoves()) {
      ended = true;
      sfx.over();
      ui.overlay.hidden = false;
      ui.title.textContent = 'Game over';
      ui.text.textContent = `No more moves. Final score: ${score}.`;
      ui.button.textContent = 'Play again';
      ui.hint.textContent = 'Press R or Enter to play again';
    }
    render();
  }

  function undo() {
    if (!prevState || paused || ended) return;
    grid = cloneGrid(prevState.grid);
    score = prevState.score;
    prevState = null;
    render();
  }

  function togglePause() {
    if (ended) return;
    paused = !paused;
    ui.overlay.hidden = !paused;
    if (paused) {
      ui.title.textContent = 'Paused';
      ui.text.textContent = 'Board hidden while paused.';
      ui.button.textContent = 'Resume';
      ui.hint.textContent = 'Press Esc or P to resume, or R to restart';
    }
    render();
  }

  function newGame() {
    grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    score = 0;
    prevState = null;
    paused = false;
    ended = false;
    reached2048 = false;
    ui.overlay.hidden = true;
    addRandomTile();
    addRandomTile();
    render();
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (e.code === 'KeyZ') undo();
    else if (ended && e.code === 'Enter') newGame();
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') move('left');
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') move('right');
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') move('up');
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') move('down');
  });

  const autoPause = () => { if (!ended && !paused) togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); fn(); });
  }
  bindClick(ui.button, () => (ended ? newGame() : togglePause()));
  bindClick(ui.undo, undo);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, () => setMuted(!muted));

  setMuted(muted);
  newGame();
})();
