(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MUTE_KEY = 'orcaArcade.muted';
  const CHIPS_KEY = 'orcaArcade.penaltyShot.chips';
  const MAX_HISTORY = 12;
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const ZONES = [
    { id: 0, ko: '왼쪽', en: 'Left', ballX: -128, ballY: -108, keeperX: -126, keeperRot: -28 },
    { id: 1, ko: '가운데', en: 'Center', ballX: 0, ballY: -116, keeperX: 0, keeperRot: 0 },
    { id: 2, ko: '오른쪽', en: 'Right', ballX: 128, ballY: -108, keeperX: 126, keeperRot: 28 },
  ];

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    streakLabel: document.getElementById('streakLabel'),
    chips: document.getElementById('chips'),
    streak: document.getElementById('streak'),
    notice: document.getElementById('notice'),
    muteBtn: document.getElementById('muteBtn'),
    pitchWrap: document.getElementById('pitchWrap'),
    resultText: document.getElementById('resultText'),
    leftBtn: document.getElementById('leftBtn'),
    centerBtn: document.getElementById('centerBtn'),
    rightBtn: document.getElementById('rightBtn'),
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
    ui.notice.textContent = '3-Zone Penalty · Goal 2×';
    ui.resultText.textContent = 'Click the goal or press 1/2/3 to shoot.';
    ui.leftBtn.textContent = '1 · Left';
    ui.centerBtn.textContent = '2 · Center';
    ui.rightBtn.textContent = '3 · Right';
    ui.keyHint.textContent = '1 Left · 2 Center · 3 Right · M Sound';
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

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    if (parent) parent.appendChild(el);
    return el;
  }

  let keeperGroup = null;
  let ballGroup = null;
  let zoneRects = [];

  function buildPitch() {
    ui.pitchWrap.textContent = '';
    const svg = svgEl('svg', { viewBox: '0 0 520 260', 'aria-hidden': 'true' }, ui.pitchWrap);

    // Night lounge stadium sky
    svgEl('rect', { x: 0, y: 0, width: 520, height: 150, fill: '#1f1b17' }, svg);
    // Warm turf
    svgEl('rect', { x: 0, y: 150, width: 520, height: 110, fill: '#224a2c' }, svg);
    svgEl('rect', { x: 0, y: 150, width: 520, height: 12, fill: '#2c5c38' }, svg);
    svgEl('line', { x1: 0, y1: 150, x2: 520, y2: 150, stroke: '#f5efe2', 'stroke-width': 2.5, opacity: 0.7 }, svg);
    svgEl('circle', { cx: 260, cy: 224, r: 4, fill: '#f5efe2', opacity: 0.8 }, svg);

    // Goal net interior
    svgEl('rect', { x: 64, y: 36, width: 392, height: 116, fill: '#2b241d', opacity: 0.85 }, svg);
    for (let x = 92; x < 456; x += 28) {
      svgEl('line', { x1: x, y1: 36, x2: x, y2: 152, stroke: '#cfc4b0', 'stroke-width': 1, opacity: 0.2 }, svg);
    }
    for (let y = 60; y < 152; y += 24) {
      svgEl('line', { x1: 64, y1: y, x2: 456, y2: y, stroke: '#cfc4b0', 'stroke-width': 1, opacity: 0.2 }, svg);
    }

    // Goal zone guides
    svgEl('line', { x1: 195, y1: 36, x2: 195, y2: 152, stroke: '#d4a644', 'stroke-width': 1.5, 'stroke-dasharray': '5 5', opacity: 0.5 }, svg);
    svgEl('line', { x1: 325, y1: 36, x2: 325, y2: 152, stroke: '#d4a644', 'stroke-width': 1.5, 'stroke-dasharray': '5 5', opacity: 0.5 }, svg);

    // Clickable zones
    const bounds = [
      { x: 64, w: 131 },
      { x: 195, w: 130 },
      { x: 325, w: 131 },
    ];
    zoneRects = bounds.map((b, idx) => {
      const r = svgEl('rect', {
        x: b.x, y: 36, width: b.w, height: 116, class: 'goal-zone',
      }, svg);
      const label = svgEl('text', {
        x: b.x + b.w / 2, y: 58, 'text-anchor': 'middle',
        fill: '#f6d57a', 'font-size': 13, 'font-weight': 800, opacity: 0.65,
        'pointer-events': 'none',
      }, svg);
      label.textContent = String(idx + 1);
      r.addEventListener('click', () => shoot(idx));
      return r;
    });

    // Brass goalposts
    svgEl('path', {
      d: 'M64 152 L64 36 L456 36 L456 152',
      fill: 'none', stroke: '#f6d57a', 'stroke-width': 7, 'stroke-linejoin': 'miter',
    }, svg);

    // Goalkeeper (centered at x=260, y=112)
    keeperGroup = svgEl('g', { class: 'keeper-group', transform: 'translate(0, 0)' }, svg);
    const body = svgEl('g', { transform: 'translate(260, 112)' }, keeperGroup);
    // Arms
    svgEl('line', { x1: -28, y1: -10, x2: 28, y2: -10, stroke: '#f6d57a', 'stroke-width': 7, 'stroke-linecap': 'round' }, body);
    // Gloves
    svgEl('circle', { cx: -30, cy: -10, r: 6, fill: '#f5efe2', stroke: '#141414', 'stroke-width': 2 }, body);
    svgEl('circle', { cx: 30, cy: -10, r: 6, fill: '#f5efe2', stroke: '#141414', 'stroke-width': 2 }, body);
    // Legs
    svgEl('rect', { x: -13, y: 14, width: 9, height: 26, rx: 3, fill: '#1f1b17' }, body);
    svgEl('rect', { x: 4, y: 14, width: 9, height: 26, rx: 3, fill: '#1f1b17' }, body);
    // Torso
    svgEl('rect', { x: -16, y: -18, width: 32, height: 34, rx: 5, fill: '#d4a644', stroke: '#141414', 'stroke-width': 2 }, body);
    // Head
    svgEl('circle', { cx: 0, cy: -30, r: 11, fill: '#f5efe2', stroke: '#141414', 'stroke-width': 2 }, body);

    // Soccer ball (starts at penalty spot 260, 224)
    ballGroup = svgEl('g', { class: 'ball-group', transform: 'translate(0, 0) scale(1)' }, svg);
    const ball = svgEl('g', { transform: 'translate(260, 224)' }, ballGroup);
    svgEl('circle', { cx: 0, cy: 0, r: 14, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, ball);
    svgEl('polygon', { points: '0,-6 6,-2 4,5 -4,5 -6,-2', fill: '#1f1b17' }, ball);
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
  let resetTimer = null;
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
    const disableShot = busy || chips < bet;
    document.querySelectorAll('.pick-btn').forEach((b) => { b.disabled = disableShot; });
    zoneRects.forEach((r) => r.classList.toggle('disabled', disableShot));

    ui.history.textContent = '';
    hist.forEach((h) => {
      const sp = document.createElement('span');
      sp.className = `hist-pill ${h.won ? 'win' : 'lose'}`;
      sp.textContent = h.won ? (isEn ? 'G' : '골') : (isEn ? 'S' : '막');
      ui.history.appendChild(sp);
    });
  }

  function resetPositions() {
    if (keeperGroup) keeperGroup.setAttribute('transform', 'translate(0, 0)');
    if (ballGroup) ballGroup.setAttribute('transform', 'translate(0, 0)');
  }

  function shoot(zoneIdx) {
    if (busy || chips < bet) return;
    if (resetTimer) { clearTimeout(resetTimer); resetTimer = null; }
    busy = true;
    chips -= bet;
    saveChips();

    const target = ZONES[zoneIdx];
    const keeperIdx = Math.floor(Math.random() * 3);
    const keeper = ZONES[keeperIdx];

    resetPositions();
    ui.resultText.className = 'result-text';
    ui.resultText.textContent = isEn ? 'Shot away…' : '슛!';
    beep(220, 0.08, 'triangle', 0.1);
    render();

    requestAnimationFrame(() => {
      keeperGroup.setAttribute(
        'transform',
        `translate(${keeper.keeperX}, 0) rotate(${keeper.keeperRot} 260 112)`
      );
      ballGroup.setAttribute(
        'transform',
        `translate(${target.ballX}, ${target.ballY})`
      );
    });

    setTimeout(() => {
      const won = zoneIdx !== keeperIdx;
      hist.unshift({ won });
      if (hist.length > MAX_HISTORY) hist.pop();

      const zName = isEn ? target.en : target.ko;
      const kName = isEn ? keeper.en : keeper.ko;

      if (won) {
        const payout = bet * 2;
        chips += payout;
        streak += 1;
        ui.resultText.className = 'result-text win';
        ui.resultText.textContent = isEn
          ? `GOAL! Shot ${zName}, Keeper ${kName} · +${payout - bet} chips`
          : `골! (${zName} / 키퍼 ${kName}) · +${payout - bet} 칩`;
        beep(580, 0.1, 'triangle', 0.11);
        setTimeout(() => beep(780, 0.14, 'triangle', 0.1), 80);
      } else {
        streak = 0;
        ui.resultText.className = 'result-text lose';
        ui.resultText.textContent = isEn
          ? `SAVED! Keeper dove ${kName} · -${bet} chips`
          : `선방! 키퍼가 ${kName}으로 막음 · -${bet} 칩`;
        beep(180, 0.18, 'sawtooth', 0.09);
      }

      saveChips();
      busy = false;
      render();
      resetTimer = setTimeout(resetPositions, 900);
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
    b.addEventListener('click', () => shoot(Number(b.dataset.zone)));
  });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1') shoot(0);
    else if (e.code === 'Digit2') shoot(1);
    else if (e.code === 'Digit3') shoot(2);
    else if (e.code === 'KeyM') ui.muteBtn.click();
  });

  buildPitch();
  render();
})();
