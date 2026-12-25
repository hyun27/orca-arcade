# Orca Arcade

순수 HTML5 Canvas / DOM, 바닐라 JavaScript, CSS, Web Audio API 합성음으로 만든 **오리지널·라이선스 클린 고전 미니게임 모음집**입니다. 외부 라이브러리, CDN, 이미지, 오디오 파일을 전혀 사용하지 않습니다.

## 플레이하기

- **아케이드 허브 (GitHub Pages)**: https://hyun27.github.io/orca-arcade/
- **로컬 실행**: 저장소를 받은 뒤 `index.html`을 브라우저에서 바로 열면 오프라인으로도 동작합니다.

## 포함된 게임 (총 50종)

### 우선순위 1 (기본 클래식)
1. **Prism Breaker** (`games/prism-breaker/`) — 벽돌깨기, 각도 반사, 멀티볼/패들 확장/슬로우 파워업
2. **Grid Serpent** (`games/grid-serpent/`) — 스네이크, 속도 가속, 보너스 코어, 벽 통과 토글
3. **Orbit Shatter** (`games/orbit-shatter/`) — 관성 회전·추진 소행성 분열 슈팅
4. **Pulse Volley** (`games/pulse-volley/`) — 1P(vs AI) / 2P 로컬 대전 랠리 게임
5. **Safe Grid** (`games/safe-grid/`) — 첫 클릭 안전 보장, 깃발, 숫자 초드, 3종 난이도 그리드 퍼즐

### 우선순위 2 (퍼즐·아케이드·편대 슈팅)
6. **Tile Surge** (`games/tile-surge/`) — 방향키 슬라이딩 숫자 합체 퍼즐 (Undo 1회 지원)
7. **Orb Pop** (`games/orb-pop/`) — 벽 반사 조준선 버블 슈터, 고립 묶음 낙하 보너스
8. **Lane Hop** (`games/lane-hop/`) — 차선 회피 & 강 통나무 점프 아케이드
9. **Sky Wing** (`games/sky-wing/`) — 곡선 진입 편대 & 다이빙 공격 요격 슈팅

### 통합된 기존 게임
10. **Star Swarm** (`games/star-swarm/`) — 파괴 가능한 방어벽 기반 고정 슈팅 게임
11. **Tetris** (`games/tetris/`) — 홀드, SRS/T-Spin, Web Audio SFX 지원 단일 파일 테트리스

### 우선순위 3 (클래식 미로·분열 슈팅·캐주얼)
12. **Dot Runner** (`games/dot-runner/`) — 4종 추격자 AI, 파워 오브 역전 미로 추격전
13. **Spore Crawler** (`games/spore-crawler/`) — 장애물 필드 + 몸통 분열 다중 마디 크롤러 슈팅
14. **Echo Pad** (`games/echo-pad/`) — Web Audio 음정 + 색상 기억력 시퀀스 게임
15. **Stack Tower** (`games/stack-tower/`) — 타이밍 블록 슬라이스 & 퍼펙트 콤보 쌓기
16. **Air Flit** (`games/air-flit/`) — 원버튼 중력 비행 & 게이트 통과

### 퍼즐 컬렉션 1차 (하이퍼캐주얼 퍼즐)
17. **Color Flask** (`games/color-flask/`) — 잉크/액체 색 분류 퍼즐 (풀이 보장 레벨 생성, `Z` 되돌리기, 예비 병)
18. **Bus Dispatch** (`games/bus-dispatch/`) — 대기열 승객 색상 매칭 버스 배차 퍼즐
19. **Park Escape** (`games/park-escape/`) — 6×6 주차장 슬라이딩 탈출 (자체 8스테이지, BFS 최소 이동수 검증)
20. **Bolt Unwind** (`games/bolt-unwind/`) — 적층 판 볼트 해체 & 3매칭 상자 퍼즐 (자체 5스테이지)

### 퍼즐 컬렉션 2차 (고전 논리·네트워크·창고 퍼즐)
21. **Glow Grid** (`games/glow-grid/`) — 인접 토글 전등 끄기 (4×4~6×6, 최소 이동수 표시)
22. **Mono Pixel** (`games/mono-pixel/`) — 행/열 숫자 힌트 논리 그림 퍼즐 (자체 13도안, 줄 논리 100% 검증)
23. **Pipe Loop** (`games/pipe-loop/`) — 회전 파이프 네트워크 연결 (5×5~7×7, 무한 생성)
24. **Crate Push** (`games/crate-push/`) — 창고 상자 밀기 퍼즐 (자체 8스테이지, BFS 최소 이동수 검증)

### 퍼즐 컬렉션 3차 (수학·그래프·기억력 퍼즐)
25. **Num Grid** (`games/num-grid/`) — 9×9 숫자 배치 논리 퍼즐 (메모 모드, 충돌 강조, 유일 해 검증)
26. **Tile Fifteen** (`games/tile-fifteen/`) — 3×3~5×5 슬라이딩 숫자 타일 (패리티 풀이 보장)
27. **Node Untangle** (`games/node-untangle/`) — 평면 그래프 선 꼬임 풀기 (6~20노드)
28. **Pair Match** (`games/pair-match/`) — 자체 기하 SVG 심볼 기억력 카드 짝 맞추기 (4×3~6×4)

