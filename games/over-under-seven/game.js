(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MUTE_KEY = 'orcaArcade.muted';
  const CHIPS_KEY = 'orcaArcade.overUnderSeven.chips';
  const MAX_HISTORY = 12;
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const PIP_MAP = {
    1: [[50, 50]],
    2: [[26, 26], [74, 74]],
    3: [[26, 26], [50, 50], [74, 74]],
    4: [[26, 26], [74, 26], [26, 74], [74, 74]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[26, 24], [74, 24], [26, 50], [74, 50], [26, 76], [74, 76]],
  };

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    streakLabel: document.getElementById('streakLabel'),
    chips: document.getElementById('chips'),
    streak: document.getElementById('streak'),
    notice: document.getElementById('notice'),
    muteBtn: document.getElementById('muteBtn'),
    die1: document.getElementById('die1'),
    die2: document.getElementById('die2'),
    sumText: document.getElementById('sumText'),
    history: document.getElementById('history'),
    underBtn: document.getElementById('underBtn'),
    exactBtn: document.getElementById('exactBtn'),
    overBtn: document.getElementById('overBtn'),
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
    ui.notice.textContent = '2 Dice · Exact 7 pays 5×';
    ui.sumText.textContent = 'Pick a bet and choose Under, 7, or Over.';
    ui.underBtn.textContent = 'Under (<7) · 2×';
    ui.exactBtn.textContent = 'Exact 7 · 5×';
    ui.overBtn.textContent = 'Over (>7) · 2×';
    ui.keyHint.textContent = '1 Under · 2 Exact 7 · 3 Over · M Sound';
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

  function renderDie(container, value) {
    container.textContent = '';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');

    if (!value) {
      const txt = document.createElementNS(SVG_NS, 'text');
      txt.setAttribute('x', '50');
      txt.setAttribute('y', '64');
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('font-size', '44');
      txt.setAttribute('font-weight', '900');
      txt.setAttribute('fill', '#2b241d');
      txt.textContent = '?';
      svg.appendChild(txt);
    } else {
      const fill = value === 1 ? '#b91c1c' : '#1f1b17';
      PIP_MAP[value].forEach(([cx, cy]) => {
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', String(cx));
        dot.setAttribute('cy', String(cy));
        dot.setAttribute('r', '10');
        dot.setAttribute('fill', fill);
        svg.appendChild(dot);
      });
    }
    container.appendChild(svg);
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
      sp.className = `hist-pill ${h.cat}`;
      const tag = h.cat === 'under' ? (isEn ? 'U' : '언') : h.cat === 'over' ? (isEn ? 'O' : '오') : '7';
      sp.textContent = `${h.sum}(${tag})`;
      ui.history.appendChild(sp);
    });
  }

  function roll(pick) {
    if (busy || chips < bet) return;
    busy = true;
    chips -= bet;
    saveChips();
    ui.die1.classList.add('rolling');
    ui.die2.classList.add('rolling');
    ui.sumText.className = 'sum-text';
    ui.sumText.textContent = isEn ? 'Rolling…' : '굴리는 중…';
    beep(280, 0.08, 'square', 0.05);
    render();

    setTimeout(() => {
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const sum = d1 + d2;
      const cat = sum < 7 ? 'under' : sum > 7 ? 'over' : 'exact';
      const label = cat === 'under'
        ? (isEn ? 'UNDER' : '언더')
        : cat === 'over'
          ? (isEn ? 'OVER' : '오버')
          : (isEn ? 'EXACT 7' : '정확히 7');

      ui.die1.classList.remove('rolling');
      ui.die2.classList.remove('rolling');
      renderDie(ui.die1, d1);
      renderDie(ui.die2, d2);

      hist.unshift({ sum, cat });
      if (hist.length > MAX_HISTORY) hist.pop();

      const won = pick === cat;
      const mult = cat === 'exact' ? 5 : 2;
      if (won) {
        const payout = bet * mult;
        chips += payout;
        streak += 1;
        ui.sumText.className = 'sum-text win';
        ui.sumText.textContent = isEn
          ? `${d1} + ${d2} = ${sum} (${label}) · Win +${payout - bet}!`
          : `${d1} + ${d2} = ${sum} (${label}) · 적중! +${payout - bet} 칩`;
        beep(cat === 'exact' ? 760 : 540, 0.14, 'triangle', 0.11);
      } else {
        streak = 0;
        ui.sumText.className = 'sum-text lose';
        ui.sumText.textContent = isEn
          ? `${d1} + ${d2} = ${sum} (${label}) · Miss -${bet}`
          : `${d1} + ${d2} = ${sum} (${label}) · 빗나감 -${bet} 칩`;
        beep(200, 0.16, 'sawtooth', 0.08);
      }

      saveChips();
      busy = false;
      render();
    }, 360);
  }

  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => {
      if (busy) return;
      bet = Number(b.dataset.bet);
      render();
    });
  });
  document.querySelectorAll('.pick-btn').forEach((b) => {
    b.addEventListener('click', () => roll(b.dataset.pick));
  });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1') roll('under');
    else if (e.code === 'Digit2') roll('exact');
    else if (e.code === 'Digit3') roll('over');
    else if (e.code === 'KeyM') ui.muteBtn.click();
  });

  renderDie(ui.die1, 0);
  renderDie(ui.die2, 0);
  render();
})();
