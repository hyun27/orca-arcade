# PR #16: 4배수 76종 확장 배치 (일반 +4, 비밀 라운지 +4)

## 배경 / 목적 (Why)
- 기존 68종(일반 48종 + 비밀 라운지 16종 + 칩 벌기 4종)에서 **일반 4종과 비밀 라운지 4종을 추가**해 총 **76종(일반 52종 + 비밀 라운지 20종 + 칩 벌기 4종, 4배수 구성)**으로 확장했습니다.
- 일반 카드 장르(3→4종), 보드 연결형 퍼즐, 야외 물리 타이밍 액션, 오리지널 Web Audio 리듬 게임을 보강하고, 비밀 라운지에 초스피드 대결·다이스·물리 낙하 게임을 추가했습니다.
- **Claude**와 **OpenCode 2** 두 에이전트가 동적 큐 방식으로 병렬 구현·검증을 나눠 수행했습니다.

## 변경 사항 (What)

### 신규 기본 게임 4종 (Claude 구현·검증)
- **Web Deck / 스파이더 카드** (`games/web-deck/`): 10열, 1슈트/2슈트, 드래그·클릭·더블클릭 이동, Undo/힌트/배분 (`orcaArcade.webDeck.best`)
- **Hex Link / 육각 연결** (`games/hex-link/`): 7×7~11×11, 1P AI / 2P 로컬, 승리 경로 하이라이트, Undo (`orcaArcade.hexLink.best`)
- **Bow Target / 과녁 양궁** (`games/bow-target/`): 10발, 바람·거리·높이 변화, 드래그/키보드 발사, 연속 8점+ 보너스 (`orcaArcade.bowTarget.best`)
- **Beat Lane / 리듬 레인** (`games/beat-lane/`): 3곡 합성 트랙, 4레인(`D·F·J·K` / `1~4` / 클릭), `S~C` 등급, 설명 창 자동 일시정지 (`orcaArcade.beatLane.best`)

### 신규 비밀 라운지 게임 4종 (Claude & OpenCode 2 분업)
- **Peak Duel / 하이카드 대결** (`games/peak-duel/`, OpenCode 2): SUN/MOON 2×(무승부 50% 반환), TIE 11× (`orcaArcade.peakDuel.chips`)
- **Tri Dice / 주사위 3개** (`games/tri-dice/`, Claude): 소/대 2×(트리플 제외), 트리플 24× (`orcaArcade.triDice.chips`)
- **Pin Drop / 핀볼 낙하** (`games/pin-drop/`, Claude): 8줄 핀·9슬롯(0.5×~8×), 물리 시뮬레이션(위치별 2만 회 기준 RTP 95~99%) (`orcaArcade.pinDrop.chips`)
- **Hand Duel / 가위바위보** (`games/hand-duel/`, OpenCode 2): 승 2×, 무 1× 반환, 패 0, 최고 연승 (`orcaArcade.handDuel.chips`, `orcaArcade.handDuel.best`)

### 허브·공용 레지스트리·문서 통합
- `games.js`, `game-names.js`, `game-guides.js`, `game-guides-en.js`, `index.html`: 76종 메타데이터·한국어 명칭·고유 SVG 썸네일·KO/EN 가이드 등록
- `shared/chip-bank.js`: 신규 라운지 4종 `BETTING_GAMES` 등록 (칩 벌기 4종 수익 연동)
- `shared/game-guide-modal.js`, `shared/betting-glossary.js`: `BETTING_IDS` 및 KO/EN 용어 해설 등록
- `README.md`, `docs/README.md`, `docs/games-catalog.md`: 76종 수치 및 상세 카탈로그 동기화

