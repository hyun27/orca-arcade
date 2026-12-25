(() => {
  'use strict';

  const CHIPS_KEY = 'orcaArcade.shellGame.chips';
  const MUTE_KEY = 'orcaArcade.muted';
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
    cups: [document.getElementById('cup0'), document.getElementById('cup1'), document.getElementById('cup2')],
    balls: [document.getElementById('ball0'), document.getElementById('ball1'), document.getElementById('ball2')],
    slots: [...document.querySelectorAll('.cup-slot')],
    statusMsg: document.getElementById('statusMsg'),
    shuffleBtn: document.getElementById('shuffleBtn'),
    hint: document.getElementById('hint'),
    oreLink: document.getElementById('oreLink'),
    dishLink: document.getElementById('dishLink'),
    parcelLink: document.getElementById('parcelLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.chipsLabel.textContent = 'Chips';
    ui.streakLabel.textContent = 'Streak';
    ui.notice.textContent = 'Find the ball under 3 cups · 3× payout';
    ui.statusMsg.textContent = 'Pick a bet and click Shuffle!';
    ui.shuffleBtn.textContent = 'Shuffle!';
    ui.hint.textContent = 'Click a cup or press 1, 2, 3 to pick';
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
  let streak = 0;
  let ballIdx = 1;
  let phase = 'idle'; // idle | shuffling | pick

  function saveChips() {
    try { localStorage.setItem(CHIPS_KEY, String(chips)); } catch { /* ignore */ }
  }

  function render() {
    ui.chips.textContent = String(chips);
    ui.streak.textContent = String(streak);
    ui.shuffleBtn.disabled = phase === 'shuffling' || phase === 'pick' || chips < bet;
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    document.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bet) === bet);
      b.disabled = phase !== 'idle';
    });
    ui.slots.forEach((s) => {
      s.disabled = phase !== 'pick';
    });
  }

  function startShuffle() {
    if (phase !== 'idle' || chips < bet) return;
    chips -= bet;
    saveChips();
    phase = 'shuffling';
    ballIdx = Math.floor(Math.random() * 3);
    ui.cups.forEach((c) => c.classList.remove('lifted'));
    ui.balls.forEach((b, i) => b.classList.toggle('show', i === ballIdx));
    ui.cups[ballIdx].classList.add('lifted');
    ui.statusMsg.className = 'status-msg';
    ui.statusMsg.textContent = isEn ? 'Watch the ball!' : '공 위치를 기억하세요!';
    render();

    setTimeout(() => {
      ui.cups[ballIdx].classList.remove('lifted');
      ui.balls.forEach((b) => b.classList.remove('show'));
      ui.cups.forEach((c) => c.classList.add('shuffling'));
      ui.statusMsg.textContent = isEn ? 'Shuffling…' : '섞는 중…';

      let swaps = 0;
      const iv = setInterval(() => {
        ballIdx = Math.floor(Math.random() * 3);
        swaps += 1;
        if (swaps >= 7) {
          clearInterval(iv);
          ui.cups.forEach((c) => c.classList.remove('shuffling'));
          phase = 'pick';
          ui.statusMsg.textContent = isEn ? 'Pick a cup (1, 2, or 3)!' : '어느 컵일까요? (1, 2, 3 선택)';
          render();
        }
      }, 150);
    }, 550);
  }

  function pickCup(idx) {
    if (phase !== 'pick') return;
    phase = 'idle';
    ui.cups[idx].classList.add('lifted');
    ui.cups[ballIdx].classList.add('lifted');
    ui.balls.forEach((b, i) => b.classList.toggle('show', i === ballIdx));

    if (idx === ballIdx) {
      const payout = bet * 3;
      chips += payout;
      streak += 1;
      ui.statusMsg.className = 'status-msg win';
      ui.statusMsg.textContent = isEn
        ? `Found it! +${payout - bet} chips`
        : `정답! +${payout - bet} 칩`;
    } else {
      streak = 0;
      ui.statusMsg.className = 'status-msg lose';
      ui.statusMsg.textContent = isEn
        ? `Empty! Ball was under #${ballIdx + 1} · -${bet} chips`
        : `빗나감! 공은 ${ballIdx + 1}번 · -${bet} 칩`;
    }
    saveChips();
    render();
  }

  ui.shuffleBtn.addEventListener('click', startShuffle);
  ui.slots.forEach((s) => {
    s.addEventListener('click', () => pickCup(Number(s.dataset.idx)));
  });
  document.querySelectorAll('.chip-btn').forEach((b) => {
    b.addEventListener('click', () => { bet = Number(b.dataset.bet); render(); });
  });
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    render();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1') pickCup(0);
    else if (e.code === 'Digit2') pickCup(1);
    else if (e.code === 'Digit3') pickCup(2);
    else if (e.code === 'KeyM') ui.muteBtn.click();
  });

  render();
})();
