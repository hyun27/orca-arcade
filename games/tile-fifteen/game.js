/* Tile Fifteen - 빈칸으로 숫자 타일을 밀어 순서대로 맞추는 퍼즐 (외부 의존성 없음) */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const CONFIG = {
    // shuffleSteps: 완성판에서 빈칸을 무작위로 옮기는 횟수
    // minDistance: 타일들이 제자리에서 떨어진 거리 합의 하한 (너무 쉬운 판 방지)
    sizes: [
      { size: 3, shuffleSteps: 120, minDistance: 10 },
      { size: 4, shuffleSteps: 500, minDistance: 26 },
      { size: 5, shuffleSteps: 1500, minDistance: 56 },
    ],
    defaultSize: 1,
    clearDelay: 700,
    clockTick: 250,
  };
  const KEYS = { best: 'orcaArcade.tileFifteen.best', muted: 'orcaArcade.muted' };
  const SFX = {
    slide: { type: 'triangle', from: 220, to: 300, dur: 0.07, vol: 0.13 },
    placed: { type: 'triangle', from: 360, to: 480, dur: 0.09, vol: 0.13 },
    blocked: { type: 'square', from: 130, to: 100, dur: 0.06, vol: 0.04 },
    undo: { type: 'sine', from: 240, to: 160, dur: 0.1, vol: 0.12 },
    clearNotes: [392, 494, 587, 784],
  };

  /* ===== 저장소 (차단돼도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
  };

  /* ===== 효과음 (Web Audio 합성) ===== */
  const Sound = (() => {
    let ctx = null;
    let muted = Store.load(KEYS.muted) === '1';
    function unlock() {
      if (muted) return;
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    function tone({ type, from, to, dur, vol }, delay = 0) {
      if (muted || !ctx) return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + dur);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    }
    return {
      unlock,
      isMuted: () => muted,
      setMuted(value) {
        muted = value;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (muted && ctx) ctx.suspend().catch(() => {});
        else unlock();
      },
      play: (name) => tone(SFX[name]),
      clear: () => SFX.clearNotes.forEach((f, i) => tone({ type: 'triangle', from: f, to: f * 1.01, dur: 0.16, vol: 0.13 }, i * 0.09)),
    };
  })();

  /* ===== 시계 (일시정지 동안 멈춤) ===== */
  const Clock = (() => {
    let total = 0;
    let since = null;
    const elapsed = () => total + (since === null ? 0 : performance.now() - since);
    return {
      reset() { total = 0; since = null; },
      run(on) {
        if (on === (since !== null)) return;
        total = elapsed();
        since = on ? performance.now() : null;
      },
      text() {
        const seconds = Math.floor(elapsed() / 1000);
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
      },
    };
  })();

  /* ===== 퍼즐 논리 (순수 함수, 0은 빈칸) ===== */
  const DIRECTIONS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }; // [열, 행] 변화량

  const Slide = {
    solved: (size) => Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size)),
    isPlaced: (tiles, i) => tiles[i] === i + 1,
    isSolved: (tiles) => tiles.slice(0, -1).every((_, i) => Slide.isPlaced(tiles, i)),
    /** i에서 한 칸 떨어진 위치. 판 밖이면 -1 */
    neighbor(size, i, [dCol, dRow]) {
      const col = (i % size) + dCol;
      const row = Math.floor(i / size) + dRow;
      return col >= 0 && col < size && row >= 0 && row < size ? row * size + col : -1;
    },
    /** 빈칸이 target까지 지나갈 칸 목록. 같은 줄이 아니면 빈 배열 */
    path(tiles, size, target) {
      const blank = tiles.indexOf(0);
      for (const direction of Object.values(DIRECTIONS)) {
        const path = [];
        for (let i = Slide.neighbor(size, blank, direction); i >= 0; i = Slide.neighbor(size, i, direction)) {
          path.push(i);
          if (i === target) return path;
        }
      }
      return [];
    },
    /** 빈칸을 target으로 옮기며 사이 타일을 한 칸씩 민다. 움직인 타일 수를 돌려준다. */
    moveBlank(tiles, size, target) {
      const path = Slide.path(tiles, size, target);
      let blank = tiles.indexOf(0);
      for (const i of path) {
        tiles[blank] = tiles[i];
        tiles[i] = 0;
        blank = i;
      }
      return path.length;
    },
    distance: (tiles, size) => tiles.reduce((sum, value, i) => {
      if (!value) return sum;
      const home = value - 1;
      return sum + Math.abs((home % size) - (i % size)) + Math.abs(Math.floor(home / size) - Math.floor(i / size));
    }, 0),
  };

  /** 완성판에서 규칙에 맞는 이동만 거꾸로 밟아 섞으므로 항상 풀 수 있다. */
  function createShuffle({ size, shuffleSteps, minDistance }) {
    const tiles = Slide.solved(size);
    let blank = tiles.indexOf(0);
    let previous = -1;
    do {
      for (let step = 0; step < shuffleSteps; step += 1) {
        const options = Object.values(DIRECTIONS)
          .map((direction) => Slide.neighbor(size, blank, direction))
          .filter((i) => i >= 0 && i !== previous); // 직전 이동을 바로 되돌리지 않는다
        const next = options[Math.floor(Math.random() * options.length)];
        Slide.moveBlank(tiles, size, next);
        previous = blank;
        blank = next;
      }
    } while (Slide.distance(tiles, size) < minDistance);
    return tiles;
  }

  /* ===== 상태 ===== */
  const state = {
    status: 'ready',   // ready | playing | paused | cleared
    mode: CONFIG.defaultSize,
    start: [],         // 섞은 직후의 판
    tiles: [],         // 위치별 숫자
    moves: 0,          // 움직인 타일 수의 합
    history: [],       // 이동 직전 빈칸 위치
    credited: false,   // 이 판을 기록에 이미 더했는지
    best: Math.max(0, Math.floor(Number(Store.load(KEYS.best))) || 0),
  };
  const boardSize = () => CONFIG.sizes[state.mode].size;
  let clearTimer = 0;
  let tileEls = [];    // tileEls[숫자 - 1]

  /* ===== 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    time: $('time'), moves: $('moves'), best: $('best'), sizes: $('sizes'),
    fresh: $('newBtn'), undo: $('undoBtn'), restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    wrap: $('boardWrap'), board: $('board'), overlay: $('overlay'), title: $('overlayTitle'),
    text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  const OVERLAYS = {
    ready: () => ({
      title: 'Tile Fifteen', button: '시작',
      text: '빈칸으로 타일을 밀어 1부터 순서대로 맞추세요.\n같은 줄이면 여러 장을 한 번에 밀 수 있습니다.',
      hint: '모든 판은 반드시 풀 수 있습니다.',
    }),
    paused: () => ({ title: '일시정지', button: '계속하기', text: '판은 잠시 가려 두었습니다.', hint: 'Esc 또는 P로 돌아가기' }),
    cleared: () => ({
      title: '정렬 완료', button: '새 판',
      text: `${boardSize()}×${boardSize()} 판을 ${state.moves}번 이동, ${Clock.text()}에 맞췄습니다.\n지금까지 맞춘 판: ${state.best}개`,
      hint: 'Enter 새 판 · R 같은 판 다시',
    }),
  };

  function buildBoard() {
    const size = boardSize();
    ui.board.textContent = '';
    ui.board.style.setProperty('--n', size);
    tileEls = Array.from({ length: size * size - 1 }, (_, k) => {
      const value = k + 1;
      const tile = document.createElement('button');
      const face = document.createElement('span');
      tile.type = 'button';
      tile.className = 'tile';
      face.className = 'face';
      face.textContent = String(value);
      tile.appendChild(face);
      tile.addEventListener('click', () => { Sound.unlock(); slideTo(state.tiles.indexOf(value)); });
      ui.board.appendChild(tile);
      return tile;
    });
  }

  function render() {
    const size = boardSize();
    const blank = state.tiles.indexOf(0);
    ui.moves.textContent = String(state.moves);
    ui.best.textContent = String(state.best);
    ui.undo.disabled = state.status !== 'playing' || !state.history.length;
    ui.pause.disabled = state.status !== 'playing' && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
    ui.board.classList.toggle('solved', state.status === 'cleared');
    [...ui.sizes.children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === state.mode)));
    state.tiles.forEach((value, i) => {
      if (!value) return;
      const tile = tileEls[value - 1];
      const col = i % size;
      const row = Math.floor(i / size);
      const placed = Slide.isPlaced(state.tiles, i);
      tile.style.setProperty('--col', col);
      tile.style.setProperty('--row', row);
      tile.classList.toggle('placed', placed);
      tile.classList.toggle('movable', state.status === 'playing'
        && (col === blank % size || row === Math.floor(blank / size)));
      tile.setAttribute('aria-label', `${value}번 타일, ${row + 1}행 ${col + 1}열${placed ? ', 제자리' : ''}`);
    });
  }

  function showOverlay(name) {
    ui.overlay.hidden = !name;
    ui.wrap.classList.toggle('covered', Boolean(name));
    if (!name) return;
    const view = OVERLAYS[name]();
    ui.title.textContent = view.title;
    ui.text.textContent = view.text;
    ui.button.textContent = view.button;
    ui.hint.textContent = view.hint;
  }

  function renderMute() {
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  function renderClock() { ui.time.textContent = Clock.text(); }

  /* ===== 진행 ===== */
  /** 상태 전환은 모두 여기를 거쳐 시계·화면·오버레이가 어긋나지 않게 한다. */
  function setStatus(status) {
    clearTimeout(clearTimer);
    state.status = status;
    Clock.run(status === 'playing');
    render();
    renderClock();
    if (status === 'cleared') clearTimer = setTimeout(() => showOverlay('cleared'), CONFIG.clearDelay);
    else showOverlay(status === 'playing' ? null : status);
  }

  /** 같은 판을 다시 풀어도 기록은 한 번만 올린다. */
  function finish() {
    if (!state.credited) {
      state.credited = true;
      state.best += 1;
      Store.save(KEYS.best, state.best);
    }
    Sound.clear();
    setStatus('cleared');
  }

  function togglePause() {
    if (state.status === 'playing') setStatus('paused');
    else if (state.status === 'paused') setStatus('playing');
  }

  function proceed() {
    if (state.status === 'cleared') newPuzzle();
    else setStatus('playing');
  }

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    renderMute();
  }

  function restart(status = 'playing') {
    state.tiles = state.start.slice();
    state.moves = 0;
    state.history = [];
    Clock.reset();
    setStatus(status);
  }

  function newPuzzle(mode = state.mode, status = 'playing') {
    state.mode = mode;
    state.start = createShuffle(CONFIG.sizes[mode]);
    state.credited = false;
    buildBoard();
    restart(status);
  }

  /* ===== 타일 밀기 ===== */
  const countPlaced = () => state.tiles.filter((_, i) => Slide.isPlaced(state.tiles, i)).length;

  function slideTo(target) {
    if (state.status !== 'playing') return;
    const blank = state.tiles.indexOf(0);
    const placedBefore = countPlaced();
    const moved = target < 0 ? 0 : Slide.moveBlank(state.tiles, boardSize(), target);
    if (!moved) { Sound.play('blocked'); return; }
    state.history.push(blank);
    state.moves += moved;
    if (Slide.isSolved(state.tiles)) { finish(); return; }
    Sound.play(countPlaced() > placedBefore ? 'placed' : 'slide');
    render();
  }

  /** 방향키는 타일이 움직이는 방향이므로, 빈칸의 반대쪽 이웃 타일을 민다. */
  function slideToward([dCol, dRow]) {
    slideTo(Slide.neighbor(boardSize(), state.tiles.indexOf(0), [-dCol, -dRow]));
  }

  function undo() {
    if (state.status !== 'playing' || !state.history.length) return;
    state.moves -= Slide.moveBlank(state.tiles, boardSize(), state.history.pop());
    Sound.play('undo');
    render();
  }

  /* ===== 입력 ===== */
  const MOVE_KEYS = {
    ArrowLeft: DIRECTIONS.left, KeyA: DIRECTIONS.left,
    ArrowRight: DIRECTIONS.right, KeyD: DIRECTIONS.right,
    ArrowUp: DIRECTIONS.up, KeyW: DIRECTIONS.up,
    ArrowDown: DIRECTIONS.down, KeyS: DIRECTIONS.down,
  };
  const SHORTCUTS = { KeyM: toggleMute, KeyP: togglePause, Escape: togglePause, KeyR: () => restart(), KeyZ: undo };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (MOVE_KEYS[e.code]) {
      if (state.status !== 'playing') return;
      e.preventDefault();
      if (!e.repeat) slideToward(MOVE_KEYS[e.code]);
      return;
    }
    if (e.repeat) { if (e.code === 'Enter') e.preventDefault(); return; }
    if (SHORTCUTS[e.code]) SHORTCUTS[e.code]();
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('.btn, a')) { e.preventDefault(); proceed(); }
  });

  const autoPause = () => { if (state.status === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  setInterval(renderClock, CONFIG.clockTick);

  /** 마우스로 누른 버튼은 포커스를 놓아 단축키와 겹치지 않게 하고, 키보드 포커스는 유지한다. */
  function bindClick(el, fn) {
    el.addEventListener('click', (e) => {
      if (e.detail > 0) el.blur();
      Sound.unlock();
      fn();
    });
  }

  function addButton(parent, label, fn) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.textContent = label;
    bindClick(btn, fn);
    parent.appendChild(btn);
    return btn;
  }

  CONFIG.sizes.forEach(({ size }, i) => addButton(ui.sizes, `${size}×${size}`, () => {
    if (i !== state.mode) newPuzzle(i, state.status === 'ready' ? 'ready' : 'playing');
  }));
  bindClick(ui.button, proceed);
  bindClick(ui.fresh, () => newPuzzle());
  bindClick(ui.undo, undo);
  bindClick(ui.restart, () => restart());
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  renderMute();
  newPuzzle(state.mode, 'ready');
})();
