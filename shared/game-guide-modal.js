(() => {
  'use strict';

  // 모든 게임 내부에서 공통으로 사용하는 매뉴얼(? 설명 / ? Guide) 모달
  const PATH_MATCH = /\/games\/([^/]+)\//.exec(window.location.pathname);
  const GAME_ID = PATH_MATCH ? PATH_MATCH[1] : '';
  if (!GAME_ID) return;

  const BETTING_IDS = new Set([
    'twenty-one', 'blind-duel', 'draw-poker', 'high-low', 'point-nine',
    'odd-even', 'track-race', 'spin-wheel',
    'crash-rocket', 'mine-gems', 'triple-reels', 'shell-game',
    'step-tower', 'over-under-seven', 'penalty-shot', 'coin-flip',
    'peak-duel', 'tri-dice', 'pin-drop', 'hand-duel',
  ]);
  const IS_BETTING = BETTING_IDS.has(GAME_ID);

  function getLang() {
    try {
      return localStorage.getItem('orcaArcade.lang') === 'en' ? 'en' : 'ko';
    } catch {
      return 'ko';
    }
  }

  function injectStyles() {
    if (document.getElementById('orca-ingame-guide-style')) return;
    const style = document.createElement('style');
    style.id = 'orca-ingame-guide-style';
    style.textContent = `
      .orca-guide-fab {
        position: fixed;
        right: 14px;
        bottom: 14px;
        z-index: 900;
        padding: 8px 13px;
        border: 2.5px solid #141414;
        background: ${IS_BETTING ? '#2b241d' : '#f5b82e'};
        color: ${IS_BETTING ? '#f6d57a' : '#141414'};
        font-family: "Pretendard", "Malgun Gothic", system-ui, sans-serif;
        font-size: 12.5px;
        font-weight: 900;
        cursor: pointer;
        box-shadow: 3px 3px 0 #141414;
      }
      .orca-guide-fab:hover {
        transform: translate(-1px, -1px);
        box-shadow: 4px 4px 0 #141414;
      }
      .orca-guide-fab:focus-visible {
        outline: 2px solid #1d4ed8;
        outline-offset: 2px;
      }
      .orca-ig-backdrop {
        position: fixed;
        inset: 0;
        z-index: 1200;
        display: grid;
        place-items: center;
        padding: 18px;
        background: rgba(20, 20, 20, 0.62);
        font-family: "Pretendard", "Malgun Gothic", system-ui, sans-serif;
      }
      .orca-ig-backdrop[hidden] { display: none; }
      .orca-ig-dialog {
        width: 100%;
        max-width: 560px;
        max-height: calc(100vh - 36px);
        display: flex;
        flex-direction: column;
        border: 3px solid ${IS_BETTING ? '#d4a644' : '#141414'};
        background: ${IS_BETTING ? '#1f1b17' : '#fffdf8'};
        color: ${IS_BETTING ? '#f5efe2' : '#141414'};
        box-shadow: 7px 7px 0 #141414;
      }
      .orca-ig-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 16px;
        border-bottom: 2px solid ${IS_BETTING ? '#5c4b2d' : '#141414'};
        background: ${IS_BETTING ? '#161310' : '#f5f0e6'};
      }
      .orca-ig-badge {
        padding: 2px 8px;
        border: 1.5px solid ${IS_BETTING ? '#d4a644' : '#141414'};
        background: ${IS_BETTING ? '#2b241d' : '#f5b82e'};
        color: ${IS_BETTING ? '#f6d57a' : '#141414'};
        font-size: 11px;
        font-weight: 800;
      }
      .orca-ig-close {
        width: 30px;
        height: 30px;
        border: 2px solid ${IS_BETTING ? '#d4a644' : '#141414'};
        background: ${IS_BETTING ? '#2b241d' : '#fffdf8'};
        color: ${IS_BETTING ? '#f6d57a' : '#141414'};
        font-size: 18px;
        font-weight: 900;
        cursor: pointer;
      }
      .orca-ig-body {
        padding: 16px 18px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .orca-ig-body h2 {
        margin: 0;
        font-size: 24px;
        font-weight: 900;
        letter-spacing: -0.02em;
      }
      .orca-ig-section {
        padding-top: 10px;
        border-top: 1.5px dashed ${IS_BETTING ? 'rgba(212,166,68,0.35)' : 'rgba(20,20,20,0.22)'};
      }
      .orca-ig-section h3 {
        margin: 0 0 6px;
        font-size: 12px;
        font-weight: 900;
        color: ${IS_BETTING ? '#f6d57a' : '#d93b2b'};
      }
      .orca-ig-section p,
      .orca-ig-section li {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.55;
      }
      .orca-ig-section ol,
      .orca-ig-section ul {
        margin: 0;
        padding-left: 19px;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .orca-ig-glossary {
        display: grid;
        grid-template-columns: 1fr;
        gap: 6px;
      }
      .orca-ig-term {
        padding: 7px 10px;
        border: 1.5px solid ${IS_BETTING ? '#5c4b2d' : '#141414'};
        background: ${IS_BETTING ? '#2a241d' : '#f5f0e6'};
        font-size: 13px;
        line-height: 1.45;
      }
      .orca-ig-term strong {
        color: ${IS_BETTING ? '#f6d57a' : '#141414'};
      }
      .orca-ig-tips {
        padding: 10px 12px;
        border: 2px solid ${IS_BETTING ? '#d4a644' : '#141414'};
        background: ${IS_BETTING ? '#2d2518' : '#fdf4dc'};
      }
      .orca-ig-foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 12px 16px;
        border-top: 2px solid ${IS_BETTING ? '#5c4b2d' : '#141414'};
        background: ${IS_BETTING ? '#161310' : '#f5f0e6'};
      }
      .orca-ig-jobs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .orca-ig-link,
      .orca-ig-btn {
        display: inline-flex;
        align-items: center;
        padding: 7px 12px;
        border: 2px solid ${IS_BETTING ? '#d4a644' : '#141414'};
        background: ${IS_BETTING ? '#2b241d' : '#fffdf8'};
        color: ${IS_BETTING ? '#f6d57a' : '#141414'};
        font-size: 12px;
        font-weight: 800;
        text-decoration: none;
        cursor: pointer;
      }
      .orca-ig-btn.primary {
        background: ${IS_BETTING ? '#d4a644' : '#141414'};
        color: ${IS_BETTING ? '#141414' : '#fffdf8'};
      }
      @media (max-width: 520px) {
        .orca-guide-fab { right: 10px; bottom: 10px; padding: 7px 11px; font-size: 12px; }
      }
    `;
    document.head.appendChild(style);
  }

  function build() {
    injectStyles();
    const lang = getLang();
    const isEn = lang === 'en';
    const ko = (window.ORCA_GAME_GUIDES || {})[GAME_ID] || {};
    const en = (window.ORCA_GAME_GUIDES_EN || {})[GAME_ID] || {};
    const guide = isEn ? en : ko;
    const glossaryMap = (window.ORCA_BETTING_GLOSSARY || {})[lang] || {};
    const glossary = glossaryMap[GAME_ID] || [];

    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'orca-guide-fab';
    fab.textContent = isEn ? (IS_BETTING ? '? Guide' : '? Guide') : (IS_BETTING ? '? 설명·용어' : '? 설명');
    fab.setAttribute('aria-label', isEn ? 'Open game guide' : '게임 설명 열기');

    const backdrop = document.createElement('div');
    backdrop.className = 'orca-ig-backdrop';
    backdrop.hidden = true;

    const dialog = document.createElement('div');
    dialog.className = 'orca-ig-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    const head = document.createElement('div');
    head.className = 'orca-ig-head';
    const badge = document.createElement('span');
    badge.className = 'orca-ig-badge';
    badge.textContent = isEn
      ? (IS_BETTING ? 'SECRET LOUNGE' : 'GAME GUIDE')
      : (IS_BETTING ? '비밀 라운지' : '게임 설명');
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'orca-ig-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', isEn ? 'Close guide' : '설명 닫기');
    head.append(badge, closeBtn);

    const body = document.createElement('div');
    body.className = 'orca-ig-body';

    const title = document.createElement('h2');
    title.textContent = (document.querySelector('h1.game-title, h1')?.textContent || GAME_ID).trim();
    body.appendChild(title);

    if (guide.goal) {
      const s = document.createElement('section');
      s.className = 'orca-ig-section';
      const h = document.createElement('h3');
      h.textContent = isEn ? 'Objective' : '목표';
      const p = document.createElement('p');
      p.textContent = guide.goal;
      s.append(h, p);
      body.appendChild(s);
    }

    if (guide.steps && guide.steps.length) {
      const s = document.createElement('section');
      s.className = 'orca-ig-section';
      const h = document.createElement('h3');
      h.textContent = isEn ? 'How to Play' : '게임 하는 방법';
      const ol = document.createElement('ol');
      guide.steps.forEach((step) => {
        const li = document.createElement('li');
        li.textContent = step;
        ol.appendChild(li);
      });
      s.append(h, ol);
      body.appendChild(s);
    }

    if (glossary.length) {
      const s = document.createElement('section');
      s.className = 'orca-ig-section';
      const h = document.createElement('h3');
      h.textContent = isEn ? 'Beginner Betting Glossary' : '처음 해보는 사람을 위한 용어 해설';
      const wrap = document.createElement('div');
      wrap.className = 'orca-ig-glossary';
      glossary.forEach(([term, desc]) => {
        const row = document.createElement('div');
        row.className = 'orca-ig-term';
        const st = document.createElement('strong');
        st.textContent = `${term}: `;
        row.append(st, desc);
        wrap.appendChild(row);
      });
      s.append(h, wrap);
      body.appendChild(s);
    }

    if (guide.tips && guide.tips.length) {
      const s = document.createElement('section');
      s.className = 'orca-ig-section orca-ig-tips';
      const h = document.createElement('h3');
      h.textContent = isEn ? 'Tips' : '플레이 팁';
      const ul = document.createElement('ul');
      guide.tips.forEach((tip) => {
        const li = document.createElement('li');
        li.textContent = tip;
        ul.appendChild(li);
      });
      s.append(h, ul);
      body.appendChild(s);
    }

    const foot = document.createElement('div');
    foot.className = 'orca-ig-foot';
    const jobs = document.createElement('div');
    jobs.className = 'orca-ig-jobs';
    if (IS_BETTING) {
      const oreLink = document.createElement('a');
      oreLink.className = 'orca-ig-link';
      oreLink.href = '../ore-break/index.html';
      oreLink.textContent = isEn ? '⛏ Mine Chips' : '⛏ 광석 부수기';
      const dishLink = document.createElement('a');
      dishLink.className = 'orca-ig-link';
      dishLink.href = '../dish-wash/index.html';
      dishLink.textContent = isEn ? '🫧 Dish Dash' : '🫧 설거지';
      const parcelLink = document.createElement('a');
      parcelLink.className = 'orca-ig-link';
      parcelLink.href = '../parcel-sort/index.html';
      parcelLink.textContent = isEn ? '📦 Parcel Sort' : '📦 택배 분류';
      const brewLink = document.createElement('a');
      brewLink.className = 'orca-ig-link';
      brewLink.href = '../brew-stop/index.html';
      brewLink.textContent = isEn ? '☕ Brew Stop' : '☕ 커피 내리기';
      jobs.append(oreLink, dishLink, parcelLink, brewLink);
    }
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'orca-ig-btn primary';
    okBtn.textContent = isEn ? 'Got it (Esc)' : '닫기 (Esc)';
    foot.append(jobs, okBtn);

    dialog.append(head, body, foot);
    backdrop.appendChild(dialog);
    document.body.append(fab, backdrop);

    let lastFocus = null;
    const open = () => {
      lastFocus = document.activeElement;
      backdrop.hidden = false;
      closeBtn.focus();
    };
    const close = () => {
      if (backdrop.hidden) return;
      backdrop.hidden = true;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    };

    fab.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    okBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !backdrop.hidden) {
        e.stopPropagation();
        close();
      } else if (e.key === '?' && backdrop.hidden) {
        open();
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build, { once: true });
  } else {
    build();
  }
})();
