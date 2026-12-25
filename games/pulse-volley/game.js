/* Pulse Volley - original rally duel game. No external dependencies. */
(() => {
  'use strict';

  const W = 800;
  const H = 540;
  const STEP = 1 / 120;
  const WIN_SCORE = 7;
  const BEST_KEY = 'orcaArcade.pulseVolley.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const PADDLE_W = 14;
  const PADDLE_H = 92;
  const PADDLE_SPEED = 430;
  const AI_SPEED = 320;
  const BALL_R = 8;
  const BASE_SPEED = 350;
  const MAX_SPEED = 690;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    p1: $('p1Score'), p2: $('p2Score'), rally: $('rally'), best: $('best'),
    modeBtn: $('modeBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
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
    hit: (speedRatio) => tone('triangle', 380 + speedRatio * 240, 480 + speedRatio * 260, 0.06, 0.13),
    wall: () => tone('sine', 260, 220, 0.05, 0.08),
    point: () => [440, 330].forEach((f, i) => tone('square', f, f * 0.9, 0.12, 0.08, i * 0.08)),
    win: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.18, 0.12, i * 0.09)),
  };

  let mode = 'start';
  let twoPlayer = false;
  let p1Score = 0;
  let p2Score = 0;
  let rally = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let serveTimer = 0;
  const p1 = { x: 26, y: H / 2 - PADDLE_H / 2 };
  const p2 = { x: W - 26 - PADDLE_W, y: H / 2 - PADDLE_H / 2 };
  const ball = { x: W / 2, y: H / 2, vx: BASE_SPEED, vy: 0, speed: BASE_SPEED };
  const keys = { w: false, s: false, up: false, down: false };

  function serve(dir) {
    ball.x = W / 2;
    ball.y = H / 2;
    ball.speed = BASE_SPEED;
    const angle = (Math.random() - 0.5) * 0.7;
    ball.vx = Math.cos(angle) * ball.speed * dir;
    ball.vy = Math.sin(angle) * ball.speed;
    rally = 0;
    serveTimer = 0.55;
    updateHud();
  }

  function resetGame() {
    p1Score = 0;
    p2Score = 0;
    p1.y = H / 2 - PADDLE_H / 2;
    p2.y = H / 2 - PADDLE_H / 2;
    serve(Math.random() < 0.5 ? 1 : -1);
    updateHud();
  }

  function newGame() {
    resetGame();
    keys.w = keys.s = keys.up = keys.down = false;
    setMode('playing');
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') {
      showOverlay('Paused', 'Match frozen mid-rally.', 'Resume', 'Press Esc or P to resume, or R to restart');
    }
  }

  function showOverlay(title, text, btn, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = btn;
    ui.hint.textContent = hint;
  }

  function togglePause() {
    if (mode === 'playing') { keys.w = keys.s = keys.up = keys.down = false; setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function updateHud() {
    ui.p1.textContent = String(p1Score);
    ui.p2.textContent = String(p2Score);
    ui.rally.textContent = String(rally);
    ui.best.textContent = String(best);
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function toggleMode() {
    twoPlayer = !twoPlayer;
    ui.modeBtn.textContent = twoPlayer ? 'Mode: 2P local' : 'Mode: 1P vs AI';
    ui.modeBtn.setAttribute('aria-pressed', String(twoPlayer));
    if (mode === 'playing' || mode === 'paused') newGame();
  }

  function bouncePaddle(paddle, dir) {
    const center = paddle.y + PADDLE_H / 2;
    const hit = Math.max(-1, Math.min(1, (ball.y - center) / (PADDLE_H / 2)));
    const angle = hit * 1.05;
    ball.speed = Math.min(MAX_SPEED, ball.speed + 26);
    ball.vx = Math.cos(angle) * ball.speed * dir;
    ball.vy = Math.sin(angle) * ball.speed;
    rally += 1;
    if (rally > best) { best = rally; save(BEST_KEY, best); }
    updateHud();
    sfx.hit((ball.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED));
  }

  function update(dt) {
    if (mode !== 'playing') return;

    const leftMove = (keys.s ? 1 : 0) - (keys.w ? 1 : 0) + (!twoPlayer ? (keys.down ? 1 : 0) - (keys.up ? 1 : 0) : 0);
    p1.y = Math.max(8, Math.min(H - PADDLE_H - 8, p1.y + Math.max(-1, Math.min(1, leftMove)) * PADDLE_SPEED * dt));

    if (twoPlayer) {
      const rightMove = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      p2.y = Math.max(8, Math.min(H - PADDLE_H - 8, p2.y + rightMove * PADDLE_SPEED * dt));
    } else {
      const target = ball.vx > 0 ? ball.y - PADDLE_H / 2 : H / 2 - PADDLE_H / 2;
      const diff = target - p2.y;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), AI_SPEED * dt);
      p2.y = Math.max(8, Math.min(H - PADDLE_H - 8, p2.y + step));
    }

    if (serveTimer > 0) { serveTimer = Math.max(0, serveTimer - dt); return; }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.y - BALL_R < 0) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); sfx.wall(); }
    if (ball.y + BALL_R > H) { ball.y = H - BALL_R; ball.vy = -Math.abs(ball.vy); sfx.wall(); }

    if (
      ball.vx < 0 &&
      ball.x - BALL_R <= p1.x + PADDLE_W &&
      ball.x + BALL_R >= p1.x &&
      ball.y + BALL_R >= p1.y &&
      ball.y - BALL_R <= p1.y + PADDLE_H
    ) {
      ball.x = p1.x + PADDLE_W + BALL_R;
      bouncePaddle(p1, 1);
    }

    if (
      ball.vx > 0 &&
      ball.x + BALL_R >= p2.x &&
      ball.x - BALL_R <= p2.x + PADDLE_W &&
      ball.y + BALL_R >= p2.y &&
      ball.y - BALL_R <= p2.y + PADDLE_H
    ) {
      ball.x = p2.x - BALL_R;
      bouncePaddle(p2, -1);
    }

    if (ball.x < -20) {
      p2Score += 1;
      sfx.point();
      if (p2Score >= WIN_SCORE) {
        updateHud();
        setMode('gameover');
        sfx.win();
        showOverlay(twoPlayer ? 'Right wins!' : 'AI wins!', `Final score ${p1Score} - ${p2Score}. Best rally: ${best}.`, 'Play again', 'Press R or Enter to play again');
      } else {
        serve(1);
      }
    } else if (ball.x > W + 20) {
      p1Score += 1;
      sfx.point();
      if (p1Score >= WIN_SCORE) {
        updateHud();
        setMode('gameover');
        sfx.win();
        showOverlay(twoPlayer ? 'Left wins!' : 'You win!', `Final score ${p1Score} - ${p2Score}. Best rally: ${best}.`, 'Play again', 'Press R or Enter to play again');
      } else {
        serve(-1);
      }
    }
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);

    // Center dashed net
    ctx.fillStyle = '#8c8577';
    for (let y = 14; y < H - 14; y += 26) ctx.fillRect(W / 2 - 2, y, 4, 14);

    // Big background score
    ctx.fillStyle = 'rgba(20, 20, 20, 0.1)';
    ctx.font = '700 120px ui-monospace, Consolas, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p1Score), W * 0.25, H * 0.5);
    ctx.fillText(String(p2Score), W * 0.75, H * 0.5);

    // Paddles
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = '#f5b82e';
    ctx.fillRect(p1.x, p1.y, PADDLE_W, PADDLE_H);
    ctx.strokeRect(p1.x + 1.25, p1.y + 1.25, PADDLE_W - 2.5, PADDLE_H - 2.5);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(p2.x, p2.y, PADDLE_W, PADDLE_H);
    ctx.strokeRect(p2.x + 1.25, p2.y + 1.25, PADDLE_W - 2.5, PADDLE_H - 2.5);

    // Ball
    ctx.fillStyle = serveTimer > 0 ? '#d93b2b' : '#141414';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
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
    if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing') {
      if (e.code === 'KeyW') keys.w = true;
      if (e.code === 'KeyS') keys.s = true;
      if (e.code === 'ArrowUp') keys.up = true;
      if (e.code === 'ArrowDown') keys.down = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW') keys.w = false;
    if (e.code === 'KeyS') keys.s = false;
    if (e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'ArrowDown') keys.down = false;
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
  bindClick(ui.modeBtn, toggleMode);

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
