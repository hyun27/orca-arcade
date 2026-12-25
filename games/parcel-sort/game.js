(() => {
  'use strict';

  const MUTE_KEY = 'orcaArcade.muted';
  const LANG = (() => { try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const TYPES = [
    { key: 'left', icon: '▲', color: '#d93b2b', ko: '빨강', en: 'Red' },
    { key: 'down', icon: '●', color: '#166534', ko: '초록', en: 'Green' },
    { key: 'right', icon: '■', color: '#1d4ed8', ko: '파랑', en: 'Blue' },
  ];

  const ui = {
    backLink: document.getElementById('backLink'),
    earnedLabel: document.getElementById('earnedLabel'),
    sortedLabel: document.getElementById('sortedLabel'),
    comboLabel: document.getElementById('comboLabel'),
    earned: document.getElementById('earned'),
    sorted: document.getElementById('sorted'),
    combo: document.getElementById('combo'),
    notice: document.getElementById('notice'),
    pauseBtn: document.getElementById('pauseBtn'),
    muteBtn: document.getElementById('muteBtn'),
    nextQueue: document.getElementById('nextQueue'),
    parcelBox: document.getElementById('parcelBox'),
    parcelIcon: document.getElementById('parcelIcon'),
    parcelName: document.getElementById('parcelName'),
    statusMsg: document.getElementById('statusMsg'),
    binLeftLabel: document.getElementById('binLeftLabel'),
    binDownLabel: document.getElementById('binDownLabel'),
    binRightLabel: document.getElementById('binRightLabel'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    pauseTitle: document.getElementById('pauseTitle'),
    resumeBtn: document.getElementById('resumeBtn'),
    hint: document.getElementById('hint'),
    oreLink: document.getElementById('oreLink'),
    dishLink: document.getElementById('dishLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.earnedLabel.textContent = 'Earned';
    ui.sortedLabel.textContent = 'Sorted';
    ui.comboLabel.textContent = 'Combo';
    ui.notice.textContent = 'Sort parcels left / down / right!';
    ui.statusMsg.textContent = 'Use ← / ↓ / → or click the matching bin!';
    ui.binLeftLabel.textContent = 'Red (▲)';
    ui.binDownLabel.textContent = 'Green (●)';
    ui.binRightLabel.textContent = 'Blue (■)';
    ui.pauseTitle.textContent = 'Paused';
    ui.resumeBtn.textContent = 'Resume';
    ui.hint.textContent = 'Correct +6 chips (+combo bonus) · Wrong -4 chips';
    ui.oreLink.textContent = '⛏ Ore Break';
    ui.dishLink.textContent = '🫧 Dish Dash';
  }

  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }
  let audioCtx = null;

  function beep(freq, dur, type = 'triangle', vol = 0.09) {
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
    } catch { /* ignore */ }
  }

  const pick = () => TYPES[Math.floor(Math.random() * TYPES.length)];
  const state = {
    queue: [pick(), pick(), pick(), pick()],
    sorted: 0,
    combo: 0,
    paused: false,
  };

  function render() {
    const earned = window.ORCA_CHIP_BANK ? window.ORCA_CHIP_BANK.getEarned() : 0;
    ui.earned.textContent = String(earned);
    ui.sorted.textContent = String(state.sorted);
    ui.combo.textContent = String(state.combo);
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    ui.muteBtn.setAttribute('aria-pressed', String(muted));
    ui.pauseBtn.textContent = isEn ? (state.paused ? 'Resume' : 'Pause') : (state.paused ? '계속하기' : '일시정지');
    ui.pauseOverlay.hidden = !state.paused;

    const cur = state.queue[0];
    ui.parcelBox.style.background = cur.color;
    ui.parcelIcon.textContent = cur.icon;
    ui.parcelName.textContent = isEn ? cur.en : cur.ko;

    ui.nextQueue.textContent = '';
    state.queue.slice(1).forEach((item) => {
      const div = document.createElement('div');
      div.className = 'q-item';
      div.style.background = item.color;
      div.textContent = item.icon;
      ui.nextQueue.appendChild(div);
    });
  }

  function sortParcel(bin) {
    if (state.paused) return;
    const cur = state.queue[0];
    if (bin === cur.key) {
      state.sorted += 1;
      state.combo += 1;
      const gain = 6 + Math.min(10, Math.floor((state.combo - 1) / 3) * 2);
      if (window.ORCA_CHIP_BANK) window.ORCA_CHIP_BANK.addChips(gain);
      state.queue.shift();
      state.queue.push(pick());
      ui.statusMsg.className = 'status-msg gain';
      ui.statusMsg.textContent = isEn ? `Sorted! +${gain} chips (Combo ${state.combo})` : `정확! +${gain} 칩 (${state.combo}콤보)`;
      ui.parcelBox.classList.remove('ok');
      void ui.parcelBox.offsetWidth;
      ui.parcelBox.classList.add('ok');
      setTimeout(() => ui.parcelBox.classList.remove('ok'), 90);
      beep(520 + Math.min(300, state.combo * 20), 0.06, 'triangle', 0.1);
    } else {
      state.combo = 0;
      if (window.ORCA_CHIP_BANK) window.ORCA_CHIP_BANK.addChips(-4);
      ui.statusMsg.className = 'status-msg loss';
      ui.statusMsg.textContent = isEn ? 'Wrong bin! -4 chips' : '잘못 분류했어요! -4 칩';
      ui.parcelBox.classList.remove('bad');
      void ui.parcelBox.offsetWidth;
      ui.parcelBox.classList.add('bad');
      setTimeout(() => ui.parcelBox.classList.remove('bad'), 220);
      beep(170, 0.12, 'sawtooth', 0.09);
    }
    render();
  }

  document.querySelectorAll('.bin-btn').forEach((b) => {
    b.addEventListener('click', () => sortParcel(b.dataset.bin));
  });
  ui.pauseBtn.addEventListener('click', () => { state.paused = !state.paused; render(); });
  ui.resumeBtn.addEventListener('click', () => { state.paused = false; render(); });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft') { e.preventDefault(); sortParcel('left'); }
    else if (e.code === 'ArrowDown') { e.preventDefault(); sortParcel('down'); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); sortParcel('right'); }
    else if (e.code === 'KeyP' || e.code === 'Escape') { state.paused = !state.paused; render(); }
    else if (e.code === 'KeyM') { ui.muteBtn.click(); }
  });

  window.addEventListener('blur', () => {
    if (!state.paused) { state.paused = true; render(); }
  });

  render();
})();
