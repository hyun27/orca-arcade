(() => {
  'use strict';

  // 무료 연습 칩 공용 지갑 (현금 가치 없음)
  const BETTING_GAMES = [
    { id: 'twenty-one', chipsKey: 'orcaArcade.twentyOne.chips', bestKey: 'orcaArcade.twentyOne.best', defaultChips: 500 },
    { id: 'blind-duel', chipsKey: 'orcaArcade.blindDuel.chips', bestKey: 'orcaArcade.blindDuel.best', defaultChips: 500 },
    { id: 'draw-poker', chipsKey: 'orcaArcade.drawPoker.chips', bestKey: 'orcaArcade.drawPoker.best', defaultChips: 500 },
    { id: 'high-low', chipsKey: 'orcaArcade.highLow.chips', bestKey: 'orcaArcade.highLow.best', defaultChips: 500 },
    { id: 'point-nine', chipsKey: 'orcaArcade.pointNine.chips', bestKey: 'orcaArcade.pointNine.best', defaultChips: 500 },
    { id: 'odd-even', chipsKey: 'orcaArcade.oddEven.chips', bestKey: 'orcaArcade.oddEven.best', defaultChips: 500 },
    { id: 'track-race', chipsKey: 'orcaArcade.trackRace.chips', bestKey: 'orcaArcade.trackRace.best', defaultChips: 500 },
    { id: 'spin-wheel', chipsKey: 'orcaArcade.spinWheel.chips', bestKey: 'orcaArcade.spinWheel.best', defaultChips: 500 },
    { id: 'crash-rocket', chipsKey: 'orcaArcade.crashRocket.chips', bestKey: 'orcaArcade.crashRocket.best', defaultChips: 500 },
    { id: 'mine-gems', chipsKey: 'orcaArcade.mineGems.chips', bestKey: 'orcaArcade.mineGems.best', defaultChips: 500 },
    { id: 'triple-reels', chipsKey: 'orcaArcade.tripleReels.chips', bestKey: 'orcaArcade.tripleReels.best', defaultChips: 500 },
    { id: 'shell-game', chipsKey: 'orcaArcade.shellGame.chips', bestKey: 'orcaArcade.shellGame.best', defaultChips: 500 },
    { id: 'step-tower', chipsKey: 'orcaArcade.stepTower.chips', bestKey: 'orcaArcade.stepTower.best', defaultChips: 500 },
    { id: 'over-under-seven', chipsKey: 'orcaArcade.overUnderSeven.chips', bestKey: 'orcaArcade.overUnderSeven.best', defaultChips: 500 },
    { id: 'penalty-shot', chipsKey: 'orcaArcade.penaltyShot.chips', bestKey: 'orcaArcade.penaltyShot.best', defaultChips: 500 },
    { id: 'coin-flip', chipsKey: 'orcaArcade.coinFlip.chips', bestKey: 'orcaArcade.coinFlip.best', defaultChips: 500 },
    { id: 'peak-duel', chipsKey: 'orcaArcade.peakDuel.chips', bestKey: 'orcaArcade.peakDuel.best', defaultChips: 500 },
    { id: 'tri-dice', chipsKey: 'orcaArcade.triDice.chips', bestKey: 'orcaArcade.triDice.best', defaultChips: 500 },
    { id: 'pin-drop', chipsKey: 'orcaArcade.pinDrop.chips', bestKey: 'orcaArcade.pinDrop.best', defaultChips: 500 },
    { id: 'hand-duel', chipsKey: 'orcaArcade.handDuel.chips', bestKey: 'orcaArcade.handDuel.best', defaultChips: 500 },
  ];

  const EARNED_KEY = 'orcaArcade.earnedChips';

  function readInt(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null || raw === '') return fallback;
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeInt(key, value) {
    try {
      localStorage.setItem(key, String(Math.max(0, Math.floor(value))));
    } catch {
      // 시크릿 모드 등 저장 불가 환경 무시
    }
  }

  window.ORCA_CHIP_BANK = {
    games: BETTING_GAMES.map((g) => g.id),
    getEarned() {
      return readInt(EARNED_KEY, 0);
    },
    getBalances() {
      return BETTING_GAMES.map((g) => ({
        id: g.id,
        chips: readInt(g.chipsKey, g.defaultChips),
      }));
    },
    addChips(delta) {
      const amt = Math.trunc(Number(delta) || 0);
      if (amt === 0) return this.getEarned();
      const nextEarned = Math.max(0, readInt(EARNED_KEY, 0) + amt);
      writeInt(EARNED_KEY, nextEarned);
      BETTING_GAMES.forEach((g) => {
        const cur = readInt(g.chipsKey, g.defaultChips);
        const next = Math.max(0, cur + amt);
        writeInt(g.chipsKey, next);
        const best = readInt(g.bestKey, g.defaultChips);
        if (next > best) writeInt(g.bestKey, next);
      });
      return nextEarned;
    },
  };
})();
