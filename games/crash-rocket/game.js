(() => {
  'use strict';

  const BANK = window.ORCA_CHIP_BANK;
  const BEST_KEY = 'orcaArcade.crashRocket.bestMult';
  const MUTE_KEY = 'orcaArcade.muted';
  const MAX_MULT = 15;       // 폭발 지점 상한
  const CLIMB_RATE = 0.28;   // 배율 = e^(CLIMB_RATE × 초)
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
    ui.statusMsg.textContent = 'Pick a bet and launch!';
    ui.actionBtn.textContent = 'Launch!';
    ui.hint.textContent = 'Space Launch / Cash Out · M Sound';
    ui.oreLink.textContent = 'Ore Break';
    ui.dishLink.textContent = 'Dish Dash';
    ui.parcelLink.textContent = 'Parcel Sort';
  }
  ui.notice.textContent = isEn
    ? `Cash out before it blows · MAX ${MAX_MULT}× · 500 start chips`
    : `터지기 전에 탈출! · 최대 ${MAX_MULT}× · 기본 500칩`;

  const ctx = ui.canvas.getContext('2d');
  let chips = BANK.getBalance();
  let bestMult = (() => {
    try { return Math.max(1, Number(localStorage.getItem(BEST_KEY)) || 1); } catch { return 1; }
  })();
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }

  let bet = 25;
  let running = false; // 베팅이 걸린 상승 중 (탈출하면 false가 되고 로켓은 폭발까지 관전용으로 계속 난다)
  let cashed = null;   // 이번 판의 탈출 기록 { t, m, profit }
  let mult = 1.0;
  let crashAt = 2.0;
  let startedAt = 0;
  let rafId = 0;
  let points = [];

  function saveState() {
    BANK.setBalance(chips);
    try {
      localStorage.setItem(BEST_KEY, bestMult.toFixed(2));
    } catch { /* ignore */ }
  }

  function pickCrashPoint() {
    // 1.05x ~ MAX_MULT 분포 (대부분 1.2~3.5x, 가끔 고배율)
    const r = Math.random();
    if (r < 0.08) return 1.05 + Math.random() * 0.25;
    const rest = Math.max(Number.EPSILON, 1 - r); // r이 1이어도 0으로 나누지 않는다
    return Math.min(MAX_MULT, Math.max(1.15, 0.94 / rest));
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

    const toX = (t) => (t / maxT) * (w - 24) + 12;
    const toY = (m) => h - 18 - ((m - 1) / (maxM - 1)) * (h - 38);

    ctx.beginPath();
    points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(toX(pt.t), toY(pt.m));
      else ctx.lineTo(toX(pt.t), toY(pt.m));
    });
    ctx.strokeStyle = crashed ? '#f87171' : '#f6d57a';
    ctx.lineWidth = 4;
    ctx.stroke();

    const last = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(toX(last.t), toY(last.m), 7, 0, Math.PI * 2);
    ctx.fillStyle = crashed ? '#f87171' : (cashed ? '#f6d57a' : '#4ade80');
    ctx.fill();
    if (cashed) drawCashMarker(toX(cashed.t), toY(cashed.m));
  }

  /** 탈출한 지점: 초록 점 + 바닥까지 점선 + 배율 */
  function drawCashMarker(x, y) {
    const w = ui.canvas.width;
    const h = ui.canvas.height;
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, h); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#4ade80';
    ctx.fill();
    ctx.strokeStyle = '#14120f';
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = '800 15px ui-monospace, Consolas, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${cashed.m.toFixed(2)}×`, Math.min(w - 32, Math.max(32, x)), Math.max(16, y - 14));
    ctx.restore();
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
    const crashT = Math.log(crashAt) / CLIMB_RATE;
    const t = Math.min(crashT, Math.max(0, (now - startedAt) / 1000));
    const crashed = t >= crashT;
    mult = crashed ? crashAt : Math.exp(CLIMB_RATE * t);
    points.push({ t, m: mult });
    if (crashed) {
      ui.multDisplay.className = cashed ? 'mult-display cashed crashed' : 'mult-display crashed';
      ui.multDisplay.textContent = `${crashAt.toFixed(2)}×`;
      if (cashed) { // 칩은 탈출할 때 이미 정산했으므로 결과만 보여 준다
        ui.statusMsg.textContent = isEn
          ? `Cashed out at ${cashed.m.toFixed(2)}×! +${cashed.profit} chips (crashed at ${crashAt.toFixed(2)}×)`
          : `${cashed.m.toFixed(2)}× 탈출 성공! +${cashed.profit} 칩 (실제 폭발 ${crashAt.toFixed(2)}×)`;
        drawGraph(true);
        return;
      }
      running = false;
      ui.statusMsg.className = 'status-msg lose';
      ui.statusMsg.textContent = isEn ? `Crashed at ${crashAt.toFixed(2)}×! -${bet} chips` : `${crashAt.toFixed(2)}× 에서 폭발! -${bet} 칩`;
      drawGraph(true);
      saveState();
      render();
      return;
    }
    ui.multDisplay.className = cashed ? 'mult-display cashed' : 'mult-display';
    ui.multDisplay.textContent = `${mult.toFixed(2)}×`;
    drawGraph(false);
    if (running) render();
    rafId = requestAnimationFrame(tick);
  }

  function launch() {
    if (running || chips < bet) return;
    cancelAnimationFrame(rafId); // 이전 판을 관전 중이면 끝내고 새로 시작
    chips -= bet;
    running = true;
    cashed = null;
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
    running = false; // 애니메이션은 멈추지 않는다. tick이 폭발 지점까지 이어 간다
    const payout = Math.floor(bet * mult);
    chips += payout;
    cashed = { t: points[points.length - 1].t, m: mult, profit: payout - bet };
    if (mult > bestMult) bestMult = mult;
    ui.multDisplay.className = 'mult-display cashed';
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
      if (e.repeat) return; // 길게 눌러 탈출 직후 바로 재발사되는 것을 막는다
      if (running) cashOut();
      else launch();
    } else if (e.code === 'KeyM') {
      ui.muteBtn.click();
    }
  });

  drawGraph(false);
  BANK.onChange((balance) => { chips = balance; render(); });
  render();
})();
