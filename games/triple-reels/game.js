(() => {
  'use strict';

  const CHIPS_KEY = 'orcaArcade.tripleReels.chips';
  const BEST_KEY = 'orcaArcade.tripleReels.best';
  const MUTE_KEY = 'orcaArcade.muted';
  const LANG = (() => { try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const SYMBOLS = [
    { ch: '●', mult: 4, color: '#166534' },
    { ch: '▲', mult: 5, color: '#d93b2b' },
    { ch: '★', mult: 8, color: '#d97706' },
    { ch: '◆', mult: 12, color: '#1d4ed8' },
    { ch: '7', mult: 20, color: '#b91c1c' },
  ];

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    bestLabel: document.getElementById('bestLabel'),
    chips: document.getElementById('chips'),
    best: document.getElementById('best'),
    notice: document.getElementById('notice'),
    muteBtn: document.getElementById('muteBtn'),
    reels: [document.getElementById('reel0'), document.getElementById('reel1'), document.getElementById('reel2')],
    statusMsg: document.getElementById('statusMsg'),
    spinBtn: document.getElementById('spinBtn'),
    pairNote: document.getElementById('pairNote'),
    hint: document.getElementById('hint'),
    oreLink: document.getElementById('oreLink'),
    dishLink: document.getElementById('dishLink'),
    parcelLink: document.getElementById('parcelLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.chipsLabel.textContent = 'Chips';
    ui.bestLabel.textContent = 'Best';
    ui.notice.textContent = '3-Reel Retro Slot · 500 start chips';
    ui.statusMsg.textContent = 'Pick a bet and spin!';
    ui.spinBtn.textContent = 'Spin!';
    ui.pairNote.textContent = '2 matching · 2×';
    ui.hint.textContent = 'Space Spin · M Sound';
    ui.oreLink.textContent = 'Ore Break';
    ui.dishLink.textContent = 'Dish Dash';
    ui.parcelLink.textContent = 'Parcel Sort';
  }

  let chips = (() => {
    try { const r = localStorage.getItem(CHIPS_KEY); if (r !== null && r !== '') return Math.max(0, Number(r) || 0); } catch { /* ignore */ }
    return 500;
  })();
  let best = (() => {
    try { return Math.max(chips, Number(localStorage.getItem(BEST_KEY)) || 500); } catch { return chips; }
  })();
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }

  let bet = 25;
  let spinning = false;

  function saveState() {
    if (chips > best) best = chips;
    try {
      localStorage.setItem(CHIPS_KEY, String(chips));
      localStorage.setItem(BEST_KEY, String(best));
    } catch { /* ignore */ }
  }

  function render() {
    ui.chips.textContent = String(chips);
    ui.best.textContent = String(best);
    ui.spinBtn.disabled = spinning || chips < bet;
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = spinning;
    });
  }

  const pickSymbol = () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];

  function spin() {
    if (spinning || chips < bet) return;
    spinning = true;
    chips -= bet;
    saveState();
    ui.statusMsg.className = 'status-msg';
    ui.statusMsg.textContent = isEn ? 'Spinning…' : '돌아가는 중…';
    ui.reels.forEach((el) => el.classList.add('spinning'));
    render();

    const final = [pickSymbol(), pickSymbol(), pickSymbol()];
    let tick = 0;
    const iv = setInterval(() => {
      tick += 1;
      ui.reels.forEach((el, idx) => {
        if (tick < 6 + idx * 4) {
          const s = pickSymbol();
          el.textContent = s.ch;
          el.style.color = s.color;
        } else {
          el.classList.remove('spinning');
          el.textContent = final[idx].ch;
          el.style.color = final[idx].color;
        }
      });
      if (tick >= 16) {
        clearInterval(iv);
        spinning = false;
        const [a, b, c] = final;
        let mult = 0;
        if (a.ch === b.ch && b.ch === c.ch) mult = a.mult;
        else if (a.ch === b.ch || b.ch === c.ch || a.ch === c.ch) mult = 2;

        if (mult > 0) {
          const payout = bet * mult;
          chips += payout;
          ui.statusMsg.className = 'status-msg win';
          ui.statusMsg.textContent = isEn
            ? `${mult}× match! +${payout - bet} chips`
            : `${mult}배 적중! +${payout - bet} 칩`;
        } else {
          ui.statusMsg.className = 'status-msg lose';
          ui.statusMsg.textContent = isEn ? `No match · -${bet} chips` : `꽝 · -${bet} 칩`;
        }
        saveState();
        render();
      }
    }, 60);
  }

  ui.spinBtn.addEventListener('click', spin);
  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => { bet = Number(b.dataset.bet); render(); });
  });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); spin(); }
    else if (e.code === 'KeyM') ui.muteBtn.click();
  });

  render();
})();
