(() => {
  'use strict';

  const MUTE_KEY = 'orcaArcade.muted';
  const CHIPS_KEY = 'orcaArcade.coinFlip.chips';
  const MAX_HISTORY = 14;
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    streakLabel: document.getElementById('streakLabel'),
    chips: document.getElementById('chips'),
    streak: document.getElementById('streak'),
    notice: document.getElementById('notice'),
    muteBtn: document.getElementById('muteBtn'),
    coin: document.getElementById('coin'),
    frontWord: document.getElementById('frontWord'),
    backWord: document.getElementById('backWord'),
    resultText: document.getElementById('resultText'),
    headsBtn: document.getElementById('headsBtn'),
    tailsBtn: document.getElementById('tailsBtn'),
    history: document.getElementById('history'),
    keyHint: document.getElementById('keyHint'),
    oreLink: document.getElementById('oreLink'),
    dishLink: document.getElementById('dishLink'),
    parcelLink: document.getElementById('parcelLink'),
    brewLink: document.getElementById('brewLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.chipsLabel.textContent = 'Chips';
    ui.streakLabel.textContent = 'Streak';
    ui.notice.textContent = 'Heads / Tails · 2× Payout';
    ui.frontWord.textContent = 'HEADS';
    ui.backWord.textContent = 'TAILS';
    ui.resultText.textContent = 'Pick a bet and call Heads or Tails.';
    ui.headsBtn.textContent = '1 · Heads · 2×';
    ui.tailsBtn.textContent = '2 · Tails · 2×';
    ui.keyHint.textContent = '1 Heads · 2 Tails · M Sound';
    ui.oreLink.textContent = '⛏ Ore Break';
    ui.dishLink.textContent = '🫧 Dish Dash';
    ui.parcelLink.textContent = '📦 Parcel Sort';
    ui.brewLink.textContent = '☕ Brew Stop';
    ui.history.setAttribute('aria-label', 'Recent results');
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

  let chips = (() => {
    try {
      const r = localStorage.getItem(CHIPS_KEY);
      if (r !== null && r !== '') return Math.max(0, Number(r) || 0);
    } catch { /* ignore */ }
    return 500;
  })();
  let bet = 25;
  let streak = 0;
  let busy = false;
  let angle = 0;
  const hist = [];

  function saveChips() {
    try { localStorage.setItem(CHIPS_KEY, String(chips)); } catch { /* ignore */ }
  }

  function render() {
    ui.chips.textContent = String(chips);
    ui.streak.textContent = String(streak);
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    ui.muteBtn.setAttribute('aria-pressed', String(muted));
    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = busy;
    });
    document.querySelectorAll('.pick-btn').forEach((b) => {
      b.disabled = busy || chips < bet;
    });
    ui.history.textContent = '';
    hist.forEach((h) => {
      const sp = document.createElement('span');
      sp.className = `hist-pill ${h}`;
      sp.textContent = h === 'heads' ? (isEn ? 'H' : '앞') : (isEn ? 'T' : '뒤');
      ui.history.appendChild(sp);
    });
  }

  function flip(pick) {
    if (busy || chips < bet) return;
    busy = true;
    chips -= bet;
    saveChips();

    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    const baseSpins = 4; // 1440 deg
    const remainder = angle % 360;
    const targetMod = result === 'heads' ? 0 : 180;
    angle = angle - remainder + baseSpins * 360 + targetMod;

    ui.coin.style.transform = `rotateY(${angle}deg)`;
    ui.resultText.className = 'result-text';
    ui.resultText.textContent = isEn ? 'Flipping…' : '동전 던지는 중…';
    beep(520, 0.06, 'sine', 0.07);
    render();

    setTimeout(() => {
      hist.unshift(result);
      if (hist.length > MAX_HISTORY) hist.pop();

      const label = result === 'heads'
        ? (isEn ? 'HEADS' : '앞면')
        : (isEn ? 'TAILS' : '뒷면');

      if (pick === result) {
        const payout = bet * 2;
        chips += payout;
        streak += 1;
        ui.resultText.className = 'result-text win';
        ui.resultText.textContent = isEn
          ? `${label}! Win +${payout - bet} chips`
          : `${label}! 적중 +${payout - bet} 칩`;
        beep(660, 0.1, 'triangle', 0.11);
        setTimeout(() => beep(880, 0.12, 'triangle', 0.09), 70);
      } else {
        streak = 0;
        ui.resultText.className = 'result-text lose';
        ui.resultText.textContent = isEn
          ? `${label} · Miss -${bet} chips`
          : `${label} · 빗나감 -${bet} 칩`;
        beep(190, 0.18, 'sawtooth', 0.08);
      }

      saveChips();
      busy = false;
      render();
    }, 640);
  }

  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => {
      if (busy) return;
      bet = Number(b.dataset.bet);
      render();
    });
  });
  document.querySelectorAll('.pick-btn').forEach((b) => {
    b.addEventListener('click', () => flip(b.dataset.pick));
  });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1') flip('heads');
    else if (e.code === 'Digit2') flip('tails');
    else if (e.code === 'KeyM') ui.muteBtn.click();
  });

  render();
})();
