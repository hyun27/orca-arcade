(() => {
  'use strict';

  const LANG_KEY = 'orcaArcade.lang';
  let isEn = false;
  try {
    isEn = localStorage.getItem(LANG_KEY) === 'en';
  } catch {
    isEn = false;
  }

  // 한국어 모드에서는 오버헤드 없이 즉시 종료
  if (!isEn) return;

  document.documentElement.lang = 'en';

  const HANGUL_RE = /[\uac00-\ud7a3]/;
  const EXACT = window.ORCA_I18N_EXACT || {};
  const PATTERNS = window.ORCA_I18N_PATTERNS || [];
  const TERMS = window.ORCA_I18N_TERMS || [];

  function translateSingle(raw) {
    if (!raw || !HANGUL_RE.test(raw)) return raw;
    const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
    if (!match) return raw;
    const lead = match[1];
    const core = match[2];
    const trail = match[3];
    if (!core || !HANGUL_RE.test(core)) return raw;

    // 1. 정확 일치
    if (Object.prototype.hasOwnProperty.call(EXACT, core)) {
      return lead + EXACT[core] + trail;
    }

    // 2. 정규식 패턴 치환
    let out = core;
    for (let i = 0; i < PATTERNS.length; i++) {
      const rule = PATTERNS[i];
      if (rule[0].test(out)) {
        out = out.replace(rule[0], rule[1]);
        if (!HANGUL_RE.test(out)) return lead + out + trail;
      }
    }

    // 3. 멀티라인 개별 번역
    if (out.includes('\n')) {
      const lines = out.split('\n').map((line) => translateSingle(line));
      const joined = lines.join('\n');
      if (joined !== out) {
        out = joined;
      }
    }

    return lead + out + trail;
  }

  function translateText(value) {
    if (typeof value !== 'string' || !HANGUL_RE.test(value)) return value;
    return translateSingle(value);
  }

  // Canvas fillText / strokeText 래핑
  if (typeof CanvasRenderingContext2D !== 'undefined') {
    const proto = CanvasRenderingContext2D.prototype;
    ['fillText', 'strokeText'].forEach((method) => {
      const orig = proto[method];
      if (typeof orig !== 'function') return;
      proto[method] = function wrappedCanvasText(text, x, y, maxWidth) {
        const next = translateText(String(text));
        if (arguments.length >= 4) return orig.call(this, next, x, y, maxWidth);
        return orig.call(this, next, x, y);
      };
    });
  }

  const ATTRS = ['aria-label', 'title', 'placeholder'];
  let applying = false;

  function translateNode(node) {
    if (!node) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const parentTag = node.parentElement ? node.parentElement.tagName : '';
      if (parentTag === 'SCRIPT' || parentTag === 'STYLE') return;
      const cur = node.nodeValue;
      const next = translateText(cur);
      if (next !== cur) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;

    for (let i = 0; i < ATTRS.length; i++) {
      const attr = ATTRS[i];
      if (node.hasAttribute(attr)) {
        const cur = node.getAttribute(attr);
        const next = translateText(cur);
        if (next !== cur) node.setAttribute(attr, next);
      }
    }
    for (let c = node.firstChild; c; c = c.nextSibling) {
      translateNode(c);
    }
  }

  function translateAll() {
    if (applying) return;
    applying = true;
    try {
      if (document.title) {
        const nextTitle = translateText(document.title);
        if (nextTitle !== document.title) document.title = nextTitle;
      }
      if (document.body) translateNode(document.body);
    } finally {
      applying = false;
    }
  }

  const observer = new MutationObserver((mutations) => {
    if (applying) return;
    applying = true;
    try {
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'characterData') {
          translateNode(m.target);
        } else if (m.type === 'attributes') {
          const el = m.target;
          const attr = m.attributeName;
          if (el && attr && el.hasAttribute(attr)) {
            const cur = el.getAttribute(attr);
            const next = translateText(cur);
            if (next !== cur) el.setAttribute(attr, next);
          }
        } else if (m.type === 'childList') {
          for (let j = 0; j < m.addedNodes.length; j++) {
            translateNode(m.addedNodes[j]);
          }
        }
      }
      if (document.title && HANGUL_RE.test(document.title)) {
        const nextTitle = translateText(document.title);
        if (nextTitle !== document.title) document.title = nextTitle;
      }
    } finally {
      applying = false;
    }
  });

  function start() {
    translateAll();
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  // 다른 탭에서 언어 변경 시 반영 안내 (새로고침)
  window.addEventListener('storage', (e) => {
    if (e.key === LANG_KEY) window.location.reload();
  });
})();
