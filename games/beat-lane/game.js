/* Beat Lane - 합성 음악에 맞춰 네 줄로 내려오는 음표를 치는 리듬 게임. 외부 의존성·외부 에셋 없음. */
(() => {
  'use strict';

  /* ===== 설정 ===== */
  const KEYS = { best: 'orcaArcade.beatLane.best', muted: 'orcaArcade.muted' };
  const LANES = 4;
  const BEATS_PER_BAR = 4;

  // 판정 창(초). 좁은 것부터. weight는 정확도, gauge는 피버 게이지 변화량
  const JUDGES = [
    { id: 'perfect', label: 'PERFECT', window: 0.055, points: 300, weight: 1, gauge: 3 },
    { id: 'great', label: 'GREAT', window: 0.105, points: 180, weight: 0.7, gauge: 2 },
    { id: 'good', label: 'GOOD', window: 0.155, points: 90, weight: 0.4, gauge: 0.5 },
  ];
  const MISS = { id: 'miss', label: 'MISS', points: 0, weight: 0, gauge: -8 };
  const HIT_WINDOW = JUDGES[JUDGES.length - 1].window;
  const COMBO = { step: 10, maxMultiplier: 4 };        // 10콤보마다 x2, x3, x4
  const FEVER = { full: 100, beats: 16, multiplier: 2 }; // 게이지가 가득 차면 16박 동안 점수 두 배
  const GRADES = [{ name: 'S', from: 95 }, { name: 'A', from: 85 }, { name: 'B', from: 70 }, { name: 'C', from: 0 }];

  const TIMING = {
    countIn: 4,          // 시작 전 세어 주는 박자 수
    lookahead: 0.35,     // 소리를 미리 예약하는 시간(초)
    pumpMs: 60,
    late: 0.03,          // 이보다 늦은 소리는 내지 않는다
    snap: 0.05,          // 화면 시계가 소리와 이만큼 어긋나면 바로 맞춘다
    nudge: 0.1,          // 작은 어긋남은 매 프레임 이 비율만큼 부드럽게 좁힌다
    stallMs: 300,        // 오디오 시계가 이만큼 멈춰 있으면 대체 타이머를 쓴다
    wakeMs: 300,         // 오디오가 켜지기를 기다리는 최대 시간
    maxLatency: 0.25,
    resumeMs: 1200,      // 다시 시작하기 전 준비 시간
    outro: 1.6,
    minSameLane: 0.2,    // 같은 레인에 연달아 나올 수 있는 최소 간격(초)
  };
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLOR = {
    ink: '#1d1a16', card: '#fffdf8', paper: '#f5efe2', shade: '#ebe1cd', line: '#cfc3aa', muted: '#57504a', gold: '#f2b632',
    red: '#b8371f', mustard: '#8a5f00', teal: '#0e5a63', slate: '#56607c',
  };
  // 색을 구분하기 어려워도 알아볼 수 있게 레인마다 다른 무늬를 음표에 찍는다.
  const LANE_STYLE = [
    { color: COLOR.red, key: 'D', mark: 'circle' },
    { color: COLOR.mustard, key: 'F', mark: 'triangle' },
    { color: COLOR.teal, key: 'J', mark: 'diamond' },
    { color: COLOR.slate, key: 'K', mark: 'bar' },
  ];

  /* ===== 곡 (모두 이 게임을 위해 새로 쓴 악보) =====
   * 선율은 한 마디를 글자 수로 똑같이 나눈 문자열이다. 1~9는 음계의 몇 번째 음, '.'은 쉼.
   * 선율에 나오는 음이 그대로 떨어지는 음표가 된다. chords는 마디마다 화음의 으뜸음 */
  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  const STYLES = { // 한 마디 8칸
    soft: { kick: 'x...x...', snare: '..x...x.', hat: 'x.x.x.x.', bass: '1...5...', stab: '..x...x.' },
    full: { kick: 'x..xx...', snare: '..x...x.', hat: 'xxxxxxxx', bass: '1..15.1.', stab: '..x..x..' },
    drive: { kick: 'x.x.x.x.', snare: '..x...x.', hat: '.x.x.x.x', bass: '1.118.5.', stab: '.x..x.x.' },
    rest: { kick: 'x.......', snare: '........', hat: '..x...x.', bass: '1.......', stab: 'x.......' },
  };
  const SONGS = [
    {
      name: '크림 소다', level: 'Easy', bpm: 96, root: 72, scale: 'major', wave: 'triangle', approach: 1.9, doubleEvery: 0, color: COLOR.red,
      parts: {
        A: { style: 'soft', chords: [1, 6, 4, 5], bars: ['1.3.5.3.', '6.5.3...', '4.6.5.3.', '2.4.2...'] },
        B: { style: 'soft', chords: [1, 6, 4, 1], bars: ['1.3.5.3.', '6.5.8...', '6.4.5.4.', '3.2.1...'] },
        C: { style: 'full', chords: [3, 4, 1, 5], bars: ['5.5.7.5.', '4.4.6.4.', '3.3.5.3.', '2.4.5...'] },
      },
      order: 'ABCABB',
    },
    {
      name: '골목 산책', level: 'Normal', bpm: 116, root: 67, scale: 'minor', wave: 'square', approach: 1.6, doubleEvery: 2, color: COLOR.teal,
      parts: {
        A: { style: 'full', chords: [1, 6, 4, 5], bars: ['1.345.3.', '6.5.3.1.', '4.456.4.', '5.4.2.5.'] },
        B: { style: 'full', chords: [1, 3, 4, 1], bars: ['1.345.8.', '7.5.3.5.', '4.6.5.4.', '3.2.1...'] },
        C: { style: 'drive', chords: [1, 6, 4, 5], bars: ['8.7.578.', '6.5.3.5.', '4.346.6.', '5.5.7.9.'] },
        D: { style: 'rest', chords: [3, 4, 1, 5], bars: ['5...3...', '4...6...', '3...5...', '2.4.5.7.'] },
      },
      order: 'ABCBDACB',
    },
    {
      name: '한밤 레코드', level: 'Hard', bpm: 136, root: 62, scale: 'minor', wave: 'sawtooth', approach: 1.35, doubleEvery: 1, color: COLOR.slate,
      parts: {
        A: { style: 'drive', chords: [1, 6, 4, 5], bars: ['1...3.5.8.7.5.3.', '6...5.3.4.3.1...', '4...6.8.7.6.4.6.', '5.5.7.5.2.4.5.7.'] },
        B: { style: 'drive', chords: [1, 6, 4, 1], bars: ['1...3.5.8.7.5.3.', '6...5.3.4.3.1...', '4.6.8.6.5.4.3.2.', '1...1.3.1.......'] },
        C: { style: 'full', chords: [1, 6, 4, 5], bars: ['8.878.5.3.5.7.5.', '6.656.3.1.3.5.3.', '4.454.6.8.6.4.6.', '5.5.7.9.7...5...'] },
        D: { style: 'rest', chords: [1, 6, 4, 5], bars: ['1.......5.......', '6.......3...5...', '4.......8.......', '7...5...7.9.7.5.'] },
      },
      order: 'ABCBDCACB',
    },
  ];

  const TEXT = {
    start: { title: 'Beat Lane', button: '게임 시작', hint: 'Space 또는 Enter로 시작 · 1~3으로 곡 선택', text: '음표가 아래 판정선에 닿는 순간 그 레인을 누르세요. 정확할수록, 콤보가 이어질수록 점수가 커집니다.' },
    paused: { title: '일시정지', button: '계속하기', hint: 'P 또는 Esc로 계속 · R로 다시 시작', text: '음악도 함께 멈췄습니다. 잠깐 준비 시간을 준 뒤 이어집니다.' },
    over: { button: '다시 하기', hint: 'Enter 또는 R로 다시 시작' },
    record: '최고 기록 갱신!',
    songMeta: ({ level, bpm }) => `${level} · ${bpm} BPM`,
    maxCombo: '최대 콤보',
    fever: '피버 x2',
    ready: '준비',
    early: '빠름',
    late: '늦음',
  };

  /* ===== 저장소 (차단돼도 게임은 동작) ===== */
  const Store = {
    load(key) { try { return localStorage.getItem(key); } catch { return null; } },
    save(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* 저장 불가 환경 */ } },
    loadCount(key) {
      const value = Number(Store.load(key));
      return Number.isSafeInteger(value) && value > 0 ? value : 0;
    },
  };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  /* ===== 악보 → 소리 예약 목록과 떨어지는 음표 ===== */
  /** 마디 안에서 낮은 음은 왼쪽, 높은 음은 오른쪽 레인으로 보낸다. */
  function laneMapper(degrees, barIndex) {
    const low = Math.min(...degrees);
    const range = Math.max(...degrees) - low;
    const span = Math.max(range, LANES - 1);
    const shift = range < LANES - 1 ? barIndex % (LANES - range) : 0; // 음폭이 좁은 마디가 한쪽에 몰리지 않게
    return (degree) => clamp(Math.round(((degree - low) / span) * (LANES - 1)) + shift, 0, LANES - 1);
  }

  function buildSong(song) {
    const beat = 60 / song.bpm;
    const bar = beat * BEATS_PER_BAR;
    const scale = SCALES[song.scale];
    const pitch = (degree, octave = 0) => {
      const step = degree - 1;
      const midi = song.root + octave * 12 + scale[step % scale.length] + 12 * Math.floor(step / scale.length);
      return 440 * 2 ** ((midi - 69) / 12);
    };
    const events = [];
    const notes = [];
    const add = (time, kind, extra = {}) => events.push({ time, kind, ...extra });

    for (let i = 0; i < TIMING.countIn; i += 1) add((i - TIMING.countIn) * beat, 'tick', { accent: i === 0 });

    const bars = [...song.order].flatMap((name) => song.parts[name].bars.map((melody, i) => ({
      melody, chord: song.parts[name].chords[i], style: STYLES[song.parts[name].style], first: i === 0, calm: song.parts[name].style === 'rest',
    })));
    bars.forEach(({ melody, chord, style, first, calm }, barIndex) => {
      const start = barIndex * bar;
      const each = (pattern, run) => [...pattern].forEach((mark, i) => { if (mark !== '.') run(start + (i * bar) / pattern.length, mark, i); });
      if (first) add(start, 'crash');
      each(style.kick, (time) => add(time, 'kick'));
      each(style.snare, (time) => add(time, 'snare'));
      each(style.hat, (time, _, i) => add(time, 'hat', { accent: i % 2 === 0 }));
      each(style.bass, (time, mark) => add(time, 'bass', { freq: pitch(chord + Number(mark) - 1, -2), dur: beat * 0.45 }));
      each(style.stab, (time) => add(time, 'stab', { freqs: [0, 2, 4].map((third) => pitch(((chord - 1 + third) % scale.length) + 1, -1)), dur: calm ? beat * 3 : beat * 0.3 }));

      const laneOf = laneMapper([...melody].filter((mark) => mark !== '.').map(Number), barIndex);
      each(melody, (time, mark, i) => {
        const degree = Number(mark);
        const rest = melody.slice(i + 1).search(/[^.]/);
        const length = ((rest < 0 ? melody.length - i : rest + 1) * bar) / melody.length;
        add(time, 'lead', { freq: pitch(degree), dur: Math.min(length * 0.9, beat * 1.5), wave: song.wave });
        let lane = laneOf(degree);
        const previous = notes[notes.length - 1];
        if (previous && previous.lane === lane && time - previous.time < TIMING.minSameLane) lane = lane === 0 ? 1 : lane - 1;
        notes.push({ time, lane });
        // 마디 첫 박은 두 레인을 함께 친다
        if (i === 0 && !calm && song.doubleEvery && barIndex % song.doubleEvery === 0) notes.push({ time, lane: (lane + 2) % LANES });
      });
    });
    const end = bars.length * bar;
    add(end, 'crash');
    add(end, 'kick');
    add(end, 'stab', { freqs: [1, 3, 5].map((degree) => pitch(degree, -1)), dur: beat * 3 });
    add(end, 'lead', { freq: pitch(1), dur: beat * 3, wave: song.wave });
    notes.push({ time: end, lane: 1 }, { time: end, lane: 2 });
    events.sort((a, b) => a.time - b.time);
    return { beat, events, notes: notes.map((note) => ({ ...note, judge: null })), end, duration: end + TIMING.outro };
  }

  /* ===== 악기 (Web Audio 합성) ===== */
  /** 어떤 오디오 컨텍스트에서든 같은 소리를 내는 연주자. play(이벤트, 컨텍스트 시각) */
  function createBand(ctx, out) {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;

    function envelope(at, dur, volume, attack = 0.002) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(volume, at + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + dur);
      gain.connect(out);
      return gain;
    }
    function filtered(type, frequency, target) {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.connect(target);
      return filter;
    }
    function tone(target, type, from, to, at, dur, glide = dur) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, at);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + glide);
      osc.connect(target);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    }
    function hiss(target, at, dur) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.connect(target);
      source.start(at, Math.random() * 0.5, dur + 0.05);
    }
    const players = {
      kick: (_, at) => tone(envelope(at, 0.2, 0.55), 'sine', 150, 46, at, 0.2, 0.09),
      snare(_, at) {
        hiss(filtered('highpass', 1400, envelope(at, 0.13, 0.2)), at, 0.13);
        tone(envelope(at, 0.08, 0.16), 'triangle', 220, 150, at, 0.08);
      },
      hat: ({ accent }, at) => hiss(filtered('highpass', 7000, envelope(at, 0.04, accent ? 0.075 : 0.045)), at, 0.04),
      crash: (_, at) => hiss(filtered('highpass', 4500, envelope(at, 0.45, 0.09)), at, 0.45),
      tick: ({ accent }, at) => tone(envelope(at, 0.06, 0.22), 'triangle', accent ? 1320 : 880, accent ? 1300 : 870, at, 0.06),
      bass: ({ freq, dur }, at) => tone(filtered('lowpass', 520, envelope(at, dur, 0.26, 0.006)), 'sawtooth', freq, freq, at, dur),
      stab({ freqs, dur }, at) {
        const target = filtered('lowpass', 1600, envelope(at, dur, 0.055, 0.006));
        freqs.forEach((freq) => tone(target, 'triangle', freq, freq, at, dur));
      },
      lead({ freq, dur, wave }, at) {
        const target = filtered('lowpass', 2600, envelope(at, dur, wave === 'triangle' ? 0.24 : 0.12, 0.006));
        tone(target, wave, freq, freq, at, dur);
        tone(target, 'triangle', freq * 1.004, freq * 1.004, at, dur);
      },
      tap: (_, at) => tone(envelope(at, 0.035, 0.09), 'triangle', 1500, 900, at, 0.035),
      dull: (_, at) => tone(envelope(at, 0.09, 0.1), 'triangle', 150, 95, at, 0.09),
      fever: (_, at) => [880, 1175, 1760].forEach((freq, i) => tone(envelope(at + i * 0.05, 0.12, 0.08), 'triangle', freq, freq, at + i * 0.05, 0.12)),
      clear: (_, at) => [523, 659, 784, 1047].forEach((freq, i) => tone(envelope(at + i * 0.1, 0.25, 0.13), 'triangle', freq, freq, at + i * 0.1, 0.25)),
    };
    return { play: (event, at) => players[event.kind](event, at) };
  }

  const Sound = (() => {
    let ctx = null;
    let master = null; // 음소거해도 음악의 시계는 흐르도록 소리 크기만 0으로 한다
    let track = null;  // 곡마다 새로 만드는 통로. 끊으면 예약해 둔 소리까지 사라진다
    let band = null;
    let ui = null;
    let muted = Store.load(KEYS.muted) === '1';
    let seen = { time: -1, at: 0 };

    function create() {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (ctx || !Ctor) return;
      try {
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 1;
        const limiter = ctx.createDynamicsCompressor();
        master.connect(limiter);
        limiter.connect(ctx.destination);
        ui = createBand(ctx, master);
      } catch { ctx = null; }
    }
    return {
      isMuted: () => muted,
      toggle() {
        muted = !muted;
        Store.save(KEYS.muted, muted ? '1' : '0');
        if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.01);
      },
      /** 입력 처리 중에 불러 오디오를 켠다. 켜지지 않아도 정해진 시간 뒤에는 진행한다. */
      wake() {
        create();
        seen.at = performance.now();
        if (!ctx) return Promise.resolve();
        const resumed = ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(() => {});
        return Promise.race([resumed, new Promise((done) => { setTimeout(done, TIMING.wakeMs); })]).then(() => { seen.at = performance.now(); });
      },
      sleep() { if (ctx) ctx.suspend().catch(() => {}); },
      /** 흐르고 있는 오디오 시각. 꺼져 있거나 멈춰 있으면 null */
      time(now) {
        if (!ctx || ctx.state !== 'running') return null;
        if (ctx.currentTime !== seen.time) seen = { time: ctx.currentTime, at: now };
        return now - seen.at > TIMING.stallMs ? null : seen.time;
      },
      /** 예약한 소리가 실제로 들리기까지 걸리는 시간 */
      latency: () => clamp(ctx.outputLatency || ctx.baseLatency || 0, 0, TIMING.maxLatency),
      newTrack() {
        if (!ctx) return;
        if (track) track.disconnect();
        track = ctx.createGain();
        track.connect(master);
        band = createBand(ctx, track);
      },
      schedule(event, at) { if (at > ctx.currentTime - TIMING.late) band.play(event, Math.max(at, ctx.currentTime)); },
      effect(kind) { if (ctx && ctx.state === 'running') ui.play({ kind }, ctx.currentTime); },
    };
  })();

  /* ===== 곡의 시계 =====
   * 기준은 오디오 시계다. 화면은 부드러운 performance 시계로 움직이되 들리는 소리에 계속 맞춘다.
   * 오디오를 쓸 수 없는 동안에는 performance 시계만으로 흐르고, 켜지면 그 자리에 소리를 맞춘다. */
  const Clock = (() => {
    let running = false;
    let time = 0;         // 마지막으로 읽은 곡 시각(초). 뒤로 가지 않는다
    let perfOrigin = 0;   // 곡 시각 0에 해당하는 performance 시각(ms)
    let audioOrigin = 0;  // 곡 시각 0에 해당하는 오디오 시각(초)
    let linked = false;
    return {
      reset(start) { running = false; linked = false; time = start; },
      run() { perfOrigin = performance.now() - time * 1000; running = true; },
      freeze() { Clock.read(); running = false; },
      isRunning: () => running,
      audioTime: (songTime) => (linked ? audioOrigin + songTime : null),
      read() {
        if (!running) return time;
        const now = performance.now();
        const audio = Sound.time(now);
        const smooth = (now - perfOrigin) / 1000;
        if (audio === null) linked = false;
        else if (!linked) {
          audioOrigin = audio - smooth - Sound.latency();
          linked = true;
        } else {
          const drift = audio - audioOrigin - Sound.latency() - smooth;
          perfOrigin -= drift * 1000 * (Math.abs(drift) > TIMING.snap ? 1 : TIMING.nudge);
        }
        time = Math.max(time, (now - perfOrigin) / 1000);
        return time;
      },
      /** 입력이 일어난 순간의 곡 시각. 처리 지연을 빼 판정이 늦어지지 않게 한다. */
      at: (stamp) => (clamp(stamp, performance.now() - 100, performance.now()) - perfOrigin) / 1000,
    };
  })();

  /* ===== 상태 ===== */
  let mode = 'start';   // start | playing | paused | gameover
  let songIndex = 0;
  let chart = buildSong(SONGS[0]);
  let nextEvent = 0;
  let firstNote = 0;    // 이 앞의 음표는 모두 판정이 끝났다
  let session = 0;      // 재시작·일시정지하면 기다리던 시작을 무효로 한다
  let waiting = false;  // 다시 시작하기 전 준비 시간
  let best = Store.loadCount(KEYS.best);
  let stats = null;
  let flash = null;     // 마지막 판정 { judge, time, offset }
  let bursts = [];      // { lane, time, judge }
  const lanes = Array.from({ length: LANES }, () => ({ holders: new Set(), time: -9 }));

  const newStats = () => ({ score: 0, combo: 0, maxCombo: 0, gauge: 0, feverUntil: -Infinity, counts: Object.fromEntries([...JUDGES, MISS].map(({ id }) => [id, 0])) });
  const judgedCount = () => Object.values(stats.counts).reduce((sum, n) => sum + n, 0);
  function accuracy() {
    const total = judgedCount();
    return total ? (JUDGES.reduce((sum, { id, weight }) => sum + stats.counts[id] * weight, 0) / total) * 100 : 100;
  }
  const multiplier = () => Math.min(COMBO.maxMultiplier, 1 + Math.floor(stats.combo / COMBO.step));
  const isFever = (time) => time < stats.feverUntil;
  const gradeOf = (value) => GRADES.find(({ from }) => value >= from).name;
  stats = newStats();

  /* ===== 화면 요소 ===== */
  const $ = (id) => document.getElementById(id);
  const ui = {
    score: $('score'), combo: $('combo'), accuracy: $('accuracy'), best: $('best'), stage: $('stage'), view: $('view'),
    pause: $('pauseBtn'), restart: $('restartBtn'), mute: $('muteBtn'),
    overlay: $('overlay'), title: $('overlayTitle'), text: $('overlayText'), songs: $('songs'), result: $('result'), grade: $('grade'), tally: $('tally'),
    button: $('overlayBtn'), pick: $('songsBtn'), hint: $('overlayHint'),
  };
  const g = ui.view.getContext('2d');

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }
  const setText = (node, text) => { if (node.textContent !== String(text)) node.textContent = text; };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...children);
    return node;
  }

  /** 곡 카드의 음반 그림. 곡마다 색과 선율의 막대 모양이 다르다. */
  function jacket(song) {
    const melody = [...song.parts.A.bars.join('')].filter((mark) => mark !== '.').slice(0, 12).map(Number);
    return svg('svg', { viewBox: '0 0 120 70', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, [
      ...[30, 23, 16].map((r) => svg('circle', { cx: 60, cy: 35, r, fill: COLOR.ink, stroke: '#5a5349', 'stroke-width': 1 })),
      svg('circle', { cx: 60, cy: 35, r: 10, fill: COLOR.gold }),
      svg('circle', { cx: 60, cy: 35, r: 1.8, fill: COLOR.ink }),
      ...melody.map((degree, i) => svg('rect', { x: 3 + i * 9.7, y: 68 - degree * 2.6, width: 6, height: degree * 2.6, fill: COLOR.card, stroke: COLOR.ink, 'stroke-width': 1 })),
    ]);
  }

  const songButtons = SONGS.map((song, i) => {
    const node = element('button', 'song');
    node.type = 'button';
    node.style.setProperty('--tint', song.color);
    const info = element('span', 'song-info');
    info.append(element('span', 'song-name', song.name), element('span', 'song-meta', TEXT.songMeta(song)));
    node.append(jacket(song), info);
    bindClick(node, () => selectSong(i));
    ui.songs.append(node);
    return node;
  });

  function renderStats() {
    setText(ui.score, stats.score);
    setText(ui.combo, stats.combo);
    setText(ui.accuracy, judgedCount() ? `${accuracy().toFixed(1)}%` : '–');
    setText(ui.best, best);
  }

  function renderPanel() {
    renderStats();
    songButtons.forEach((node, i) => node.setAttribute('aria-pressed', String(i === songIndex)));
    ui.pause.disabled = mode !== 'playing' && mode !== 'paused';
    ui.pause.textContent = mode === 'paused' ? '계속하기' : '일시정지';
    ui.restart.disabled = mode === 'start';
    ui.mute.textContent = Sound.isMuted() ? '소리 끔' : '소리 켬';
    ui.mute.setAttribute('aria-pressed', String(Sound.isMuted()));
  }

  function showOverlay({ title, text, button, hint }) {
    ui.title.textContent = title;
    ui.text.textContent = text;
    ui.text.hidden = !text;
    ui.button.textContent = button;
    ui.hint.textContent = hint;
    ui.songs.hidden = mode !== 'start';
    ui.result.hidden = mode !== 'gameover';
    ui.pick.hidden = mode === 'start';
    ui.overlay.hidden = false;
    ui.overlay.scrollTop = 0;
  }

  /* ===== 진행 ===== */
  /** 준비 시간 뒤 오디오를 켜고 곡을 흘려보낸다. 그사이 상태가 바뀌면 아무 일도 하지 않는다. */
  function launch(delay) {
    session += 1;
    const token = session;
    const begin = () => {
      if (token !== session) return;
      Sound.wake().then(() => {
        if (token !== session) return;
        waiting = false;
        Clock.run();
      });
    };
    waiting = delay > 0;
    if (waiting) setTimeout(begin, delay); else begin();
  }

  function resetRound() {
    session += 1;
    waiting = false;
    chart = buildSong(SONGS[songIndex]);
    nextEvent = 0;
    firstNote = 0;
    stats = newStats();
    flash = null;
    bursts = [];
    lanes.forEach((lane) => { lane.holders.clear(); lane.time = -9; });
    Clock.reset(-Math.max(TIMING.countIn * chart.beat, SONGS[songIndex].approach) - 0.3);
  }

  function newGame() {
    resetRound();
    mode = 'playing';
    ui.overlay.hidden = true;
    renderPanel();
    Sound.wake(); // 입력 처리 중에 바로 켜야 브라우저가 소리를 허용한다
    Sound.newTrack();
    launch(0);
  }

  function pause() {
    if (mode !== 'playing') return;
    session += 1;
    waiting = false;
    Clock.freeze();
    Sound.sleep();
    lanes.forEach((lane) => lane.holders.clear());
    mode = 'paused';
    renderPanel();
    showOverlay(TEXT.paused);
  }

  function resume() {
    mode = 'playing';
    ui.overlay.hidden = true;
    renderPanel();
    launch(TIMING.resumeMs);
  }
  const togglePause = () => { if (mode === 'paused') resume(); else pause(); };

  function selectSong(index) {
    if (mode !== 'start') return;
    songIndex = index;
    resetRound();
    renderPanel();
    draw(Clock.read());
  }

  function openSongs() {
    Sound.newTrack(); // 멈춰 둔 곡의 남은 소리를 버린다
    mode = 'start';
    resetRound();
    renderPanel();
    showOverlay(TEXT.start);
  }

  function finish() {
    const isRecord = stats.score > best;
    if (isRecord) {
      best = stats.score;
      Store.save(KEYS.best, best);
    }
    mode = 'gameover';
    Clock.freeze();
    ui.grade.textContent = gradeOf(accuracy());
    const rows = [['점수', stats.score], ['정확도', `${accuracy().toFixed(1)}%`], [TEXT.maxCombo, stats.maxCombo], ...[...JUDGES, MISS].map(({ id, label }) => [label, stats.counts[id]])];
    ui.tally.replaceChildren(...rows.flatMap(([name, value]) => [element('dt', '', name), element('dd', '', String(value))]));
    renderPanel();
    showOverlay({ ...TEXT.over, title: SONGS[songIndex].name, text: isRecord ? TEXT.record : '' });
    Sound.effect('clear');
  }

  function pumpAudio() {
    if (mode !== 'playing' || !Clock.isRunning()) return;
    const time = Clock.read();
    while (nextEvent < chart.events.length && chart.events[nextEvent].time < time + TIMING.lookahead) {
      const event = chart.events[nextEvent];
      const at = Clock.audioTime(event.time);
      if (at !== null) Sound.schedule(event, at);
      else if (event.time > time) return; // 오디오가 켜지면 이어서 예약할 수 있게 남겨 둔다
      nextEvent += 1;
    }
  }

  function applyJudge(note, judge, time) {
    note.judge = judge;
    stats.counts[judge.id] += 1;
    if (judge === MISS) stats.combo = 0;
    else {
      stats.combo += 1;
      stats.maxCombo = Math.max(stats.maxCombo, stats.combo);
      stats.score += judge.points * multiplier() * (isFever(time) ? FEVER.multiplier : 1);
      bursts.push({ lane: note.lane, time, judge });
    }
    if (!isFever(time)) {
      stats.gauge = clamp(stats.gauge + judge.gauge, 0, FEVER.full);
      if (stats.gauge >= FEVER.full) {
        stats.gauge = 0;
        stats.feverUntil = time + FEVER.beats * chart.beat;
        Sound.effect('fever');
      }
    }
    flash = { judge, time, offset: judge === MISS ? 0 : time - note.time };
    renderStats();
  }

  function press(lane, holder, stamp) {
    if (mode !== 'playing') return;
    const time = Clock.isRunning() ? Clock.at(stamp) : Clock.read();
    lanes[lane].holders.add(holder);
    lanes[lane].time = time;
    if (!Clock.isRunning()) return;
    let target = null;
    for (let i = firstNote; i < chart.notes.length && chart.notes[i].time <= time + HIT_WINDOW; i += 1) {
      const note = chart.notes[i];
      if (note.lane !== lane || note.judge || time - note.time > HIT_WINDOW) continue;
      if (!target || Math.abs(note.time - time) < Math.abs(target.time - time)) target = note;
    }
    if (!target) return; // 헛손질은 벌하지 않는다
    const offset = Math.abs(target.time - time);
    applyJudge(target, JUDGES.find(({ window: limit }) => offset <= limit), time);
    Sound.effect('tap');
  }
  const release = (holder) => lanes.forEach((lane) => lane.holders.delete(holder));

  function update(time) {
    // 입력 이벤트가 늦게 도착해도 판정할 수 있도록 판정 창을 완전히 지난 음표만 놓친 것으로 본다
    while (firstNote < chart.notes.length) {
      const note = chart.notes[firstNote];
      if (!note.judge) {
        if (time - note.time <= HIT_WINDOW) break;
        applyJudge(note, MISS, time);
        Sound.effect('dull');
      }
      firstNote += 1;
    }
    bursts = bursts.filter((burst) => time - burst.time < BURST_SEC);
    if (time >= chart.duration) finish();
  }

  /* ===== 그리기 ===== */
  const BURST_SEC = 0.4;
  const VIEW = {
    laneMax: 460, laneRatio: 0.8,   // 레인 전체 폭의 상한(px)과 무대 높이에 대한 비율
    sideMin: 170,                   // 양옆 그림을 그릴 최소 폭
    gauge: 14, padRatio: 0.15, padMin: 62, padMax: 92,
  };
  let size = { w: 0, h: 0, ratio: 1, x: 0, lane: 0, lineY: 0 };

  function measure() {
    const w = ui.stage.clientWidth;
    const h = ui.stage.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    ui.view.width = Math.round(w * ratio);
    ui.view.height = Math.round(h * ratio);
    const total = Math.min(w, VIEW.laneMax, h * VIEW.laneRatio) >= w * 0.8 ? w : Math.min(VIEW.laneMax, h * VIEW.laneRatio);
    size = { w, h, ratio, x: (w - total) / 2, lane: total / LANES, lineY: h - clamp(h * VIEW.padRatio, VIEW.padMin, VIEW.padMax) };
  }

  function rect(x, y, w, h, fill, line = 0) {
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
    if (line) { g.strokeStyle = COLOR.ink; g.lineWidth = line; g.strokeRect(x, y, w, h); }
  }
  function disc(x, y, r, fill, line = 0, stroke = COLOR.ink) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.strokeStyle = stroke; g.lineWidth = line; g.stroke(); }
  }
  function label(text, x, y, fontSize, fill, { align = 'center', outline = null, weight = 900 } = {}) {
    g.font = `${weight} ${fontSize}px "Pretendard", "Malgun Gothic", system-ui, sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    if (outline) {
      g.lineJoin = 'round';
      g.lineWidth = Math.max(4, fontSize * 0.22);
      g.strokeStyle = outline;
      g.strokeText(text, x, y);
    }
    g.fillStyle = fill;
    g.fillText(text, x, y);
  }

  function drawMark(mark, x, y, r) {
    g.fillStyle = COLOR.card;
    g.beginPath();
    if (mark === 'circle') g.arc(x, y, r, 0, Math.PI * 2);
    else if (mark === 'triangle') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 1.2, y + r * 0.9); g.lineTo(x - r * 1.2, y + r * 0.9); }
    else if (mark === 'diamond') { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); }
    else g.rect(x - r * 2, y - r * 0.45, r * 4, r * 0.9);
    g.fill();
  }

  /** 왼쪽: 곡과 함께 도는 LP. 바늘이 곡의 진행을 가리킨다. */
  function drawRecord(time) {
    const song = SONGS[songIndex];
    const r = Math.min(size.x * 0.43, size.h * 0.3);
    const x = size.x * 0.48;
    const y = size.h * 0.4;
    rect(x - r * 1.08 + 5, y - r * 1.08 + 5, r * 2.16, r * 2.16, COLOR.ink);
    rect(x - r * 1.08, y - r * 1.08, r * 2.16, r * 2.16, song.color, 2.5);
    disc(x, y, r, COLOR.ink);
    [0.9, 0.8, 0.7, 0.6, 0.5].forEach((ratio) => disc(x, y, r * ratio, null, 1, '#5a5349'));
    g.save();
    g.translate(x, y);
    g.rotate(REDUCED_MOTION ? 0 : time * Math.PI * 1.1); // 33회전
    disc(0, 0, r * 0.36, COLOR.gold, 2);
    rect(-r * 0.24, -r * 0.22, r * 0.48, r * 0.09, COLOR.ink);
    rect(-r * 0.16, r * 0.14, r * 0.32, r * 0.05, COLOR.ink);
    disc(0, 0, r * 0.05, COLOR.card);
    g.restore();
    const progress = clamp(time / chart.end, 0, 1);
    const pivot = [x + r * 0.95, y - r * 0.92];
    const reach = r * (0.92 - progress * 0.5);
    const tip = [x + reach * Math.cos(0.5), y + reach * Math.sin(0.5)];
    for (const [color, width] of [[COLOR.ink, 8], [COLOR.shade, 4]]) {
      g.beginPath();
      g.moveTo(...pivot);
      g.lineTo(...tip);
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.stroke();
    }
    disc(...pivot, r * 0.09, COLOR.card, 2.5);
    label(song.name, x, y + r * 1.08 + 30, 22, COLOR.ink);
    label(TEXT.songMeta(song), x, y + r * 1.08 + 54, 13, COLOR.muted, { weight: 700 });
  }

  /** 오른쪽: 오선지 위에 적는 판정 집계 */
  function drawTally() {
    const left = size.x + size.lane * LANES;
    const width = size.w - left;
    const x = left + width * 0.14;
    const right = size.w - width * 0.12;
    const colors = [COLOR.red, COLOR.teal, COLOR.mustard, COLOR.muted];
    [...JUDGES, MISS].forEach(({ id, label: name }, i) => {
      const y = size.h * 0.18 + i * 58;
      for (let k = 0; k < 5; k += 1) rect(x, y - 20 + k * 10, right - x, 1, COLOR.line);
      rect(x, y - 13, 6, 26, colors[i]);
      label(name, x + 14, y, 15, COLOR.ink, { align: 'left', outline: COLOR.paper });
      label(String(stats.counts[id]), right, y, 24, COLOR.ink, { align: 'right', outline: COLOR.paper });
    });
  }

  const noteY = (noteTime, time) => size.lineY * (1 - (noteTime - time) / SONGS[songIndex].approach);

  function drawLanes(time) {
    const { x, lane, lineY, h } = size;
    const width = lane * LANES;
    const fever = mode === 'playing' && isFever(time);
    if (x > 0) rect(x + 5, 0, width, h, COLOR.ink);
    LANE_STYLE.forEach(({ color }, i) => {
      rect(x + i * lane, 0, lane, h, i % 2 ? COLOR.paper : COLOR.card);
      const held = lanes[i].holders.size > 0;
      if (held) { g.globalAlpha = 0.2; rect(x + i * lane, 0, lane, lineY, color); g.globalAlpha = 1; }
    });
    // 박자선: 마디 첫 박은 굵게
    const firstBeat = Math.ceil(time / chart.beat);
    for (let beat = firstBeat; noteY(beat * chart.beat, time) > 0; beat += 1) {
      const isBar = ((beat % BEATS_PER_BAR) + BEATS_PER_BAR) % BEATS_PER_BAR === 0;
      rect(x, noteY(beat * chart.beat, time) - 1, width, isBar ? 2.5 : 1, COLOR.line);
    }
    for (let i = 1; i < LANES; i += 1) rect(x + i * lane - 0.75, 0, 1.5, lineY, COLOR.ink);
    if (x > 0) [x, x + width].forEach((edge) => rect(edge - 1.25, 0, 2.5, h, COLOR.ink));

    // 판정선과 누르는 판
    LANE_STYLE.forEach(({ color, key }, i) => {
      const held = lanes[i].holders.size > 0;
      const left = x + i * lane;
      rect(left, lineY, lane, h - lineY, held ? COLOR.ink : color);
      const middle = (lineY + 6 + h) / 2;
      label(key, left + lane / 2, middle - 7, clamp(lane * 0.3, 20, 30), COLOR.card);
      label(String(i + 1), left + lane / 2, middle + 15, 12, COLOR.card, { weight: 700 });
      rect(left - 0.75, lineY, 1.5, h - lineY, COLOR.ink);
    });
    rect(x, lineY - 4, width, 8, COLOR.ink);

    // 피버 게이지
    const fill = fever ? (stats.feverUntil - time) / (FEVER.beats * chart.beat) : stats.gauge / FEVER.full;
    rect(x, 0, width, VIEW.gauge, COLOR.card);
    rect(x, 0, width * clamp(fill, 0, 1), VIEW.gauge, fever ? COLOR.red : COLOR.gold);
    rect(x, VIEW.gauge, width, 2.5, COLOR.ink);
  }

  function drawNotes(time) {
    const { x, lane } = size;
    const height = clamp(lane * 0.26, 18, 28);
    g.save();
    g.beginPath();
    g.rect(x, VIEW.gauge + 2.5, lane * LANES, size.h);
    g.clip();
    for (let i = firstNote; i < chart.notes.length; i += 1) {
      const note = chart.notes[i];
      const y = noteY(note.time, time);
      if (y < -height) break;
      if (note.judge && note.judge !== MISS) continue;
      const { color, mark } = LANE_STYLE[note.lane];
      const left = x + note.lane * lane + lane * 0.07;
      rect(left + 3, y - height / 2 + 3, lane * 0.86, height, COLOR.ink);
      rect(left, y - height / 2, lane * 0.86, height, color, 2.5);
      drawMark(mark, left + lane * 0.43, y, height * 0.24);
    }
    g.restore();
  }

  function drawBursts(time) {
    for (const { lane, time: born, judge } of bursts) {
      const age = clamp((time - born) / BURST_SEC, 0, 1);
      const x = size.x + (lane + 0.5) * size.lane;
      const spread = size.lane * (0.22 + 0.4 * (1 - (1 - age) ** 2));
      g.globalAlpha = 1 - age;
      disc(x, size.lineY, spread, null, 6 * (1 - age) + 1, LANE_STYLE[lane].color);
      if (judge === JUDGES[0] && !REDUCED_MOTION) {
        for (let i = 0; i < 8; i += 1) {
          const angle = (i / 8) * Math.PI * 2 + lane;
          disc(x + Math.cos(angle) * spread * 1.4, size.lineY + Math.sin(angle) * spread * 1.4, 4.5 * (1 - age) + 1, COLOR.gold, 1.5);
        }
      }
      g.globalAlpha = 1;
    }
  }

  function drawFeedback(time) {
    const x = size.w / 2;
    const y = size.lineY * 0.56;
    const unit = clamp(size.lane * 0.36, 24, 40);
    if (stats.combo >= 3) {
      label(String(stats.combo), x, y - unit * 1.35, unit * 1.5, COLOR.ink, { outline: COLOR.card });
      if (multiplier() > 1) label(`x${multiplier()}`, x + unit * 2.1, y - unit * 1.6, unit * 0.7, COLOR.red, { outline: COLOR.card });
    }
    if (flash && time - flash.time < 0.55) {
      const age = time - flash.time;
      const pop = REDUCED_MOTION ? 1 : 1 + 0.25 * Math.max(0, 1 - age / 0.09);
      const colors = { perfect: COLOR.red, great: COLOR.teal, good: COLOR.mustard, miss: COLOR.muted };
      label(flash.judge.label, x, y, unit * pop, colors[flash.judge.id], { outline: COLOR.card });
      if (flash.judge !== MISS && flash.judge !== JUDGES[0]) label(flash.offset < 0 ? TEXT.early : TEXT.late, x, y + unit * 0.85, unit * 0.45, COLOR.ink, { outline: COLOR.card });
    }
    if (isFever(time)) label(TEXT.fever, x, VIEW.gauge + 24, 20, COLOR.red, { outline: COLOR.card });
    const beats = Math.ceil(-time / chart.beat);
    if (waiting) label(TEXT.ready, x, size.lineY * 0.32, unit * 1.6, COLOR.ink, { outline: COLOR.gold });
    else if (beats > 0 && beats <= TIMING.countIn) label(String(beats), x, size.lineY * 0.4, unit * 2.6, COLOR.ink, { outline: COLOR.gold });
  }

  function draw(time) {
    g.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    rect(0, 0, size.w, size.h, COLOR.paper);
    if (size.x >= VIEW.sideMin) {
      drawRecord(time);
      drawTally();
    }
    drawLanes(time);
    drawNotes(time);
    drawBursts(time);
    drawFeedback(time);
  }

  function frame() {
    if (mode === 'playing' && isGuideOpen()) pause(); // 설명을 읽는 동안 음표를 놓치지 않게 한다
    if (mode === 'playing') {
      const time = Clock.read();
      pumpAudio();
      if (Clock.isRunning()) update(time);
      draw(time);
    }
    requestAnimationFrame(frame);
  }

  /* ===== 입력 ===== */
  function bindClick(node, handler) {
    node.addEventListener('click', () => { node.blur(); handler(); });
  }
  function toggleMute() { Sound.toggle(); renderPanel(); }
  const overlayAction = () => { if (mode === 'paused') resume(); else if (mode !== 'playing') newGame(); };

  // 한글 입력 상태에서도 동작하도록 key 대신 code를 쓴다.
  const LANE_KEYS = {
    KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3,
    Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
    Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3,
  };
  const SHORTCUTS = {
    Escape: togglePause, KeyP: togglePause, KeyM: toggleMute, Enter: overlayAction, Space: overlayAction,
    KeyR: () => { if (mode !== 'start') newGame(); },
  };
  /** 설명 창이 열려 있는 동안 뒤의 게임이 단축키로 움직이지 않게 한다. */
  const isGuideOpen = () => document.querySelector('.orca-ig-backdrop:not([hidden])') !== null;

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isGuideOpen()) return;
    if (Object.hasOwn(LANE_KEYS, event.code)) {
      const lane = LANE_KEYS[event.code];
      if (event.repeat) return;
      if (mode === 'playing') press(lane, event.code, event.timeStamp);
      else if (/\d$/.test(event.code) && lane < SONGS.length) selectSong(lane);
      return;
    }
    if (!Object.hasOwn(SHORTCUTS, event.code)) return;
    // Tab으로 고른 버튼·링크의 Space/Enter는 브라우저 기본 동작에 맡긴다.
    if ((event.code === 'Space' || event.code === 'Enter') && event.target instanceof Element && event.target.closest('button, a')) return;
    event.preventDefault();
    if (!event.repeat) SHORTCUTS[event.code]();
  });
  window.addEventListener('keyup', (event) => release(event.code));

  ui.view.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const lane = Math.floor((event.clientX - ui.view.getBoundingClientRect().left - size.x) / size.lane);
    if (lane >= 0 && lane < LANES) press(lane, `pointer${event.pointerId}`, event.timeStamp);
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (event) => release(`pointer${event.pointerId}`));

  bindClick(ui.pause, togglePause);
  bindClick(ui.restart, newGame);
  bindClick(ui.mute, toggleMute);
  bindClick(ui.button, overlayAction);
  bindClick(ui.pick, openSongs);

  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new ResizeObserver(() => { measure(); draw(Clock.read()); }).observe(ui.stage);
  setInterval(pumpAudio, TIMING.pumpMs);

  /* ===== 시작 ===== */
  resetRound();
  measure();
  renderPanel();
  showOverlay(TEXT.start);
  draw(Clock.read());
  requestAnimationFrame(frame);
})();
