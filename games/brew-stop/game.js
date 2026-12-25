(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MUTE_KEY = 'orcaArcade.muted';
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const REWARDS = {
    perfect: 20,
    good: 10,
    miss: -5,
    maxComboBonus: 10,
    comboBonusStep: 2,
  };

  const ui = {
    backLink: document.getElementById('backLink'),
    earnedLabel: document.getElementById('earnedLabel'),
    comboLabel: document.getElementById('comboLabel'),
    perfectLabel: document.getElementById('perfectLabel'),
    earned: document.getElementById('earned'),
    combo: document.getElementById('combo'),
    perfect: document.getElementById('perfect'),
    notice: document.getElementById('notice'),
    pauseBtn: document.getElementById('pauseBtn'),
    muteBtn: document.getElementById('muteBtn'),
    cupWrap: document.getElementById('cupWrap'),
    feedback: document.getElementById('feedback'),
    gaugeShell: document.getElementById('gaugeShell'),
    greenZone: document.getElementById('greenZone'),
    goldZone: document.getElementById('goldZone'),
    marker: document.getElementById('marker'),
    legend: document.getElementById('legend'),
    stopBtn: document.getElementById('stopBtn'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    pauseTitle: document.getElementById('pauseTitle'),
    resumeBtn: document.getElementById('resumeBtn'),
    keyHint: document.getElementById('keyHint'),
    oreLink: document.getElementById('oreLink'),
    dishLink: document.getElementById('dishLink'),
    parcelLink: document.getElementById('parcelLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.earnedLabel.textContent = 'Earned';
    ui.comboLabel.textContent = 'Combo';
    ui.perfectLabel.textContent = 'Perfect';
    ui.notice.textContent = 'Stop the brew gauge inside the gold zone!';
    ui.feedback.textContent = 'Press Space or click Stop!';
    ui.stopBtn.textContent = 'Stop Brew! (Space)';
    ui.pauseTitle.textContent = 'Paused';
    ui.resumeBtn.textContent = 'Resume';
    ui.keyHint.textContent = 'Space / Click Stop · Esc / P Pause · M Sound';
    ui.oreLink.textContent = '⛏ Ore Break';
    ui.dishLink.textContent = '🫧 Dish Dash';
    ui.parcelLink.textContent = '📦 Parcel Sort';
    ui.gaugeShell.setAttribute('aria-label', 'Brew gauge');

    ui.legend.textContent = '';
    [
      ['leg-gold', 'Gold Perfect +20 (+combo)'],
      ['leg-green', 'Green Good +10'],
      ['leg-miss', 'Outside Miss -5'],
    ].forEach(([cls, text]) => {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = text;
      ui.legend.appendChild(s);
    });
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

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    if (parent) parent.appendChild(el);
    return el;
  }

  function renderCup(mood = 'idle') {
    ui.cupWrap.textContent = '';
    const svg = svgEl('svg', { viewBox: '0 0 180 150' }, ui.cupWrap);

    const liquidColor = mood === 'perfect' ? '#92400e' : mood === 'good' ? '#6b4423' : mood === 'miss' ? '#292524' : '#7c4d25';
    const steamColor = mood === 'miss' ? '#d93b2b' : mood === 'perfect' ? '#f5b82e' : '#a8a29e';

    // Steam lines
    svgEl('path', { d: 'M64 42 Q58 28 66 16', fill: 'none', stroke: steamColor, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, svg);
    svgEl('path', { d: 'M90 38 Q84 22 92 10', fill: 'none', stroke: steamColor, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, svg);
    svgEl('path', { d: 'M116 42 Q110 28 118 16', fill: 'none', stroke: steamColor, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, svg);

    // Handle
    svgEl('path', {
      d: 'M128 68 H144 C158 68 158 106 144 106 H125',
      fill: 'none', stroke: '#141414', 'stroke-width': 7, 'stroke-linecap': 'round',
    }, svg);
    svgEl('path', {
      d: 'M128 68 H144 C155 68 155 106 144 106 H125',
      fill: 'none', stroke: '#fffdf8', 'stroke-width': 2.5, 'stroke-linecap': 'round',
    }, svg);

    // Cup body
    svgEl('path', {
      d: 'M44 54 H132 L120 124 H56 Z',
      fill: '#fffdf8', stroke: '#141414', 'stroke-width': 4, 'stroke-linejoin': 'miter',
    }, svg);

    // Coffee band / level
    svgEl('path', {
      d: 'M51 74 H125 L117 120 H59 Z',
      fill: liquidColor,
    }, svg);

    // Crema highlight
    svgEl('rect', { x: 54, y: 74, width: 68, height: 6, fill: mood === 'perfect' ? '#f5b82e' : '#c08448', opacity: mood === 'miss' ? 0.2 : 0.9 }, svg);

    // Label stripe on cup
    svgEl('rect', { x: 64, y: 88, width: 48, height: 20, fill: '#f5f0e6', stroke: '#141414', 'stroke-width': 2 }, svg);
    const lbl = svgEl('text', {
      x: 88, y: 102, 'text-anchor': 'middle',
      'font-size': 10, 'font-weight': 900, fill: '#141414',
    }, svg);
    lbl.textContent = mood === 'perfect' ? 'BEST' : mood === 'good' ? 'GOOD' : mood === 'miss' ? 'BURNT' : 'BREW';

    // Saucer
    svgEl('rect', { x: 30, y: 124, width: 116, height: 10, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 3 }, svg);
  }

  const state = {
    pos: 0, // 0..100
    dir: 1,
    speed: 62, // % per second
    greenStart: 32,
    greenWidth: 36,
    goldStart: 43,
    goldWidth: 14,
    combo: 0,
    perfect: 0,
    paused: false,
    locked: false,
  };

  let lastTime = 0;
  let nextTimer = null;

  function setupRound() {
    if (nextTimer) { clearTimeout(nextTimer); nextTimer = null; }
    state.locked = false;
    state.pos = Math.random() < 0.5 ? 2 : 98;
    state.dir = state.pos < 50 ? 1 : -1;

    // Slight variety keeping it fair and fun
    const center = 30 + Math.random() * 40; // 30..70
    const greenW = 30 + Math.random() * 10; // 30..40
    const goldW = 12 + Math.random() * 5; // 12..17
    state.greenWidth = greenW;
    state.greenStart = Math.max(4, Math.min(96 - greenW, center - greenW / 2));
    state.goldWidth = goldW;
    state.goldStart = state.greenStart + (greenW - goldW) / 2;
    state.speed = 58 + Math.min(state.combo, 8) * 5;

    ui.greenZone.style.left = `${state.greenStart}%`;
    ui.greenZone.style.width = `${state.greenWidth}%`;
    ui.goldZone.style.left = `${state.goldStart}%`;
    ui.goldZone.style.width = `${state.goldWidth}%`;
    ui.marker.style.left = `${state.pos}%`;
    ui.stopBtn.disabled = false;
    renderCup('idle');
  }

  function renderHud() {
    const earned = window.ORCA_CHIP_BANK ? window.ORCA_CHIP_BANK.getEarned() : 0;
    ui.earned.textContent = String(earned);
    ui.combo.textContent = String(state.combo);
    ui.perfect.textContent = String(state.perfect);
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    ui.muteBtn.setAttribute('aria-pressed', String(muted));
    ui.pauseBtn.textContent = isEn ? (state.paused ? 'Resume' : 'Pause') : (state.paused ? '계속하기' : '일시정지');
    ui.pauseOverlay.hidden = !state.paused;
  }

  function stopBrew() {
    if (state.paused) return;
    if (state.locked) {
      setupRound();
      return;
    }

    state.locked = true;
    ui.stopBtn.disabled = true;

    const p = state.pos;
    const inGold = p >= state.goldStart && p <= state.goldStart + state.goldWidth;
    const inGreen = p >= state.greenStart && p <= state.greenStart + state.greenWidth;

    let delta = REWARDS.miss;
    if (inGold) {
      state.combo += 1;
      state.perfect += 1;
      const bonus = Math.min(REWARDS.maxComboBonus, Math.max(0, state.combo - 1) * REWARDS.comboBonusStep);
      delta = REWARDS.perfect + bonus;
      ui.feedback.className = 'feedback perfect';
      ui.feedback.textContent = isEn
        ? `PERFECT! +${delta} chips${bonus > 0 ? ` (Combo +${bonus})` : ''}`
        : `퍼펙트! +${delta} 칩${bonus > 0 ? ` (콤보 +${bonus})` : ''}`;
      renderCup('perfect');
      beep(740, 0.09, 'triangle', 0.11);
      setTimeout(() => beep(980, 0.13, 'triangle', 0.1), 70);
    } else if (inGreen) {
      state.combo += 1;
      delta = REWARDS.good;
      ui.feedback.className = 'feedback good';
      ui.feedback.textContent = isEn ? `GOOD! +${delta} chips` : `굿! +${delta} 칩`;
      renderCup('good');
      beep(520, 0.1, 'triangle', 0.09);
    } else {
      state.combo = 0;
      delta = REWARDS.miss;
      ui.feedback.className = 'feedback miss';
      ui.feedback.textContent = isEn ? `OVER-BREWED! ${delta} chips` : `과추출! ${delta} 칩`;
      renderCup('miss');
      beep(190, 0.18, 'sawtooth', 0.08);
    }

    if (window.ORCA_CHIP_BANK) window.ORCA_CHIP_BANK.addChips(delta);
    renderHud();

    nextTimer = setTimeout(() => {
      if (!state.paused) setupRound();
    }, 760);
  }

  function tick(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;

    if (!state.paused && !state.locked) {
      state.pos += state.dir * state.speed * dt;
      if (state.pos >= 100) {
        state.pos = 100;
        state.dir = -1;
      } else if (state.pos <= 0) {
        state.pos = 0;
        state.dir = 1;
      }
      ui.marker.style.left = `${state.pos}%`;
    }

    requestAnimationFrame(tick);
  }

  function togglePause() {
    state.paused = !state.paused;
    renderHud();
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    renderHud();
  }

  ui.stopBtn.addEventListener('click', stopBrew);
  ui.gaugeShell.addEventListener('click', stopBrew);
  ui.pauseBtn.addEventListener('click', togglePause);
  ui.resumeBtn.addEventListener('click', togglePause);
  ui.muteBtn.addEventListener('click', toggleMute);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      stopBrew();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
    } else if (e.code === 'KeyM') {
      toggleMute();
    }
  });

  window.addEventListener('blur', () => {
    if (!state.paused) {
      state.paused = true;
      renderHud();
    }
  });

  setupRound();
  renderHud();
  requestAnimationFrame(tick);
})();
