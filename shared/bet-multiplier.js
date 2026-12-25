(() => {
  'use strict';

  // 비밀 라운지 공통 베팅 배수 컨트롤 (기본 10/25/50/100 유지 + ×1/×2/×5/×10 배수)
  const MULT_KEY = 'orcaArcade.betMult';
  const OPTIONS = [1, 2, 5, 10];
  const LANG = (() => {
    try { return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko'; }
    catch { return 'ko'; }
  })();
  const isEn = LANG === 'en';

  function loadMult() {
    try {
      const n = Number(localStorage.getItem(MULT_KEY));
      return OPTIONS.includes(n) ? n : 1;
    } catch {
      return 1;
    }
  }

  let current = loadMult();

  function saveMult(val) {
    try { localStorage.setItem(MULT_KEY, String(val)); } catch { /* ignore */ }
  }

  function injectStyles() {
    if (document.getElementById('orca-bet-mult-style')) return;
    const style = document.createElement('style');
    style.id = 'orca-bet-mult-style';
    style.textContent = `
      .bet-row {
        gap: 10px !important;
        align-items: center !important;
      }
      .chip-btn[data-bet] {
        --chip-tone: #1d4ed8;
        position: relative;
        width: 58px;
        height: 58px;
        padding: 0 !important;
        border-radius: 50% !important;
        border: 3px solid #141414 !important;
        background:
          radial-gradient(circle, #fffdf8 0 54%, transparent 55%),
          repeating-conic-gradient(from -10deg, var(--chip-tone) 0 20deg, #fffdf8 20deg 40deg) !important;
        color: #141414 !important;
        font-family: ui-monospace, Consolas, Menlo, monospace !important;
        font-size: 13px !important;
        font-weight: 900 !important;
        display: inline-grid !important;
        place-items: center !important;
        box-shadow: 0 3px 0 #0d0b09 !important;
        transition: transform 90ms ease, box-shadow 90ms ease !important;
      }
      .chip-btn[data-bet]:nth-child(1) { --chip-tone: #1d4ed8; }
      .chip-btn[data-bet]:nth-child(2) { --chip-tone: #166534; }
      .chip-btn[data-bet]:nth-child(3) { --chip-tone: #d93b2b; }
      .chip-btn[data-bet]:nth-child(4) { --chip-tone: #141414; }
      .chip-btn[data-bet]:hover:not(:disabled) {
        transform: translateY(-3px) !important;
        box-shadow: 0 6px 0 #0d0b09 !important;
      }
      .chip-btn[data-bet].active {
        transform: translateY(-4px) scale(1.06) !important;
        outline: 3px solid #f6d57a !important;
        outline-offset: 2px !important;
        box-shadow: 0 7px 0 #0d0b09 !important;
      }
      .chip-btn[data-bet]:disabled {
        opacity: 0.42 !important;
        cursor: not-allowed !important;
      }
      .orca-mult-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 6px;
        margin-top: 2px;
      }
      .orca-mult-label {
        font-size: 11.5px;
        font-weight: 800;
        color: #cfc4b0;
        margin-right: 4px;
      }
      .orca-mult-btn {
        padding: 4px 10px !important;
        border: 1.5px solid #d4a644 !important;
        background: #2b241d !important;
        color: #f6d57a !important;
        font-family: ui-monospace, Consolas, Menlo, monospace !important;
        font-size: 11.5px !important;
        font-weight: 800 !important;
        cursor: pointer;
        box-shadow: none !important;
      }
      .orca-mult-btn.active {
        background: #d4a644 !important;
        color: #141414 !important;
      }
      .orca-mult-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }
    `;
    document.head.appendChild(style);
  }

  // 11종 모두 라운드가 진행되는 동안 칩 버튼을 비활성화하므로 이를 잠금 신호로 쓴다
  function isRoundLocked() {
    const chips = [...document.querySelectorAll('.chip-btn[data-bet]')];
    return chips.length > 0 && chips.every((btn) => btn.disabled);
  }

  function syncLock() {
    const locked = isRoundLocked();
    document.querySelectorAll('.orca-mult-btn').forEach((btn) => { btn.disabled = locked; });
  }

  function syncChipButtons(triggerActiveClick) {
    const chips = [...document.querySelectorAll('.chip-btn[data-bet]')];
    chips.forEach((btn) => {
      if (!btn.dataset.baseBet) {
        btn.dataset.baseBet = btn.dataset.bet;
      }
      const base = Number(btn.dataset.baseBet);
      if (!Number.isFinite(base)) return;
      const next = String(base * current);
      btn.dataset.bet = next;
      btn.textContent = next;
    });
    document.querySelectorAll('.orca-mult-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.mult) === current);
    });
    if (triggerActiveClick) {
      const active = chips.find((btn) => btn.classList.contains('active'));
      if (active && !active.disabled) {
        active.click();
      }
    }
  }

  function setMult(val) {
    if (!OPTIONS.includes(val) || val === current || isRoundLocked()) return;
    current = val;
    saveMult(val);
    syncChipButtons(true);
  }

  function mount() {
    const betRow = document.querySelector('.bet-row');
    if (!betRow || document.querySelector('.orca-mult-row')) return;
    injectStyles();

    const wrap = document.createElement('div');
    wrap.className = 'orca-mult-row';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', isEn ? 'Bet multiplier' : '베팅 배수');

    const label = document.createElement('span');
    label.className = 'orca-mult-label';
    label.textContent = isEn ? 'MULT' : '배수';
    wrap.appendChild(label);

    OPTIONS.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `orca-mult-btn${m === current ? ' active' : ''}`;
      btn.dataset.mult = String(m);
      btn.textContent = `×${m}`;
      btn.addEventListener('click', () => setMult(m));
      wrap.appendChild(btn);
    });

    betRow.insertAdjacentElement('afterend', wrap);
    syncChipButtons(current !== 1);
    syncLock();
    new MutationObserver(syncLock).observe(betRow, { subtree: true, attributes: true, attributeFilter: ['disabled'] });
  }

  window.ORCA_BET_MULT = {
    options: OPTIONS,
    get: () => current,
    set: setMult,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
