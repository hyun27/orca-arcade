# 인게임 매뉴얼, 비밀 라운지 및 칩 벌기 미니게임 설계 문서

> **프로젝트 성격 안내**: `Orca Arcade`는 **상업 출시 계획이 전혀 없는 순수 재미/테스트용 프로젝트**입니다.
> 현금 결제·환전·경품·유저 간 거래 기능이 없으며, 비밀 라운지의 모든 결과는 **`Math.random()` 기반 단순 랜덤**으로 동작해 **확률 조작이 전혀 없습니다.**

## 1. 주요 기능 및 코드 구조

1. **전 게임 인게임 매뉴얼 모달 (`shared/game-guide-modal.js`, `shared/betting-glossary.js`)**
   - **76종 모든 게임** 우측 하단에 `? 설명` / `? Guide` 버튼(및 `?` 단축키)을 제공합니다.
   - 허브와 동일한 `game-guides.js` / `game-guides-en.js` 데이터를 재사용합니다.
   - `비밀 라운지` 20종은 다크 브라스 테마 모달로 열리며 용어 해설과 칩 벌기(`Ore Break`, `Dish Dash`, `Parcel Sort`, `Brew Stop`) 바로가기 링크를 제공합니다.
2. **허브 비밀 라운지 (`index.html`, `style.css`, `games.js`)**
   - 일반 모드에서는 칩 게임 20종과 칩 벌기 4종을 숨겨 **52종**(`카드 (4)`: `Deck Solitaire`, `Cell Deck`, `Dice Vault`, `Web Deck`)만 표시합니다.
   - 상단 우측 `비밀 라운지` (`Secret Lounge`) 버튼 또는 `VOL. 01` 배지 **3회 클릭**으로 활성화하면, 필터 바에 **`비밀 라운지 (20)`** 카테고리가 생성되고 자동 선택됩니다.
   - 활성화 상태는 `localStorage` 키 `orcaArcade.lounge`에 저장되어 **게임에 들어갔다가 나오거나 새로고침해도 풀리지 않고 유지**됩니다.
   - `비밀 라운지` 카테고리를 선택하면 상단 그리드에 칩 게임 20종, 하단 **칩 벌기** 구역에 4종(`Ore Break`, `Dish Dash`, `Parcel Sort`, `Brew Stop`)이 표시됩니다.
3. **공용 칩 지갑 (`shared/chip-bank.js`), 공통 테마 (`shared/lounge-theme.css`), 베팅 배수 (`shared/bet-multiplier.js`)**
   - `ORCA_CHIP_BANK.addChips(delta)`가 `orcaArcade.earnedChips` 누적 기록과 함께 20개 비밀 라운지 게임의 `localStorage` 칩 키(기본 500칩)에 즉시 반영합니다.
   - 기존 카드 5종과 칩 벌기 4종은 `shared/lounge-theme.css`를 연결하고 나머지 15종은 각 게임의 `style.css` 또는 공통 테마를 사용해, **비밀 라운지 20종 + 칩 벌기 4종 전체**가 갈색(`#241f1a`) + 브라스 노란색(`#f6d57a`) 테마로 통일됩니다.
   - 비밀 라운지 게임(자체 베팅 방식의 `Blind Duel`, `Draw Poker` 제외)에 `shared/bet-multiplier.js`를 연결해 기본 `10/25/50/100` 칩을 유지한 채 **`×1`·`×2`·`×5`·`×10` 배수**(`orcaArcade.betMult`)와 **원형 카지노 칩 그래픽 스타일**을 공통 적용했으며, `Twenty-One`/`High-Low`/`Point Nine` 및 PR #16 신규 4종에는 `250`, `500` 칩을 제공합니다. `Point Nine`은 `1·2·3` 키로 사이드, `4`~`9` 키로 칩을 고릅니다.
   - `Blind Duel`(참가비 20, 레이즈 20/50)과 `Draw Poker`(10/25/50/100)는 자체 베팅 방식을 유지하며 배수와 `250`/`500` 칩을 적용하지 않았습니다.
   - `shared/lounge-theme.css`에서 `Blind Duel`의 폴드·액션 버튼, 판돈, 태그, 카드 집계 패널과 `Draw Poker` 배당표의 대비를 높였습니다.
   - 허브 `.grid.chip-jobs-grid`는 넓은 화면에서 **4열(1줄)**, 980px 이하 2열, 560px 이하 1열로 표시합니다.
