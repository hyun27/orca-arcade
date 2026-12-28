(() => {
  'use strict';

  // 배팅 게임 5종을 위한 친절한 초보자 용어 해설 및 백룸 라운지 메타데이터
  window.ORCA_BETTING_GLOSSARY = {
    ko: {
      'twenty-one': [
        ['히트 (Hit)', '카드를 1장 더 받습니다. 합이 21에 가까워지지만 넘어가면 패배합니다.'],
        ['스탠드 (Stand)', '더 받지 않고 현재 숫자로 딜러와 승부합니다.'],
        ['더블 다운 (Double Down)', '베팅을 2배로 올리는 대신 카드를 딱 1장만 더 받고 바로 멈춥니다.'],
        ['버스트 (Bust)', '카드 합이 21을 넘는 것. 즉시 패배합니다.'],
        ['내추럴 21', '처음 받은 2장이 A + (10·J·Q·K)로 바로 21인 최고 패! 배당이 1.5배(3:2)입니다.'],
        ['푸시 (Push)', '딜러와 합이 똑같아 무승부! 건 칩을 그대로 돌려받습니다.'],
      ],
      'blind-duel': [
        ['참가비 (Ante)', '판을 시작할 때 양쪽이 기본으로 내는 입장 칩(20칩)입니다.'],
        ['체크 (Check)', '추가 칩을 내지 않고 차례를 넘깁니다.'],
        ['콜 (Call)', '상대가 올린 만큼 칩을 똑같이 내고 승부를 봅니다.'],
        ['레이즈 (Raise)', '판돈을 키워 상대를 압박합니다. 좋은 패 같을 때나 블러핑할 때 씁니다.'],
        ['폴드 (Fold)', '이번 판을 포기합니다. 이미 낸 칩은 잃고 다음 판으로 넘어갑니다.'],
        ['10 폴드 벌칙', '내 카드가 가장 강한 10인데 겁먹고 포기하면 50칩 추가 벌칙을 냅니다!'],
      ],
      'draw-poker': [
        ['딜 (Deal)', '카드 5장을 처음 받는 것입니다.'],
        ['홀드 (Hold)', '마음에 들어 바꾸지 않고 그대로 남길 카드를 고정합니다.'],
        ['드로우 (Draw)', '홀드하지 않은 나머지 카드를 새 카드로 딱 1번 바꿉니다.'],
        ['잭 이상 원페어', 'J·Q·K·A 중 같은 숫자가 2장만 모여도 기본 배당을 받는 최소 당첨 기준입니다.'],
        ['족보 요약', '원페어 < 투페어 < 트리플 < 스트레이트(연속) < 플러시(같은 무늬) < 풀하우스(3+2) < 포카드 < 스트레이트 플러시 < 로열 플러시'],
      ],
      'high-low': [
        ['높음 (Higher) / 낮음 (Lower)', '다음에 뒤집힐 카드가 지금 카드보다 큰지 작은지 찍습니다.'],
        ['카드 순서', 'A(1)가 가장 낮고 K(13)가 가장 높습니다. 같은 숫자가 나오면 무승부로 이어갑니다.'],
        ['배율', '성공할 확률이 낮은 쪽을 맞힐수록 배율이 크게 올라갑니다.'],
        ['캐시아웃 (Cash Out)', '욕심내지 않고 지금까지 불어난 상금을 안전하게 지갑에 챙깁니다!'],
      ],
      'point-nine': [
        ['점수 계산', 'A=1, 2~9=숫자 그대로, 10·J·Q·K=0. 합계의 일의 자리만 봅니다 (예: 7+8=15 → 5점).'],
        ['플레이어 / 뱅커', '내가 직접 조작하는 패가 아니라, 어느 쪽이 9에 더 가까울지 골라 베팅하는 게임입니다.'],
        ['내추럴 (8·9)', '처음 두 장 합이 8이나 9면 셋째 카드 없이 바로 승부가 납니다.'],
        ['뱅커 0.95:1 배당', '규칙상 뱅커가 아주 살짝 유리해서 이겼을 때 5% 수수료를 뗀 0.95배로 지급합니다.'],
        ['무승부 (Tie)', '둘이 똑같이 나오면 무승부에 건 쪽만 8배를 받고, 플레이어·뱅커 칩은 그대로 돌려받습니다.'],
      ],
      'odd-even': [
        ['홀 / 짝', '주사위 두 개를 굴린 합이 홀수(3·5·7·9·11)인지 짝수(2·4·6·8·10·12)인지 맞힙니다. (1:1 배당)'],
        ['더블 (Double)', '두 주사위 눈이 똑같이 나오면(예: 4+4) 5:1 배당을 받습니다!'],
      ],
      'track-race': [
        ['배당률 (2×~8×)', '우승 확률이 높은 1번 번개는 2×, 느리지만 한 방이 있는 5번 유령은 8× 배당을 줍니다.'],
        ['칩 리필', '칩이 떨어지면 광석 부수기·설거지·택배 분류로 다시 채울 수 있습니다.'],
      ],
      'spin-wheel': [
        ['빨강 / 검정 / 홀 / 짝', '적중 시 2배(2×) 배당을 받습니다. (0 골드는 빨강·검정·홀·짝에서 제외)'],
        ['0 (골드)', '가장 좁은 황금 칸에 멈추면 10배(10×) 대박 배당을 받습니다!'],
      ],
      'crash-rocket': [
        ['배율 곡선', '1.00×부터 계속 올라가다가 랜덤한 시점에 폭발합니다. (최대 15×)'],
        ['탈출 (Cash Out)', '폭발하기 전에 Space 또는 탈출 버튼으로 현재 배율을 확정합니다. 정산 후에도 실제 폭발 지점까지 지켜볼 수 있습니다.'],
      ],
      'mine-gems': [
        ['보석(◆) / 폭탄(×)', '5×5 칸 중 폭탄 4개를 피해 보석을 열 때마다 배율이 올라갑니다.'],
        ['챙기기', '언제든 멈추고 현재 배율만큼 칩을 챙길 수 있습니다.'],
      ],
      'triple-reels': [
        ['배당표', '같은 기호 2개는 2×, 3개는 ● 4× · ▲ 5× · ★ 8× · ◆ 12× · 7 20×입니다.'],
      ],
      'shell-game': [
        ['3× 배당', '3개 컵 중 공이 든 컵을 맞히면 베팅의 3배를 받습니다.'],
      ],
      'step-tower': [
        ['층 배율', '1층 1.3× → 2층 1.8× → 3층 2.6× → 4층 3.8× → 5층 5.5× → 6층 8.0×'],
        ['챙기기', '언제든 Space 또는 챙기기 버튼으로 현재 배율을 확정할 수 있습니다.'],
      ],
      'over-under-seven': [
        ['7 미만 / 7 초과', '주사위 두 개 합이 2~6 또는 8~12일 때 2× 배당입니다.'],
        ['딱 7', '합이 정확히 7이면 5× 배당을 받습니다.'],
      ],
      'penalty-shot': [
        ['3방향 슛', '1(좌) · 2(중) · 3(우) 중 한 곳으로 찹니다. 골키퍼가 다른 곳으로 뛰면 2× 배당!'],
      ],
      'coin-flip': [
        ['앞 / 뒤', '1(앞) 또는 2(뒤)를 선택해 2× 배당과 연승에 도전하세요.'],
      ],
      'peak-duel': [
        ['해 (SUN) / 달 (MOON)', '더 높은 카드가 나올 쪽을 고릅니다. 적중 시 2× 배당, 무승부가 나오면 베팅액의 50%를 돌려받습니다.'],
        ['무승부 (TIE)', '양쪽 카드 숫자가 똑같이 나오면 11× 배당을 받습니다.'],
      ],
      'tri-dice': [
        ['소 (4~10) / 대 (11~17)', '주사위 3개 합이 소 또는 대이면 2× 배당입니다. 단, 트리플(세 눈 동일)은 제외됩니다.'],
        ['트리플 (Triple)', '주사위 3개 눈이 모두 같으면 24× 고배당을 받습니다.'],
      ],
      'pin-drop': [
        ['배율 슬롯', '8줄 핀을 통과한 공이 바닥 9개 슬롯 중 어디에 떨어지는지에 따라 0.5×~8× 배당이 정산됩니다.'],
        ['투하 위치', '상단 5개 위치 중 원하는 곳에서 공을 떨어뜨릴 수 있으며 모든 반사는 물리 시뮬레이션과 순수 랜덤입니다.'],
      ],
      'hand-duel': [
        ['가위 / 바위 / 보', '1(가위) · 2(바위) · 3(보)으로 대결해 승리 2×, 무승부 1×(전액 반환), 패배 0으로 정산됩니다.'],
      ],
    },
    en: {
      'twenty-one': [
        ['Hit', 'Draw one more card to get closer to 21.'],
        ['Stand', 'Keep your current total and let the dealer play.'],
        ['Double Down', 'Double your bet, take exactly one more card, then stand automatically.'],
        ['Bust', 'Going over 21—you lose the round immediately.'],
        ['Natural 21', 'Opening two cards totaling 21 (Ace + 10/J/Q/K). Pays 3:2!'],
        ['Push', 'A tie with the dealer—your bet is returned.'],
      ],
      'blind-duel': [
        ['Ante', 'The mandatory 20-chip entry bet both sides pay each round.'],
        ['Check', 'Pass the action without adding extra chips.'],
        ['Call', 'Match the opponent’s raise to go to showdown.'],
        ['Raise', 'Increase the pot to apply pressure or bluff.'],
        ['Fold', 'Give up the round and forfeit chips already in the pot.'],
        ['10-Fold Penalty', 'Folding while holding a 10 triggers an extra 50-chip penalty!'],
      ],
      'draw-poker': [
        ['Deal', 'Receive your starting 5-card hand.'],
        ['Hold', 'Lock cards you want to keep before the swap.'],
        ['Draw', 'Replace all unheld cards once.'],
        ['Jacks or Better', 'A pair of J, Q, K, or A is the minimum winning hand.'],
        ['Hand Order', 'Pair < Two Pair < 3 of a Kind < Straight < Flush < Full House < 4 of a Kind < Straight Flush < Royal Flush'],
      ],
      'high-low': [
        ['Higher / Lower', 'Guess whether the next card beats or falls below the current card.'],
        ['Card Order', 'A (1) is lowest and K (13) is highest. Ties keep your streak alive.'],
        ['Multiplier', 'Riskier guesses award larger multipliers based on remaining cards.'],
        ['Cash Out', 'Lock in your accumulated winnings safely before a miss wipes the round.'],
      ],
      'point-nine': [
        ['Scoring', 'A=1, 2–9=face value, 10/J/Q/K=0. Only the ones digit counts (e.g. 7+8=15 → 5).'],
        ['Player vs Banker', 'Two automated hands—pick which side lands closer to 9.'],
        ['Natural (8 or 9)', 'An opening 2-card total of 8 or 9 ends the round immediately.'],
        ['Banker 0.95:1', 'Banker has a tiny rule edge, so wins pay 0.95:1.'],
        ['Tie', 'Pays 8:1 if you bet Tie; Player/Banker bets are refunded on a tie.'],
      ],
      'odd-even': [
        ['Odd / Even', 'Predict whether the sum of two dice is odd or even (1:1 payout).'],
        ['Double', 'Both dice showing the same number pays 5:1!'],
      ],
      'track-race': [
        ['Odds (2×–8×)', 'Faster runners like Bolt pay 2×; underdogs like Ghost pay 8×.'],
        ['Free Chips', 'Refill anytime via Ore Break, Dish Dash, or Parcel Sort.'],
      ],
      'spin-wheel': [
        ['Red / Black / Odd / Even', 'Pays 2× when matched (0 Gold does not count as odd/even/red/black).'],
        ['0 (Gold)', 'Landing on the gold 0 pocket pays 10×!'],
      ],
      'crash-rocket': [
        ['Multiplier Curve', 'Climbs from 1.00× until a random crash point (MAX 15×).'],
        ['Cash Out', 'Press Space or click Cash Out before it crashes to lock in your win. The rocket keeps flying to its real crash point.'],
      ],
      'mine-gems': [
        ['Gems (◆) / Bombs (×)', 'Avoid 4 hidden bombs on the 5×5 grid to grow your multiplier.'],
        ['Cash Out', 'Stop anytime to claim your current payout.'],
      ],
      'triple-reels': [
        ['Paytable', '2 matching = 2× · 3 matching: ● 4× · ▲ 5× · ★ 8× · ◆ 12× · 7 20×.'],
      ],
      'shell-game': [
        ['3× Payout', 'Find the hidden ball among 3 cups to win 3× your bet.'],
      ],
      'step-tower': [
        ['Floor Multipliers', 'F1 1.3× → F2 1.8× → F3 2.6× → F4 3.8× → F5 5.5× → F6 8.0×'],
        ['Cash Out', 'Press Space or click Cash Out anytime to claim your winnings.'],
      ],
      'over-under-seven': [
        ['Under / Over 7', 'Two-dice sum of 2–6 or 8–12 pays 2×.'],
        ['Exact 7', 'Hitting exactly 7 pays 5×!'],
      ],
      'penalty-shot': [
        ['3-Way Shot', 'Shoot 1 (Left), 2 (Center), or 3 (Right). Beat the keeper for 2×!'],
      ],
      'coin-flip': [
        ['Heads / Tails', 'Pick 1 (Heads) or 2 (Tails) for a quick 2× flip and streak.'],
      ],
      'peak-duel': [
        ['SUN / MOON', 'Pick the higher card side for 2×. If it ties, 50% of your bet is refunded.'],
        ['TIE', 'Both sides revealing the same rank pays 11×!'],
      ],
      'tri-dice': [
        ['Small (4–10) / Big (11–17)', 'Pays 2× based on the three-dice sum. Triples count as a loss on Small/Big.'],
        ['Triple', 'All three dice showing the same face pays 24×!'],
      ],
      'pin-drop': [
        ['Slot Multipliers', 'The ball bounces through 8 peg rows into 9 slots paying 0.5× up to 8×.'],
        ['Drop Lanes', 'Pick any of 5 top lanes; bounces use physics plus pure randomness with no rigging.'],
      ],
      'hand-duel': [
        ['Scissors / Rock / Paper', 'Pick 1, 2, or 3: Win pays 2×, Tie refunds 1×, Loss pays 0.'],
      ],
    },
  };
})();
