(() => {
  'use strict';

  const MUTE_KEY = 'orcaArcade.muted';
  const CHIPS_KEY = 'orcaArcade.stepTower.chips';
  const FLOORS = 6;
  const COLS = 3;
  const MULTIPLIERS = [1.3, 1.8, 2.6, 3.8, 5.5, 8.0];
  const BET_OPTIONS = [10, 25, 50, 100];
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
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
    tower: document.getElementById('tower'),
    statusText: document.getElementById('statusText'),
    startBtn: document.getElementById('startBtn'),
    cashoutBtn: document.getElementById('cashoutBtn'),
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
    ui.notice.textContent = '6 Floors × 3 Tiles · Max 8.0×';
    ui.statusText.textContent = 'Pick a bet and start climbing.';
    ui.startBtn.textContent = 'Start Climb';
    ui.cashoutBtn.textContent = 'Cash Out';
    ui.keyHint.textContent = '1 / 2 / 3 Pick Tile · Space Start/Cash Out · M Sound';
    ui.oreLink.textContent = '⛏ Ore Break';
    ui.dishLink.textContent = '🫧 Dish Dash';
    ui.parcelLink.textContent = '📦 Parcel Sort';
    ui.brewLink.textContent = '☕ Brew Stop';
    ui.tower.setAttribute('aria-label', 'Step Tower');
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

  let chips = (() => {
    try {
      const r = localStorage.getItem(CHIPS_KEY);
      if (r !== null && r !== '') return Math.max(0, Number(r) || 0);
    } catch { /* ignore */ }
    return 500;
  })();
  let bet = BET_OPTIONS[1];
  let streak = 0;

  let phase = 'idle'; // 'idle' | 'playing' | 'won' | 'lost'
  let currentFloor = 0; // 0..FLOORS-1 when playing
  let clearedFloors = 0;
  let bombs = [];
  let picks = [];
  let activeBet = 0;

  function saveChips() {
    try { localStorage.setItem(CHIPS_KEY, String(chips)); } catch { /* ignore */ }
  }

  function currentPayout() {
    if (clearedFloors <= 0) return 0;
    return Math.round(activeBet * MULTIPLIERS[clearedFloors - 1]);
  }

  function renderTower() {
    ui.tower.textContent = '';
    for (let f = FLOORS - 1; f >= 0; f--) {
      const row = document.createElement('div');
      row.className = 'floor-row';
      if (phase === 'playing' && f === currentFloor) row.classList.add('active');
      else if (f < clearedFloors) row.classList.add('cleared');

      const mult = document.createElement('span');
      mult.className = 'floor-mult';
      mult.textContent = `${MULTIPLIERS[f].toFixed(1)}×`;
      row.appendChild(mult);

      for (let c = 0; c < COLS; c++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tile-btn';
        const isCurrent = phase === 'playing' && f === currentFloor;
        const wasPicked = picks[f] === c;
        const isBomb = bombs[f] === c;
        const revealAll = phase === 'won' || phase === 'lost';

        if (wasPicked && !isBomb) {
          btn.classList.add('safe');
          btn.textContent = '★';
        } else if (wasPicked && isBomb) {
          btn.classList.add('bomb');
          btn.textContent = '✕';
        } else if (revealAll && isBomb) {
          btn.classList.add('bomb-hint');
          btn.textContent = '✕';
        } else if (isCurrent) {
          btn.textContent = String(c + 1);
        } else {
          btn.textContent = '·';
        }

        btn.disabled = !isCurrent;
        if (isCurrent) {
          btn.addEventListener('click', () => pickTile(c));
        }
        row.appendChild(btn);
      }

      ui.tower.appendChild(row);
    }
  }

  function render() {
    ui.chips.textContent = String(chips);
    ui.streak.textContent = String(streak);
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    ui.muteBtn.setAttribute('aria-pressed', String(muted));

    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = phase === 'playing';
    });

    ui.startBtn.disabled = phase === 'playing' || chips < bet;
    ui.startBtn.textContent = isEn
      ? (phase === 'idle' ? 'Start Climb' : 'Play Again')
      : (phase === 'idle' ? '등반 시작' : '다시 등반');

    const payout = currentPayout();
    ui.cashoutBtn.disabled = phase !== 'playing' || clearedFloors === 0;
    ui.cashoutBtn.textContent = clearedFloors > 0
      ? (isEn ? `Cash Out (${payout})` : `정산 (${payout})`)
      : (isEn ? 'Cash Out' : '정산하기');

    renderTower();
  }

  function setStatus(text, tone = '') {
    ui.statusText.className = tone ? `status-text ${tone}` : 'status-text';
    ui.statusText.textContent = text;
  }

  function startRound() {
    if (phase === 'playing' || chips < bet) return;
    activeBet = bet;
    chips -= activeBet;
    saveChips();
    bombs = Array.from({ length: FLOORS }, () => Math.floor(Math.random() * COLS));
    picks = Array(FLOORS).fill(-1);
    currentFloor = 0;
    clearedFloors = 0;
    phase = 'playing';
    setStatus(
      isEn ? `Floor 1 (${MULTIPLIERS[0].toFixed(1)}×) · Pick tile 1, 2, or 3` : `1층 (${MULTIPLIERS[0].toFixed(1)}×) · 1, 2, 3번 칸을 고르세요`,
      'gold'
    );
    beep(360, 0.08, 'triangle', 0.08);
    render();
  }

  function cashOut(reachedTop = false) {
    if (phase !== 'playing' || clearedFloors <= 0) return;
    const payout = currentPayout();
    const profit = payout - activeBet;
    chips += payout;
    streak += 1;
    saveChips();
    phase = 'won';
    setStatus(
      reachedTop
        ? (isEn ? `Summit cleared! ${MULTIPLIERS[FLOORS - 1].toFixed(1)}× · +${profit} chips` : `정상 등반 성공! ${MULTIPLIERS[FLOORS - 1].toFixed(1)}× · +${profit} 칩`)
        : (isEn ? `Cashed out at ${MULTIPLIERS[clearedFloors - 1].toFixed(1)}× · +${profit} chips` : `${MULTIPLIERS[clearedFloors - 1].toFixed(1)}× 정산 완료 · +${profit} 칩`),
      'win'
    );
    beep(580, 0.09, 'triangle', 0.11);
    setTimeout(() => beep(820, 0.14, 'triangle', 0.11), 80);
    render();
  }

  function pickTile(col) {
    if (phase !== 'playing') return;
    picks[currentFloor] = col;

    if (bombs[currentFloor] === col) {
      streak = 0;
      phase = 'lost';
      setStatus(
        isEn ? `Trap on floor ${currentFloor + 1}! -${activeBet} chips` : `${currentFloor + 1}층 함정! -${activeBet} 칩`,
        'lose'
      );
      beep(180, 0.22, 'sawtooth', 0.09);
      render();
      return;
    }

    clearedFloors = currentFloor + 1;
    if (clearedFloors >= FLOORS) {
      cashOut(true);
      return;
    }

    const curMult = MULTIPLIERS[clearedFloors - 1].toFixed(1);
    currentFloor += 1;
    const nextMult = MULTIPLIERS[currentFloor].toFixed(1);
    setStatus(
      isEn ? `Safe! ${curMult}× secured · Next: ${nextMult}×` : `성공! ${curMult}× 확보 · 다음 층 ${nextMult}×`,
      'gold'
    );
    beep(440 + currentFloor * 55, 0.08, 'triangle', 0.1);
    render();
  }

  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => {
      if (phase === 'playing') return;
      bet = Number(b.dataset.bet);
      render();
    });
  });

  ui.startBtn.addEventListener('click', startRound);
  ui.cashoutBtn.addEventListener('click', () => cashOut(false));
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1') pickTile(0);
    else if (e.code === 'Digit2') pickTile(1);
    else if (e.code === 'Digit3') pickTile(2);
    else if (e.code === 'Space' || e.code === 'Enter') {
      if (phase === 'playing' && clearedFloors > 0) {
        e.preventDefault();
        cashOut(false);
      } else if (phase !== 'playing' && chips >= bet) {
        e.preventDefault();
        startRound();
      }
    } else if (e.code === 'KeyM') {
      ui.muteBtn.click();
    }
  });

  render();
})();
