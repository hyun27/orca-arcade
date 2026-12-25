/* Dice Vault - 주사위 5개로 13칸 점수표를 채우는 게임. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.diceVault.best';
  const MUTE_KEY = 'orcaArcade.muted';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const DICE_COUNT = 5;
  const FACES = 6;
  const ROLLS_PER_TURN = 3;
  const BONUS = { target: 63, score: 35 };
  const FIXED = { fullHouse: 25, smallStraight: 30, largeStraight: 40, fiveKind: 50 };
  const ROLL_ANIMATION = { ticks: 8, interval: 60, spin: 26 };
  const REST_TILT = [-4, 3, -2, 4, -3]; // 굴러 멈춘 느낌을 주는 주사위별 기울기(도)

  // 눈 위치(100×100 좌표)와 눈금별로 켜지는 위치
  const PIPS = { tl: [28, 28], tr: [72, 28], ml: [28, 50], c: [50, 50], mr: [72, 50], bl: [28, 72], br: [72, 72] };
  const FACE_PIPS = [
    [], ['c'], ['tl', 'br'], ['tl', 'c', 'br'], ['tl', 'tr', 'bl', 'br'],
    ['tl', 'tr', 'c', 'bl', 'br'], ['tl', 'tr', 'ml', 'mr', 'bl', 'br'],
  ];

  // ---------- 점수 규칙 (모두 주사위 배열을 받는 순수 함수) ----------
  const sum = (dice) => dice.reduce((total, value) => total + value, 0);
  const sumOf = (face) => (dice) => sum(dice.filter((value) => value === face));
  const countsOf = (dice) => {
    const counts = Array(FACES + 1).fill(0);
    for (const value of dice) counts[value]++;
    return counts;
  };
  const hasKind = (dice, size) => Math.max(...countsOf(dice)) >= size;
  function longestRun(dice) {
    let run = 0;
    let longest = 0;
    for (const count of countsOf(dice)) {
      run = count > 0 ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    return longest;
  }

  const UPPER = Array.from({ length: FACES }, (_, i) => ({
    id: `face${i + 1}`, face: i + 1, name: `${i + 1}의 눈`, rule: `${i + 1}만 모두 더하기`, score: sumOf(i + 1),
  }));
  const LOWER = [
    { id: 'threeKind', name: '쓰리 오브 어 카인드', rule: '같은 눈 3개 · 합계', score: (d) => (hasKind(d, 3) ? sum(d) : 0) },
    { id: 'fourKind', name: '포 오브 어 카인드', rule: '같은 눈 4개 · 합계', score: (d) => (hasKind(d, 4) ? sum(d) : 0) },
    {
      id: 'fullHouse', name: '풀하우스', rule: `3개 + 2개 · ${FIXED.fullHouse}점`,
      score: (d) => (countsOf(d).includes(3) && countsOf(d).includes(2) ? FIXED.fullHouse : 0),
    },
    {
      id: 'smallStraight', name: '스몰 스트레이트', rule: `연속 4개 · ${FIXED.smallStraight}점`,
      score: (d) => (longestRun(d) >= 4 ? FIXED.smallStraight : 0),
    },
    {
      id: 'largeStraight', name: '라지 스트레이트', rule: `연속 5개 · ${FIXED.largeStraight}점`,
      score: (d) => (longestRun(d) >= 5 ? FIXED.largeStraight : 0),
    },
    { id: 'fiveKind', name: '파이브 킨드', rule: `같은 눈 5개 · ${FIXED.fiveKind}점`, score: (d) => (hasKind(d, 5) ? FIXED.fiveKind : 0) },
    { id: 'chance', name: '찬스', rule: '조건 없이 합계', score: sum },
  ];
  const CATEGORIES = [...UPPER, ...LOWER];

  // ---------- 저장소 (막혀 있어도 게임은 계속된다) ----------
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

  function tone(from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    osc.connect(envelope(volume, start, duration));
    osc.start(start);
    osc.stop(start + duration);
  }

  // 나무판에 부딪히는 짧은 잡음. 여러 번 겹치면 주사위 구르는 소리가 된다.
  function knock(delay, pitch, volume) {
    if (muted || !audio) return;
    const duration = 0.045;
    const start = audio.currentTime + delay;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    filter.Q.value = 2.5;
    source.connect(filter);
    filter.connect(envelope(volume, start, duration));
    source.start(start);
  }

  const sfx = {
    rattle: () => {
      const hits = 11;
      for (let i = 0; i < hits; i++) knock((i / hits) * 0.48 + Math.random() * 0.03, 900 + Math.random() * 1500, 0.5 - i * 0.025);
    },
    hold: (on) => tone(on ? 420 : 340, on ? 560 : 260, 0.07, 0.1),
    score: () => { tone(523, 525, 0.09, 0.12); tone(784, 786, 0.16, 0.12, 0.08); },
    zero: () => tone(240, 150, 0.2, 0.12),
    bonus: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 0.12, 0.2 + i * 0.09)),
    gameOver: () => [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.3, 0.13, 0.25 + i * 0.15)),
  };

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let dice = Array(DICE_COUNT).fill(0); // 0 = 아직 굴리지 않음
  let held = Array(DICE_COUNT).fill(false);
  let rollsLeft = ROLLS_PER_TURN;
  let rolling = null; // { timer, tick, result }
  let scores = {}; // 칸 id -> 기록한 점수
  let lastScored = null;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);

  const hasRolled = () => rollsLeft < ROLLS_PER_TURN;
  const filledCount = () => Object.keys(scores).length;
  const canRoll = () => mode === 'playing' && !rolling && rollsLeft > 0 && held.includes(false);
  const canHold = () => mode === 'playing' && !rolling && hasRolled() && rollsLeft > 0;
  const canScore = (id) => mode === 'playing' && !rolling && hasRolled() && !(id in scores);

  function totals() {
    const add = (list) => list.reduce((total, { id }) => total + (scores[id] ?? 0), 0);
    const upper = add(UPPER);
    const lower = add(LOWER);
    const bonus = upper >= BONUS.target ? BONUS.score : 0;
    return { upper, bonus, lower, total: upper + bonus + lower };
  }

  // ---------- DOM 만들기 ----------
  const $ = (id) => document.getElementById(id);
  const ui = {
    turn: $('turn'), score: $('score'), best: $('best'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    stage: $('stage'), table: $('table'), sheet: $('sheet'), message: $('message'), dice: $('dice'),
    roll: $('rollBtn'), rollsLabel: $('rollsLabel'), rollMarks: $('rollMarks'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svg(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  }

  function createDieSvg(className, pipRadius) {
    const root = svg('svg', { viewBox: '0 0 106 106', 'aria-hidden': 'true', class: className });
    const box = { width: 96, height: 96, rx: 12 };
    root.append(svg('rect', { ...box, x: 8, y: 8, class: 'die-shadow' }), svg('rect', { ...box, x: 2, y: 2, class: 'die-face' }));
    const pips = svg('g', {});
    root.append(pips);
    return { root, pips, pipRadius };
  }

  function drawFace(die, value) {
    die.pips.replaceChildren(...FACE_PIPS[value].map((key) => svg('circle', {
      cx: PIPS[key][0], cy: PIPS[key][1], r: value === 1 ? die.pipRadius * 1.5 : die.pipRadius,
      class: value === 1 ? 'pip is-ace' : 'pip',
    })));
  }

  // 마우스로 누른 버튼에 포커스가 남으면 Space가 굴리기 대신 그 버튼을 다시 누르게 된다.
  function onPress(button, action) {
    button.addEventListener('click', (event) => {
      if (event.detail > 0) button.blur();
      unlockAudio();
      action();
    });
  }

  const dieViews = dice.map((_, index) => {
    const button = el('button', 'die');
    button.type = 'button';
    const face = createDieSvg('', 9);
    const tag = el('span', 'die-tag');
    button.append(face.root, tag);
    onPress(button, () => toggleHold(index));
    ui.dice.append(button);
    return { button, face, tag };
  });

  const rollMarks = Array.from({ length: ROLLS_PER_TURN }, () => ui.rollMarks.appendChild(el('i')));

  function createCategoryRow(category) {
    const row = el('button', 'row');
    row.type = 'button';
    row.dataset.category = category.id;
    if (category.face) {
      const icon = createDieSvg('row-face', 10);
      drawFace(icon, category.face);
      row.append(icon.root);
    }
    const cell = el('span', 'cell');
    row.append(el('span', 'row-name', category.name), el('span', 'row-rule', category.rule), cell);
    onPress(row, () => scoreCategory(category));
    return { row, cell, category };
  }

  function createSummaryRow(className, name) {
    const row = el('div', className);
    const rule = el('span', 'row-rule');
    const cell = el('span', 'cell');
    row.append(el('span', 'row-name', name), rule, cell);
    return { row, rule, cell };
  }

  const rows = CATEGORIES.map(createCategoryRow);
  const upperHead = createSummaryRow('section-head', '상단');
  const lowerHead = createSummaryRow('section-head', '하단');
  const bonusRow = createSummaryRow('row is-bonus', '보너스');
  const totalRow = createSummaryRow('row is-total', '총점');
  $('upper').append(upperHead.row, ...rows.slice(0, UPPER.length).map((r) => r.row), bonusRow.row);
  $('lower').append(lowerHead.row, ...rows.slice(UPPER.length).map((r) => r.row), totalRow.row);

  // ---------- 그리기 ----------
  function messageText() {
    if (rolling) return '굴리는 중…';
    if (!hasRolled()) return '주사위를 굴려 턴을 시작하세요';
    if (rollsLeft === 0) return '점수표에서 기록할 칸을 고르세요';
    if (!held.includes(false)) return '모두 고정했어요. 하나를 풀거나 점수를 기록하세요';
    return '남길 주사위를 고정하고 다시 굴리거나 기록하세요';
  }

  function renderDice() {
    const holdable = canHold();
    dieViews.forEach(({ button, face, tag }, i) => {
      const value = dice[i];
      if (!rolling || held[i]) {
        drawFace(face, value);
        face.root.style.setProperty('--tilt', `${value ? REST_TILT[i] : 0}deg`);
      }
      button.classList.toggle('is-held', held[i]);
      button.classList.toggle('is-blank', value === 0 && !rolling);
      button.disabled = !holdable;
      button.setAttribute('aria-pressed', String(held[i]));
      button.setAttribute('aria-label', `주사위 ${i + 1}, ${value ? `눈 ${value}` : '굴리기 전'}${held[i] ? ', 고정됨' : ''}`);
      tag.textContent = held[i] ? '고정' : String(i + 1);
    });
  }

  function renderSheet() {
    const showPreview = hasRolled() && !rolling && (mode === 'playing' || mode === 'paused');
    for (const { row, cell, category } of rows) {
      const filled = category.id in scores;
      const preview = showPreview && !filled ? category.score(dice) : null;
      const value = filled ? scores[category.id] : preview;
      cell.textContent = value ?? '';
      row.classList.toggle('is-filled', filled);
      row.classList.toggle('is-open', !filled);
      row.classList.toggle('is-zero', preview === 0);
      row.classList.toggle('is-last', filled && lastScored === category.id);
      row.disabled = !canScore(category.id);
      const status = filled ? `기록 ${value}점` : preview === null ? '비어 있음' : `예상 ${value}점`;
      row.setAttribute('aria-label', `${category.name}, ${category.rule}, ${status}`);
    }
    const sums = totals();
    upperHead.cell.textContent = sums.upper;
    lowerHead.cell.textContent = sums.lower;
    bonusRow.rule.textContent = sums.bonus ? '달성!' : `${sums.upper}/${BONUS.target}`;
    bonusRow.cell.textContent = `+${BONUS.score}`;
    bonusRow.row.classList.toggle('is-earned', sums.bonus > 0);
    totalRow.cell.textContent = sums.total;
    ui.score.textContent = sums.total;
  }

  function render() {
    renderDice();
    renderSheet();
    ui.turn.textContent = `${Math.min(filledCount() + 1, CATEGORIES.length)}/${CATEGORIES.length}`;
    ui.best.textContent = best;
    ui.message.textContent = messageText();
    ui.roll.disabled = !canRoll();
    ui.rollsLabel.textContent = `남은 굴림 ${rollsLeft}회`;
    rollMarks.forEach((mark, i) => mark.classList.toggle('is-left', i < rollsLeft));

    const covered = mode !== 'playing';
    ui.overlay.hidden = !covered;
    ui.table.inert = covered;
    ui.sheet.inert = covered;
    ui.stage.classList.toggle('is-paused', mode === 'paused');
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  // ---------- 진행 ----------
  const randomFace = () => 1 + Math.floor(Math.random() * FACES);

  function roll() {
    if (!canRoll()) return;
    rollsLeft--;
    // 결과는 먼저 정하고 애니메이션은 보여 주기만 하므로, 도중에 멈춰도 결과가 바뀌지 않는다.
    const result = dice.map((value, i) => (held[i] ? value : randomFace()));
    rolling = { result, tick: 0, timer: 0 };
    sfx.rattle();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { finishRoll(); return; }
    rolling.timer = setInterval(tumble, ROLL_ANIMATION.interval);
    tumble();
    render();
  }

  function tumble() {
    if (++rolling.tick > ROLL_ANIMATION.ticks) { finishRoll(); return; }
    dieViews.forEach(({ face }, i) => {
      if (held[i]) return;
      drawFace(face, randomFace());
      face.root.style.setProperty('--tilt', `${(Math.random() * 2 - 1) * ROLL_ANIMATION.spin}deg`);
    });
  }

  function finishRoll() {
    if (!rolling) return;
    clearInterval(rolling.timer);
    dice = rolling.result;
    rolling = null;
    render();
  }

  function toggleHold(index) {
    if (!canHold()) return;
    held[index] = !held[index];
    sfx.hold(held[index]);
    render();
  }

  function startTurn() {
    dice = Array(DICE_COUNT).fill(0);
    held = Array(DICE_COUNT).fill(false);
    rollsLeft = ROLLS_PER_TURN;
  }

  function scoreCategory(category) {
    if (!canScore(category.id)) return;
    const hadBonus = totals().bonus > 0;
    const points = category.score(dice);
    scores[category.id] = points;
    lastScored = category.id;
    if (points > 0) sfx.score(); else sfx.zero();
    if (!hadBonus && totals().bonus > 0) sfx.bonus();
    if (filledCount() === CATEGORIES.length) endGame();
    else startTurn();
    render();
  }

  function endGame() {
    const { total, bonus } = totals();
    const isBest = total > best;
    if (isBest) { best = total; save(BEST_KEY, best); }
    mode = 'gameover';
    sfx.gameOver();
    const record = isBest ? '최고 기록을 새로 썼어요!' : `최고 기록은 ${best}점입니다.`;
    const bonusText = bonus ? ` 상단 보너스 +${bonus}점을 챙겼습니다.` : '';
    showOverlay(`${total}점`, `${CATEGORIES.length}칸을 모두 채웠습니다.${bonusText} ${record}`, '새 게임', 'Enter로 새 게임');
  }

  function newGame() {
    if (rolling) finishRoll();
    scores = {};
    lastScored = null;
    startTurn();
    mode = 'playing';
    render();
  }

  function pause() {
    if (mode !== 'playing') return;
    finishRoll();
    mode = 'paused';
    showOverlay('일시정지', '주사위와 점수표를 잠시 가려 두었습니다.', '계속하기', 'P 또는 Esc로 계속');
    render();
  }

  function resume() {
    if (mode !== 'paused') return;
    mode = 'playing';
    render();
  }

  const togglePause = () => (mode === 'paused' ? resume() : pause());
  const advanceOverlay = () => (mode === 'paused' ? resume() : newGame());

  function renderMute() {
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
  }

  function toggleMute() {
    muted = !muted;
    save(MUTE_KEY, muted ? '1' : '0');
    if (muted && audio) audio.suspend().catch(() => {});
    unlockAudio();
    renderMute();
  }

  // ---------- 입력 ----------
  onPress(ui.roll, roll);
  onPress(ui.pause, togglePause);
  onPress(ui.restart, newGame);
  onPress(ui.mute, toggleMute);
  onPress(ui.button, advanceOverlay);

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { code } = event;
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(code);
    const confirm = code === 'Space' || code === 'Enter' || code === 'NumpadEnter';
    // 키보드로 버튼을 고른 상태라면 브라우저 기본 동작(버튼 누르기)에 맡긴다.
    if (confirm && event.target.closest('button, a')) return;

    if (code === 'Space') event.preventDefault(); // 페이지 스크롤 방지
    if (event.repeat) return;

    unlockAudio();
    if (code === 'Escape' || code === 'KeyP') togglePause();
    else if (code === 'KeyM') toggleMute();
    else if (mode === 'playing' && (code === 'KeyR' || code === 'Space')) roll();
    else if (mode === 'playing' && digit) toggleHold(Number(digit[1]) - 1);
    // 종료 화면에서는 굴리기 연타로 결과를 놓치지 않도록 Enter만 받는다.
    else if (confirm && (mode === 'start' || mode === 'paused' || (mode === 'gameover' && code !== 'Space'))) advanceOverlay();
  });

  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  showOverlay('다이스 볼트', `한 턴에 세 번까지 굴려 점수표 ${CATEGORIES.length}칸을 채우세요. 상단 합계가 ${BONUS.target}점 이상이면 보너스 ${BONUS.score}점!`, '게임 시작', 'Space 또는 Enter로 시작');
  renderMute();
  render();
})();
