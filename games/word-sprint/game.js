(() => {
  'use strict';

  const STORAGE_BEST = 'orcaArcade.wordSprint.best';
  const STORAGE_MUTE = 'orcaArcade.muted';
  const GAME_DURATION = 45;

  const isSiteEn = () => localStorage.getItem('orcaArcade.lang') === 'en';
  let wordLang = isSiteEn() ? 'en' : 'ko';

  const WORDS_KO = [
    '사과', '바다', '구름', '별빛', '나무', '바람', '노을', '우산', '커피', '책상',
    '연필', '기차', '비행기', '달팽이', '무지개', '파도', '모래성', '하늘', '산책', '고래',
    '나비', '꽃잎', '소나기', '창문', '음악', '기타', '피아노', '자전거', '공원', '벤치',
    '등대', '나침반', '지도', '여행', '캠핑', '텐트', '모닥불', '은하수', '보름달', '새벽',
    '아침', '점심', '저녁', '주말', '휴일', '약속', '편지', '우표', '일기', '사진',
    '카메라', '시계', '거울', '도서관', '서점', '미술관', '박물관', '극장', '시장', '빵집',
    '초콜릿', '딸기', '복숭아', '수박', '포도', '오렌지', '레몬', '체리', '호두', '밤하늘',
    '물방울', '도토리', '다람쥐', '부엉이', '고양이', '강아지', '돌고래', '펭귄', '판다', '여우',
    '속도전', '키보드', '모니터', '알고리즘', '오르카', '아케이드', '보물상자', '풍선', '회전목마', '열기구',
  ];

  const WORDS_EN = [
    'apple', 'ocean', 'cloud', 'comet', 'forest', 'breeze', 'sunset', 'candle', 'coffee', 'sketch',
    'pencil', 'train', 'rocket', 'lantern', 'rainbow', 'ripple', 'castle', 'meadow', 'window', 'whale',
    'garden', 'petal', 'island', 'anchor', 'compass', 'canvas', 'travel', 'silver', 'harbor', 'galaxy',
    'mirror', 'puzzle', 'bridge', 'castle', 'planet', 'signal', 'boulder', 'canyon', 'ribbon', 'ticket',
    'camera', 'guitar', 'rhythm', 'marble', 'beacon', 'timber', 'quartz', 'velvet', 'pebble', 'clover',
    'branch', 'pocket', 'basket', 'helmet', 'journal', 'summit', 'glacier', 'dolphin', 'penguin', 'falcon',
    'sprint', 'arcade', 'vector', 'pixel', 'cipher', 'cobalt', 'ochre', 'paper', 'poster', 'chrome',
    'dragon', 'nectar', 'autumn', 'winter', 'spring', 'summer', 'orange', 'cherry', 'walnut', 'violet',
    'breeze', 'timber', 'copper', 'shield', 'ladder', 'tunnel', 'horizon', 'emerald', 'thunder', 'whisper',
  ];

  const TEXT = {
    ko: {
      title: '타자 속도전',
      back: '← 아케이드',
      score: '점수',
      combo: '콤보',
      speed: '타/분',
      time: '시간',
      best: '최고',
      pause: '일시정지',
      resume: '계속하기',
      restart: '다시 시작',
      muteOn: '소리 켬',
      muteOff: '음소거',
      next: '다음 단어',
      placeholder: '여기에 입력…',
      introText: '45초 동안 제시되는 단어를 빠르고 정확하게 입력하세요. 연속으로 맞히면 콤보 보너스가 붙습니다!',
      startBtn: '게임 시작',
      introHint: 'Space / Enter로 시작 · 일치하면 자동 통과',
      pausedTitle: '일시정지',
      pausedText: '잠시 멈췄습니다. 준비되면 계속 입력하세요.',
      pausedHint: 'Esc 또는 버튼으로 계속',
      overTitle: '시간 종료!',
      overText: (score, count, maxCombo, speedLabel, isNew) =>
        `${score}점 · ${count}단어 · 최대 ${maxCombo}콤보 · ${speedLabel}${isNew ? ' ★ 새 기록!' : ''}`,
      retryBtn: '다시 도전',
      overHint: 'Enter / Space로 다시 시작',
      ctrlAuto: '일치 시 자동 통과',
      ctrlPause: '일시정지',
      ctrlRestart: '다시 시작 (대기 중)',
      ctrlMute: '소리',
      speedUnit: (v) => `${v}타/분`,
    },
    en: {
      title: 'Word Sprint',
      back: '← Arcade',
      score: 'Score',
      combo: 'Combo',
      speed: 'WPM',
      time: 'Time',
      best: 'Best',
      pause: 'Pause',
      resume: 'Resume',
      restart: 'Restart',
      muteOn: 'Sound On',
      muteOff: 'Muted',
      next: 'Next',
      placeholder: 'Type here…',
      introText: 'Type each word as fast and accurately as you can in 45 seconds. Build combos for bonus points!',
      startBtn: 'Start Sprint',
      introHint: 'Press Space / Enter to start · Auto-advances on exact match',
      pausedTitle: 'Paused',
      pausedText: 'Game paused. Resume when you are ready to type.',
      pausedHint: 'Press Esc or Resume',
      overTitle: 'Time Up!',
      overText: (score, count, maxCombo, speedLabel, isNew) =>
        `${score} pts · ${count} words · Max ${maxCombo}x · ${speedLabel}${isNew ? ' ★ New Best!' : ''}`,
      retryBtn: 'Sprint Again',
      overHint: 'Press Enter / Space to restart',
      ctrlAuto: 'Auto-submit exact match',
      ctrlPause: 'Pause',
      ctrlRestart: 'Restart (when idle)',
      ctrlMute: 'Sound',
      speedUnit: (v) => `${v} WPM`,
    },
  };

  const t = () => (isSiteEn() ? TEXT.en : TEXT.ko);

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const overlayBtn = document.getElementById('overlayBtn');
  const overlayHint = document.getElementById('overlayHint');
  const scoreVal = document.getElementById('scoreVal');
  const comboVal = document.getElementById('comboVal');
  const speedVal = document.getElementById('speedVal');
  const timeVal = document.getElementById('timeVal');
  const bestVal = document.getElementById('bestVal');
  const timerFill = document.getElementById('timerFill');
  const wordCard = document.getElementById('wordCard');
  const targetWordEl = document.getElementById('targetWord');
  const nextWordEl = document.getElementById('nextWord');
  const comboBadge = document.getElementById('comboBadge');
  const wordInput = document.getElementById('wordInput');
  const feedEl = document.getElementById('feed');
  const langBtn = document.getElementById('langBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const muteBtn = document.getElementById('muteBtn');

  let audioCtx = null;
  let muted = localStorage.getItem(STORAGE_MUTE) === 'true';
  let bestScore = Number(localStorage.getItem(STORAGE_BEST)) || 0;

  let state = 'title'; // title | playing | paused | gameover
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let clearedCount = 0;
  let totalChars = 0;
  let timeLeft = GAME_DURATION;
  let lastWholeSec = GAME_DURATION;
  let currentWord = '';
  let nextWord = '';
  let pool = [];
  let recentFeed = [];
  let rafId = 0;
  let lastFrame = 0;
  let flashTimer = 0;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, dur, type = 'triangle', gainPeak = 0.07, delay = 0) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playMatch(c) {
    const base = Math.min(880, 440 + c * 28);
    tone(base, 0.07, 'triangle', 0.07);
    if (c > 0 && c % 5 === 0) {
      tone(base * 1.25, 0.12, 'triangle', 0.09, 0.05);
    }
  }
  function playWrong() { tone(160, 0.11, 'square', 0.05); }
  function playTick() { tone(660, 0.05, 'sine', 0.05); }
  function playFinish() {
    tone(523.25, 0.14, 'triangle', 0.09, 0);
    tone(659.25, 0.14, 'triangle', 0.09, 0.1);
    tone(783.99, 0.24, 'triangle', 0.1, 0.2);
  }

  function refillPool() {
    const source = wordLang === 'ko' ? WORDS_KO : WORDS_EN;
    const copy = source.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    pool = copy;
  }

  function drawNextWord() {
    if (pool.length === 0) refillPool();
    return pool.pop();
  }

  function computeSpeed() {
    const elapsedSec = Math.max(1, GAME_DURATION - timeLeft);
    if (wordLang === 'ko') {
      // CPM (characters per minute) scaled gently for Hangul words
      return Math.round((totalChars / elapsedSec) * 60);
    }
    // WPM
    return Math.round((clearedCount / elapsedSec) * 60);
  }

  function applyStaticText() {
    const tr = t();
    document.documentElement.lang = isSiteEn() ? 'en' : 'ko';
    document.title = `${tr.title} · Orca Arcade`;
    document.getElementById('backLink').textContent = tr.back;
    document.getElementById('lblScore').textContent = tr.score;
    document.getElementById('lblCombo').textContent = tr.combo;
    document.getElementById('lblSpeed').textContent = wordLang === 'ko' ? '타/분' : 'WPM';
    document.getElementById('lblTime').textContent = tr.time;
    document.getElementById('lblBest').textContent = tr.best;
    document.getElementById('nextLabel').textContent = tr.next;
    wordInput.placeholder = tr.placeholder;
    langBtn.textContent = wordLang.toUpperCase();
    restartBtn.textContent = tr.restart;
    pauseBtn.textContent = state === 'paused' ? tr.resume : tr.pause;
    muteBtn.textContent = muted ? tr.muteOff : tr.muteOn;
    muteBtn.setAttribute('aria-pressed', String(muted));
    document.getElementById('ctrlAuto').textContent = tr.ctrlAuto;
    document.getElementById('ctrlPause').textContent = tr.ctrlPause;
    document.getElementById('ctrlRestart').textContent = tr.ctrlRestart;
    document.getElementById('ctrlMute').textContent = tr.ctrlMute;
  }

  function renderTargetWord(typed = '') {
    while (targetWordEl.firstChild) targetWordEl.removeChild(targetWordEl.firstChild);
    for (let i = 0; i < currentWord.length; i++) {
      const span = document.createElement('span');
      const ch = currentWord[i];
      span.textContent = ch;
      if (i < typed.length) {
        span.className = typed[i] === ch ? 'char-ok' : 'char-bad';
      } else {
        span.className = 'char-rest';
      }
      targetWordEl.appendChild(span);
    }
    nextWordEl.textContent = nextWord;
  }

  function renderFeed() {
    while (feedEl.firstChild) feedEl.removeChild(feedEl.firstChild);
    for (const item of recentFeed) {
      const chip = document.createElement('span');
      chip.className = 'feed-chip';
      chip.textContent = item.word;
      const pts = document.createElement('b');
      pts.textContent = `+${item.pts}`;
      chip.appendChild(pts);
      feedEl.appendChild(chip);
    }
  }

  function updateHud() {
    scoreVal.textContent = String(score).padStart(4, '0');
    comboVal.textContent = String(combo);
    speedVal.textContent = String(computeSpeed());
    timeVal.textContent = Math.max(0, timeLeft).toFixed(1);
    timeVal.classList.toggle('low', timeLeft <= 10);
    bestVal.textContent = String(bestScore).padStart(4, '0');
    timerFill.style.transform = `scaleX(${Math.max(0, timeLeft / GAME_DURATION)})`;
    timerFill.classList.toggle('low', timeLeft <= 10);

    if (combo >= 3) {
      comboBadge.hidden = false;
      comboBadge.textContent = `${combo}x COMBO`;
    } else {
      comboBadge.hidden = true;
    }
  }

  function showOverlay(title, text, btnText, hint) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayBtn.textContent = btnText;
    overlayHint.textContent = hint;
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function flashCard(kind) {
    clearTimeout(flashTimer);
    wordCard.classList.remove('flash-good', 'flash-bad');
    wordCard.classList.add(kind === 'good' ? 'flash-good' : 'flash-bad');
    flashTimer = setTimeout(() => {
      wordCard.classList.remove('flash-good', 'flash-bad');
    }, 140);
  }

  function startGame() {
    score = 0;
    combo = 0;
    maxCombo = 0;
    clearedCount = 0;
    totalChars = 0;
    timeLeft = GAME_DURATION;
    lastWholeSec = GAME_DURATION;
    recentFeed = [];
    refillPool();
    currentWord = drawNextWord();
    nextWord = drawNextWord();
    state = 'playing';
    hideOverlay();
    pauseBtn.textContent = t().pause;
    wordInput.disabled = false;
    wordInput.value = '';
    wordInput.focus();
    renderTargetWord('');
    renderFeed();
    updateHud();
    lastFrame = performance.now();
    cancelAnimationFrame(rafId);
    loop(lastFrame);
  }

  function togglePause(forcePause = null) {
    if (state !== 'playing' && state !== 'paused') return;
    const shouldPause = forcePause === null ? state === 'playing' : forcePause;
    if (shouldPause && state === 'playing') {
      state = 'paused';
      cancelAnimationFrame(rafId);
      pauseBtn.textContent = t().resume;
      wordInput.disabled = true;
      const tr = t();
      showOverlay(tr.pausedTitle, tr.pausedText, tr.resume, tr.pausedHint);
    } else if (!shouldPause && state === 'paused') {
      state = 'playing';
      hideOverlay();
      pauseBtn.textContent = t().pause;
      wordInput.disabled = false;
      wordInput.focus();
      lastFrame = performance.now();
      loop(lastFrame);
    }
  }

  function toggleMute() {
    muted = !muted;
    localStorage.setItem(STORAGE_MUTE, String(muted));
    muteBtn.textContent = muted ? t().muteOff : t().muteOn;
    muteBtn.setAttribute('aria-pressed', String(muted));
  }

  function toggleWordLang() {
    wordLang = wordLang === 'ko' ? 'en' : 'ko';
    applyStaticText();
    refillPool();
    currentWord = drawNextWord();
    nextWord = drawNextWord();
    wordInput.value = '';
    renderTargetWord('');
    updateHud();
    if (state === 'playing') wordInput.focus();
  }

  function acceptWord() {
    combo += 1;
    if (combo > maxCombo) maxCombo = combo;
    clearedCount += 1;
    totalChars += currentWord.length;
    const comboBonus = Math.min(100, Math.floor(combo / 3) * 15);
    const pts = currentWord.length * 10 + comboBonus;
    score += pts;
    recentFeed.unshift({ word: currentWord, pts });
    if (recentFeed.length > 5) recentFeed.pop();
    playMatch(combo);
    flashCard('good');
    currentWord = nextWord;
    nextWord = drawNextWord();
    wordInput.value = '';
    renderTargetWord('');
    renderFeed();
    updateHud();
  }

  function finishGame() {
    state = 'gameover';
    cancelAnimationFrame(rafId);
    wordInput.disabled = true;
    playFinish();
    const isNew = score > bestScore;
    if (isNew) {
      bestScore = score;
      localStorage.setItem(STORAGE_BEST, String(bestScore));
    }
    updateHud();
    const spd = computeSpeed();
    const speedLabel = wordLang === 'ko' ? `${spd} 타/분` : `${spd} WPM`;
    const tr = t();
    showOverlay(
      tr.overTitle,
      tr.overText(score, clearedCount, maxCombo, speedLabel, isNew),
      tr.retryBtn,
      tr.overHint
    );
  }

  function loop(now) {
    if (state !== 'playing') return;
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    timeLeft = Math.max(0, timeLeft - dt);

    const whole = Math.ceil(timeLeft);
    if (whole < lastWholeSec && whole <= 5 && whole > 0) {
      playTick();
    }
    lastWholeSec = whole;

    updateHud();

    if (timeLeft <= 0) {
      finishGame();
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  wordInput.addEventListener('input', () => {
    if (state !== 'playing') return;
    const val = wordInput.value;
    if (val.trim() === currentWord) {
      acceptWord();
      return;
    }
    renderTargetWord(val);
  });

  wordInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      togglePause(true);
      return;
    }
    if (e.key === 'Enter' && state === 'playing') {
      e.preventDefault();
      const val = wordInput.value.trim();
      if (val === currentWord) {
        acceptWord();
      } else if (val.length > 0) {
        combo = 0;
        playWrong();
        flashCard('bad');
        updateHud();
      }
    }
  });

  overlayBtn.addEventListener('click', () => {
    if (state === 'paused') togglePause(false);
    else startGame();
  });
  langBtn.addEventListener('click', toggleWordLang);
  pauseBtn.addEventListener('click', () => togglePause());
  restartBtn.addEventListener('click', () => startGame());
  muteBtn.addEventListener('click', () => toggleMute());

  window.addEventListener('keydown', (e) => {
    const typing = document.activeElement === wordInput && state === 'playing';
    if (typing) return;

    const key = e.key.toLowerCase();
    if (key === 'm') {
      toggleMute();
      return;
    }
    if (key === 'r') {
      startGame();
      return;
    }
    if (key === 'escape' || key === 'p') {
      if (state === 'playing' || state === 'paused') {
        e.preventDefault();
        togglePause();
      }
      return;
    }
    if ((key === ' ' || key === 'enter') && state !== 'playing') {
      e.preventDefault();
      if (state === 'paused') togglePause(false);
      else startGame();
    }
  });

  window.addEventListener('blur', () => {
    if (state === 'playing') togglePause(true);
  });

  // Init
  applyStaticText();
  refillPool();
  currentWord = drawNextWord();
  nextWord = drawNextWord();
  renderTargetWord('');
  updateHud();
  wordInput.disabled = true;
  const tr = t();
  showOverlay(tr.title, tr.introText, tr.startBtn, tr.introHint);
})();
