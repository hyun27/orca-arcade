/* Prism Breaker - original brick-breaker game. No external dependencies. */
(() => {
  'use strict';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120;
  const BEST_KEY = 'orcaArcade.prismBreaker.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const PADDLE_Y = 548;
  const PADDLE_BASE_W = 116;
  const PADDLE_H = 14;
  const PADDLE_SPEED = 520;
  const BALL_R = 7;
  const BASE_BALL_SPEED = 360;

  const BRICK_COLS = 10;
  const BRICK_W = 68;
  const BRICK_H = 22;
  const BRICK_GAP = 6;
  const BRICK_TOP = 76;
  const BRICK_LEFT = (W - (BRICK_COLS * BRICK_W + (BRICK_COLS - 1) * BRICK_GAP)) / 2;

  const ROW_COLORS = ['#d93b2b', '#ee8f3c', '#f5b82e', '#166534', '#1d4ed8', '#6d28d9'];
  const POWERUPS = {
    multi: { label: 'x3', color: '#d93b2b' },
    wide: { label: 'WIDE', color: '#166534' },
    slow: { label: 'SLOW', color: '#1d4ed8' },
  };

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), level: $('level'), lives: $('lives'),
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
  function tone(type, from, to, duration, vol, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }
  const sfx = {
    wall: () => tone('sine', 300, 220, 0.05, 0.08),
    paddle: () => tone('triangle', 460, 620, 0.08, 0.12),
    brick: (strong) => tone('square', strong ? 320 : 620, strong ? 220 : 920, 0.08, 0.09),
    power: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.02, 0.12, 0.11, i * 0.05)),
    lose: () => tone('sawtooth', 240, 70, 0.35, 0.14),
    clear: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.18, 0.12, i * 0.09)),
  };

  // State
  let mode = 'start';
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let level = 1;
  let lives = 3;
  let wideTimer = 0;
  let slowTimer = 0;
  let paddle = { x: W / 2 - PADDLE_BASE_W / 2, w: PADDLE_BASE_W };
  let balls = [];
  let bricks = [];
  let drops = [];
  let particles = [];
  const keys = { left: false, right: false };

  function currentSpeed() {
    const base = BASE_BALL_SPEED + Math.min(level - 1, 8) * 24;
    return slowTimer > 0 ? base * 0.72 : base;
  }

  function spawnBall(attached = false) {
    const speed = currentSpeed();
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    balls.push({
      x: paddle.x + paddle.w / 2,
      y: PADDLE_Y - BALL_R - 2,
      vx: attached ? 0 : Math.cos(angle) * speed,
      vy: attached ? 0 : Math.sin(angle) * speed,
      stuck: attached,
    });
  }

  function buildLevel() {
    bricks = [];
    drops = [];
    const rows = Math.min(4 + Math.floor((level - 1) / 2), 6);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        if (level % 3 === 0 && (r + c) % 4 === 0 && r > 0) continue;
        const hp = r < (level >= 3 ? 2 : 1) ? 2 : 1;
        bricks.push({
          x: BRICK_LEFT + c * (BRICK_W + BRICK_GAP),
          y: BRICK_TOP + r * (BRICK_H + BRICK_GAP),
          w: BRICK_W,
          h: BRICK_H,
          hp,
          maxHp: hp,
          color: ROW_COLORS[r % ROW_COLORS.length],
        });
      }
    }
    paddle.w = wideTimer > 0 ? PADDLE_BASE_W * 1.45 : PADDLE_BASE_W;
    paddle.x = Math.max(8, Math.min(W - paddle.w - 8, paddle.x));
    balls = [];
    spawnBall(true);
  }

  function resetGame() {
    score = 0;
    level = 1;
    lives = 3;
    wideTimer = 0;
    slowTimer = 0;
    particles = [];
    paddle = { x: W / 2 - PADDLE_BASE_W / 2, w: PADDLE_BASE_W };
    buildLevel();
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
      showOverlay('Paused', 'Ball held in orbit.', 'Resume', 'Press Esc or P to resume, or R to restart');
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

  function launchBalls() {
    if (mode !== 'playing') return;
    const speed = currentSpeed();
    let launched = false;
    for (const b of balls) {
      if (!b.stuck) continue;
      b.stuck = false;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.45;
      b.vx = Math.cos(angle) * speed;
      b.vy = Math.sin(angle) * speed;
      launched = true;
    }
    if (launched) sfx.paddle();
  }

  function addScore(pts) {
    score += pts;
    if (score > best) { best = score; save(BEST_KEY, best); }
    updateHud();
  }

  function updateHud() {
    const pad = (n) => String(n).padStart(6, '0');
    ui.score.textContent = pad(score);
    ui.best.textContent = pad(best);
    ui.level.textContent = String(level);
    ui.lives.textContent = String(lives);
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 140;
      const life = 0.25 + Math.random() * 0.35;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color, size: 2 + Math.random() * 3 });
    }
  }

  function applyPowerup(kind) {
    sfx.power();
    addScore(100);
    if (kind === 'wide') {
      wideTimer = 10;
      paddle.w = PADDLE_BASE_W * 1.45;
      paddle.x = Math.min(paddle.x, W - paddle.w - 8);
    } else if (kind === 'slow') {
      slowTimer = 9;
    } else if (kind === 'multi') {
      const active = balls.filter((b) => !b.stuck);
      const src = active[0] || balls[0];
      if (!src) return;
      const speed = currentSpeed();
      for (const offset of [-0.35, 0.35]) {
        const baseAngle = src.stuck ? -Math.PI / 2 : Math.atan2(src.vy, src.vx);
        balls.push({
          x: src.x,
          y: src.y,
          vx: Math.cos(baseAngle + offset) * speed,
          vy: Math.sin(baseAngle + offset) * speed,
          stuck: false,
        });
      }
    }
  }

  function update(dt) {
    if (mode !== 'playing') return;

    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    paddle.x = Math.max(8, Math.min(W - paddle.w - 8, paddle.x + move * PADDLE_SPEED * dt));

    if (wideTimer > 0) {
      wideTimer = Math.max(0, wideTimer - dt);
      if (wideTimer === 0) paddle.w = PADDLE_BASE_W;
    }
    if (slowTimer > 0) slowTimer = Math.max(0, slowTimer - dt);

    const targetSpeed = currentSpeed();
    for (const b of balls) {
      if (b.stuck) {
        b.x = paddle.x + paddle.w / 2;
        b.y = PADDLE_Y - BALL_R - 2;
        continue;
      }

      // Normalize speed smoothly
      const mag = Math.hypot(b.vx, b.vy) || 1;
      const nextMag = mag + (targetSpeed - mag) * Math.min(1, dt * 6);
      b.vx = (b.vx / mag) * nextMag;
      b.vy = (b.vy / mag) * nextMag;

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - BALL_R < 0) { b.x = BALL_R; b.vx = Math.abs(b.vx); sfx.wall(); }
      if (b.x + BALL_R > W) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); sfx.wall(); }
      if (b.y - BALL_R < 0) { b.y = BALL_R; b.vy = Math.abs(b.vy); sfx.wall(); }

      // Paddle bounce
      if (
        b.vy > 0 &&
        b.y + BALL_R >= PADDLE_Y &&
        b.y - BALL_R <= PADDLE_Y + PADDLE_H &&
        b.x + BALL_R >= paddle.x &&
        b.x - BALL_R <= paddle.x + paddle.w
      ) {
        const hit = (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
        const angle = -Math.PI / 2 + Math.max(-1, Math.min(1, hit)) * 1.1;
        b.y = PADDLE_Y - BALL_R;
        b.vx = Math.cos(angle) * nextMag;
        b.vy = Math.sin(angle) * nextMag;
        sfx.paddle();
      }

      // Brick collisions
      for (let i = bricks.length - 1; i >= 0; i--) {
        const br = bricks[i];
        const cx = Math.max(br.x, Math.min(b.x, br.x + br.w));
        const cy = Math.max(br.y, Math.min(b.y, br.y + br.h));
        const dx = b.x - cx;
        const dy = b.y - cy;
        if (dx * dx + dy * dy <= BALL_R * BALL_R) {
          if (Math.abs(dx) > Math.abs(dy)) b.vx = -b.vx;
          else b.vy = -b.vy;
          // Push out slightly
          b.x += Math.sign(b.vx) * 1.5;
          b.y += Math.sign(b.vy) * 1.5;

          br.hp -= 1;
          if (br.hp <= 0) {
            bricks.splice(i, 1);
            addScore(br.maxHp * 50);
            burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 10);
            sfx.brick(false);
            if (Math.random() < 0.18) {
              const kinds = Object.keys(POWERUPS);
              const kind = kinds[Math.floor(Math.random() * kinds.length)];
              drops.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind, vy: 165 });
            }
          } else {
            addScore(20);
            sfx.brick(true);
          }
          break;
        }
      }
    }

    balls = balls.filter((b) => b.y - BALL_R <= H + 20);
    if (!balls.length) {
      lives -= 1;
      updateHud();
      sfx.lose();
      if (lives <= 0) {
        setMode('gameover');
        const note = score > 0 && score === best ? ' New best score.' : '';
        showOverlay('Game over', `You scored ${score} and reached level ${level}.${note}`, 'Play again', 'Press R or Enter to play again');
        return;
      }
      spawnBall(true);
    }

    // Power-up drops
    drops = drops.filter((d) => {
      d.y += d.vy * dt;
      if (d.y + 12 >= PADDLE_Y && d.y - 12 <= PADDLE_Y + PADDLE_H && d.x >= paddle.x - 16 && d.x <= paddle.x + paddle.w + 16) {
        applyPowerup(d.kind);
        return false;
      }
      return d.y < H + 24;
    });

    // Particles
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);

    if (!bricks.length) {
      sfx.clear();
      level += 1;
      addScore(250);
      buildLevel();
      updateHud();
    }
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Bricks
    for (const br of bricks) {
      ctx.fillStyle = br.color;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2;
      ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2);
      // Reinforced bricks carry a second inset ink frame
      if (br.hp > 1) ctx.strokeRect(br.x + 5, br.y + 5, br.w - 10, br.h - 10);
    }

    // Power-up drops
    ctx.font = '700 10px ui-monospace, Consolas, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of drops) {
      const info = POWERUPS[d.kind];
      ctx.fillStyle = info.color;
      ctx.fillRect(d.x - 18, d.y - 9, 36, 18);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x - 17, d.y - 8, 34, 16);
      ctx.fillStyle = '#fffdf8';
      ctx.fillText(info.label, d.x, d.y + 0.5);
    }

    // Paddle
    ctx.fillStyle = wideTimer > 0 ? '#166534' : '#f5b82e';
    ctx.fillRect(paddle.x, PADDLE_Y, paddle.w, PADDLE_H);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(paddle.x + 1.25, PADDLE_Y + 1.25, paddle.w - 2.5, PADDLE_H - 2.5);

    // Balls
    for (const b of balls) {
      ctx.fillStyle = slowTimer > 0 ? '#1d4ed8' : '#141414';
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = '#141414';
      ctx.fillRect(p.x - p.size / 2 - 1, p.y - p.size / 2 - 1, p.size + 2, p.size + 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Active buffs indicator
    if (mode === 'playing' && (wideTimer > 0 || slowTimer > 0)) {
      ctx.fillStyle = '#141414';
      ctx.font = '700 12px ui-monospace, Consolas, Menlo, monospace';
      ctx.textAlign = 'left';
      const parts = [];
      if (wideTimer > 0) parts.push(`WIDE ${wideTimer.toFixed(1)}s`);
      if (slowTimer > 0) parts.push(`SLOW ${slowTimer.toFixed(1)}s`);
      ctx.fillText(parts.join('  ·  '), 14, 24);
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
      if (e.code === 'Space') launchBalls();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  });

  function pointerMove(clientX) {
    if (mode !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    paddle.x = Math.max(8, Math.min(W - paddle.w - 8, x - paddle.w / 2));
  }
  canvas.addEventListener('pointermove', (e) => pointerMove(e.clientX));
  canvas.addEventListener('pointerdown', (e) => { unlockAudio(); pointerMove(e.clientX); launchBalls(); });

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
