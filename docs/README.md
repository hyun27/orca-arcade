# Orca Arcade 문서 모음 (`docs/`)

이 디렉터리는 **Orca AI 테스트** 및 순수 재미/개인 연구 목적으로 구축한 `Orca Arcade`(총 **76종**: 일반 52종 + 비밀 라운지 20종 + 칩 벌기 4종, 4배수 구성)의 설계 의도, 게임 카탈로그, 라이선스·보안 검토, 검증 기록을 한국어로 정리한 공간입니다. 상업 출시·스토어 배포·수익화 계획이 없으며, 모든 결과는 **`Math.random()` 기반 단순 랜덤**(확률 조작 없음)입니다.

## 문서 목록

- **[games-catalog.md](games-catalog.md)** — 전체 **76종 게임**의 한국어 명칭, 구분·장르별 요약, 파일 경로, 조작법, `localStorage` 저장 키, 설명
- **[game-guides-feature.md](game-guides-feature.md)** — 허브 매뉴얼 모달 및 `KO / EN` 언어 전환 설계·검증 기록 (PR #12)
- **[../game-names.js](../game-names.js)** — 76종 한국어 대중적 게임명·영문 부제 매핑(상표 클린 명칭, KO/EN 전환 및 통합 검색 지원)
- **[games-i18n-architecture.md](games-i18n-architecture.md)** — 개별 게임 35종 공통 한→영(i18n) 런타임·사전 아키텍처 및 35종 전수 검증 기록
- **[pr-12-guides-and-i18n.md](pr-12-guides-and-i18n.md)** — PR #12 머지 리퀘스트 문서 (배경/변경/검증/리스크)
- **[backroom-lounge-and-jobs.md](backroom-lounge-and-jobs.md)** — 인게임 매뉴얼, 배팅 용어 해설, 비밀 라운지(20종) 및 칩 벌기(4종), 단일 공용 칩 지갑(`orcaArcade.chips`), 베팅 배수·원형 칩 그래픽 설계·검증 기록
- **[pr-13-secret-lounge-and-60-games.md](pr-13-secret-lounge-and-60-games.md)** — PR #13 머지 리퀘스트 문서 (배경/변경/검증/안내)
- **[pr-14-68-games.md](pr-14-68-games.md)** — PR #14 머지 리퀘스트 문서 (4배수 68종 배치, 병렬 분업, 검증)
- **[pr-15-lounge-polish-and-names.md](pr-15-lounge-polish-and-names.md)** — PR #15 머지 리퀘스트 문서 (베팅 배수, 칩 그래픽, 대비 개선, 68종 한국어 게임명, 결함 수정)
- **[pr-16-76-games.md](pr-16-76-games.md)** — PR #16 머지 리퀘스트 문서 (4배수 76종 배치, Claude + OpenCode 2 분업, 검증)
- **[puzzle-games-architecture.md](puzzle-games-architecture.md)** — 퍼즐 컬렉션(1~3차) 설계, 아이디어-표현 이분법 기반 라이선스 검토, BFS/유일 해/줄 논리 검증 결과
- **[card-games-architecture.md](card-games-architecture.md)** — 카드 장르 설계, 비도박·무료 가상 칩 원칙, 전체 2,598,960가지 포커 조합 검증 기록
- **[variety-games-architecture.md](variety-games-architecture.md)** — 다양성 배치(1~6차) 게임별 메커니즘, 검증 결과, 미검증 항목
- **[../DESIGN.md](../DESIGN.md)** — 따뜻한 크림 종이·리소그래프 포스터 디자인 시스템 및 컬러 토큰

## Orca AI 테스트 방식 요약

1. **멀티 에이전트 병렬 분업**: Antigravity가 코디네이터로 설계·통합·PR을 담당하고, Claude 워커를 파일 범위가 겹치지 않게 병렬 실행해 게임과 테스트를 작성했습니다.
2. **디자인 통일**: 초기 다크 네온 템플릿을 걷어내고 `DESIGN.md`를 먼저 정의한 뒤, 허브와 76종 게임 UI·내부 캔버스 팔레트를 종이 포스터 톤으로 통일했습니다(비밀 라운지 20종 + 칩 벌기 4종은 차콜·브라스 테마).
3. **자동 검증 & 안전장치**:
   - 헤드리스 Chrome CDP(`port=0`, **`--mute-audio`**)로 실제 입력 테스트·솔버 검증·스크린샷 확인을 수행했습니다.
   - 상표명, 외부 CDN/URL, `innerHTML`, `eval()`, `new Function`, `document.write` 정적 스캔을 배치마다 실행했습니다.
4. **Git 브랜치 & PR 워크플로**: 작업별 브랜치(`feat/`, `fix/`, `chore/`, `docs/`) → 명시적 스테이징 커밋 → 한국어 PR 문서 및 `README.md`/`docs/` 최신화 → **Squash and Merge** 후 브랜치 정리 원칙으로 운영했습니다 (PR #1 ~ #15).
5. **미검증 항목**: 실제 스피커 오디오 청음, 실제 모바일 터치 디바이스 체감 조작, 사람 손맛 기반 난이도 미세 조정은 추후 수동 플레이테스트 대상으로 남겨두었습니다.
