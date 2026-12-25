/* Tank Arena - 포탄이 벽에 한 번 튕기는 탑다운 전차전. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.tankArena.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const W = 800;
  const H = 600;
  const CELL = 40;
  const COLS = W / CELL;
  const ROWS = H / CELL;
  const STEP = 1 / 120; // 고정 시뮬레이션 간격
  const MAX_FRAME = 0.1;
  const TAU = Math.PI * 2;
  const SANS = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
  const MOVE_KEYS = {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  };

  const COLOR = {
    ink: '#141414', card: '#fffdf8', sand: '#efe8d8', muted: '#52504a', dot: 'rgba(20, 20, 20, 0.14)', track: 'rgba(20, 20, 20, 0.13)',
    vermilion: '#d93b2b', cobalt: '#1d4ed8', forest: '#166534', ochre: '#f5b82e', plum: '#6d28d9',
  };

  const TANK_R = 14;
  const MUZZLE = 24;
  const MAX_LIVES = 3;
  const PLAYER = { speed: 128, cooldown: 0.32, shellSpeed: 310, maxShells: 4, color: COLOR.ochre };
  const SHELL = { r: 4, bounces: 1, ownerSafe: 0.3 }; // ownerSafe: 쏜 직후 자기 포탄에 맞지 않는 시간
  const RESPAWN_TIME = 1.2;
  const INVULN_TIME = 2;
  const INTRO_TIME = 1.4;
  const CLEAR_TIME = 1.6;
  const FLASH_TIME = 0.35;
  const POPUP_TIME = 0.9;
  const RECOIL_TIME = 0.12;
  const TRACK = { gap: 11, max: 240 };
  const AIM_PREVIEW = 260; // 도탄 경로를 미리 보여 주는 길이
  const SCORE = { bank: 50, clear: 200, life: 500 };

  // bank: 벽에 튕겨 맞히는 각도까지 찾는 적인지 여부
  const ENEMY = {
    S: { name: '정찰', hp: 1, speed: 58, turn: 2.6, cooldown: [1.5, 2.3], shellSpeed: 215, error: 0.07, bank: false, score: 100, color: COLOR.vermilion },
    B: { name: '도탄', hp: 1, speed: 44, turn: 2.4, cooldown: [1.7, 2.5], shellSpeed: 235, error: 0.03, bank: true, score: 200, color: COLOR.cobalt },
    H: { name: '중장갑', hp: 2, speed: 36, turn: 2.0, cooldown: [1.3, 2.0], shellSpeed: 225, error: 0.05, bank: true, score: 300, color: COLOR.plum },
  };

  const AI = {
    think: 0.28,          // 조준 각도를 다시 계산하는 간격
    samples: 72,          // 한 바퀴에서 검사하는 도탄 각도 수
    coarse: 5,            // 각도를 훑을 때의 예측 간격
    fine: 2,              // 발사 직전 확인할 때의 예측 간격
    range: 900,           // 예측 사거리
    minWall: 70,          // 첫 벽까지 이보다 가까우면 쏘지 않는다
    aligned: 0.05,        // 발사를 허용하는 포탑 오차
    chase: 0.55,          // 순찰지를 플레이어 근처로 고를 확률
    chaseCells: [3, 7],
    stuckTime: 0.7,
  };

  // # 벽, P 플레이어, S/B/H 적 전차. 모든 아레나는 직접 설계했다.
  const ARENAS = [
    { name: '네 모서리', accent: COLOR.forest, map: [
      '####################',
      '#..................#',
      '#..............S...#',
      '#...###......###...#',
      '#...#..........#...#',
      '#..................#',
      '#........##........#',
      '#.P......##........#',
      '#........##........#',
      '#..................#',
      '#...#..........#...#',
      '#...###......###...#',
      '#..............S...#',
      '#..................#',
      '####################',
    ] },
    { name: '엇갈린 담장', accent: COLOR.cobalt, map: [
      '####################',
      '#.....#............#',
      '#.....#.........S..#',
      '#.....#.....#......#',
      '#.....#.....#......#',
      '#...........#......#',
      '#...........#...B..#',
      '#.P....##...#......#',
      '#...........#......#',
      '#...........#......#',
      '#.....#.....#......#',
      '#.....#............#',
      '#.....#.........S..#',
      '#.....#............#',
      '####################',
    ] },
    { name: '바람개비', accent: COLOR.vermilion, map: [
      '####################',
      '#..............S...#',
      '#..................#',
      '#...#####....#.....#',
      '#............#.....#',
      '#............#..B..#',
      '#............#.....#',
      '#.P.....####.......#',
      '#.....#............#',
      '#.....#............#',
      '#.....#.........H..#',
      '#.....#....#####...#',
      '#..................#',
      '#..............S...#',
      '####################',
    ] },
    { name: '기둥 숲', accent: COLOR.plum, map: [
      '####################',
      '#................B.#',
      '#..##...##...##....#',
      '#..##...##...##....#',
      '#..................#',
      '#..............S...#',
      '#.....#...##...#...#',
      '#.P...#...##...#.H.#',
      '#.....#...##...#...#',
      '#..............S...#',
      '#..................#',
      '#..##...##...##....#',
      '#..##...##...##....#',
      '#................B.#',
      '####################',
    ] },
    { name: '마지막 요새', accent: COLOR.ochre, map: [
      '####################',
      '#........#.......B.#',
      '#........#.........#',
      '#...##......####...#',
      '#...#..........#...#',
      '#.......#......#.S.#',
      '#.......#..........#',
      '#.P...###....H..H..#',
      '#.......#..........#',
      '#.......#......#.S.#',
      '#...#..........#...#',
      '#...##......####...#',
      '#........#.........#',
      '#........#.......B.#',
      '####################',
    ] },
  ];

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const backCtx = backdrop.getContext('2d');
  const ui = {
    score: $('score'), best: $('best'), stage: $('stage'), lives: $('lives'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  // ---------- 저장소 (사생활 보호 모드 등에서 막혀도 게임은 계속된다) ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 시 무시 */ } }

  // ---------- 합성 사운드 ----------
  let audio = null;
  let muted = load(MUTE_KEY) === '1';

  // 브라우저는 사용자 입력 이후에만 소리를 허용하므로 입력 핸들러에서 호출한다.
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
    fire: () => { noise(0.1, 1400, 0.12); tone('triangle', 260, 90, 0.12, 0.14); },
    enemyFire: () => tone('triangle', 200, 80, 0.12, 0.1),
    ricochet: () => tone('square', 1250, 620, 0.08, 0.045),
    fizzle: () => noise(0.06, 900, 0.06),
    dent: () => tone('square', 340, 190, 0.1, 0.07),
    kill: () => { noise(0.35, 900, 0.22); tone('sawtooth', 220, 60, 0.28, 0.09); },
    death: () => { noise(0.5, 520, 0.3); tone('sawtooth', 180, 40, 0.5, 0.12); },
    clear: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f * 1.01, 0.2, 0.12, i * 0.09)),
    win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f * 1.01, 0.28, 0.13, i * 0.12)),
    gameOver: () => [330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.32, 0.14, i * 0.22)),
  };

  // ---------- 상태 ----------
  let mode = 'start';  // start | playing | paused | gameover
  let phase = 'intro'; // intro | fight | dead | clear
  let phaseTime = 0;
  let score = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let savedBest = best;
  let bestAtStart = best;
  let stage = 0;
  let lives = MAX_LIVES;
  let flash = 0;
  let grid = [];      // grid[row][col] === true 이면 벽
  let openCells = [];
  let spawn = { x: 0, y: 0 };
  let enemies = [];
  let shells = [];
  let particles = [];
  let popups = [];
  let tracks = [];
  let player = makeTank(0, 0, 0);
  const pointer = { x: 0, y: 0, active: false, firing: false };
  const held = new Set();

  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const center = (cell) => ({ x: (cell.col + 0.5) * CELL, y: (cell.row + 0.5) * CELL });
  const cellOf = (p) => ({ col: Math.floor(p.x / CELL), row: Math.floor(p.y / CELL) });
  const angleDiff = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

  function makeTank(x, y, angle) {
    return { x, y, hull: angle, turret: angle, cooldown: 0, recoil: 0, invuln: 0, dent: 0, trackDist: 0 };
  }

  function solidCell(col, row) {
    return col < 0 || row < 0 || col >= COLS || row >= ROWS || grid[row][col];
  }
  const solidAt = (x, y) => solidCell(Math.floor(x / CELL), Math.floor(y / CELL));

  function loadStage(index) {
    stage = index;
    const { map } = ARENAS[index];
    grid = map.map((line) => [...line].map((ch) => ch === '#'));
    openCells = [];
    enemies = [];
    shells = [];
    particles = [];
    popups = [];
    tracks = [];
    map.forEach((line, row) => [...line].forEach((ch, col) => {
      if (ch === '#') return;
      openCells.push({ col, row });
      const p = center({ col, row });
      if (ch === 'P') spawn = p;
      if (ENEMY[ch]) enemies.push(makeEnemy(ch, p));
    }));
    player = makeTank(spawn.x, spawn.y, 0);
    drawBackdrop(backCtx);
    setPhase('intro');
  }

  function makeEnemy(type, p) {
    const spec = ENEMY[type];
    return Object.assign(makeTank(p.x, p.y, Math.PI), {
      type, spec, hp: spec.hp, path: [], stuck: 0, aim: Math.PI, hasShot: false,
      think: Math.random() * AI.think, cooldown: rand(...spec.cooldown),
    });
  }

  function setPhase(next) { phase = next; phaseTime = 0; }

  function resetGame() {
    score = 0;
    bestAtStart = best;
    lives = MAX_LIVES;
    flash = 0;
    loadStage(0);
  }

  function updateHud() {
    setText(ui.score, pad6(score));
    setText(ui.best, pad6(best));
    setText(ui.stage, `${stage + 1}/${ARENAS.length}`);
    setText(ui.lives, `${lives}/${MAX_LIVES}`);
    ui.lives.classList.toggle('low', lives <= 1);
  }

  function addScore(points) {
    score += points;
    best = Math.max(best, score);
  }

  // ---------- 화면 모드와 공용 UI ----------
  const pad6 = (n) => String(n).padStart(6, '0');
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function setMode(next) {
    mode = next;
    ui.overlay.hidden = mode === 'playing';
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    if (mode === 'paused') showOverlay('일시정지', '준비되면 이어서 진행하세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
  }

  function togglePause() {
    if (mode === 'playing') { releaseInput(); saveBest(); setMode('paused'); }
    else if (mode === 'paused') setMode('playing');
  }

  function newGame() {
    saveBest();
    resetGame();
    releaseInput();
    setMode('playing');
  }

  function finishGame(won) {
    const record = score > bestAtStart ? ' 최고 기록을 새로 썼습니다!' : '';
    setMode('gameover');
    if (won) {
      sfx.win();
      showOverlay('아레나 제패!', `다섯 아레나를 모두 정리하고 ${score}점을 얻었습니다.${record}`, '다시 하기', 'Enter 또는 R로 다시 시작');
    } else {
      sfx.gameOver();
      showOverlay('게임 오버', `스테이지 ${stage + 1}에서 멈췄습니다. 점수 ${score}점.${record}`, '다시 하기', 'Enter 또는 R로 다시 시작');
    }
    saveBest();
  }

  function saveBest() {
    if (best > savedBest) { savedBest = best; save(BEST_KEY, best); }
  }

  function setMuted(value) {
    muted = value;
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
  }

  function toggleMute() {
    setMuted(!muted);
    save(MUTE_KEY, muted ? '1' : '0');
    unlockAudio();
  }

  // ---------- 전차 이동 ----------
  // 원형 차체를 주변 벽 칸 밖으로 밀어낸다.
  function resolveWalls(tank) {
    const { col, row } = cellOf(tank);
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = col - 1; c <= col + 1; c++) {
        if (!solidCell(c, r)) continue;
        const nx = clamp(tank.x, c * CELL, (c + 1) * CELL);
        const ny = clamp(tank.y, r * CELL, (r + 1) * CELL);
        const dx = tank.x - nx;
        const dy = tank.y - ny;
        const dist = Math.hypot(dx, dy);
        if (dist >= TANK_R || dist === 0) continue;
        tank.x = nx + (dx / dist) * TANK_R;
        tank.y = ny + (dy / dist) * TANK_R;
      }
    }
  }

  function moveTank(tank, dx, dy, distance, dt) {
    tank.x += dx * distance;
    tank.y += dy * distance;
    resolveWalls(tank);
    // 전후진이 자유로운 차체이므로 가까운 쪽 축으로만 돌린다.
    let turn = angleDiff(Math.atan2(dy, dx), tank.hull);
    if (Math.abs(turn) > Math.PI / 2) turn -= Math.sign(turn) * Math.PI;
    tank.hull += turn * Math.min(1, dt * 14);
    tank.trackDist += distance;
    if (tank.trackDist >= TRACK.gap) {
      tank.trackDist = 0;
      tracks.push({ x: tank.x, y: tank.y, angle: tank.hull });
      if (tracks.length > TRACK.max) tracks.shift();
    }
  }

  function separateTanks() {
    const tanks = phase === 'dead' ? enemies : [player, ...enemies];
    for (let i = 0; i < tanks.length; i++) {
      for (let j = i + 1; j < tanks.length; j++) {
        const a = tanks[i];
        const b = tanks[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const push = (TANK_R * 2 + 2 - dist) / 2;
        if (push <= 0) continue;
        a.x -= (dx / dist) * push; a.y -= (dy / dist) * push;
        b.x += (dx / dist) * push; b.y += (dy / dist) * push;
        resolveWalls(a);
        resolveWalls(b);
      }
    }
  }

  function coolTank(tank, dt) {
    for (const key of ['cooldown', 'recoil', 'invuln', 'dent']) tank[key] = Math.max(0, tank[key] - dt);
  }

  const isHeld = (codes) => codes.some((code) => held.has(code));

  function updatePlayer(dt) {
    const dx = isHeld(MOVE_KEYS.right) - isHeld(MOVE_KEYS.left);
    const dy = isHeld(MOVE_KEYS.down) - isHeld(MOVE_KEYS.up);
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      moveTank(player, dx / len, dy / len, PLAYER.speed * dt, dt);
      // 마우스를 쓰지 않으면 포탑이 진행 방향을 따라간다.
      if (!pointer.active) player.turret += angleDiff(Math.atan2(dy, dx), player.turret) * Math.min(1, dt * 14);
    }
    if (pointer.active && Math.hypot(pointer.x - player.x, pointer.y - player.y) > 4) {
      player.turret = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    }
    if ((pointer.firing || held.has('Space')) && player.cooldown <= 0
      && shells.filter((s) => s.owner === player).length < PLAYER.maxShells) {
      player.cooldown = PLAYER.cooldown;
      fire(player, player.turret, PLAYER.shellSpeed);
      sfx.fire();
    }
  }

  // ---------- 포탄 ----------
  // 포탄을 한 걸음 옮긴다. 실제 포탄, AI 예측, 조준선이 모두 이 함수를 쓴다.
  // 반환값: 'fly' | 'bounce' | 'stop'
  function advance(shell, distance) {
    let hitWall = false;
    const nx = shell.x + shell.dx * distance;
    if (solidAt(nx + Math.sign(shell.dx) * SHELL.r, shell.y)) { shell.dx = -shell.dx; hitWall = true; } else shell.x = nx;
    const ny = shell.y + shell.dy * distance;
    if (solidAt(shell.x, ny + Math.sign(shell.dy) * SHELL.r)) { shell.dy = -shell.dy; hitWall = true; } else shell.y = ny;
    if (!hitWall) return 'fly';
    shell.bounces += 1;
    return shell.bounces > SHELL.bounces ? 'stop' : 'bounce';
  }

  const newShell = (x, y, angle) => ({ x, y, dx: Math.cos(angle), dy: Math.sin(angle), bounces: 0 });

  // 포구가 벽에 박혀 있어도 포탄이 벽을 뚫지 않도록 차체 중심에서 포구까지 걸어 나온다.
  function launch(x, y, angle) {
    const shell = newShell(x, y, angle);
    for (let d = 0; d < MUZZLE; d += 2) advance(shell, 2);
    return shell;
  }

  function fire(tank, angle, speed) {
    const shell = launch(tank.x, tank.y, angle);
    tank.recoil = RECOIL_TIME;
    if (shell.bounces > SHELL.bounces) { burst(shell.x, shell.y, COLOR.muted, 5, 80); return; }
    shells.push(Object.assign(shell, { owner: tank, speed, age: 0, trail: [{ x: shell.x, y: shell.y }] }));
    burst(shell.x, shell.y, COLOR.ochre, 4, 70);
  }

  const touches = (shell, tank, pad = 0) => Math.hypot(shell.x - tank.x, shell.y - tank.y) < TANK_R + SHELL.r + pad;

  function updateShells(dt) {
    for (const s of shells) {
      s.age += dt;
      const result = advance(s, s.speed * dt);
      if (result === 'bounce') { s.trail.push({ x: s.x, y: s.y }); sfx.ricochet(); burst(s.x, s.y, COLOR.ink, 4, 90); }
      if (result === 'stop') { s.dead = true; sfx.fizzle(); burst(s.x, s.y, COLOR.muted, 5, 80); continue; }

      const targets = phase === 'dead' ? enemies : [player, ...enemies];
      for (const tank of targets) {
        if (tank === s.owner && s.age < SHELL.ownerSafe) continue;
        if (tank.gone || !touches(s, tank)) continue;
        s.dead = true;
        hitTank(tank, s);
        break;
      }
    }
    // 포탄끼리 부딪히면 함께 사라진다.
    for (let i = 0; i < shells.length; i++) {
      for (let j = i + 1; j < shells.length; j++) {
        const a = shells[i];
        const b = shells[j];
        if (a.dead || b.dead || Math.hypot(a.x - b.x, a.y - b.y) > SHELL.r * 2 + 2) continue;
        a.dead = b.dead = true;
        sfx.fizzle();
        burst(a.x, a.y, COLOR.ink, 7, 120);
      }
    }
    shells = shells.filter((s) => !s.dead);
    enemies = enemies.filter((e) => !e.gone);
  }

  function hitTank(tank, shell) {
    if (tank === player) {
      if (player.invuln > 0 || phase !== 'fight') return;
      lives -= 1;
      flash = FLASH_TIME;
      sfx.death();
      burst(player.x, player.y, COLOR.ochre, 24, 230);
      burst(player.x, player.y, COLOR.ink, 12, 170);
      setPhase('dead');
      return;
    }
    tank.hp -= 1;
    if (tank.hp > 0) {
      tank.dent = 0.12;
      sfx.dent();
      burst(tank.x, tank.y, tank.spec.color, 6, 120);
      return;
    }
    tank.gone = true;
    sfx.kill();
    burst(tank.x, tank.y, tank.spec.color, 20, 220);
    burst(tank.x, tank.y, COLOR.ink, 10, 160);
    // 적끼리 맞힌 격파는 점수로 치지 않는다.
    if (shell.owner !== player) return;
    const bank = shell.bounces > 0 ? SCORE.bank : 0;
    addScore(tank.spec.score + bank);
    popups.push({ x: tank.x, y: tank.y - 20, text: `${bank ? '도탄 ' : ''}+${tank.spec.score + bank}`, color: COLOR.ink, life: POPUP_TIME });
  }

  // ---------- 적 AI ----------
  // 각도 하나를 실제 포탄 규칙으로 따라가 본다.
  function traceShot(enemy, angle, stride = AI.coarse) {
    const shell = launch(enemy.x, enemy.y, angle);
    if (shell.bounces > 0) return { hit: false, wall: 0 };
    let wall = Infinity;
    let left = false; // 차체를 벗어난 뒤부터 자기 피격을 검사한다
    for (let d = MUZZLE; d < AI.range; d += stride) {
      const result = advance(shell, stride);
      if (result === 'stop') return { hit: false, wall: Math.min(wall, d) };
      if (result === 'bounce') wall = d;
      if (touches(shell, player, -5)) return { hit: true, wall, length: d };
      if (enemies.some((other) => other !== enemy && !other.gone && touches(shell, other, 4))) return { hit: false, wall };
      const onSelf = touches(shell, enemy, 4);
      if (!onSelf) left = true;
      else if (left) return { hit: false, wall };
    }
    return { hit: false, wall };
  }

  const safeShot = (trace) => trace.hit && trace.wall >= AI.minWall;

  function planShot(enemy) {
    const direct = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    enemy.hasShot = false;
    if (safeShot(traceShot(enemy, direct))) {
      enemy.aim = direct + rand(-enemy.spec.error, enemy.spec.error);
      enemy.hasShot = true;
      return;
    }
    if (enemy.spec.bank) {
      let shortest = Infinity;
      const offset = Math.random() * TAU;
      for (let i = 0; i < AI.samples; i++) {
        const angle = offset + (i / AI.samples) * TAU;
        const trace = traceShot(enemy, angle);
        if (!safeShot(trace) || trace.length >= shortest) continue;
        shortest = trace.length;
        enemy.aim = angle;
        enemy.hasShot = true;
      }
    }
    if (!enemy.hasShot) enemy.aim = direct;
  }

  // 칸 중심을 잇는 최단 경로 (너비 우선 탐색)
  function findPath(from, to) {
    const key = (c) => c.row * COLS + c.col;
    const previous = new Map([[key(from), null]]);
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      if (cell.col === to.col && cell.row === to.row) {
        const path = [];
        for (let c = cell; previous.get(key(c)); c = previous.get(key(c))) path.unshift(center(c));
        return path;
      }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = { col: cell.col + dc, row: cell.row + dr };
        if (solidCell(next.col, next.row) || previous.has(key(next))) continue;
        previous.set(key(next), cell);
        queue.push(next);
      }
    }
    return [];
  }

  function pickPatrol(enemy) {
    let choices = openCells;
    if (Math.random() < AI.chase) {
      const p = cellOf(player);
      const near = openCells.filter((c) => {
        const d = Math.abs(c.col - p.col) + Math.abs(c.row - p.row);
        return d >= AI.chaseCells[0] && d <= AI.chaseCells[1];
      });
      if (near.length) choices = near;
    }
    enemy.path = findPath(cellOf(enemy), choices[Math.floor(Math.random() * choices.length)]);
    enemy.stuck = 0;
  }

  function driveEnemy(enemy, dt) {
    if (!enemy.path.length) pickPatrol(enemy);
    const target = enemy.path[0];
    if (!target) return;
    const dx = target.x - enemy.x;
    const dy = target.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) { enemy.path.shift(); return; }
    const move = Math.min(dist, enemy.spec.speed * dt);
    const before = { x: enemy.x, y: enemy.y };
    moveTank(enemy, dx / dist, dy / dist, move, dt);
    // 다른 전차에 막혀 나아가지 못하면 새 순찰지를 고른다.
    const left = Math.hypot(target.x - enemy.x, target.y - enemy.y);
    if (enemy.lastLeft !== undefined && enemy.lastTarget === target && left > enemy.lastLeft - move * 0.3) enemy.stuck += dt;
    else enemy.stuck = 0;
    enemy.lastLeft = Math.min(left, Math.hypot(target.x - before.x, target.y - before.y));
    enemy.lastTarget = target;
    if (enemy.stuck > AI.stuckTime) pickPatrol(enemy);
  }

  function updateEnemies(dt) {
    for (const enemy of enemies) {
      coolTank(enemy, dt);
      driveEnemy(enemy, dt);
      if (phase !== 'fight') continue;
      enemy.think -= dt;
      if (enemy.think <= 0) { enemy.think = AI.think; planShot(enemy); }
      const diff = angleDiff(enemy.aim, enemy.turret);
      enemy.turret += clamp(diff, -enemy.spec.turn * dt, enemy.spec.turn * dt);
      if (!enemy.hasShot || enemy.cooldown > 0 || Math.abs(diff) > AI.aligned || player.invuln > 0) continue;
      // 돌리는 사이 상황이 바뀌었을 수 있으니 쏘기 직전에 다시 확인한다.
      if (!safeShot(traceShot(enemy, enemy.turret, AI.fine))) { enemy.hasShot = false; continue; }
      enemy.cooldown = rand(...enemy.spec.cooldown);
      fire(enemy, enemy.turret, enemy.spec.shellSpeed);
      sfx.enemyFire();
    }
  }

  // ---------- 진행 ----------
  function respawn() {
    // 부활 지점 가까이에 적이 있으면 적과 가장 멀리 떨어진 칸에서 부활한다.
    const gap = (p) => Math.min(Infinity, ...enemies.map((e) => Math.hypot(e.x - p.x, e.y - p.y)));
    let place = spawn;
    if (gap(spawn) < CELL * 3) {
      place = openCells.map(center).reduce((a, b) => (gap(b) > gap(a) ? b : a), spawn);
    }
    player = makeTank(place.x, place.y, 0);
    player.invuln = INVULN_TIME;
    shells = [];
    setPhase('fight');
  }

  function update(dt) {
    if (mode !== 'playing') return;
    phaseTime += dt;
    updateEffects(dt);
    if (phase === 'intro') {
      if (phaseTime >= INTRO_TIME) setPhase('fight');
      return;
    }
    if (phase !== 'dead') { coolTank(player, dt); updatePlayer(dt); }
    updateEnemies(dt);
    separateTanks();
    updateShells(dt);
    if (phase === 'dead') {
      if (phaseTime < RESPAWN_TIME) return;
      if (lives <= 0) finishGame(false);
      else respawn();
    } else if (phase === 'clear') {
      if (phaseTime < CLEAR_TIME) return;
      if (stage + 1 < ARENAS.length) { saveBest(); loadStage(stage + 1); }
      else { addScore(lives * SCORE.life); finishGame(true); }
    } else if (!enemies.length) {
      shells = [];
      addScore(SCORE.clear * (stage + 1));
      sfx.clear();
      setPhase('clear');
    }
  }

  // ---------- 파편과 점수 표시 ----------
  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = power * rand(0.25, 1);
      const life = rand(0.25, 0.65);
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, max: life, size: rand(3, 7), color });
    }
  }

  function updateEffects(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for (const p of popups) { p.y -= 30 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    popups = popups.filter((p) => p.life > 0);
    flash = Math.max(0, flash - dt);
  }

  // ---------- 그리기 ----------
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }

  function drawBackdrop(c) {
    const { accent } = ARENAS[stage];
    c.fillStyle = COLOR.card;
    c.fillRect(0, 0, W, H);
    c.fillStyle = COLOR.dot;
    for (let y = CELL / 2; y < H; y += CELL / 2) for (let x = CELL / 2; x < W; x += CELL / 2) c.fillRect(x - 1, y - 1, 2, 2);

    const eachWall = (draw) => grid.forEach((line, row) => line.forEach((wall, col) => {
      if (wall) draw(col * CELL, row * CELL, col, row, col === 0 || row === 0 || col === COLS - 1 || row === ROWS - 1);
    }));

    c.fillStyle = COLOR.ink;
    eachWall((x, y) => c.fillRect(x + 6, y + 6, CELL + 0.5, CELL + 0.5)); // 하드 오프셋 그림자
    eachWall((x, y, col, row, edge) => {
      c.fillStyle = edge ? accent : COLOR.sand;
      c.fillRect(x, y, CELL + 0.5, CELL + 0.5);
    });
    // 안쪽 블록은 사선 인쇄 무늬로 채운다.
    c.save();
    c.beginPath();
    eachWall((x, y, col, row, edge) => { if (!edge) c.rect(x, y, CELL, CELL); });
    c.clip();
    c.strokeStyle = accent;
    c.lineWidth = 4;
    c.beginPath();
    for (let d = -H; d < W; d += 13) { c.moveTo(d, H); c.lineTo(d + H, 0); }
    c.stroke();
    c.restore();
    // 외곽선은 열린 칸과 맞닿은 변에만 긋는다.
    c.strokeStyle = COLOR.ink;
    c.lineWidth = 3;
    c.lineCap = 'square';
    c.beginPath();
    eachWall((x, y, col, row) => {
      const open = (dc, dr) => grid[row + dr] && grid[row + dr][col + dc] === false;
      if (open(0, -1)) { c.moveTo(x, y); c.lineTo(x + CELL, y); }
      if (open(0, 1)) { c.moveTo(x, y + CELL); c.lineTo(x + CELL, y + CELL); }
      if (open(-1, 0)) { c.moveTo(x, y); c.lineTo(x, y + CELL); }
      if (open(1, 0)) { c.moveTo(x + CELL, y); c.lineTo(x + CELL, y + CELL); }
    });
    c.stroke();
    c.lineCap = 'butt';
  }

  function drawTracks() {
    ctx.fillStyle = COLOR.track;
    for (const t of tracks) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.angle);
      ctx.fillRect(-2, -14, 4, 6);
      ctx.fillRect(-2, 8, 4, 6);
      ctx.restore();
    }
  }

  function drawTank(tank, color, armored) {
    const body = tank.dent > 0 ? COLOR.card : color;
    ctx.save();
    ctx.translate(tank.x, tank.y);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2.5;
    ctx.save();
    ctx.fillStyle = COLOR.ink;
    ctx.translate(3, 3);
    ctx.rotate(tank.hull);
    ctx.fillRect(-16, -15, 32, 30); // 그림자
    ctx.restore();

    ctx.save();
    ctx.rotate(tank.hull);
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(-16, -15, 32, 8);
    ctx.fillRect(-16, 7, 32, 8);
    ctx.fillStyle = COLOR.sand;
    for (let x = -13; x <= 11; x += 6) { ctx.fillRect(x, -13, 2.5, 4); ctx.fillRect(x, 9, 2.5, 4); }
    ctx.fillStyle = body;
    ctx.fillRect(-14, -9, 28, 18);
    ctx.strokeRect(-14, -9, 28, 18);
    ctx.restore();

    ctx.rotate(tank.turret);
    const kick = (tank.recoil / RECOIL_TIME) * 5;
    ctx.fillStyle = body;
    ctx.fillRect(4 - kick, -3.5, MUZZLE - 4, 7);
    ctx.strokeRect(4 - kick, -3.5, MUZZLE - 4, 7);
    circle(ctx, 0, 0, 8.5);
    ctx.fill();
    ctx.stroke();
    if (armored) { circle(ctx, 0, 0, 4); ctx.fillStyle = COLOR.card; ctx.fill(); }
    else { circle(ctx, 0, 0, 2.5); ctx.fillStyle = COLOR.ink; ctx.fill(); }
    ctx.restore();
  }

  function drawAimLine() {
    const shell = launch(player.x, player.y, player.turret);
    if (shell.bounces > SHELL.bounces) return;
    ctx.fillStyle = COLOR.ink;
    for (let d = 0; d < AIM_PREVIEW; d += 4) {
      if (advance(shell, 4) === 'stop') return;
      if (d % 16 === 12) { circle(ctx, shell.x, shell.y, shell.bounces ? 1.6 : 2.2); ctx.fill(); }
    }
  }

  function drawShell(s) {
    // 꼬리는 마지막으로 튕긴 지점을 넘어가지 않는다.
    const from = s.trail[s.trail.length - 1];
    const tail = Math.min(16, Math.hypot(s.x - from.x, s.y - from.y));
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x - s.dx * tail, s.y - s.dy * tail);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    circle(ctx, s.x, s.y, SHELL.r + 1);
    ctx.fillStyle = s.owner === player ? COLOR.ochre : COLOR.vermilion;
    ctx.fill();
    ctx.stroke();
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.font = `900 19px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of popups) {
      ctx.globalAlpha = Math.min(1, (p.life / POPUP_TIME) * 2);
      ctx.strokeStyle = COLOR.card;
      ctx.lineWidth = 5;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    if (flash > 0) {
      ctx.globalAlpha = (flash / FLASH_TIME) * 0.4;
      ctx.fillStyle = COLOR.vermilion;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'miter';
  }

  function drawBanner(text, y) {
    ctx.font = `900 30px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(text).width + 48;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(W / 2 - width / 2 + 5, y - 27, width, 64);
    ctx.fillStyle = COLOR.ochre;
    ctx.fillRect(W / 2 - width / 2, y - 32, width, 64);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - width / 2, y - 32, width, 64);
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(text, W / 2, y + 1);
  }

  function render() {
    ctx.drawImage(backdrop, 0, 0, W, H);
    drawTracks();
    const alive = phase !== 'dead';
    if (alive && mode !== 'start') drawAimLine();
    for (const e of enemies) drawTank(e, e.spec.color, e.hp > 1);
    if (alive && !(player.invuln > 0 && Math.floor(player.invuln * 10) % 2)) drawTank(player, PLAYER.color, false);
    for (const s of shells) drawShell(s);
    drawEffects();
    if (mode === 'start') return;
    if (phase === 'intro') drawBanner(`스테이지 ${stage + 1} · ${ARENAS[stage].name}`, 180);
    if (phase === 'clear') drawBanner(`아레나 클리어 +${SCORE.clear * (stage + 1)}`, 180);
  }

  // ---------- 조작 ----------
  function releaseInput() {
    held.clear();
    pointer.firing = false;
  }

  function trackPointer(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * W;
    pointer.y = ((e.clientY - rect.top) / rect.height) * H;
    pointer.active = true;
  }
  // 무대 밖으로 살짝 나가도 조준이 끊기지 않도록 창 전체에서 받는다.
  window.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || mode !== 'playing') return;
    unlockAudio();
    trackPointer(e);
    pointer.firing = true;
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { pointer.firing = false; });
  window.addEventListener('keyup', (e) => held.delete(e.code));

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();

    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'playing') held.add(e.code);
    else if (e.code === 'Enter' && mode !== 'paused') newGame();
    else if (e.code === 'Space' && mode === 'start') newGame();
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  window.addEventListener('pagehide', saveBest);
  window.addEventListener('resize', resize);

  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }
  bindClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  // 아레나 배경은 스테이지나 크기가 바뀔 때만 다시 그려 둔다.
  function resize() {
    const cssWidth = canvas.clientWidth || W;
    const scale = Math.min(3, Math.max(1, (cssWidth / W) * (window.devicePixelRatio || 1)));
    for (const [target, context] of [[canvas, ctx], [backdrop, backCtx]]) {
      target.width = Math.round(W * scale);
      target.height = Math.round(H * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
    }
    drawBackdrop(backCtx);
  }

  let last = 0;
  let pending = 0;
  function frame(now) {
    pending += Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    while (pending >= STEP) { update(STEP); pending -= STEP; }
    updateHud();
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  setMuted(muted);
  setMode('start');
  resize();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
