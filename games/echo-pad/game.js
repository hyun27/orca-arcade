/* Echo Pad - original memory sequence game. No external dependencies. */
(() => {
  'use strict';

  const TONES = [329.63, 440.0, 523.25, 659.25];
  const BEST_KEY = 'orcaArcade.echoPad.best';
  const MUTE_KEY = 'orcaArcade.muted';

  const $ = (id) => document.getElementById(id);
  const ui = {
    round: $('round'), best: $('best'), status: $('status'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'),
    button: $('overlayBtn'), hint: $('overlayHint'),
  };
  const pads = [...document.querySelectorAll('.pad')];

  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, val) { try { localStorage.setItem(key, String(val)); } catch { /* ignore */ } }

  // Web Audio
  let audio = null;
  let muted = load(MUTE_KEY) === '1';
  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }
  function playTone(freq, dur = 0.28, type = 'triangle', vol = 0.14) {
    if (muted || !audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  let mode = 'start'; // start | showing | input | paused | gameover
  let resumeState = 'input';
  let seq = [];
  let inputIdx = 0;
  let best = Math.max(0, parseInt(load(BEST_KEY), 10) || 0);
  let playTimer = null;

  function clearPlayTimer() {
    if (playTimer !== null) { clearTimeout(playTimer); playTimer = null; }
  }

  function flashPad(id, dur = 280) {
    const pad = pads[id];
    if (!pad) return;
    pad.classList.add('lit');
    playTone(TONES[id], dur / 1000, 'triangle', 0.14);
    setTimeout(() => pad.classList.remove('lit'), dur);
  }

  function updateHud() {
    ui.round.textContent = String(seq.length);
    ui.best.textContent = String(best);
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.restart.disabled = mode === 'start';
    ui.pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
  }

  function setMuted(val) {
    muted = val;
    save(MUTE_KEY, muted ? '1' : '0');
    ui.mute.textContent = muted ? 'Sound: off' : 'Sound: on';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  function showOverlay(title, text, btn, hint) {
    ui.overlay.hidden = false;
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = btn;
    ui.hint.textContent = hint;
  }

  function playSequence(startIdx = 0) {
    clearPlayTimer();
    mode = 'showing';
    ui.status.textContent = 'Watch the pattern...';
    updateHud();
    const gap = Math.max(260, 560 - seq.length * 22);
    let i = startIdx;
    const step = () => {
      if (mode !== 'showing') return;
      if (i >= seq.length) {
        mode = 'input';
        inputIdx = 0;
        ui.status.textContent = `Your turn (${seq.length} step${seq.length === 1 ? '' : 's'}).`;
        updateHud();
        return;
      }
      flashPad(seq[i], Math.max(180, gap - 110));
      i += 1;
      playTimer = setTimeout(step, gap);
    };
    playTimer = setTimeout(step, 380);
  }

  function nextRound() {
    seq.push(Math.floor(Math.random() * 4));
    const cleared = seq.length - 1;
    if (cleared > best) { best = cleared; save(BEST_KEY, best); }
    playSequence(0);
  }

  function newGame() {
    clearPlayTimer();
    seq = [];
    inputIdx = 0;
    ui.overlay.hidden = true;
    nextRound();
  }

  function pressPad(id) {
    if (mode !== 'input') return;
    flashPad(id, 220);
    if (id !== seq[inputIdx]) {
      playTone(130, 0.45, 'sawtooth', 0.16);
      const reached = Math.max(0, seq.length - 1);
      if (reached > best) { best = reached; save(BEST_KEY, best); }
      mode = 'gameover';
      ui.status.textContent = 'Wrong pad! Try again.';
      showOverlay('Game over', `You completed ${reached} round${reached === 1 ? '' : 's'}. Best: ${best}.`, 'Play again', 'Press R or Enter to play again');
      updateHud();
      return;
    }
    inputIdx += 1;
    if (inputIdx >= seq.length) {
      if (seq.length > best) { best = seq.length; save(BEST_KEY, best); }
      mode = 'showing';
      ui.status.textContent = 'Nice! Next round coming...';
      updateHud();
      playTimer = setTimeout(nextRound, 650);
    }
  }

  function togglePause() {
    if (mode === 'start' || mode === 'gameover') return;
    if (mode === 'paused') {
      ui.overlay.hidden = true;
      if (resumeState === 'showing') playSequence(0);
      else {
        mode = 'input';
        ui.status.textContent = `Your turn (${seq.length - inputIdx} left).`;
        updateHud();
      }
    } else {
      resumeState = mode;
      clearPlayTimer();
      mode = 'paused';
      showOverlay('Paused', 'Pattern frozen. Resume whenever you are ready.', 'Resume', 'Press Esc or P to resume, or R to restart');
      updateHud();
    }
  }

  pads.forEach((pad, id) => {
    pad.addEventListener('click', () => { pad.blur(); unlockAudio(); pressPad(id); });
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    unlockAudio();
    if (e.code === 'KeyM') setMuted(!muted);
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') newGame();
    else if (mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) newGame();
    else if (mode === 'gameover' && e.code === 'Enter') newGame();
    else if (mode === 'input') {
      if (e.key === '1') pressPad(0);
      else if (e.key === '2') pressPad(1);
      else if (e.key === '3') pressPad(2);
      else if (e.key === '4') pressPad(3);
    }
  });

  const autoPause = () => { if (mode === 'input' || mode === 'showing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); fn(); });
  }
  bindClick(ui.button, () => (mode === 'paused' ? togglePause() : newGame()));
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, () => setMuted(!muted));

  setMuted(muted);
  updateHud();
})();
