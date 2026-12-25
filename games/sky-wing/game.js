/* Sky Wing - original formation diving shooter. No external dependencies. */
(() => {
  'use strict';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120;
  const BEST_KEY = 'orcaArcade.skyWing.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const PLAYER_Y = 548;
  const PLAYER_SPEED = 360;
  const SHOT_SPEED = 600;
  const SHOT_COOLDOWN = 0.22;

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
    fire: () => tone('triangle', 920, 340, 0.08, 0.1),
    hit: () => tone('square', 460, 140, 0.1, 0.08),
    dive: () => tone('sine', 520, 220, 0.22, 0.06),
    playerHit: () => tone('sawtooth', 240, 48, 0.45, 0.16),
    wave: () => [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.16, 0.11, i * 0.09)),
  };

  let mode = 'start';
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let wave = 1;
  let lives = 3;
  let clock = 0;
  let diveTimer = 2.0;
  let player = { x: W / 2, cooldown: 0, shield: 0 };
  let foes = [];
  let shots = [];
  let bolts = [];
  let particles = [];
  const keys = { left: false, right: false, fire: false };
  const stars = Array.from({ length: 85 }, () => ({
    x: Math.random() * W, y: Math.random() * H, speed: 30 + Math.random() * 60, size: Math.random() > 0.8 ? 2 : 1,
  }));

  function spawnWave() {
    foes = [];
    shots = [];
    bolts = [];
    const cols = 8;
    const rows = 4;
    const palette = ['#d93b2b', '#6d28d9', '#166534', '#1d4ed8'];
    const pts = [120, 80, 60, 40];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const homeX = 140 + c * 74;
        const homeY = 86 + r * 48;
        foes.push({
          row: r, col: c, homeX, homeY,
          x: homeX + (c % 2 ? 220 : -220),
          y: -80 - r * 50 - c * 18,
          state: 'enter', // enter | form | dive
          t: 0,
          vx: 0, vy: 0,
          color: palette[r],
          points: pts[r],
          angle: 0,
        });
      }
    }
    diveTimer = Math.max(0.8, 2.0 - wave * 0.12);
  }

  function resetGame() {
    score = 0;
    wave = 1;
    lives = 3;
    particles = [];
    player = { x: W / 2, cooldown: 0, shield: 1.2 };
    spawnWave();
    updateHud();
  }

  function newGame() {
    resetGame();
    keys.left = keys.right = keys.fire = false;
    setMode('playing');
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') {
      showOverlay('Paused', 'Squadron holding altitude.', 'Resume', 'Press Esc or P to resume, or R to restart');
    }
  }

  function showOverlay(title, text, btn, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = btn;
    ui.hint.textContent = hint;
  }

  function togglePause() {
    if (mode === 'playing') { keys.left = keys.right = keys.fire = false; setMode('paused'); }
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

  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 160;
      const life = 0.25 + Math.random() * 0.35;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color, size: 2 + Math.random() * 3 });
    }
  }

  function losePlayer() {
    lives -= 1;
    updateHud();
    burst(player.x, PLAYER_Y, '#d93b2b', 28);
    sfx.playerHit();
    bolts = [];
    if (lives <= 0) {
      setMode('gameover');
      const note = score > 0 && score === best ? ' New best score.' : '';
      showOverlay('Game over', `You scored ${score} and reached wave ${wave}.${note}`, 'Play again', 'Press R or Enter to play again');
      return;
    }
    player.x = W / 2;
    player.shield = 2.2;
  }

  function update(dt) {
    clock += dt;
    for (const s of stars) {
      s.y += s.speed * dt;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    }
    if (mode !== 'playing') return;

    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    player.x = Math.max(28, Math.min(W - 28, player.x + move * PLAYER_SPEED * dt));
    player.cooldown = Math.max(0, player.cooldown - dt);
    player.shield = Math.max(0, player.shield - dt);

    if (keys.fire && player.cooldown === 0 && shots.length < 3) {
      shots.push({ x: player.x, y: PLAYER_Y - 18 });
      player.cooldown = SHOT_COOLDOWN;
      sfx.fire();
    }

    const sway = Math.sin(clock * 1.4) * 38;
    for (const f of foes) {
      f.t += dt;
      if (f.state === 'enter') {
        const tx = f.homeX + sway;
        const ty = f.homeY;
        f.x += (tx - f.x) * Math.min(1, dt * 3.4);
        f.y += (ty - f.y) * Math.min(1, dt * 3.4);
        if (Math.hypot(tx - f.x, ty - f.y) < 4) f.state = 'form';
      } else if (f.state === 'form') {
        f.x = f.homeX + sway;
        f.y = f.homeY + Math.sin(clock * 3 + f.col) * 4;
      } else if (f.state === 'dive') {
        f.x += f.vx * dt + Math.sin(f.t * 6) * 110 * dt;
        f.y += f.vy * dt;
        if (Math.random() < dt * 0.85) {
          bolts.push({ x: f.x, y: f.y + 12, vy: 270 + Math.min(wave, 8) * 18 });
        }
        if (f.y > H + 30) {
          f.y = -40;
          f.x = f.homeX + sway;
          f.state = 'enter';
        }
      }
    }

    diveTimer -= dt;
    if (diveTimer <= 0) {
      const formed = foes.filter((f) => f.state === 'form');
      if (formed.length) {
        const diver = formed[Math.floor(Math.random() * formed.length)];
        diver.state = 'dive';
        diver.t = 0;
        const dx = player.x - diver.x;
        diver.vx = Math.max(-180, Math.min(180, dx * 0.7));
        diver.vy = 200 + Math.min(wave, 8) * 18;
        sfx.dive();
      }
      diveTimer = Math.max(0.65, 1.9 - wave * 0.14);
    }

    // Player shots
    shots = shots.filter((s) => {
      s.y -= SHOT_SPEED * dt;
      if (s.y < -16) return false;
      const idx = foes.findIndex((f) => Math.hypot(s.x - f.x, s.y - f.y) < 20);
      if (idx >= 0) {
        const [f] = foes.splice(idx, 1);
        burst(f.x, f.y, f.color, 12);
        addScore(f.state === 'dive' ? f.points * 2 : f.points);
        sfx.hit();
        return false;
      }
      return true;
    });

    // Enemy bolts
    let hit = false;
    bolts = bolts.filter((b) => {
      b.y += b.vy * dt;
      if (b.y > H + 16) return false;
      if (player.shield === 0 && Math.hypot(b.x - player.x, b.y - PLAYER_Y) < 18) {
        hit = true;
        return false;
      }
      return true;
    });
    if (!hit && player.shield === 0) {
      for (const f of foes) {
        if (Math.hypot(f.x - player.x, f.y - PLAYER_Y) < 24) {
          hit = true;
          break;
        }
      }
    }
    if (hit) { losePlayer(); return; }

    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);

    if (!foes.length) {
      wave += 1;
      addScore(300);
      sfx.wave();
      spawnWave();
      updateHud();
    }
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(20, 20, 20, 0.22)';
    for (const s of stars) ctx.fillRect(s.x, s.y, s.size, s.size);

    ctx.strokeStyle = '#141414';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;

    for (const f of foes) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(15, -4);
      ctx.lineTo(7, -12);
      ctx.lineTo(0, -5);
      ctx.lineTo(-7, -12);
      ctx.lineTo(-15, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }

    ctx.fillStyle = '#141414';
    for (const s of shots) ctx.fillRect(s.x - 2, s.y - 8, 4, 14);

    ctx.fillStyle = '#d93b2b';
    for (const b of bolts) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (mode !== 'gameover' && !(player.shield > 0 && Math.floor(clock * 12) % 2)) {
      ctx.save();
      ctx.translate(player.x, PLAYER_Y);
      ctx.fillStyle = '#f5b82e';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(18, 12);
      ctx.lineTo(6, 7);
      ctx.lineTo(-6, 7);
      ctx.lineTo(-18, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#141414';
      ctx.fillRect(-3, -6, 6, 10);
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
      if (e.code === 'Space') keys.fire = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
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
