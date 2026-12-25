/* Orbit Shatter - original inertia rock-splitter shooter. No external dependencies. */
(() => {
  'use strict';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120;
  const BEST_KEY = 'orcaArcade.orbitShatter.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const TURN_SPEED = 4.2;
  const THRUST = 290;
  const DRAG = 0.992;
  const MAX_SPEED = 420;
  const SHOT_SPEED = 560;
  const SHOT_COOLDOWN = 0.19;
  const SHIP_R = 13;

  const ROCK_SIZES = {
    3: { r: 44, speed: 68, score: 20, color: '#1d4ed8' },
    2: { r: 26, speed: 108, score: 50, color: '#166534' },
    1: { r: 14, speed: 155, score: 100, color: '#d93b2b' },
  };

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), wave: $('wave'), lives: $('lives'),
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
    fire: () => tone('triangle', 820, 260, 0.09, 0.11),
    split: (tier) => tone('sawtooth', 160 + (3 - tier) * 80, 55, 0.16, 0.12),
    hit: () => tone('sawtooth', 220, 42, 0.45, 0.18),
    wave: () => [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.16, 0.11, i * 0.08)),
  };

  let mode = 'start';
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let wave = 1;
  let lives = 3;
  let clock = 0;
  let ship = null;
  let rocks = [];
  let shots = [];
  let particles = [];
  const keys = { left: false, right: false, thrust: false, fire: false };
  const stars = Array.from({ length: 70 }, () => ({
    x: Math.random() * W, y: Math.random() * H, r: Math.random() > 0.8 ? 1.8 : 1, a: 0.25 + Math.random() * 0.5,
  }));

  function wrap(obj) {
    if (obj.x < 0) obj.x += W;
    if (obj.x > W) obj.x -= W;
    if (obj.y < 0) obj.y += H;
    if (obj.y > H) obj.y -= H;
  }

  function makeRock(x, y, tier) {
    const spec = ROCK_SIZES[tier];
    const angle = Math.random() * Math.PI * 2;
    const speed = spec.speed * (0.8 + Math.random() * 0.5 + Math.min(wave - 1, 6) * 0.08);
    const verts = 9;
    const shape = [];
    for (let i = 0; i < verts; i++) {
      const a = (i / verts) * Math.PI * 2;
      const rad = spec.r * (0.76 + Math.random() * 0.3);
      shape.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
    }
    return {
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      tier, r: spec.r, color: spec.color, rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.4, shape,
    };
  }

  function spawnWave() {
    rocks = [];
    const count = Math.min(4 + wave, 10);
    for (let i = 0; i < count; i++) {
      let x = 0;
      let y = 0;
      do {
        x = Math.random() * W;
        y = Math.random() * H;
      } while (Math.hypot(x - ship.x, y - ship.y) < 160);
      rocks.push(makeRock(x, y, 3));
    }
  }

  function resetShip(shield = 2.2) {
    ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, angle: -Math.PI / 2, cooldown: 0, shield };
  }

  function resetGame() {
    score = 0;
    wave = 1;
    lives = 3;
    shots = [];
    particles = [];
    resetShip(1.5);
    spawnWave();
    updateHud();
  }

  function newGame() {
    resetGame();
    keys.left = keys.right = keys.thrust = keys.fire = false;
    setMode('playing');
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') {
      showOverlay('Paused', 'Thrusters locked in orbit.', 'Resume', 'Press Esc or P to resume, or R to restart');
    }
  }

  function showOverlay(title, text, btn, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = btn;
    ui.hint.textContent = hint;
  }

  function togglePause() {
    if (mode === 'playing') { keys.left = keys.right = keys.thrust = keys.fire = false; setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function updateHud() {
    ui.score.textContent = String(score).padStart(6, '0');
    ui.best.textContent = String(best).padStart(6, '0');
    ui.wave.textContent = String(wave);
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

  function burst(x, y, color, count, power = 140) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.25 + Math.random() * 0.85);
      const life = 0.25 + Math.random() * 0.45;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color, size: 2 + Math.random() * 2.5 });
    }
  }

  function update(dt) {
    clock += dt;
    if (mode !== 'playing') return;

    if (keys.left) ship.angle -= TURN_SPEED * dt;
    if (keys.right) ship.angle += TURN_SPEED * dt;
    if (keys.thrust) {
      ship.vx += Math.cos(ship.angle) * THRUST * dt;
      ship.vy += Math.sin(ship.angle) * THRUST * dt;
    }
    const mag = Math.hypot(ship.vx, ship.vy);
    if (mag > MAX_SPEED) {
      ship.vx = (ship.vx / mag) * MAX_SPEED;
      ship.vy = (ship.vy / mag) * MAX_SPEED;
    }
    ship.vx *= Math.pow(DRAG, dt * 60);
    ship.vy *= Math.pow(DRAG, dt * 60);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    wrap(ship);

    ship.cooldown = Math.max(0, ship.cooldown - dt);
    ship.shield = Math.max(0, ship.shield - dt);

    if (keys.fire && ship.cooldown === 0 && shots.length < 7) {
      shots.push({
        x: ship.x + Math.cos(ship.angle) * (SHIP_R + 4),
        y: ship.y + Math.sin(ship.angle) * (SHIP_R + 4),
        vx: Math.cos(ship.angle) * SHOT_SPEED + ship.vx * 0.2,
        vy: Math.sin(ship.angle) * SHOT_SPEED + ship.vy * 0.2,
        life: 0.95,
      });
      ship.cooldown = SHOT_COOLDOWN;
      sfx.fire();
    }

    for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; wrap(s); }
    shots = shots.filter((s) => s.life > 0);

    for (const r of rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.spin * dt; wrap(r); }

    // Shot vs rock
    for (let si = shots.length - 1; si >= 0; si--) {
      const s = shots[si];
      for (let ri = rocks.length - 1; ri >= 0; ri--) {
        const r = rocks[ri];
        if (Math.hypot(s.x - r.x, s.y - r.y) < r.r) {
          shots.splice(si, 1);
          rocks.splice(ri, 1);
          addScore(ROCK_SIZES[r.tier].score);
          burst(r.x, r.y, r.color, 12, 160);
          sfx.split(r.tier);
          if (r.tier > 1) {
            rocks.push(makeRock(r.x, r.y, r.tier - 1));
            rocks.push(makeRock(r.x, r.y, r.tier - 1));
          }
          break;
        }
      }
    }

    // Ship vs rock
    if (ship.shield === 0) {
      for (const r of rocks) {
        if (Math.hypot(ship.x - r.x, ship.y - r.y) < r.r + SHIP_R - 4) {
          lives -= 1;
          updateHud();
          burst(ship.x, ship.y, '#d93b2b', 28, 220);
          sfx.hit();
          if (lives <= 0) {
            setMode('gameover');
            const note = score > 0 && score === best ? ' New best score.' : '';
            showOverlay('Game over', `You scored ${score} and reached wave ${wave}.${note}`, 'Play again', 'Press R or Enter to play again');
            return;
          }
          resetShip(2.5);
          break;
        }
      }
    }

    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);

    if (!rocks.length) {
      wave += 1;
      addScore(200);
      sfx.wave();
      spawnWave();
      updateHud();
    }
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#52504a';
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // Rocks
    for (const r of rocks) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.fillStyle = r.color;
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      r.shape.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Shots
    ctx.fillStyle = '#141414';
    for (const s of shots) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ship
    if (mode !== 'gameover' && !(ship.shield > 0 && Math.floor(clock * 12) % 2)) {
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(ship.angle);
      ctx.fillStyle = '#f5b82e';
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-11, 10);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-11, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (keys.thrust && mode === 'playing') {
        ctx.strokeStyle = '#d93b2b';
        ctx.beginPath();
        ctx.moveTo(-9, 4);
        ctx.lineTo(-17 - Math.random() * 6, 0);
        ctx.lineTo(-9, -4);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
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

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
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
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.thrust = true;
      if (e.code === 'Space') keys.fire = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.thrust = false;
    if (e.code === 'Space') keys.fire = false;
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
  let pending = 0;
  function frame(now) {
    pending += Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    while (pending >= STEP) { update(STEP); pending -= STEP; }
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  setMuted(muted);
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
