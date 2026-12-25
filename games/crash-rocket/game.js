(() => {
  'use strict';

  const CHIPS_KEY = 'orcaArcade.crashRocket.chips';
  const BEST_KEY = 'orcaArcade.crashRocket.bestMult';
  const MUTE_KEY = 'orcaArcade.muted';
  const LANG = (() => { try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    bestLabel: document.getElementById('bestLabel'),
    chips: document.getElementById('chips'),
    bestMult: document.getElementById('bestMult'),
    notice: document.getElementById('notice'),
    muteBtn: document.getElementById('muteBtn'),
    canvas: document.getElementById('graph'),
    multDisplay: document.getElementById('multDisplay'),
    statusMsg: document.getElementById('statusMsg'),
    actionBtn: document.getElementById('actionBtn'),
    hint: document.getElementById('hint'),
    oreLink: document.getElementById('oreLink'),
    dishLink: document.getElementById('dishLink'),
    parcelLink: document.getElementById('parcelLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.chipsLabel.textContent = 'Chips';
    ui.bestLabel.textContent = 'Best';
    ui.notice.textContent = 'Cash out before it blows · 500 start chips';
    ui.statusMsg.textContent = 'Pick a bet and launch!';
    ui.actionBtn.textContent = 'Launch!';
    ui.hint.textContent = 'Space Launch / Cash Out · M Sound';
    ui.oreLink.textContent = 'Ore Break';
    ui.dishLink.textContent = 'Dish Dash';
    ui.parcelLink.textContent = 'Parcel Sort';
  }

  const ctx = ui.canvas.getContext('2d');
  let chips = (() => {
    try { const r = localStorage.getItem(CHIPS_KEY); if (r !== null && r !== '') return Math.max(0, Number(r) || 0); } catch { /* ignore */ }
    return 500;
  })();
  let bestMult = (() => {
    try { return Math.max(1, Number(localStorage.getItem(BEST_KEY)) || 1); } catch { return 1; }
  })();
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }

  let bet = 25;
  let running = false;
  let mult = 1.0;
  let crashAt = 2.0;
  let startedAt = 0;
  let rafId = 0;
  let points = [];

  function saveState() {
    try {
      localStorage.setItem(CHIPS_KEY, String(Math.floor(chips)));
      localStorage.setItem(BEST_KEY, bestMult.toFixed(2));
    } catch { /* ignore */ }
  }

  function pickCrashPoint() {
    // 1.05x ~ 12x 분포 (대부분 1.2~3.5x, 가끔 고배율)
    const r = Math.random();
    if (r < 0.08) return 1.05 + Math.random() * 0.25;
    return Math.min(12, Math.max(1.15, 0.94 / (1 - r)));
  }

  function drawGraph(crashed) {
    const w = ui.canvas.width;
    const h = ui.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(212, 166, 68, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 40; y < h; y += 45) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    if (points.length < 2) return;
    const maxT = Math.max(4, points[points.length - 1].t);
    const maxM = Math.max(2.5, mult * 1.15);

    ctx.beginPath();
    points.forEach((pt, idx) => {
      const x = (pt.t / maxT) * (w - 24) + 12;
      const y = h - 18 - ((pt.m - 1) / (maxM - 1)) * (h - 38);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = crashed ? '#f87171' : '#f6d57a';
    ctx.lineWidth = 4;
    ctx.stroke();

    const last = points[points.length - 1];
    const lx = (last.t / maxT) * (w - 24) + 12;
    const ly = h - 18 - ((last.m - 1) / (maxM - 1)) * (h - 38);
    ctx.beginPath();
    ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.fillStyle = crashed ? '#f87171' : '#4ade80';
    ctx.fill();
  }

  function render() {
    ui.chips.textContent = String(Math.floor(chips));
    ui.bestMult.textContent = `${bestMult.toFixed(2)}×`;
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    ui.muteBtn.setAttribute('aria-pressed', String(muted));
    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = running;
    });
    if (running) {
      ui.actionBtn.className = 'main-btn cashout';
      ui.actionBtn.textContent = isEn ? `Cash Out (+${Math.floor(bet * mult)})` : `탈출! (+${Math.floor(bet * mult)})`;
      ui.actionBtn.disabled = false;
    } else {
      ui.actionBtn.className = 'main-btn';
      ui.actionBtn.textContent = isEn ? 'Launch!' : '발사!';
      ui.actionBtn.disabled = chips < bet;
    }
  }

  function tick(now) {
    if (!running) return;
    const t = (now - startedAt) / 1000;
    mult = Math.exp(0.28 * t);
    points.push({ t, m: mult });
    if (mult >= crashAt) {
      running = false;
      mult = crashAt;
      ui.multDisplay.className = 'mult-display crashed';
      ui.multDisplay.textContent = `${crashAt.toFixed(2)}×`;
      ui.statusMsg.className = 'status-msg lose';
      ui.statusMsg.textContent = isEn ? `Crashed at ${crashAt.toFixed(2)}×! -${bet} chips` : `${crashAt.toFixed(2)}× 에서 폭발! -${bet} 칩`;
      drawGraph(true);
      saveState();
      render();
      return;
    }
    ui.multDisplay.className = 'mult-display';
    ui.multDisplay.textContent = `${mult.toFixed(2)}×`;
    drawGraph(false);
    render();
    rafId = requestAnimationFrame(tick);
  }

  function launch() {
    if (running || chips < bet) return;
    chips -= bet;
    running = true;
    mult = 1.0;
    crashAt = pickCrashPoint();
    points = [{ t: 0, m: 1.0 }];
    startedAt = performance.now();
    ui.statusMsg.className = 'status-msg';
    ui.statusMsg.textContent = isEn ? 'Climbing… cash out anytime!' : '상승 중… 언제든 탈출하세요!';
    saveState();
    render();
    rafId = requestAnimationFrame(tick);
  }

  function cashOut() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(rafId);
    const payout = Math.floor(bet * mult);
    chips += payout;
    if (mult > bestMult) bestMult = mult;
    ui.multDisplay.className = 'mult-display cashed';
    ui.multDisplay.textContent = `${mult.toFixed(2)}×`;
    ui.statusMsg.className = 'status-msg win';
    ui.statusMsg.textContent = isEn
      ? `Cashed out at ${mult.toFixed(2)}×! +${payout - bet} chips`
      : `${mult.toFixed(2)}× 탈출 성공! +${payout - bet} 칩`;
    drawGraph(false);
    saveState();
    render();
  }

  ui.actionBtn.addEventListener('click', () => (running ? cashOut() : launch()));
  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => { bet = Number(b.dataset.bet); render(); });
  });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (running) cashOut();
      else launch();
    } else if (e.code === 'KeyM') {
      ui.muteBtn.click();
    }
  });

  drawGraph(false);
  render();
})();
