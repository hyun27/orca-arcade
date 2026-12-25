/* Dot Runner - original maze-chase game. No external dependencies. */
(() => {
  'use strict';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120;
  const BEST_KEY = 'orcaArcade.dotRunner.best';
  const MUTE_KEY = 'orcaArcade.muted';

  // Left half plus the centre column; the right half is mirrored from it.
  // '#' wall, '.' dot, 'o' power orb, '-' den door, ' ' open floor without a dot.
  const HALF = [
    '###############',
    '#.....#........',
    '#.###.#.###.###',
    '#o#.......#....',
    '#.#.###.#.#.###',
    '#...#...#......',
    '###.#.###.#####',
    '#.....#........',
    '#.#.###.#.####-',
    '#.#...#.#.#    ',
    '#.###.#.#.#    ',
    ' .......#.#    ',
    '###.#.###.#####',
    '#...#..........',
    '#.###.###.#.###',
    '#.....#...#... ',
    '#.#.###.###.###',
    '#o#...#.....#..',
    '#.###.###.###.#',
    '#..............',
    '###############',
  ];
  const MAZE = HALF.map((row) => row + [...row.slice(0, -1)].reverse().join(''));
  const ROWS = MAZE.length;
  const COLS = MAZE[0].length;
  const TILE = 26;
  const OX = (W - COLS * TILE) / 2;
  const OY = (H - ROWS * TILE) / 2;

  const DIRS = { up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, down: { x: 0, y: 1 }, right: { x: 1, y: 0 } };
  const DIR_LIST = Object.values(DIRS);
  const KEY_DIR = {
    ArrowUp: DIRS.up, KeyW: DIRS.up, ArrowLeft: DIRS.left, KeyA: DIRS.left,
    ArrowDown: DIRS.down, KeyS: DIRS.down, ArrowRight: DIRS.right, KeyD: DIRS.right,
  };
  const START = { c: 14, r: 15 };
  const GATE = { c: 14, r: 7 }; // corridor tile just above the den door
  const DEN = { x: 14, y: 10 };

  const TURN_BUFFER = 0.4; // seconds a tapped turn is remembered
  const LATE_TURN = 0.35; // tiles past a junction where a turn still counts
  const PLAYER_SPEED = 7.4; // tiles per second

  // Each chaser picks targets differently; see chooseTarget().
  const CHASERS = [
    { ai: 'hunter', color: '#d93b2b', denX: 14, release: 0, corner: { c: 27, r: 1 } },
    { ai: 'ambusher', color: '#6d28d9', denX: 12, release: 2, corner: { c: 1, r: 1 } },
    { ai: 'flanker', color: '#166534', denX: 16, release: 5, corner: { c: 27, r: 19 } },
    { ai: 'drifter', color: '#141414', denX: 14, release: 9, corner: { c: 1, r: 19 } },
  ];

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), stage: $('level'), lives: $('lives'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'),
    button: $('overlayBtn'), hint: $('overlayHint'),
  };

  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, val) { try { localStorage.setItem(key, String(val)); } catch { /* storage unavailable */ } }

  // Web Audio: every effect is a short synthesized tone.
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
    dot: () => { blip = !blip; tone('triangle', blip ? 420 : 520, blip ? 520 : 420, 0.05, 0.06); },
    orb: () => [220, 330, 495].forEach((f, i) => tone('sine', f, f * 1.5, 0.14, 0.12, i * 0.07)),
    capture: () => tone('square', 300, 1200, 0.22, 0.07),
    caught: () => tone('sawtooth', 420, 45, 0.8, 0.14),
    clear: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.16, 0.11, i * 0.1)),
  };

  let blip = false;
  let mode = 'start'; // start | playing | paused | gameover
  let phase = 'ready'; // ready | run | dying | clear
  let phaseTime = 0;
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let startBest = best;
  let stage = 1;
  let lives = 3;
  let clock = 0;
  let runTime = 0;
  let freeze = 0;
  let fright = 0;
  let chain = 0;
  let dots = new Map();
  let player = null;
  let chasers = [];
  let particles = [];
  let popups = [];
  let held = [];
  let want = null;
  let wantTime = 0;

  // Maze helpers
  const wrapCol = (c) => (c + COLS) % COLS;
  const keyOf = (c, r) => r * COLS + c;
  function isOpen(c, r) {
    const ch = r >= 0 && r < ROWS ? MAZE[r][wrapCol(c)] : '#';
    return ch !== '#' && ch !== '-';
  }
  const canGo = (e, d) => isOpen(e.c + d.x, e.r + d.y);
  const isReverse = (a, b) => a.x === -b.x && a.y === -b.y;
  const toX = (x) => OX + (x + 0.5) * TILE;
  const toY = (y) => OY + (y + 0.5) * TILE;

  // Steps from every corridor tile to the den gate, used by captured chasers.
  const gateSteps = new Map([[keyOf(GATE.c, GATE.r), 0]]);
  for (const queue = [GATE]; queue.length;) {
    const at = queue.shift();
    for (const d of DIR_LIST) {
      const c = wrapCol(at.c + d.x);
      const r = at.r + d.y;
      if (!isOpen(c, r) || gateSteps.has(keyOf(c, r))) continue;
      gateSteps.set(keyOf(c, r), gateSteps.get(keyOf(at.c, at.r)) + 1);
      queue.push({ c, r });
    }
  }

  const wallFill = new Path2D();
  const wallEdge = new Path2D();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (MAZE[r][c] !== '#') continue;
      const x = OX + c * TILE;
      const y = OY + r * TILE;
      const solid = (cc, rr) => cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS || MAZE[rr][cc] === '#';
      wallFill.rect(x, y, TILE, TILE);
      const line = (x1, y1, x2, y2) => { wallEdge.moveTo(x1, y1); wallEdge.lineTo(x2, y2); };
      if (!solid(c, r - 1)) line(x, y, x + TILE, y);
      if (!solid(c, r + 1)) line(x, y + TILE, x + TILE, y + TILE);
      if (!solid(c - 1, r)) line(x, y, x, y + TILE);
      if (!solid(c + 1, r)) line(x + TILE, y, x + TILE, y + TILE);
    }
  }

  // Movers sit on tile (c, r) and are `t` of the way to the next tile along `dir`.
  function place(e) {
    e.x = e.c + (e.dir ? e.dir.x * e.t : 0);
    e.y = e.r + (e.dir ? e.dir.y * e.t : 0);
  }

  function reverse(e) {
    if (!e.dir) return;
    if (e.t > 0) {
      e.c = wrapCol(e.c + e.dir.x);
      e.r += e.dir.y;
      e.t = 1 - e.t;
    }
    e.dir = { x: -e.dir.x, y: -e.dir.y };
  }

  // `atCentre` picks e.dir (null to stop) each time a tile centre is reached.
  function advance(e, dist, atCentre) {
    let left = dist;
    while (left > 0) {
      if (e.t === 0) {
        atCentre(e);
        if (!e.dir) break;
      }
      const go = Math.min(left, 1 - e.t);
      e.t += go;
      left -= go;
      if (e.t >= 1 - 1e-9) {
        e.c = wrapCol(e.c + e.dir.x);
        e.r += e.dir.y;
        e.t = 0;
        if (e.arrive && e.arrive(e)) break;
      }
    }
    place(e);
  }

  // Setup
  function fillDots() {
    dots = new Map();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAZE[r][c] === '.' || MAZE[r][c] === 'o') dots.set(keyOf(c, r), MAZE[r][c]);
      }
    }
  }

  function placeActors() {
    player = { c: START.c, r: START.r, x: START.c, y: START.r, t: 0, dir: null, face: DIRS.left, ox: 0, oy: 0, arrive: eat };
    chasers = CHASERS.map((def, i) => ({
      ...def,
      state: i === 0 ? 'roam' : 'den', // den | leave | roam | captured | enter
      c: GATE.c, r: GATE.r, t: 0, dir: i === 0 ? DIRS.left : null,
      x: i === 0 ? GATE.c : def.denX, y: i === 0 ? GATE.r : DEN.y,
      scared: false,
    }));
    runTime = 0;
    fright = 0;
    freeze = 0;
    clearInput();
    phase = 'ready';
    phaseTime = 1.3;
  }

  function resetGame() {
    score = 0;
    startBest = best;
    stage = 1;
    lives = 3;
    particles = [];
    popups = [];
    fillDots();
    placeActors();
    updateHud();
  }

  function newGame() {
    resetGame();
    setMode('playing');
  }

  // Input: the latest held direction wins, and taps stay buffered for a moment.
  function clearInput() {
    held = [];
    want = null;
    wantTime = 0;
  }
  function pressKey(code) {
    const d = KEY_DIR[code];
    if (!d) return;
    held = held.filter((k) => k !== code);
    held.push(code);
    want = d;
    wantTime = TURN_BUFFER;
  }
  function releaseKey(code) {
    held = held.filter((k) => k !== code);
  }

  // Player
  function steerPlayer(e) {
    if (want && canGo(e, want)) e.dir = want;
    else if (e.dir && !canGo(e, e.dir)) e.dir = null;
    if (e.dir) e.face = e.dir;
  }

  function eat(e) {
    const key = keyOf(e.c, e.r);
    const kind = dots.get(key);
    if (!kind) return false;
    dots.delete(key);
    if (kind === 'o') {
      addScore(50);
      sfx.orb();
      startFright();
    } else {
      addScore(10);
      sfx.dot();
    }
    if (dots.size === 0) {
      phase = 'clear';
      phaseTime = 1.6;
      sfx.clear();
      return true;
    }
    return false;
  }

  function updatePlayer(dt) {
    // A held key keeps its turn alive; a released one expires, then any other held key takes over.
    if (held.some((k) => KEY_DIR[k] === want)) wantTime = TURN_BUFFER;
    else if (want) {
      wantTime -= dt;
      if (wantTime <= 0) {
        want = held.length ? KEY_DIR[held[held.length - 1]] : null;
        wantTime = TURN_BUFFER;
      }
    }

    if (want && player.dir && player.t > 0 && want !== player.dir) {
      if (isReverse(want, player.dir)) {
        reverse(player);
      } else if (player.t < LATE_TURN && canGo(player, want)) {
        // Just missed the junction: take it anyway and ease the sprite across.
        player.ox += player.dir.x * player.t - want.x * player.t;
        player.oy += player.dir.y * player.t - want.y * player.t;
        player.dir = want;
      }
      player.face = player.dir;
    }
    const ease = Math.exp(-18 * dt);
    player.ox *= ease;
    player.oy *= ease;
    advance(player, PLAYER_SPEED * dt, steerPlayer);
  }

  // Chasers
  function startFright() {
    fright = Math.max(2.5, 7.5 - stage * 0.5);
    chain = 0;
    for (const ch of chasers) {
      if (ch.state === 'captured' || ch.state === 'enter') continue;
      ch.scared = true;
      if (ch.state === 'roam') reverse(ch);
    }
  }

  // The pack alternates between short retreats to the corners and long hunts.
  const isScatter = () => runTime % 25 < Math.max(2, 6 - stage * 0.5);

  const gap = (a, b) => {
    const dx = Math.abs(a.x - b.x);
    return Math.hypot(Math.min(dx, COLS - dx), a.y - b.y);
  };

  function chooseTarget(ch) {
    if (isScatter()) return ch.corner;
    const p = { c: player.c, r: player.r };
    if (ch.ai === 'ambusher') return { c: p.c + player.face.x * 5, r: p.r + player.face.y * 5 };
    if (ch.ai === 'flanker') { // come in from the side opposite the hunter
      const hunter = chasers[0];
      return { c: 2 * p.c - hunter.c, r: 2 * p.r - hunter.r };
    }
    if (ch.ai === 'drifter') { // wanders, and shies away when it gets close
      if (gap(ch, player) < 6) return ch.corner;
      return Math.random() < 0.5 ? null : p;
    }
    return p;
  }

  function steerChaser(ch) {
    if (ch.state === 'captured') {
      const steps = (d) => gateSteps.get(keyOf(wrapCol(ch.c + d.x), ch.r + d.y));
      ch.dir = DIR_LIST.filter((d) => canGo(ch, d)).reduce((a, b) => (steps(b) < steps(a) ? b : a));
      return;
    }
    let options = DIR_LIST.filter((d) => canGo(ch, d) && !(ch.dir && isReverse(d, ch.dir)));
    if (!options.length) options = DIR_LIST.filter((d) => canGo(ch, d));
    const target = ch.scared ? null : chooseTarget(ch);
    if (!target) {
      ch.dir = options[Math.floor(Math.random() * options.length)];
      return;
    }
    const cost = (d) => (ch.c + d.x - target.c) ** 2 + (ch.r + d.y - target.r) ** 2;
    ch.dir = options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  }

  function chaserSpeed(ch) {
    if (ch.state === 'captured') return 14;
    if (ch.scared) return 4.2;
    const base = Math.min(7.9, 6.1 + stage * 0.25);
    const inTunnel = ch.r === 11 && (ch.c < 3 || ch.c > COLS - 4);
    return inTunnel ? base * 0.6 : base;
  }

  // Straight-line movement inside the den; returns true on arrival.
  function glide(ch, x, y, dist) {
    const dx = x - ch.x;
    const dy = y - ch.y;
    const d = Math.hypot(dx, dy);
    if (d <= dist) { ch.x = x; ch.y = y; return true; }
    ch.x += (dx / d) * dist;
    ch.y += (dy / d) * dist;
    return false;
  }

  function updateChaser(ch, dt) {
    if (ch.state === 'den') {
      ch.y = DEN.y + Math.sin(clock * 5 + ch.denX) * 0.25;
      if (runTime >= ch.release) ch.state = 'leave';
    } else if (ch.state === 'leave') {
      if (Math.abs(ch.x - DEN.x) > 0.001) glide(ch, DEN.x, DEN.y, 4 * dt);
      else if (glide(ch, GATE.c, GATE.r, 4 * dt)) {
        ch.state = 'roam';
        ch.c = GATE.c;
        ch.r = GATE.r;
        ch.t = 0;
        ch.dir = null;
      }
    } else if (ch.state === 'enter') {
      if (glide(ch, DEN.x, DEN.y, 9 * dt)) ch.state = 'leave';
    } else {
      advance(ch, chaserSpeed(ch) * dt, steerChaser);
    }
  }

  // Captured chasers stop at the gate and drop into the den.
  function chaserArrive(ch) {
    if (ch.state !== 'captured' || ch.c !== GATE.c || ch.r !== GATE.r) return false;
    ch.state = 'enter';
    ch.dir = null;
    return true;
  }

  function touchChasers() {
    for (const ch of chasers) {
      if (ch.state === 'captured' || ch.state === 'enter' || ch.state === 'den') continue;
      if (gap(ch, player) > 0.7) continue;
      if (ch.scared) {
        chain += 1;
        const pts = 100 * 2 ** chain;
        addScore(pts);
        ch.scared = false;
        popups.push({ x: toX(ch.x), y: toY(ch.y), text: String(pts), life: 0.9 });
        burst(toX(ch.x), toY(ch.y), '#1d4ed8', 14);
        sfx.capture();
        freeze = 0.25;
        if (ch.state === 'roam') {
          ch.state = 'captured';
          ch.arrive = chaserArrive;
          if (ch.t === 0 && chaserArrive(ch)) continue;
        } else {
          ch.state = 'enter';
        }
      } else {
        lives -= 1;
        updateHud();
        phase = 'dying';
        phaseTime = 1.2;
        burst(toX(player.x), toY(player.y), '#d93b2b', 26);
        sfx.caught();
        return;
      }
    }
  }

  function update(dt) {
    if (mode !== 'playing') return;
    clock += dt;
    updateParticles(dt);
    for (const p of popups) { p.life -= dt; p.y -= 22 * dt; }
    popups = popups.filter((p) => p.life > 0);

    if (phase !== 'run') {
      phaseTime -= dt;
      if (phaseTime > 0) return;
      if (phase === 'ready') phase = 'run';
      else if (phase === 'clear') {
        stage += 1;
        fillDots();
        placeActors();
        updateHud();
      } else if (lives <= 0) gameOver();
      else placeActors();
      return;
    }
    if (freeze > 0) { freeze -= dt; return; }

    if (fright > 0) {
      fright -= dt;
      if (fright <= 0) for (const ch of chasers) ch.scared = false;
    } else {
      runTime += dt;
    }
    updatePlayer(dt);
    if (phase !== 'run') return;
    for (const ch of chasers) updateChaser(ch, dt);
    touchChasers();
  }

  // Modes, HUD and overlay
  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') {
      showOverlay('Paused', 'The maze is holding still.', 'Resume', 'Press Esc or P to resume, or R to restart');
    }
  }

  function showOverlay(title, text, btn, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = btn;
    ui.hint.textContent = hint;
  }

  function gameOver() {
    setMode('gameover');
    const note = score > startBest ? ' New best score.' : '';
    showOverlay('Game over', `You scored ${score} and reached level ${stage}.${note}`, 'Play again', 'Press R or Enter to play again');
  }

  function togglePause() {
    if (mode === 'playing') { clearInput(); setMode('paused'); }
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

  function showMuted() {
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    showMuted();
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 150;
      const life = 0.25 + Math.random() * 0.35;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color, size: 2 + Math.random() * 3 });
    }
  }

  function updateParticles(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  // Rendering
  // Draws at a tile position, repeating across the side tunnel when needed.
  function drawWrapped(x, y, draw) {
    const spots = [x];
    if (x < 0.5) spots.push(x + COLS);
    if (x > COLS - 1.5) spots.push(x - COLS);
    for (const sx of spots) {
      ctx.save();
      ctx.translate(toX(sx), toY(y));
      draw();
      ctx.restore();
    }
  }

  function drawPlayer() {
    let size = 1;
    if (phase === 'dying') size = Math.max(0, phaseTime / 1.2 - 0.25);
    if (mode === 'gameover' || size <= 0) return;
    drawWrapped(player.x + player.ox, player.y + player.oy, () => {
      ctx.rotate(Math.atan2(player.face.y, player.face.x) + (1 - size) * 9);
      ctx.scale(size, size);
      const stride = player.dir && phase === 'run' ? Math.sin(clock * 22) * 3 : 0;
      ctx.fillStyle = '#141414';
      ctx.fillRect(-7 + stride, -12, 7, 4);
      ctx.fillRect(-7 - stride, 8, 7, 4);
      ctx.fillStyle = '#f5b82e';
      ctx.beginPath();
      ctx.roundRect(-10, -9, 20, 18, 6);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#141414';
      ctx.stroke();
      ctx.fillStyle = '#141414';
      ctx.fillRect(2, -6, 5, 12);
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(3, -5, 3, 10);
    });
  }

  const SHAPES = {
    hunter: [[0, -12], [12, 9], [-12, 9]],
    ambusher: [[0, -12], [12, 0], [0, 12], [-12, 0]],
    flanker: [[-6, -11], [6, -11], [12, 0], [6, 11], [-6, 11], [-12, 0]],
    drifter: [[-10, -10], [10, -10], [10, 10], [-10, 10]],
  };

  function drawChaser(ch) {
    const gone = ch.state === 'captured' || ch.state === 'enter';
    drawWrapped(ch.x, ch.y, () => {
      if (!gone) {
        const flash = ch.scared && fright < 2 && Math.floor(fright * 7) % 2 === 0;
        ctx.fillStyle = ch.scared ? (flash ? '#fffdf8' : '#1d4ed8') : ch.color;
        ctx.beginPath();
        for (const [x, y] of SHAPES[ch.ai]) ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fill();
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#141414';
        ctx.stroke();
      }
      const look = ch.dir || DIRS.up;
      for (const side of [-4, 4]) {
        ctx.fillStyle = '#fffdf8';
        ctx.fillRect(side - 3, -2, 6, 7);
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#141414';
        ctx.strokeRect(side - 3, -2, 6, 7);
        ctx.fillStyle = '#141414';
        ctx.fillRect(side - 1.5 + look.x * 1.5, look.y * 1.5, 3, 3);
      }
    });
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.rect(OX, OY, COLS * TILE, ROWS * TILE);
    ctx.clip();

    ctx.fillStyle = '#d3defa';
    ctx.fill(wallFill);
    const blink = phase === 'clear' && Math.floor(phaseTime * 6) % 2 === 0;
    ctx.strokeStyle = blink ? '#d93b2b' : '#1d4ed8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke(wallEdge);
    ctx.fillStyle = '#166534';
    ctx.fillRect(toX(14) - TILE / 2, toY(8) - 2, TILE, 4);

    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;
    for (const [key, kind] of dots) {
      const x = toX(key % COLS);
      const y = toY(Math.floor(key / COLS));
      ctx.fillStyle = kind === 'o' ? '#f5b82e' : '#141414';
      ctx.beginPath();
      ctx.arc(x, y, kind === 'o' ? 7 + Math.sin(clock * 6) * 1.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (kind === 'o') ctx.stroke();
    }

    if (phase !== 'clear') for (const ch of chasers) drawChaser(ch);
    drawPlayer();
    ctx.restore();

    drawParticles();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Ink text with a paper halo so it stays readable over walls.
    const label = (text, x, y) => { ctx.strokeText(text, x, y); ctx.fillText(text, x, y); };
    ctx.fillStyle = '#141414';
    ctx.strokeStyle = '#fffdf8';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.font = '700 15px ui-monospace, Consolas, Menlo, monospace';
    for (const p of popups) label(p.text, p.x, p.y);
    if (mode === 'playing' && phase === 'ready') {
      ctx.font = '700 20px ui-monospace, Consolas, Menlo, monospace';
      label('READY', toX(14), toY(13));
    }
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
    // A keyboard-focused button or link keeps its native Space/Enter behaviour.
    const onControl = e.target instanceof Element && e.target.closest('button, a');
    if (onControl && (e.code === 'Space' || e.code === 'Enter')) return;
    if (e.code === 'Space' || e.code in KEY_DIR) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing') pressKey(e.code);
  });
  window.addEventListener('keyup', (e) => releaseKey(e.code));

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
  let pending = 0;
  function frame(now) {
    pending += Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    while (pending >= STEP) { update(STEP); pending -= STEP; }
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  showMuted();
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
