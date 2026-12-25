(() => {
  'use strict';

  const CHIPS_KEY = 'orcaArcade.trackRace.chips';
  const LANG = (() => { try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; } catch { return 'ko'; } })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const RUNNERS = [
    { id: 0, ko: '1. 번개', en: '1. Bolt', color: '#f5b82e', mult: 2, speed: 1.15 },
    { id: 1, ko: '2. 코발트', en: '2. Cobalt', color: '#60a5fa', mult: 3, speed: 1.05 },
    { id: 2, ko: '3. 주홍', en: '3. Scarlet', color: '#f87171', mult: 4, speed: 0.98 },
    { id: 3, ko: '4. 에메랄드', en: '4. Mint', color: '#4ade80', mult: 6, speed: 0.91 },
    { id: 4, ko: '5. 유령', en: '5. Ghost', color: '#c4b5fd', mult: 8, speed: 0.85 },
  ];

  const ui = {
    backLink: document.getElementById('backLink'),
    chipsLabel: document.getElementById('chipsLabel'),
    winsLabel: document.getElementById('winsLabel'),
    chips: document.getElementById('chips'),
    wins: document.getElementById('wins'),
    notice: document.getElementById('notice'),
    startBtn: document.getElementById('startBtn'),
    tracks: document.getElementById('tracks'),
    statusMsg: document.getElementById('statusMsg'),
    hint: document.getElementById('hint'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.chipsLabel.textContent = 'Chips';
    ui.winsLabel.textContent = 'Wins';
    ui.notice.textContent = 'Mini Derby · 5 Runners';
    ui.startBtn.textContent = 'Race!';
    ui.statusMsg.textContent = 'Pick a runner and bet, then press Race!';
    ui.hint.textContent = 'Higher odds runners are slower—but pay big!';
  }

  let chips = (() => {
    try {
      const r = localStorage.getItem(CHIPS_KEY);
      if (r !== null && r !== '') return Math.max(0, Number(r) || 0);
    } catch { /* ignore */ }
    return 500;
  })();
  let wins = 0;
  let selected = 0;
  let bet = 25;
  let pos = RUNNERS.map(() => 0);
  let timer = null;

  function saveChips() {
    try { localStorage.setItem(CHIPS_KEY, String(chips)); } catch { /* ignore */ }
  }

  function render() {
    ui.chips.textContent = String(chips);
    ui.wins.textContent = String(wins);
    ui.startBtn.disabled = Boolean(timer) || chips < bet;
    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = Boolean(timer);
    });
    ui.tracks.textContent = '';
    RUNNERS.forEach((r, idx) => {
      const lane = document.createElement('div');
      lane.className = `lane${idx === selected ? ' selected' : ''}`;
      lane.addEventListener('click', () => {
        if (timer) return;
        selected = idx;
        render();
      });

      const info = document.createElement('div');
      info.className = 'lane-info';
      const nm = document.createElement('span');
      nm.textContent = isEn ? r.en : r.ko;
      const odds = document.createElement('span');
      odds.className = 'odds';
      odds.textContent = `${r.mult}×`;
      info.append(nm, odds);

      const bar = document.createElement('div');
      bar.className = 'track-bar';
      const runner = document.createElement('div');
      runner.className = 'runner';
      runner.style.background = r.color;
      runner.style.left = `${Math.min(92, pos[idx])}%`;
      runner.textContent = String(idx + 1);
      bar.appendChild(runner);

      lane.append(info, bar);
      ui.tracks.appendChild(lane);
    });
  }

  function startRace() {
    if (timer || chips < bet) return;
    chips -= bet;
    saveChips();
    pos = RUNNERS.map(() => 0);
    ui.statusMsg.className = 'status-msg';
    ui.statusMsg.textContent = isEn ? 'And they are off!' : '출발했습니다!';
    timer = setInterval(() => {
      let winner = -1;
      for (let i = 0; i < RUNNERS.length; i++) {
        pos[i] += (Math.random() * 4.8 + 1.0) * RUNNERS[i].speed;
        if (pos[i] >= 92 && winner === -1) winner = i;
      }
      if (winner !== -1) {
        clearInterval(timer);
        timer = null;
        if (winner === selected) {
          const payout = bet * RUNNERS[winner].mult;
          chips += payout;
          wins += 1;
          ui.statusMsg.className = 'status-msg win';
          ui.statusMsg.textContent = isEn
            ? `${RUNNERS[winner].en} wins! +${payout - bet} chips`
            : `${RUNNERS[winner].ko} 우승! 적중 +${payout - bet} 칩`;
        } else {
          ui.statusMsg.className = 'status-msg lose';
          ui.statusMsg.textContent = isEn
            ? `${RUNNERS[winner].en} wins. Lost -${bet} chips`
            : `${RUNNERS[winner].ko} 우승. -${bet} 칩`;
        }
        saveChips();
      }
      render();
    }, 65);
    render();
  }

  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => { bet = Number(b.dataset.bet); render(); });
  });
  ui.startBtn.addEventListener('click', startRace);
  render();
})();
