# PR #12: 50종 게임 방법·설명 매뉴얼 모달 및 KO/EN 다국어 지원

## 배경 / 목적 (Why)

- 허브 카드의 한 줄 설명만으로는 각 게임의 목표, 핵심 규칙, 조작법, 팁을 빠르게 파악하기 어려웠습니다.
- 한국어 외 영어 사용자도 허브와 50종 개별 게임을 그대로 이용할 수 있도록 `KO / EN` 언어 전환 지원이 필요했습니다.

## 변경 사항 (What)

1. **허브 게임 방법·설명 매뉴얼 모달 (`feat/game-guides`)**
   - `game-guides.js`: 50종 전체 한국어 가이드(`goal`, `steps`, `tips`) 분리 모듈 추가.
   - `game-guides-en.js`: 50종 전체 영어 메타데이터(`description`, `controls`) 및 가이드 분리 모듈 추가.
   - `index.html`, `style.css`, `games.js`: 카드 `? 설명` / `? Guide` 버튼, 레트로 포스터 톤 접근성 모달(`Esc`·배경 클릭 닫기, 포커스 복원, 스크롤 잠금), `KO / EN` 토글(`orcaArcade.lang`), 한/영 통합 키워드 검색 추가.
2. **개별 게임 35종 공통 한→영(i18n) 런타임 (`feat/games-i18n`)**
   - 기존 영문 전용 15종은 변경 없이 유지.
   - `shared/game-i18n.js`: `orcaArcade.lang === 'en'`일 때만 활성화되는 비파괴적 런타임(한국어 모드 no-op). DOM(`title`, TextNode, `aria-label`, `title`, `placeholder`), `MutationObserver`, Canvas `fillText` / `strokeText` 실시간 번역.
   - `shared/game-i18n-dict.js`: 정확 일치 사전(`ORCA_I18N_EXACT`)과 동적 정규식 패턴(`ORCA_I18N_PATTERNS`) 관리.
   - 한글 UI 포함 35개 `games/*/index.html`에 공통 i18n 스크립트 2줄 연동.
3. **문서 업데이트**
   - `README.md`, `docs/README.md`, `docs/game-guides-feature.md`, `docs/games-i18n-architecture.md`, `docs/pr-12-guides-and-i18n.md` 추가·갱신.

## 검증 결과 (Test Plan)

- **허브 정적/DOM/CDP 검증 (`--mute-audio`)**
  - `gamesCount: 50`, `koCount: 50`, `enCount: 50`, 누락/중복 `0건`, 보안 위험 패턴(`innerHTML`, `eval(`, `new Function`, `document.write`) `0건`
  - `guideBtnCount: 50`, `playLinkCount: 50`, `langBtnCount: 2`, `hasModal: true`
  - 모달 열기/실시간 `EN` 전환/`Esc` 닫기/한·영 가이드 키워드 검색(`ricochet` → `Tank Arena`, `더블점프` → `Ring Jump`) 정상, 콘솔 런타임 에러 `0건`
  - 허브(KO) 및 매뉴얼 모달(KO/EN) 스크린샷 시각 점검 완료
- **개별 게임 35종 전수 CDP 검증 (`--mute-audio`, `orcaArcade.lang = 'en'`)**
  - `SCANNED: 35 games`, `ERRORS: {}`, `GAMES_WITH_LEFTOVER_KO: 0`, `TOTAL_LEFTOVER_ITEMS: 0`
  - 대표 스크린샷 시각 점검 완료: `Point Nine`, `Bolt Unwind`, `Flip Reversi`, `Tank Arena` (`Point Nine` 규칙 문장 내 공백 3곳 보완)

## 남은 리스크 / 후속 작업

- 각 게임 플레이 중 일시적으로 표시되는 승패·엔딩·일시정지 분기 문구는 추후 수동 플레이테스트를 통해 누락 여부를 점검하는 것이 좋습니다.
- `main` 브랜치에 **Squash and Merge** 후 작업 브랜치(`feat/game-guides`, `feat/games-i18n`)를 정리했으며, 원격 푸시는 사용자 요청 시 별도로 진행합니다.
