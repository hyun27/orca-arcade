/* Star Swarm - original fixed-shooter. No dependencies, no external assets. */
(() => {
  'use strict';

  // ---------- Constants ----------
  const W = 800;
  const H = 600;
  const STEP = 1 / 120; // fixed simulation step; keeps fast shots from tunnelling
  const MARGIN = 20;

  const PLAYER_Y = 546;
  const PLAYER_W = 40;
  const PLAYER_H = 22;
  const PLAYER_SPEED = 330;
  const SHOT_SPEED = 560;
  const SHOT_COOLDOWN = 0.34;
  const MAX_SHOTS = 2;
  const START_LIVES = 3;

  const COLS = 10;
  const ROW_TYPES = ['prism', 'rotor', 'rotor', 'hauler', 'hauler'];
  const DRONE_W = 32;
  const DRONE_H = 24;
  const GAP_X = 52;
  const GAP_Y = 38;
  const DROP = 16;

  const DRONES = {
    prism: { points: 50, color: '#d93b2b' },
    rotor: { points: 30, color: '#166534' },
    hauler: { points: 10, color: '#1d4ed8' },
  };

  const CELL = 6;
  const BARRIER_Y = 462;
  const BARRIER_COUNT = 4;
  const BARRIER_SHAPE = [
    '......##......',
    '...########...',
    '.############.',
    '##############',
    '##############',
    '.############.',
    '...########...',
  ];

  const HIGH_SCORE_KEY = 'starSwarm.highScore';
  const MUTE_KEY = 'starSwarm.muted';

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), wave: $('wave'), lives: $('lives'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'),
    button: $('overlayBtn'), hint: $('overlayHint'),
  };

  // ---------- Storage (may be blocked in private modes) ----------
  function load(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, String(value)); } catch { /* play on without persistence */ }
  }

  // ---------- Synthesized sound ----------
  let audio = null;
  let muted = load(MUTE_KEY) === '1';

  // Browsers only allow audio after a user gesture, so this is called from input handlers.
  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function envelope(volume, start, duration) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(audio.destination);
    return gain;
  }

  function tone(type, from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    osc.connect(envelope(volume, start, duration));
    osc.start(start);
    osc.stop(start + duration);
  }

  function noise(duration, cutoff, volume) {
    if (muted || !audio) return;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(envelope(volume, audio.currentTime, duration));
    source.start();
  }

  const sfx = {
    shoot: () => tone('triangle', 940, 310, 0.1, 0.14),
    enemyShoot: () => tone('sine', 260, 150, 0.14, 0.1),
    droneHit: () => { noise(0.14, 2400, 0.14); tone('square', 420, 110, 0.12, 0.05); },
    barrierHit: () => noise(0.05, 900, 0.1),
    playerHit: () => { noise(0.55, 700, 0.3); tone('sawtooth', 210, 42, 0.5, 0.12); },
    waveClear: () => [392, 494, 659].forEach((f, i) => tone('triangle', f, f * 1.01, 0.2, 0.13, i * 0.11)),
    gameOver: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, 0.3 + i * 0.22)),
  };

  // ---------- State ----------
  let mode = 'start'; // start | playing | paused | gameover
  let score = 0;
  let best = Math.max(0, parseInt(load(HIGH_SCORE_KEY), 10) || 0);
  let lives = START_LIVES;
  let wave = 1;
  let clock = 0;
  let waveDelay = 0;   // > 0 while the "wave cleared" banner shows
  let direction = 1;
  let enemyTimer = 0;
  let player = null;
  let drones = [];
  let shots = [];      // player projectiles
  let bolts = [];      // drone projectiles
  let barriers = [];   // individual destructible cells
  let particles = [];
  const keys = { left: false, right: false, fire: false };

  const stars = Array.from({ length: 90 }, () => {
    const depth = Math.random();
    return { x: Math.random() * W, y: Math.random() * H, speed: 4 + depth * 14, size: depth > 0.8 ? 2 : 1, alpha: 0.2 + depth * 0.45 };
  });

  // ---------- Setup ----------
  function buildDrones() {
    const left = (W - ((COLS - 1) * GAP_X + DRONE_W)) / 2;
    const top = 56 + Math.min(wave - 1, 6) * 14;
    drones = [];
    ROW_TYPES.forEach((type, row) => {
      for (let col = 0; col < COLS; col++) {
        drones.push({ type, col, x: left + col * GAP_X, y: top + row * GAP_Y, phase: (row + col) * 0.4 });
      }
    });
  }

  function buildBarriers() {
    const width = BARRIER_SHAPE[0].length * CELL;
    const gap = (W - BARRIER_COUNT * width) / (BARRIER_COUNT + 1);
    barriers = [];
    for (let n = 0; n < BARRIER_COUNT; n++) {
      const left = Math.round(gap + n * (width + gap));
      BARRIER_SHAPE.forEach((line, row) => {
        for (let col = 0; col < line.length; col++) {
          if (line[col] === '#') barriers.push({ x: left + col * CELL, y: BARRIER_Y + row * CELL, w: CELL, h: CELL, row });
        }
      });
    }
  }

  function startWave() {
    buildDrones();
    buildBarriers();
    shots = [];
    bolts = [];
    direction = 1;
    enemyTimer = 1.5;
    waveDelay = 0;
  }

  function resetGame() {
    score = 0;
    lives = START_LIVES;
    wave = 1;
    particles = [];
    player = { x: W / 2 - PLAYER_W / 2, y: PLAYER_Y, w: PLAYER_W, h: PLAYER_H, cooldown: 0, shield: 0 };
    startWave();
    updateHud();
  }

  function newGame() {
    resetGame();
    releaseKeys();
    setMode('playing');
  }

  // ---------- Modes and HUD ----------
  function setMode(next) {
    mode = next;
    const playing = mode === 'playing';
    ui.overlay.hidden = playing;
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') showOverlay('Paused', 'The swarm is holding position.', 'Resume', 'Press P or Esc to resume, or R to restart');
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function togglePause() {
    if (mode === 'playing') { releaseKeys(); setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function endGame(reason) {
    if (mode === 'gameover') return;
    setMode('gameover');
    const record = score > 0 && score === best ? ' That is your best score.' : '';
    showOverlay('Game over', `${reason} You scored ${score} and reached wave ${wave}.${record}`, 'Play again', 'Press R or Enter to play again');
    sfx.gameOver();
  }

  function updateHud() {
    const pad = (n) => String(n).padStart(6, '0');
    ui.score.textContent = pad(score);
    ui.best.textContent = pad(best);
    ui.wave.textContent = String(wave);
    ui.lives.textContent = String(lives);
  }

  function addScore(points) {
    score += points;
    if (score > best) { best = score; save(HIGH_SCORE_KEY, best); }
    updateHud();
  }

  function setMuted(value) {
    muted = value;
    save(MUTE_KEY, muted ? '1' : '0');
    updateMuteButton();
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function updateMuteButton() {
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
  }

  // ---------- Simulation ----------
  const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const droneBox = (d) => ({ x: d.x, y: d.y, w: DRONE_W, h: DRONE_H });

  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.25 + Math.random() * 0.75);
      const life = 0.3 + Math.random() * 0.4;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, max: life, size: 2 + Math.random() * 3, color });
    }
  }

  function updatePlayer(dt) {
    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    player.x = Math.max(MARGIN, Math.min(W - MARGIN - player.w, player.x + move * PLAYER_SPEED * dt));
    player.cooldown = Math.max(0, player.cooldown - dt);
    player.shield = Math.max(0, player.shield - dt);
    if (keys.fire && player.cooldown === 0 && shots.length < MAX_SHOTS && waveDelay === 0) {
      shots.push({ x: player.x + player.w / 2 - 2, y: player.y - 12, w: 4, h: 12 });
      player.cooldown = SHOT_COOLDOWN;
      sfx.shoot();
    }
  }

  function updateDrones(dt) {
    if (!drones.length) return;
    const cleared = 1 - drones.length / (COLS * ROW_TYPES.length);
    const speed = (26 + Math.min(wave - 1, 8) * 5) * (1 + cleared * 2.2 + cleared ** 8 * 2.5);

    let shift = direction * speed * dt;
    const minX = Math.min(...drones.map((d) => d.x));
    const maxX = Math.max(...drones.map((d) => d.x)) + DRONE_W;
    let drop = 0;
    if (direction > 0 && maxX + shift >= W - MARGIN) {
      shift = W - MARGIN - maxX;
      drop = DROP;
    } else if (direction < 0 && minX + shift <= MARGIN) {
      shift = MARGIN - minX;
      drop = DROP;
    }
    if (drop) direction = -direction;
    for (const d of drones) { d.x += shift; d.y += drop; }

    const lowest = Math.max(...drones.map((d) => d.y)) + DRONE_H;
    if (lowest > BARRIER_Y) {
      const boxes = drones.map(droneBox);
      barriers = barriers.filter((cell) => !boxes.some((box) => hits(box, cell)));
    }
    if (lowest >= PLAYER_Y) endGame('The swarm landed.');
  }

  function updateEnemyFire(dt) {
    enemyTimer -= dt;
    if (enemyTimer > 0 || !drones.length) return;
    enemyTimer = Math.max(0.4, 1.15 - wave * 0.07) * (0.6 + Math.random() * 0.8);
    if (bolts.length >= Math.min(3 + wave, 8)) return;

    // Only the lowest drone in a column has a clear line of fire.
    const front = new Map();
    for (const d of drones) {
      const current = front.get(d.col);
      if (!current || d.y > current.y) front.set(d.col, d);
    }
    const shooters = [...front.values()];
    const d = shooters[Math.floor(Math.random() * shooters.length)];
    bolts.push({ x: d.x + DRONE_W / 2 - 3, y: d.y + DRONE_H, w: 6, h: 10, color: DRONES[d.type].color });
    sfx.enemyShoot();
  }

  // Removes the struck cell and its close neighbours. Returns true when something was hit.
  function damageBarrier(shot) {
    const struck = barriers.find((cell) => hits(shot, cell));
    if (!struck) return false;
    barriers = barriers.filter((cell) => {
      const distance = Math.hypot(cell.x - struck.x, cell.y - struck.y);
      return !(distance < CELL * 0.5 || (distance < CELL * 1.6 && Math.random() < 0.55));
    });
    burst(struck.x + CELL / 2, struck.y + CELL / 2, '#52504a', 5, 70);
    sfx.barrierHit();
    return true;
  }

  function updateProjectiles(dt) {
    shots = shots.filter((shot) => {
      shot.y -= SHOT_SPEED * dt;
      if (shot.y + shot.h < 0) return false;
      if (damageBarrier(shot)) return false;
      const index = drones.findIndex((d) => hits(shot, droneBox(d)));
      if (index < 0) return true;
      const [d] = drones.splice(index, 1);
      burst(d.x + DRONE_W / 2, d.y + DRONE_H / 2, DRONES[d.type].color, 14, 150);
      sfx.droneHit();
      addScore(DRONES[d.type].points);
      return false;
    });

    const boltSpeed = 200 + Math.min(wave, 10) * 12;
    let playerHit = false;
    bolts = bolts.filter((bolt) => {
      bolt.y += boltSpeed * dt;
      if (bolt.y > H) return false;
      if (damageBarrier(bolt)) return false;
      if (hits(bolt, player)) {
        if (player.shield === 0) playerHit = true;
        return false;
      }
      return true;
    });
    if (playerHit) losePlayer();
  }

  function losePlayer() {
    lives -= 1;
    updateHud();
    burst(player.x + player.w / 2, player.y + player.h / 2, '#d93b2b', 34, 230);
    sfx.playerHit();
    bolts = [];
    if (lives <= 0) { endGame('Your last craft was lost.'); return; }
    player.x = W / 2 - player.w / 2;
    player.shield = 2;
  }

  function updateParticles(dt) {
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
  }

  function update(dt) {
    if (mode === 'paused') return;
    clock += dt;
    for (const s of stars) {
      s.y += s.speed * dt;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    }
    updateParticles(dt);
    if (mode !== 'playing') return;

    updatePlayer(dt);
    if (waveDelay > 0) {
      waveDelay -= dt;
      if (waveDelay <= 0) { wave += 1; startWave(); updateHud(); }
      return;
    }
    updateDrones(dt);
    if (mode !== 'playing') return;
    updateEnemyFire(dt);
    updateProjectiles(dt);
    if (mode === 'playing' && !drones.length) {
      waveDelay = 1.6;
      shots = [];
      bolts = [];
      sfx.waveClear();
    }
  }

  // ---------- Rendering ----------
  function polygon(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const DARK = '#141414';

  // Each drone is drawn around its own centre inside a 32 x 24 box.
  const drawDrone = {
    // Split crystal whose halves breathe apart around a bright core.
    prism(t) {
      const open = 2 + Math.sin(t * 4) * 1.5;
      polygon([[-open, -12], [-open, 12], [-13 - open, 0]]);
      polygon([[open, -12], [open, 12], [13 + open, 0]]);
      ctx.fillStyle = DARK;
      ctx.fillRect(-1.5, -5, 3, 10);
    },
    // Ring hub with three swept blades that spin.
    rotor(t) {
      ctx.save();
      ctx.rotate(t * 1.8);
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        polygon([[-3, -4], [4, -12], [6, -5], [3, -2]]);
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = DARK;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    },
    // Heavy trapezoid barge with a scanning slit and two flickering thrusters.
    hauler(t) {
      polygon([[-10, -9], [10, -9], [16, 5], [-16, 5]]);
      const flame = 3 + Math.abs(Math.sin(t * 7)) * 3;
      ctx.fillRect(-11, 6, 5, flame);
      ctx.fillRect(6, 6, 5, flame);
      ctx.fillStyle = DARK;
      ctx.fillRect(-9, -4, 18, 4);
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(-2 + Math.sin(t * 2.5) * 6, -4, 4, 4);
    },
  };

  function drawPlayer() {
    if (player.shield > 0 && Math.floor(clock * 10) % 2) return;
    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
    ctx.fillStyle = '#f5b82e';
    polygon([[0, -13], [5, 0], [20, 11], [6, 8], [-6, 8], [-20, 11], [-5, 0]]);
    ctx.fillStyle = DARK;
    polygon([[0, -5], [3, 3], [-3, 3]]);
    ctx.fillStyle = '#d93b2b';
    ctx.fillRect(-3, 9, 6, 3 + Math.abs(Math.sin(clock * 18)) * 4);
    ctx.restore();
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(20, 20, 20, 0.4)';
    for (const s of stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = DARK;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.5;

    for (const cell of barriers) {
      ctx.fillStyle = cell.row < 2 ? '#141414' : cell.row < 5 ? '#52504a' : '#8c8577';
      ctx.fillRect(cell.x, cell.y, CELL - 1, CELL - 1);
    }

    for (const d of drones) {
      ctx.save();
      ctx.translate(d.x + DRONE_W / 2, d.y + DRONE_H / 2);
      ctx.fillStyle = DRONES[d.type].color;
      drawDrone[d.type](clock + d.phase);
      ctx.restore();
    }

    ctx.fillStyle = DARK;
    for (const s of shots) ctx.fillRect(s.x, s.y, s.w, s.h);
    for (const b of bolts) {
      const x = b.x + b.w / 2;
      ctx.fillStyle = b.color;
      polygon([[x, b.y], [x + 4, b.y + 5], [x, b.y + b.h], [x - 4, b.y + 5]]);
    }

    if (mode !== 'gameover') drawPlayer();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = DARK;
    ctx.fillRect(MARGIN, 580, W - MARGIN * 2, 2);

    if (waveDelay > 0) {
      ctx.fillStyle = DARK;
      ctx.font = '700 30px ui-monospace, Consolas, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Wave ${wave} cleared`, W / 2, 260);
    }
  }

  // Match the backing store to the displayed size so edges stay sharp.
  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  // ---------- Input ----------
  const KEY_MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'fire' };
  const held = new Set();

  function syncKeys() {
    keys.left = keys.right = keys.fire = false;
    for (const code of held) keys[KEY_MAP[code]] = true;
  }
  function releaseKeys() { held.clear(); syncKeys(); }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts such as Ctrl+R alone
    const onButton = e.target instanceof HTMLButtonElement;
    // Outside of play, a focused button keeps its normal Space/Enter behaviour.
    if (onButton && (e.code === 'Enter' || (e.code === 'Space' && mode !== 'playing'))) return;

    if (KEY_MAP[e.code]) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing' && KEY_MAP[e.code]) { held.add(e.code); syncKeys(); }
  });

  window.addEventListener('keyup', (e) => {
    if (held.delete(e.code)) {
      e.preventDefault();
      syncKeys();
    }
  });

  function autoPause() { if (mode === 'playing') togglePause(); }
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('resize', resize);

  function onClick(button, action) {
    button.addEventListener('click', () => {
      button.blur(); // so Space fires instead of pressing the button again
      unlockAudio();
      action();
    });
  }
  onClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  onClick(ui.pause, togglePause);
  onClick(ui.restart, newGame);
  onClick(ui.mute, () => setMuted(!muted));

  // ---------- Main loop ----------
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
  updateMuteButton();
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
