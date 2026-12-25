(() => {
  'use strict';

  const CHIPS_KEY = 'orcaArcade.mineGems.chips';
  const MUTE_KEY = 'orcaArcade.muted';
  const SIZE = 25;
  const BOMBS = 4;
  const LANG = (() => { try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    multLabel: document.getElementById('multLabel'),
    chips: document.getElementById('chips'),
    multVal: document.getElementById('multVal'),
    notice: document.getElementById('notice'),
    muteBtn: document.getElementById('muteBtn'),
    board: document.getElementById('board'),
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
    ui.multLabel.textContent = 'Mult';
    ui.notice.textContent = '5×5 grid · Dodge 4 bombs and uncover gems';
    ui.statusMsg.textContent = 'Pick a bet and click Start!';
    ui.actionBtn.textContent = 'Start!';
    ui.hint.textContent = 'Cash out anytime to lock in your payout';
    ui.oreLink.textContent = 'Ore Break';
    ui.dishLink.textContent = 'Dish Dash';
    ui.parcelLink.textContent = 'Parcel Sort';
  }

  let chips = (() => {
    try { const r = localStorage.getItem(CHIPS_KEY); if (r !== null && r !== '') return Math.max(0, Number(r) || 0); } catch { /* ignore */ }
    return 500;
  })();
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }

  let bet = 25;
  let playing = false;
  let bombSet = new Set();
  let opened = new Set();
  let revealedAll = false;
  let mult = 1.0;

  function saveChips() {
    try { localStorage.setItem(CHIPS_KEY, String(Math.floor(chips))); } catch { /* ignore */ }
  }

  function calcMult(found) {
    let m = 1;
    for (let i = 0; i < found; i++) {
      m *= (SIZE - i) / (SIZE - BOMBS - i);
    }
    return Math.max(1, m * 0.96);
  }

  function render() {
    ui.chips.textContent = String(Math.floor(chips));
    ui.multVal.textContent = `${mult.toFixed(2)}×`;
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = playing;
    });
    if (playing) {
      ui.actionBtn.className = 'main-btn cashout';
      ui.actionBtn.textContent = isEn
        ? `Cash Out (+${Math.floor(bet * mult)})`
        : `챙기기 (+${Math.floor(bet * mult)})`;
      ui.actionBtn.disabled = opened.size === 0;
    } else {
      ui.actionBtn.className = 'main-btn';
      ui.actionBtn.textContent = isEn ? 'Start!' : '시작!';
      ui.actionBtn.disabled = chips < bet;
    }

    ui.board.textContent = '';
    for (let i = 0; i < SIZE; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tile';
      const isOpen = opened.has(i) || revealedAll;
      if (isOpen) {
        if (bombSet.has(i)) {
          btn.classList.add('bomb');
          btn.textContent = '×';
        } else {
          btn.classList.add('gem');
          btn.textContent = '◆';
        }
      } else {
        btn.textContent = '';
      }
      btn.disabled = !playing || opened.has(i);
      btn.addEventListener('click', () => pickTile(i));
      ui.board.appendChild(btn);
    }
  }

  function startRound() {
    if (playing || chips < bet) return;
    chips -= bet;
    saveChips();
    bombSet = new Set();
    while (bombSet.size < BOMBS) bombSet.add(Math.floor(Math.random() * SIZE));
    opened = new Set();
    revealedAll = false;
    mult = 1.0;
    playing = true;
    ui.statusMsg.className = 'status-msg';
    ui.statusMsg.textContent = isEn ? 'Pick a tile!' : '칸을 열어 보세요!';
    render();
  }

  function cashOut() {
    if (!playing || opened.size === 0) return;
    const payout = Math.floor(bet * mult);
    chips += payout;
    saveChips();
    playing = false;
    revealedAll = true;
    ui.statusMsg.className = 'status-msg win';
    ui.statusMsg.textContent = isEn ? `Cashed out! +${payout - bet} chips` : `챙기기 성공! +${payout - bet} 칩`;
    render();
  }

  function pickTile(idx) {
    if (!playing || opened.has(idx)) return;
    opened.add(idx);
    if (bombSet.has(idx)) {
      playing = false;
      revealedAll = true;
      ui.statusMsg.className = 'status-msg lose';
      ui.statusMsg.textContent = isEn ? `Boom! Lost -${bet} chips` : `폭탄! -${bet} 칩`;
    } else {
      mult = calcMult(opened.size);
      ui.statusMsg.className = 'status-msg win';
      ui.statusMsg.textContent = isEn ? `Gem! ${mult.toFixed(2)}×` : `보석! 현재 ${mult.toFixed(2)}×`;
      if (opened.size >= SIZE - BOMBS) {
        cashOut();
        return;
      }
    }
    render();
  }

  ui.actionBtn.addEventListener('click', () => (playing ? cashOut() : startRound()));
  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => { bet = Number(b.dataset.bet); render(); });
  });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });

  render();
})();
