/* Air Flit - original one-button gate flyer. No external dependencies. */
(() => {
  'use strict';

  const W = 520;
  const H = 600;
  const GRAVITY = 1280;
  const BOOST = -390;
  const BIRD_X = 135;
  const BIRD_R = 14;
  const GATE_W = 64;
  const BEST_KEY = 'orcaArcade.airFlit.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'),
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
  function tone(type, from, to, dur, vol) {
    if (muted || !audio) return;
    const start = audio.currentTime;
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
    flap: () => tone('triangle', 340, 580, 0.08, 0.09),
    pass: () => tone('sine', 640, 880, 0.09, 0.1),
    crash: () => tone('sawtooth', 220, 55, 0.32, 0.14),
  };

  let mode = 'start';
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let birdY = H / 2;
  let birdVy = 0;
  let gates = [];
  let spawnTimer = 0;
  const clouds = Array.from({ length: 8 }, (_, i) => ({
    x: i * 90, y: 60 + (i * 57) % 340, w: 54 + (i % 3) * 20, speed: 24 + (i % 3) * 10,
  }));

  function currentSpeed() { return Math.min(310, 195 + score * 4); }
  function currentGap() { return Math.max(128, 168 - Math.floor(score / 4) * 4); }

  function spawnGate() {
    const gap = currentGap();
    const pad = 75;
    const topH = pad + Math.random() * (H - pad * 2 - gap);
    gates.push({ x: W + 20, topH, gap, passed: false });
  }

  function resetGame() {
    score = 0;
    birdY = H / 2;
    birdVy = 0;
    gates = [];
    spawnTimer = 0.5;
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
      showOverlay('Paused', 'Flight paused mid-air.', 'Resume', 'Press Esc or P to resume, or R to restart');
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
    ui.score.textContent = String(score);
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

  function boost() {
    if (mode !== 'playing') return;
    birdVy = BOOST;
    sfx.flap();
  }

  function crash() {
    sfx.crash();
    setMode('gameover');
    const note = score > 0 && score === best ? ' New best run!' : '';
    showOverlay('Crashed', `Passed ${score} gate${score === 1 ? '' : 's'}.${note}`, 'Play again', 'Press R or Enter to play again');
  }

  function update(dt) {
    if (mode === 'paused') return;

    for (const c of clouds) {
      c.x -= c.speed * dt;
      if (c.x + c.w < 0) c.x = W + 20;
    }

    if (mode !== 'playing') return;

    birdVy += GRAVITY * dt;
    birdY += birdVy * dt;

    if (birdY - BIRD_R < 0 || birdY + BIRD_R > H) {
      crash();
      return;
    }

    const speed = currentSpeed();
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnGate();
      spawnTimer = 1.6;
    }

    for (const g of gates) {
      g.x -= speed * dt;
      if (!g.passed && g.x + GATE_W < BIRD_X) {
        g.passed = true;
        score += 1;
        if (score > best) { best = score; save(BEST_KEY, best); }
        updateHud();
        sfx.pass();
      }
      const inX = BIRD_X + BIRD_R - 2 > g.x && BIRD_X - BIRD_R + 2 < g.x + GATE_W;
      if (inX && (birdY - BIRD_R + 2 < g.topH || birdY + BIRD_R - 2 > g.topH + g.gap)) {
        crash();
        return;
      }
    }
    gates = gates.filter((g) => g.x + GATE_W > -20);
  }

  // Flat forest block with its ink border kept inside the solid area.
  function gateBox(x, y, w, h) {
    ctx.fillStyle = '#166534';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x + 1.25, y + 1.25, w - 2.5, h - 2.5);
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(20, 20, 20, 0.14)';
    for (let y = 20; y < H; y += 20) {
      for (let x = 20; x < W; x += 20) ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }

    // Subtle drifting bars
    ctx.fillStyle = 'rgba(20, 20, 20, 0.12)';
    for (const c of clouds) ctx.fillRect(c.x, c.y, c.w, 10);

    // Gates
    for (const g of gates) {
      gateBox(g.x, -4, GATE_W, g.topH + 4);
      gateBox(g.x, g.topH + g.gap, GATE_W, H + 4 - (g.topH + g.gap));
      gateBox(g.x - 4, g.topH - 12, GATE_W + 8, 12);
      gateBox(g.x - 4, g.topH + g.gap, GATE_W + 8, 12);
    }

    // Flyer
    ctx.save();
    ctx.translate(BIRD_X, birdY);
    ctx.rotate(Math.max(-0.55, Math.min(0.85, birdVy / 520)));
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#f5b82e';
    ctx.beginPath();
    ctx.arc(0, 0, BIRD_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d93b2b';
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(20, 0);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.arc(5, -4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  canvas.addEventListener('pointerdown', () => { unlockAudio(); if (mode === 'playing') boost(); });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'Space' || e.code === 'ArrowUp') e.preventDefault();
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing' && (e.code === 'Space' || e.code === 'ArrowUp')) boost();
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
