(() => {
  'use strict';

  // 비밀 라운지 20종 + 칩 벌기 4종 공용 무료 연습 칩 지갑 (현금 가치 없음)
  // 보유 칩의 기준은 WALLET_KEY 하나이며, legacyKey는 최초 1회 이전할 때만 읽는다.
  const WALLET_KEY = 'orcaArcade.chips';
  const EARNED_KEY = 'orcaArcade.earnedChips';
  const DEFAULT_CHIPS = 500;

  const BETTING_GAMES = [
    { id: 'twenty-one', legacyKey: 'orcaArcade.twentyOne.chips' },
    { id: 'blind-duel', legacyKey: 'orcaArcade.blindDuel.chips' },
    { id: 'draw-poker', legacyKey: 'orcaArcade.drawPoker.chips' },
    { id: 'high-low', legacyKey: 'orcaArcade.highLow.chips' },
    { id: 'point-nine', legacyKey: 'orcaArcade.pointNine.chips' },
    { id: 'odd-even', legacyKey: 'orcaArcade.oddEven.chips' },
    { id: 'track-race', legacyKey: 'orcaArcade.trackRace.chips' },
    { id: 'spin-wheel', legacyKey: 'orcaArcade.spinWheel.chips' },
    { id: 'crash-rocket', legacyKey: 'orcaArcade.crashRocket.chips' },
    { id: 'mine-gems', legacyKey: 'orcaArcade.mineGems.chips' },
    { id: 'triple-reels', legacyKey: 'orcaArcade.tripleReels.chips' },
    { id: 'shell-game', legacyKey: 'orcaArcade.shellGame.chips' },
    { id: 'step-tower', legacyKey: 'orcaArcade.stepTower.chips' },
    { id: 'over-under-seven', legacyKey: 'orcaArcade.overUnderSeven.chips' },
    { id: 'penalty-shot', legacyKey: 'orcaArcade.penaltyShot.chips' },
    { id: 'coin-flip', legacyKey: 'orcaArcade.coinFlip.chips' },
    { id: 'peak-duel', legacyKey: 'orcaArcade.peakDuel.chips' },
    { id: 'tri-dice', legacyKey: 'orcaArcade.triDice.chips' },
    { id: 'pin-drop', legacyKey: 'orcaArcade.pinDrop.chips' },
    { id: 'hand-duel', legacyKey: 'orcaArcade.handDuel.chips' },
  ];

  /** 0 이상의 안전한 정수로 정리하고, 쓸 수 없는 값이면 null */
  function toCount(value) {
    if (value === null || value === undefined || value === '') return null;
    const n = Math.floor(Number(value));
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }

  function readCount(key) {
    try {
      return toCount(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function writeCount(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // 시크릿 모드 등 저장 불가 환경 무시
    }
  }

  let lastKnown = DEFAULT_CHIPS; // 저장이 막힌 환경에서도 한 페이지 안에서는 잔액을 유지한다

  function setBalance(value) {
    const n = Math.floor(Number(value));
    if (!Number.isSafeInteger(n)) return getBalance(); // NaN·Infinity로 지갑을 망가뜨리지 않는다
    lastKnown = Math.max(0, n);
    writeCount(WALLET_KEY, lastKnown);
    return lastKnown;
  }

  function getBalance() {
    const stored = readCount(WALLET_KEY);
    if (stored !== null) lastKnown = stored;
    return lastKnown;
  }

  /** 공용 지갑이 없던 기존 사용자는 게임별 잔액 중 최고값으로 한 번만 초기화한다 */
  function migrate() {
    if (readCount(WALLET_KEY) !== null) return;
    const legacy = BETTING_GAMES.map((g) => readCount(g.legacyKey)).filter((n) => n !== null);
    if (legacy.length) setBalance(Math.max(...legacy));
  }

  const listeners = [];
  const notify = () => {
    const balance = getBalance();
    listeners.forEach((fn) => fn(balance));
  };
  // 다른 탭에서 바뀌었거나, 뒤로 가기로 예전 화면이 그대로 복원된 경우
  window.addEventListener('storage', (event) => { if (event.key === WALLET_KEY) notify(); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) notify(); });

  migrate();

  window.ORCA_CHIP_BANK = {
    WALLET_KEY,
    games: BETTING_GAMES.map((g) => g.id),
    getBalance,
    setBalance,
    /** 칩 벌기 보상·벌점을 반영하고 새 보유 잔액을 돌려준다 */
    addChips(delta) {
      const amount = Math.trunc(Number(delta)) || 0;
      if (amount === 0) return getBalance();
      writeCount(EARNED_KEY, Math.max(0, this.getEarned() + amount));
      return setBalance(getBalance() + amount);
    },
    /** 칩 벌기 누적 기록 (통계용, 보유 칩과 별개) */
    getEarned() {
      return readCount(EARNED_KEY) ?? 0;
    },
    getBalances() {
      const chips = getBalance();
      return BETTING_GAMES.map((g) => ({ id: g.id, chips }));
    },
    /** 이 페이지 밖에서 잔액이 바뀌면 fn(balance)를 부른다 */
    onChange(fn) {
      listeners.push(fn);
    },
  };
})();
