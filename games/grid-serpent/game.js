/* Grid Serpent - original snake game. No external dependencies. */
(() => {
  'use strict';

  const COLS = 24;
  const ROWS = 18;
  const CELL = 30;
  const W = COLS * CELL;
  const H = ROWS * CELL;
  const BEST_KEY = 'orcaArcade.gridSerpent.best';
  const MUTE_KEY = 'orcaArcade.muted';
  const WRAP_KEY = 'orcaArcade.gridSerpent.wrap';

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), length: $('length'),
    wrap: $('wrapBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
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
    eat: () => tone('triangle', 520, 860, 0.09, 0.12),
    bonus: () => [587, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.11, 0.12, i * 0.05)),
    turn: () => tone('sine', 240, 260, 0.03, 0.04),
    over: () => tone('sawtooth', 260, 70, 0.35, 0.14),
  };

  let mode = 'start';
  let wrapWalls = load(WRAP_KEY) === '1';
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let snake = [];
  let dir = { x: 1, y: 0 };
  let turnQueue = [];
  let food = null;
  let bonus = null;
  let bonusTimer = 0;
  let accumulator = 0;
  let clock = 0;

  function stepInterval() {
    const eaten = Math.max(0, snake.length - 3);
    return Math.max(0.062, 0.145 - eaten * 0.003);
  }

  function occupied(x, y) {
    if (snake.some((s) => s.x === x && s.y === y)) return true;
    if (food && food.x === x && food.y === y) return true;
    if (bonus && bonus.x === x && bonus.y === y) return true;
    return false;
  }

  function randomFreeCell() {
    const free = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!occupied(x, y)) free.push({ x, y });
      }
    }
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function resetGame() {
    score = 0;
    snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
    dir = { x: 1, y: 0 };
    turnQueue = [];
    bonus = null;
    bonusTimer = 0;
    accumulator = 0;
    food = randomFreeCell();
    updateHud();
  }

  function newGame() {
    resetGame();
    setMode('playing');
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') {
      showOverlay('Paused', 'Serpent coiled safely.', 'Resume', 'Press Esc or P to resume, or R to restart');
    }
  }

  function showOverlay(title, text, btn, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = btn;
    ui.hint.textContent = hint;
  }

  function togglePause() {
    if (mode === 'playing') setMode('paused');
    else if (mode === 'paused') setMode('playing');
  }

  function updateHud() {
    ui.score.textContent = String(score).padStart(6, '0');
    ui.best.textContent = String(best).padStart(6, '0');
    ui.length.textContent = String(snake.length);
  }

  function addScore(pts) {
    score += pts;
    if (score > best) { best = score; save(BEST_KEY, best); }
    updateHud();
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function setWrap(val) {
    wrapWalls = val;
    save(WRAP_KEY, wrapWalls ? '1' : '0');
    ui.wrap.textContent = wrapWalls ? 'Walls: wrap' : 'Walls: solid';
    ui.wrap.setAttribute('aria-pressed', String(wrapWalls));
  }

  function queueDir(nx, ny) {
    const last = turnQueue.length ? turnQueue[turnQueue.length - 1] : dir;
    if (nx === -last.x && ny === -last.y) return;
    if (nx === last.x && ny === last.y) return;
    if (turnQueue.length < 2) {
      turnQueue.push({ x: nx, y: ny });
      sfx.turn();
    }
  }

  function gameOver(reason) {
    setMode('gameover');
    sfx.over();
    const note = score > 0 && score === best ? ' New best score.' : '';
    showOverlay('Game over', `${reason} Score ${score}, length ${snake.length}.${note}`, 'Play again', 'Press R or Enter to play again');
  }

  function step() {
    if (turnQueue.length) dir = turnQueue.shift();

    let hx = snake[0].x + dir.x;
    let hy = snake[0].y + dir.y;
    if (wrapWalls) {
      hx = (hx + COLS) % COLS;
      hy = (hy + ROWS) % ROWS;
    } else if (hx < 0 || hx >= COLS || hy < 0 || hy >= ROWS) {
      gameOver('Hit the barrier wall.');
      return;
    }

    const willEat = food && hx === food.x && hy === food.y;
    const willBonus = bonus && hx === bonus.x && hy === bonus.y;
    const bodyCheck = willEat || willBonus ? snake : snake.slice(0, -1);
    if (bodyCheck.some((s) => s.x === hx && s.y === hy)) {
      gameOver('Ran into your own tail.');
      return;
    }

    snake.unshift({ x: hx, y: hy });
    if (willEat) {
      addScore(10);
      sfx.eat();
      food = randomFreeCell();
      if (!bonus && snake.length % 6 === 0) {
        bonus = randomFreeCell();
        bonusTimer = 6.5;
      }
      if (!food) {
        setMode('gameover');
        showOverlay('Grid cleared!', `Perfect run! Final score ${score}.`, 'Play again', 'Press R or Enter to play again');
      }
    } else if (willBonus) {
      addScore(50);
      sfx.bonus();
      bonus = null;
      bonusTimer = 0;
    } else {
      snake.pop();
    }
    updateHud();
  }

  function update(dt) {
    if (mode !== 'playing') return;
    clock += dt;
    if (bonus) {
      bonusTimer -= dt;
      if (bonusTimer <= 0) bonus = null;
    }
    accumulator += dt;
    const interval = stepInterval();
    while (accumulator >= interval && mode === 'playing') {
      accumulator -= interval;
      step();
    }
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, H); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(W, y * CELL); ctx.stroke();
    }

    // Wall accent
    ctx.strokeStyle = wrapWalls ? '#166534' : '#d93b2b';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

    // Ink outline shared by every piece
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;

    // Food shard
    if (food) {
      const cx = food.x * CELL + CELL / 2;
      const cy = food.y * CELL + CELL / 2;
      const r = 8 + Math.sin(clock * 7) * 1.5;
      ctx.fillStyle = '#d93b2b';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Bonus golden core
    if (bonus) {
      const cx = bonus.x * CELL + CELL / 2;
      const cy = bonus.y * CELL + CELL / 2;
      const pulse = 9 + Math.sin(clock * 14) * 2;
      ctx.fillStyle = '#f5b82e';
      ctx.beginPath();
      ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#141414';
      ctx.font = '700 10px ui-monospace, Consolas, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.ceil(bonusTimer)), cx, cy + 0.5);
    }

    // Snake
    snake.forEach((seg, i) => {
      const pad = i === 0 ? 2 : 3;
      ctx.fillStyle = i === 0 ? '#f5b82e' : '#166534';
      ctx.fillRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2);
      ctx.strokeRect(seg.x * CELL + pad + 1, seg.y * CELL + pad + 1, CELL - pad * 2 - 2, CELL - pad * 2 - 2);
    });
  }

  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing') {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') queueDir(-1, 0);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') queueDir(1, 0);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') queueDir(0, -1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') queueDir(0, 1);
    }
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('resize', resize);

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); fn(); });
  }
  bindClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, () => setMuted(!muted));
  bindClick(ui.wrap, () => setWrap(!wrapWalls));

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  setWrap(wrapWalls);
  setMuted(muted);
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
