(() => {
  'use strict';

  const STORAGE_BEST = 'orcaArcade.mazeEscape.best';
  const STORAGE_MUTE = 'orcaArcade.muted';
  const isEn = () => localStorage.getItem('orcaArcade.lang') === 'en';

  const TEXT = {
    ko: {
      title: '미로 탈출',
      back: '← 아케이드',
      time: '시간',
      moves: '이동',
      best: '최고',
      pause: '일시정지',
      resume: '계속하기',
      restart: '다시 시작',
      muteOn: '소리 켬',
      muteOff: '음소거',
      stages: { 11: '초급 미로', 15: '중급 미로', 19: '고급 미로' },
      introText: '출발점(파랑)에서 출구 깃발(초록)까지 가장 빠르게 이동하세요. 매 판 미로가 새로 생성됩니다.',
      startBtn: '게임 시작',
      introHint: 'Space / Enter 또는 방향키로 시작',
      pausedTitle: '일시정지',
      pausedText: '잠시 숨을 고르세요. 준비되면 계속 진행하세요.',
      pausedHint: 'Esc / P / Space로 계속',
      clearTitle: '탈출 성공!',
      clearText: (sec, moves, isNew) =>
        `${sec}초 · ${moves}회 이동으로 탈출했습니다.${isNew ? ' ★ 새 기록!' : ''}`,
      nextBtn: '새 미로 도전',
      clearHint: 'Space / Enter로 새 미로 시작',
      ctrlMove: '이동',
      ctrlPause: '일시정지',
      ctrlRestart: '다시 시작',
      ctrlMute: '소리',
    },
    en: {
      title: 'Maze Escape',
      back: '← Arcade',
      time: 'Time',
      moves: 'Moves',
      best: 'Best',
      pause: 'Pause',
      resume: 'Resume',
      restart: 'Restart',
      muteOn: 'Sound On',
      muteOff: 'Muted',
      stages: { 11: 'Easy Maze', 15: 'Normal Maze', 19: 'Hard Maze' },
      introText: 'Race from the blue start marker to the green exit flag. A fresh maze is generated every run.',
      startBtn: 'Start Game',
      introHint: 'Press Space / Enter or Arrow keys',
      pausedTitle: 'Paused',
      pausedText: 'Take a breather. Resume whenever you are ready.',
      pausedHint: 'Press Esc / P / Space to resume',
      clearTitle: 'Escaped!',
      clearText: (sec, moves, isNew) =>
        `Cleared in ${sec}s with ${moves} moves.${isNew ? ' ★ New Best!' : ''}`,
      nextBtn: 'New Maze',
      clearHint: 'Press Space / Enter for a new maze',
      ctrlMove: 'Move',
      ctrlPause: 'Pause',
      ctrlRestart: 'Restart',
      ctrlMute: 'Sound',
    },
  };

  const t = () => (isEn() ? TEXT.en : TEXT.ko);

  const COLORS = {
    paper: '#f5f0e6',
    card: '#fffdf8',
    ink: '#141414',
    trail: '#dbeafe',
    trailLine: '#93c5fd',
    start: '#1d4ed8',
    exit: '#166534',
    player: '#f5b82e',
    accent: '#d93b2b',
    gridDot: 'rgba(20, 20, 20, 0.08)',
  };

  const canvas = document.getElementById('mazeCanvas');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const overlayBtn = document.getElementById('overlayBtn');
  const overlayHint = document.getElementById('overlayHint');
  const timeVal = document.getElementById('timeVal');
  const movesVal = document.getElementById('movesVal');
  const bestVal = document.getElementById('bestVal');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const muteBtn = document.getElementById('muteBtn');
  const stageTag = document.getElementById('stageTag');
  const sizeButtons = Array.from(document.querySelectorAll('.size-btn'));

  let audioCtx = null;
  let muted = localStorage.getItem(STORAGE_MUTE) === 'true';

  let size = 11;
  let grid = [];
  let visited = new Set();
  let player = { x: 1, y: 1 };
  let startCell = { x: 1, y: 1 };
  let exitCell = { x: 9, y: 9 };
  let moves = 0;
  let elapsedMs = 0;
  let state = 'title'; // title | playing | paused | clear
  let rafId = 0;
  let lastFrame = 0;
  let bumpFlash = 0;
  let bestMap = loadBestMap();

  function loadBestMap() {
    try {
      const raw = localStorage.getItem(STORAGE_BEST);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveBestMap() {
    try {
      localStorage.setItem(STORAGE_BEST, JSON.stringify(bestMap));
    } catch {
      // ignore quota errors
    }
  }

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, dur, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playStep() { tone(420, 0.055, 'triangle', 0.06); }
  function playBump() { tone(135, 0.09, 'square', 0.05); }
  function playClear() {
    tone(523.25, 0.14, 'triangle', 0.09, 0);
    tone(659.25, 0.14, 'triangle', 0.09, 0.1);
    tone(783.99, 0.18, 'triangle', 0.1, 0.2);
    tone(1046.5, 0.34, 'triangle', 0.11, 0.32);
  }

  function generateMaze(n) {
    // 1 = wall, 0 = path
    const m = Array.from({ length: n }, () => Array(n).fill(1));
    const stack = [{ x: 1, y: 1 }];
    m[1][1] = 0;

    const dirs = [
      { dx: 0, dy: -2 },
      { dx: 2, dy: 0 },
      { dx: 0, dy: 2 },
      { dx: -2, dy: 0 },
    ];

    while (stack.length > 0) {
      const cur = stack[stack.length - 1];
      const neighbors = [];
      for (const d of dirs) {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        if (nx > 0 && nx < n - 1 && ny > 0 && ny < n - 1 && m[ny][nx] === 1) {
          neighbors.push({ nx, ny, wx: cur.x + d.dx / 2, wy: cur.y + d.dy / 2 });
        }
      }
      if (neighbors.length === 0) {
        stack.pop();
        continue;
      }
      const next = neighbors[Math.floor(Math.random() * neighbors.length)];
      m[next.wy][next.wx] = 0;
      m[next.ny][next.nx] = 0;
      stack.push({ x: next.nx, y: next.ny });
    }

    return m;
  }

  function keyOf(x, y) {
    return `${x},${y}`;
  }

  function formatTime(ms) {
    return (ms / 1000).toFixed(1).padStart(4, '0');
  }

  function applyStaticText() {
    const tr = t();
    document.documentElement.lang = isEn() ? 'en' : 'ko';
    document.title = `${tr.title} · Orca Arcade`;
    document.getElementById('backLink').textContent = tr.back;
    document.getElementById('lblTime').textContent = tr.time;
    document.getElementById('lblMoves').textContent = tr.moves;
    document.getElementById('lblBest').textContent = tr.best;
    restartBtn.textContent = tr.restart;
    pauseBtn.textContent = state === 'paused' ? tr.resume : tr.pause;
    muteBtn.textContent = muted ? tr.muteOff : tr.muteOn;
    muteBtn.setAttribute('aria-pressed', String(muted));
    stageTag.textContent = tr.stages[size] || `${size}×${size}`;
    document.getElementById('ctrlMove').textContent = tr.ctrlMove;
    document.getElementById('ctrlPause').textContent = tr.ctrlPause;
    document.getElementById('ctrlRestart').textContent = tr.ctrlRestart;
    document.getElementById('ctrlMute').textContent = tr.ctrlMute;
  }

  function updateHud() {
    timeVal.textContent = formatTime(elapsedMs);
    movesVal.textContent = String(moves);
    const best = bestMap[String(size)];
    bestVal.textContent = typeof best === 'number' ? formatTime(best) : '--.-';
    stageTag.textContent = t().stages[size] || `${size}×${size}`;
  }

  function showOverlay(title, text, btnText, hint) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayBtn.textContent = btnText;
    overlayHint.textContent = hint;
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function buildNewMaze() {
    grid = generateMaze(size);
    startCell = { x: 1, y: 1 };
    exitCell = { x: size - 2, y: size - 2 };
    player = { x: 1, y: 1 };
    visited = new Set([keyOf(1, 1)]);
    moves = 0;
    elapsedMs = 0;
    bumpFlash = 0;
    updateHud();
    draw();
  }

  function startGame() {
    buildNewMaze();
    state = 'playing';
    hideOverlay();
    pauseBtn.textContent = t().pause;
    lastFrame = performance.now();
    loop(lastFrame);
  }

  function togglePause(forcePause = null) {
    if (state !== 'playing' && state !== 'paused') return;
    const shouldPause = forcePause === null ? state === 'playing' : forcePause;
    if (shouldPause && state === 'playing') {
      state = 'paused';
      cancelAnimationFrame(rafId);
      pauseBtn.textContent = t().resume;
      const tr = t();
      showOverlay(tr.pausedTitle, tr.pausedText, tr.resume, tr.pausedHint);
    } else if (!shouldPause && state === 'paused') {
      state = 'playing';
      hideOverlay();
      pauseBtn.textContent = t().pause;
      lastFrame = performance.now();
      loop(lastFrame);
    }
  }

  function toggleMute() {
    muted = !muted;
    localStorage.setItem(STORAGE_MUTE, String(muted));
    muteBtn.textContent = muted ? t().muteOff : t().muteOn;
    muteBtn.setAttribute('aria-pressed', String(muted));
  }

  function movePlayer(dx, dy) {
    if (state === 'title') {
      startGame();
    }
    if (state !== 'playing') return;

    const nx = player.x + dx;
    const ny = player.y + dy;
    if (ny < 0 || ny >= size || nx < 0 || nx >= size || grid[ny][nx] === 1) {
      bumpFlash = 1;
      playBump();
      draw();
      return;
    }

    player.x = nx;
    player.y = ny;
    moves += 1;
    visited.add(keyOf(nx, ny));
    playStep();
    updateHud();
    draw();

    if (nx === exitCell.x && ny === exitCell.y) {
      finishGame();
    }
  }

  function finishGame() {
    state = 'clear';
    cancelAnimationFrame(rafId);
    playClear();
    const key = String(size);
    const prev = bestMap[key];
    const isNew = typeof prev !== 'number' || elapsedMs < prev;
    if (isNew) {
      bestMap[key] = Math.round(elapsedMs);
      saveBestMap();
    }
    updateHud();
    const tr = t();
    showOverlay(
      tr.clearTitle,
      tr.clearText((elapsedMs / 1000).toFixed(2), moves, isNew),
      tr.nextBtn,
      tr.clearHint
    );
  }

  function loop(now) {
    if (state !== 'playing') return;
    const dt = Math.min(80, now - lastFrame);
    lastFrame = now;
    elapsedMs += dt;
    if (bumpFlash > 0) {
      bumpFlash = Math.max(0, bumpFlash - dt / 160);
    }
    timeVal.textContent = formatTime(elapsedMs);
    if (bumpFlash > 0) draw();
    rafId = requestAnimationFrame(loop);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width * dpr));
    const h = Math.max(240, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    draw();
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    const cell = Math.floor(Math.min(w, h) / size);
    const boardPx = cell * size;
    const ox = Math.floor((w - boardPx) / 2);
    const oy = Math.floor((h - boardPx) / 2);

    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, w, h);

    // Maze surface
    ctx.fillStyle = COLORS.card;
    ctx.fillRect(ox, oy, boardPx, boardPx);

    // Cells
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const px = ox + x * cell;
        const py = oy + y * cell;
        if (grid[y][x] === 1) {
          ctx.fillStyle = COLORS.ink;
          ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
        } else if (visited.has(keyOf(x, y))) {
          ctx.fillStyle = COLORS.trail;
          ctx.fillRect(px, py, cell, cell);
          ctx.fillStyle = COLORS.trailLine;
          const dot = Math.max(2, Math.floor(cell * 0.16));
          ctx.fillRect(px + (cell - dot) / 2, py + (cell - dot) / 2, dot, dot);
        }
      }
    }

    // Start marker
    const sx = ox + startCell.x * cell;
    const sy = oy + startCell.y * cell;
    ctx.fillStyle = COLORS.start;
    const sPad = Math.max(2, Math.floor(cell * 0.18));
    ctx.fillRect(sx + sPad, sy + sPad, cell - sPad * 2, cell - sPad * 2);

    // Exit flag
    const ex = ox + exitCell.x * cell;
    const ey = oy + exitCell.y * cell;
    ctx.fillStyle = COLORS.exit;
    ctx.fillRect(ex + Math.floor(cell * 0.1), ey + Math.floor(cell * 0.1), Math.ceil(cell * 0.8), Math.ceil(cell * 0.8));
    // Flag icon inside exit
    ctx.fillStyle = COLORS.card;
    const poleX = ex + cell * 0.34;
    ctx.fillRect(poleX, ey + cell * 0.22, Math.max(2, cell * 0.08), cell * 0.56);
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.moveTo(poleX + Math.max(2, cell * 0.08), ey + cell * 0.22);
    ctx.lineTo(ex + cell * 0.78, ey + cell * 0.36);
    ctx.lineTo(poleX + Math.max(2, cell * 0.08), ey + cell * 0.5);
    ctx.closePath();
    ctx.fill();

    // Player pawn
    const plx = ox + player.x * cell + cell / 2;
    const ply = oy + player.y * cell + cell / 2;
    const r = Math.max(4, cell * 0.34);

    // Hard offset shadow
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.arc(plx + Math.max(1.5, cell * 0.06), ply + Math.max(1.5, cell * 0.06), r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bumpFlash > 0 ? COLORS.accent : COLORS.player;
    ctx.beginPath();
    ctx.arc(plx, ply, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(2, cell * 0.08);
    ctx.strokeStyle = COLORS.ink;
    ctx.stroke();

    // Cute eyes on player
    ctx.fillStyle = COLORS.ink;
    const er = Math.max(1.2, cell * 0.06);
    ctx.beginPath();
    ctx.arc(plx - r * 0.3, ply - r * 0.1, er, 0, Math.PI * 2);
    ctx.arc(plx + r * 0.3, ply - r * 0.1, er, 0, Math.PI * 2);
    ctx.fill();
  }

  // Size selector
  sizeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSize = Number(btn.dataset.size);
      if (![11, 15, 19].includes(nextSize)) return;
      size = nextSize;
      sizeButtons.forEach((b) => b.classList.toggle('active', b === btn));
      cancelAnimationFrame(rafId);
      buildNewMaze();
      if (state === 'playing' || state === 'paused' || state === 'clear') {
        startGame();
      } else {
        updateHud();
      }
    });
  });

  // Buttons
  overlayBtn.addEventListener('click', () => {
    if (state === 'paused') togglePause(false);
    else startGame();
  });

  pauseBtn.addEventListener('click', () => togglePause());
  restartBtn.addEventListener('click', () => startGame());
  muteBtn.addEventListener('click', () => toggleMute());

  // Touch D-pad
  document.getElementById('dpad').addEventListener('click', (e) => {
    const btn = e.target.closest('.pad-btn');
    if (!btn) return;
    const dir = btn.dataset.dir;
    if (dir === 'up') movePlayer(0, -1);
    else if (dir === 'down') movePlayer(0, 1);
    else if (dir === 'left') movePlayer(-1, 0);
    else if (dir === 'right') movePlayer(1, 0);
  });

  // Canvas tap direction
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const cellCss = Math.min(rect.width, rect.height) / size;
    const ox = (rect.width - cellCss * size) / 2;
    const oy = (rect.height - cellCss * size) / 2;
    const cx = (e.clientX - rect.left - ox) / cellCss;
    const cy = (e.clientY - rect.top - oy) / cellCss;
    const dx = cx - (player.x + 0.5);
    const dy = cy - (player.y + 0.5);
    if (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2) return;
    if (Math.abs(dx) > Math.abs(dy)) movePlayer(dx > 0 ? 1 : -1, 0);
    else movePlayer(0, dy > 0 ? 1 : -1);
  });

  // Keyboard
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'm') {
      toggleMute();
      return;
    }
    if (key === 'r') {
      startGame();
      return;
    }
    if (key === 'escape' || key === 'p') {
      if (state === 'playing' || state === 'paused') {
        e.preventDefault();
        togglePause();
      }
      return;
    }
    if ((key === ' ' || key === 'enter') && state !== 'playing') {
      e.preventDefault();
      if (state === 'paused') togglePause(false);
      else startGame();
      return;
    }
    if (e.key === 'ArrowUp' || key === 'w') {
      e.preventDefault();
      movePlayer(0, -1);
    } else if (e.key === 'ArrowDown' || key === 's') {
      e.preventDefault();
      movePlayer(0, 1);
    } else if (e.key === 'ArrowLeft' || key === 'a') {
      e.preventDefault();
      movePlayer(-1, 0);
    } else if (e.key === 'ArrowRight' || key === 'd') {
      e.preventDefault();
      movePlayer(1, 0);
    }
  });

  window.addEventListener('blur', () => {
    if (state === 'playing') togglePause(true);
  });

  window.addEventListener('resize', resizeCanvas);

  // Init
  applyStaticText();
  buildNewMaze();
  resizeCanvas();
  const tr = t();
  showOverlay(tr.title, tr.introText, tr.startBtn, tr.introHint);
})();
