# Orca Arcade

> **안내**: 이 프로젝트는 **Orca AI** 테스트 및 **순수 재미/개인 연구 목적**으로 제작되었으며, **상업 출시·스토어 배포·수익화 계획이 전혀 없습니다.**
> 현금 결제, 환전, 경품, 광고, 유저 간 양도 기능이 없으며, 모든 게임의 확률·결과는 브라우저 내 **`Math.random()` 기반 단순 랜덤**으로 동작하고 **확률 조작이 전혀 없습니다.**

순수 HTML5 Canvas / DOM, 바닐라 JavaScript, CSS, Web Audio API 합성음으로 만든 **오리지널·라이선스 클린 미니게임 76종 모음집**입니다. 외부 라이브러리, CDN, 폰트, 이미지, 오디오 파일을 전혀 사용하지 않습니다.

## 플레이하기

- **온라인 (GitHub Pages)**: https://hyun27.github.io/orca-arcade/
- **로컬 실행**: 저장소를 받은 뒤 `index.html`을 브라우저에서 바로 열면 오프라인으로도 동작합니다.

## 장르별 구성 (총 76종 · 4배수 구성)

| 구분 | 장르 | 게임 수 | 대표 게임 |
| --- | --- | ---: | --- |
| 일반 (52종) | 액션 | 16종 | Prism Breaker, Grid Serpent, Soft Drop, Rail Dash, Pop Mole, Ring Jump, Lake Cast, Word Sprint, Bow Target, Beat Lane |
| 일반 (52종) | 슈팅 | 10종 | Star Swarm, Orbit Shatter, Sky Wing, Sky Shield, Core Turret, Wave Bouncer |
| 일반 (52종) | 퍼즐 | 22종 | Tetris, Safe Grid, Color Flask, Park Escape, Mono Pixel, Crate Push, Num Grid, Five Line, Maze Escape, Hex Link |
| 일반 (52종) | 카드 | 4종 | Deck Solitaire, Cell Deck, Dice Vault, Web Deck |
| 비밀 라운지 | 비밀 라운지 | 20종 | Twenty-One, Blind Duel, Draw Poker, High-Low, Point Nine, Odd-Even, Track Race, Spin Wheel, Crash Rocket, Mine Gems, Triple Reels, Shell Game, Step Tower, Over Under 7, Penalty Shot, Coin Flip, Peak Duel, Tri Dice, Pin Drop, Hand Duel |
| 비밀 라운지 | 칩 벌기 | 4종 | Ore Break, Dish Dash, Parcel Sort, Brew Stop |

전체 76종 상세 목록(한국어 명칭, 경로, 조작법, `localStorage` 저장 키, 설명)은 **[docs/games-catalog.md](docs/games-catalog.md)**에서 확인할 수 있습니다.

## 허브 편의 기능

- **실시간 검색**: `/` 키로 검색창 포커스, `Esc` 키로 검색어 초기화 (한국어·영어 이름·설명·조작·가이드 키워드 통합 검색)
- **게임 방법·설명 모달 (`? 설명` / `? Guide`)**: 76종 모든 게임의 목표, 단계별 플레이 방법, 조작법, 팁을 팝업 매뉴얼로 제공 (`Esc`·배경 클릭 닫기, 포커스 복원)
- **언어 전환 (`KO / EN`)**: 허브(한국어 대중적 게임명 + 영문 부제 / 영문명 전환)와 76종 개별 게임 화면(한글 포함 35종 공통 i18n 런타임 연동)을 한국어/영어로 전환 (`orcaArcade.lang`)
- **비밀 라운지 (`비밀 라운지` 버튼 / `VOL. 01` 3회 클릭)**: 기본 화면(52종)에서 숨겨진 게임 20종과 하단 **칩 벌기** 4종(`Ore Break`, `Dish Dash`, `Parcel Sort`, `Brew Stop`)을 해금하며, 상태가 `localStorage`(`orcaArcade.lounge`)에 유지됩니다.
- **비밀 라운지 베팅 배수 (`×1` / `×2` / `×5` / `×10`)**: 11종에 공통 배수 버튼(`shared/bet-multiplier.js`, 저장 키 `orcaArcade.betMult`)과 원형 카지노 칩 그래픽을 적용했습니다. 기본 `10/25/50/100` 칩에 배수를 곱해 베팅하며, `Twenty-One`·`High-Low`·`Point Nine`은 배수 대신 `250`·`500` 칩을 추가로 제공합니다.
- **단일 공용 칩 지갑**: 비밀 라운지 20종과 칩 벌기 4종이 `orcaArcade.chips`(기본 500칩) 하나를 함께 쓰므로, 어느 게임에서든 같은 `보유 칩`(EN `Chips`)이 표시됩니다. 게임별로 따로 저장하던 기존 칩은 최고값으로 한 번만 이전됩니다.
- **칩 벌기 4열 그리드**: 칩 벌기 4종을 넓은 화면에서 한 줄(4열)로 표시합니다 (980px 이하 2열, 560px 이하 1열).
- **비밀 라운지 대비 개선**: `Blind Duel`의 폴드 버튼·판돈·카드 집계 패널과 `Draw Poker` 배당표를 어두운 테마에 맞는 고대비 색으로 조정했습니다 (`shared/lounge-theme.css`).
- **최근 플레이**: 최근 실행한 최대 6개 게임(`orcaArcade.recent`) 상단 바로가기 바
- **랜덤 게임 (`랜덤 게임 →`)**: 현재 보이는 필터/검색 결과 중 임의 게임 즉시 실행 (일반 모드 및 검색 0건 폴백에서도 비밀 라운지·칩 벌기 게임은 뽑히지 않음)
- **푸터 안내**: Orca AI 테스트 제작 및 비상업(상업 출시·스토어 배포·수익화 계획 없음) 안내 상시 표기 (KO/EN)

