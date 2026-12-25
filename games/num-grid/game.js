/* Num Grid - 9×9 숫자 배치 논리 퍼즐 (외부 의존성 없음) */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const CONFIG = {
    box: 3,
    // clues: 남길 숫자 수. singles: 한 칸/한 자리 추론만으로 끝까지 풀리는 판만 허용
    // tricky: 그 추론만으로는 막히는 판을 우선 선택
    difficulties: [
      { label: '쉬움', clues: 42, singles: true, tricky: false },
      { label: '보통', clues: 33, singles: true, tricky: false },
      { label: '어려움', clues: 26, singles: false, tricky: true },
    ],
    defaultDifficulty: 0,
    generatorTries: 8,
    clearDelay: 700,
    clockTick: 250,
  };
  const KEYS = { best: 'orcaArcade.numGrid.best', muted: 'orcaArcade.muted' };
  const SFX = {
    enter: { type: 'triangle', from: 330, to: 440, dur: 0.08, vol: 0.12 },
    note: { type: 'sine', from: 520, to: 560, dur: 0.05, vol: 0.08 },
    erase: { type: 'triangle', from: 260, to: 180, dur: 0.08, vol: 0.12 },
    undo: { type: 'sine', from: 240, to: 160, dur: 0.1, vol: 0.12 },
    conflict: { type: 'square', from: 170, to: 120, dur: 0.14, vol: 0.05 },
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

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /* ===== 퍼즐 논리 (순수 함수, 0은 빈칸) ===== */
  const SIZE = CONFIG.box ** 2;
  const CELLS = SIZE ** 2;
  const DIGITS = Array.from({ length: SIZE }, (_, k) => k + 1);
  const bit = (digit) => 1 << digit;
  const rowOf = (i) => Math.floor(i / SIZE);
  const colOf = (i) => i % SIZE;
  const boxOf = (i) => Math.floor(rowOf(i) / CONFIG.box) * CONFIG.box + Math.floor(colOf(i) / CONFIG.box);
  const ALL_CELLS = [...Array(CELLS).keys()];
  const UNITS = [rowOf, colOf, boxOf].flatMap((unitOf) => (
    [...Array(SIZE).keys()].map((u) => ALL_CELLS.filter((i) => unitOf(i) === u))));
  const PEERS = ALL_CELLS.map((i) => ALL_CELLS.filter((k) => (
    k !== i && (rowOf(k) === rowOf(i) || colOf(k) === colOf(i) || boxOf(k) === boxOf(i)))));

  const Rules = {
    options: (values, i) => DIGITS.filter((d) => PEERS[i].every((k) => values[k] !== d)),
    conflicts: (values) => values.map((v, i) => v > 0 && PEERS[i].some((k) => values[k] === v)),

    /**
     * 후보가 가장 적은 칸부터 채우는 백트래킹. limit개를 찾으면 멈추고 개수를 돌려준다.
     * limit에 도달하면 values에는 마지막 해답이 채워져 있다.
     */
    search(values, limit) {
      let found = 0;
      const step = () => {
        let target = -1;
        let choices = null;
        for (const i of ALL_CELLS) {
          if (values[i]) continue;
          const options = Rules.options(values, i);
          if (!choices || options.length < choices.length) { target = i; choices = options; }
          if (choices.length < 2) break;
        }
        if (target < 0) { found += 1; return found >= limit; }
        for (const digit of shuffle(choices)) {
          values[target] = digit;
          if (step()) return true;
        }
        values[target] = 0;
        return false;
      };
      step();
      return found;
    },
    isUnique: (values) => Rules.search(values.slice(), 2) === 1,

    /** 후보가 하나뿐인 칸, 또는 줄·상자에서 자리가 하나뿐인 숫자만으로 풀리는지. 풀리면 해답도 유일하다. */
    solvesBySingles(source) {
      const values = source.slice();
      const options = values.map((v, i) => (v ? 0 : Rules.options(values, i).reduce((mask, d) => mask | bit(d), 0)));
      const place = (i, digit) => {
        values[i] = digit;
        options[i] = 0;
        for (const k of PEERS[i]) options[k] &= ~bit(digit);
      };
      for (let progress = true; progress;) {
        progress = false;
        for (const i of ALL_CELLS) {
          const digit = DIGITS.find((d) => options[i] === bit(d));
          if (digit) { place(i, digit); progress = true; }
        }
        for (const unit of UNITS) {
          for (const digit of DIGITS) {
            const spots = unit.filter((i) => options[i] & bit(digit));
            if (spots.length === 1) { place(spots[0], digit); progress = true; }
          }
        }
      }
      return values.every(Boolean);
    },
  };

  const Generator = {
    solution() {
      const values = new Array(CELLS).fill(0);
      Rules.search(values, 1);
      return values;
    },
    /** 완성판에서 한 칸씩 지우되, 난이도의 풀이 조건이 깨지면 그 칸은 되살린다. */
    carve({ clues, singles }) {
      const values = Generator.solution();
      const solvable = singles ? Rules.solvesBySingles : Rules.isUnique;
      let left = CELLS;
      for (const i of shuffle(ALL_CELLS.slice())) {
        if (left <= clues) break;
        const digit = values[i];
        values[i] = 0;
        if (solvable(values)) left -= 1;
        else values[i] = digit;
      }
      return values;
    },
    create(difficulty) {
      let puzzle = Generator.carve(difficulty);
      for (let t = 1; difficulty.tricky && t < CONFIG.generatorTries && Rules.solvesBySingles(puzzle); t += 1) {
        puzzle = Generator.carve(difficulty);
      }
      return puzzle;
    },
  };

  /* ===== 상태 ===== */
  const state = {
    status: 'ready',   // ready | playing | paused | cleared
    difficulty: CONFIG.defaultDifficulty,
    puzzle: [],        // 처음 주어진 숫자
    values: [],
    notes: [],         // 칸마다 후보 숫자 비트마스크
    history: [],       // { values, notes, selected }
    selected: 0,
    noteMode: false,
    credited: false,   // 이 퍼즐을 기록에 이미 더했는지
    best: Math.max(0, Math.floor(Number(Store.load(KEYS.best))) || 0),
  };
  let clearTimer = 0;

  /* ===== 화면 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    time: $('time'), left: $('left'), best: $('best'), difficulties: $('difficulties'),
    fresh: $('newBtn'), undo: $('undoBtn'), restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    pad: $('pad'), digits: $('digits'), notes: $('notesBtn'), erase: $('eraseBtn'),
    wrap: $('boardWrap'), board: $('board'), overlay: $('overlay'), title: $('overlayTitle'),
    text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  const OVERLAYS = {
    ready: () => ({
      title: 'Num Grid', button: '시작',
      text: '가로줄, 세로줄, 굵은 선 상자마다\n1부터 9까지 한 번씩만 넣으세요.',
      hint: '모든 퍼즐의 해답은 하나뿐입니다.',
    }),
    paused: () => ({ title: '일시정지', button: '계속하기', text: '판은 잠시 가려 두었습니다.', hint: 'Esc 또는 P로 돌아가기' }),
    cleared: () => ({
      title: '퍼즐 완성', button: '새 퍼즐',
      text: `${CONFIG.difficulties[state.difficulty].label} 퍼즐을 ${Clock.text()}에 풀었습니다.\n지금까지 푼 퍼즐: ${state.best}개`,
      hint: 'Enter 새 퍼즐 · R 같은 퍼즐 다시',
    }),
  };

  function createSpan(className, text, parent) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    parent.appendChild(span);
    return span;
  }

  const cells = ALL_CELLS.map((i) => {
    const el = document.createElement('button');
    el.type = 'button';
    const digit = createSpan('digit', '', el);
    const noteGrid = createSpan('notes', '', el);
    const notes = DIGITS.map((d) => createSpan('', String(d), noteGrid));
    el.addEventListener('click', () => { Sound.unlock(); select(i); });
    el.addEventListener('focus', () => select(i));
    ui.board.appendChild(el);
    return { el, digit, notes };
  });

  function cellLabel(i, conflict) {
    const value = state.values[i];
    const memo = DIGITS.filter((d) => state.notes[i] & bit(d));
    const parts = [`${rowOf(i) + 1}행 ${colOf(i) + 1}열`, value ? String(value) : '빈칸'];
    if (state.puzzle[i]) parts.push('주어진 숫자');
    if (memo.length) parts.push(`메모 ${memo.join(' ')}`);
    if (conflict) parts.push('충돌');
    return parts.join(', ');
  }

  function renderBoard() {
    const { values, notes, selected, puzzle } = state;
    const conflicts = Rules.conflicts(values);
    const lastInBox = (n) => n % CONFIG.box === CONFIG.box - 1 && n < SIZE - 1;
    cells.forEach(({ el, digit, notes: marks }, i) => {
      const flags = {
        'edge-right': lastInBox(colOf(i)),
        'edge-bottom': lastInBox(rowOf(i)),
        given: puzzle[i] > 0,
        peer: PEERS[selected].includes(i),
        same: values[i] > 0 && values[i] === values[selected],
        selected: i === selected,
        conflict: conflicts[i],
      };
      el.className = ['cell', ...Object.keys(flags).filter((name) => flags[name])].join(' ');
      el.tabIndex = i === selected ? 0 : -1;
      el.setAttribute('aria-label', cellLabel(i, conflicts[i]));
      digit.textContent = values[i] || '';
      marks.forEach((mark, k) => mark.classList.toggle('on', Boolean(notes[i] & bit(DIGITS[k]))));
    });
    ui.board.classList.toggle('solved', state.status === 'cleared');
  }

  function renderPad() {
    const playing = state.status === 'playing';
    padButtons.forEach(({ btn, left }, k) => {
      const remaining = Math.max(0, SIZE - state.values.filter((v) => v === DIGITS[k]).length);
      left.textContent = String(remaining);
      btn.disabled = !playing;
      btn.classList.toggle('done', remaining === 0);
      btn.setAttribute('aria-label', `${DIGITS[k]} 입력, ${remaining}개 남음`);
    });
    ui.erase.disabled = !playing;
    ui.notes.disabled = !playing;
    ui.notes.textContent = state.noteMode ? '메모 켬' : '메모 끔';
    ui.notes.setAttribute('aria-pressed', String(state.noteMode));
    ui.pad.classList.toggle('notes-on', state.noteMode);
  }

  function render() {
    ui.left.textContent = String(state.values.filter((v) => !v).length);
    ui.best.textContent = String(state.best);
    ui.undo.disabled = state.status !== 'playing' || !state.history.length;
    ui.pause.disabled = state.status !== 'playing' && state.status !== 'paused';
    ui.pause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
    [...ui.difficulties.children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === state.difficulty)));
    renderBoard();
    renderPad();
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
    state.values = state.puzzle.slice();
    state.notes = new Array(CELLS).fill(0);
    state.history = [];
    state.selected = Math.max(0, state.puzzle.indexOf(0));
    Clock.reset();
    setStatus(status);
  }

  function newPuzzle(difficulty = state.difficulty, status = 'playing') {
    state.difficulty = difficulty;
    state.puzzle = Generator.create(CONFIG.difficulties[difficulty]);
    state.credited = false;
    restart(status);
  }

  /* ===== 칸 편집 ===== */
  function select(i) {
    if (state.status !== 'playing' || i === state.selected) return;
    state.selected = i;
    renderBoard();
  }

  const canEdit = () => state.status === 'playing' && !state.puzzle[state.selected];

  function remember() {
    state.history.push({ values: state.values.slice(), notes: state.notes.slice(), selected: state.selected });
  }

  function toggleNote(digit) {
    if (!canEdit() || state.values[state.selected]) return;
    remember();
    state.notes[state.selected] ^= bit(digit);
    Sound.play('note');
    render();
  }

  function enterDigit(digit) {
    const { selected, values, notes } = state;
    if (!canEdit() || values[selected] === digit) return;
    remember();
    values[selected] = digit;
    notes[selected] = 0;
    for (const k of PEERS[selected]) notes[k] &= ~bit(digit);
    const conflicts = Rules.conflicts(values);
    if (values.every(Boolean) && !conflicts.includes(true)) { finish(); return; }
    Sound.play(conflicts[selected] ? 'conflict' : 'enter');
    render();
  }

  const input = (digit) => (state.noteMode ? toggleNote(digit) : enterDigit(digit));

  function erase() {
    const { selected, values, notes } = state;
    if (!canEdit() || (!values[selected] && !notes[selected])) return;
    remember();
    values[selected] = 0;
    notes[selected] = 0;
    Sound.play('erase');
    render();
  }

  function undo() {
    if (state.status !== 'playing' || !state.history.length) return;
    Object.assign(state, state.history.pop());
    Sound.play('undo');
    render();
  }

  function toggleNoteMode() {
    if (state.status !== 'playing') return;
    state.noteMode = !state.noteMode;
    renderPad();
  }

  /* ===== 입력 ===== */
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function moveSelection([dCol, dRow]) {
    const clamp = (n) => Math.max(0, Math.min(SIZE - 1, n));
    const next = clamp(rowOf(state.selected) + dRow) * SIZE + clamp(colOf(state.selected) + dCol);
    select(next);
    cells[next].el.focus();
  }

  /** 한글 입력 상태에서도 동작하도록 윗줄 숫자는 물리 키로, 숫자패드는 NumLock이 켜졌을 때만 읽는다. */
  function digitFrom(e) {
    const match = /^(Digit|Numpad)(\d)$/.exec(e.code);
    if (!match || (match[1] === 'Numpad' && !/^\d$/.test(e.key))) return null;
    return Number(match[2]);
  }

  const SHORTCUTS = {
    KeyM: toggleMute, KeyP: togglePause, Escape: togglePause, KeyR: () => restart(), KeyZ: undo,
    KeyN: toggleNoteMode, Backspace: erase, Delete: erase,
  };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    Sound.unlock();
    if (ARROWS[e.code]) {
      if (state.status === 'playing') { e.preventDefault(); moveSelection(ARROWS[e.code]); }
      return;
    }
    if (e.repeat) { if (e.code === 'Enter') e.preventDefault(); return; }
    const digit = digitFrom(e);
    if (digit !== null) { if (digit) input(digit); else erase(); }
    else if (SHORTCUTS[e.code]) SHORTCUTS[e.code]();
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

  CONFIG.difficulties.forEach(({ label }, i) => addButton(ui.difficulties, label, () => {
    if (i !== state.difficulty) newPuzzle(i, state.status === 'ready' ? 'ready' : 'playing');
  }));
  const padButtons = DIGITS.map((digit) => {
    const btn = addButton(ui.digits, String(digit), () => input(digit));
    btn.classList.add('digit-btn');
    return { btn, left: createSpan('left', '', btn) };
  });
  bindClick(ui.button, proceed);
  bindClick(ui.fresh, () => newPuzzle());
  bindClick(ui.undo, undo);
  bindClick(ui.restart, () => restart());
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);
  bindClick(ui.notes, toggleNoteMode);
  bindClick(ui.erase, erase);

  renderMute();
  newPuzzle(state.difficulty, 'ready');
})();
