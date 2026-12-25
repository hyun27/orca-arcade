/* Glow Grid - 누른 칸과 상하좌우 이웃이 함께 바뀌는 전등 끄기 퍼즐 (외부 의존성 없음) */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const CONFIG = {
    // base: 1단계의 최소 풀이 수, cap: 단계가 올라도 넘지 않는 상한
    difficulties: [
      { label: '쉬움', size: 4, base: 2, cap: 6 },
      { label: '보통', size: 5, base: 3, cap: 10 },
      { label: '어려움', size: 6, base: 4, cap: 16 },
    ],
    defaultDifficulty: 1,
    generatorTries: 200,
    clearDelay: 650,
    lamp: { view: 100, radius: 19, rayFrom: 28, rayTo: 38, rays: 8 },
  };
  const KEYS = {
    best: 'orcaArcade.glowGrid.best',         // 허브 표시용: 난이도 통틀어 최고 단계
    progress: 'orcaArcade.glowGrid.progress', // { 판 크기: 깬 단계 }
    muted: 'orcaArcade.muted',
  };
  const SFX = {
    on: { type: 'triangle', from: 300, to: 420, dur: 0.09, vol: 0.12 },
    off: { type: 'triangle', from: 260, to: 180, dur: 0.09, vol: 0.12 },
    undo: { type: 'sine', from: 240, to: 160, dur: 0.1, vol: 0.12 },
    clearNotes: [392, 494, 587, 784],
  };
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ===== 저장소 (차단돼도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
    loadJson(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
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

  /* ===== 퍼즐 논리 (순수 함수) ===== */
  const Lamps = {
    blank: (size) => new Array(size * size).fill(false),
    isDark: (lamps) => lamps.every((lit) => !lit),
    reach(size, i) {
      const col = i % size;
      const cells = [i];
      if (i >= size) cells.push(i - size);
      if (i < size * (size - 1)) cells.push(i + size);
      if (col > 0) cells.push(i - 1);
      if (col < size - 1) cells.push(i + 1);
      return cells;
    },
    press(lamps, size, i) {
      for (const cell of Lamps.reach(size, i)) lamps[cell] = !lamps[cell];
    },
    /** 첫 줄 누르기를 전수 조사하고 나머지는 위 칸을 끄도록 강제해 최소 풀이 수를 구한다. */
    minPresses(lamps, size) {
      let best = Infinity;
      for (let mask = 0; mask < 2 ** size; mask += 1) {
        const work = lamps.slice();
        let presses = 0;
        for (let i = 0; i < work.length; i += 1) {
          const needed = i < size ? Boolean(mask & (1 << i)) : work[i - size];
          if (needed) { Lamps.press(work, size, i); presses += 1; }
        }
        if (presses < best && Lamps.isDark(work)) best = presses;
      }
      return best;
    },
  };

  const Levels = {
    /** mulberry32: 같은 난이도·단계는 항상 같은 판이 나오게 하는 시드 난수 */
    random(seed) {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
      };
    },
    /** 모두 꺼진 상태에서 서로 다른 칸을 무작위로 눌러 만들므로 항상 풀 수 있다. */
    scramble(size, presses, random) {
      const order = [...Array(size * size).keys()];
      const lamps = Lamps.blank(size);
      for (let k = 0; k < presses; k += 1) {
        const pick = k + Math.floor(random() * (order.length - k));
        [order[k], order[pick]] = [order[pick], order[k]];
        Lamps.press(lamps, size, order[k]);
      }
      return lamps;
    },
    /** 누르기가 서로 상쇄돼 쉬워진 판은 버리고 목표 풀이 수에 맞는 판을 고른다. */
    create({ size, base, cap }, stage) {
      const target = Math.min(cap, base + stage - 1);
      const random = Levels.random(size * 100003 + stage);
      let level = { lamps: null, par: 0 };
      for (let t = 0; (t < CONFIG.generatorTries || !level.lamps) && level.par < target; t += 1) {
        const lamps = Levels.scramble(size, target, random);
        const par = Lamps.minPresses(lamps, size);
        if (par > level.par) level = { lamps, par };
      }
      return level;
    },
  };

  /* ===== 상태 ===== */
  function loadProgress() {
    const saved = Store.loadJson(KEYS.progress) || {};
    const progress = {};
    for (const { size } of CONFIG.difficulties) {
      progress[size] = Number.isSafeInteger(saved[size]) && saved[size] > 0 ? saved[size] : 0;
    }
    return progress;
  }

  const state = {
    status: 'ready',   // ready | playing | paused | cleared
    difficulty: CONFIG.defaultDifficulty,
    stage: 1,
    level: null,
    lamps: [],
    history: [],       // 누른 칸 번호. 길이가 곧 이동 수
    progress: loadProgress(),
    best: Math.max(0, Math.floor(Number(Store.load(KEYS.best))) || 0),
  };
  const current = () => CONFIG.difficulties[state.difficulty];
  let clearTimer = 0;
  let tiles = [];
  let cursor = 0;

  /* ===== 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    stage: $('stage'), moves: $('moves'), par: $('par'), best: $('best'), difficulties: $('difficulties'),
    undo: $('undoBtn'), restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    wrap: $('boardWrap'), board: $('board'), overlay: $('overlay'), title: $('overlayTitle'),
    text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  const OVERLAYS = {
    ready: () => ({
      title: 'Glow Grid', button: '시작',
      text: '전등을 누르면 그 칸과 상하좌우 이웃이 함께 바뀝니다.\n모든 전등을 꺼서 종이를 조용하게 만드세요.',
      hint: '모든 판은 반드시 풀 수 있습니다.',
    }),
    paused: () => ({ title: '일시정지', button: '계속하기', text: '판은 잠시 가려 두었습니다.', hint: 'Esc 또는 P로 돌아가기' }),
    cleared: () => ({
      title: '소등 완료', button: '다음 단계',
      text: `${current().label} ${state.stage}단계를 ${state.history.length}번 만에 껐습니다.\n`
        + (state.history.length === state.level.par ? '최소 횟수로 풀었습니다!' : `최소 횟수는 ${state.level.par}번입니다.`),
      hint: 'Enter 다음 단계 · R 같은 판 다시',
    }),
  };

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

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (parent) parent.appendChild(el);
    return el;
  }

  function createLamp() {
    const { view, radius, rayFrom, rayTo, rays } = CONFIG.lamp;
    const mid = view / 2;
    const svg = svgEl('svg', { viewBox: `0 0 ${view} ${view}`, 'aria-hidden': 'true' });
    const group = svgEl('g', { class: 'rays' }, svg);
    for (let k = 0; k < rays; k += 1) {
      const x = Math.cos((k / rays) * Math.PI * 2);
      const y = Math.sin((k / rays) * Math.PI * 2);
      svgEl('line', { x1: mid + x * rayFrom, y1: mid + y * rayFrom, x2: mid + x * rayTo, y2: mid + y * rayTo }, group);
    }
    svgEl('circle', { class: 'bulb', cx: mid, cy: mid, r: radius }, svg);
    return svg;
  }

  function buildBoard() {
    const { size } = current();
    ui.board.textContent = '';
    ui.board.style.setProperty('--n', size);
    cursor = 0;
    tiles = state.lamps.map((_, i) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.tabIndex = i === cursor ? 0 : -1;
      tile.appendChild(createLamp());
      tile.addEventListener('click', () => { Sound.unlock(); press(i); });
      tile.addEventListener('focus', () => { setCursor(i); if (tile.matches(':focus-visible')) showReach(i); });
      tile.addEventListener('blur', () => showReach(-1));
      tile.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showReach(i); });
      tile.addEventListener('pointerleave', () => showReach(-1));
      ui.board.appendChild(tile);
      return tile;
    });
  }

  function showReach(i) {
    const cells = i < 0 ? [] : Lamps.reach(current().size, i);
    tiles.forEach((tile, k) => tile.classList.toggle('reach', cells.includes(k)));
  }

  function setCursor(i) {
    tiles[cursor].tabIndex = -1;
    cursor = i;
    tiles[cursor].tabIndex = 0;
  }

  function render() {
    const { size } = current();
    ui.stage.textContent = String(state.stage);
    ui.moves.textContent = String(state.history.length);
    ui.par.textContent = String(state.level.par);
    ui.best.textContent = String(state.best);
    ui.undo.disabled = state.status !== 'playing' || !state.history.length;
    ui.pause.disabled = state.status !== 'playing' && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
    ui.board.classList.toggle('solved', state.status === 'cleared');
    [...ui.difficulties.children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === state.difficulty)));
    tiles.forEach((tile, i) => {
      const lit = state.lamps[i];
      tile.classList.toggle('lit', lit);
      tile.setAttribute('aria-label', `${Math.floor(i / size) + 1}행 ${(i % size) + 1}열, ${lit ? '켜짐' : '꺼짐'}`);
    });
  }

  function renderMute() {
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  /* ===== 진행 ===== */
  function loadStage(difficulty, stage, status = 'playing') {
    clearTimeout(clearTimer);
    state.difficulty = difficulty;
    state.stage = stage;
    state.status = status;
    state.level = Levels.create(current(), stage);
    state.lamps = state.level.lamps.slice();
    state.history = [];
    buildBoard();
    render();
    showOverlay(status === 'playing' ? null : status);
  }
  const loadNext = (difficulty, status) => loadStage(difficulty, state.progress[CONFIG.difficulties[difficulty].size] + 1, status);
  const restart = () => loadStage(state.difficulty, state.stage);

  function press(i) {
    if (state.status !== 'playing') return;
    Lamps.press(state.lamps, current().size, i);
    state.history.push(i);
    if (Lamps.isDark(state.lamps)) { finish(); return; }
    Sound.play(state.lamps[i] ? 'on' : 'off');
    render();
  }

  function finish() {
    const { size } = current();
    state.status = 'cleared';
    state.progress[size] = Math.max(state.progress[size], state.stage);
    Store.save(KEYS.progress, JSON.stringify(state.progress));
    if (state.stage > state.best) {
      state.best = state.stage;
      Store.save(KEYS.best, state.best);
    }
    Sound.clear();
    showReach(-1);
    render();
    clearTimer = setTimeout(() => showOverlay('cleared'), CONFIG.clearDelay);
  }

  function undo() {
    if (state.status !== 'playing' || !state.history.length) return;
    Lamps.press(state.lamps, current().size, state.history.pop());
    Sound.play('undo');
    render();
  }

  function togglePause() {
    if (state.status === 'playing') state.status = 'paused';
    else if (state.status === 'paused') state.status = 'playing';
    else return;
    render();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; render(); showOverlay(null); }
    else if (state.status === 'paused') togglePause();
    else if (state.status === 'cleared') loadStage(state.difficulty, state.stage + 1);
  }

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    renderMute();
  }

  /* ===== 입력 ===== */
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function moveCursor([dCol, dRow]) {
    const { size } = current();
    if (!tiles.includes(document.activeElement)) { tiles[cursor].focus(); return; }
    const col = Math.max(0, Math.min(size - 1, (cursor % size) + dCol));
    const row = Math.max(0, Math.min(size - 1, Math.floor(cursor / size) + dRow));
    tiles[row * size + col].focus();
  }

  const SHORTCUTS = { KeyM: toggleMute, KeyP: togglePause, Escape: togglePause, KeyR: restart, KeyZ: undo };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (ARROWS[e.code]) {
      if (state.status === 'playing') { e.preventDefault(); moveCursor(ARROWS[e.code]); }
      return;
    }
    if (e.repeat) { if (e.code === 'Enter') e.preventDefault(); return; }
    if (SHORTCUTS[e.code]) SHORTCUTS[e.code]();
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('.btn, a')) { e.preventDefault(); proceed(); }
  });

  const autoPause = () => { if (state.status === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); Sound.unlock(); fn(); });
  }

  CONFIG.difficulties.forEach(({ label, size }, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.textContent = `${label} ${size}×${size}`;
    bindClick(btn, () => { if (i !== state.difficulty) loadNext(i, state.status === 'ready' ? 'ready' : 'playing'); });
    ui.difficulties.appendChild(btn);
  });
  bindClick(ui.button, proceed);
  bindClick(ui.undo, undo);
  bindClick(ui.restart, restart);
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  renderMute();
  loadNext(state.difficulty, 'ready');
})();
