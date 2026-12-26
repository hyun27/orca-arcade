/* Hex Link - 육각 칸에 돌을 놓아 마주 보는 두 변을 먼저 잇는 전략 게임. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  // ---------- 설정 ----------
  const BEST_KEY = 'orcaArcade.hexLink.best'; // AI를 이긴 누적 횟수
  const MUTE_KEY = 'orcaArcade.muted';

  const EMPTY = 0;
  const ONE = 1; // 위 ↔ 아래
  const TWO = 2; // 왼쪽 ↔ 오른쪽
  const AI_SIDE = TWO;
  const other = (side) => ONE + TWO - side;
  const SIDE_NAME = { [ONE]: '청록', [TWO]: '주홍' };

  const MODES = [{ value: true, label: '1P vs AI' }, { value: false, label: '2P 대전' }];
  const SIZES = [7, 9, 11].map((value) => ({ value, label: `${value}×${value}` }));
  const FIRSTS = [ONE, TWO].map((value) => ({ value, label: `${SIDE_NAME[value]} 먼저` }));

  const AI_THINK_MS = 420;

  // AI: 한 수씩 내다보는 폭. 앞의 수일수록 넓게 본다.
  const AI_WIDTHS = [12, 8, 6];
  const AI = {
    win: 1000,
    softness: 0.02,       // 저항이 0(사실상 연결)일 때 로그가 발산하지 않게 한다
    distanceWeight: 0.02, // 저항이 같으면 실제로 남은 칸이 적은 쪽을 고른다
    pathBonus: 0.05,      // 최단 경로 위의 칸도 후보에 넣는다
    blocked: 1e6,
    leak: 1e-9,           // 고립된 칸 때문에 행렬이 특이해지지 않게 한다
  };

  const HEX = 10;               // 육각형의 중심에서 꼭짓점까지 거리(SVG 단위)
  const STONE_RADIUS = 6.4;
  const MARK_LENGTH = 3.2;
  const BOARD_MARGIN = 6;       // 변의 색 띠가 들어갈 여백

  const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

  const $ = (id) => document.getElementById(id);
  const ui = {
    stage: $('stage'), status: $('status'), best: $('best'), again: $('againBtn'),
    plate: { [ONE]: $('plateOne'), [TWO]: $('plateTwo') },
    name: { [ONE]: $('nameOne'), [TWO]: $('nameTwo') },
    left: { [ONE]: $('leftOne'), [TWO]: $('leftTwo') },
    modes: $('modes'), sizes: $('sizes'), firsts: $('firsts'),
    undo: $('undoBtn'), pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), button: $('overlayBtn'), hint: $('overlayHint'),
  };

  // ---------- 저장소 (사생활 보호 모드 등에서 막혀도 게임은 계속된다) ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 시 무시 */ } }
  const loadWins = () => Math.max(0, parseInt(load(BEST_KEY), 10) || 0);

  // ---------- 합성 사운드 ----------
  let audio = null;
  let muted = load(MUTE_KEY) === '1';

  // 브라우저는 사용자 입력 이후에만 소리를 허용하므로 입력 핸들러에서 호출한다.
  function unlockAudio() {
    if (muted) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!audio) audio = new AudioCtor();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function tone(from, to, duration, volume, delay = 0) {
    if (muted || !audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }
  const melody = (notes) => notes.forEach((f, i) => tone(f, f, 0.2, 0.12, i * 0.12));

  const sfx = {
    place: (side) => tone(side === ONE ? 240 : 320, 90, 0.09, 0.22),
    invalid: () => tone(150, 110, 0.08, 0.1),
    undo: () => tone(500, 320, 0.1, 0.08),
    win: () => melody([523, 659, 784, 1047]),
    lose: () => melody([392, 330, 262]),
  };

  // ---------- 격자 ----------
  // 화면에서 시계 방향으로 도는 여섯 이웃 [행, 열]. 이웃한 두 방향은 서로도 맞닿아 있다.
  const DIRECTIONS = [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]];

  /** 크기별로 바뀌지 않는 연결 정보. 변은 side별 [시작 변, 끝 변] 여부로 나타낸다. */
  function createGrid(size) {
    const count = size * size;
    const at = (r, c) => (r >= 0 && r < size && c >= 0 && c < size ? r * size + c : -1);
    const rowOf = (i) => Math.floor(i / size);
    const colOf = (i) => i % size;
    const around = Array.from({ length: count }, (_, i) => DIRECTIONS.map(([dr, dc]) => at(rowOf(i) + dr, colOf(i) + dc)));
    const neighbors = around.map((list) => list.filter((n) => n >= 0));
    // 다리: 빈칸 두 개(a, b)를 사이에 둔 자리. 하나를 막혀도 다른 하나로 이을 수 있다.
    const bridges = around.map((list, i) => list.flatMap((a, k) => {
      const next = (k + 1) % DIRECTIONS.length;
      const b = list[next];
      const to = at(rowOf(i) + DIRECTIONS[k][0] + DIRECTIONS[next][0], colOf(i) + DIRECTIONS[k][1] + DIRECTIONS[next][1]);
      return a >= 0 && b >= 0 && to >= 0 ? [{ to, a, b }] : [];
    }));
    const line = (side, i) => (side === ONE ? rowOf(i) : colOf(i));
    const cells = Array.from({ length: count }, (_, i) => i);
    const edges = Object.fromEntries([ONE, TWO].map((side) => [side, [0, size - 1].map((edge) => cells.filter((i) => line(side, i) === edge))]));
    // 변에서 두 번째 줄의 돌도 변과 다리로 이어진다.
    const edgeBridges = Object.fromEntries([ONE, TWO].map((side) => [side, [0, size - 1].map((edge) => cells
      .filter((i) => Math.abs(line(side, i) - edge) === 1)
      .map((i) => ({ from: i, ends: neighbors[i].filter((n) => line(side, n) === edge) }))
      .filter(({ ends }) => ends.length === 2))]));
    return { size, count, neighbors, bridges, edges, edgeBridges, rowOf, colOf };
  }

  // ---------- 규칙 ----------
  /** 시작 변에서 각 칸까지 가려면 돌을 몇 개 더 놓아야 하는지(0-1 BFS). from은 바로 앞 칸 */
  function distancesFrom(grid, board, side, starts) {
    const dist = new Array(grid.count).fill(Infinity);
    const from = new Array(grid.count).fill(-1);
    const cost = (i) => (board[i] === side ? 0 : board[i] === EMPTY ? 1 : Infinity);
    let layer = [];
    let next = [];
    const visit = (i, base, previous) => {
      const d = base + cost(i);
      if (d >= dist[i]) return;
      dist[i] = d;
      from[i] = previous;
      (d === base ? layer : next).push(i);
    };
    starts.forEach((i) => visit(i, 0, -1));
    for (let base = 0; layer.length || next.length; base += 1) {
      for (let k = 0; k < layer.length; k += 1) {
        const i = layer[k];
        if (dist[i] === base) grid.neighbors[i].forEach((n) => visit(n, base, i));
      }
      layer = next;
      next = [];
    }
    return { dist, from, cost };
  }

  /** 두 변을 이은 가장 짧은 돌 줄. 아직 잇지 못했으면 null */
  function winningPath(grid, board, side) {
    const [starts, ends] = grid.edges[side];
    const steps = new Map();
    let queue = starts.filter((i) => board[i] === side);
    queue.forEach((i) => steps.set(i, -1));
    const goal = new Set(ends);
    while (queue.length) {
      const next = [];
      for (const i of queue) {
        if (goal.has(i)) {
          const path = [];
          for (let step = i; step >= 0; step = steps.get(step)) path.push(step);
          return path.reverse();
        }
        for (const n of grid.neighbors[i]) {
          if (board[n] === side && !steps.has(n)) { steps.set(n, i); next.push(n); }
        }
      }
      queue = next;
    }
    return null;
  }

  const stonesLeft = (grid, board, side) => {
    const { dist } = distancesFrom(grid, board, side, grid.edges[side][0]);
    return Math.min(...grid.edges[side][1].map((i) => dist[i]));
  };

  // ---------- AI ----------
  // 판을 전기 회로로 본다. 내 돌은 도선, 빈칸은 저항, 상대 돌은 끊긴 곳이다. 두 변 사이의
  // 저항이 작을수록 이을 길이 많고 짧다. 전류가 많이 흐르는 칸이 곧 서로에게 급소다.

  /** 한쪽 편의 저항, 칸별 전류 비율, 최단 거리를 구한다. */
  function analyse(grid, board, side) {
    const { count } = grid;
    const START = count;
    const END = count + 1;
    const parent = Array.from({ length: count + 2 }, (_, i) => i);
    const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const join = (a, b) => { parent[find(a)] = find(b); };

    // 1. 맞닿았거나 다리로 이어진 내 돌은 한 덩어리로 묶는다.
    const open = (i) => board[i] === EMPTY;
    for (let i = 0; i < count; i += 1) {
      if (board[i] !== side) continue;
      for (const n of grid.neighbors[i]) if (n > i && board[n] === side) join(i, n);
      for (const { to, a, b } of grid.bridges[i]) if (to > i && board[to] === side && open(a) && open(b)) join(i, to);
    }
    [START, END].forEach((terminal, end) => {
      for (const i of grid.edges[side][end]) if (board[i] === side) join(i, terminal);
      for (const { from, ends } of grid.edgeBridges[side][end]) if (board[from] === side && ends.every(open)) join(from, terminal);
    });

    // 2. 실제로 더 놓아야 하는 돌 수와 그 최단 경로
    const forward = distancesFrom(grid, board, side, grid.edges[side][0]);
    const backward = distancesFrom(grid, board, side, grid.edges[side][1]);
    const through = (i) => forward.dist[i] + backward.dist[i] - forward.cost(i);
    let distance = Infinity;
    for (let i = 0; i < count; i += 1) if (board[i] !== other(side)) distance = Math.min(distance, through(i));
    const shortest = [];
    for (let i = 0; i < count; i += 1) if (open(i) && through(i) === distance) shortest.push(i);

    const flow = new Float64Array(count);
    if (distance === Infinity) return { resistance: AI.blocked, flow, distance, shortest };
    const source = find(START);
    const sink = find(END);
    if (source === sink) return { resistance: 0, flow, distance, shortest };

    // 3. 키르히호프 방정식: 시작 변은 1V, 끝 변은 0V
    const slot = new Int16Array(count + 2).fill(-1);
    let n = 0;
    for (let i = 0; i < count; i += 1) {
      if (board[i] === other(side)) continue;
      const root = find(i);
      if (root !== source && root !== sink && slot[root] < 0) { slot[root] = n; n += 1; }
    }
    const matrix = Array.from({ length: n }, () => new Float64Array(n + 1));
    const wires = [];
    const connect = (p, q, conductance) => {
      const a = find(p);
      const b = find(q);
      if (a === b) return;
      wires.push([p, q, a, b, conductance]);
      for (const [u, v] of [[a, b], [b, a]]) {
        if (slot[u] < 0) continue;
        matrix[slot[u]][slot[u]] += conductance;
        if (slot[v] >= 0) matrix[slot[u]][slot[v]] -= conductance;
        else if (v === source) matrix[slot[u]][n] += conductance;
      }
    };
    // 빈칸 하나의 저항이 1이므로 칸 중심에서 경계까지는 0.5, 돌은 0이다.
    const half = (i) => (open(i) ? 0.5 : 0);
    for (let i = 0; i < count; i += 1) {
      if (board[i] === other(side)) continue;
      for (const k of grid.neighbors[i]) if (k > i && board[k] !== other(side) && half(i) + half(k) > 0) connect(i, k, 1 / (half(i) + half(k)));
    }
    [START, END].forEach((terminal, end) => grid.edges[side][end].forEach((i) => { if (open(i)) connect(i, terminal, 2); }));

    for (let i = 0; i < n; i += 1) matrix[i][i] += AI.leak;
    for (let k = 0; k < n; k += 1) {
      const pivot = matrix[k];
      for (let i = k + 1; i < n; i += 1) {
        const row = matrix[i];
        if (row[k] === 0) continue;
        const factor = row[k] / pivot[k];
        for (let j = k; j <= n; j += 1) row[j] -= factor * pivot[j];
      }
    }
    const volts = new Float64Array(n);
    for (let i = n - 1; i >= 0; i -= 1) {
      let sum = matrix[i][n];
      for (let j = i + 1; j < n; j += 1) sum -= matrix[i][j] * volts[j];
      volts[i] = sum / matrix[i][i];
    }

    // 4. 전체 전류로 저항을, 칸을 지나는 전류로 급소를 구한다.
    const voltage = (root) => (root === source ? 1 : root === sink ? 0 : volts[slot[root]]);
    let total = 0;
    for (const [p, q, a, b, conductance] of wires) {
      const current = Math.abs(voltage(a) - voltage(b)) * conductance;
      if (a === source || b === source) total += current;
      if (p < count) flow[p] += current / 2;
      if (q < count) flow[q] += current / 2;
    }
    if (total <= AI.leak * count) return { resistance: AI.blocked, flow, distance, shortest };
    for (let i = 0; i < count; i += 1) flow[i] /= total;
    return { resistance: 1 / total, flow, distance, shortest };
  }

  const evaluate = (mine, theirs) => Math.log((theirs.resistance + AI.softness) / (mine.resistance + AI.softness))
    + (theirs.distance - mine.distance) * AI.distanceWeight;

  /** 양쪽 회로에서 전류가 많이 흐르는 칸 순서로 고른 후보 */
  function candidates(grid, board, mine, theirs, width) {
    const score = Float64Array.from(mine.flow, (value, i) => value + theirs.flow[i]);
    for (const { shortest } of [mine, theirs]) shortest.forEach((i) => { score[i] += AI.pathBonus; });
    return board.map((_, i) => i).filter((i) => board[i] === EMPTY && score[i] > 0)
      .sort((a, b) => score[b] - score[a]).slice(0, width);
  }

  /** 둘 차례인 side에게 이 판이 얼마나 유리한지와 가장 좋은 수(알파베타) */
  function search(grid, board, side, widths, alpha, beta) {
    const mine = analyse(grid, board, side);
    if (mine.distance === 1) return { value: AI.win + widths.length, move: mine.shortest[0] };
    const theirs = analyse(grid, board, other(side));
    if (!widths.length) return { value: evaluate(mine, theirs), move: -1 };
    // 다음 수에 지는 자리는 반드시 막아야 하므로 다른 후보를 볼 필요가 없다.
    const moves = theirs.distance === 1 ? theirs.shortest : candidates(grid, board, mine, theirs, widths[0]);
    let best = { value: -Infinity, move: moves[0] };
    for (const move of moves) {
      board[move] = side;
      const value = -search(grid, board, other(side), widths.slice(1), -beta, -Math.max(alpha, best.value)).value;
      board[move] = EMPTY;
      if (value > best.value) best = { value, move };
      if (best.value >= beta) break;
    }
    return best;
  }

  /** 먼저 두는 쪽이 매우 유리한 게임이라, AI의 첫 돌은 가운데 대신 변에서 두 번째 줄에 놓는다. */
  function openingMove(grid) {
    const ring = grid.edgeBridges[ONE].concat(grid.edgeBridges[TWO]).flat().map(({ from }) => from);
    return ring[Math.floor(Math.random() * ring.length)];
  }

  function chooseMove(grid, board, side) {
    if (board.every((value) => value === EMPTY)) return openingMove(grid);
    return search(grid, board.slice(), side, AI_WIDTHS, -Infinity, Infinity).move;
  }

  // ---------- 상태 ----------
  let mode = 'start'; // start | playing | paused | gameover
  let solo = true;
  let first = ONE;
  let wins = loadWins();
  let grid = createGrid(SIZES[0].value);
  let board = [];
  let turn = ONE;
  let last = -1;
  let path = null;    // 이긴 줄
  let history = [];   // { board, turn, last }
  let cursor = 0;     // 방향키로 고른 칸

  const isHuman = (side) => !(solo && side === AI_SIDE);
  const canPlace = () => mode === 'playing' && isHuman(turn);
  const canUndo = () => mode === 'playing' && history.some((step) => isHuman(step.turn));

  let aiTimer = 0;
  /** AI 차례면 잠시 뒤 두게 한다. 일시정지 뒤에는 다시 부르면 된다. */
  function scheduleAi() {
    clearTimeout(aiTimer);
    if (mode !== 'playing' || isHuman(turn)) return;
    aiTimer = setTimeout(() => place(chooseMove(grid, board, turn)), AI_THINK_MS);
  }

  // ---------- SVG 판 ----------
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...children);
    return node;
  }

  const SQRT3 = Math.sqrt(3);
  /** 가로로 누운 판과 세로로 선 판. 어느 쪽이든 위·아래 변은 ONE, 왼쪽·오른쪽 변은 TWO의 것이다. */
  const LAYOUTS = {
    wide: { center: (r, c) => [SQRT3 * (c + r / 2), 1.5 * r], turn: 0 },
    tall: { center: (r, c) => [1.5 * c, SQRT3 * (r + c / 2)], turn: 30 },
  };

  const pointText = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const middle = ([ax, ay], [bx, by]) => [(ax + bx) / 2, (ay + by) / 2];

  function geometry(target, name) {
    const layout = LAYOUTS[name];
    const centers = Array.from({ length: target.count }, (_, i) => layout.center(target.rowOf(i), target.colOf(i)).map((v) => v * HEX));
    // k번째 변은 꼭짓점 k와 k+1 사이이며 DIRECTIONS[k] 쪽을 향한다.
    const corner = (i, k) => {
      const angle = ((layout.turn - 30 + 60 * k) * Math.PI) / 180;
      return [centers[i][0] + HEX * Math.cos(angle), centers[i][1] + HEX * Math.sin(angle)];
    };
    const corners = centers.map((_, i) => DIRECTIONS.map((__, k) => corner(i, k)));
    const xs = corners.flat().map(([x]) => x);
    const ys = corners.flat().map(([, y]) => y);
    const box = [Math.min(...xs) - BOARD_MARGIN, Math.min(...ys) - BOARD_MARGIN];
    box.push(Math.max(...xs) + BOARD_MARGIN - box[0], Math.max(...ys) + BOARD_MARGIN - box[1]);
    return { centers, corners, box };
  }

  /** 판 바깥을 향한 육각형의 변마다 그 변을 이어야 하는 편의 색을 칠한다. */
  function edgePaths(target, { corners }) {
    const lines = { [ONE]: [], [TWO]: [] };
    const outside = (n) => n < 0 || n >= target.size;
    const owners = (i, k) => {
      const [dr, dc] = DIRECTIONS[(k + DIRECTIONS.length) % DIRECTIONS.length];
      return [outside(target.rowOf(i) + dr) && ONE, outside(target.colOf(i) + dc) && TWO].filter(Boolean);
    };
    corners.forEach((points, i) => points.forEach((a, k) => {
      const b = points[(k + 1) % points.length];
      const own = owners(i, k);
      if (own.length === 1) lines[own[0]].push([a, b]);
      if (own.length < 2) return;
      const mid = middle(a, b); // 두 편이 만나는 모서리는 반씩 나눈다
      lines[owners(i, k - 1)[0]].push([a, mid]);
      lines[owners(i, k + 1)[0]].push([mid, b]);
    }));
    return [ONE, TWO].map((side) => svg('path', {
      class: `edge ${side === ONE ? 'one' : 'two'}`,
      d: lines[side].map(([a, b]) => `M${pointText(a)}L${pointText(b)}`).join(''),
    }));
  }

  function hexCell([x, y], corners) {
    return svg('g', { class: 'cell' }, [
      svg('path', { class: 'hex', d: `M${corners.map(pointText).join('L')}Z` }),
      svg('g', { class: 'stone' }, [
        svg('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r: STONE_RADIUS }),
        svg('path', { class: 'mark-one', d: `M${pointText([x, y - MARK_LENGTH])}V${(y + MARK_LENGTH).toFixed(2)}` }),
        svg('path', { class: 'mark-two', d: `M${pointText([x - MARK_LENGTH, y])}H${(x + MARK_LENGTH).toFixed(2)}` }),
      ]),
    ]);
  }

  function winLines(target, geo, side, cells) {
    // 이긴 줄의 양 끝을 판의 변까지 늘린다.
    const reach = (i, end) => {
      const dir = DIRECTIONS.findIndex(([dr, dc]) => {
        const line = side === ONE ? target.rowOf(i) + dr : target.colOf(i) + dc;
        return end === 0 ? line < 0 : line >= target.size;
      });
      return middle(geo.corners[i][dir], geo.corners[i][(dir + 1) % DIRECTIONS.length]);
    };
    const points = [reach(cells[0], 0), ...cells.map((i) => geo.centers[i]), reach(cells[cells.length - 1], 1)];
    const d = `M${points.map(pointText).join('L')}`;
    return ['casing', 'core'].map((name) => svg('path', { class: `win-path ${name}`, d, pathLength: 1 }));
  }

  function drawBoard(target, name) {
    const geo = geometry(target, name);
    const cells = geo.centers.map((center, i) => hexCell(center, geo.corners[i]));
    const root = svg('svg', { viewBox: geo.box.join(' ') }, [...edgePaths(target, geo), ...cells]);
    return { root, cells, geo };
  }

  let view = null; // { root, cells, geo, layout, size }

  /** 판이 더 크게 들어가는 방향을 고르고, 바뀌었을 때만 다시 그린다. */
  function fitBoard() {
    const { clientWidth: width, clientHeight: height } = ui.stage;
    const scale = (name) => {
      const [, , w, h] = geometry(grid, name).box;
      return Math.min(width / w, height / h);
    };
    const layout = scale('tall') > scale('wide') ? 'tall' : 'wide';
    if (view && view.layout === layout && view.size === grid.size) return;
    if (view) view.root.remove();
    view = { ...drawBoard(grid, layout), layout, size: grid.size };
    view.root.classList.add('board');
    view.root.setAttribute('role', 'group');
    view.root.setAttribute('aria-label', '게임판');
    view.cells.forEach((cell, i) => {
      cell.setAttribute('role', 'button');
      cell.dataset.index = i;
    });
    ui.stage.prepend(view.root);
    render();
  }

  // ---------- 진행 ----------
  function resetGame() {
    clearTimeout(aiTimer);
    board = new Array(grid.count).fill(EMPTY);
    turn = first;
    last = -1;
    path = null;
    history = [];
    cursor = Math.floor(grid.count / 2);
  }

  function newGame() {
    resetGame();
    setMode('playing');
    scheduleAi();
  }

  function place(index) {
    const side = turn;
    history.push({ board, turn, last });
    board = board.slice();
    board[index] = side;
    last = index;
    sfx.place(side);
    path = winningPath(grid, board, side);
    if (path) { finishGame(side); return; }
    turn = other(side);
    render();
    scheduleAi();
  }

  function tryPlace(index) {
    if (!canPlace()) return;
    cursor = index;
    if (board[index] === EMPTY) place(index);
    else { sfx.invalid(); render(); }
  }

  function undo() {
    if (!canUndo()) return;
    // AI 대전에서는 내가 마지막으로 둔 수까지 함께 되돌린다.
    do ({ board, turn, last } = history.pop()); while (!isHuman(turn));
    clearTimeout(aiTimer);
    sfx.undo();
    render();
  }

  function finishGame(winner) {
    if (solo && winner !== AI_SIDE) {
      wins = Math.max(wins, loadWins()) + 1;
      save(BEST_KEY, wins);
    }
    if (isHuman(winner)) sfx.win(); else sfx.lose();
    setMode('gameover'); // 이긴 줄이 보이도록 결과는 판을 덮지 않고 옆 칸에 알린다
  }

  // ---------- 화면 ----------
  const cellName = (i) => `${String.fromCharCode(65 + grid.colOf(i))}${grid.rowOf(i) + 1}`;

  function statusText() {
    if (mode === 'start') return isHuman(first) ? `${SIDE_NAME[first]}부터 둡니다.` : 'AI가 먼저 변 가까이에 둡니다.';
    if (path) {
      if (!solo) return `${SIDE_NAME[turn]} 승리! 두 변을 이었습니다.`;
      return turn === AI_SIDE ? 'AI 승리. 주홍이 두 변을 이었습니다.' : '승리! 두 변을 이었습니다.';
    }
    if (!solo) return `${SIDE_NAME[turn]} 차례입니다.`;
    return isHuman(turn) ? '내 차례입니다.' : 'AI가 생각하는 중…';
  }

  function render() {
    const open = canPlace();
    view.cells.forEach((cell, i) => {
      const value = board[i];
      cell.dataset.side = value || turn; // 빈칸에서는 미리보기 돌의 색이 된다
      cell.classList.toggle('filled', value !== EMPTY);
      cell.classList.toggle('open', open && value === EMPTY);
      cell.classList.toggle('last', i === last);
      cell.setAttribute('tabindex', i === cursor ? 0 : -1);
      cell.setAttribute('aria-label', `${cellName(i)} ${value ? SIDE_NAME[value] : '빈 칸'}`);
    });
    view.root.querySelectorAll('.win-path').forEach((node) => node.remove());
    if (path) view.root.append(...winLines(grid, view.geo, turn, path));

    for (const side of [ONE, TWO]) {
      ui.left[side].textContent = path && side !== turn ? '–' : stonesLeft(grid, board, side);
      ui.plate[side].classList.toggle('active', mode !== 'start' && turn === side);
    }
    ui.name[ONE].textContent = solo ? '청록 (나)' : '청록';
    ui.name[TWO].textContent = solo ? '주홍 (AI)' : '주홍';

    const status = statusText();
    if (ui.status.textContent !== status) ui.status.textContent = status;
    ui.status.classList.toggle('over', path !== null);
    ui.again.hidden = mode !== 'gameover';
    ui.best.textContent = wins;
    for (const { buttons, get } of choices) buttons.forEach(({ value, node }) => node.setAttribute('aria-pressed', String(value === get())));
    ui.undo.disabled = !canUndo();
    ui.pause.disabled = mode === 'start' || mode === 'gameover';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
  }

  function showOverlay(title, text, button, hint) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
  }

  function setMode(next) {
    mode = next;
    const covered = mode === 'start' || mode === 'paused';
    ui.overlay.hidden = !covered;
    view.root.classList.toggle('concealed', covered);
    render();
  }

  function togglePause() {
    if (mode === 'playing') {
      clearTimeout(aiTimer);
      emblem.setAttribute('hidden', '');
      showOverlay('일시정지', '준비되면 이어서 진행하세요.', '계속하기', 'P 또는 Esc로 계속 · R로 다시 시작');
      setMode('paused');
    } else if (mode === 'paused') {
      setMode('playing');
      scheduleAi();
    }
  }

  /** 대전 방식·판 크기·선공을 바꾸면 새 판을 시작한다. 시작 화면에서는 설정만 바꾼다. */
  function applyChoice(change) {
    change();
    resetGame();
    fitBoard();
    if (mode === 'start') setMode('start'); else newGame();
  }

  function createChoice(parent, options, get, set) {
    const buttons = options.map(({ value, label }) => {
      const node = document.createElement('button');
      node.type = 'button';
      node.textContent = label;
      bindClick(node, () => { if (get() !== value) applyChoice(() => set(value)); });
      parent.append(node);
      return { value, node };
    });
    return { buttons, get };
  }

  function setMuted(value) {
    muted = value;
    ui.mute.textContent = muted ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(muted));
    if (muted && audio) audio.suspend().catch(() => {});
  }

  function toggleMute() {
    setMuted(!muted);
    save(MUTE_KEY, muted ? '1' : '0');
    unlockAudio();
  }

  function moveCursor([dr, dc]) {
    // 현재 칸에 포커스가 없으면 먼저 그 칸을 보여 주고, 그다음부터 움직인다.
    if (document.activeElement === view.cells[cursor]) {
      const clamp = (n) => Math.min(grid.size - 1, Math.max(0, n));
      cursor = clamp(grid.rowOf(cursor) + dr) * grid.size + clamp(grid.colOf(cursor) + dc);
    }
    render();
    view.cells[cursor].focus();
  }

  // ---------- 입력과 실행 ----------
  function bindClick(el, handler) {
    el.addEventListener('click', () => { el.blur(); unlockAudio(); handler(); });
  }

  const overlayAction = () => (mode === 'paused' ? togglePause() : newGame());
  const confirm = () => {
    if (mode !== 'playing') overlayAction();
    else if (document.activeElement === view.cells[cursor]) tryPlace(cursor);
  };
  const KEY_ACTIONS = {
    KeyM: toggleMute,
    KeyP: togglePause,
    Escape: togglePause,
    KeyZ: undo,
    KeyT: () => applyChoice(() => { solo = !solo; }),
    KeyR: () => { if (mode !== 'start') newGame(); },
    Enter: confirm,
    Space: confirm,
  };
  /** 설명 창이 열려 있는 동안 뒤의 판이 단축키로 바뀌지 않게 한다. */
  const isGuideOpen = () => document.querySelector('.orca-ig-backdrop:not([hidden])') !== null;

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isGuideOpen()) return;
    if (ARROWS[e.code] && mode === 'playing') { e.preventDefault(); moveCursor(ARROWS[e.code]); return; }
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat || !KEY_ACTIONS[e.code]) return;
    unlockAudio();
    KEY_ACTIONS[e.code]();
  });

  const autoPause = () => { if (mode === 'playing') togglePause(); };
  window.addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  ui.stage.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell[data-index]');
    if (!cell) return;
    unlockAudio();
    tryPlace(Number(cell.dataset.index));
  });
  bindClick(ui.button, overlayAction);
  bindClick(ui.again, newGame);
  bindClick(ui.undo, undo);
  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);

  const choices = [
    createChoice(ui.modes, MODES, () => solo, (value) => { solo = value; }),
    createChoice(ui.sizes, SIZES, () => grid.size, (value) => { grid = createGrid(value); }),
    createChoice(ui.firsts, FIRSTS, () => first, (value) => { first = value; }),
  ];

  /** 시작 화면 그림: 작은 판에서 청록이 위아래를 이은 모습 */
  function createEmblem() {
    const small = createGrid(4);
    const stones = { 2: ONE, 5: ONE, 6: ONE, 9: ONE, 13: ONE, 4: TWO, 7: TWO, 10: TWO, 8: TWO };
    const { root, cells, geo } = drawBoard(small, 'wide');
    const sample = cells.map((_, i) => stones[i] || EMPTY);
    cells.forEach((cell, i) => { cell.dataset.side = sample[i]; cell.classList.toggle('filled', sample[i] !== EMPTY); });
    root.append(...winLines(small, geo, ONE, winningPath(small, sample, ONE)));
    root.setAttribute('aria-hidden', 'true');
    return root;
  }
  const emblem = createEmblem();
  ui.overlay.prepend(emblem);

  resetGame();
  fitBoard();
  new ResizeObserver(fitBoard).observe(ui.stage);
  setMuted(muted);
  showOverlay('Hex Link', '번갈아 돌을 놓아 내 색의 두 변을 먼저 이으세요. 청록은 위와 아래, 주홍은 왼쪽과 오른쪽입니다. 무승부는 없습니다.', '게임 시작', 'Space 또는 Enter로 시작');
  setMode('start');
})();