4. **비밀 라운지 20종 & 칩 벌기 4종 전체 목록 (허브 총 76종)**
   - **기존 8종**: `twenty-one`, `blind-duel`, `draw-poker`, `high-low`, `point-nine`, `odd-even`, `track-race`, `spin-wheel`
   - **PR #13 추가 4종**: `crash-rocket`(배율 탈출), `mine-gems`(5×5 보석/폭탄), `triple-reels`(3릴 슬롯), `shell-game`(3컵 야바위)
   - **PR #14 추가 4종**: `step-tower`(6층×3칸 오르기), `over-under-seven`(주사위 합 7), `penalty-shot`(3방향 승부차기), `coin-flip`(동전 앞/뒤)
   - **PR #16 추가 4종**: `peak-duel`(하이카드 대결), `tri-dice`(주사위 3개), `pin-drop`(핀볼 낙하), `hand-duel`(가위바위보)
   - **칩 벌기 4종**: `ore-break`(3×3 클릭 전용 암석), `dish-wash`(5~10개 방향키 + `Space`), `parcel-sort`(`←`/`↓`/`→` 분류), `brew-stop`(황금 구간 타이밍 멈추기)

### 베팅 배수 모듈 설계 의도

- 게임별 `game.js`를 고치지 않고 `index.html`에 스크립트 한 줄만 추가하는 방식입니다. 모듈이 `.bet-row` 아래에 배수 버튼을 만들고, 칩 버튼의 원래 값(`data-base-bet`)에 배수를 곱해 `data-bet`과 표시 숫자를 바꾼 뒤 선택된 칩을 다시 클릭해 게임의 베팅액을 맞춥니다.
- 배수는 11종이 공유하며 새로고침 후에도 유지됩니다. 원형 칩은 이미지 없이 CSS 그라디언트로 그립니다.
- **트레이드오프**: 게임 내부 상태를 모듈이 알지 못하므로, 라운드 중 칩 버튼이 모두 비활성화되는 것을 진행 신호로 삼아 배수 버튼을 함께 잠급니다. 이 모듈을 새 게임에 연결할 때는 **라운드 중 `.chip-btn`을 반드시 `disabled`로 만들어야** 표시와 실제 베팅액이 어긋나지 않습니다.

## 2. 검증 결과

PR #16(76종) 통합 검증은 [pr-16-76-games.md](pr-16-76-games.md)에, PR #15 변경분의 검증은 [pr-15-lounge-polish-and-names.md](pr-15-lounge-polish-and-names.md)에, 68종 확장 시점의 검증은 [pr-14-68-games.md](pr-14-68-games.md)에 있습니다. 아래는 **PR #13(60종) 당시 기록**이므로 수치가 현재와 다릅니다.

- 정적 검사: `games: 60, ko: 60, en: 60`, 보안 위험 패턴(`innerHTML`, `eval(`, `new Function`, `document.write`) `0건`
- 헤드리스 Chrome CDP(`--mute-audio`):
  - `HUB_LOUNGE`: `"비밀 라운지 (12)"`, 하단 `["Ore Break", "Dish Dash", "Parcel Sort"]`
  - `LOUNGE_PERSIST_AFTER_RELOAD: True`
  - 신규 4종(`crash-rocket`, `mine-gems`, `triple-reels`, `shell-game`) 로드·렌더링·런타임 에러 `0건` 및 스크린샷 시각 점검 완료
