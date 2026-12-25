(() => {
  'use strict';

  const CHIPS_KEY = 'orcaArcade.spinWheel.chips';
  const LANG = (() => { try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const SLOTS = [
    { n: 0, color: 'zero', fill: '#ca8a04' },
    { n: 1, color: 'red', fill: '#b91c1c' },
    { n: 2, color: 'black', fill: '#18181b' },
    { n: 3, color: 'red', fill: '#b91c1c' },
    { n: 4, color: 'black', fill: '#18181b' },
    { n: 5, color: 'red', fill: '#b91c1c' },
    { n: 6, color: 'black', fill: '#18181b' },
    { n: 7, color: 'red', fill: '#b91c1c' },
    { n: 8, color: 'black', fill: '#18181b' },
    { n: 9, color: 'red', fill: '#b91c1c' },
    { n: 10, color: 'black', fill: '#18181b' },
    { n: 11, color: 'red', fill: '#b91c1c' },
  ];

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    lastLabel: document.getElementById('lastLabel'),
    chips: document.getElementById('chips'),
    lastVal: document.getElementById('lastVal'),
    notice: document.getElementById('notice'),
    spinBtn: document.getElementById('spinBtn'),
    canvas: document.getElementById('wheel'),
    statusMsg: document.getElementById('statusMsg'),
    redBtn: document.getElementById('redBtn'),
    blackBtn: document.getElementById('blackBtn'),
    oddBtn: document.getElementById('oddBtn'),
    evenBtn: document.getElementById('evenBtn'),
    zeroBtn: document.getElementById('zeroBtn'),
    hint: document.getElementById('hint'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.chipsLabel.textContent = 'Chips';
    ui.lastLabel.textContent = 'Last';
    ui.notice.textContent = '12-Slot Mini Roulette';
    ui.spinBtn.textContent = 'Spin!';
    ui.statusMsg.textContent = 'Pick a bet type and click Spin!';
    ui.redBtn.textContent = 'Red · 2×';
    ui.blackBtn.textContent = 'Black · 2×';
    ui.oddBtn.textContent = 'Odd · 2×';
    ui.evenBtn.textContent = 'Even · 2×';
    ui.zeroBtn.textContent = '0 (Gold) · 10×';
    ui.hint.textContent = 'Land on 0 (Gold) for a 10× payout!';
  }

  const ctx = ui.canvas.getContext('2d');
  let chips = (() => {
    try {
      const r = localStorage.getItem(CHIPS_KEY);
      if (r !== null && r !== '') return Math.max(0, Number(r) || 0);
    } catch { /* ignore */ }
    return 500;
  })();
  let bet = 25;
  let pick = 'red';
  let angle = 0;
  let spinning = false;

  function saveChips() {
    try { localStorage.setItem(CHIPS_KEY, String(chips)); } catch { /* ignore */ }
  }

  function drawWheel() {
    const cx = 140;
    const cy = 140;
    const r = 136;
    const slice = (Math.PI * 2) / SLOTS.length;
    ctx.clearRect(0, 0, 280, 280);
    SLOTS.forEach((slot, i) => {
      const a0 = angle + i * slice - Math.PI / 2;
      const a1 = a0 + slice;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = slot.fill;
      ctx.fill();
      ctx.strokeStyle = '#d4a644';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + slice / 2);
      ctx.fillStyle = slot.color === 'zero' ? '#141414' : '#f5efe2';
      ctx.font = 'bold 16px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(slot.n), r * 0.72, 0);
      ctx.restore();
    });
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#241f1a';
    ctx.fill();
    ctx.strokeStyle = '#d4a644';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function render() {
    ui.chips.textContent = String(chips);
    ui.spinBtn.disabled = spinning || chips < bet;
    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = spinning;
    });
    document.querySelectorAll('.pick-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.pick === pick);
      b.disabled = spinning;
    });
    drawWheel();
  }

  function spin() {
    if (spinning || chips < bet) return;
    spinning = true;
    chips -= bet;
    saveChips();
    const targetIdx = Math.floor(Math.random() * SLOTS.length);
    const slice = (Math.PI * 2) / SLOTS.length;
    const startAngle = angle;
    // Land targetIdx center under top pointer (-PI/2)
    const targetAngle = startAngle + Math.PI * 2 * 4 + ((Math.PI * 2 - (targetIdx + 0.5) * slice) - (startAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const duration = 1200;
    const t0 = performance.now();
    ui.statusMsg.className = 'status-msg';
    ui.statusMsg.textContent = isEn ? 'Spinning…' : '돌아가는 중…';
    render();

    function step(now) {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      angle = startAngle + (targetAngle - startAngle) * ease;
      drawWheel();
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        spinning = false;
        const slot = SLOTS[targetIdx];
        ui.lastVal.textContent = String(slot.n);
        let won = false;
        let mult = 0;
        if (pick === 'zero' && slot.n === 0) { won = true; mult = 10; }
        else if (pick === 'red' && slot.color === 'red') { won = true; mult = 2; }
        else if (pick === 'black' && slot.color === 'black') { won = true; mult = 2; }
        else if (pick === 'odd' && slot.n > 0 && slot.n % 2 === 1) { won = true; mult = 2; }
        else if (pick === 'even' && slot.n > 0 && slot.n % 2 === 0) { won = true; mult = 2; }

        if (won) {
          const payout = bet * mult;
          chips += payout;
          ui.statusMsg.className = 'status-msg win';
          ui.statusMsg.textContent = isEn
            ? `Landed on ${slot.n}! Win +${payout - bet} chips`
            : `${slot.n}번 적중! +${payout - bet} 칩`;
        } else {
          ui.statusMsg.className = 'status-msg lose';
          ui.statusMsg.textContent = isEn
            ? `Landed on ${slot.n}. Lost -${bet} chips`
            : `${slot.n}번. -${bet} 칩`;
        }
        saveChips();
        render();
      }
    }
    requestAnimationFrame(step);
  }

  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => { bet = Number(b.dataset.bet); render(); });
  });
  document.querySelectorAll('.pick-btn').forEach((b) => {
    b.addEventListener('click', () => { pick = b.dataset.pick; render(); });
  });
  ui.spinBtn.addEventListener('click', spin);
  render();
})();
