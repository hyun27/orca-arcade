/* Bus Dispatch - 승객 색상 대기열 배차 퍼즐. 외부 의존성 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const CONFIG = {
    bays: 4,
    seatsPerCell: 2,          // 2칸 버스 = 4석, 3칸 버스 = 6석
    seedBase: 0xb05,
    candidates: 24,           // 스테이지마다 비교할 후보 배치 수
    rollouts: 60,             // 후보 난이도(무작위 플레이 승률) 측정 횟수
    placementSamples: 30,     // 버스 1대당 비교할 주차 위치 수
    driveSpeed: 1.5,          // 이동 연출 속도(px/ms)
    boardMs: 85,
    resultDelayMs: 420,
  };

  // SVG viewBox(520x620) 좌표
  const LAYOUT = {
    width: 520,
    height: 620,
    cell: 48,
    busThickness: 36,
    busInset: 8,
    queue: { height: 100, x: 70, y: [32, 74], gap: 32.5, perRow: 14 },
    bay: { x: 14, y: 110, width: 117, height: 76, gap: 8, busScale: 0.72 },
    roadTop: 100,
    laneTop: 212,
    laneBottom: 603,
    laneSide: 22,
    lotTop: 236,
    lotBottom: 580,
  };

  const KEYS = { best: 'orcaArcade.busDispatch.best', mute: 'orcaArcade.muted' };

  // mark: 색 구분이 어려운 사용자를 위한 보조 도형(24x24 path)과 도형 색.
  // 버스와 함께 회전하므로 진행 방향으로 오해할 삼각형류는 쓰지 않는다.
  const INK = '#141414';
  const CARD = '#fffdf8';
  const PALETTE = [
    { name: '빨강', fill: '#d93b2b', markFill: CARD, mark: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18Z' },
    { name: '파랑', fill: '#1d4ed8', markFill: CARD, mark: 'M4 4h16v16H4Z' },
    { name: '노랑', fill: '#f5b82e', markFill: INK, mark: 'M12 1a11 11 0 1 0 0 22a11 11 0 0 0 0-22ZM12 7a5 5 0 1 1 0 10a5 5 0 0 1 0-10Z' },
    { name: '초록', fill: '#166534', markFill: CARD, mark: 'M12 1L22 12L12 23L2 12Z' },
    { name: '보라', fill: '#6d28d9', markFill: CARD, mark: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z' },
    { name: '청록', fill: '#0e9aa7', markFill: INK, mark: 'M2 5h20v5H2ZM2 14h20v5H2Z' },
    { name: '주황', fill: '#ee7d22', markFill: INK, mark: 'M12 1l3 7.500 8 .5-6.200 5.200 2 7.800L12 17.700 5.200 22l2-7.800L1 9l8-.5Z' },
  ];

  const DIRECTIONS = {
    right: { dc: 1, dr: 0, angle: 0, name: '오른쪽' },
    down: { dc: 0, dr: 1, angle: 90, name: '아래쪽' },
    left: { dc: -1, dr: 0, angle: 180, name: '왼쪽' },
    up: { dc: 0, dr: -1, angle: 270, name: '위쪽' },
  };

  /**
   * 스테이지 규격. winRate는 "아무 버스나 누를 때의 승률" 목표치로, 낮을수록 어렵다.
   * tension은 정답 경로가 동시에 쓰는 승차장 수, chunk는 같은 색이 연달아 서는 최대 인원.
   * 마지막 규격 이후 스테이지는 같은 규격에 다른 시드를 써서 계속 이어진다.
   */
  const LEVELS = [
    { cols: 5, rows: 4, buses: 4, colors: 3, long: 0, tension: 2, chunk: 4, winRate: 1 },
    { cols: 6, rows: 5, buses: 6, colors: 4, long: 0.2, tension: 3, chunk: 4, winRate: 0.7 },
    { cols: 6, rows: 5, buses: 8, colors: 5, long: 0.25, tension: 3, chunk: 4, winRate: 0.45 },
    { cols: 7, rows: 6, buses: 10, colors: 5, long: 0.3, tension: 3, chunk: 3, winRate: 0.3 },
    { cols: 7, rows: 6, buses: 11, colors: 6, long: 0.3, tension: 4, chunk: 3, winRate: 0.18 },
    { cols: 8, rows: 6, buses: 13, colors: 6, long: 0.3, tension: 4, chunk: 3, winRate: 0.1 },
    { cols: 8, rows: 7, buses: 15, colors: 7, long: 0.3, tension: 4, chunk: 3, winRate: 0.05 },
    { cols: 9, rows: 7, buses: 17, colors: 7, long: 0.35, tension: 4, chunk: 2, winRate: 0.02 },
  ];

  const TEXT = {
    intro: '버스를 눌러 승차장으로 보내세요. 앞길이 막힌 버스는 나갈 수 없습니다. 줄 맨 앞 승객과 같은 색 버스가 있어야 탑승이 시작됩니다.',
    enter: 'Enter 키로도 시작할 수 있습니다',
  };

  // ---------- 저장소 ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경은 무시 */ } }

  // ---------- 규칙(순수 함수) ----------
  // stage: { cols, rows, buses: [{ id, color, dir, length, seats, col, row }], queue: [color] }
  // situation: { parked: [bool], bays: [null | { id, boarded, order }], position, arrivals }
  const isHorizontal = (bus) => DIRECTIONS[bus.dir].dr === 0;

  function busCells(bus) {
    return Array.from({ length: bus.length }, (_, i) => (isHorizontal(bus)
      ? { col: bus.col + i, row: bus.row } : { col: bus.col, row: bus.row + i }));
  }

  function exitCells(bus, grid) {
    const { dc, dr } = DIRECTIONS[bus.dir];
    const reach = bus.length - 1;
    let col = bus.col + (dc > 0 ? reach : 0) + dc;
    let row = bus.row + (dr > 0 ? reach : 0) + dr;
    const cells = [];
    for (; col >= 0 && row >= 0 && col < grid.cols && row < grid.rows; col += dc, row += dr) cells.push({ col, row });
    return cells;
  }

  const overlaps = (a, b) => a.some((p) => b.some((q) => p.col === q.col && p.row === q.row));

  /** 앞길을 막고 있는 가장 가까운 버스 id. 없으면 -1. */
  function findBlocker(stage, situation, id) {
    for (const cell of exitCells(stage.buses[id], stage)) {
      const blocker = stage.buses.find((bus) => situation.parked[bus.id] && overlaps([cell], busCells(bus)));
      if (blocker) return blocker.id;
    }
    return -1;
  }

  const createSituation = (stage) => ({
    parked: stage.buses.map(() => true), bays: new Array(CONFIG.bays).fill(null), position: 0, arrivals: 0,
  });
  const cloneSituation = (s) => ({
    ...s, parked: s.parked.slice(), bays: s.bays.map((bay) => bay && { ...bay }),
  });

  /** 버스를 승차장에 넣고 탑승·출발까지 처리한 뒤, 연출용 사건 목록을 돌려준다. */
  function dispatchBus(stage, situation, id) {
    const slot = situation.bays.indexOf(null);
    situation.parked[id] = false;
    situation.bays[slot] = { id, boarded: 0, order: situation.arrivals };
    situation.arrivals += 1;
    const events = [{ type: 'arrive', id, slot }];
    while (situation.position < stage.queue.length) {
      const color = stage.queue[situation.position];
      const bay = situation.bays
        .filter((entry) => entry && stage.buses[entry.id].color === color)
        .sort((a, b) => a.order - b.order)[0];
      if (!bay) break;
      const baySlot = situation.bays.indexOf(bay);
      bay.boarded += 1;
      situation.position += 1;
      events.push({ type: 'board', id: bay.id, slot: baySlot, boarded: bay.boarded, position: situation.position });
      if (bay.boarded === stage.buses[bay.id].seats) {
        situation.bays[baySlot] = null;
        events.push({ type: 'leave', id: bay.id, slot: baySlot });
      }
    }
    return events;
  }

  const isCleared = (stage, situation) => situation.position === stage.queue.length;
  const isGridlock = (stage, situation) => !isCleared(stage, situation) && situation.bays.every(Boolean);
  const movableBuses = (stage, situation) => stage.buses
    .filter((bus) => situation.parked[bus.id] && findBlocker(stage, situation, bus.id) < 0)
    .map((bus) => bus.id);

  // ---------- 스테이지 생성·검증 ----------
  function createRng(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const randomInt = (rng, limit) => Math.floor(rng() * limit);

  function shuffled(items, rng) {
    const list = items.slice();
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = randomInt(rng, i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /**
   * 출차 순서의 역순으로 주차한다. 새 버스는 이미 놓인 버스에 막히지 않으므로
   * 배치 역순이 항상 유효한 출차 순서가 된다. 기존 버스를 막는 위치일수록 우선한다.
   */
  function parkBuses(spec, rng) {
    const buses = [];
    const names = Object.keys(DIRECTIONS);
    for (let n = 0; n < spec.buses; n += 1) {
      const length = rng() < spec.long ? 3 : 2;
      let best = null;
      for (let i = 0; i < CONFIG.placementSamples; i += 1) {
        const bus = { id: n, dir: names[randomInt(rng, names.length)], length, seats: length * CONFIG.seatsPerCell };
        const horizontal = isHorizontal(bus);
        bus.col = randomInt(rng, spec.cols - (horizontal ? length - 1 : 0));
        bus.row = randomInt(rng, spec.rows - (horizontal ? 0 : length - 1));
        const footprint = busCells(bus).concat(exitCells(bus, spec));
        if (buses.some((other) => overlaps(footprint, busCells(other)))) continue;
        const blocked = buses.filter((other) => overlaps(busCells(bus), exitCells(other, spec))).length;
        const score = blocked + rng();
        if (!best || score > best.score) best = { score, bus };
      }
      if (!best) return null;
      buses.push(best.bus);
    }
    return buses;
  }

  /** 정답 출차 순서를 따라가며, 열려 있는 버스의 색으로 승객 줄을 만든다. */
  function buildQueue(buses, order, spec, rng) {
    const pending = order.slice();
    const queue = [];
    let open = [];
    while (pending.length || open.length) {
      if (pending.length && open.length < spec.tension) {
        const bus = buses[pending.shift()];
        open.push({ color: bus.color, left: bus.seats });
        continue;
      }
      const target = open[randomInt(rng, open.length)];
      const group = 1 + randomInt(rng, Math.min(target.left, spec.chunk));
      for (let i = 0; i < group; i += 1) queue.push(target.color);
      target.left -= group;
      open = open.filter((bus) => bus.left > 0);
    }
    return queue;
  }

  /** 실제 게임 규칙으로 정답 순서를 재생해 풀이 가능성을 확인한다. */
  function verifyOrder(stage, order) {
    const situation = createSituation(stage);
    for (const id of order) {
      if (isGridlock(stage, situation) || findBlocker(stage, situation, id) >= 0) return false;
      dispatchBus(stage, situation, id);
    }
    return isCleared(stage, situation);
  }

  function measureWinRate(stage, rng) {
    let wins = 0;
    for (let i = 0; i < CONFIG.rollouts; i += 1) {
      const situation = createSituation(stage);
      while (!isCleared(stage, situation) && !isGridlock(stage, situation)) {
        const choices = movableBuses(stage, situation);
        dispatchBus(stage, situation, choices[randomInt(rng, choices.length)]);
      }
      if (isCleared(stage, situation)) wins += 1;
    }
    return wins / CONFIG.rollouts;
  }

  function createCandidate(spec, rng) {
    const buses = parkBuses(spec, rng);
    if (!buses) return null;
    const colors = shuffled(PALETTE.map((_, i) => i), rng).slice(0, spec.colors);
    const deck = shuffled(buses.map((_, i) => colors[i % colors.length]), rng);
    buses.forEach((bus) => { bus.color = deck[bus.id]; });
    const order = buses.map((bus) => bus.id).reverse();
    const stage = { cols: spec.cols, rows: spec.rows, buses, queue: buildQueue(buses, order, spec, rng) };
    if (!verifyOrder(stage, order)) return null;
    return { stage, order, winRate: measureWinRate(stage, rng) };
  }

  /** 같은 번호면 항상 같은 스테이지. 검증된 후보 중 목표 난이도에 가장 가까운 것을 쓴다. */
  function generateStage(number) {
    const spec = LEVELS[Math.min(number, LEVELS.length) - 1];
    const rng = createRng(CONFIG.seedBase + number * 7919);
    let best = null;
    for (let i = 0; i < CONFIG.candidates || !best; i += 1) {
      const candidate = createCandidate(spec, rng);
      if (!candidate) continue;
      candidate.gap = Math.abs(candidate.winRate - spec.winRate);
      if (!best || candidate.gap < best.gap) best = candidate;
    }
    return best;
  }

  // ---------- 오디오 ----------
  let audio = null;
  let muted = load(KEYS.mute) === '1';

  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function tone(type, from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }

  const sfx = {
    drive: () => tone('sawtooth', 90, 170, 0.28, 0.05),
    blocked: () => { tone('square', 233, 220, 0.09, 0.05); tone('square', 233, 220, 0.12, 0.05, 0.12); },
    board: (count) => tone('triangle', 420 + count * 55, 520 + count * 55, 0.06, 0.09),
    leave: () => { tone('sine', 660, 880, 0.12, 0.1); tone('sawtooth', 130, 210, 0.3, 0.04, 0.05); },
    undo: () => tone('triangle', 500, 320, 0.1, 0.08),
    clear: () => [523, 659, 784, 1047].forEach((hz, i) => tone('triangle', hz, hz, 0.22, 0.1, i * 0.09)),
    gridlock: () => [330, 262, 196].forEach((hz, i) => tone('square', hz, hz * 0.96, 0.2, 0.05, i * 0.16)),
  };

  // ---------- 상태 ----------
  const $ = (id) => document.getElementById(id);
  const ui = {
    stage: $('stage'), best: $('best'), waiting: $('waiting'),
    pause: $('pauseBtn'), mute: $('muteBtn'), undo: $('undoBtn'), restart: $('restartBtn'),
    board: $('board'), overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'),
    button: $('overlayBtn'), alt: $('overlayAltBtn'), hint: $('overlayHint'),
  };

  const state = {
    mode: 'start',          // start | playing | paused | ending | cleared | gridlock
    number: 1,
    best: Math.max(1, parseInt(load(KEYS.best), 10) || 1),
    stage: null,
    situation: null,
    history: [],
  };

  // ---------- 렌더링 ----------
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const view = { run: 0, busy: false, buses: new Map(), passengers: new Map(), animations: new Set() };

  function svg(tag, attributes, parent, text) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, String(value)));
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  const pose = (x, y, angle = 0, scale = 1) => `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})`;

  function lotOrigin() {
    const { cols, rows } = state.stage;
    return {
      x: (LAYOUT.width - cols * LAYOUT.cell) / 2,
      y: (LAYOUT.lotTop + LAYOUT.lotBottom - rows * LAYOUT.cell) / 2,
    };
  }

  function parkedSpot(bus) {
    const origin = lotOrigin();
    const horizontal = isHorizontal(bus);
    return {
      x: origin.x + (bus.col + (horizontal ? bus.length : 1) / 2) * LAYOUT.cell,
      y: origin.y + (bus.row + (horizontal ? 1 : bus.length) / 2) * LAYOUT.cell,
      angle: DIRECTIONS[bus.dir].angle,
      scale: 1,
    };
  }

  const bayLeft = (slot) => LAYOUT.bay.x + slot * (LAYOUT.bay.width + LAYOUT.bay.gap);
  const baySpot = (slot) => ({
    x: bayLeft(slot) + LAYOUT.bay.width / 2, y: LAYOUT.bay.y + 28, angle: 0, scale: LAYOUT.bay.busScale,
  });

  /** 줄은 ㄹ자로 접힌다: 첫 줄은 왼→오, 둘째 줄은 오→왼. */
  function queueSpot(offset) {
    const { x, y, gap, perRow } = LAYOUT.queue;
    const row = Math.floor(offset / perRow);
    const column = offset % perRow;
    return { x: x + gap * (row % 2 ? perRow - 1 - column : column), y: y[row] };
  }

  function drawMark(color, x, y, size, parent) {
    const scale = size / 24;
    svg('path', {
      d: PALETTE[color].mark, fill: PALETTE[color].markFill,
      transform: `translate(${x - size / 2} ${y - size / 2}) scale(${scale})`,
    }, parent);
  }

  function createBus(bus) {
    const node = svg('g', { class: 'bus', role: 'button', 'data-bus': bus.id }, view.busLayer);
    const paint = PALETTE[bus.color];
    const length = bus.length * LAYOUT.cell - LAYOUT.busInset;
    const half = length / 2;
    const side = LAYOUT.busThickness / 2;
    svg('rect', { class: 'shape', x: -half, y: -side, width: length, height: side * 2, rx: 5, fill: paint.fill }, node);
    svg('rect', { class: 'windshield', x: half - 13, y: -side + 5, width: 7, height: side * 2 - 10 }, node);
    svg('path', { class: 'arrow', d: `M${half - 27} -7l7 7l-7 7`, stroke: paint.markFill }, node);
    drawMark(bus.color, -half + 15, 0, 17, node);
    const seats = Array.from({ length: bus.seats }, (_, i) => svg('circle', {
      class: 'seat', cx: -half + 34 + Math.floor(i / 2) * 14, cy: i % 2 ? 7.5 : -7.5, r: 4.5,
    }, node));
    return { node, seats };
  }

  function createPassenger(color) {
    const node = svg('g', { class: 'passenger' }, view.queueLayer);
    const { fill } = PALETTE[color];
    svg('path', { class: 'shape', d: 'M-12 17V6a8 8 0 0 1 8-8h8a8 8 0 0 1 8 8v11Z', fill }, node);
    svg('circle', { class: 'shape', cx: 0, cy: -9, r: 7, fill: CARD }, node);
    drawMark(color, 0, 8, 12, node);
    return node;
  }

  function drawScenery() {
    const { queue, bay, width, height, cell } = LAYOUT;
    const { cols, rows } = state.stage;
    const origin = lotOrigin();
    ui.board.replaceChildren();
    view.buses.clear();
    view.passengers.clear();

    svg('rect', { class: 'curb', x: 0, y: 0, width, height: queue.height }, ui.board);
    svg('rect', { class: 'road', x: 0, y: LAYOUT.roadTop, width, height: height - LAYOUT.roadTop }, ui.board);
    svg('path', { class: 'line', d: `M0 ${LAYOUT.roadTop}H${width}` }, ui.board);
    const right = queue.x + queue.gap * (queue.perRow - 1);
    svg('path', { class: 'queue-path', d: `M${queue.x} ${queue.y[0] + 20}H${right + 18}V${queue.y[1] + 20}H${queue.x}` }, ui.board);
    svg('rect', { class: 'tag', x: 9, y: queue.y[0] - 13, width: 40, height: 26 }, ui.board);
    svg('text', { x: 29, y: queue.y[0] + 5 }, ui.board, '맨 앞');
    view.rest = svg('text', { class: 'queue-rest', x: 29, y: queue.y[1] + 6 }, ui.board);

    view.counts = state.situation.bays.map((_, slot) => {
      const x = bayLeft(slot);
      svg('rect', { class: 'bay', x, y: bay.y, width: bay.width, height: bay.height }, ui.board);
      svg('text', { class: 'bay-number', x: x + 24, y: bay.y + bay.height - 9 }, ui.board, `${slot + 1}번`);
      return svg('text', { class: 'bay-count', x: x + bay.width - 26, y: bay.y + bay.height - 9 }, ui.board);
    });

    const lane = LAYOUT.laneSide;
    svg('path', {
      class: 'lane-mark',
      d: `M${lane} ${LAYOUT.laneTop}H${width - lane}V${LAYOUT.laneBottom}H${lane}Z`,
    }, ui.board);
    svg('rect', { class: 'lot', x: origin.x, y: origin.y, width: cols * cell, height: rows * cell }, ui.board);
    for (let row = 1; row < rows; row += 1) {
      for (let col = 1; col < cols; col += 1) {
        svg('circle', { class: 'cell-dot', cx: origin.x + col * cell, cy: origin.y + row * cell, r: 1.5 }, ui.board);
      }
    }
    view.queueLayer = svg('g', {}, ui.board);
    view.busLayer = svg('g', {}, ui.board);
  }

  const place = (node, spot) => { node.style.transform = pose(spot.x, spot.y, spot.angle, spot.scale); };

  function drawQueue(position) {
    const visible = LAYOUT.queue.perRow * LAYOUT.queue.y.length;
    const { queue } = state.stage;
    view.passengers.forEach((node, index) => {
      if (index < position || index >= position + visible) { node.remove(); view.passengers.delete(index); }
    });
    for (let index = position; index < Math.min(queue.length, position + visible); index += 1) {
      if (!view.passengers.has(index)) view.passengers.set(index, createPassenger(queue[index]));
      place(view.passengers.get(index), queueSpot(index - position));
    }
    const rest = queue.length - position - visible;
    view.rest.textContent = rest > 0 ? `+${rest}` : '';
    ui.waiting.textContent = String(queue.length - position);
  }

  function drawBoarded(id, slot, boarded) {
    const { seats } = view.buses.get(id);
    seats.forEach((seat, i) => seat.classList.toggle('taken', i < boarded));
    view.counts[slot].textContent = `${boarded}/${seats.length}`;
  }

  /** 화면을 현재 상태와 정확히 일치시킨다(연출 종료·되돌리기·재시작 공용). */
  function drawAll() {
    const { stage, situation } = state;
    drawQueue(situation.position);
    view.counts.forEach((label) => { label.textContent = ''; });
    stage.buses.forEach((bus) => {
      const slot = situation.bays.findIndex((bay) => bay && bay.id === bus.id);
      const parked = situation.parked[bus.id];
      if (!parked && slot < 0) {
        if (view.buses.has(bus.id)) view.buses.get(bus.id).node.remove();
        view.buses.delete(bus.id);
        return;
      }
      if (!view.buses.has(bus.id)) view.buses.set(bus.id, createBus(bus));
      const { node, seats } = view.buses.get(bus.id);
      node.classList.toggle('parked', parked);
      node.setAttribute('tabindex', parked ? '0' : '-1');
      node.setAttribute('aria-label', `${PALETTE[bus.color].name} ${bus.seats}인승 버스, ${parked
        ? `${DIRECTIONS[bus.dir].name} 방향` : `${slot + 1}번 승차장`}`);
      place(node, parked ? parkedSpot(bus) : baySpot(slot));
      if (parked) seats.forEach((seat) => seat.classList.remove('taken'));
      else drawBoarded(bus.id, slot, situation.bays[slot].boarded);
    });
    updateHud();
  }

  function updateHud() {
    const { mode } = state;
    ui.stage.textContent = String(state.number);
    ui.best.textContent = String(state.best);
    ui.undo.disabled = !isInteractive() || !state.history.length;
    ui.restart.disabled = mode === 'start';
    ui.pause.disabled = mode !== 'playing' && mode !== 'paused';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
  }

  // ---------- 연출 ----------
  function animate(node, frames, duration, easing = 'linear') {
    if (reducedMotion.matches) return Promise.resolve();
    const animation = node.animate(frames, { duration, easing });
    view.animations.add(animation);
    return animation.finished.catch(() => {}).then(() => view.animations.delete(animation));
  }

  /** 진행 중인 연출을 즉시 끝낸다. 빠른 연속 입력을 막지 않기 위함. */
  function settle() {
    view.run += 1;
    view.busy = false;
    view.animations.forEach((animation) => animation.cancel());
    view.animations.clear();
    if (state.stage) drawAll();
  }

  function drive(node, from, stops, easing) {
    const frames = [{ ...from, at: 0 }];
    stops.forEach((stop) => {
      const last = frames[frames.length - 1];
      const dx = stop.x - last.x;
      const dy = stop.y - last.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 1) return;
      // 주행 방향으로 최단 회전한 뒤 이동
      const heading = (Math.atan2(dy, dx) * 180) / Math.PI;
      const nearest = (angle) => last.angle + ((((angle - last.angle) % 360) + 540) % 360) - 180;
      const turned = nearest(heading);
      if (Math.abs(turned - last.angle) > 1) frames.push({ ...last, angle: turned, at: last.at + 22 });
      const angle = stop.angle === undefined ? turned : turned + ((((stop.angle - turned) % 360) + 540) % 360) - 180;
      frames.push({ x: stop.x, y: stop.y, angle, scale: stop.scale || last.scale, at: frames[frames.length - 1].at + distance });
    });
    const total = frames[frames.length - 1].at;
    return animate(node, frames.map((f) => ({ transform: pose(f.x, f.y, f.angle, f.scale), offset: f.at / total })),
      total / CONFIG.driveSpeed, easing);
  }

  /** 주차 위치 → 전방 차로 → (필요하면 옆 차로) → 위 차로 → 승차장 */
  function routeToBay(bus, slot) {
    const from = parkedSpot(bus);
    const bay = baySpot(slot);
    const { laneTop, laneBottom, laneSide, width } = LAYOUT;
    const sideX = bus.dir === 'left' || (bus.dir === 'down' && from.x < width / 2) ? laneSide : width - laneSide;
    const stops = [];
    if (bus.dir === 'down') stops.push({ x: from.x, y: laneBottom }, { x: sideX, y: laneBottom });
    if (isHorizontal(bus)) stops.push({ x: sideX, y: from.y });
    stops.push(bus.dir === 'up' ? { x: from.x, y: laneTop } : { x: sideX, y: laneTop }, { x: bay.x, y: laneTop }, bay);
    return { from, stops };
  }

  const ANIMATORS = {
    arrive({ id, slot }) {
      const bus = state.stage.buses[id];
      const { node } = view.buses.get(id);
      const { from, stops } = routeToBay(bus, slot);
      node.classList.remove('parked');
      view.busLayer.appendChild(node);
      place(node, baySpot(slot));
      drawBoarded(id, slot, 0);
      sfx.drive();
      return drive(node, from, stops, 'ease-in-out');
    },
    async board({ id, slot, boarded, position }) {
      const node = view.passengers.get(position - 1);
      view.passengers.delete(position - 1);
      const front = queueSpot(0);
      const bay = baySpot(slot);
      sfx.board(boarded);
      drawQueue(position);
      await animate(node, [
        { transform: pose(front.x, front.y) }, { transform: pose(bay.x, bay.y, 0, 0.45) },
      ], CONFIG.boardMs, 'ease-in');
      node.remove();
      if (view.buses.has(id)) drawBoarded(id, slot, boarded);
    },
    async leave({ id, slot }) {
      const { node } = view.buses.get(id);
      const bay = baySpot(slot);
      sfx.leave();
      view.counts[slot].textContent = '출발!';
      await drive(node, bay, [
        { x: bay.x, y: LAYOUT.laneTop }, { x: LAYOUT.width + LAYOUT.cell * 2, y: LAYOUT.laneTop },
      ], 'ease-in');
      node.remove();
    },
  };

  async function play(events, onDone) {
    view.run += 1;
    const { run } = view;
    view.busy = true;
    for (const event of events) {
      await ANIMATORS[event.type](event);
      if (run !== view.run) return;
    }
    view.busy = false;
    drawAll();
    onDone();
  }

  function refuse(id, blockerId) {
    const bus = state.stage.buses[id];
    const spot = parkedSpot(bus);
    const { dc, dr } = DIRECTIONS[bus.dir];
    const rest = { transform: pose(spot.x, spot.y, spot.angle) };
    animate(view.buses.get(id).node, [
      rest, { transform: pose(spot.x + dc * 6, spot.y + dr * 6, spot.angle) },
      { transform: pose(spot.x - dc * 3, spot.y - dr * 3, spot.angle) }, rest,
    ], 220, 'ease-out');
    const blocker = view.buses.get(blockerId).node;
    blocker.classList.remove('blocker');
    void blocker.getBoundingClientRect();
    blocker.classList.add('blocker');
    blocker.addEventListener('animationend', () => blocker.classList.remove('blocker'), { once: true });
    sfx.blocked();
  }

  // ---------- 진행 ----------
  const isInteractive = () => state.mode === 'playing' || state.mode === 'gridlock';

  function showOverlay({ title, text, button, alt = '', hint }) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.alt.textContent = alt;
    ui.alt.hidden = !alt;
    ui.hint.textContent = hint;
  }

  function setMode(mode) {
    state.mode = mode;
    ui.overlay.hidden = mode === 'playing' || mode === 'ending';
    ui.board.inert = mode !== 'playing';
    ui.board.classList.toggle('concealed', mode === 'paused');
    updateHud();
  }

  function startStage(number) {
    if (!state.stage || number !== state.number) state.stage = generateStage(number).stage;
    state.number = number;
    if (number > state.best) { state.best = number; save(KEYS.best, number); }
    state.situation = createSituation(state.stage);
    state.history = [];
    drawScenery();
    setMode('playing');
    settle();
  }

  function togglePause() {
    if (state.mode === 'playing') {
      settle();
      setMode('paused');
      showOverlay({ title: '일시정지', text: '터미널 운행을 잠시 멈췄습니다.', button: '계속하기', hint: 'Esc 또는 P로 계속 · R로 다시 시작' });
    } else if (state.mode === 'paused') setMode('playing');
  }

  function finish(mode) {
    const { run } = view;
    if (mode === 'cleared') sfx.clear(); else sfx.gridlock();
    setTimeout(() => {
      if (run !== view.run || state.mode !== 'ending') return;
      showOverlay(mode === 'cleared' ? {
        title: `스테이지 ${state.number} 완료`,
        text: `승객 ${state.stage.queue.length}명을 버스 ${state.stage.buses.length}대로 모두 태워 보냈습니다.`,
        button: '다음 스테이지',
        hint: 'Enter로 다음 스테이지 · R로 다시 풀기',
      } : {
        title: '승차장 만석',
        text: '승차장 네 곳이 모두 찼지만 맨 앞 승객이 탈 버스가 없습니다.',
        button: '되돌리기',
        alt: '다시 시작',
        hint: 'Z로 한 대 되돌리기 · R로 다시 시작',
      });
      setMode(mode);
    }, CONFIG.resultDelayMs);
  }

  function tapBus(id) {
    if (state.mode !== 'playing' || !state.situation.parked[id]) return;
    if (view.busy) settle();
    const { stage, situation } = state;
    const blocker = findBlocker(stage, situation, id);
    if (blocker >= 0) { refuse(id, blocker); return; }
    state.history.push(cloneSituation(situation));
    const events = dispatchBus(stage, situation, id);
    const cleared = isCleared(stage, situation);
    const ended = cleared || isGridlock(stage, situation);
    if (ended) setMode('ending'); else updateHud();
    play(events, () => { if (ended) finish(cleared ? 'cleared' : 'gridlock'); });
  }

  function undo() {
    if (!isInteractive() || !state.history.length) return;
    state.situation = state.history.pop();
    setMode('playing');
    settle();
    sfx.undo();
  }

  function restart() {
    if (state.mode !== 'start') startStage(state.number);
  }

  function primaryAction() {
    if (state.mode === 'start') startStage(state.best);
    else if (state.mode === 'paused') togglePause();
    else if (state.mode === 'cleared') startStage(state.number + 1);
    else if (state.mode === 'gridlock') undo();
  }

  function secondaryAction() {
    if (state.mode === 'start') startStage(1);
    else if (state.mode === 'gridlock') restart();
  }

  function drawMute() {
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
  }

  function setMuted(value) {
    muted = value;
    save(KEYS.mute, muted ? '1' : '0');
    drawMute();
    if (muted && audio) audio.suspend().catch(() => {});
    else unlockAudio();
  }

  // ---------- 입력 ----------
  const KEY_ACTIONS = {
    KeyM: () => setMuted(!muted),
    KeyP: togglePause,
    Escape: togglePause,
    KeyR: restart,
    KeyZ: undo,
  };

  const busIdFrom = (target) => {
    const node = target instanceof Element ? target.closest('[data-bus]') : null;
    return node ? Number(node.getAttribute('data-bus')) : -1;
  };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    unlockAudio();
    if (KEY_ACTIONS[event.code]) { KEY_ACTIONS[event.code](); return; }
    if (event.code !== 'Enter' && event.code !== 'Space') return;
    const id = busIdFrom(event.target);
    if (id >= 0 && state.mode === 'playing') { event.preventDefault(); tapBus(id); }
    else if (event.code === 'Enter' && !ui.overlay.hidden && !(event.target instanceof HTMLButtonElement)
      && !(event.target instanceof HTMLAnchorElement)) primaryAction();
  });

  ui.board.addEventListener('click', (event) => {
    unlockAudio();
    const id = busIdFrom(event.target);
    if (id >= 0) tapBus(id);
  });

  const autoPause = () => { if (state.mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  function bindClick(button, action) {
    button.addEventListener('click', () => { button.blur(); unlockAudio(); action(); });
  }
  bindClick(ui.button, primaryAction);
  bindClick(ui.alt, secondaryAction);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, restart);
  bindClick(ui.undo, undo);
  bindClick(ui.mute, () => setMuted(!muted));

  // ---------- 시작 ----------
  drawMute();
  setMode('start');
  showOverlay({
    title: 'Bus Dispatch',
    text: TEXT.intro,
    button: state.best > 1 ? `스테이지 ${state.best} 이어하기` : '시작',
    alt: state.best > 1 ? '스테이지 1부터' : '',
    hint: TEXT.enter,
  });
})();
