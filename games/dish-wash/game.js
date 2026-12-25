(() => {
  'use strict';

  const MUTE_KEY = 'orcaArcade.muted';
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const DIRS = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'];
  const ARROW_GLYPH = {
    ArrowLeft: '←',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowRight: '→',
  };

  const ui = {
    backLink: document.getElementById('backLink'),
    earnedLabel: document.getElementById('earnedLabel'),
    roundLabel: document.getElementById('roundLabel'),
    missLabel: document.getElementById('missLabel'),
    earned: document.getElementById('earned'),
    round: document.getElementById('round'),
    miss: document.getElementById('miss'),
    notice: document.getElementById('notice'),
    restartBtn: document.getElementById('restartBtn'),
    pauseBtn: document.getElementById('pauseBtn'),
    muteBtn: document.getElementById('muteBtn'),
    rewardTag: document.getElementById('rewardTag'),
    penaltyTag: document.getElementById('penaltyTag'),
    plate: document.getElementById('plate'),
    seqRow: document.getElementById('seqRow'),
    finishHint: document.getElementById('finishHint'),
    statusMsg: document.getElementById('statusMsg'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    pauseTitle: document.getElementById('pauseTitle'),
    resumeBtn: document.getElementById('resumeBtn'),
    spacePadBtn: document.getElementById('spacePadBtn'),
    otherJobLink: document.getElementById('otherJobLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.earnedLabel.textContent = 'Earned';
    ui.roundLabel.textContent = 'Dish';
    ui.missLabel.textContent = 'Misses';
    ui.notice.textContent = 'Enter arrows, then press Space to rinse!';
    ui.restartBtn.textContent = 'New Dish';
    ui.pauseTitle.textContent = 'Paused';
    ui.resumeBtn.textContent = 'Resume';
    ui.otherJobLink.textContent = '⛏ Go Mine Ore →';
  }

  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }
  let audioCtx = null;

  function beep(freq, dur, type = 'triangle', vol = 0.1) {
    if (muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch {
      // ignore
    }
  }

  const state = {
    round: 1,
    seq: [],
    idx: 0,
    misses: 0,
    baseReward: 25,
    penaltyPerMiss: 6,
    paused: false,
    msg: isEn ? 'Enter the arrow sequence in order, then press Space!' : '예시 방향키를 순서대로 입력하고 Space를 누르세요.',
    msgKind: '',
  };

  function generateDish() {
    // 5~10개 랜덤 방향키 조합
    const minLen = Math.min(8, 5 + Math.floor((state.round - 1) / 3));
    const len = minLen + Math.floor(Math.random() * (10 - minLen + 1));
    state.seq = Array.from({ length: len }, () => DIRS[Math.floor(Math.random() * DIRS.length)]);
    state.idx = 0;
    state.misses = 0;
    state.baseReward = len * 5;
    state.penaltyPerMiss = 6;
  }

  function render() {
    const earned = window.ORCA_CHIP_BANK ? window.ORCA_CHIP_BANK.getEarned() : 0;
    ui.earned.textContent = String(earned);
    ui.round.textContent = String(state.round);
    ui.miss.textContent = String(state.misses);
    ui.rewardTag.textContent = isEn ? `Base +${state.baseReward} chips` : `기본 보상 +${state.baseReward} 칩`;
    ui.penaltyTag.textContent = isEn ? `Miss -${state.penaltyPerMiss} chips` : `실수당 -${state.penaltyPerMiss} 칩`;

    ui.seqRow.textContent = '';
    state.seq.forEach((dir, i) => {
      const box = document.createElement('span');
      box.className = 'arrow-key';
      if (i < state.idx) box.classList.add('done');
      else if (i === state.idx) box.classList.add('current');
      box.textContent = ARROW_GLYPH[dir];
      ui.seqRow.appendChild(box);
    });

    const ready = state.idx >= state.seq.length;
    ui.finishHint.classList.toggle('ready', ready);
    ui.finishHint.textContent = isEn
      ? (ready ? 'Ready! Press Space to rinse!' : 'Finish arrows, then press Space to rinse!')
      : (ready ? '완료! 지금 Space를 눌러 접시를 헹구세요!' : '모두 맞힌 뒤 Space 로 헹구기!');

    ui.statusMsg.className = `status-msg ${state.msgKind}`;
    ui.statusMsg.textContent = state.msg;

    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    ui.muteBtn.setAttribute('aria-pressed', String(muted));
    ui.pauseBtn.textContent = isEn ? (state.paused ? 'Resume' : 'Pause') : (state.paused ? '계속하기' : '일시정지');
    ui.pauseOverlay.hidden = !state.paused;
  }

  function triggerShake() {
    ui.plate.classList.remove('shake');
    void ui.plate.offsetWidth;
    ui.plate.classList.add('shake');
    setTimeout(() => ui.plate.classList.remove('shake'), 240);
  }

  function handleDirection(dir) {
    if (state.paused) return;
    if (state.idx >= state.seq.length) {
      state.misses += 1;
      state.msg = isEn ? 'Sequence done—press Space to rinse! (-6)' : '방향키는 다 입력했어요! Space를 누르세요! (실수 +1)';
      state.msgKind = 'loss';
      triggerShake();
      beep(180, 0.1, 'sawtooth', 0.08);
      render();
      return;
    }

    if (dir === state.seq[state.idx]) {
      state.idx += 1;
      beep(420 + state.idx * 45, 0.06, 'triangle', 0.1);
      if (state.idx >= state.seq.length) {
        state.msg = isEn ? 'All matched! Press Space to finish!' : '전부 맞혔습니다! Space를 눌러 마무리하세요!';
        state.msgKind = 'gain';
      } else {
        state.msg = isEn ? `Nice! (${state.idx}/${state.seq.length})` : `좋아요! (${state.idx}/${state.seq.length})`;
        state.msgKind = '';
      }
    } else {
      state.misses += 1;
      state.msg = isEn
        ? `Oops! Expected ${ARROW_GLYPH[state.seq[state.idx]]} (Miss ${state.misses})`
        : `틀렸어요! 필요한 키: ${ARROW_GLYPH[state.seq[state.idx]]} (실수 ${state.misses}회)`;
      state.msgKind = 'loss';
      triggerShake();
      beep(160, 0.12, 'sawtooth', 0.09);
    }
    render();
  }

  function handleSpace() {
    if (state.paused) return;
    if (state.idx < state.seq.length) {
      const remaining = state.seq.length - state.idx;
      state.misses += 1;
      state.msg = isEn
        ? `Too early! ${remaining} arrow(s) left (Miss ${state.misses})`
        : `아직 덜 입력했어요! ${remaining}개 남음 (실수 ${state.misses}회)`;
      state.msgKind = 'loss';
      triggerShake();
      beep(170, 0.12, 'sawtooth', 0.09);
      render();
      return;
    }

    const net = state.baseReward - state.misses * state.penaltyPerMiss;
    if (window.ORCA_CHIP_BANK) window.ORCA_CHIP_BANK.addChips(net);
    if (net >= 0) {
      state.msg = isEn
        ? `Sparkling clean! +${net} chips (Misses: ${state.misses})`
        : `뽀득뽀득 완료! +${net} 칩 (실수 ${state.misses}회)`;
      state.msgKind = 'gain';
      beep(660, 0.08, 'triangle', 0.13);
      setTimeout(() => beep(880, 0.12, 'triangle', 0.12), 60);
    } else {
      state.msg = isEn
        ? `Dish cracked… ${net} chips (Misses: ${state.misses})`
        : `접시가 금 갔네요… ${net} 칩 (실수 ${state.misses}회)`;
      state.msgKind = 'loss';
      beep(150, 0.2, 'sawtooth', 0.1);
    }
    state.round += 1;
    generateDish();
    render();
  }

  function togglePause() {
    state.paused = !state.paused;
    render();
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  }

  function restart() {
    generateDish();
    state.msg = isEn ? 'Fresh dish! Follow the arrows, then Space.' : '새 접시! 방향키를 순서대로 누르고 Space!';
    state.msgKind = '';
    render();
  }

  ui.restartBtn.addEventListener('click', restart);
  ui.pauseBtn.addEventListener('click', togglePause);
  ui.resumeBtn.addEventListener('click', togglePause);
  ui.muteBtn.addEventListener('click', toggleMute);
  ui.spacePadBtn.addEventListener('click', handleSpace);
  document.querySelectorAll('.pad-btn[data-dir]').forEach((btn) => {
    btn.addEventListener('click', () => handleDirection(btn.dataset.dir));
  });

  window.addEventListener('keydown', (e) => {
    if (DIRS.includes(e.code)) {
      e.preventDefault();
      handleDirection(e.code);
    } else if (e.code === 'Space') {
      e.preventDefault();
      handleSpace();
    } else if (e.code === 'KeyR') {
      restart();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
    } else if (e.code === 'KeyM') {
      toggleMute();
    }
  });

  window.addEventListener('blur', () => {
    if (!state.paused) {
      state.paused = true;
      render();
    }
  });

  generateDish();
  render();
})();
