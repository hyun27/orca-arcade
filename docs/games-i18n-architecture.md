# 개별 게임 50종 영문화(i18n) 설계 문서

허브의 `KO / EN` 언어 설정(`localStorage` 키: `orcaArcade.lang`)을 개별 게임 화면(DOM, 접근성 라벨, Canvas 텍스트)까지 일관되게 연동하기 위해 추가한 공통 i18n 구조와 검증 기록입니다.

## 1. 현황 및 적용 대상

- **기존 영문 전용 15종 (변경 없음)**: `air-flit`, `dot-runner`, `echo-pad`, `grid-serpent`, `lane-hop`, `orb-pop`, `orbit-shatter`, `prism-breaker`, `pulse-volley`, `safe-grid`, `sky-wing`, `spore-crawler`, `stack-tower`, `star-swarm`, `tile-surge`
- **한글 포함 35종 (공통 i18n 스크립트 연동)**: `blind-duel`, `bolt-unwind`, `bus-dispatch`, `cell-deck`, `color-flask`, `core-turret`, `crate-push`, `deck-solitaire`, `dice-vault`, `draw-poker`, `five-line`, `flip-reversi`, `four-row`, `glow-grid`, `high-low`, `jet-scroll`, `mini-hockey`, `mono-pixel`, `node-untangle`, `num-grid`, `pair-match`, `park-escape`, `pipe-loop`, `point-nine`, `pop-mole`, `rail-dash`, `ring-jump`, `sky-shield`, `soft-drop`, `swarm-dodge`, `tank-arena`, `tetris`, `tile-fifteen`, `twenty-one`, `wave-bouncer`

## 2. 코드 구조

- `shared/game-i18n.js`
  - `localStorage.getItem('orcaArcade.lang') === 'en'`일 때만 활성화됩니다. 한국어 모드에서는 즉시 종료(no-op)되어 기존 동작과 성능에 영향을 주지 않습니다.
  - 초기 DOM(`title`, TextNode, `aria-label`, `title`, `placeholder`) 및 `MutationObserver` 기반 동적 업데이트를 실시간으로 번역합니다.
  - `CanvasRenderingContext2D.prototype.fillText` / `strokeText`를 감싸 캔버스 내부 한글도 함께 번역합니다.
  - 다른 탭에서 언어를 바꾸면 `storage` 이벤트로 자동 새로고침해 반영합니다.
- `shared/game-i18n-dict.js`
  - `window.ORCA_I18N_EXACT`: 공통/게임별 정확 일치 사전
  - `window.ORCA_I18N_PATTERNS`: 좌표(`a1 빈 칸`, `1행 1열`), 카드 무늬/숫자, 주사위 점수표, 볼트, 스테이지/웨이브/점수 등 동적 문구 정규식 치환 규칙
- 각 35종 게임의 `index.html`
  - `game.js`(또는 `tetris` 인라인 `<script>`) 직전에 `../../shared/game-i18n-dict.js`, `../../shared/game-i18n.js` 두 줄만 추가했습니다.

## 3. 설계 의도 및 트레이드오프

1. **비파괴적(non-invasive) 통합**: 35개 게임의 `game.js` 핵심 로직을 개별 수정하지 않아 회귀 버그 위험을 최소화하고, 번역 문구를 `shared/game-i18n-dict.js` 한 곳에서 중앙 관리할 수 있도록 분리했습니다.
2. **부분 치환 배제**: 어색한 한영 혼용을 막기 위해 단어 단위 강제 치환(`TERMS`) 대신 정확 일치(`EXACT`)와 정규식 패턴(`PATTERNS`)만 사용했습니다.
3. **보안·오프라인 원칙**: 외부 CDN/폰트/라이브러리 0건, `innerHTML`·`eval()`·`new Function`·`document.write` 0건.

## 4. 검증 결과

- 헤드리스 Chrome CDP(`--mute-audio`, `orcaArcade.lang = 'en'`)로 35종 전체 순회 검증:
  - `SCANNED: 35 games`
  - `ERRORS: {}` (콘솔 런타임 에러 0건)
  - `GAMES_WITH_LEFTOVER_KO: 0`
  - `TOTAL_LEFTOVER_ITEMS: 0`
- 대표 스크린샷 시각 점검 완료: `Point Nine`, `Bolt Unwind`, `Flip Reversi`, `Tank Arena`
- 미검증 항목: 각 게임의 모든 동적 승패/엔딩/일시정지 분기 문구(플레이 중 일시 생성되는 메시지)는 향후 수동 플레이테스트로 보완 확인 권장.
