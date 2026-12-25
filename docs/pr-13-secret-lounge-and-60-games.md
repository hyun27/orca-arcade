# PR #13: 인게임 매뉴얼, 비밀 라운지(12종), 칩 벌기(3종) — 총 60종

## 배경 / 목적 (Why)

- 게임 안에서도 바로 규칙과 용어를 확인할 수 있는 인게임 매뉴얼(`? 설명` / `? Guide`)이 필요했습니다.
- 기본 카탈로그(45종)와 분리된 **`비밀 라운지`** 카테고리를 통해 칩 게임(12종)과 칩 벌기 미니게임(3종)을 깔끔하게 묶고, 상태를 영구 유지(`orcaArcade.lounge`)합니다.
- 상업 출시 계획이 없는 순수 재미/개인 연구용 프로젝트이며, 모든 결과는 **`Math.random()` 기반 단순 랜덤(확률 조작 없음)**임을 문서에 명확히 기록합니다.

## 변경 사항 (What)

1. **전 게임 인게임 매뉴얼 모달 (`shared/game-guide-modal.js`, `shared/betting-glossary.js`)**
   - 60종 모든 게임 우측 하단에 `? 설명` / `? Guide` 버튼(및 `?` 단축키) 추가.
   - `비밀 라운지` 12종에 다크 브라스 테마 용어 해설 및 칩 벌기 바로가기 링크 제공.
2. **허브 `비밀 라운지` & `칩 벌기` 구역 (`index.html`, `style.css`, `games.js`)**
   - 평소에는 **45종**(`카드 (3)`: `Deck Solitaire`, `Cell Deck`, `Dice Vault`)만 노출.
   - 상단 `비밀 라운지` 버튼 또는 `VOL. 01` 3회 클릭으로 **`비밀 라운지 (12)`** 카테고리 생성 및 `orcaArcade.lounge` 저장(새로고침·재진입 유지).
   - 하단 별도 **칩 벌기** 구역에 3종(`Ore Break`, `Dish Dash`, `Parcel Sort`) 배치.
   - 마스트헤드 및 게임 배지의 불필요한 반복 면책·AI 톤 문구 제거.
3. **공용 칩 지갑 (`shared/chip-bank.js`) & 신규 게임 10종 (총 60종)**
   - **칩 벌기 3종**: `ore-break`(3×3 클릭 전용), `dish-wash`(5~10개 방향키 + `Space`), `parcel-sort`(`←`/`↓`/`→` 분류)
   - **비밀 라운지 신규 7종**: `odd-even`, `track-race`, `spin-wheel`, `crash-rocket`, `mine-gems`, `triple-reels`, `shell-game`
4. **문서 업데이트**
   - `README.md`, `docs/README.md`, `docs/backroom-lounge-and-jobs.md`, `docs/pr-13-secret-lounge-and-60-games.md` 갱신.

## 검증 결과 (Test Plan)

- 정적/보안 검사: `games: 60, ko: 60, en: 60`, 보안 위험 패턴 `0건`
- 헤드리스 Chrome CDP(`--mute-audio`):
  - `HUB_LOUNGE`: `비밀 라운지 (12)`, 하단 `["Ore Break", "Dish Dash", "Parcel Sort"]`
  - `LOUNGE_PERSIST_AFTER_RELOAD: True`
  - `Ore Break` (`3×3` 클릭 전용, `Space` 무시), `Dish Dash` (방향키 + `Space` 실수 차감), `Parcel Sort` (`+6` 콤보 적립) 동작 확인
  - 콘솔 런타임 에러 `0건`, 신규 게임 스크린샷 시각 점검 완료
