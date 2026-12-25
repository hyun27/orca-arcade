/* Stack Tower - original timing block slicer. No external dependencies. */
(() => {
  'use strict';

  const W = 520;
  const H = 600;
  const SLAB_H = 28;
  const BASE_W = 240;
  const PERFECT_TOL = 5;
  const COLORS = ['#5fd4c4', '#8fa8ff', '#a78bfa', '#ff6f91', '#ff9f43', '#ffc14d'];
  const BEST_KEY = 'orcaArcade.stackTower.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), combo: $('combo'),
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
    drop: () => tone('triangle', 260, 190, 0.08, 0.1),
    perfect: (c) => tone('triangle', 440 + Math.min(c, 8) * 55, 660 + Math.min(c, 8) * 65, 0.14, 0.13),
    over: () => tone('sawtooth', 220, 60, 0.35, 0.14),
  };

  let mode = 'start';
  let stack = [];
  let moving = null;
  let debris = [];
  let score = 0;
  let combo = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let camY = 0;
  let flash = 0;

  function slabColor(idx) { return COLORS[idx % COLORS.length]; }

  function spawnMover() {
    const top = stack[stack.length - 1];
    const fromLeft = stack.length % 2 === 1;
    const speed = Math.min(440, 195 + stack.length * 10);
    moving = {
      x: fromLeft ? -top.w : W,
      y: top.y - SLAB_H,
      w: top.w,
      vx: fromLeft ? speed : -speed,
      color: slabColor(stack.length),
    };
  }

  function resetGame() {
    score = 0;
    combo = 0;
    camY = 0;
    flash = 0;
    debris = [];
    stack = [{ x: (W - BASE_W) / 2, y: H - SLAB_H * 2, w: BASE_W, color: slabColor(0) }];
    spawnMover();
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
      showOverlay('Paused', 'Tower held steady.', 'Resume', 'Press Esc or P to resume, or R to restart');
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
    ui.combo.textContent = String(combo);
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function dropSlab() {
    if (mode !== 'playing' || !moving) return;
    const prev = stack[stack.length - 1];
    const diff = moving.x - prev.x;
    const absDiff = Math.abs(diff);

    if (absDiff <= PERFECT_TOL) {
      combo += 1;
      const grow = combo >= 3 ? Math.min(8, BASE_W - prev.w) : 0;
      const nextW = prev.w + grow;
      const nextX = prev.x - grow / 2;
      stack.push({ x: nextX, y: moving.y, w: nextW, color: moving.color });
      flash = 0.25;
      sfx.perfect(combo);
    } else {
      combo = 0;
      const left = Math.max(moving.x, prev.x);
      const right = Math.min(moving.x + moving.w, prev.x + prev.w);
      const overlap = right - left;
      if (overlap <= 0) {
        debris.push({ x: moving.x, y: moving.y, w: moving.w, vx: Math.sign(diff) * 80, vy: -40, color: moving.color });
        moving = null;
        sfx.over();
        setMode('gameover');
        const note = score > 0 && score === best ? ' New best height!' : '';
        showOverlay('Missed!', `Tower height: ${score}.${note}`, 'Play again', 'Press R or Enter to play again');
        return;
      }
      const cutX = diff > 0 ? right : moving.x;
      const cutW = moving.w - overlap;
      debris.push({ x: cutX, y: moving.y, w: cutW, vx: Math.sign(diff) * 90, vy: -60, color: moving.color });
      stack.push({ x: left, y: moving.y, w: overlap, color: moving.color });
      sfx.drop();
    }

    score += 1;
    if (score > best) { best = score; save(BEST_KEY, best); }
    updateHud();
    spawnMover();
  }

  function update(dt) {
    if (mode === 'paused') return;
    flash = Math.max(0, flash - dt);

    if (mode === 'playing' && moving) {
      moving.x += moving.vx * dt;
      if (moving.x + moving.w > W + 40 && moving.vx > 0) moving.vx = -moving.vx;
      if (moving.x < -40 && moving.vx < 0) moving.vx = -moving.vx;
    }

    const topY = stack[stack.length - 1].y;
    const targetCam = Math.max(0, H * 0.52 - topY);
    camY += (targetCam - camY) * Math.min(1, dt * 6);

    for (const d of debris) {
      d.vy += 680 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    debris = debris.filter((d) => d.y - camY < H + 80);
  }

  function render() {
    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, W, H);

    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 193, 77, ${flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.save();
    ctx.translate(0, camY);

    for (const s of stack) {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x, s.y, s.w, SLAB_H - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(s.x, s.y, s.w, 4);
    }

    if (moving && mode !== 'gameover') {
      ctx.fillStyle = moving.color;
      ctx.fillRect(moving.x, moving.y, moving.w, SLAB_H - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(moving.x, moving.y, moving.w, 4);
    }

    for (const d of debris) {
      ctx.fillStyle = d.color;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(d.x, d.y, d.w, SLAB_H - 2);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  canvas.addEventListener('pointerdown', () => { unlockAudio(); if (mode === 'playing') dropSlab(); });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'Space') e.preventDefault();
    unlockAudio();

    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'playing' && e.code === 'Space') dropSlab();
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