### 카드 컬렉션 (무료 가상 칩 전용 · 비도박)
29. **Twenty-One** (`games/twenty-one/`) — 21 (블랙잭), Hit/Stand/Double Down, 내추럴 21 3:2 지급
30. **Blind Duel** (`games/blind-duel/`) — 상대 카드 1장만 보고 베팅하는 심리전 듀얼, `10` 폴드 페널티
31. **Draw Poker** (`games/draw-poker/`) — 5카드 드로우 포커, Hold 토글(`1`~`5`), 1회 교체, 족보 판정
32. **High-Low** (`games/high-low/`) — 잔여 덱 확률 기반 배율 연속 높음/낮음 예측 & 캐시아웃

### 다양성 아케이드 1차 (탄도 방어 슈팅 · 물리 착륙 액션)
33. **Sky Shield** (`games/sky-shield/`) — 충격파 요격 탄도 방어 슈팅 (4개 신호탑 보호, 연쇄 폭발, 잔탄 관리)
34. **Soft Drop** (`games/soft-drop/`) — 중력·회전·속도·연료 물리 착륙 액션 (착륙 배율 패드)

### 다양성 아케이드 2차 (솔리테어 · 360° 방어 슈팅 · 3레인 러너)
35. **Deck Solitaire** (`games/deck-solitaire/`) — 7열 클래식 솔리테어 (1장/3장 뽑기, 드래그·더블클릭, 자동 정리)
36. **Core Turret** (`games/core-turret/`) — 360° 중앙 회전 포탑 방어 슈팅
37. **Rail Dash** (`games/rail-dash/`) — 3레인 고속 장애물 회피 & 점프 러너 액션

### 다양성 아케이드 3차 (주사위 · 횡스크롤 슈팅 · 반사신경 액션)
38. **Dice Vault** (`games/dice-vault/`) — 5주사위 13개 항목 점수판 게임 (홀드, 상단 63+ 보너스)
39. **Jet Scroll** (`games/jet-scroll/`) — 협곡 스크롤 횡스크롤 슈팅 (터치 드래그·자동 발사 지원)
40. **Pop Mole** (`games/pop-mole/`) — 3×3 60초 반사신경 팝업 액션 (황금/함정/콤보, 넘패드 `1`~`9`)

### 다양성 아케이드 4차 (전략 보드 · 도탄 슈팅 · 테이블 스포츠)
41. **Flip Reversi** (`games/flip-reversi/`) — 8×8 리버시 전략 보드 (1P AI / 2P 로컬, 유효수 표시, `Z` Undo)
42. **Tank Arena** (`games/tank-arena/`) — 벽 반사 포탄 탱크 듀얼 (5개 아레나)
43. **Mini Hockey** (`games/mini-hockey/`) — 테이블 에어하키 듀얼 (1P AI / 2P 로컬, 7점 선승)

### 다양성 아케이드 5차 (프리셀 카드 · 중력 사목 · 생존 슈팅)
44. **Cell Deck** (`games/cell-deck/`) — 8열·프리셀 4칸 오픈 카드 퍼즐 (슈퍼무브, 자동 정리 `A`, Undo)
45. **Four Row** (`games/four-row/`) — 7×6 중력 사목 보드 (1P AI / 2P 로컬, Undo)
46. **Swarm Dodge** (`games/swarm-dodge/`) — 아레나 서바이벌 트윈 액션 슈팅 (경험치/업그레이드)

### 다양성 아케이드 6차 (50종 달성 피날레!)
47. **Point Nine** (`games/point-nine/`) — 플레이어/뱅커 9점 비교 카드 게임 (무료 가상 칩)
48. **Five Line** (`games/five-line/`) — 15×15 오목 전략 보드 (1P AI / 2P 로컬, Undo)
49. **Ring Jump** (`games/ring-jump/`) — 원형 트랙 더블점프 스파이크 회피 액션
50. **Wave Bouncer** (`games/wave-bouncer/`) — 수직 작살 버블 분열 5스테이지 슈팅

다양성 배치 설계 및 검증 기록은 [docs/variety-games-architecture.md](docs/variety-games-architecture.md)에서 확인할 수 있습니다.

카드 게임 설계 및 건전성 원칙은 [docs/card-games-architecture.md](docs/card-games-architecture.md)에서 확인할 수 있습니다.

자세한 라이선스 검토·구조 설계·검증 기록은 [docs/puzzle-games-architecture.md](docs/puzzle-games-architecture.md)에서 확인할 수 있습니다.

## 공통 조작

| 키 | 동작 |
| --- | --- |
| `Esc` / `P` | 일시정지 / 재개 |
| `R` | 재시작 |
| `M` | 효과음 켜기 / 끄기 |

모든 게임은 브라우저 창이 포커스를 잃으면 자동으로 일시정지되며, 최고 기록은 브라우저의 `localStorage`에 저장됩니다.

## 라이선스

**MIT License** — Copyright (c) 2026 hyun27. 모든 코드, 절차적 그래픽, 합성 효과음은 자체 제작한 오리지널 리소스입니다.
