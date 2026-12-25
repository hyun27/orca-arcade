/* Color Flask - 잉크 색 분류 퍼즐. 외부 의존성 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const CONFIG = {
    capacity: 4,
    emptyFlasks: 2,
    maxPerShelf: 5,
    walkSteps: 320,       // 역셔플 1회 시도의 최대 걸음 수
    walkAttempts: 300,    // 레벨당 역셔플 시도 수
    seedBase: 0x5eed,
    stuckSearchLimit: 150, // 막힘 판정 시 살펴볼 최대 상태 수
    liftMs: 170,
    pourMs: 230,
    clearDelayMs: 650,
    pourTiltDeg: 68,
  };

  const KEYS = { best: 'orcaArcade.colorFlask.best', mute: 'orcaArcade.muted' };

  // mark: 색 구분이 어려운 사용자를 위한 보조 도형(24x24 path)과 도형 색
  const INK = '#141414';
  const CARD = '#fffdf8';
  const PALETTE = [
    { name: '빨강', fill: '#d93b2b', markFill: CARD, mark: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18Z' },
    { name: '파랑', fill: '#1d4ed8', markFill: CARD, mark: 'M4 4h16v16H4Z' },
    { name: '노랑', fill: '#f5b82e', markFill: INK, mark: 'M12 3L22 21H2Z' },
    { name: '초록', fill: '#166534', markFill: CARD, mark: 'M12 1L22 12L12 23L2 12Z' },
    { name: '보라', fill: '#6d28d9', markFill: CARD, mark: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z' },
    { name: '청록', fill: '#0e9aa7', markFill: INK, mark: 'M2 5h20v5H2ZM2 14h20v5H2Z' },
    { name: '주황', fill: '#ee7d22', markFill: INK, mark: 'M12 1l3 7.5 8 .5-6.200 5.200 2 7.800L12 17.700 5.200 22l2-7.800L1 9l8-.5Z' },
  ];

  // 해당 레벨 이하에 적용되는 색 개수
  const LEVELS = [
    { upTo: 2, colors: 3 },
    { upTo: 5, colors: 4 },
    { upTo: 9, colors: 5 },
    { upTo: 14, colors: 6 },
    { upTo: Infinity, colors: 7 },
  ];

  const TEXT = {
    intro: '병을 고른 뒤 다른 병을 눌러 잉크를 옮기세요. 같은 색 위나 빈 병에만 부을 수 있습니다. 병마다 한 가지 색만 남기면 완성!',
    enter: 'Enter 키로도 시작할 수 있습니다',
  };

  // ---------- 저장소 ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경은 무시 */ } }

  // ---------- 규칙(순수 함수) ----------
  const top = (flask) => flask[flask.length - 1];
  const clone = (flasks) => flasks.map((flask) => flask.slice());

  function topRun(flask) {
    let run = 0;
    while (run < flask.length && flask[flask.length - 1 - run] === top(flask)) run += 1;
    return run;
  }
  const isComplete = (flask) => flask.length === CONFIG.capacity && topRun(flask) === CONFIG.capacity;
  const isSolved = (flasks) => flasks.every((flask) => flask.length === 0 || isComplete(flask));

  /** from → to 로 옮겨지는 칸 수. 0이면 불가능한 이동. */
  function pourAmount(flasks, from, to) {
    const source = flasks[from];
    const target = flasks[to];
    if (from === to || !source.length || isComplete(source)) return 0;
    if (target.length && top(target) !== top(source)) return 0;
    return Math.min(topRun(source), CONFIG.capacity - target.length);
  }

  function pour(flasks, from, to) {
    const amount = pourAmount(flasks, from, to);
    for (let i = 0; i < amount; i += 1) flasks[to].push(flasks[from].pop());
    return amount;
  }

  /**
   * 막힘 판정. 현재 상태에서 갈 수 있는 상태를 모두 훑어 완성 상태가 없으면 막힌 것이다.
   * 탐색 한도를 넘으면 아직 선택지가 많다는 뜻이므로 막히지 않은 것으로 본다.
   */
  function isStuck(flasks) {
    const seen = new Set();
    const queue = [flasks];
    while (queue.length) {
      const current = queue.pop();
      if (isSolved(current)) return false;
      const key = current.map((flask) => flask.join('')).sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      if (seen.size > CONFIG.stuckSearchLimit) return false;
      current.forEach((_, from) => current.forEach((__, to) => {
        const next = clone(current);
        if (pour(next, from, to)) queue.push(next);
      }));
    }
    return true;
  }

  // ---------- 레벨 생성(역셔플) ----------
  function createRng(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * 정방향 이동 from→to(amount칸)로 정확히 현재 상태가 되는 "직전 상태"들을 구한다.
   * 이 역이동만 사용하므로, 기록을 거꾸로 재생하면 그대로 정답이 된다.
   */
  function reverseMoves(flasks) {
    const moves = [];
    flasks.forEach((target, to) => {
      if (!target.length) return;
      const run = topRun(target);
      const wholeRun = run === target.length;
      flasks.forEach((source, from) => {
        if (from === to) return;
        const sameColor = source.length > 0 && top(source) === top(target);
        // 같은 색 위에 얹으면 정방향에서 더 많이 부어지므로, 대상이 가득 찬 경우만 허용
        if (sameColor && target.length < CONFIG.capacity) return;
        const limit = Math.min(run, CONFIG.capacity - source.length);
        for (let amount = 1; amount <= limit; amount += 1) {
          const empties = amount === target.length;
          if (amount === run && !wholeRun) continue;   // 아래 색이 달라 정방향으로 부을 수 없음
          if (empties && !source.length) continue;     // 빈 병끼리 자리만 바꾸는 이동
          if (sameColor && source.length + amount === CONFIG.capacity && topRun(source) === source.length) continue;
          const weight = (source.length ? 6 : 1) * (sameColor ? 0.2 : 1) * (empties ? 3 : 1) / amount;
          moves.push({ from, to, amount, weight });
        }
      });
    });
    return moves;
  }

  function pickWeighted(items, rng) {
    let roll = rng() * items.reduce((sum, item) => sum + item.weight, 0);
    return items.find((item) => (roll -= item.weight) <= 0) || items[items.length - 1];
  }

  const countBoundaries = (flasks) => flasks.reduce((sum, flask) =>
    sum + flask.filter((color, i) => i > 0 && color !== flask[i - 1]).length, 0);

  /** 완성 상태에서 역방향으로 무작위 보행하며, 빈 병 조건을 지키는 가장 잘 섞인 상태를 고른다. */
  function shuffleFromSolved(colors, rng) {
    const flasks = Array.from({ length: colors + CONFIG.emptyFlasks }, (_, i) =>
      (i < colors ? new Array(CONFIG.capacity).fill(i) : []));
    const trail = [];
    let best = null;
    for (let step = 0; step < CONFIG.walkSteps; step += 1) {
      const moves = reverseMoves(flasks);
      if (!moves.length) break;
      const move = pickWeighted(moves, rng);
      for (let i = 0; i < move.amount; i += 1) flasks[move.from].push(flasks[move.to].pop());
      trail.push({ from: move.from, to: move.to });
      const empties = flasks.filter((flask) => !flask.length).length;
      const score = countBoundaries(flasks);
      if (empties === CONFIG.emptyFlasks && !flasks.some(isComplete) && (!best || score > best.score)) {
        best = { score, flasks: clone(flasks), solution: trail.slice().reverse() };
      }
    }
    return best;
  }

  /** 기록된 정답을 실제 게임 규칙으로 재생해 풀이 가능성을 확인한다. */
  function verifySolution(flasks, solution) {
    const replay = clone(flasks);
    return solution.every(({ from, to }) => pour(replay, from, to) > 0) && isSolved(replay);
  }

  function shuffleOrder(length, rng) {
    const order = Array.from({ length }, (_, i) => i);
    for (let i = length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function generateLevel(level) {
    const { colors } = LEVELS.find((band) => level <= band.upTo);
    for (let salt = 0; ; salt += 1) {
      const rng = createRng(CONFIG.seedBase + level * 7919 + salt * 104729);
      let best = null;
      for (let i = 0; i < CONFIG.walkAttempts; i += 1) {
        const candidate = shuffleFromSolved(colors, rng);
        if (candidate && (!best || candidate.score > best.score)) best = candidate;
      }
      if (!best || !verifySolution(best.flasks, best.solution)) continue;
      // 색 배정을 섞고, 빈 병은 항상 뒤쪽에 놓는다.
      const colorMap = shuffleOrder(PALETTE.length, rng);
      const filled = best.flasks.filter((flask) => flask.length).map((flask) => flask.map((c) => colorMap[c]));
      return filled.concat(Array.from({ length: CONFIG.emptyFlasks }, () => []));
    }
  }

  // ---------- 오디오 ----------
  let audio = null;
  let muted = load(KEYS.mute) === '1';

  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function tone(type, from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }

  const sfx = {
    pick: () => tone('triangle', 420, 560, 0.07, 0.09),
    drop: () => tone('triangle', 420, 300, 0.07, 0.07),
    reject: () => tone('square', 150, 105, 0.12, 0.05),
    pour: (amount) => {
      for (let i = 0; i < amount + 1; i += 1) tone('sine', 300 + i * 70, 460 + i * 80, 0.09, 0.1, 0.15 + i * 0.06);
    },
    cork: () => { tone('sine', 520, 780, 0.1, 0.11, 0.4); tone('sine', 780, 1040, 0.14, 0.1, 0.48); },
    undo: () => tone('triangle', 500, 320, 0.1, 0.08),
    clear: () => [523, 659, 784, 1047].forEach((hz, i) => tone('triangle', hz, hz, 0.22, 0.1, 0.1 + i * 0.09)),
  };

  // ---------- 상태 ----------
  const $ = (id) => document.getElementById(id);
  const ui = {
    level: $('level'), best: $('best'), moves: $('moves'),
    pause: $('pauseBtn'), mute: $('muteBtn'),
    undo: $('undoBtn'), extra: $('extraBtn'), restart: $('restartBtn'),
    board: $('board'), overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'),
    button: $('overlayBtn'), alt: $('overlayAltBtn'), hint: $('overlayHint'),
  };

  const state = {
    mode: 'start',          // start | playing | paused | stuck | clearing | cleared
    level: 1,
    best: Math.max(1, parseInt(load(KEYS.best), 10) || 1),
    initial: [],
    flasks: [],
    history: [],
    selected: -1,
    extraUsed: false,
  };
  let settleTimers = [];
  let resultTimer = 0;
  let flaskEls = [];

  // ---------- 렌더링 ----------
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, className, parent) {
    const node = document.createElement(tag);
    node.className = className;
    if (parent) parent.appendChild(node);
    return node;
  }

  function createSegment(color, joined) {
    const ink = PALETTE[color];
    const node = el('span', joined ? 'seg joined' : 'seg');
    node.style.backgroundColor = ink.fill;
    if (joined) node.style.borderTopColor = ink.fill;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', ink.mark);
    path.setAttribute('fill', ink.markFill);
    svg.appendChild(path);
    node.appendChild(svg);
    return node;
  }

  function describeFlask(flask, index) {
    const layers = flask.length ? `위에서부터 ${flask.slice().reverse().map((c) => PALETTE[c].name).join(', ')}` : '비어 있음';
    return `${index + 1}번 병: ${layers}${isComplete(flask) ? ' (완성)' : ''}`;
  }

  /** 병 개수가 바뀔 때만 DOM 골격을 다시 만든다. */
  function buildBoard() {
    ui.board.replaceChildren();
    const total = state.flasks.length;
    const shelfCount = Math.ceil(total / CONFIG.maxPerShelf);
    const perShelf = Math.ceil(total / shelfCount);
    ui.board.classList.toggle('single', shelfCount === 1);
    let shelf = null;
    flaskEls = state.flasks.map((_, index) => {
      if (index % perShelf === 0) shelf = el('div', 'shelf', ui.board);
      const root = el('button', 'flask', shelf);
      root.type = 'button';
      root.style.setProperty('--pour-in', `${CONFIG.liftMs}ms`);
      root.style.setProperty('--pour-ms', `${CONFIG.pourMs}ms`);
      el('span', 'lip', root);
      const liquid = el('span', 'liquid', el('span', 'glass', root));
      root.addEventListener('click', () => { unlockAudio(); tapFlask(index); });
      return { root, liquid, cork: null };
    });
  }

  function drawFlask(index) {
    const flask = state.flasks[index];
    const view = flaskEls[index];
    view.liquid.replaceChildren(...flask.map((color, i) => createSegment(color, flask[i + 1] === color)));
    view.root.setAttribute('aria-label', describeFlask(flask, index));
    view.root.classList.remove('pouring');
    if (isComplete(flask) && !view.cork) view.cork = el('span', 'cork', view.root);
    else if (!isComplete(flask) && view.cork) { view.cork.remove(); view.cork = null; }
  }

  function drawSelection() {
    flaskEls.forEach(({ root }, index) => {
      root.classList.toggle('selected', index === state.selected);
      root.setAttribute('aria-pressed', String(index === state.selected));
    });
  }

  function updateHud() {
    const playing = state.mode === 'playing';
    ui.level.textContent = String(state.level);
    ui.best.textContent = String(state.best);
    ui.moves.textContent = String(state.history.filter((entry) => !entry.extra).length);
    ui.undo.disabled = !isInteractive() || !state.history.length;
    ui.extra.disabled = !isInteractive() || state.extraUsed;
    ui.extra.textContent = state.extraUsed ? '빈 병 사용함' : '빈 병 +1';
    ui.restart.disabled = state.mode === 'start';
    ui.pause.disabled = !playing && state.mode !== 'paused';
    ui.pause.textContent = state.mode === 'paused' ? '계속하기' : '일시정지';
  }

  function drawAll() {
    cancelSettle();
    if (flaskEls.length !== state.flasks.length) buildBoard();
    state.flasks.forEach((_, index) => drawFlask(index));
    drawSelection();
    updateHud();
  }

  function flash(index, className) {
    const { root } = flaskEls[index];
    root.classList.remove(className);
    void root.offsetWidth;
    root.classList.add(className);
    root.addEventListener('animationend', () => root.classList.remove(className), { once: true });
  }

  function cancelSettle() {
    settleTimers.forEach(clearTimeout);
    settleTimers = [];
  }

  /** 진행 중인 붓기 연출을 즉시 끝내 빠른 연속 입력을 막지 않는다. */
  function settle() {
    if (settleTimers.length) drawAll();
  }

  function animatePour(from, to, amount) {
    const source = flaskEls[from];
    const target = flaskEls[to];
    const a = source.root;
    const b = target.root;
    const aBox = a.parentElement.getBoundingClientRect();
    const bBox = b.parentElement.getBoundingClientRect();
    const direction = b.offsetLeft >= a.offsetLeft ? 1 : -1;
    // 기울인 병 입구가 대상 병 입구 바로 위에 오도록 이동량을 계산
    const dx = b.offsetLeft - a.offsetLeft - direction * a.offsetWidth * 0.62;
    const dy = bBox.top - aBox.top - a.offsetHeight * 0.1;
    a.style.setProperty('--dx', `${dx}px`);
    a.style.setProperty('--dy', `${dy}px`);
    a.style.setProperty('--tilt', `${direction * CONFIG.pourTiltDeg}deg`);
    a.classList.remove('selected');
    a.classList.add('pouring');

    settleTimers.push(setTimeout(() => {
      const color = top(state.flasks[to]);
      const drained = [...source.liquid.children].slice(-amount);
      const added = drained.map(() => {
        const segment = createSegment(color, false);
        segment.classList.add('empty');
        target.liquid.appendChild(segment);
        return segment;
      });
      void target.liquid.offsetHeight;
      drained.forEach((segment) => segment.classList.add('empty'));
      added.forEach((segment) => segment.classList.remove('empty'));
    }, CONFIG.liftMs));

    settleTimers.push(setTimeout(() => {
      drawAll();
      flash(to, 'land');
    }, CONFIG.liftMs + CONFIG.pourMs + 20));
  }

  // ---------- 진행 ----------
  function showOverlay({ title, text, button, alt = '', hint }) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.alt.textContent = alt;
    ui.alt.hidden = !alt;
    ui.hint.textContent = hint;
  }

  function setMode(mode) {
    state.mode = mode;
    ui.overlay.hidden = mode === 'playing' || mode === 'clearing';
    ui.board.inert = mode !== 'playing';
    ui.board.classList.toggle('concealed', mode === 'paused');
    updateHud();
  }

  function startLevel(level) {
    clearTimeout(resultTimer);
    if (level !== state.level || !state.initial.length) state.initial = generateLevel(level);
    state.level = level;
    if (level > state.best) { state.best = level; save(KEYS.best, level); }
    Object.assign(state, { flasks: clone(state.initial), history: [], selected: -1, extraUsed: false });
    setMode('playing');
    drawAll();
  }

  function togglePause() {
    if (state.mode === 'playing') {
      settle();
      setMode('paused');
      showOverlay({ title: '일시정지', text: '잉크가 마르지 않게 잠시 덮어 두었습니다.', button: '계속하기', hint: 'Esc 또는 P로 계속 · R로 다시 시작' });
    } else if (state.mode === 'paused') {
      setMode('playing');
      checkStuck();
    }
  }

  function finishLevel() {
    setMode('clearing');
    sfx.clear();
    const moves = state.history.filter((entry) => !entry.extra).length;
    resultTimer = setTimeout(() => {
      showOverlay({
        title: `레벨 ${state.level} 완성`,
        text: `${moves}번 만에 모든 잉크를 분류했습니다.`,
        button: '다음 레벨',
        hint: 'Enter로 다음 레벨 · R로 다시 풀기',
      });
      setMode('cleared');
    }, CONFIG.liftMs + CONFIG.pourMs + CONFIG.clearDelayMs);
  }

  function select(index) {
    state.selected = index;
    drawSelection();
  }

  function tapFlask(index) {
    if (state.mode !== 'playing' || index >= state.flasks.length) return;
    settle();
    const { flasks, selected } = state;
    const selectable = flasks[index].length > 0 && !isComplete(flasks[index]);

    if (selected === index) { select(-1); sfx.drop(); return; }
    if (selected < 0) {
      if (selectable) { select(index); sfx.pick(); } else { flash(index, 'reject'); sfx.reject(); }
      return;
    }

    const snapshot = clone(flasks);
    const amount = pour(flasks, selected, index);
    if (!amount) {
      // 부을 수 없는 병을 누르면 그 병으로 선택을 옮긴다.
      if (selectable) { select(index); sfx.pick(); } else { select(-1); flash(index, 'reject'); sfx.reject(); }
      return;
    }

    state.history.push({ flasks: snapshot });
    state.selected = -1;
    updateHud();
    animatePour(selected, index, amount);
    sfx.pour(amount);
    if (isComplete(flasks[index])) sfx.cork();
    if (isSolved(flasks)) finishLevel();
    else checkStuck();
  }

  /** 완성할 길이 없으면 붓기 연출이 끝난 뒤 막힘 안내를 띄운다. */
  function checkStuck() {
    clearTimeout(resultTimer);
    if (!isStuck(state.flasks)) return;
    resultTimer = setTimeout(() => {
      if (state.mode !== 'playing') return;
      showOverlay({
        title: '막혔습니다',
        text: '지금 상태로는 완성할 수 없습니다. 되돌린 뒤 다른 길을 찾아보세요.',
        button: '되돌리기',
        alt: state.extraUsed ? '다시 시작' : '빈 병 추가',
        hint: 'Z로 되돌리기 · R로 다시 시작',
      });
      setMode('stuck');
    }, CONFIG.liftMs + CONFIG.pourMs + CONFIG.clearDelayMs);
  }

  const isInteractive = () => state.mode === 'playing' || state.mode === 'stuck';

  function undo() {
    if (!isInteractive() || !state.history.length) return;
    clearTimeout(resultTimer);
    const entry = state.history.pop();
    state.flasks = entry.flasks;
    if (entry.extra) state.extraUsed = false;
    state.selected = -1;
    setMode('playing');
    drawAll();
    sfx.undo();
  }

  function addFlask() {
    if (!isInteractive() || state.extraUsed) return;
    clearTimeout(resultTimer);
    settle();
    setMode('playing');
    state.history.push({ flasks: clone(state.flasks), extra: true });
    state.flasks.push([]);
    state.extraUsed = true;
    state.selected = -1;
    drawAll();
    flash(state.flasks.length - 1, 'land');
    sfx.pick();
  }

  function restart() {
    if (state.mode !== 'start') startLevel(state.level);
  }

  function primaryAction() {
    if (state.mode === 'start') startLevel(state.best);
    else if (state.mode === 'paused') togglePause();
    else if (state.mode === 'cleared') startLevel(state.level + 1);
    else if (state.mode === 'stuck') undo();
  }

  function secondaryAction() {
    if (state.mode === 'start') startLevel(1);
    else if (state.mode === 'stuck') (state.extraUsed ? restart : addFlask)();
  }

  function drawMute() {
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
  }

  function setMuted(value) {
    muted = value;
    save(KEYS.mute, muted ? '1' : '0');
    drawMute();
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  // ---------- 입력 ----------
  const KEY_ACTIONS = {
    KeyM: () => setMuted(!muted),
    KeyP: togglePause,
    Escape: togglePause,
    KeyR: restart,
    KeyZ: undo,
  };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    unlockAudio();
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code);
    if (KEY_ACTIONS[event.code]) KEY_ACTIONS[event.code]();
    else if (digit) tapFlask((Number(digit[1]) + 9) % 10);
    else if (event.code === 'Enter' && !ui.overlay.hidden && !(event.target instanceof HTMLButtonElement)
      && !(event.target instanceof HTMLAnchorElement)) primaryAction();
  });

  const autoPause = () => { if (state.mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(button, action) {
    button.addEventListener('click', () => { button.blur(); unlockAudio(); action(); });
  }
  bindClick(ui.button, primaryAction);
  bindClick(ui.alt, secondaryAction);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, restart);
  bindClick(ui.undo, undo);
  bindClick(ui.extra, addFlask);
  bindClick(ui.mute, () => setMuted(!muted));

  // ---------- 시작 ----------
  drawMute();
  setMode('start');
  showOverlay({
    title: 'Color Flask',
    text: TEXT.intro,
    button: state.best > 1 ? `레벨 ${state.best} 이어하기` : '시작',
    alt: state.best > 1 ? '레벨 1부터' : '',
    hint: TEXT.enter,
  });
})();
