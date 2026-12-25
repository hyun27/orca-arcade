# PR #14: 4배수 68종 균형 배치 (일반 48 · 비밀 라운지 16 · 칩 벌기 4)

## 배경 / 목적 (Why)

- 카탈로그 그리드가 깔끔하게 떨어지도록 **모든 구역을 4배수**(일반 `48종`, 비밀 라운지 `16종`, 칩 벌기 `4종`, 총 `68종`)로 맞추고, 기존과 겹치지 않는 다양한 장르(미로, 낚시, 한/영 타자, 타이밍 커피 등)를 추가했습니다.
- 전역 규칙에 따라 **작업 브랜치(`feat/batch-68-games`)**에서 **병렬 서브에이전트 2개**로 분업 개발 후 검증·문서화를 마쳐 `main`에 Squash and Merge합니다.

## 변경 사항 (What)

1. **일반 게임 +3종 (`45 → 48종`)** — `General Games Builder` 병렬 제작
   - `games/maze-escape/`: DFS 절차 생성 미로(`11×11`/`15×15`/`19×19`), 방향키/WASD/터치 D-패드, 최단 시간 기록
   - `games/lake-cast/`: `Space`/클릭 찌 던지기·입질 반응 낚시, 4등급 어종(길이·점수)
   - `games/word-sprint/`: **한국어/영어(`orcaArcade.lang`) 자동 연동** 45초 타자 속도전, 실시간 오타 표시·콤보·CPM/WPM
2. **비밀 라운지 +4종 (`12 → 16종`) & 칩 벌기 +1종 (`3 → 4종`)** — `Lounge & Jobs Builder` 병렬 제작
   - `games/step-tower/`: 6층×3칸 탑 오르기(폭탄 1칸 회피, 최대 `8.0×`)
   - `games/over-under-seven/`: 주사위 2개 `7 미만(2×)` / `딱 7(5×)` / `7 초과(2×)`
   - `games/penalty-shot/`: 3방향 승부차기(`1·2·3` / 클릭, 골 `2×`)
   - `games/coin-flip/`: 동전 앞/뒤(`1·2`, `2×`)
   - `games/brew-stop/`: 이동 게이지 황금 구간 타이밍 커피 내리기(`+20` / `+10` / `-5`, `ORCA_CHIP_BANK` 연동)
3. **허브 & 공용 모듈 통합**
   - `index.html`, `games.js`: 8종 등록, 고유 SVG 썸네일, `총 68종` 동기화
   - `shared/chip-bank.js`, `shared/game-guide-modal.js`, `shared/betting-glossary.js`, `game-guides.js`, `game-guides-en.js` 연동
   - `README.md`, `docs/README.md`, `docs/games-catalog.md`, `docs/pr-14-68-games.md` 갱신

## 검증 결과 (Test Plan)

- **정적/보안 검사**: `STATIC_OK: {'games': 68, 'ko': 68, 'en': 68}`, `SECURITY_OK: 0 hits` (`innerHTML`, `eval(`, `new Function`, `document.write` 0건)
- **헤드리스 Chrome CDP (`--mute-audio`)**:
  - `NORMAL_HUB`: `48종` (`전체 (48)`, `액션 (14)`, `슈팅 (10)`, `퍼즐 (21)`, `카드 (3)`)
  - `LOUNGE_HUB`: `비밀 라운지 (16)` + 하단 `["Ore Break", "Dish Dash", "Parcel Sort", "Brew Stop"]`
  - 신규 8종 전부 로드·렌더링 런타임 에러 **`0건`** 및 스크린샷 8장 시각 점검 완료

## 남은 리스크 / 후속 작업

- 실제 모바일 터치 디바이스 체감 조작 및 스피커 오디오 청음은 추후 수동 플레이테스트로 확인 권장.
- `main` 머지 후 원격 푸시는 사용자 요청 시 진행.
