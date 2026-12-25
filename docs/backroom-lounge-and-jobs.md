# 인게임 매뉴얼, 비밀 라운지 및 칩 벌기 미니게임 설계 문서

> **프로젝트 성격 안내**: `Orca Arcade`는 **상업 출시 계획이 전혀 없는 순수 재미/테스트용 프로젝트**입니다.
> 현금 결제·환전·경품·유저 간 거래 기능이 없으며, 비밀 라운지의 모든 결과는 **`Math.random()` 기반 단순 랜덤**으로 동작해 **확률 조작이 전혀 없습니다.**

## 1. 주요 기능 및 코드 구조

1. **전 게임 인게임 매뉴얼 모달 (`shared/game-guide-modal.js`, `shared/betting-glossary.js`)**
   - **60종 모든 게임** 우측 하단에 `? 설명` / `? Guide` 버튼(및 `?` 단축키)을 제공합니다.
   - 허브와 동일한 `game-guides.js` / `game-guides-en.js` 데이터를 재사용합니다.
   - `비밀 라운지` 12종은 다크 브라스 테마 모달로 열리며 용어 해설과 칩 벌기(`Ore Break`, `Dish Dash`, `Parcel Sort`) 바로가기 링크를 제공합니다.
2. **허브 비밀 라운지 (`index.html`, `style.css`, `games.js`)**
   - 일반 모드에서는 칩 게임 12종과 칩 벌기 3종을 숨겨 **45종**(`카드 (3)`: `Deck Solitaire`, `Cell Deck`, `Dice Vault`)만 표시합니다.
   - 상단 우측 `비밀 라운지` (`Secret Lounge`) 버튼 또는 `VOL. 01` 배지 **3회 클릭**으로 활성화하면, 필터 바에 **`비밀 라운지 (12)`** 카테고리가 생성되고 자동 선택됩니다.
   - 활성화 상태는 `localStorage` 키 `orcaArcade.lounge`에 저장되어 **게임에 들어갔다가 나오거나 새로고침해도 풀리지 않고 유지**됩니다.
   - `비밀 라운지` 카테고리를 선택하면 상단 그리드에 칩 게임 12종, 하단 **칩 벌기** 구역에 3종(`Ore Break`, `Dish Dash`, `Parcel Sort`)이 표시됩니다.
3. **공용 칩 지갑 (`shared/chip-bank.js`), 공통 테마 (`shared/lounge-theme.css`), 베팅 배수 (`shared/bet-multiplier.js`)**
   - `ORCA_CHIP_BANK.addChips(delta)`가 `orcaArcade.earnedChips` 누적 기록과 함께 16개 비밀 라운지 게임의 `localStorage` 칩 키(기본 500칩)에 즉시 반영합니다.
   - 기존 5종 및 칩 벌기 4종에도 `shared/lounge-theme.css`를 연결해 **비밀 라운지 16종 + 칩 벌기 4종 전체**가 갈색(`#241f1a`) + 브라스 노란색(`#f6d57a`) 테마로 통일됩니다.
   - 11종 비밀 라운지 게임에 `shared/bet-multiplier.js`를 연결해 기본 `10/25/50/100` 칩을 유지한 채 **`×1`·`×2`·`×5`·`×10` 배수**(`orcaArcade.betMult`)와 **원형 카지노 칩 그래픽 스타일**을 공통 적용했으며, `Twenty-One`/`High-Low`/`Point Nine`에는 `250`, `500` 칩을 추가했습니다.
   - 허브 `.grid.chip-jobs-grid`도 상단 그리드와 동일하게 **4열(1줄)**로 정렬했습니다.
4. **신규 비밀 라운지 4종 & 전체 목록 (총 60종)**
   - **기존 8종**: `twenty-one`, `blind-duel`, `draw-poker`, `high-low`, `point-nine`, `odd-even`, `track-race`, `spin-wheel`
   - **신규 4종**: `crash-rocket`(배율 탈출), `mine-gems`(5×5 보석/폭탄), `triple-reels`(3릴 슬롯), `shell-game`(3컵 야바위)
   - **칩 벌기 3종**: `ore-break`(3×3 클릭 전용 암석), `dish-wash`(5~10개 방향키 + `Space`), `parcel-sort`(`←`/`↓`/`→` 분류)

## 2. 검증 결과

- 정적 검사: `games: 60, ko: 60, en: 60`, 보안 위험 패턴(`innerHTML`, `eval(`, `new Function`, `document.write`) `0건`
- 헤드리스 Chrome CDP(`--mute-audio`):
  - `HUB_LOUNGE`: `"비밀 라운지 (12)"`, 하단 `["Ore Break", "Dish Dash", "Parcel Sort"]`
  - `LOUNGE_PERSIST_AFTER_RELOAD: True`
  - 신규 4종(`crash-rocket`, `mine-gems`, `triple-reels`, `shell-game`) 로드·렌더링·런타임 에러 `0건` 및 스크린샷 시각 점검 완료
