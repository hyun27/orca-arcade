(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MUTE_KEY = 'orcaArcade.muted';
  const GRID_SIZE = 9;
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
  const isEn = LANG === 'en';
  document.documentElement.lang = LANG;

  const ORES = [
    { id: 'stone', ko: '화강암', en: 'Granite', hp: 3, reward: 10, fill: '#9aa0a6', vein: '#d1d5db', weight: 45 },
    { id: 'iron', ko: '철광석', en: 'Iron', hp: 5, reward: 22, fill: '#7a6c5d', vein: '#d97706', weight: 30 },
    { id: 'gold', ko: '금맥', en: 'Gold', hp: 8, reward: 45, fill: '#57534e', vein: '#f5b82e', weight: 17 },
    { id: 'diamond', ko: '다이아', en: 'Diamond', hp: 12, reward: 85, fill: '#334155', vein: '#38bdf8', weight: 8 },
  ];

  const ui = {
    backLink: document.getElementById('backLink'),
    earnedLabel: document.getElementById('earnedLabel'),
    brokenLabel: document.getElementById('brokenLabel'),
    earned: document.getElementById('earned'),
    broken: document.getElementById('broken'),
    notice: document.getElementById('notice'),
    refreshBtn: document.getElementById('refreshBtn'),
    pauseBtn: document.getElementById('pauseBtn'),
    muteBtn: document.getElementById('muteBtn'),
    oreGrid: document.getElementById('oreGrid'),
    legend: document.getElementById('legend'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    pauseTitle: document.getElementById('pauseTitle'),
    resumeBtn: document.getElementById('resumeBtn'),
    clickHint: document.getElementById('clickHint'),
    otherJobLink: document.getElementById('otherJobLink'),
  };

  if (isEn) {
    ui.backLink.textContent = '← Arcade';
    ui.earnedLabel.textContent = 'Earned';
    ui.brokenLabel.textContent = 'Broken';
    ui.notice.textContent = 'Click rocks in the 3×3 grid!';
    ui.refreshBtn.textContent = 'Respawn All';
    ui.pauseTitle.textContent = 'Paused';
    ui.resumeBtn.textContent = 'Resume';
    ui.clickHint.textContent = 'Click-only mining (higher tiers need more clicks)';
    ui.otherJobLink.textContent = '🫧 Try Dish Dash →';
    ui.oreGrid.setAttribute('aria-label', '3×3 ore grid');
    ui.legend.textContent = '';
    ORES.forEach((o) => {
      const s = document.createElement('span');
      s.textContent = `${o.en} ${o.hp} clicks · +${o.reward}`;
      ui.legend.appendChild(s);
    });
  }

  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { muted = false; }
  let audioCtx = null;

  function beep(freq, dur, type = 'triangle', vol = 0.11) {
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
    } catch {
      // ignore
    }
  }

  function svgEl(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (parent) parent.appendChild(node);
    return node;
  }

  function pickOre() {
    const total = ORES.reduce((sum, o) => sum + o.weight, 0);
    let r = Math.random() * total;
    for (const ore of ORES) {
      r -= ore.weight;
      if (r <= 0) return ore;
    }
    return ORES[0];
  }

  function makeCell() {
    const ore = pickOre();
    return { ore, hp: ore.hp };
  }

  const state = {
    cells: Array.from({ length: GRID_SIZE }, makeCell),
    broken: 0,
    paused: false,
  };

  function buildOreSvg(cell) {
    const s = svgEl('svg', { viewBox: '0 0 120 100', 'aria-hidden': 'true' });
    const ratio = 1 - cell.hp / cell.ore.hp;
    svgEl('polygon', {
      points: '24,84 14,54 32,20 68,14 100,32 106,66 88,86',
      fill: cell.ore.fill,
      stroke: '#141414',
      'stroke-width': 3.5,
      'stroke-linejoin': 'miter',
    }, s);
    svgEl('polygon', { points: '32,20 68,14 58,44 26,52', fill: '#ffffff', 'fill-opacity': 0.14 }, s);
    svgEl('polygon', { points: '40,36 52,32 56,46 44,50', fill: cell.ore.vein, stroke: '#141414', 'stroke-width': 2 }, s);
    svgEl('polygon', { points: '70,48 84,44 86,58 74,62', fill: cell.ore.vein, stroke: '#141414', 'stroke-width': 2 }, s);
    if (ratio >= 0.25) {
      svgEl('polyline', { points: '60,18 54,40 66,56', fill: 'none', stroke: '#141414', 'stroke-width': 2.5 }, s);
    }
    if (ratio >= 0.6) {
      svgEl('polyline', { points: '54,40 36,60 42,80', fill: 'none', stroke: '#141414', 'stroke-width': 2.5 }, s);
      svgEl('polyline', { points: '66,56 90,64', fill: 'none', stroke: '#141414', 'stroke-width': 2 }, s);
    }
    return s;
  }

  function showFloat(btn, text) {
    const el = document.createElement('span');
    el.className = 'float-msg';
    el.textContent = text;
    btn.appendChild(el);
    setTimeout(() => el.remove(), 620);
  }

  function renderHud() {
    const earned = window.ORCA_CHIP_BANK ? window.ORCA_CHIP_BANK.getEarned() : 0;
    ui.earned.textContent = String(earned);
    ui.broken.textContent = String(state.broken);
    ui.muteBtn.textContent = isEn ? (muted ? 'Sound Off' : 'Sound On') : (muted ? '소리 끔' : '소리 켬');
    ui.muteBtn.setAttribute('aria-pressed', String(muted));
    ui.pauseBtn.textContent = isEn ? (state.paused ? 'Resume' : 'Pause') : (state.paused ? '계속하기' : '일시정지');
    ui.pauseOverlay.hidden = !state.paused;
  }

  function renderCell(index) {
    const cell = state.cells[index];
    const btn = ui.oreGrid.children[index];
    if (!btn) return;
    btn.setAttribute('data-tier', cell.ore.id);
    btn.textContent = '';

    const top = document.createElement('div');
    top.className = 'ore-top';
    const name = document.createElement('span');
    name.textContent = isEn ? cell.ore.en : cell.ore.ko;
    const reward = document.createElement('span');
    reward.className = 'ore-chip';
    reward.textContent = `+${cell.ore.reward}`;
    top.append(name, reward);

    const hpWrap = document.createElement('div');
    hpWrap.className = 'cell-hp';
    const hpFill = document.createElement('div');
    hpFill.className = 'cell-hp-fill';
    hpFill.style.width = `${Math.max(0, (cell.hp / cell.ore.hp) * 100)}%`;
    hpWrap.appendChild(hpFill);

    const hpText = document.createElement('span');
    hpText.className = 'cell-hp-text';
    hpText.textContent = `${cell.hp} / ${cell.ore.hp}`;

    btn.append(top, buildOreSvg(cell), hpWrap, hpText);
  }

  function buildGrid() {
    ui.oreGrid.textContent = '';
    for (let i = 0; i < GRID_SIZE; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ore-cell';
      btn.addEventListener('click', () => hitCell(i));
      ui.oreGrid.appendChild(btn);
      renderCell(i);
    }
  }

  function hitCell(index) {
    if (state.paused) return;
    const cell = state.cells[index];
    const btn = ui.oreGrid.children[index];
    cell.hp -= 1;

    if (cell.hp <= 0) {
      const gain = cell.ore.reward;
      state.broken += 1;
      if (window.ORCA_CHIP_BANK) window.ORCA_CHIP_BANK.addChips(gain);
      state.cells[index] = makeCell();
      renderCell(index);
      showFloat(btn, `+${gain}`);
      beep(660, 0.07, 'triangle', 0.13);
      setTimeout(() => beep(880, 0.1, 'triangle', 0.11), 50);
    } else {
      renderCell(index);
      btn.classList.remove('hit');
      void btn.offsetWidth;
      btn.classList.add('hit');
      setTimeout(() => btn.classList.remove('hit'), 80);
      beep(240 + Math.random() * 90, 0.05, 'square', 0.07);
    }
    renderHud();
  }

  function respawnAll() {
    state.cells = Array.from({ length: GRID_SIZE }, makeCell);
    buildGrid();
  }

  function togglePause() {
    state.paused = !state.paused;
    renderHud();
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    renderHud();
  }

  ui.refreshBtn.addEventListener('click', respawnAll);
  ui.pauseBtn.addEventListener('click', togglePause);
  ui.resumeBtn.addEventListener('click', togglePause);
  ui.muteBtn.addEventListener('click', toggleMute);

  // Space 누르기 채굴 제거: 키보드는 정지/음소거만 지원
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
    } else if (e.code === 'KeyM') {
      toggleMute();
    }
  });

  window.addEventListener('blur', () => {
    if (!state.paused) {
      state.paused = true;
      renderHud();
    }
  });

  buildGrid();
  renderHud();
})();
