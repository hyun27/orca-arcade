# Orca Arcade 전체 76종 게임 카탈로그

이 문서는 **Orca AI 테스트** 및 순수 재미/개인 연구 목적으로 제작된 `Orca Arcade`의 전체 **76종 게임** 공식 참조 목록입니다. `games.js`의 실제 메타데이터를 기준으로 생성되었습니다. **한국어 명칭**은 `game-names.js`의 값이며, 허브 KO 모드에서는 이 이름이 제목으로, 영문 게임명이 부제로 표시됩니다(EN 모드는 영문명만 표시).

## 구분 및 장르별 요약 (4배수 구성)

| 구분 | 장르 | 게임 수 |
| --- | --- | ---: |
| 일반 | 액션 | 16종 |
| 일반 | 슈팅 | 10종 |
| 일반 | 퍼즐 | 22종 |
| 일반 | 카드 | 4종 |
| **일반 소계** | | **52종** |
| 비밀 라운지 | 비밀 라운지 | 20종 |
| 비밀 라운지 | 칩 벌기 | 4종 |
| **전체 합계** | | **76종** |

## 전체 게임 상세 목록

| No. | 게임명 (영문) | 한국어 명칭 | 구분 | 장르 | 경로 | 조작 | 저장 키 (`localStorage`) | 설명 |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | **Prism Breaker** | 벽돌깨기 | 일반 | 액션 | `games/prism-breaker/` | ←→ / 마우스 · Space | `orcaArcade.prismBreaker.best` (BEST) | 각도 반사와 멀티볼·패들 확장·슬로우 파워업을 활용한 벽돌깨기 게임입니다. |
| 02 | **Grid Serpent** | 스네이크 | 일반 | 액션 | `games/grid-serpent/` | ←↑↓→ / WASD | `orcaArcade.gridSerpent.best` (BEST) | 조각을 먹어 속도를 높이고 황금 코어를 노리는 스네이크 게임입니다. 벽 통과 토글 지원. |
| 03 | **Orbit Shatter** | 소행성 격추 | 일반 | 슈팅 | `games/orbit-shatter/` | ←→ 회전 · ↑ 추진 · Space | `orcaArcade.orbitShatter.best` (BEST) | 관성 회전·추진과 화면 워프를 활용해 3단계로 분열하는 소행성을 격추합니다. |
| 04 | **Pulse Volley** | 핑퐁 대전 | 일반 | 액션 | `games/pulse-volley/` | W/S · ↑↓ · 1P/2P | `orcaArcade.pulseVolley.best` (RALLY) | 랠리가 길어질수록 빨라지는 공을 주고받는 대전 게임입니다. AI 대전과 2인 로컬 지원. |
| 05 | **Safe Grid** | 지뢰찾기 | 일반 | 퍼즐 | `games/safe-grid/` | 좌클릭 열기 · 우클릭 깃발 | `orcaArcade.safeGrid.bestTime` (SEC) | 첫 클릭 안전 보장, 깃발, 숫자 초드, 3종 난이도와 최단시간 기록을 지원하는 그리드 퍼즐. |
| 06 | **Tile Surge** | 숫자 합치기 | 일반 | 퍼즐 | `games/tile-surge/` | ←↑↓→ · Z 되돌리기 | `orcaArcade.tileSurge.best` (BEST) | 같은 숫자 타일을 밀어 합치는 슬라이딩 퍼즐입니다. 1회 되돌리기(Undo) 지원. |
| 07 | **Orb Pop** | 버블 슈터 | 일반 | 퍼즐 | `games/orb-pop/` | 마우스 조준/클릭 · Space | `orcaArcade.orbPop.best` (BEST) | 벽 반사 조준선을 활용해 같은 색 구슬 3개 이상을 터뜨리고 고립 묶음을 떨어뜨립니다. |
| 08 | **Lane Hop** | 도로 건너기 | 일반 | 액션 | `games/lane-hop/` | ←↑↓→ / WASD | `orcaArcade.laneHop.best` (BEST) | 차량 차선을 피해 달리고 강 위 통나무를 밟아 건너는 타이밍 아케이드 게임입니다. |
| 09 | **Sky Wing** | 편대 슈팅 | 일반 | 슈팅 | `games/sky-wing/` | ←→ / AD · Space | `orcaArcade.skyWing.best` (BEST) | 곡선으로 진입해 편대를 이루고 다이빙 공격을 펼치는 적을 요격하는 슈팅 게임입니다. |
| 10 | **Star Swarm** | 우주 방어선 | 일반 | 슈팅 | `games/star-swarm/` | ←→ / AD · Space | `starSwarm.highScore` (BEST) | 파괴 가능한 방어벽 뒤에서 내려오는 드론 편대를 막아내는 고정 슈팅 게임입니다. |
| 11 | **Tetris** | 블록 쌓기 | 일반 | 퍼즐 | `games/tetris/` | ←→↑ · Space · C 홀드 | — | 홀드, SRS/T-Spin, Web Audio 효과음, Esc 일시정지를 지원하는 단일 파일 테트리스. |
| 12 | **Dot Runner** | 미로 추격전 | 일반 | 액션 | `games/dot-runner/` | ←↑↓→ / WASD | `orcaArcade.dotRunner.best` (BEST) | 4가지 성격의 추격자 AI를 피해 점을 모두 모으고 파워 오브로 역전하는 미로 추격전. |
| 13 | **Spore Crawler** | 애벌레 슈터 | 일반 | 슈팅 | `games/spore-crawler/` | ←↑↓→ · Space | `orcaArcade.sporeCrawler.best` (BEST) | 중간을 쏘면 둘로 분열하는 다중 마디 크롤러와 장애물 필드를 공략하는 슈팅 게임. |
| 14 | **Echo Pad** | 기억력 패드 | 일반 | 퍼즐 | `games/echo-pad/` | 1~4 키 / 클릭 | `orcaArcade.echoPad.best` (RND) | 빛과 Web Audio 음정으로 재생되는 시퀀스를 순서대로 따라 누르는 기억력 게임입니다. |
| 15 | **Stack Tower** | 타워 쌓기 | 일반 | 액션 | `games/stack-tower/` | Space / 클릭 드롭 | `orcaArcade.stackTower.best` (FLR) | 타이밍에 맞춰 움직이는 블록을 쌓고 튀어나온 부분을 잘라내는 콤보 아케이드입니다. |
| 16 | **Air Flit** | 장애물 비행 | 일반 | 액션 | `games/air-flit/` | Space / ↑ / 클릭 | `orcaArcade.airFlit.best` (GATE) | 중력을 거슬러 점프하며 좁은 게이트를 연속으로 통과하는 원버튼 비행 게임입니다. |
| 17 | **Color Flask** | 물약 색 분류 | 일반 | 퍼즐 | `games/color-flask/` | 클릭 부어넣기 · Z 되돌리기 | `orcaArcade.colorFlask.best` (LVL) | 섞인 색 잉크를 병마다 단색으로 분류하는 퍼즐입니다. 풀이 보장 레벨·되돌리기·예비 병 지원. |
| 18 | **Bus Dispatch** | 버스 배차 | 일반 | 퍼즐 | `games/bus-dispatch/` | 버스 클릭 · Z 되돌리기 | `orcaArcade.busDispatch.best` (STG) | 대기열 앞 승객 색상에 맞춰 막히지 않은 버스를 배차해 태워 보내는 스테이지 퍼즐입니다. |
| 19 | **Park Escape** | 주차장 탈출 | 일반 | 퍼즐 | `games/park-escape/` | 드래그/방향키 · Z 되돌리기 | `orcaArcade.parkEscape.best` (STG) | 6×6 주차장에서 차량을 밀어 붉은 주인공 차를 출구로 빼내는 슬라이딩 퍼즐(8스테이지)입니다. |
| 20 | **Bolt Unwind** | 볼트 풀기 | 일반 | 퍼즐 | `games/bolt-unwind/` | 볼트 클릭 · R 재시작 | `orcaArcade.boltUnwind.best` (STG) | 겹쳐진 금속판의 볼트를 풀어 떨어뜨리고 같은 색 3개씩 상자에 담는 적층 퍼즐(5스테이지)입니다. |
| 21 | **Glow Grid** | 전등 끄기 | 일반 | 퍼즐 | `games/glow-grid/` | 타일 클릭 · Z 되돌리기 | `orcaArcade.glowGrid.best` (STG) | 타일과 상하좌우 이웃 전등을 함께 토글해 모두 끄는 논리 퍼즐(4×4~6×6, 최소 이동수 표시)입니다. |
| 22 | **Mono Pixel** | 노노그램 | 일반 | 퍼즐 | `games/mono-pixel/` | 좌클릭 칠하기 · 우클릭 × | `orcaArcade.monoPixel.best` (CLR) | 행/열 숫자 힌트로 숨겨진 도안을 완성하는 논리 그림 퍼즐(13도안, 줄 논리 100% 풀이 검증)입니다. |
| 23 | **Pipe Loop** | 파이프 연결 | 일반 | 퍼즐 | `games/pipe-loop/` | 타일 클릭 90° 회전 | `orcaArcade.pipeLoop.best` (STG) | 파이프 타일을 돌려 중앙 수원에서 모든 칸까지 끊김 없이 연결하는 네트워크 퍼즐(5×5~7×7)입니다. |
| 24 | **Crate Push** | 상자 밀기 | 일반 | 퍼즐 | `games/crate-push/` | 방향키 / 드래그 · Z 되돌리기 | `orcaArcade.cratePush.best` (STG) | 상자를 밀어 목표 패드에 모두 올리는 창고 논리 퍼즐(8스테이지, BFS 최소 이동수 검증)입니다. |
| 25 | **Num Grid** | 스도쿠 | 일반 | 퍼즐 | `games/num-grid/` | 1~9 입력 · N 메모 · Z 되돌리기 | `orcaArcade.numGrid.best` (CLR) | 행·열·3×3 박스에 1~9를 채우는 숫자 논리 퍼즐(36판 유일 해 검증, 메모·충돌 강조)입니다. |
| 26 | **Tile Fifteen** | 15 퍼즐 | 일반 | 퍼즐 | `games/tile-fifteen/` | 타일 클릭 / 방향키 · Z 되돌리기 | `orcaArcade.tileFifteen.best` (CLR) | 3×3~5×5 격자에서 숫자 타일을 순서대로 정렬하는 슬라이딩 퍼즐(패리티 풀이 보장)입니다. |
| 27 | **Node Untangle** | 선 풀기 | 일반 | 퍼즐 | `games/node-untangle/` | 노드 드래그 · R 재시작 | `orcaArcade.nodeUntangle.best` (STG) | 얽힌 그래프의 노드를 드래그해 교차선을 0개로 만드는 평면 그래프 퍼즐(6~20노드)입니다. |
| 28 | **Pair Match** | 짝 맞추기 | 일반 | 퍼즐 | `games/pair-match/` | 카드 클릭 · R 재시작 | `orcaArcade.pairMatch.best` (CLR) | 자체 제작 기하 SVG 심볼로 짝을 찾는 기억력 카드 퍼즐(4×3 / 4×4 / 6×4)입니다. |
| 29 | **Twenty-One** | 블랙잭 (21) | 비밀 라운지 | 카드 | `games/twenty-one/` | Space 딜 · 1 히트 · 2 스탠드 · 3 더블 | `orcaArcade.twentyOne.best` (CHIP) | Hit/Stand/Double Down과 내추럴 21(3:2)을 지원하는 클래식 21 카드 게임. |
| 30 | **Blind Duel** | 인디언 포커 | 비밀 라운지 | 카드 | `games/blind-duel/` | 1 콜 · 2·3 레이즈 · 4 폴드 | `orcaArcade.blindDuel.best` (CHIP) | 상대 카드 1장만 보고 베팅하는 심리전 듀얼. 10 폴드 벌칙과 블러핑 AI 포함. |
| 31 | **Draw Poker** | 드로우 포커 | 비밀 라운지 | 카드 | `games/draw-poker/` | 1~5 홀드 · Space 드로우 | `orcaArcade.drawPoker.best` (CHIP) | 5장 중 원하는 카드를 홀드해 1회 교체하는 5카드 드로우 포커입니다. 로열 플러시~원페어 판정. |
| 32 | **High-Low** | 하이로우 | 비밀 라운지 | 카드 | `games/high-low/` | ↑/1 높음 · ↓/2 낮음 · 3 캐시아웃 | `orcaArcade.highLow.best` (CHIP) | 다음 카드가 높을지 낮을지 맞히며 잔여 덱 확률 기반 배율을 쌓는 연속 예측 카드 게임입니다. |
| 33 | **Sky Shield** | 미사일 방어 | 일반 | 슈팅 | `games/sky-shield/` | 클릭 / Space 요격 발사 | `orcaArcade.skyShield.best` (BEST) | 낙하하는 유성탄을 충격파로 요격해 4개의 신호탑을 지키는 탄도 방어 슈팅 게임입니다. |
| 34 | **Soft Drop** | 달 착륙선 | 일반 | 액션 | `games/soft-drop/` | ←→ 회전 · ↑/Space 추진 | `orcaArcade.softDrop.best` (BEST) | 중력·속도·기울기·연료를 조절해 평탄한 착륙 패드에 안전하게 안착하는 물리 액션 게임입니다. |
| 35 | **Deck Solitaire** | 솔리테어 | 일반 | 카드 | `games/deck-solitaire/` | 클릭/드래그 · D 뽑기 · A 정리 | `orcaArcade.deckSolitaire.best` (WIN) | 7열 클래식 솔리테어 카드 게임입니다. 1장/3장 뽑기, 자동 정리, 드래그·더블클릭, Undo 지원. |
| 36 | **Core Turret** | 360° 포탑 방어 | 일반 | 슈팅 | `games/core-turret/` | 마우스/←→ 조준 · Space 발사 | `orcaArcade.coreTurret.best` (BEST) | 360° 모든 방향에서 몰려오는 기하 적군을 중앙 회전 포탑으로 막아내는 방어 슈팅입니다. |
| 37 | **Rail Dash** | 3레인 러너 | 일반 | 액션 | `games/rail-dash/` | ←→ 레인 · ↑/Space 점프 | `orcaArcade.railDash.best` (BEST) | 3레인 고속 트랙에서 장애물을 피하고 점프하며 코인을 모으는 원근 러너 액션 게임입니다. |
| 38 | **Dice Vault** | 야찌 (주사위) | 일반 | 카드 | `games/dice-vault/` | 1~5 고정 · Space 굴리기 | `orcaArcade.diceVault.best` (BEST) | 주사위 5개를 최대 3회 굴려 13개 점수 항목을 채우는 클래식 다이스 보드 게임입니다. |
| 39 | **Jet Scroll** | 횡스크롤 슈팅 | 일반 | 슈팅 | `games/jet-scroll/` | 방향키/드래그 · Space 발사 | `orcaArcade.jetScroll.best` (BEST) | 스크롤되는 협곡 지형을 돌파하며 드론과 포탑을 격추하는 횡스크롤 슈팅 게임입니다. |
| 40 | **Pop Mole** | 두더지 잡기 | 일반 | 액션 | `games/pop-mole/` | 클릭 / 1~9 넘패드 | `orcaArcade.popMole.best` (BEST) | 60초 동안 황금 타깃과 함정을 구분해 빠르게 두드리는 3×3 반사신경 액션 게임입니다. |
| 41 | **Flip Reversi** | 리버시 | 일반 | 퍼즐 | `games/flip-reversi/` | 칸 클릭 · Z 되돌리기 | `orcaArcade.flipReversi.best` (AI승) | 8×8 보드에서 상대 돌을 사이에 끼워 뒤집는 전략 보드 게임(1P AI / 2P 로컬)입니다. |
| 42 | **Tank Arena** | 도탄 탱크 | 일반 | 슈팅 | `games/tank-arena/` | WASD/방향키 · 마우스/Space | `orcaArcade.tankArena.best` (BEST) | 벽에 반사되는 포탄으로 AI 탱크를 격파하는 5아레나 탑다운 도탄 슈팅 게임입니다. |
| 43 | **Mini Hockey** | 에어하키 | 일반 | 액션 | `games/mini-hockey/` | 마우스/터치 · T 1P/2P | `orcaArcade.miniHockey.best` (AI승) | 속도 기반 물리 퍽을 주고받는 테이블 에어하키 듀얼(1P AI / 2P 로컬, 7점 선승)입니다. |
| 44 | **Cell Deck** | 프리셀 | 일반 | 카드 | `games/cell-deck/` | 클릭/드래그 · A 정리 · Z 되돌리기 | `orcaArcade.cellDeck.best` (WIN) | 52장이 모두 공개된 8열·프리셀 4칸 전략 카드 퍼즐입니다. 슈퍼무브·자동 정리·Undo 지원. |
| 45 | **Four Row** | 사목 (4목) | 일반 | 퍼즐 | `games/four-row/` | 열 클릭 / 1~7 · T 1P/2P | `orcaArcade.fourRow.best` (AI승) | 7×6 중력 보드에서 4개를 먼저 한 줄로 잇는 전략 보드 게임(1P AI / 2P 로컬)입니다. |
| 46 | **Swarm Dodge** | 서바이벌 슈터 | 일반 | 슈팅 | `games/swarm-dodge/` | WASD 이동 · 마우스/자동 조준 | `orcaArcade.swarmDodge.best` (BEST) | 사방에서 몰려오는 기하 적군을 피하고 격파해 업그레이드를 모으는 아레나 서바이벌 슈팅입니다. |
| 47 | **Point Nine** | 바카라 (9) | 비밀 라운지 | 카드 | `games/point-nine/` | 1·2·3 사이드 · 4~9 칩 · Space 딜 | `orcaArcade.pointNine.best` (CHIP) | 플레이어와 뱅커의 카드 합(mod 10)으로 9에 가까운 쪽을 맞히는 카드 게임. |
| 48 | **Five Line** | 오목 | 일반 | 퍼즐 | `games/five-line/` | 교차점 클릭 · Z 되돌리기 | `orcaArcade.fiveLine.best` (AI승) | 15×15 격자에서 먼저 5목을 완성하는 전략 보드 게임(1P AI / 2P 로컬, Undo)입니다. |
| 49 | **Ring Jump** | 링 점프 | 일반 | 액션 | `games/ring-jump/` | Space / ↑ / 클릭 점프 | `orcaArcade.ringJump.best` (BEST) | 원형 트랙 위를 돌며 가시를 더블점프로 넘는 원버튼 리듬 액션 게임입니다. |
| 50 | **Wave Bouncer** | 구슬 쪼개기 | 일반 | 슈팅 | `games/wave-bouncer/` | ←→ 이동 · Space 작살 | `orcaArcade.waveBouncer.best` (BEST) | 수직 작살로 튕기는 구슬을 대→중→소로 분열시켜 정리하는 5스테이지 슈팅 게임입니다. |
| 51 | **Ore Break** | 광석 부수기 | 칩 벌기 | 액션 | `games/ore-break/` | 마우스 클릭 (3×3 격자) | `orcaArcade.earnedChips` (CHIP) | 3×3 격자의 암석(화강암~다이아)을 클릭해 부수며 칩을 모으는 채굴 게임. |
| 52 | **Dish Dash** | 설거지 | 칩 벌기 | 액션 | `games/dish-wash/` | ←↑↓→ 조합 · Space 헹구기 | `orcaArcade.earnedChips` (CHIP) | 5~10개 랜덤 방향키 조합을 순서대로 입력하고 Space로 헹궈 연습 칩을 버는 설거지 게임입니다. |
| 53 | **Odd-Even** | 홀짝 | 비밀 라운지 | 카드 | `games/odd-even/` | 1 홀 · 2 짝 · 3 더블 | `orcaArcade.oddEven.chips` (CHIP) | 주사위 두 개의 합이 홀인지 짝인지 더블인지 맞히는 게임. |
| 54 | **Track Race** | 미니 경마 | 비밀 라운지 | 액션 | `games/track-race/` | 러너 클릭 · 출발! | `orcaArcade.trackRace.chips` (CHIP) | 배당률이 다른 5마리 러너 중 우승자를 맞히는 미니 경마. |
| 55 | **Spin Wheel** | 룰렛 | 비밀 라운지 | 카드 | `games/spin-wheel/` | 베팅 선택 · 돌리기! | `orcaArcade.spinWheel.chips` (CHIP) | 12칸 휠에서 빨강·검정·홀짝·0(골드 10×)을 맞히는 미니 룰렛. |
| 56 | **Parcel Sort** | 택배 분류 | 칩 벌기 | 액션 | `games/parcel-sort/` | ← / ↓ / → 분류 | `orcaArcade.earnedChips` (CHIP) | 상자 색과 기호에 맞춰 좌·하·우로 빠르게 분류해 칩을 버는 게임. |
| 57 | **Crash Rocket** | 배율 탈출 | 비밀 라운지 | 액션 | `games/crash-rocket/` | Space 발사 / 탈출 | `orcaArcade.crashRocket.chips` (CHIP) | 1.00×부터 치솟는 배율이 폭발하기 전에 탈출하는 타이밍 게임. |
| 58 | **Mine Gems** | 보석 지뢰 | 비밀 라운지 | 퍼즐 | `games/mine-gems/` | 타일 클릭 · 챙기기 | `orcaArcade.mineGems.chips` (CHIP) | 5×5 판에 숨은 폭탄 4개를 피해 보석을 열고 배율을 챙기는 게임. |
| 59 | **Triple Reels** | 3릴 슬롯 | 비밀 라운지 | 카드 | `games/triple-reels/` | Space / 돌리기! | `orcaArcade.tripleReels.chips` (CHIP) | 기호 2~3개를 맞춰 2×~20× 배당을 노리는 3릴 레트로 슬롯. |
| 60 | **Shell Game** | 컵 야바위 | 비밀 라운지 | 액션 | `games/shell-game/` | 컵 클릭 / 1~3 키 | `orcaArcade.shellGame.chips` (CHIP) | 섞이는 3개 컵 중 공이 숨은 컵을 찾아내는 3× 야바위 게임. |
| 61 | **Maze Escape** | 미로 탈출 | 일반 | 퍼즐 | `games/maze-escape/` | ←↑↓→ / WASD | `orcaArcade.mazeEscape.best` (SEC) | 매 판 새로 생성되는 미로(11×11~19×19)를 빠져나오는 최단 시간 퍼즐. |
| 62 | **Lake Cast** | 낚시 타이밍 | 일반 | 액션 | `games/lake-cast/` | Space / 클릭 | `orcaArcade.lakeCast.best` (BEST) | 찌가 물에 잠길 때 맞춰 낚아채 다양한 어종을 낚는 타이밍 게임. |
| 63 | **Word Sprint** | 타자 속도전 | 일반 | 액션 | `games/word-sprint/` | 타자 입력 · Enter | `orcaArcade.wordSprint.best` (BEST) | 45초 동안 한국어/영어 단어를 빠르고 정확하게 입력하는 타자 속도전. |
| 64 | **Step Tower** | 안전 칸 오르기 | 비밀 라운지 | 퍼즐 | `games/step-tower/` | 1·2·3 칸 · Space 챙기기 | `orcaArcade.stepTower.chips` (CHIP) | 6층×3칸 탑에서 폭탄 1칸을 피해 올라가 최대 8× 배율을 노리는 게임. |
| 65 | **Over Under 7** | 주사위 7 | 비밀 라운지 | 카드 | `games/over-under-seven/` | 1 미만 · 2 딱7 · 3 초과 | `orcaArcade.overUnderSeven.chips` (CHIP) | 주사위 두 개 합이 7 미만(2×), 딱 7(5×), 7 초과(2×)인지 맞히는 게임. |
| 66 | **Penalty Shot** | 승부차기 | 비밀 라운지 | 액션 | `games/penalty-shot/` | 1 좌 · 2 중 · 3 우 | `orcaArcade.penaltyShot.chips` (CHIP) | 골키퍼의 다이빙을 피해 3방향으로 차는 2× 승부차기 게임. |
| 67 | **Coin Flip** | 동전 던지기 | 비밀 라운지 | 카드 | `games/coin-flip/` | 1 앞 · 2 뒤 | `orcaArcade.coinFlip.chips` (CHIP) | 앞/뒤를 골라 2× 배당과 연승에 도전하는 초스피드 동전 던지기. |
| 68 | **Brew Stop** | 커피 내리기 | 칩 벌기 | 액션 | `games/brew-stop/` | Space / 클릭 멈추기 | `orcaArcade.earnedChips` (CHIP) | 추출 게이지를 황금 구간에 정확히 멈춰 칩을 버는 커피 내리기 게임. |
| 69 | **Web Deck** | 스파이더 카드 | 일반 | 카드 | `games/web-deck/` | 드래그/클릭 · D 배분 · Z 되돌리기 | `orcaArcade.webDeck.best` (BEST) | 10열 카드를 같은 무늬 내림차순(K→A)으로 정리하는 1슈트/2슈트 스파이더 카드 게임. |
| 70 | **Hex Link** | 육각 연결 | 일반 | 퍼즐 | `games/hex-link/` | 육각 칸 클릭 · T 1P/2P · Z 되돌리기 | `orcaArcade.hexLink.best` (AI승) | 7×7~11×11 육각 격자에서 양쪽 변을 먼저 잇는 전략 보드 게임(1P AI / 2P 로컬). |
| 71 | **Bow Target** | 과녁 양궁 | 일반 | 액션 | `games/bow-target/` | 드래그 조준 · ↑↓/Space 발사 | `orcaArcade.bowTarget.best` (BEST) | 거리와 바람을 읽고 10발을 쏴 최고 합계를 노리는 야외 과녁 양궁 게임. |
| 72 | **Beat Lane** | 리듬 레인 | 일반 | 액션 | `games/beat-lane/` | D·F·J·K / 1~4 / 클릭 | `orcaArcade.beatLane.best` (BEST) | Web Audio 합성 비트 3곡에 맞춰 4레인 노트를 치는 오리지널 리듬 게임. |
| 73 | **Peak Duel** | 하이카드 대결 | 비밀 라운지 | 카드 | `games/peak-duel/` | 1 해 · 2 무승부 · 3 달 · Space 딜 | `orcaArcade.peakDuel.chips` (CHIP) | 양쪽 카드 1장씩 공개해 높은 쪽(2×)이나 무승부(11×)를 맞히는 하이카드 대결. |
| 74 | **Tri Dice** | 주사위 3개 | 비밀 라운지 | 카드 | `games/tri-dice/` | 1 소 · 2 대 · 3 트리플 · Space | `orcaArcade.triDice.chips` (CHIP) | 주사위 3개 합으로 소/대(2×) 또는 트리플(24×)을 맞히는 다이스 테이블 게임. |
| 75 | **Pin Drop** | 핀볼 낙하 | 비밀 라운지 | 액션 | `games/pin-drop/` | ←/→ 위치 · Space/클릭 투하 | `orcaArcade.pinDrop.chips` (CHIP) | 8줄 핀 격자 위로 공을 떨어뜨려 0.5×~8× 배율 슬롯을 노리는 물리 낙하 게임. |
| 76 | **Hand Duel** | 가위바위보 | 비밀 라운지 | 카드 | `games/hand-duel/` | 1 가위 · 2 바위 · 3 보 · Space | `orcaArcade.handDuel.chips` (CHIP) | 승리 2×, 무승부 1× 반환, 연승 기록에 도전하는 초스피드 가위바위보. |

## 공통 규칙 및 안내

- 모든 게임은 외부 라이브러리·CDN·이미지·오디오 파일 없이 순수 HTML5 Canvas / DOM, 바닐라 JavaScript, Web Audio API 합성음으로 동작합니다.
- 각 게임 폴더(`games/<slug>/`)는 독립적으로 실행 가능하며, `index.html`, `style.css`, `game.js` (단일 파일 예외: `games/tetris/index.html`)로 구성됩니다.
- 공통 조작: `Esc` / `P` 일시정지·재개, `R` 재시작, `M` 음소거(`orcaArcade.muted`), `?` 인게임 설명 모달, 창 포커스 해제 시 자동 일시정지.
- 상업 출시·스토어 배포·수익화 계획이 전혀 없으며, 모든 결과는 **`Math.random()` 기반 단순 랜덤**(확률 조작 없음)입니다.

## 개별 README 보유 게임

- [Star Swarm](../games/star-swarm/README.md)
- [Tetris](../games/tetris/README.md)