## 검증 결과 (Test Plan)
- 개별 게임 검증(헤드리스 Chrome, `--mute-audio`):
  - `web-deck`: 40판 자동 플레이 유실 0, 대비 ≥ 6.4:1, 1280~320px 잘림 0, JS 예외 0
  - `hex-link`: 2,000판 승리 판정 불일치 0, AI 전승, 11×11 중앙값 69ms, 1280~320px 잘림 0
  - `bow-target`: 600개 조건 명중 가능, 바람 물리/10발 요약/최고 기록 확인, 대비 ≥ 5.7:1
  - `beat-lane`: 3곡 완주, 설명 창 자동 일시정지 결함 수정, 대비 ≥ 4.93:1, 콘솔 에러 0
  - `peak-duel`: `85/85 PASS`, 최저 활성 대비 7.3:1, 칩 부족/파산 리필 및 EN 누출 0건
  - `tri-dice`: `51건 PASS`, 최저 대비 5.66:1, KO/EN 1280~320px 잘림 0
  - `pin-drop`: `62건 PASS`, 위치별 2만 회 모의 투하 멈춘 공 0(RTP 95~99%), 최저 대비 6.66:1
  - `hand-duel`: `124/124 PASS`, 최저 활성 대비 7.42:1, EN 한글 누출 0건

### 최종 통합 테스트 (Claude, 2026-12-26)

아래 수치는 결함을 고친 뒤 다시 실행한 결과입니다. 브라우저 시험은 모두 헤드리스 Chrome(`--mute-audio`)에서 했습니다.

| 항목 | 결과 |
| --- | --- |
| 게임 ID 일치 | `games.js`·썸네일·`game-names.js`·`game-guides.js`·`game-guides-en.js`·`docs/games-catalog.md`·게임 폴더가 모두 76종, 누락·중복 0, 카탈로그 번호와 허브 번호 일치 |
| 라운지 레지스트리 | `games.js`·`game-guide-modal.js`·`chip-bank.js`·`betting-glossary.js`(KO/EN) 모두 같은 20종 |
| 신규 8종 정적 점검 | 금지 API와 외부 URL 0건 (SVG 네임스페이스 제외) |
| 허브 | 49개 확인 통과: KO `총 76종`·`전체 (52)`, 라운지 20종 + 칩 벌기 4종 한 줄, 신규 8종 한국어 검색, EN `76 Games`·신규 8종 영문 설명 창, 1280/768/390/320px 가로 넘침 없음 |
| 랜덤 게임 | 라운지 잠금 상태에서 26회 실제 이동(검색 결과 0건 폴백 12회 포함), 라운지·칩 벌기 게임 0회 |
| 게임 안 `?` 설명 창 | 신규 8종 KO/EN 모두 목표·방법·팁이 데이터와 일치, 라운지 4종은 배팅 용어까지 표시, EN 한글 0건 |
| 칩 벌기 연동 | 공용 지갑에 칩을 더하면 신규 라운지 4종 모두에 반영 |
| 76종 열기·기본 키 입력 | JS 예외 0건, 외부 요청 0건 |

**이 단계에서 고친 결함**
- `games.js`: 신규 8종 항목이 4번씩 들어가 배열이 100개였습니다. 허브에 같은 카드가 반복되고 개수와 번호가 어긋나므로, 카탈로그 순서와 맞는 마지막 묶음만 남겼습니다.
- `game-guides.js`·`game-guides-en.js`: Hand Duel 설명이 `1/2/3`만 누르면 대결이 시작된다고 안내했습니다. 실제 동작대로 손을 고른 뒤 `Space` 또는 대결 버튼을 누르도록 고쳤습니다.
- `game-guides.js`: Pin Drop의 "상단 버튼"을 실제 이름인 "투하 위치 버튼"으로 고쳤습니다. 두 가이드 파일 주석의 `50종`도 `76종`으로 고쳤습니다.
- `games.js`: 기존 게임 Point Nine의 조작 안내에 빠져 있던 `4~9 칩`을 넣어 실제 단축키·카탈로그와 맞췄습니다.

**기존 게임에서 확인한 사항 (이번에 고치지 않음)**
- 기존 12종은 자동 시험에서 AudioContext 자동재생 경고가 나옵니다. 오류나 예외는 아닙니다.
- Tetris는 아이콘 지정이 없어 서버로 열면 `favicon.ico` 404가 기록됩니다.

## 남은 리스크 / 미검증 항목
- 실제 스피커 오디오 청음, 실제 모바일 터치 체감, Chrome 외 브라우저(Safari/Firefox) 호환성
- 상업 출시·스토어 배포·수익화 계획이 없으며, 모든 결과는 브라우저 내 `Math.random()` 기반 단순 랜덤(확률 조작 없음)입니다.