## 공통 조작

| 키 | 동작 |
| --- | --- |
| `Esc` / `P` | 일시정지 / 재개 |
| `R` | 재시작 |
| `M` | 효과음 켜기 / 끄기 (`orcaArcade.muted`) |

모든 게임은 브라우저 창이 포커스를 잃으면 자동으로 일시정지되며, 최고 기록은 브라우저의 `localStorage`에 저장됩니다.

## 문서 구조 (`docs/` & `DESIGN.md`)

| 문서 | 내용 |
| --- | --- |
| [docs/README.md](docs/README.md) | 문서 전체 안내 및 Orca AI 개발·검증 방식 요약 |
| [docs/games-catalog.md](docs/games-catalog.md) | **전체 76종 게임 상세 카탈로그** (한국어 명칭, 경로, 조작법, 저장 키, 설명) |
| [docs/pr-16-76-games.md](docs/pr-16-76-games.md) | PR #16 머지 리퀘스트 문서 (4배수 76종 배치, Claude + OpenCode 2 분업, 검증) |
| [docs/pr-15-lounge-polish-and-names.md](docs/pr-15-lounge-polish-and-names.md) | PR #15 머지 리퀘스트 문서 (베팅 배수·칩 그래픽·대비 개선·한국어 게임명, 결함 수정) |
| [docs/backroom-lounge-and-jobs.md](docs/backroom-lounge-and-jobs.md) | 비밀 라운지 20종·칩 벌기 4종, 공용 칩 지갑, 베팅 배수 설계·검증 기록 |
| [docs/pr-14-68-games.md](docs/pr-14-68-games.md) | PR #14 머지 리퀘스트 문서 (4배수 68종 배치, 병렬 분업, 검증) |
| [docs/game-guides-feature.md](docs/game-guides-feature.md) | 허브 매뉴얼 모달 및 `KO / EN` 언어 전환 설계·검증 기록 (PR #12) |
| [docs/games-i18n-architecture.md](docs/games-i18n-architecture.md) | 개별 게임 35종 공통 한→영(i18n) 런타임·사전 아키텍처 및 검증 기록 |
| [docs/pr-12-guides-and-i18n.md](docs/pr-12-guides-and-i18n.md) | PR #12 머지 리퀘스트 문서 (배경/변경/검증/리스크) |
| [docs/puzzle-games-architecture.md](docs/puzzle-games-architecture.md) | 퍼즐 1~3차 설계, 라이선스 검토, 솔버 검증 기록 |
| [docs/card-games-architecture.md](docs/card-games-architecture.md) | 카드 장르 설계, 건전성(무료 칩) 원칙, 족보 검증 기록 |
| [docs/variety-games-architecture.md](docs/variety-games-architecture.md) | 다양성 배치 1~6차 설계 및 검증 기록 |
| [DESIGN.md](DESIGN.md) | 크림 종이·리소그래프 포스터 디자인 시스템 및 컬러 토큰 |

## 폴더 구조

```text
orca-arcade/
├── index.html          # 아케이드 허브 (검색, 즐겨찾기, 최근 플레이, 랜덤 실행, 매뉴얼 모달, KO/EN)
├── style.css           # 포스터 테마 스타일
├── games.js            # 76종 메타데이터, 고유 SVG 썸네일 생성기, 허브 i18n/모달 로직
├── game-names.js       # 76종 한국어 대중적 게임명 데이터 모듈 (KO 모드 제목, 영문명은 부제로 표시)
├── game-guides.js      # 76종 한국어 게임 방법·설명 데이터 모듈
├── game-guides-en.js   # 76종 영어 메타데이터·가이드 데이터 모듈
├── shared/             # 개별 게임 공통 모듈
│   ├── game-i18n.js, game-i18n-dict.js   # 한→영 전환 런타임·사전
│   ├── game-guide-modal.js               # 인게임 설명 모달
│   ├── betting-glossary.js               # 비밀 라운지 용어 해설
│   ├── chip-bank.js                      # 비밀 라운지 20종 + 칩 벌기 4종 단일 공용 칩 지갑 (orcaArcade.chips)
│   ├── bet-multiplier.js                 # 베팅 배수(×1/×2/×5/×10)·원형 칩 그래픽 (11종)
│   └── lounge-theme.css                  # 라운지 갈색·브라스 테마 (카드 5종 + 칩 벌기 4종)
├── DESIGN.md           # 디자인 시스템 계약서
├── docs/               # 전체 카탈로그 및 장르별 설계·라이선스·검증 문서
├── games/
│   ├── <slug>/         # 각 게임 독립 폴더 (index.html, style.css, game.js)
│   └── tetris/         # 단일 파일 예외 (index.html)
├── LICENSE             # MIT License
└── README.md
```

## 라이선스

**MIT License** — Copyright (c) 2026 hyun27. 모든 코드, 절차적 그래픽(SVG/Canvas), 합성 효과음(Web Audio API)은 자체 제작한 오리지널 리소스이며, 상표명 및 외부 에셋을 사용하지 않습니다.
