/* Spore Crawler - original obstacle-field shooter. No external dependencies. */
(() => {
  'use strict';

  const W = 800;
  const H = 600;
  const STEP = 1 / 120;
  const BEST_KEY = 'orcaArcade.sporeCrawler.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const CELL = 25;
  const COLS = W / CELL;
  const ROWS = H / CELL;
  const ZONE_ROW = 18; // the player is confined to this row and below
  const POD_HP = 3;
  const PLAYER_R = 10;
  const PLAYER_SPEED = 330;
  const SHOT_SPEED = 720;
  const SHOT_COOLDOWN = 0.14;

  const KEY_DIR = {
    ArrowUp: 'up', KeyW: 'up', ArrowLeft: 'left', KeyA: 'left',
    ArrowDown: 'down', KeyS: 'down', ArrowRight: 'right', KeyD: 'right',
  };

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), stage: $('wave'), lives: $('lives'),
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
    fire: () => tone('triangle', 980, 380, 0.07, 0.07),
    pod: () => tone('square', 190, 110, 0.05, 0.05),
    podGone: () => tone('sine', 320, 90, 0.12, 0.1),
    segment: () => tone('square', 520, 150, 0.1, 0.08),
    split: () => [620, 440].forEach((f, i) => tone('square', f, f * 0.6, 0.09, 0.07, i * 0.06)),
    lost: () => tone('sawtooth', 260, 40, 0.7, 0.15),
    wave: () => [330, 440, 660].forEach((f, i) => tone('triangle', f, f, 0.16, 0.11, i * 0.09)),
  };

  let mode = 'start'; // start | playing | paused | gameover
  let phase = 'run'; // run | dying | clear
  let phaseTime = 0;
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let startBest = best;
  let stage = 1;
  let lives = 3;
  let clock = 0;
  let player = null;
  let pods = new Map(); // cell key -> remaining hits
  let crawlers = [];
  let shots = [];
  let particles = [];
  const keys = { up: false, left: false, down: false, right: false, fire: false };

  const keyOf = (c, r) => r * COLS + c;
  const centre = (i) => (i + 0.5) * CELL;
  const inField = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
  const hasPod = (c, r) => inField(c, r) && pods.has(keyOf(c, r));

  // Setup
  function growPods(goal) {
    // The player zone gets only a light scattering so there is room to dodge.
    for (let tries = 0; pods.size < goal && tries < 2000; tries++) {
      const c = Math.floor(Math.random() * COLS);
      const r = 1 + Math.floor(Math.random() * (ROWS - 3));
      if (r >= ZONE_ROW && (Math.random() > 0.3 || Math.abs(centre(c) - player.x) < 70)) continue;
      if (!pods.has(keyOf(c, r))) pods.set(keyOf(c, r), POD_HP);
    }
  }

  // Crawlers queue up off-screen and march in along the top row.
  function addCrawler(length, dx, row) {
    const segs = [];
    for (let i = 0; i < length; i++) {
      const c = dx > 0 ? -1 - i : COLS + i;
      segs.push({ c, r: row, pc: c, pr: row, dx });
    }
    crawlers.push({ segs, dy: 1, t: 0 });
  }

  function spawnWave() {
    crawlers = [];
    addCrawler(Math.min(20, 10 + stage), stage % 2 ? 1 : -1, 0);
    // Later waves add lone scouts, entering from alternating sides.
    for (let i = 0; i < Math.min(5, stage - 1); i++) addCrawler(1, i % 2 ? 1 : -1, 2 + i * 2);
    growPods(Math.min(75, 42 + stage * 4));
  }

  function placePlayer() {
    player = { x: W / 2, y: centre(ROWS - 2), cooldown: 0, shield: 1.6 };
    for (const key of [...pods.keys()]) {
      const dx = centre(key % COLS) - player.x;
      const dy = centre(Math.floor(key / COLS)) - player.y;
      if (Math.hypot(dx, dy) < 60) pods.delete(key);
    }
  }

  function resetGame() {
    score = 0;
    startBest = best;
    stage = 1;
    lives = 3;
    pods = new Map();
    shots = [];
    particles = [];
    phase = 'run';
    placePlayer();
    spawnWave();
    clearInput();
    updateHud();
  }

  function newGame() {
    resetGame();
    setMode('playing');
  }

  // Input
  function clearInput() { for (const k of Object.keys(keys)) keys[k] = false; }
  function setKey(code, down) {
    if (code === 'Space') keys.fire = down;
    else if (KEY_DIR[code]) keys[KEY_DIR[code]] = down;
  }
  const pressKey = (code) => setKey(code, true);
  const releaseKey = (code) => setKey(code, false);

  // Player
  function touchesPod(x, y) {
    const c0 = Math.floor((x - PLAYER_R) / CELL);
    const c1 = Math.floor((x + PLAYER_R) / CELL);
    const r0 = Math.floor((y - PLAYER_R) / CELL);
    const r1 = Math.floor((y + PLAYER_R) / CELL);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (hasPod(c, r)) return true;
    return false;
  }

  function updatePlayer(dt) {
    let mx = Number(keys.right) - Number(keys.left);
    let my = Number(keys.down) - Number(keys.up);
    if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
    const nx = Math.min(W - PLAYER_R - 1, Math.max(PLAYER_R + 1, player.x + mx * PLAYER_SPEED * dt));
    const ny = Math.min(H - PLAYER_R - 1, Math.max(ZONE_ROW * CELL + PLAYER_R + 1, player.y + my * PLAYER_SPEED * dt));
    // Pods block movement; each axis is tested alone so the craft slides along them.
    if (!touchesPod(nx, player.y)) player.x = nx;
    if (!touchesPod(player.x, ny)) player.y = ny;

    player.shield = Math.max(0, player.shield - dt);
    player.cooldown = Math.max(0, player.cooldown - dt);
    if (keys.fire && player.cooldown === 0) {
      shots.push({ x: player.x, y: player.y - 14 });
      player.cooldown = SHOT_COOLDOWN;
      sfx.fire();
    }
  }

  // Crawlers move one cell per tick and are drawn between their last two cells.
  const tickTime = () => Math.max(0.05, 0.118 - stage * 0.007);

  function stepCrawler(cr) {
    const { segs } = cr;
    for (let i = segs.length - 1; i > 0; i--) {
      const s = segs[i];
      const ahead = segs[i - 1];
      s.pc = s.c;
      s.pr = s.r;
      s.c = ahead.c;
      s.r = ahead.r;
      s.dx = ahead.dx;
    }
    const head = segs[0];
    head.pc = head.c;
    head.pr = head.r;
    if (head.c < 0) head.dx = 1;
    if (head.c >= COLS) head.dx = -1;
    const next = head.c + head.dx;
    const entering = head.c < 0 || head.c >= COLS;
    if (entering || (next >= 0 && next < COLS && !hasPod(next, head.r))) {
      head.c = next;
    } else {
      // Blocked: shift one row and turn around. Low crawlers patrol the player zone.
      if (head.r >= ROWS - 1) cr.dy = -1;
      else if (cr.dy < 0 && head.r <= ZONE_ROW) cr.dy = 1;
      head.r += cr.dy;
      head.dx = -head.dx;
    }
    // Anything the head is forced onto gets crushed.
    if (hasPod(head.c, head.r)) pods.delete(keyOf(head.c, head.r));
  }

  function segPos(cr, s) {
    const k = Math.min(1, cr.t / tickTime());
    return { x: centre(s.pc + (s.c - s.pc) * k), y: centre(s.pr + (s.r - s.pr) * k) };
  }

  function updateCrawlers(dt) {
    const tick = tickTime();
    for (const cr of crawlers) {
      cr.t += dt;
      while (cr.t >= tick) { cr.t -= tick; stepCrawler(cr); }
    }
  }

  // Removes segment `i`, leaves a pod there, and splits what remains in two.
  function hitSegment(cr, i) {
    const seg = cr.segs[i];
    const { x, y } = segPos(cr, seg);
    const front = cr.segs.slice(0, i);
    const rear = cr.segs.slice(i + 1);
    const parts = [front, rear].filter((segs) => segs.length)
      .map((segs) => ({ segs, dy: cr.dy, t: cr.t }));
    crawlers.splice(crawlers.indexOf(cr), 1, ...parts);

    const clear = Math.abs(centre(seg.c) - player.x) > CELL || Math.abs(centre(seg.r) - player.y) > CELL;
    if (inField(seg.c, seg.r) && clear) pods.set(keyOf(seg.c, seg.r), POD_HP);
    addScore(i === 0 ? 100 : 20);
    burst(x, y, i === 0 ? '#d93b2b' : '#166534', 12);
    if (parts.length === 2) sfx.split();
    else sfx.segment();
  }

  function shotHits(shot) {
    for (const cr of crawlers) {
      for (let i = 0; i < cr.segs.length; i++) {
        const p = segPos(cr, cr.segs[i]);
        if (Math.abs(p.x - shot.x) < 13 && Math.abs(p.y - shot.y) < 14) { hitSegment(cr, i); return true; }
      }
    }
    const c = Math.floor(shot.x / CELL);
    const r = Math.floor(shot.y / CELL);
    if (!hasPod(c, r)) return false;
    const key = keyOf(c, r);
    const hp = pods.get(key) - 1;
    if (hp > 0) {
      pods.set(key, hp);
      sfx.pod();
    } else {
      pods.delete(key);
      addScore(5);
      burst(centre(c), centre(r), '#6d28d9', 8);
      sfx.podGone();
    }
    return true;
  }

  function updateShots(dt) {
    shots = shots.filter((s) => {
      s.y -= SHOT_SPEED * dt;
      return s.y > -10 && !shotHits(s);
    });
  }

  function losePlayer() {
    lives -= 1;
    updateHud();
    burst(player.x, player.y, '#d93b2b', 30);
    sfx.lost();
    shots = [];
    phase = 'dying';
    phaseTime = 1.2;
  }

  // After a lost life the surviving segments regroup and re-enter from the top.
  function regroup() {
    const left = crawlers.reduce((n, cr) => n + cr.segs.length, 0);
    crawlers = [];
    addCrawler(left, Math.random() < 0.5 ? 1 : -1, 0);
    placePlayer();
    phase = 'run';
  }

  function update(dt) {
    if (mode !== 'playing') return;
    clock += dt;
    updateParticles(dt);

    if (phase === 'dying') {
      phaseTime -= dt;
      if (phaseTime > 0) return;
      if (lives <= 0) gameOver();
      else regroup();
      return;
    }

    updatePlayer(dt);
    updateCrawlers(dt);
    updateShots(dt);

    if (phase === 'clear') {
      phaseTime -= dt;
      if (phaseTime <= 0) {
        stage += 1;
        spawnWave();
        updateHud();
        phase = 'run';
      }
      return;
    }
    if (crawlers.length === 0) {
      phase = 'clear';
      phaseTime = 1.4;
      sfx.wave();
      return;
    }
    if (player.shield > 0) return;
    const touching = crawlers.some((cr) => cr.segs.some((s) => {
      const p = segPos(cr, s);
      return Math.hypot(p.x - player.x, p.y - player.y) < PLAYER_R + 10;
    }));
    if (touching) losePlayer();
  }

  // Modes, HUD and overlay
  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
    if (mode === 'paused') {
      showOverlay('Paused', 'The spore field is holding still.', 'Resume', 'Press Esc or P to resume, or R to restart');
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
    showOverlay('Game over', `You scored ${score} and reached wave ${stage}.${note}`, 'Play again', 'Press R or Enter to play again');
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
  function drawPod(c, r, hp) {
    const x = centre(c);
    const y = centre(r);
    const size = 5 + hp * 2;
    ctx.fillStyle = ['#d9c8f7', '#a57bea', '#6d28d9'][hp - 1];
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (c * 7 + r * 3) % 6;
      ctx.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
    }
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#141414';
    ctx.stroke();
    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.arc(x, y, size * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCrawler(cr) {
    for (let i = cr.segs.length - 1; i >= 0; i--) {
      const s = cr.segs[i];
      const { x, y } = segPos(cr, s);
      const wiggle = Math.sin(clock * 18 + i) * 3;
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + wiggle, y - 13);
      ctx.lineTo(x - wiggle, y + 13);
      ctx.stroke();
      ctx.fillStyle = i === 0 ? '#d93b2b' : i % 2 ? '#166534' : '#3f9a5f';
      ctx.beginPath();
      ctx.roundRect(x - 11, y - 9, 22, 18, 7);
      ctx.fill();
      ctx.stroke();
      if (i === 0) {
        ctx.fillStyle = '#fffdf8';
        ctx.fillRect(x + s.dx * 5 - 2, y - 6, 4, 4);
        ctx.fillRect(x + s.dx * 5 - 2, y + 2, 4, 4);
      }
    }
  }

  function render() {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#efe8d8';
    ctx.fillRect(0, ZONE_ROW * CELL, W, H - ZONE_ROW * CELL);
    ctx.fillStyle = 'rgba(20, 20, 20, 0.14)';
    for (let y = CELL; y < H; y += CELL) {
      for (let x = CELL; x < W; x += CELL) ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, ZONE_ROW * CELL, W, 2);

    for (const [key, hp] of pods) drawPod(key % COLS, Math.floor(key / COLS), hp);
    for (const cr of crawlers) drawCrawler(cr);

    ctx.fillStyle = '#141414';
    for (const s of shots) ctx.fillRect(s.x - 2, s.y - 7, 4, 13);

    const visible = phase !== 'dying' && mode !== 'gameover';
    if (visible && !(player.shield > 0 && Math.floor(clock * 12) % 2)) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.fillStyle = '#f5b82e';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(5, -3);
      ctx.lineTo(12, 3);
      ctx.lineTo(9, 11);
      ctx.lineTo(-9, 11);
      ctx.lineTo(-12, 3);
      ctx.lineTo(-5, -3);
      ctx.closePath();
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#141414';
      ctx.stroke();
      ctx.fillStyle = '#141414';
      ctx.fillRect(-3, 1, 6, 6);
      ctx.restore();
    }

    drawParticles();
    if (mode === 'playing' && phase === 'clear') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#141414';
      ctx.strokeStyle = '#fffdf8';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.font = '700 24px ui-monospace, Consolas, Menlo, monospace';
      ctx.strokeText(`WAVE ${stage + 1}`, W / 2, H / 2);
      ctx.fillText(`WAVE ${stage + 1}`, W / 2, H / 2);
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
