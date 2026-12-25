/* Lane Hop - original lane-crossing arcade game. No external dependencies. */
(() => {
  'use strict';

  const CELL = 45;
  const COLS = 16;
  const ROWS = 13; // 0=goal, 1..5=river, 6=median, 7..11=road, 12=start
  const W = COLS * CELL;
  const H = ROWS * CELL;
  const BEST_KEY = 'orcaArcade.laneHop.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), stage: $('stage'), lives: $('lives'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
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
    hop: () => tone('triangle', 320, 560, 0.06, 0.08),
    goal: () => [440, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.14, 0.11, i * 0.06)),
    hit: () => tone('sawtooth', 200, 55, 0.3, 0.14),
  };

  let mode = 'start';
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let stage = 1;
  let lives = 3;
  let highestRow = ROWS - 1;
  let player = { x: (COLS / 2 - 0.5) * CELL, y: (ROWS - 1) * CELL, row: ROWS - 1 };
  let lanes = [];

  function buildLanes() {
    const mult = 1 + Math.min(stage - 1, 7) * 0.14;
    const makeItems = (count, w, gap, offset) =>
      Array.from({ length: count }, (_, i) => ({ x: (i * (w + gap) + offset) % (W + w + gap) - w, w }));

    lanes = [
      // River logs (rows 1..5)
      { row: 1, kind: 'river', speed: 85 * mult, color: '#d97706', items: makeItems(3, 130, 140, 0) },
      { row: 2, kind: 'river', speed: -105 * mult, color: '#b45309', items: makeItems(3, 110, 155, 70) },
      { row: 3, kind: 'river', speed: 120 * mult, color: '#d97706', items: makeItems(2, 175, 220, 20) },
      { row: 4, kind: 'river', speed: -78 * mult, color: '#b45309', items: makeItems(3, 125, 145, 90) },
      { row: 5, kind: 'river', speed: 95 * mult, color: '#d97706', items: makeItems(3, 115, 150, 40) },
      // Road vehicles (rows 7..11)
      { row: 7, kind: 'road', speed: -155 * mult, color: '#d93b2b', items: makeItems(3, 72, 200, 10) },
      { row: 8, kind: 'road', speed: 190 * mult, color: '#166534', items: makeItems(2, 86, 300, 80) },
      { row: 9, kind: 'road', speed: -120 * mult, color: '#1d4ed8', items: makeItems(3, 66, 210, 140) },
      { row: 10, kind: 'road', speed: 145 * mult, color: '#6d28d9', items: makeItems(3, 64, 215, 40) },
      { row: 11, kind: 'road', speed: -105 * mult, color: '#d93b2b', items: makeItems(3, 76, 195, 110) },
    ];
  }

  function resetPlayer() {
    player.row = ROWS - 1;
    player.x = (COLS / 2 - 0.5) * CELL;
    player.y = player.row * CELL;
    highestRow = ROWS - 1;
  }

  function resetGame() {
    score = 0;
    stage = 1;
    lives = 3;
    buildLanes();
    resetPlayer();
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
      showOverlay('Paused', 'Traffic and river paused.', 'Resume', 'Press Esc or P to resume, or R to restart');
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
    ui.stage.textContent = String(stage);
    ui.lives.textContent = String(lives);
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

  function loseLife() {
    lives -= 1;
    sfx.hit();
    updateHud();
    if (lives <= 0) {
      setMode('gameover');
      const note = score > 0 && score === best ? ' New best score.' : '';
      showOverlay('Game over', `Reached stage ${stage} with score ${score}.${note}`, 'Play again', 'Press R or Enter to play again');
      return;
    }
    resetPlayer();
  }

  function hop(dx, dy) {
    if (mode !== 'playing') return;
    const nextRow = Math.max(0, Math.min(ROWS - 1, player.row + dy));
    const nextX = Math.max(0, Math.min(W - CELL, player.x + dx * CELL));
    if (nextRow === player.row && nextX === player.x) return;
    player.row = nextRow;
    player.x = nextX;
    player.y = nextRow * CELL;
    sfx.hop();
    if (player.row < highestRow) {
      highestRow = player.row;
      addScore(10);
    }
    if (player.row === 0) {
      sfx.goal();
      addScore(150);
      stage += 1;
      buildLanes();
      resetPlayer();
      updateHud();
    }
  }

  function update(dt) {
    if (mode !== 'playing') return;

    let onLog = false;
    for (const lane of lanes) {
      for (const item of lane.items) {
        item.x += lane.speed * dt;
        if (lane.speed > 0 && item.x > W + 40) item.x = -item.w - 40;
        if (lane.speed < 0 && item.x + item.w < -40) item.x = W + 40;
      }

      if (player.row === lane.row) {
        const px1 = player.x + 8;
        const px2 = player.x + CELL - 8;
        for (const item of lane.items) {
          if (px2 > item.x && px1 < item.x + item.w) {
            if (lane.kind === 'road') {
              loseLife();
              return;
            }
            onLog = true;
            player.x += lane.speed * dt;
            break;
          }
        }
        if (lane.kind === 'river' && (!onLog || player.x < -10 || player.x + CELL > W + 10)) {
          loseLife();
          return;
        }
      }
    }
  }

  function render() {
    // Zones
    ctx.fillStyle = '#84a955';
    ctx.fillRect(0, 0, W, CELL); // goal row
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, CELL, W, CELL * 5); // river
    ctx.fillStyle = '#a3b86c';
    ctx.fillRect(0, CELL * 6, W, CELL); // median
    ctx.fillStyle = '#d8d2c5';
    ctx.fillRect(0, CELL * 7, W, CELL * 5); // road
    ctx.fillStyle = '#a3b86c';
    ctx.fillRect(0, CELL * 12, W, CELL); // start

    // Ink edges between zones
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;
    for (const r of [1, 6, 7, 12]) {
      ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(W, r * CELL); ctx.stroke();
    }

    // Road lane dividers
    ctx.setLineDash([14, 16]);
    for (let r = 8; r <= 11; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(W, r * CELL); ctx.stroke();
    }
    ctx.setLineDash([]);

    // Goal markers
    ctx.fillStyle = '#166534';
    for (let c = 1; c < COLS; c += 3) {
      ctx.fillRect(c * CELL + 6, 6, CELL * 2 - 12, CELL - 12);
      ctx.strokeRect(c * CELL + 7, 7, CELL * 2 - 14, CELL - 14);
    }

    // Logs and vehicles
    for (const lane of lanes) {
      for (const item of lane.items) {
        const y = lane.row * CELL + (lane.kind === 'river' ? 7 : 8);
        const h = CELL - (lane.kind === 'river' ? 14 : 16);
        ctx.fillStyle = lane.color;
        ctx.fillRect(item.x, y, item.w, h);
        ctx.strokeRect(item.x + 1, y + 1, item.w - 2, h - 2);
        if (lane.kind === 'road') {
          ctx.fillStyle = '#fffdf8';
          const wx = lane.speed > 0 ? item.x + item.w - 16 : item.x + 8;
          ctx.fillRect(wx, y + 4, 8, h - 8);
        }
      }
    }

    // Player hopper
    const cx = player.x + CELL / 2;
    const cy = player.y + CELL / 2;
    ctx.fillStyle = '#f5b82e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 5, 3, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy - 5, 3, 0, Math.PI * 2);
    ctx.fill();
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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') hop(-1, 0);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') hop(1, 0);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') hop(0, -1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') hop(0, 1);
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

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  setMuted(muted);
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
