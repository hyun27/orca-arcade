(() => {
  'use strict';

  const MUTE_KEY = 'orcaArcade.muted';
  const CHIPS_KEY = 'orcaArcade.oddEven.chips';
  const LANG = (() => { try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } })();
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
    die1: document.getElementById('die1'),
    die2: document.getElementById('die2'),
    sumText: document.getElementById('sumText'),
    history: document.getElementById('history'),
    oddBtn: document.getElementById('oddBtn'),
    evenBtn: document.getElementById('evenBtn'),
    dblBtn: document.getElementById('dblBtn'),
    keyHint: document.getElementById('keyHint'),
    oreLink: document.getElementById('oreLink'),
    dishLink: document.getElementById('dishLink'),
    parcelLink: document.getElementById('parcelLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.chipsLabel.textContent = 'Chips';
    ui.streakLabel.textContent = 'Streak';
    ui.notice.textContent = 'Dice Odd / Even · Double 5:1';
    ui.sumText.textContent = 'Pick a bet and roll the dice!';
    ui.oddBtn.textContent = 'ODD · 1:1';
    ui.evenBtn.textContent = 'EVEN · 1:1';
    ui.dblBtn.textContent = 'DOUBLE · 5:1';
    ui.oreLink.textContent = '⛏ Ore Break';
    ui.dishLink.textContent = '🫧 Dish Dash';
    ui.parcelLink.textContent = '📦 Parcel Sort';
    ui.keyHint.textContent = '1 Odd · 2 Even · 3 Double · M Sound';
  }

  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }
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
      sp.className = `hist-pill ${h.sum % 2 === 1 ? 'odd' : 'even'}`;
      sp.textContent = `${h.sum}(${h.sum % 2 === 1 ? (isEn ? 'O' : '홀') : (isEn ? 'E' : '짝')})`;
      ui.history.appendChild(sp);
    });
  }

  function roll(pick) {
    if (busy || chips < bet) return;
    busy = true;
    const stake = bet; // 차감액과 당첨금이 항상 같은 베팅액을 쓰도록 고정
    chips -= stake;
    saveChips();
    ui.die1.classList.add('rolling');
    ui.die2.classList.add('rolling');
    ui.sumText.className = 'sum-text';
    ui.sumText.textContent = isEn ? 'Rolling…' : '굴리는 중…';
    render();

    setTimeout(() => {
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const sum = d1 + d2;
      const isOdd = sum % 2 === 1;
      const isDouble = d1 === d2;
      ui.die1.classList.remove('rolling');
      ui.die2.classList.remove('rolling');
      ui.die1.textContent = String(d1);
      ui.die2.textContent = String(d2);
      hist.unshift({ sum });
      if (hist.length > 10) hist.pop();

      let won = false;
      let mult = 0;
      if (pick === 'odd' && isOdd) { won = true; mult = 2; }
      else if (pick === 'even' && !isOdd) { won = true; mult = 2; }
      else if (pick === 'double' && isDouble) { won = true; mult = 6; }

      if (won) {
        const payout = stake * mult;
        chips += payout;
        streak += 1;
        ui.sumText.className = 'sum-text win';
        ui.sumText.textContent = isEn
          ? `${d1} + ${d2} = ${sum} (${isOdd ? 'ODD' : 'EVEN'}) · Win +${payout - stake}!`
          : `${d1} + ${d2} = ${sum} (${isOdd ? '홀' : '짝'}) · 적중! +${payout - stake} 칩`;
      } else {
        streak = 0;
        ui.sumText.className = 'sum-text lose';
        ui.sumText.textContent = isEn
          ? `${d1} + ${d2} = ${sum} (${isOdd ? 'ODD' : 'EVEN'}) · Miss -${stake}`
          : `${d1} + ${d2} = ${sum} (${isOdd ? '홀' : '짝'}) · 빗나감 -${stake} 칩`;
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
    if (e.code === 'Digit1') roll('odd');
    else if (e.code === 'Digit2') roll('even');
    else if (e.code === 'Digit3') roll('double');
    else if (e.code === 'KeyM') ui.muteBtn.click();
  });

  render();
})();
