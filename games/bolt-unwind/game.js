/* Bolt Unwind - original layered bolt puzzle. No external dependencies. */
(() => {
  'use strict';

  /* ===== 1. 설정 ===== */
  const CONFIG = {
    view: { w: 600, h: 460 },
    pegGap: 20,
    boltRadius: 17,
    hitRadius: 23,        // 터치하기 쉽도록 실제 볼트보다 넓은 판정
    boxSize: 3,
    activeBoxes: 2,
    bufferSize: 5,
    bufferWarning: 3,     // 임시 칸이 이만큼 차면 경고색 표시
    solverLimit: 200000,  // 검증기가 탐색할 최대 상태 수
    time: { fly: 230, boxClear: 260, drop: 620, shake: 220, result: 450 },
  };
  const KEYS = { best: 'orcaArcade.boltUnwind.best', muted: 'orcaArcade.muted' };
  const INK = '#141414';
  const PAPER = '#fffdf8';
  // 색만으로 구분하지 않도록 볼트마다 홈 모양을 다르게 한다. tint는 판에 쓰는 옅은 인쇄색.
  const PALETTE = {
    R: { name: '빨강', fill: '#d93b2b', tint: '#f2b3a5', mark: PAPER, groove: 'M0 -8V8M-8 0H8' },
    B: { name: '파랑', fill: '#1d4ed8', tint: '#afc2f2', mark: PAPER, groove: 'M-8 0H8' },
    G: { name: '초록', fill: '#166534', tint: '#b2d2b8', mark: PAPER, groove: 'M-6 -6H6V6H-6Z' },
    Y: { name: '노랑', fill: '#f5b82e', tint: '#f8de9b', mark: INK, groove: 'M0 -7L7 5H-7Z' },
    P: { name: '보라', fill: '#6d28d9', tint: '#cfbdf0', mark: PAPER, groove: 'M-6 -6L6 6M6 -6L-6 6' },
    T: { name: '청록', fill: '#0e9aa7', tint: '#a8dade', mark: INK, groove: 'M-7 -4H7M-7 4H7' },
    O: { name: '주황', fill: '#ee7d22', tint: '#f7cba1', mark: INK, groove: 'M0 -8L8 0L0 8L-8 0Z' },
  };

  // plates: layer가 클수록 위쪽. bolts는 판 중심 기준 [x, y, 색]. queue는 목표 상자가 나오는 순서.
  const STAGES = [
    {
      queue: 'BGR',
      plates: [
        { layer: 0, shape: 'rect', x: 300, y: 140, w: 440, h: 88, tint: 'Y', bolts: [[-170, 0, 'R'], [0, 0, 'R'], [170, 0, 'R']] },
        { layer: 0, shape: 'rect', x: 300, y: 320, w: 440, h: 88, tint: 'B', bolts: [[-170, 0, 'B'], [0, 0, 'B'], [170, 0, 'G']] },
        { layer: 1, shape: 'rect', x: 300, y: 230, w: 88, h: 320, tint: 'G', bolts: [[0, -45, 'G'], [0, 0, 'B'], [0, 45, 'G']] },
      ],
    },
    {
      queue: 'GRBBY',
      plates: [
        { layer: 0, shape: 'disc', x: 300, y: 230, r: 130, tint: 'Y', bolts: [[-105, -35, 'Y'], [0, 0, 'B'], [105, 35, 'R']] },
        { layer: 1, shape: 'rect', x: 180, y: 230, w: 90, h: 360, tint: 'B', bolts: [[0, -100, 'Y'], [0, 0, 'B'], [0, 100, 'G']] },
        { layer: 1, shape: 'rect', x: 420, y: 230, w: 90, h: 360, tint: 'G', bolts: [[0, -100, 'B'], [0, 0, 'B'], [0, 100, 'G']] },
        { layer: 2, shape: 'rect', x: 300, y: 130, w: 460, h: 80, tint: 'R', bolts: [[-180, 0, 'B'], [0, 0, 'R'], [180, 0, 'Y']] },
        { layer: 2, shape: 'rect', x: 300, y: 330, w: 460, h: 80, tint: 'O', bolts: [[-180, 0, 'R'], [0, 0, 'G'], [180, 0, 'B']] },
      ],
    },
    {
      queue: 'PYGYRBB',
      plates: [
        { layer: 0, shape: 'rect', x: 300, y: 110, w: 480, h: 80, tint: 'Y', bolts: [[-190, 0, 'R'], [0, 0, 'G'], [190, 0, 'P']] },
        { layer: 0, shape: 'rect', x: 300, y: 350, w: 480, h: 80, tint: 'B', bolts: [[-190, 0, 'Y'], [0, 0, 'B'], [190, 0, 'Y']] },
        { layer: 1, shape: 'disc', x: 300, y: 230, r: 150, hole: 70, tint: 'G', bolts: [[-78, -78, 'R'], [78, -78, 'R'], [78, 78, 'Y'], [-78, 78, 'B']] },
        { layer: 2, shape: 'rect', x: 110, y: 230, w: 84, h: 330, tint: 'R', bolts: [[0, -60, 'B'], [0, 0, 'P'], [0, 60, 'B']] },
        { layer: 2, shape: 'rect', x: 490, y: 230, w: 84, h: 330, tint: 'O', bolts: [[0, -60, 'Y'], [0, 0, 'G'], [0, 60, 'Y']] },
        { layer: 3, shape: 'rect', x: 300, y: 230, w: 400, h: 72, angle: -45, tint: 'P', bolts: [[-170, 0, 'B'], [-55, 0, 'P'], [0, 0, 'G'], [55, 0, 'Y'], [170, 0, 'B']] },
      ],
    },
    {
      queue: 'PGGBBTYPR',
      plates: [
        { layer: 0, shape: 'rect', x: 300, y: 230, w: 500, h: 400, tint: 'Y', bolts: [[-210, -160, 'B'], [210, -160, 'B'], [0, 0, 'G'], [-210, 160, 'Y'], [210, 160, 'P']] },
        { layer: 1, shape: 'rect', x: 210, y: 80, w: 340, h: 76, tint: 'B', bolts: [[-60, 0, 'P'], [30, 0, 'P'], [130, 0, 'Y']] },
        { layer: 1, shape: 'rect', x: 510, y: 170, w: 76, h: 280, tint: 'G', bolts: [[0, -40, 'G'], [0, 20, 'B'], [0, 100, 'G']] },
        { layer: 1, shape: 'rect', x: 390, y: 380, w: 340, h: 76, tint: 'R', bolts: [[60, 0, 'T'], [-30, 0, 'T'], [-130, 0, 'R']] },
        { layer: 1, shape: 'rect', x: 90, y: 290, w: 76, h: 280, tint: 'O', bolts: [[0, 40, 'G'], [0, -20, 'Y'], [0, -100, 'B']] },
        { layer: 2, shape: 'rect', x: 240, y: 185, w: 84, h: 310, tint: 'P', bolts: [[0, -55, 'B'], [0, 0, 'T'], [0, 100, 'G']] },
        { layer: 2, shape: 'rect', x: 360, y: 275, w: 84, h: 310, tint: 'T', bolts: [[0, 55, 'B'], [0, 0, 'P'], [0, -100, 'R']] },
        { layer: 3, shape: 'disc', x: 300, y: 230, r: 100, tint: 'Y', bolts: [[0, -65, 'P'], [70, -5, 'G'], [0, 65, 'R'], [-70, 5, 'P']] },
      ],
    },
    {
      queue: 'RPOGOBYPGTRY',
      plates: [
        { layer: 0, shape: 'rect', x: 160, y: 230, w: 250, h: 400, tint: 'Y', bolts: [[-85, -160, 'P'], [85, -160, 'T'], [-85, 160, 'O'], [85, 160, 'Y']] },
        { layer: 0, shape: 'rect', x: 440, y: 230, w: 250, h: 400, tint: 'B', bolts: [[-85, -160, 'T'], [85, -160, 'R'], [-85, 160, 'G'], [85, 160, 'Y']] },
        { layer: 1, shape: 'rect', x: 300, y: 70, w: 520, h: 70, tint: 'G', bolts: [[-140, 0, 'G'], [0, 0, 'O'], [140, 0, 'R']] },
        { layer: 1, shape: 'rect', x: 300, y: 230, w: 520, h: 70, tint: 'R', bolts: [[-200, 0, 'P'], [0, 0, 'O'], [200, 0, 'R']] },
        { layer: 1, shape: 'rect', x: 300, y: 390, w: 520, h: 70, tint: 'O', bolts: [[-140, 0, 'O'], [0, 0, 'Y'], [140, 0, 'P']] },
        { layer: 2, shape: 'disc', x: 160, y: 230, r: 122, hole: 40, tint: 'P', bolts: [[0, -85, 'T'], [72, 62, 'P'], [-72, 62, 'B']] },
        { layer: 2, shape: 'disc', x: 440, y: 230, r: 122, hole: 40, tint: 'T', bolts: [[0, 85, 'G'], [-72, -62, 'G'], [72, -62, 'B']] },
        { layer: 3, shape: 'rect', x: 160, y: 230, w: 76, h: 420, tint: 'Y', bolts: [[0, -20, 'O'], [0, 70, 'R'], [0, 115, 'Y']] },
        { layer: 3, shape: 'rect', x: 440, y: 230, w: 76, h: 420, tint: 'B', bolts: [[0, 20, 'P'], [0, -70, 'Y'], [0, -115, 'R']] },
        { layer: 4, shape: 'rect', x: 300, y: 230, w: 360, h: 84, tint: 'G', bolts: [[-90, 0, 'G'], [-45, 0, 'Y'], [45, 0, 'P'], [90, 0, 'O']] },
        { layer: 4, shape: 'disc', x: 300, y: 375, r: 75, tint: 'R', bolts: [[-42, -28, 'B'], [0, -50, 'R'], [42, -28, 'G']] },
      ],
    },
  ];

  /* ===== 2. 저장소 ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 무시 */ } },
  };

  /* ===== 3. 판의 기하 계산 (DOM 비의존) ===== */
  const Geometry = {
    rotate(x, y, degrees) {
      const a = (degrees * Math.PI) / 180;
      return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
    },
    covers(plate, point) {
      const dx = point.x - plate.x;
      const dy = point.y - plate.y;
      if (plate.shape === 'disc') {
        const d = Math.hypot(dx, dy);
        return d < plate.r && d >= (plate.hole || 0);
      }
      const local = Geometry.rotate(dx, dy, -(plate.angle || 0));
      return Math.abs(local.x) < plate.w / 2 && Math.abs(local.y) < plate.h / 2;
    },
    // 스테이지 데이터를 전역 좌표 볼트 목록과 '이 볼트를 가리는 판' 목록으로 변환
    build(stage) {
      const plates = stage.plates.slice().sort((a, b) => a.layer - b.layer);
      const bolts = plates.flatMap((plate, p) => plate.bolts.map(([bx, by, color]) => {
        const offset = Geometry.rotate(bx, by, plate.angle || 0);
        return { plate: p, color, x: plate.x + offset.x, y: plate.y + offset.y };
      }));
      bolts.forEach((bolt, id) => {
        bolt.id = id;
        bolt.coveredBy = plates.flatMap((plate, p) => (
          plate.layer > plates[bolt.plate].layer && Geometry.covers(plate, bolt) ? [p] : []));
      });
      return { plates, bolts, queue: [...stage.queue] };
    },
  };

  /* ===== 4. 규칙 (DOM 비의존, 불변 갱신) ===== */
  const Rules = {
    create(level) {
      return {
        level,
        removed: level.bolts.map(() => false),
        left: level.plates.map((p) => p.bolts.length), // 판마다 남은 볼트 수
        boxes: level.queue.slice(0, CONFIG.activeBoxes).map((color) => ({ color, count: 0 })),
        buffer: [],
        next: CONFIG.activeBoxes,
      };
    },
    blockers: (game, bolt) => bolt.coveredBy.filter((p) => game.left[p] > 0),
    isOpen: (game, bolt) => !game.removed[bolt.id] && !Rules.blockers(game, bolt).length,
    isCleared: (game) => game.removed.every(Boolean),
    isJammed: (game) => game.buffer.length >= CONFIG.bufferSize,

    // 볼트를 풀고 { frames, slot }을 돌려준다. frames는 화면이 차례로 보여 줄 상태들이며 마지막이 확정 상태.
    unscrew(game, bolt) {
      let now = {
        ...game,
        removed: game.removed.map((r, i) => r || i === bolt.id),
        left: game.left.map((n, p) => (p === bolt.plate ? n - 1 : n)),
      };
      const target = now.boxes.findIndex((box) => box && box.color === bolt.color);
      let slot;
      if (target >= 0) {
        slot = { box: target, index: now.boxes[target].count };
        now.boxes = now.boxes.map((box, i) => (i === target ? { ...box, count: box.count + 1 } : box));
      } else {
        slot = { box: -1, index: now.buffer.length };
        now.buffer = [...now.buffer, bolt.color];
      }
      const frames = [now];
      let full;
      while ((full = now.boxes.findIndex((box) => box && box.count === CONFIG.boxSize)) >= 0) {
        now = Rules.swapBox(now, full);
        frames.push(now);
      }
      return { frames, slot };
    },
    // 가득 찬 상자를 다음 색으로 바꾸고, 임시 칸의 같은 색 볼트를 끌어온다.
    swapBox(game, index) {
      const color = game.level.queue[game.next];
      let count = 0;
      const buffer = game.buffer.filter((c) => {
        if (c !== color || count === CONFIG.boxSize) return true;
        count += 1;
        return false;
      });
      const boxes = game.boxes.map((box, i) => (i === index ? (color ? { color, count } : null) : box));
      return { ...game, boxes, buffer, next: game.next + 1 };
    },
  };

  /* ===== 5. 풀이 검증기: 완주 가능한 볼트 순서를 반환, 없으면 null ===== */
  const Solver = {
    findSolution(level) {
      const seen = new Set();
      const path = [];
      const keyOf = (g) => [
        g.removed.map(Number).join(''),
        g.boxes.map((b) => (b ? b.color + b.count : '-')).join(''),
        g.buffer.slice().sort().join(''),
      ].join('|');
      const matches = (g, bolt) => Number(g.boxes.some((b) => b && b.color === bolt.color));
      const visit = (game) => {
        if (Rules.isCleared(game)) return true;
        const key = keyOf(game);
        if (Rules.isJammed(game) || seen.has(key) || seen.size > CONFIG.solverLimit) return false;
        seen.add(key);
        const open = level.bolts.filter((b) => Rules.isOpen(game, b)).sort((a, b) => matches(game, b) - matches(game, a));
        for (const bolt of open) {
          path.push(bolt.id);
          if (visit(Rules.unscrew(game, bolt).frames.at(-1))) return true;
          path.pop();
        }
        return false;
      };
      return visit(Rules.create(level)) ? path : null;
    },
  };

  /* ===== 6. 오디오 ===== */
  const Sound = (() => {
    let ctx = null;
    let muted = Store.load(KEYS.muted) === '1';
    function unlock() {
      if (muted) return;
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    function tone(type, from, to, dur, vol, delay = 0) {
      if (muted || !ctx) return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + dur);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    }
    const chord = (notes, gap) => notes.forEach((f, i) => tone('triangle', f, f * 1.01, 0.16, 0.13, i * gap));
    return {
      unlock,
      isMuted: () => muted,
      setMuted(value) {
        muted = value;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (muted && ctx) ctx.suspend().catch(() => {});
        else unlock();
      },
      unscrew: () => [0, 0.05, 0.1].forEach((d, i) => tone('square', 300 + i * 90, 380 + i * 90, 0.04, 0.04, d)),
      blocked: () => tone('square', 120, 85, 0.09, 0.05),
      box: () => chord([523, 784], 0.07),
      drop: () => tone('sawtooth', 210, 55, 0.35, 0.08),
      clear: () => chord([392, 494, 587, 784], 0.09),
      over: () => tone('sawtooth', 240, 70, 0.4, 0.12),
    };
  })();

  /* ===== 7. 상태 ===== */
  const state = {
    status: 'ready',      // ready | playing | paused | cleared | over
    stage: 0,
    game: null,
    best: Math.min(STAGES.length, Math.max(0, parseInt(Store.load(KEYS.best), 10) || 0)),
  };
  let run = 0;                        // 스테이지를 새로 열 때마다 증가. 이전 판의 애니메이션을 무효화한다.
  let playback = Promise.resolve();   // 규칙은 즉시 확정하고 화면 재생만 순서대로 이어 붙인다.

  /* ===== 8. 렌더링 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $('board'), wrap: $('boardWrap'), stages: $('stages'),
    boxes: $('boxes'), next: $('next'), buffer: $('buffer'),
    bolts: $('bolts'), plates: $('plates'), best: $('best'),
    restart: $('restartBtn'), pause: $('pauseBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };
  let plateEls = [];
  let boltEls = [];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

  function svg(tag, attrs, parent) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.appendChild(el);
    return el;
  }
  function html(tag, className, parent, text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  }

  function drawBolt(color, parent) {
    const { fill, mark, groove } = PALETTE[color];
    const r = CONFIG.boltRadius;
    svg('circle', { r: r - 1.5, fill: PAPER, stroke: INK, 'stroke-width': 2.5 }, parent);
    svg('circle', { r: r - 4.5, fill }, parent);
    svg('path', { d: groove, fill: 'none', stroke: mark, 'stroke-width': 3.2 }, parent);
  }
  function boltIcon(color) {
    const r = CONFIG.boltRadius;
    const icon = svg('svg', { viewBox: `${-r} ${-r} ${r * 2} ${r * 2}`, 'aria-hidden': 'true' });
    drawBolt(color, icon);
    return icon;
  }

  function platePath(plate) {
    if (plate.shape === 'rect') {
      const [x, y, r] = [plate.w / 2, plate.h / 2, 12];
      return `M${-x + r} ${-y}H${x - r}L${x} ${-y + r}V${y - r}L${x - r} ${y}H${-x + r}L${-x} ${y - r}V${-y + r}Z`;
    }
    const circle = (r) => `M${-r} 0A${r} ${r} 0 1 0 ${r} 0A${r} ${r} 0 1 0 ${-r} 0Z`;
    return circle(plate.r) + (plate.hole ? circle(plate.hole) : '');
  }

  function drawPlate(plate) {
    const g = svg('g', { class: 'plate' }, ui.board);
    const d = platePath(plate);
    const pose = `translate(${plate.x} ${plate.y}) rotate(${plate.angle || 0})`;
    svg('path', { d, transform: `translate(5 5) ${pose}`, fill: INK, 'fill-opacity': 0.28, 'fill-rule': 'evenodd' }, g);
    svg('path', {
      d, transform: pose, fill: PALETTE[plate.tint].tint, 'fill-opacity': 0.86, 'fill-rule': 'evenodd',
      stroke: INK, 'stroke-width': 2.5,
    }, g);
    return g;
  }

  function buildBoard() {
    const { w, h } = CONFIG.view;
    const gap = CONFIG.pegGap;
    const { plates, bolts } = state.game.level;
    ui.board.replaceChildren();
    ui.board.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const pattern = svg('pattern', { id: 'pegs', width: gap, height: gap, patternUnits: 'userSpaceOnUse' }, svg('defs', {}, ui.board));
    svg('circle', { cx: gap / 2, cy: gap / 2, r: 2.2, fill: '#c9bea6' }, pattern);
    svg('rect', { width: w, height: h, fill: 'url(#pegs)' }, ui.board);
    plateEls = [];
    boltEls = [];
    plates.forEach((plate, p) => {
      plateEls.push(drawPlate(plate));
      bolts.filter((b) => b.plate === p).forEach((bolt) => {
        const g = svg('g', { class: 'bolt', role: 'button', 'data-bolt': bolt.id, transform: `translate(${bolt.x} ${bolt.y})` }, ui.board);
        svg('circle', { class: 'focus-ring', r: CONFIG.boltRadius + 3, fill: 'none', stroke: INK, 'stroke-width': 3 }, g);
        drawBolt(bolt.color, g);
        boltEls.push(g);
      });
    });
  }

  function refreshBolts() {
    const { game } = state;
    game.level.bolts.forEach((bolt, i) => {
      const open = Rules.isOpen(game, bolt);
      const el = boltEls[i];
      el.classList.toggle('open', open);
      if (open) el.setAttribute('tabindex', '0'); else el.removeAttribute('tabindex');
      el.setAttribute('aria-disabled', String(!open));
      el.setAttribute('aria-label', `${PALETTE[bolt.color].name} 볼트${open ? '' : ' (가려짐)'}`);
    });
  }

  function renderTray(game) {
    ui.boxes.replaceChildren();
    game.boxes.forEach((box) => {
      const el = html('div', box ? 'box' : 'box empty', ui.boxes);
      html('span', 'box-name', el, box ? PALETTE[box.color].name : '완료');
      const sockets = html('div', 'sockets', el);
      for (let i = 0; i < CONFIG.boxSize; i++) {
        const socket = html('span', 'socket', sockets);
        if (box && i < box.count) socket.appendChild(boltIcon(box.color));
      }
      if (box) {
        el.style.setProperty('--box-color', PALETTE[box.color].fill);
        el.style.setProperty('--box-text', PALETTE[box.color].mark);
      }
    });
    const upcoming = game.level.queue[game.next];
    ui.next.replaceChildren();
    html('span', '', ui.next, '다음');
    if (upcoming) ui.next.appendChild(boltIcon(upcoming));
    html('span', '', ui.next, `남은 ${Math.max(0, game.level.queue.length - game.next)}`);
    ui.buffer.replaceChildren();
    for (let i = 0; i < CONFIG.bufferSize; i++) {
      const socket = html('span', 'socket', ui.buffer);
      if (game.buffer[i]) socket.appendChild(boltIcon(game.buffer[i]));
    }
    ui.buffer.parentElement.classList.toggle('danger', game.buffer.length >= CONFIG.bufferWarning);
  }

  function renderHud() {
    const { game, status } = state;
    ui.bolts.textContent = String(game.removed.filter((r) => !r).length);
    ui.plates.textContent = String(game.left.filter((n) => n > 0).length);
    ui.best.textContent = `${state.best}/${STAGES.length}`;
    ui.pause.disabled = status !== 'playing' && status !== 'paused';
    ui.pause.textContent = status === 'paused' ? '계속하기' : '일시정지';
    [...ui.stages.children].forEach((btn, i) => {
      btn.disabled = i > state.best;
      btn.setAttribute('aria-current', String(i === state.stage));
    });
  }

  function flyBolt(bolt, slot) {
    const socket = slot.box < 0
      ? ui.buffer.children[slot.index]
      : ui.boxes.children[slot.box].querySelectorAll('.socket')[slot.index];
    const from = boltEls[bolt.id].getBoundingClientRect();
    const to = socket.getBoundingClientRect();
    boltEls[bolt.id].remove();
    if (reducedMotion.matches || !ui.overlay.hidden) return Promise.resolve();
    const ghost = html('div', 'flying', document.body);
    ghost.appendChild(boltIcon(bolt.color));
    Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
    const start = `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px)`;
    ghost.animate(
      [{ transform: `${start} rotate(0deg)` }, { transform: `${start} scale(1.25) rotate(-180deg)`, offset: 0.35 }, { transform: 'none' }],
      { duration: CONFIG.time.fly, easing: 'ease-in-out' },
    );
    return wait(CONFIG.time.fly).then(() => ghost.remove());
  }

  function dropPlate(p) {
    const el = plateEls[p];
    if (reducedMotion.matches) { el.remove(); return; }
    Sound.drop();
    el.style.transformOrigin = `${state.game.level.plates[p].x}px ${state.game.level.plates[p].y}px`;
    el.style.pointerEvents = 'none';
    const tilt = p % 2 ? 14 : -14;
    el.animate(
      [{ transform: 'none' }, { transform: `translateY(-10px) rotate(${tilt / 4}deg)`, offset: 0.2 }, { transform: `translateY(${CONFIG.view.h * 1.3}px) rotate(${tilt}deg)` }],
      { duration: CONFIG.time.drop, easing: 'ease-in', fill: 'forwards' },
    );
    setTimeout(() => el.remove(), CONFIG.time.drop);
  }

  function shakePlate(p) {
    plateEls[p].animate(
      [0, -4, 4, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: CONFIG.time.shake },
    );
  }

  const OVERLAYS = {
    ready: () => ({
      title: 'Bolt Unwind',
      text: '위에 덮인 판이 없는 볼트만 풀 수 있습니다.\n같은 색 3개를 모아 상자를 채우고, 모든 판을 떨어뜨리세요.',
      button: '시작',
      hint: '상자에 없는 색은 임시 칸으로 갑니다. 5칸이 모두 차면 끝!',
    }),
    paused: () => ({ title: '일시정지', text: '쉬는 동안 판은 가려 둡니다.', button: '계속하기', hint: 'Esc 또는 P로 계속, R로 다시 시작' }),
    over: () => ({
      title: '임시 칸이 가득 찼어요',
      text: `볼트 ${state.game.removed.filter((r) => !r).length}개가 남았습니다. 다음 상자 색을 보고 푸는 순서를 바꿔 보세요.`,
      button: '다시 도전',
      hint: 'Enter 또는 R로 이 단계 다시 시작',
    }),
    cleared: () => {
      const last = state.stage === STAGES.length - 1;
      return {
        title: last ? '모든 단계 완료' : `${state.stage + 1}단계 해체 완료`,
        text: `볼트 ${state.game.removed.length}개를 모두 풀었습니다.`,
        button: last ? '1단계부터' : '다음 단계',
        hint: 'Enter로 진행, R로 이 단계 다시 도전',
      };
    },
  };

  function showOverlay(kind) {
    const view = kind && OVERLAYS[kind]();
    ui.overlay.hidden = !view;
    ui.wrap.classList.toggle('covered', !!view);
    if (!view) return;
    ui.title.textContent = view.title;
    ui.text.textContent = view.text;
    ui.button.textContent = view.button;
    ui.hint.textContent = view.hint;
    ui.button.focus({ preventScroll: true });
  }

  /* ===== 9. 게임 진행 ===== */
  function loadStage(index, status = 'playing') {
    run += 1;
    playback = Promise.resolve();
    document.querySelectorAll('.flying').forEach((el) => el.remove());
    const level = Geometry.build(STAGES[index]);
    if (!Solver.findSolution(level)) console.error(`Bolt Unwind: ${index + 1}단계는 풀 수 없습니다.`);
    state.stage = index;
    state.game = Rules.create(level);
    state.status = status;
    buildBoard();
    refreshBolts();
    renderTray(state.game);
    renderHud();
    showOverlay(status === 'playing' ? null : status);
  }

  function tryUnscrew(bolt) {
    const { game } = state;
    if (state.status !== 'playing' || game.removed[bolt.id]) return;
    const blockers = Rules.blockers(game, bolt);
    if (blockers.length) {
      Sound.blocked();
      shakePlate(blockers.at(-1));
      return;
    }
    const { frames, slot } = Rules.unscrew(game, bolt);
    state.game = frames.at(-1);
    if (Rules.isCleared(state.game)) {
      state.status = 'cleared';
      if (state.stage + 1 > state.best) {
        state.best = state.stage + 1;
        Store.save(KEYS.best, state.best);
      }
    } else if (Rules.isJammed(state.game)) state.status = 'over';
    refreshBolts();
    renderHud();
    const result = state.status === 'playing' ? null : state.status;
    const dropped = state.game.left[bolt.plate] === 0 ? bolt.plate : -1;
    const id = run;
    playback = playback.then(() => play(id, bolt, slot, frames, dropped, result));
  }

  async function play(id, bolt, slot, frames, dropped, result) {
    if (id !== run) return;
    Sound.unscrew();
    const flight = flyBolt(bolt, slot);
    if (dropped >= 0) dropPlate(dropped);
    await flight;
    if (id !== run) return;
    renderTray(frames[0]);
    for (const frame of frames.slice(1)) {
      Sound.box();
      await wait(CONFIG.time.boxClear);
      if (id !== run) return;
      renderTray(frame);
    }
    if (!result) return;
    await wait(CONFIG.time.result);
    if (id !== run) return;
    Sound[result === 'cleared' ? 'clear' : 'over']();
    showOverlay(result);
  }

  function togglePause() {
    if (state.status === 'playing') state.status = 'paused';
    else if (state.status === 'paused') state.status = 'playing';
    else return;
    renderHud();
    showOverlay(state.status === 'paused' ? 'paused' : null);
  }

  function proceed() {
    if (state.status === 'ready') { state.status = 'playing'; renderHud(); showOverlay(null); } else if (state.status === 'paused') togglePause();
    else if (state.status === 'over') loadStage(state.stage);
    else if (state.status === 'cleared') loadStage((state.stage + 1) % STAGES.length);
  }

  function renderMute() {
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  function toggleMute() {
    Sound.setMuted(!Sound.isMuted());
    renderMute();
  }

  /* ===== 10. 입력 ===== */
  // 가려진 볼트는 판 아래에 있어 이벤트를 받지 못하므로 좌표로 가장 가까운 볼트를 찾는다.
  ui.board.addEventListener('click', (e) => {
    Sound.unlock();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ui.board.getScreenCTM().inverse());
    const { game } = state;
    let nearest = null;
    let distance = CONFIG.hitRadius;
    game.level.bolts.forEach((bolt) => {
      const d = Math.hypot(bolt.x - p.x, bolt.y - p.y);
      if (!game.removed[bolt.id] && d <= distance) { nearest = bolt; distance = d; }
    });
    if (nearest) tryUnscrew(nearest);
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    Sound.unlock();
    const focused = boltEls.indexOf(e.target);
    if (focused >= 0 && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      tryUnscrew(state.game.level.bolts[focused]);
    } else if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR') loadStage(state.stage);
    else if (e.code === 'Enter' && !ui.overlay.hidden && !e.target.closest('button, a')) proceed();
  });

  const autoPause = () => { if (state.status === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(el, fn) {
    el.addEventListener('click', () => { el.blur(); Sound.unlock(); fn(); });
  }
  STAGES.forEach((_, i) => {
    const btn = html('button', '', ui.stages, String(i + 1));
    btn.type = 'button';
    btn.setAttribute('aria-label', `${i + 1}단계`);
    bindClick(btn, () => loadStage(i));
  });
  bindClick(ui.button, proceed);
  bindClick(ui.restart, () => loadStage(state.stage));
  bindClick(ui.pause, togglePause);
  bindClick(ui.mute, toggleMute);

  renderMute();
  loadStage(Math.min(state.best, STAGES.length - 1), 'ready');
})();
