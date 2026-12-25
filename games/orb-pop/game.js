/* Orb Pop - original bubble shooter game. No external dependencies. */
(() => {
  'use strict';

  const W = 560;
  const H = 620;
  const R = 20;
  const ROW_H = R * Math.sqrt(3);
  const COLS = 13;
  const MAX_ROWS = 12;
  const DANGER_Y = 505;
  const SHOOTER_X = W / 2;
  const SHOOTER_Y = H - 54;
  const ORB_SPEED = 690;
  const COLORS = ['#d93b2b', '#166534', '#f5b82e', '#1d4ed8', '#6d28d9'];

  const BEST_KEY = 'orcaArcade.orbPop.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), shots: $('shots'),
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
    shoot: () => tone('triangle', 420, 620, 0.06, 0.09),
    pop: (n) => tone('sine', 520 + n * 40, 880 + n * 40, 0.11, 0.12),
    stick: () => tone('sine', 240, 190, 0.05, 0.07),
    over: () => tone('sawtooth', 220, 65, 0.35, 0.14),
    win: () => [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.16, 0.11, i * 0.08)),
  };

  let mode = 'start';
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let shotsTaken = 0;
  let aimAngle = -Math.PI / 2;
  let grid = [];
  let flying = null;
  let currentColor = 0;
  let nextColor = 1;
  let particles = [];
  const keys = { left: false, right: false };

  function rowCols(r) { return r % 2 === 0 ? COLS : COLS - 1; }
  function cellPos(r, c) {
    const offsetX = r % 2 === 0 ? 0 : R;
    return { x: R + 20 + offsetX + c * R * 2, y: R + 20 + r * ROW_H };
  }

  function neighbors(r, c) {
    const even = r % 2 === 0;
    const dirs = even
      ? [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]]
      : [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]];
    return dirs
      .map(([dr, dc]) => [r + dr, c + dc])
      .filter(([nr, nc]) => nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < rowCols(nr));
  }

  function remainingColors() {
    const set = new Set();
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c] !== null) set.add(grid[r][c]);
      }
    }
    return set.size ? [...set] : [0, 1, 2];
  }

  function pickColor() {
    const pool = remainingColors();
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function buildBoard() {
    grid = Array.from({ length: MAX_ROWS }, (_, r) => Array(rowCols(r)).fill(null));
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        grid[r][c] = Math.floor(Math.random() * COLORS.length);
      }
    }
    currentColor = pickColor();
    nextColor = pickColor();
  }

  function resetGame() {
    score = 0;
    shotsTaken = 0;
    aimAngle = -Math.PI / 2;
    flying = null;
    particles = [];
    buildBoard();
    updateHud();
  }

  function newGame() {
    resetGame();
    keys.left = keys.right = false;
    setMode('playing');
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') {
      showOverlay('Paused', 'Aim held steady.', 'Resume', 'Press Esc or P to resume, or R to restart');
    }
  }

  function showOverlay(title, text, btn, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = btn;
    ui.hint.textContent = hint;
  }

  function togglePause() {
    if (mode === 'playing') { keys.left = keys.right = false; setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function updateHud() {
    ui.score.textContent = String(score).padStart(6, '0');
    ui.best.textContent = String(best).padStart(6, '0');
    ui.shots.textContent = String(shotsTaken);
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

  function burst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 140;
      const life = 0.25 + Math.random() * 0.3;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color, size: 3 + Math.random() * 3 });
    }
  }

  function fire() {
    if (mode !== 'playing' || flying) return;
    flying = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx: Math.cos(aimAngle) * ORB_SPEED,
      vy: Math.sin(aimAngle) * ORB_SPEED,
      color: currentColor,
    };
    currentColor = nextColor;
    nextColor = pickColor();
    shotsTaken += 1;
    updateHud();
    sfx.shoot();
  }

  function findCluster(startR, startC, color) {
    const visited = new Set([`${startR},${startC}`]);
    const stack = [[startR, startC]];
    const cluster = [];
    while (stack.length) {
      const [r, c] = stack.pop();
      cluster.push([r, c]);
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!visited.has(key) && grid[nr][nc] === color) {
          visited.add(key);
          stack.push([nr, nc]);
        }
      }
    }
    return cluster;
  }

  function dropFloating() {
    const connected = new Set();
    const stack = [];
    for (let c = 0; c < rowCols(0); c++) {
      if (grid[0][c] !== null) {
        connected.add(`0,${c}`);
        stack.push([0, c]);
      }
    }
    while (stack.length) {
      const [r, c] = stack.pop();
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!connected.has(key) && grid[nr][nc] !== null) {
          connected.add(key);
          stack.push([nr, nc]);
        }
      }
    }
    let dropped = 0;
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c] !== null && !connected.has(`${r},${c}`)) {
          const pos = cellPos(r, c);
          burst(pos.x, pos.y, COLORS[grid[r][c]], 6);
          grid[r][c] = null;
          dropped += 1;
        }
      }
    }
    return dropped;
  }

  function snapFlying() {
    let bestCell = null;
    let bestDist = Infinity;
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c] !== null) continue;
        const p = cellPos(r, c);
        const d = Math.hypot(flying.x - p.x, flying.y - p.y);
        if (d < bestDist) { bestDist = d; bestCell = [r, c]; }
      }
    }
    const color = flying.color;
    flying = null;
    if (!bestCell) { endLose(); return; }

    const [sr, sc] = bestCell;
    grid[sr][sc] = color;

    const cluster = findCluster(sr, sc, color);
    if (cluster.length >= 3) {
      for (const [r, c] of cluster) {
        const p = cellPos(r, c);
        burst(p.x, p.y, COLORS[color], 7);
        grid[r][c] = null;
      }
      const dropped = dropFloating();
      addScore(cluster.length * 30 + dropped * 50);
      sfx.pop(cluster.length);
    } else {
      sfx.stick();
    }

    // Check clear or overflow
    let anyLeft = false;
    let lowestY = 0;
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c] !== null) {
          anyLeft = true;
          lowestY = Math.max(lowestY, cellPos(r, c).y + R);
        }
      }
    }
    if (!anyLeft) {
      setMode('gameover');
      sfx.win();
      showOverlay('Board cleared!', `Cleared in ${shotsTaken} shots. Score: ${score}.`, 'Play again', 'Press R or Enter to play again');
    } else if (lowestY >= DANGER_Y) {
      endLose();
    }
  }

  function endLose() {
    setMode('gameover');
    sfx.over();
    showOverlay('Game over', `Orbs crossed the danger line. Score: ${score}.`, 'Play again', 'Press R or Enter to play again');
  }

  function update(dt) {
    if (mode !== 'playing') return;

    if (keys.left) aimAngle = Math.max(-Math.PI + 0.18, aimAngle - 1.8 * dt);
    if (keys.right) aimAngle = Math.min(-0.18, aimAngle + 1.8 * dt);

    if (flying) {
      const sub = 3;
      for (let i = 0; i < sub && flying; i++) {
        flying.x += (flying.vx * dt) / sub;
        flying.y += (flying.vy * dt) / sub;

        if (flying.x - R < 16) { flying.x = 16 + R; flying.vx = Math.abs(flying.vx); }
        if (flying.x + R > W - 16) { flying.x = W - 16 - R; flying.vx = -Math.abs(flying.vx); }
        if (flying.y - R <= 16) { snapFlying(); break; }

        let collided = false;
        for (let r = 0; r < MAX_ROWS && !collided; r++) {
          for (let c = 0; c < rowCols(r); c++) {
            if (grid[r][c] === null) continue;
            const p = cellPos(r, c);
            if (Math.hypot(flying.x - p.x, flying.y - p.y) < R * 1.9) {
              snapFlying();
              collided = true;
              break;
            }
          }
        }
      }
    }

    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
  }

  function drawOrb(x, y, colorIdx) {
    const color = COLORS[colorIdx];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, R - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x - 6, y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    // Side rails
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, W - 32, H - 32);

    // Danger line
    ctx.strokeStyle = '#d93b2b';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(18, DANGER_Y);
    ctx.lineTo(W - 18, DANGER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Grid orbs
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c] === null) continue;
        const p = cellPos(r, c);
        drawOrb(p.x, p.y, grid[r][c]);
      }
    }

    // Aim dotted line with one wall bounce preview
    if (mode === 'playing' && !flying) {
      let x = SHOOTER_X;
      let y = SHOOTER_Y;
      let dx = Math.cos(aimAngle);
      let dy = Math.sin(aimAngle);
      ctx.fillStyle = '#141414';
      for (let i = 0; i < 24; i++) {
        x += dx * 18;
        y += dy * 18;
        if (x < 16 + R) { x = 16 + R + (16 + R - x); dx = -dx; }
        if (x > W - 16 - R) { x = W - 16 - R - (x - (W - 16 - R)); dx = -dx; }
        if (y < 24) break;
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shooter orbs
    drawOrb(SHOOTER_X, SHOOTER_Y, currentColor);
    ctx.fillStyle = '#141414';
    ctx.font = '700 11px ui-monospace, Consolas, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NEXT', SHOOTER_X - 78, SHOOTER_Y + 30);
    drawOrb(SHOOTER_X - 78, SHOOTER_Y, nextColor);

    if (flying) drawOrb(flying.x, flying.y, flying.color);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = '#141414';
      ctx.fillRect(p.x - p.size / 2 - 1, p.y - p.size / 2 - 1, p.size + 2, p.size + 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function aimAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const ang = Math.atan2(y - SHOOTER_Y, x - SHOOTER_X);
    aimAngle = Math.max(-Math.PI + 0.18, Math.min(-0.18, ang < 0 ? ang : (x < SHOOTER_X ? -Math.PI + 0.18 : -0.18)));
  }

  canvas.addEventListener('pointermove', (e) => { if (mode === 'playing') aimAt(e.clientX, e.clientY); });
  canvas.addEventListener('pointerdown', (e) => { unlockAudio(); if (mode === 'playing') { aimAt(e.clientX, e.clientY); fire(); } });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing') {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
      if (e.code === 'Space') fire();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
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
