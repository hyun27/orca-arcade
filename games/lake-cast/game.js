(() => {
  'use strict';

  const STORAGE_BEST = 'orcaArcade.lakeCast.best';
  const STORAGE_MUTE = 'orcaArcade.muted';
  const MAX_CASTS = 5;
  const isEn = () => localStorage.getItem('orcaArcade.lang') === 'en';

  const FISH_TIERS = [
    { id: 'common', color: '#64748b', minCm: 18, maxCm: 28, points: 100, windowMs: 1050, weight: 46 },
    { id: 'rare', color: '#1d4ed8', minCm: 30, maxCm: 46, points: 250, windowMs: 860, weight: 30 },
    { id: 'big', color: '#166534', minCm: 52, maxCm: 74, points: 450, windowMs: 740, weight: 16 },
    { id: 'golden', color: '#f5b82e', minCm: 60, maxCm: 88, points: 900, windowMs: 640, weight: 8 },
  ];

  const TEXT = {
    ko: {
      title: '낚시 타이밍',
      back: '← 아케이드',
      score: '점수',
      cast: '시도',
      best: '최고',
      pause: '일시정지',
      resume: '계속하기',
      restart: '다시 시작',
      muteOn: '소리 켬',
      muteOff: '음소거',
      introText: '찌를 던지고 물보라와 느낌표(!)가 뜨는 순간 Space 또는 클릭으로 챔질하세요. 총 5번의 기회 안에 대어를 낚아보세요!',
      startBtn: '낚시 시작',
      introHint: 'Space / Enter 또는 화면 클릭으로 시작',
      pausedTitle: '일시정지',
      pausedText: '잠시 쉬어갑니다. 계속하면 현재 상태에서 이어집니다.',
      pausedHint: 'Esc / P / Space로 계속',
      readyPill: 'Space 또는 클릭으로 찌 던지기',
      waitPill: '기다리는 중… 찌를 주시하세요',
      bitePill: '입질! 지금 챔질하세요!',
      earlyPill: '성급했어요! (0점)',
      latePill: '놓쳤어요! (도망침)',
      missLabel: '놓침',
      earlyLabel: '성급함',
      emptySlot: (n) => `${n}회`,
      fishNames: { common: '붕어', rare: '송어', big: '대물 잉어', golden: '황금 잉어' },
      caughtPill: (name, cm, pts) => `${name} ${cm}cm! +${pts}`,
      overTitle: '낚시 종료!',
      overText: (score, caught, isNew) =>
        `총 ${score}점 · ${MAX_CASTS}회 중 ${caught}마리 낚았습니다.${isNew ? ' ★ 새 기록!' : ''}`,
      retryBtn: '다시 낚기',
      overHint: 'Space / Enter로 새 세션 시작',
      ctrlClick: '클릭·터치',
      ctrlAction: '던지기·챔질',
      ctrlPause: '일시정지',
      ctrlRestart: '다시 시작',
      ctrlMute: '소리',
    },
    en: {
      title: 'Lake Cast',
      back: '← Arcade',
      score: 'Score',
      cast: 'Cast',
      best: 'Best',
      pause: 'Pause',
      resume: 'Resume',
      restart: 'Restart',
      muteOn: 'Sound On',
      muteOff: 'Muted',
      introText: 'Cast your bobber and press Space or click right when the splash & (!) appear. Land the biggest haul in 5 casts!',
      startBtn: 'Start Fishing',
      introHint: 'Press Space / Enter or click to start',
      pausedTitle: 'Paused',
      pausedText: 'Taking a breather on the pier. Resume anytime.',
      pausedHint: 'Press Esc / P / Space to resume',
      readyPill: 'Press Space or click to cast',
      waitPill: 'Waiting… watch the bobber',
      bitePill: 'BITE! REEL IN NOW!',
      earlyPill: 'Too early! (0 pts)',
      latePill: 'It escaped! (0 pts)',
      missLabel: 'Escaped',
      earlyLabel: 'Too Early',
      emptySlot: (n) => `#${n}`,
      fishNames: { common: 'Crucian', rare: 'Trout', big: 'Giant Carp', golden: 'Golden Koi' },
      caughtPill: (name, cm, pts) => `${name} ${cm}cm! +${pts}`,
      overTitle: 'Session Complete!',
      overText: (score, caught, isNew) =>
        `${score} pts · Caught ${caught} of ${MAX_CASTS} casts.${isNew ? ' ★ New Best!' : ''}`,
      retryBtn: 'Fish Again',
      overHint: 'Press Space / Enter to restart',
      ctrlClick: 'Click/Tap',
      ctrlAction: 'Cast / Reel',
      ctrlPause: 'Pause',
      ctrlRestart: 'Restart',
      ctrlMute: 'Sound',
    },
  };

  const t = () => (isEn() ? TEXT.en : TEXT.ko);

  const canvas = document.getElementById('lakeCanvas');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('stage');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const overlayBtn = document.getElementById('overlayBtn');
  const overlayHint = document.getElementById('overlayHint');
  const statusPill = document.getElementById('statusPill');
  const scoreVal = document.getElementById('scoreVal');
  const castVal = document.getElementById('castVal');
  const bestVal = document.getElementById('bestVal');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const muteBtn = document.getElementById('muteBtn');
  const basket = document.getElementById('basket');
  const tierLegend = document.getElementById('tierLegend');

  let audioCtx = null;
  let muted = localStorage.getItem(STORAGE_MUTE) === 'true';
  let bestScore = Number(localStorage.getItem(STORAGE_BEST)) || 0;

  let state = 'title'; // title | ready | waiting | bite | result | gameover
  let paused = false;
  let score = 0;
  let casts = 0;
  let log = [];
  let waitTimer = 0;
  let biteTimer = 0;
  let biteElapsed = 0;
  let resultTimer = 0;
  let activeFish = null;
  let lastCaught = null;
  let bobberProgress = 0; // 0 = pier, 1 = water
  let bobberPhase = 0;
  let splashAge = 999;
  let rippleAge = 0;
  let rafId = 0;
  let lastFrame = 0;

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

  function tone(freq, dur, type = 'triangle', gainPeak = 0.08, delay = 0, freqEnd = null) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playCast() {
    tone(260, 0.16, 'sine', 0.07, 0, 560);
    tone(190, 0.12, 'triangle', 0.08, 0.2, 95);
  }
  function playBite() {
    tone(740, 0.09, 'square', 0.07, 0);
    tone(980, 0.12, 'square', 0.08, 0.08);
  }
  function playCatch(isGolden) {
    tone(523.25, 0.12, 'triangle', 0.09, 0);
    tone(659.25, 0.12, 'triangle', 0.09, 0.09);
    tone(783.99, 0.16, 'triangle', 0.1, 0.18);
    if (isGolden) tone(1046.5, 0.28, 'triangle', 0.11, 0.28);
  }
  function playMiss() {
    tone(240, 0.16, 'sawtooth', 0.06, 0, 120);
  }

  function pickFish() {
    const total = FISH_TIERS.reduce((acc, f) => acc + f.weight, 0);
    let r = Math.random() * total;
    for (const tier of FISH_TIERS) {
      r -= tier.weight;
      if (r <= 0) {
        const cm = Math.round(tier.minCm + Math.random() * (tier.maxCm - tier.minCm));
        return { ...tier, cm };
      }
    }
    return { ...FISH_TIERS[0], cm: 22 };
  }

  function applyStaticText() {
    const tr = t();
    document.documentElement.lang = isEn() ? 'en' : 'ko';
    document.title = `${tr.title} · Orca Arcade`;
    document.getElementById('backLink').textContent = tr.back;
    document.getElementById('lblScore').textContent = tr.score;
    document.getElementById('lblCast').textContent = tr.cast;
    document.getElementById('lblBest').textContent = tr.best;
    restartBtn.textContent = tr.restart;
    pauseBtn.textContent = paused ? tr.resume : tr.pause;
    muteBtn.textContent = muted ? tr.muteOff : tr.muteOn;
    muteBtn.setAttribute('aria-pressed', String(muted));
    document.getElementById('ctrlClick').textContent = tr.ctrlClick;
    document.getElementById('ctrlAction').textContent = tr.ctrlAction;
    document.getElementById('ctrlPause').textContent = tr.ctrlPause;
    document.getElementById('ctrlRestart').textContent = tr.ctrlRestart;
    document.getElementById('ctrlMute').textContent = tr.ctrlMute;

    // Tier legend
    while (tierLegend.firstChild) tierLegend.removeChild(tierLegend.firstChild);
    for (const tier of FISH_TIERS) {
      const chip = document.createElement('span');
      chip.className = 'tier-chip';
      const dot = document.createElement('span');
      dot.className = 'tier-dot';
      dot.style.backgroundColor = tier.color;
      const txt = document.createElement('span');
      txt.textContent = `${tr.fishNames[tier.id]} ${tier.points}`;
      chip.appendChild(dot);
      chip.appendChild(txt);
      tierLegend.appendChild(chip);
    }
  }

  function updateHud() {
    scoreVal.textContent = String(score).padStart(4, '0');
    castVal.textContent = `${casts}/${MAX_CASTS}`;
    bestVal.textContent = String(bestScore).padStart(4, '0');
    renderBasket();
  }

  function renderBasket() {
    const tr = t();
    while (basket.firstChild) basket.removeChild(basket.firstChild);
    for (let i = 0; i < MAX_CASTS; i++) {
      const slot = document.createElement('div');
      const entry = log[i];
      if (!entry) {
        slot.className = 'slot empty';
        slot.textContent = tr.emptySlot(i + 1);
      } else if (entry.kind === 'caught') {
        slot.className = `slot caught-${entry.tier}`;
        const nameEl = document.createElement('div');
        nameEl.textContent = tr.fishNames[entry.tier];
        const metaEl = document.createElement('div');
        metaEl.className = 'slot-meta';
        metaEl.textContent = `${entry.cm}cm · +${entry.pts}`;
        slot.appendChild(nameEl);
        slot.appendChild(metaEl);
      } else {
        slot.className = 'slot miss';
        const nameEl = document.createElement('div');
        nameEl.textContent = entry.kind === 'early' ? tr.earlyLabel : tr.missLabel;
        const metaEl = document.createElement('div');
        metaEl.className = 'slot-meta';
        metaEl.textContent = '+0';
        slot.appendChild(nameEl);
        slot.appendChild(metaEl);
      }
      basket.appendChild(slot);
    }
  }

  function setStatus(text, kind = '') {
    if (!text) {
      statusPill.hidden = true;
      return;
    }
    statusPill.hidden = false;
    statusPill.className = kind ? `status-pill ${kind}` : 'status-pill';
    statusPill.textContent = text;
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

  function startSession() {
    score = 0;
    casts = 0;
    log = [];
    activeFish = null;
    lastCaught = null;
    bobberProgress = 0;
    splashAge = 999;
    paused = false;
    state = 'ready';
    hideOverlay();
    pauseBtn.textContent = t().pause;
    setStatus(t().readyPill);
    updateHud();
    lastFrame = performance.now();
    cancelAnimationFrame(rafId);
    loop(lastFrame);
  }

  function togglePause(forcePause = null) {
    if (state === 'title' || state === 'gameover') return;
    const next = forcePause === null ? !paused : forcePause;
    if (next === paused) return;
    paused = next;
    if (paused) {
      cancelAnimationFrame(rafId);
      pauseBtn.textContent = t().resume;
      const tr = t();
      showOverlay(tr.pausedTitle, tr.pausedText, tr.resume, tr.pausedHint);
    } else {
      hideOverlay();
      pauseBtn.textContent = t().pause;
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

  function handleAction() {
    if (paused) {
      togglePause(false);
      return;
    }
    if (state === 'title' || state === 'gameover') {
      startSession();
      return;
    }
    if (state === 'ready') {
      casts += 1;
      state = 'waiting';
      bobberProgress = 0.05;
      activeFish = pickFish();
      waitTimer = 1.2 + Math.random() * 2.1;
      splashAge = 0;
      playCast();
      setStatus(t().waitPill);
      updateHud();
      return;
    }
    if (state === 'waiting') {
      // Too early
      log.push({ kind: 'early' });
      playMiss();
      state = 'result';
      resultTimer = 1.15;
      bobberProgress = 0;
      lastCaught = null;
      setStatus(t().earlyPill, 'miss');
      updateHud();
      return;
    }
    if (state === 'bite') {
      const ratio = Math.max(0, 1 - biteElapsed / activeFish.windowMs);
      const speedBonus = Math.round(ratio * 100);
      const pts = activeFish.points + speedBonus;
      score += pts;
      lastCaught = { ...activeFish, pts };
      log.push({ kind: 'caught', tier: activeFish.id, cm: activeFish.cm, pts });
      playCatch(activeFish.id === 'golden');
      state = 'result';
      resultTimer = 1.45;
      splashAge = 0;
      bobberProgress = 0;
      setStatus(t().caughtPill(t().fishNames[activeFish.id], activeFish.cm, pts), 'good');
      updateHud();
      return;
    }
    if (state === 'result') {
      advanceAfterResult();
    }
  }

  function advanceAfterResult() {
    if (casts >= MAX_CASTS) {
      finishSession();
    } else {
      state = 'ready';
      lastCaught = null;
      setStatus(t().readyPill);
    }
  }

  function finishSession() {
    state = 'gameover';
    cancelAnimationFrame(rafId);
    setStatus('');
    const isNew = score > bestScore;
    if (isNew) {
      bestScore = score;
      localStorage.setItem(STORAGE_BEST, String(bestScore));
    }
    const caughtCount = log.filter((item) => item.kind === 'caught').length;
    updateHud();
    const tr = t();
    showOverlay(tr.overTitle, tr.overText(score, caughtCount, isNew), tr.retryBtn, tr.overHint);
  }

  function loop(now) {
    if (paused) return;
    const dt = Math.min(0.08, (now - lastFrame) / 1000);
    lastFrame = now;

    bobberPhase += dt * 3.2;
    rippleAge += dt;
    splashAge += dt;

    if (state === 'waiting') {
      bobberProgress = Math.min(1, bobberProgress + dt * 4.5);
      waitTimer -= dt;
      if (waitTimer <= 0) {
        state = 'bite';
        biteTimer = activeFish.windowMs / 1000;
        biteElapsed = 0;
        splashAge = 0;
        rippleAge = 0;
        playBite();
        setStatus(t().bitePill, 'bite');
      }
    } else if (state === 'bite') {
      biteElapsed += dt * 1000;
      biteTimer -= dt;
      if (biteTimer <= 0) {
        log.push({ kind: 'late' });
        playMiss();
        state = 'result';
        resultTimer = 1.2;
        bobberProgress = 0;
        lastCaught = null;
        setStatus(t().latePill, 'miss');
        updateHud();
      }
    } else if (state === 'result') {
      resultTimer -= dt;
      if (resultTimer <= 0) {
        advanceAfterResult();
      }
    }

    draw();
    if (state !== 'gameover') {
      rafId = requestAnimationFrame(loop);
    }
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    const horizon = h * 0.46;

    // Sky (warm cream tint)
    ctx.fillStyle = '#efe8d8';
    ctx.fillRect(0, 0, w, horizon);

    // Sun disc
    ctx.fillStyle = '#f5b82e';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.2, h * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#141414';
    ctx.stroke();

    // Distant hills (forest green)
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w * 0.14, h * 0.28);
    ctx.lineTo(w * 0.3, horizon);
    ctx.lineTo(w * 0.46, h * 0.24);
    ctx.lineTo(w * 0.66, horizon);
    ctx.lineTo(w * 0.85, h * 0.31);
    ctx.lineTo(w, horizon);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stylized pine trees on left bank
    for (const tx of [w * 0.08, w * 0.18, w * 0.88]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.moveTo(tx, h * 0.26);
      ctx.lineTo(tx - 18, horizon);
      ctx.lineTo(tx + 18, horizon);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Water body (cobalt poster bands)
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, horizon, w, h - horizon);

    // Horizontal water stripes
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, horizon + 12, w, 20);
    ctx.fillRect(0, horizon + 58, w, 16);
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);

    // Crisp horizon line
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.stroke();

    // Wooden pier on left
    const pierW = w * 0.24;
    const pierY = horizon + 26;
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, pierY, pierW, 18);
    ctx.strokeRect(-2, pierY, pierW + 2, 18);
    // Pier posts
    ctx.fillStyle = '#5c3d2e';
    for (const px of [w * 0.05, w * 0.14, w * 0.21]) {
      ctx.fillRect(px, pierY + 18, 12, h - pierY);
      ctx.strokeRect(px, pierY + 18, 12, h - pierY);
    }

    // Angler silhouette
    const ax = w * 0.17;
    const ay = pierY;
    // Body
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(ax - 14, ay - 46, 28, 46);
    ctx.strokeRect(ax - 14, ay - 46, 28, 46);
    // Head
    ctx.fillStyle = '#f5b82e';
    ctx.beginPath();
    ctx.arc(ax, ay - 62, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hat brim
    ctx.fillStyle = '#141414';
    ctx.fillRect(ax - 22, ay - 74, 44, 7);
    ctx.fillRect(ax - 12, ay - 84, 24, 12);

    // Fishing rod
    const rodBaseX = ax + 10;
    const rodBaseY = ay - 30;
    const rodBend = state === 'bite' ? 38 : state === 'waiting' ? 12 : 0;
    const rodTipX = w * 0.34;
    const rodTipY = horizon - 88 + rodBend;

    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(rodBaseX, rodBaseY);
    ctx.quadraticCurveTo(ax + 78, horizon - 115, rodTipX, rodTipY);
    ctx.stroke();

    // Target bobber coordinates
    const waterX = w * 0.63;
    const waterY = horizon + (h - horizon) * 0.42;
    const bx = rodTipX + (waterX - rodTipX) * bobberProgress;
    const sink = state === 'bite' ? 12 : Math.sin(bobberPhase) * 3.5;
    const by = state === 'waiting' || state === 'bite'
      ? waterY + sink
      : rodTipY + 26;

    // Fishing line
    ctx.strokeStyle = '#fffdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Ripples in water
    if (state === 'waiting' || state === 'bite') {
      const rippleCount = state === 'bite' ? 3 : 2;
      for (let i = 0; i < rippleCount; i++) {
        const rr = ((rippleAge * (state === 'bite' ? 95 : 42)) + i * 28) % 86;
        const alpha = Math.max(0, 1 - rr / 86);
        ctx.strokeStyle = state === 'bite'
          ? `rgba(245, 184, 46, ${alpha.toFixed(2)})`
          : `rgba(255, 253, 248, ${alpha.toFixed(2)})`;
        ctx.lineWidth = state === 'bite' ? 4 : 2.5;
        ctx.beginPath();
        ctx.ellipse(waterX, waterY + 6, rr, rr * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Bobber
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(bx, by, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d93b2b';
    ctx.beginPath();
    ctx.arc(bx, by, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, by, 11, 0, Math.PI * 2);
    ctx.stroke();

    // Splash spikes on cast/bite
    if (splashAge < 0.45 && (state === 'waiting' || state === 'bite' || state === 'result')) {
      const s = 1 - splashAge / 0.45;
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 2;
      for (const ang of [-1.2, -0.7, 0.7, 1.2]) {
        const sx = waterX + Math.sin(ang) * (24 + splashAge * 60);
        const sy = waterY - Math.cos(ang) * (22 + splashAge * 50) * s;
        ctx.beginPath();
        ctx.arc(sx, sy, 6 * s + 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Exclamation sign on bite
    if (state === 'bite') {
      const pulse = 1 + Math.sin(bobberPhase * 6) * 0.1;
      ctx.save();
      ctx.translate(waterX, waterY - 68);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#141414';
      ctx.fillRect(-20, -28, 46, 56);
      ctx.fillStyle = '#f5b82e';
      ctx.fillRect(-24, -32, 46, 56);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 3;
      ctx.strokeRect(-24, -32, 46, 56);
      ctx.fillStyle = '#141414';
      ctx.font = '900 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', -1, -3);
      ctx.restore();
    }

    // Caught fish badge
    if (state === 'result' && lastCaught) {
      ctx.save();
      ctx.translate(w * 0.52, h * 0.38);
      ctx.fillStyle = '#141414';
      ctx.fillRect(-66, -34, 140, 76);
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(-70, -38, 140, 76);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 3;
      ctx.strokeRect(-70, -38, 140, 76);
      // Simple fish icon
      ctx.fillStyle = lastCaught.color;
      ctx.beginPath();
      ctx.ellipse(-10, -2, 32, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(20, -2);
      ctx.lineTo(42, -16);
      ctx.lineTo(42, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#141414';
      ctx.beginPath();
      ctx.arc(-26, -6, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  overlayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (paused) togglePause(false);
    else startSession();
  });

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#overlay')) return;
    handleAction();
  });

  pauseBtn.addEventListener('click', () => togglePause());
  restartBtn.addEventListener('click', () => startSession());
  muteBtn.addEventListener('click', () => toggleMute());

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'm') {
      toggleMute();
      return;
    }
    if (key === 'r') {
      startSession();
      return;
    }
    if (key === 'escape' || key === 'p') {
      if (state !== 'title' && state !== 'gameover') {
        e.preventDefault();
        togglePause();
      }
      return;
    }
    if (key === ' ' || key === 'enter') {
      e.preventDefault();
      handleAction();
    }
  });

  window.addEventListener('blur', () => {
    if (state !== 'title' && state !== 'gameover' && !paused) {
      togglePause(true);
    }
  });

  // Init
  applyStaticText();
  updateHud();
  draw();
  const tr = t();
  showOverlay(tr.title, tr.introText, tr.startBtn, tr.introHint);
})();
