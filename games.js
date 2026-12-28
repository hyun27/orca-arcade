(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const GAMES = [
    {
      id: 'prism-breaker',
      title: 'Prism Breaker',
      genre: '액션',
      bg: '#f8e6d5',
      url: 'games/prism-breaker/',
      controls: '←→ / 마우스 · Space',
      description: '각도 반사와 멀티볼·패들 확장·슬로우 파워업을 활용한 벽돌깨기 게임입니다.',
      bestKey: 'orcaArcade.prismBreaker.best',
      bestLabel: 'BEST',
    },
    {
      id: 'grid-serpent',
      title: 'Grid Serpent',
      genre: '액션',
      bg: '#d9f2ea',
      url: 'games/grid-serpent/',
      controls: '←↑↓→ / WASD',
      description: '조각을 먹어 속도를 높이고 황금 코어를 노리는 스네이크 게임입니다. 벽 통과 토글 지원.',
      bestKey: 'orcaArcade.gridSerpent.best',
      bestLabel: 'BEST',
    },
    {
      id: 'orbit-shatter',
      title: 'Orbit Shatter',
      genre: '슈팅',
      bg: '#dbe6fa',
      url: 'games/orbit-shatter/',
      controls: '←→ 회전 · ↑ 추진 · Space',
      description: '관성 회전·추진과 화면 워프를 활용해 3단계로 분열하는 소행성을 격추합니다.',
      bestKey: 'orcaArcade.orbitShatter.best',
      bestLabel: 'BEST',
    },
    {
      id: 'pulse-volley',
      title: 'Pulse Volley',
      genre: '액션',
      bg: '#fae0df',
      url: 'games/pulse-volley/',
      controls: 'W/S · ↑↓ · 1P/2P',
      description: '랠리가 길어질수록 빨라지는 공을 주고받는 대전 게임입니다. AI 대전과 2인 로컬 지원.',
      bestKey: 'orcaArcade.pulseVolley.best',
      bestLabel: 'RALLY',
    },
    {
      id: 'safe-grid',
      title: 'Safe Grid',
      genre: '퍼즐',
      bg: '#e2ecd8',
      url: 'games/safe-grid/',
      controls: '좌클릭 열기 · 우클릭 깃발',
      description: '첫 클릭 안전 보장, 깃발, 숫자 초드, 3종 난이도와 최단시간 기록을 지원하는 그리드 퍼즐.',
      bestKey: 'orcaArcade.safeGrid.bestTime',
      bestLabel: 'SEC',
    },
    {
      id: 'tile-surge',
      title: 'Tile Surge',
      genre: '퍼즐',
      bg: '#f7ecc8',
      url: 'games/tile-surge/',
      controls: '←↑↓→ · Z 되돌리기',
      description: '같은 숫자 타일을 밀어 합치는 슬라이딩 퍼즐입니다. 1회 되돌리기(Undo) 지원.',
      bestKey: 'orcaArcade.tileSurge.best',
      bestLabel: 'BEST',
    },
    {
      id: 'orb-pop',
      title: 'Orb Pop',
      genre: '퍼즐',
      bg: '#ebe0fa',
      url: 'games/orb-pop/',
      controls: '마우스 조준/클릭 · Space',
      description: '벽 반사 조준선을 활용해 같은 색 구슬 3개 이상을 터뜨리고 고립 묶음을 떨어뜨립니다.',
      bestKey: 'orcaArcade.orbPop.best',
      bestLabel: 'BEST',
    },
    {
      id: 'lane-hop',
      title: 'Lane Hop',
      genre: '액션',
      bg: '#d9edf5',
      url: 'games/lane-hop/',
      controls: '←↑↓→ / WASD',
      description: '차량 차선을 피해 달리고 강 위 통나무를 밟아 건너는 타이밍 아케이드 게임입니다.',
      bestKey: 'orcaArcade.laneHop.best',
      bestLabel: 'BEST',
    },
    {
      id: 'sky-wing',
      title: 'Sky Wing',
      genre: '슈팅',
      bg: '#dce4fa',
      url: 'games/sky-wing/',
      controls: '←→ / AD · Space',
      description: '곡선으로 진입해 편대를 이루고 다이빙 공격을 펼치는 적을 요격하는 슈팅 게임입니다.',
      bestKey: 'orcaArcade.skyWing.best',
      bestLabel: 'BEST',
    },
    {
      id: 'star-swarm',
      title: 'Star Swarm',
      genre: '슈팅',
      bg: '#23283d',
      url: 'games/star-swarm/',
      controls: '←→ / AD · Space',
      description: '파괴 가능한 방어벽 뒤에서 내려오는 드론 편대를 막아내는 고정 슈팅 게임입니다.',
      bestKey: 'starSwarm.highScore',
      bestLabel: 'BEST',
    },
    {
      id: 'tetris',
      title: 'Tetris',
      genre: '퍼즐',
      bg: '#212536',
      url: 'games/tetris/',
      controls: '←→↑ · Space · C 홀드',
      description: '홀드, SRS/T-Spin, Web Audio 효과음, Esc 일시정지를 지원하는 단일 파일 테트리스.',
    },
    {
      id: 'dot-runner',
      title: 'Dot Runner',
      genre: '액션',
      bg: '#1c2340',
      url: 'games/dot-runner/',
      controls: '←↑↓→ / WASD',
      description: '4가지 성격의 추격자 AI를 피해 점을 모두 모으고 파워 오브로 역전하는 미로 추격전.',
      bestKey: 'orcaArcade.dotRunner.best',
      bestLabel: 'BEST',
    },
    {
      id: 'spore-crawler',
      title: 'Spore Crawler',
      genre: '슈팅',
      bg: '#23362b',
      url: 'games/spore-crawler/',
      controls: '←↑↓→ · Space',
      description: '중간을 쏘면 둘로 분열하는 다중 마디 크롤러와 장애물 필드를 공략하는 슈팅 게임.',
      bestKey: 'orcaArcade.sporeCrawler.best',
      bestLabel: 'BEST',
    },
    {
      id: 'echo-pad',
      title: 'Echo Pad',
      genre: '퍼즐',
      bg: '#f2e8dc',
      url: 'games/echo-pad/',
      controls: '1~4 키 / 클릭',
      description: '빛과 Web Audio 음정으로 재생되는 시퀀스를 순서대로 따라 누르는 기억력 게임입니다.',
      bestKey: 'orcaArcade.echoPad.best',
      bestLabel: 'RND',
    },
    {
      id: 'stack-tower',
      title: 'Stack Tower',
      genre: '액션',
      bg: '#f7e5cf',
      url: 'games/stack-tower/',
      controls: 'Space / 클릭 드롭',
      description: '타이밍에 맞춰 움직이는 블록을 쌓고 튀어나온 부분을 잘라내는 콤보 아케이드입니다.',
      bestKey: 'orcaArcade.stackTower.best',
      bestLabel: 'FLR',
    },
    {
      id: 'air-flit',
      title: 'Air Flit',
      genre: '액션',
      bg: '#d7ecfa',
      url: 'games/air-flit/',
      controls: 'Space / ↑ / 클릭',
      description: '중력을 거슬러 점프하며 좁은 게이트를 연속으로 통과하는 원버튼 비행 게임입니다.',
      bestKey: 'orcaArcade.airFlit.best',
      bestLabel: 'GATE',
    },
    {
      id: 'color-flask',
      title: 'Color Flask',
      genre: '퍼즐',
      bg: '#f2e8f5',
      url: 'games/color-flask/',
      controls: '클릭 부어넣기 · Z 되돌리기',
      description: '섞인 색 잉크를 병마다 단색으로 분류하는 퍼즐입니다. 풀이 보장 레벨·되돌리기·예비 병 지원.',
      bestKey: 'orcaArcade.colorFlask.best',
      bestLabel: 'LVL',
    },
    {
      id: 'bus-dispatch',
      title: 'Bus Dispatch',
      genre: '퍼즐',
      bg: '#f7ebcf',
      url: 'games/bus-dispatch/',
      controls: '버스 클릭 · Z 되돌리기',
      description: '대기열 앞 승객 색상에 맞춰 막히지 않은 버스를 배차해 태워 보내는 스테이지 퍼즐입니다.',
      bestKey: 'orcaArcade.busDispatch.best',
      bestLabel: 'STG',
    },
    {
      id: 'park-escape',
      title: 'Park Escape',
      genre: '퍼즐',
      bg: '#e0ebe0',
      url: 'games/park-escape/',
      controls: '드래그/방향키 · Z 되돌리기',
      description: '6×6 주차장에서 차량을 밀어 붉은 주인공 차를 출구로 빼내는 슬라이딩 퍼즐(8스테이지)입니다.',
      bestKey: 'orcaArcade.parkEscape.best',
      bestLabel: 'STG',
    },
    {
      id: 'bolt-unwind',
      title: 'Bolt Unwind',
      genre: '퍼즐',
      bg: '#e6e2da',
      url: 'games/bolt-unwind/',
      controls: '볼트 클릭 · R 재시작',
      description: '겹쳐진 금속판의 볼트를 풀어 떨어뜨리고 같은 색 3개씩 상자에 담는 적층 퍼즐(5스테이지)입니다.',
      bestKey: 'orcaArcade.boltUnwind.best',
      bestLabel: 'STG',
    },
    {
      id: 'glow-grid',
      title: 'Glow Grid',
      genre: '퍼즐',
      bg: '#f7ecc8',
      url: 'games/glow-grid/',
      controls: '타일 클릭 · Z 되돌리기',
      description: '타일과 상하좌우 이웃 전등을 함께 토글해 모두 끄는 논리 퍼즐(4×4~6×6, 최소 이동수 표시)입니다.',
      bestKey: 'orcaArcade.glowGrid.best',
      bestLabel: 'STG',
    },
    {
      id: 'mono-pixel',
      title: 'Mono Pixel',
      genre: '퍼즐',
      bg: '#e5e8f0',
      url: 'games/mono-pixel/',
      controls: '좌클릭 칠하기 · 우클릭 ×',
      description: '행/열 숫자 힌트로 숨겨진 도안을 완성하는 논리 그림 퍼즐(13도안, 줄 논리 100% 풀이 검증)입니다.',
      bestKey: 'orcaArcade.monoPixel.best',
      bestLabel: 'CLR',
    },
    {
      id: 'pipe-loop',
      title: 'Pipe Loop',
      genre: '퍼즐',
      bg: '#dceaf5',
      url: 'games/pipe-loop/',
      controls: '타일 클릭 90° 회전',
      description: '파이프 타일을 돌려 중앙 수원에서 모든 칸까지 끊김 없이 연결하는 네트워크 퍼즐(5×5~7×7)입니다.',
      bestKey: 'orcaArcade.pipeLoop.best',
      bestLabel: 'STG',
    },
    {
      id: 'crate-push',
      title: 'Crate Push',
      genre: '퍼즐',
      bg: '#efe3d1',
      url: 'games/crate-push/',
      controls: '방향키 / 드래그 · Z 되돌리기',
      description: '상자를 밀어 목표 패드에 모두 올리는 창고 논리 퍼즐(8스테이지, BFS 최소 이동수 검증)입니다.',
      bestKey: 'orcaArcade.cratePush.best',
      bestLabel: 'STG',
    },
    {
      id: 'num-grid',
      title: 'Num Grid',
      genre: '퍼즐',
      bg: '#e5eef5',
      url: 'games/num-grid/',
      controls: '1~9 입력 · N 메모 · Z 되돌리기',
      description: '행·열·3×3 박스에 1~9를 채우는 숫자 논리 퍼즐(36판 유일 해 검증, 메모·충돌 강조)입니다.',
      bestKey: 'orcaArcade.numGrid.best',
      bestLabel: 'CLR',
    },
    {
      id: 'tile-fifteen',
      title: 'Tile Fifteen',
      genre: '퍼즐',
      bg: '#f5e9dc',
      url: 'games/tile-fifteen/',
      controls: '타일 클릭 / 방향키 · Z 되돌리기',
      description: '3×3~5×5 격자에서 숫자 타일을 순서대로 정렬하는 슬라이딩 퍼즐(패리티 풀이 보장)입니다.',
      bestKey: 'orcaArcade.tileFifteen.best',
      bestLabel: 'CLR',
    },
    {
      id: 'node-untangle',
      title: 'Node Untangle',
      genre: '퍼즐',
      bg: '#e0f0e6',
      url: 'games/node-untangle/',
      controls: '노드 드래그 · R 재시작',
      description: '얽힌 그래프의 노드를 드래그해 교차선을 0개로 만드는 평면 그래프 퍼즐(6~20노드)입니다.',
      bestKey: 'orcaArcade.nodeUntangle.best',
      bestLabel: 'STG',
    },
    {
      id: 'pair-match',
      title: 'Pair Match',
      genre: '퍼즐',
      bg: '#f3e5f0',
      url: 'games/pair-match/',
      controls: '카드 클릭 · R 재시작',
      description: '자체 제작 기하 SVG 심볼로 짝을 찾는 기억력 카드 퍼즐(4×3 / 4×4 / 6×4)입니다.',
      bestKey: 'orcaArcade.pairMatch.best',
      bestLabel: 'CLR',
    },
    {
      id: 'twenty-one',
      title: 'Twenty-One',
      genre: '카드',
      bg: '#e1eee5',
      url: 'games/twenty-one/',
      controls: 'Space 딜 · 1 히트 · 2 스탠드 · 3 더블',
      description: 'Hit/Stand/Double Down과 내추럴 21(3:2)을 지원하는 클래식 21 카드 게임.',
      bestKey: 'orcaArcade.twentyOne.best',
      bestLabel: 'BEST',
    },
    {
      id: 'blind-duel',
      title: 'Blind Duel',
      genre: '카드',
      bg: '#efe2f2',
      url: 'games/blind-duel/',
      controls: '1 콜 · 2·3 레이즈 · 4 폴드',
      description: '상대 카드 1장만 보고 베팅하는 심리전 듀얼. 10 폴드 벌칙과 블러핑 AI 포함.',
      bestKey: 'orcaArcade.blindDuel.best',
      bestLabel: 'BEST',
    },
    {
      id: 'draw-poker',
      title: 'Draw Poker',
      genre: '카드',
      bg: '#e4e8f5',
      url: 'games/draw-poker/',
      controls: '1~5 홀드 · Space 드로우',
      description: '5장 중 원하는 카드를 홀드해 1회 교체하는 5카드 드로우 포커입니다. 로열 플러시~원페어 판정.',
      bestKey: 'orcaArcade.drawPoker.best',
      bestLabel: 'BEST',
    },
    {
      id: 'high-low',
      title: 'High-Low',
      genre: '카드',
      bg: '#f7edd5',
      url: 'games/high-low/',
      controls: '↑/1 높음 · ↓/2 낮음 · 3 캐시아웃',
      description: '다음 카드가 높을지 낮을지 맞히며 잔여 덱 확률 기반 배율을 쌓는 연속 예측 카드 게임입니다.',
      bestKey: 'orcaArcade.highLow.best',
      bestLabel: 'BEST',
    },
    {
      id: 'sky-shield',
      title: 'Sky Shield',
      genre: '슈팅',
      bg: '#dce6f5',
      url: 'games/sky-shield/',
      controls: '클릭 / Space 요격 발사',
      description: '낙하하는 유성탄을 충격파로 요격해 4개의 신호탑을 지키는 탄도 방어 슈팅 게임입니다.',
      bestKey: 'orcaArcade.skyShield.best',
      bestLabel: 'BEST',
    },
    {
      id: 'soft-drop',
      title: 'Soft Drop',
      genre: '액션',
      bg: '#eae4d7',
      url: 'games/soft-drop/',
      controls: '←→ 회전 · ↑/Space 추진',
      description: '중력·속도·기울기·연료를 조절해 평탄한 착륙 패드에 안전하게 안착하는 물리 액션 게임입니다.',
      bestKey: 'orcaArcade.softDrop.best',
      bestLabel: 'BEST',
    },
    {
      id: 'deck-solitaire',
      title: 'Deck Solitaire',
      genre: '카드',
      bg: '#dfeede',
      url: 'games/deck-solitaire/',
      controls: '클릭/드래그 · D 뽑기 · A 정리',
      description: '7열 클래식 솔리테어 카드 게임입니다. 1장/3장 뽑기, 자동 정리, 드래그·더블클릭, Undo 지원.',
      bestKey: 'orcaArcade.deckSolitaire.best',
      bestLabel: 'WIN',
    },
    {
      id: 'core-turret',
      title: 'Core Turret',
      genre: '슈팅',
      bg: '#dce6f5',
      url: 'games/core-turret/',
      controls: '마우스/←→ 조준 · Space 발사',
      description: '360° 모든 방향에서 몰려오는 기하 적군을 중앙 회전 포탑으로 막아내는 방어 슈팅입니다.',
      bestKey: 'orcaArcade.coreTurret.best',
      bestLabel: 'BEST',
    },
    {
      id: 'rail-dash',
      title: 'Rail Dash',
      genre: '액션',
      bg: '#f7e6d5',
      url: 'games/rail-dash/',
      controls: '←→ 레인 · ↑/Space 점프',
      description: '3레인 고속 트랙에서 장애물을 피하고 점프하며 코인을 모으는 원근 러너 액션 게임입니다.',
      bestKey: 'orcaArcade.railDash.best',
      bestLabel: 'BEST',
    },
    {
      id: 'dice-vault',
      title: 'Dice Vault',
      genre: '카드',
      bg: '#efe5f2',
      url: 'games/dice-vault/',
      controls: '1~5 고정 · Space 굴리기',
      description: '주사위 5개를 최대 3회 굴려 13개 점수 항목을 채우는 클래식 다이스 보드 게임입니다.',
      bestKey: 'orcaArcade.diceVault.best',
      bestLabel: 'BEST',
    },
    {
      id: 'jet-scroll',
      title: 'Jet Scroll',
      genre: '슈팅',
      bg: '#d9e7f5',
      url: 'games/jet-scroll/',
      controls: '방향키/드래그 · Space 발사',
      description: '스크롤되는 협곡 지형을 돌파하며 드론과 포탑을 격추하는 횡스크롤 슈팅 게임입니다.',
      bestKey: 'orcaArcade.jetScroll.best',
      bestLabel: 'BEST',
    },
    {
      id: 'pop-mole',
      title: 'Pop Mole',
      genre: '액션',
      bg: '#f7e9cf',
      url: 'games/pop-mole/',
      controls: '클릭 / 1~9 넘패드',
      description: '60초 동안 황금 타깃과 함정을 구분해 빠르게 두드리는 3×3 반사신경 액션 게임입니다.',
      bestKey: 'orcaArcade.popMole.best',
      bestLabel: 'BEST',
    },
    {
      id: 'flip-reversi',
      title: 'Flip Reversi',
      genre: '퍼즐',
      bg: '#dff0e4',
      url: 'games/flip-reversi/',
      controls: '칸 클릭 · Z 되돌리기',
      description: '8×8 보드에서 상대 돌을 사이에 끼워 뒤집는 전략 보드 게임(1P AI / 2P 로컬)입니다.',
      bestKey: 'orcaArcade.flipReversi.best',
      bestLabel: 'AI승',
    },
    {
      id: 'tank-arena',
      title: 'Tank Arena',
      genre: '슈팅',
      bg: '#e6e4d8',
      url: 'games/tank-arena/',
      controls: 'WASD/방향키 · 마우스/Space',
      description: '벽에 반사되는 포탄으로 AI 탱크를 격파하는 5아레나 탑다운 도탄 슈팅 게임입니다.',
      bestKey: 'orcaArcade.tankArena.best',
      bestLabel: 'BEST',
    },
    {
      id: 'mini-hockey',
      title: 'Mini Hockey',
      genre: '액션',
      bg: '#dceaf7',
      url: 'games/mini-hockey/',
      controls: '마우스/터치 · T 1P/2P',
      description: '속도 기반 물리 퍽을 주고받는 테이블 에어하키 듀얼(1P AI / 2P 로컬, 7점 선승)입니다.',
      bestKey: 'orcaArcade.miniHockey.best',
      bestLabel: 'AI승',
    },
    {
      id: 'cell-deck',
      title: 'Cell Deck',
      genre: '카드',
      bg: '#e0ede2',
      url: 'games/cell-deck/',
      controls: '클릭/드래그 · A 정리 · Z 되돌리기',
      description: '52장이 모두 공개된 8열·프리셀 4칸 전략 카드 퍼즐입니다. 슈퍼무브·자동 정리·Undo 지원.',
      bestKey: 'orcaArcade.cellDeck.best',
      bestLabel: 'WIN',
    },
    {
      id: 'four-row',
      title: 'Four Row',
      genre: '퍼즐',
      bg: '#e5e9f5',
      url: 'games/four-row/',
      controls: '열 클릭 / 1~7 · T 1P/2P',
      description: '7×6 중력 보드에서 4개를 먼저 한 줄로 잇는 전략 보드 게임(1P AI / 2P 로컬)입니다.',
      bestKey: 'orcaArcade.fourRow.best',
      bestLabel: 'AI승',
    },
    {
      id: 'swarm-dodge',
      title: 'Swarm Dodge',
      genre: '슈팅',
      bg: '#f5e2dc',
      url: 'games/swarm-dodge/',
      controls: 'WASD 이동 · 마우스/자동 조준',
      description: '사방에서 몰려오는 기하 적군을 피하고 격파해 업그레이드를 모으는 아레나 서바이벌 슈팅입니다.',
      bestKey: 'orcaArcade.swarmDodge.best',
      bestLabel: 'BEST',
    },
    {
      id: 'point-nine',
      title: 'Point Nine',
      genre: '카드',
      bg: '#efe3f2',
      url: 'games/point-nine/',
      controls: '1·2·3 사이드 · 4~9 칩 · Space 딜',
      description: '플레이어와 뱅커의 카드 합(mod 10)으로 9에 가까운 쪽을 맞히는 카드 게임.',
      bestKey: 'orcaArcade.pointNine.best',
      bestLabel: 'BEST',
    },
    {
      id: 'five-line',
      title: 'Five Line',
      genre: '퍼즐',
      bg: '#efe6d5',
      url: 'games/five-line/',
      controls: '교차점 클릭 · Z 되돌리기',
      description: '15×15 격자에서 먼저 5목을 완성하는 전략 보드 게임(1P AI / 2P 로컬, Undo)입니다.',
      bestKey: 'orcaArcade.fiveLine.best',
      bestLabel: 'AI승',
    },
    {
      id: 'ring-jump',
      title: 'Ring Jump',
      genre: '액션',
      bg: '#dceaf7',
      url: 'games/ring-jump/',
      controls: 'Space / ↑ / 클릭 점프',
      description: '원형 트랙 위를 돌며 가시를 더블점프로 넘는 원버튼 리듬 액션 게임입니다.',
      bestKey: 'orcaArcade.ringJump.best',
      bestLabel: 'BEST',
    },
    {
      id: 'wave-bouncer',
      title: 'Wave Bouncer',
      genre: '슈팅',
      bg: '#e0eee5',
      url: 'games/wave-bouncer/',
      controls: '←→ 이동 · Space 작살',
      description: '수직 작살로 튕기는 구슬을 대→중→소로 분열시켜 정리하는 5스테이지 슈팅 게임입니다.',
      bestKey: 'orcaArcade.waveBouncer.best',
      bestLabel: 'BEST',
    },
    {
      id: 'ore-break',
      title: 'Ore Break',
      genre: '액션',
      bg: '#ebe1d1',
      url: 'games/ore-break/',
      controls: '마우스 클릭 (3×3 격자)',
      description: '3×3 격자의 암석(화강암~다이아)을 클릭해 부수며 칩을 모으는 채굴 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'dish-wash',
      title: 'Dish Dash',
      genre: '액션',
      bg: '#dbeefa',
      url: 'games/dish-wash/',
      controls: '←↑↓→ 조합 · Space 헹구기',
      description: '5~10개 랜덤 방향키 조합을 순서대로 입력하고 Space로 헹궈 연습 칩을 버는 설거지 게임입니다.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'odd-even',
      title: 'Odd-Even',
      genre: '카드',
      bg: '#f2e4df',
      url: 'games/odd-even/',
      controls: '1 홀 · 2 짝 · 3 더블',
      description: '주사위 두 개의 합이 홀인지 짝인지 더블인지 맞히는 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'track-race',
      title: 'Track Race',
      genre: '액션',
      bg: '#ece3cf',
      url: 'games/track-race/',
      controls: '러너 클릭 · 출발!',
      description: '배당률이 다른 5마리 러너 중 우승자를 맞히는 미니 경마.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'spin-wheel',
      title: 'Spin Wheel',
      genre: '카드',
      bg: '#f5e6d8',
      url: 'games/spin-wheel/',
      controls: '베팅 선택 · 돌리기!',
      description: '12칸 휠에서 빨강·검정·홀짝·0(골드 10×)을 맞히는 미니 룰렛.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'parcel-sort',
      title: 'Parcel Sort',
      genre: '액션',
      bg: '#e6edd9',
      url: 'games/parcel-sort/',
      controls: '← / ↓ / → 분류',
      description: '상자 색과 기호에 맞춰 좌·하·우로 빠르게 분류해 칩을 버는 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'crash-rocket',
      title: 'Crash Rocket',
      genre: '액션',
      bg: '#efe2d8',
      url: 'games/crash-rocket/',
      controls: 'Space 발사 / 탈출',
      description: '1.00×부터 치솟는 배율이 폭발하기 전에 탈출하는 타이밍 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'mine-gems',
      title: 'Mine Gems',
      genre: '퍼즐',
      bg: '#dfece2',
      url: 'games/mine-gems/',
      controls: '타일 클릭 · 챙기기',
      description: '5×5 판에 숨은 폭탄 4개를 피해 보석을 열고 배율을 챙기는 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'triple-reels',
      title: 'Triple Reels',
      genre: '카드',
      bg: '#f5e8d4',
      url: 'games/triple-reels/',
      controls: 'Space / 돌리기!',
      description: '기호 2~3개를 맞춰 2×~20× 배당을 노리는 3릴 레트로 슬롯.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'shell-game',
      title: 'Shell Game',
      genre: '액션',
      bg: '#f0dfd8',
      url: 'games/shell-game/',
      controls: '컵 클릭 / 1~3 키',
      description: '섞이는 3개 컵 중 공이 숨은 컵을 찾아내는 3× 야바위 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'maze-escape',
      title: 'Maze Escape',
      genre: '퍼즐',
      bg: '#e0eee5',
      url: 'games/maze-escape/',
      controls: '←↑↓→ / WASD',
      description: '매 판 새로 생성되는 미로(11×11~19×19)를 빠져나오는 최단 시간 퍼즐.',
      bestKey: 'orcaArcade.mazeEscape.best',
      bestLabel: 'SEC',
    },
    {
      id: 'lake-cast',
      title: 'Lake Cast',
      genre: '액션',
      bg: '#d9ecf7',
      url: 'games/lake-cast/',
      controls: 'Space / 클릭',
      description: '찌가 물에 잠길 때 맞춰 낚아채 다양한 어종을 낚는 타이밍 게임.',
      bestKey: 'orcaArcade.lakeCast.best',
      bestLabel: 'BEST',
    },
    {
      id: 'word-sprint',
      title: 'Word Sprint',
      genre: '액션',
      bg: '#f7ecc8',
      url: 'games/word-sprint/',
      controls: '타자 입력 · Enter',
      description: '45초 동안 한국어/영어 단어를 빠르고 정확하게 입력하는 타자 속도전.',
      bestKey: 'orcaArcade.wordSprint.best',
      bestLabel: 'BEST',
    },
    {
      id: 'step-tower',
      title: 'Step Tower',
      genre: '퍼즐',
      bg: '#efe5d8',
      url: 'games/step-tower/',
      controls: '1·2·3 칸 · Space 챙기기',
      description: '6층×3칸 탑에서 폭탄 1칸을 피해 올라가 최대 8× 배율을 노리는 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'over-under-seven',
      title: 'Over Under 7',
      genre: '카드',
      bg: '#f2e4df',
      url: 'games/over-under-seven/',
      controls: '1 미만 · 2 딱7 · 3 초과',
      description: '주사위 두 개 합이 7 미만(2×), 딱 7(5×), 7 초과(2×)인지 맞히는 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'penalty-shot',
      title: 'Penalty Shot',
      genre: '액션',
      bg: '#dfece2',
      url: 'games/penalty-shot/',
      controls: '1 좌 · 2 중 · 3 우',
      description: '골키퍼의 다이빙을 피해 3방향으로 차는 2× 승부차기 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'coin-flip',
      title: 'Coin Flip',
      genre: '카드',
      bg: '#f5e8d4',
      url: 'games/coin-flip/',
      controls: '1 앞 · 2 뒤',
      description: '앞/뒤를 골라 2× 배당과 연승에 도전하는 초스피드 동전 던지기.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'brew-stop',
      title: 'Brew Stop',
      genre: '액션',
      bg: '#efe3d1',
      url: 'games/brew-stop/',
      controls: 'Space / 클릭 멈추기',
      description: '추출 게이지를 황금 구간에 정확히 멈춰 칩을 버는 커피 내리기 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'web-deck',
      title: 'Web Deck',
      genre: '카드',
      bg: '#efe8d8',
      url: 'games/web-deck/',
      controls: '드래그/클릭 · D 배분 · Z 되돌리기',
      description: '10열 카드를 같은 무늬 내림차순(K→A)으로 정리하는 1슈트/2슈트 스파이더 카드 게임.',
      bestKey: 'orcaArcade.webDeck.best',
      bestLabel: 'BEST',
    },
    {
      id: 'hex-link',
      title: 'Hex Link',
      genre: '퍼즐',
      bg: '#e2ece9',
      url: 'games/hex-link/',
      controls: '육각 칸 클릭 · T 1P/2P · Z 되돌리기',
      description: '7×7~11×11 육각 격자에서 양쪽 변을 먼저 잇는 전략 보드 게임(1P AI / 2P 로컬).',
      bestKey: 'orcaArcade.hexLink.best',
      bestLabel: 'AI승',
    },
    {
      id: 'bow-target',
      title: 'Bow Target',
      genre: '액션',
      bg: '#e6eee0',
      url: 'games/bow-target/',
      controls: '드래그 조준 · ↑↓/Space 발사',
      description: '거리와 바람을 읽고 10발을 쏴 최고 합계를 노리는 야외 과녁 양궁 게임.',
      bestKey: 'orcaArcade.bowTarget.best',
      bestLabel: 'BEST',
    },
    {
      id: 'beat-lane',
      title: 'Beat Lane',
      genre: '액션',
      bg: '#f2e6dc',
      url: 'games/beat-lane/',
      controls: 'D·F·J·K / 1~4 / 클릭',
      description: 'Web Audio 합성 비트 3곡에 맞춰 4레인 노트를 치는 오리지널 리듬 게임.',
      bestKey: 'orcaArcade.beatLane.best',
      bestLabel: 'BEST',
    },
    {
      id: 'peak-duel',
      title: 'Peak Duel',
      genre: '카드',
      bg: '#f5ebd8',
      url: 'games/peak-duel/',
      controls: '1 해 · 2 무승부 · 3 달 · Space 딜',
      description: '양쪽 카드 1장씩 공개해 높은 쪽(2×)이나 무승부(11×)를 맞히는 하이카드 대결.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'tri-dice',
      title: 'Tri Dice',
      genre: '카드',
      bg: '#efe4d2',
      url: 'games/tri-dice/',
      controls: '1 소 · 2 대 · 3 트리플 · Space',
      description: '주사위 3개 합으로 소/대(2×) 또는 트리플(24×)을 맞히는 다이스 테이블 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'pin-drop',
      title: 'Pin Drop',
      genre: '액션',
      bg: '#f0e5d5',
      url: 'games/pin-drop/',
      controls: '←/→ 위치 · Space/클릭 투하',
      description: '8줄 핀 격자 위로 공을 떨어뜨려 0.5×~8× 배율 슬롯을 노리는 물리 낙하 게임.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
    {
      id: 'hand-duel',
      title: 'Hand Duel',
      genre: '카드',
      bg: '#ece1d1',
      url: 'games/hand-duel/',
      controls: '1 가위 · 2 바위 · 3 보 · Space',
      description: '승리 2×, 무승부 1× 반환, 연승 기록에 도전하는 초스피드 가위바위보.',
      bestKey: 'orcaArcade.chips',
      bestLabel: 'CHIP',
    },
  ];

  // Safe SVG builder (no innerHTML)
  function svgEl(tag, attrs = {}, parent = null) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (parent) parent.appendChild(node);
    return node;
  }

  function makeArt(game) {
    const s = svgEl('svg', { viewBox: '0 0 240 150', 'aria-hidden': 'true' });
    svgEl('rect', { width: 240, height: 150, fill: game.bg }, s);

    switch (game.id) {
      case 'prism-breaker': {
        const cols = ['#d93b2b', '#f59e0b', '#16a34a', '#1d4ed8'];
        cols.forEach((c, r) => {
          for (let i = 0; i < 5; i++) {
            if (r === 2 && i === 3) continue;
            svgEl('rect', { x: 24 + i * 39, y: 24 + r * 14, width: 35, height: 11, fill: c, stroke: '#141414', 'stroke-width': 2 }, s);
          }
        });
        svgEl('line', { x1: 112, y1: 118, x2: 146, y2: 74, stroke: '#141414', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, s);
        svgEl('circle', { cx: 146, cy: 74, r: 7, fill: '#141414' }, s);
        svgEl('rect', { x: 80, y: 124, width: 66, height: 11, fill: '#141414' }, s);
        break;
      }
      case 'grid-serpent': {
        const pts = [[46, 102], [70, 102], [94, 102], [94, 78], [94, 54], [118, 54], [142, 54], [142, 78]];
        pts.forEach(([x, y], i) => {
          svgEl('rect', { x: x - 10, y: y - 10, width: 20, height: 20, fill: i === pts.length - 1 ? '#141414' : '#166534', stroke: '#141414', 'stroke-width': 2 }, s);
        });
        svgEl('polygon', { points: '188,64 199,78 188,92 177,78', fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 174, cy: 42, r: 9, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'orbit-shatter': {
        svgEl('polygon', { points: '52,38 78,30 92,52 80,74 54,70 42,54', fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '166,42 186,34 198,54 184,68 164,60', fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '154,104 170,98 178,116 160,124', fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '116,74 100,108 116,100 132,108', fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 142, cy: 56, r: 3.5, fill: '#141414' }, s);
        break;
      }
      case 'pulse-volley': {
        svgEl('line', { x1: 120, y1: 14, x2: 120, y2: 136, stroke: '#141414', 'stroke-width': 2.5, 'stroke-dasharray': '7 6' }, s);
        svgEl('rect', { x: 26, y: 42, width: 14, height: 56, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 200, y: 66, width: 14, height: 56, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 48, y1: 68, x2: 158, y2: 92, stroke: '#141414', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, s);
        svgEl('circle', { cx: 158, cy: 92, r: 9, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'safe-grid': {
        const vals = [['1', '1', '', ''], ['2', 'F', '1', ''], ['B', '2', '1', ''], ['1', '1', '', '']];
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const x = 64 + c * 29;
            const y = 18 + r * 29;
            const v = vals[r][c];
            const open = v === '1' || v === '2' || v === '';
            svgEl('rect', { x, y, width: 26, height: 26, fill: v === 'B' ? '#d93b2b' : (v === 'F' ? '#f5b82e' : (open ? '#fffdf8' : '#b7ccb0')), stroke: '#141414', 'stroke-width': 2 }, s);
            if (v === '1' || v === '2') {
              const t = svgEl('text', { x: x + 13, y: y + 18, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 900, fill: v === '1' ? '#1d4ed8' : '#166534' }, s);
              t.textContent = v;
            } else if (v === 'F') {
              svgEl('polygon', { points: `${x + 9},${y + 6} ${x + 20},${y + 11} ${x + 9},${y + 16}`, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 1.5 }, s);
              svgEl('line', { x1: x + 9, y1: y + 6, x2: x + 9, y2: y + 21, stroke: '#141414', 'stroke-width': 2 }, s);
            } else if (v === 'B') {
              svgEl('circle', { cx: x + 13, cy: y + 13, r: 6, fill: '#141414' }, s);
            }
          }
        }
        break;
      }
      case 'tile-surge': {
        const tiles = [[62, 22, '2', '#fffdf8', '#141414'], [122, 22, '4', '#f5b82e', '#141414'], [62, 82, '8', '#1d4ed8', '#fffdf8'], [122, 82, '16', '#d93b2b', '#fffdf8']];
        tiles.forEach(([x, y, txt, bg, fg]) => {
          svgEl('rect', { x, y, width: 52, height: 52, fill: bg, stroke: '#141414', 'stroke-width': 2.5 }, s);
          const t = svgEl('text', { x: x + 26, y: y + 34, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 900, fill: fg }, s);
          t.textContent = txt;
        });
        break;
      }
      case 'orb-pop': {
        const orbs = [
          [78, 38, '#d93b2b'], [104, 38, '#d93b2b'], [130, 38, '#f5b82e'], [156, 38, '#1d4ed8'],
          [91, 60, '#d93b2b'], [117, 60, '#16a34a'], [143, 60, '#f5b82e'],
        ];
        orbs.forEach(([x, y, c]) => svgEl('circle', { cx: x, cy: y, r: 12, fill: c, stroke: '#141414', 'stroke-width': 2 }, s));
        svgEl('polyline', { points: '120,126 178,94 148,74', fill: 'none', stroke: '#141414', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, s);
        svgEl('circle', { cx: 120, cy: 126, r: 12, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'lane-hop': {
        svgEl('rect', { x: 0, y: 24, width: 240, height: 42, fill: '#1d4ed8' }, s);
        svgEl('rect', { x: 26, y: 31, width: 72, height: 14, fill: '#d97706', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 132, y: 47, width: 82, height: 14, fill: '#b45309', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 0, y: 66, width: 240, height: 18, fill: '#84cc16' }, s);
        svgEl('rect', { x: 0, y: 84, width: 240, height: 44, fill: '#27272a' }, s);
        svgEl('rect', { x: 40, y: 92, width: 42, height: 16, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 146, y: 108, width: 48, height: 16, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 120, cy: 75, r: 9, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'sky-wing': {
        const foes = [[76, 42, '#d93b2b'], [120, 32, '#f5b82e'], [164, 42, '#d93b2b'], [98, 66, '#1d4ed8'], [142, 66, '#1d4ed8']];
        foes.forEach(([x, y, c]) => {
          svgEl('polygon', { points: `${x},${y + 12} ${x + 14},${y - 4} ${x + 6},${y - 10} ${x},${y - 3} ${x - 6},${y - 10} ${x - 14},${y - 4}`, fill: c, stroke: '#141414', 'stroke-width': 2 }, s);
        });
        svgEl('polygon', { points: '120,104 136,132 120,125 104,132', fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 118, y: 80, width: 4, height: 18, fill: '#141414' }, s);
        break;
      }
      case 'star-swarm': {
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 5; c++) {
            const x = 44 + c * 38;
            const y = 32 + r * 26;
            svgEl('polygon', { points: `${x},${y - 8} ${x + 10},${y} ${x},${y + 8} ${x - 10},${y}`, fill: r === 0 ? '#ff6f91' : '#5fd4c4' }, s);
          }
        }
        [52, 108, 164].forEach((x) => svgEl('rect', { x, y: 88, width: 24, height: 12, fill: '#e6b765' }, s));
        svgEl('polygon', { points: '120,112 136,132 104,132', fill: '#ffc14d' }, s);
        svgEl('rect', { x: 118, y: 74, width: 4, height: 12, fill: '#fff3d6' }, s);
        break;
      }
      case 'tetris': {
        const blocks = [
          [78, 98, '#5b8cff'], [98, 98, '#5b8cff'], [118, 98, '#5b8cff'], [98, 78, '#5b8cff'],
          [138, 98, '#f5b82e'], [158, 98, '#f5b82e'], [138, 78, '#f5b82e'], [158, 78, '#f5b82e'],
          [58, 118, '#5fd4c4'], [78, 118, '#5fd4c4'], [98, 118, '#5fd4c4'], [118, 118, '#5fd4c4'],
          [118, 42, '#ff6f91'], [138, 42, '#ff6f91'], [138, 62, '#ff6f91'], [158, 62, '#ff6f91'],
        ];
        blocks.forEach(([x, y, c]) => svgEl('rect', { x, y, width: 19, height: 19, fill: c, stroke: '#141414', 'stroke-width': 2 }, s));
        break;
      }
      case 'dot-runner': {
        svgEl('rect', { x: 24, y: 24, width: 192, height: 102, fill: 'none', stroke: '#5b8cff', 'stroke-width': 4 }, s);
        svgEl('line', { x1: 68, y1: 52, x2: 172, y2: 52, stroke: '#5b8cff', 'stroke-width': 4 }, s);
        [44, 68, 92, 116].forEach((x) => svgEl('circle', { cx: x, cy: 96, r: 4, fill: '#f5b82e' }, s));
        svgEl('circle', { cx: 146, cy: 96, r: 12, fill: '#ffc14d' }, s);
        svgEl('polygon', { points: '146,96 160,88 160,104', fill: '#1c2340' }, s);
        svgEl('circle', { cx: 186, cy: 96, r: 10, fill: '#ff6f91' }, s);
        break;
      }
      case 'spore-crawler': {
        const segs = [[46, 38], [66, 38], [86, 38], [106, 38], [126, 56], [106, 56], [86, 56]];
        segs.forEach(([x, y], i) => svgEl('circle', { cx: x, cy: y, r: 10, fill: i === segs.length - 1 ? '#ffc14d' : '#5fd4c4', stroke: '#141414', 'stroke-width': 2 }, s));
        [[164, 48], [62, 86], [148, 86], [182, 104]].forEach(([x, y]) => {
          svgEl('rect', { x: x - 8, y: y - 6, width: 16, height: 12, rx: 4, fill: '#ff6f91', stroke: '#141414', 'stroke-width': 2 }, s);
        });
        svgEl('polygon', { points: '120,114 134,132 106,132', fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'echo-pad': {
        const pads = [[70, 26, '#f5b82e'], [124, 26, '#16a34a'], [70, 80, '#d93b2b'], [124, 80, '#1d4ed8']];
        pads.forEach(([x, y, c]) => svgEl('rect', { x, y, width: 46, height: 46, rx: 6, fill: c, stroke: '#141414', 'stroke-width': 2.5 }, s));
        break;
      }
      case 'stack-tower': {
        const slabs = [[52, 112, 136, '#166534'], [62, 90, 116, '#1d4ed8'], [72, 68, 96, '#d93b2b'], [96, 46, 78, '#f5b82e']];
        slabs.forEach(([x, y, w, c]) => svgEl('rect', { x, y, width: w, height: 19, fill: c, stroke: '#141414', 'stroke-width': 2.5 }, s));
        break;
      }
      case 'air-flit': {
        svgEl('rect', { x: 144, y: 0, width: 28, height: 50, fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 144, y: 98, width: 28, height: 52, fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 82, cy: 76, r: 12, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '92,72 104,76 92,80', fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'color-flask': {
        const flasks = [
          { x: 52, layers: ['#1d4ed8', '#1d4ed8', '#d93b2b', '#f5b82e'] },
          { x: 102, layers: ['#d93b2b', '#f5b82e', '#1d4ed8', '#d93b2b'] },
          { x: 152, layers: ['#f5b82e', '#f5b82e', '#1d4ed8', '#166534'] },
        ];
        flasks.forEach(({ x, layers }) => {
          layers.forEach((c, i) => {
            svgEl('rect', { x: x + 3, y: 104 - i * 18, width: 30, height: 18, fill: c }, s);
          });
          svgEl('rect', { x, y: 34, width: 36, height: 92, rx: 12, fill: 'none', stroke: '#141414', 'stroke-width': 3 }, s);
          svgEl('line', { x1: x - 4, y1: 34, x2: x + 40, y2: 34, stroke: '#141414', 'stroke-width': 3 }, s);
        });
        break;
      }
      case 'bus-dispatch': {
        ['#d93b2b', '#d93b2b', '#1d4ed8', '#f5b82e', '#166534'].forEach((c, i) => {
          svgEl('circle', { cx: 48 + i * 24, cy: 36, r: 9, fill: c, stroke: '#141414', 'stroke-width': 2 }, s);
        });
        svgEl('rect', { x: 42, y: 66, width: 68, height: 30, rx: 5, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 128, y: 66, width: 68, height: 30, rx: 5, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 78, y: 106, width: 84, height: 28, rx: 5, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '176,120 194,112 194,128', fill: '#141414' }, s);
        break;
      }
      case 'park-escape': {
        svgEl('rect', { x: 34, y: 20, width: 172, height: 110, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('rect', { x: 200, y: 58, width: 14, height: 24, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 52, y: 60, width: 62, height: 22, rx: 4, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 126, y: 32, width: 22, height: 64, rx: 4, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 162, y: 74, width: 22, height: 44, rx: 4, fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 52, y: 98, width: 60, height: 20, rx: 4, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'bolt-unwind': {
        svgEl('rect', { x: 46, y: 40, width: 112, height: 64, rx: 6, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 84, y: 54, width: 112, height: 64, rx: 6, fill: '#f5b82e', fill_opacity: 0.92, stroke: '#141414', 'stroke-width': 2.5 }, s);
        [[60, 54, '#d93b2b'], [144, 54, '#166534'], [100, 72, '#d93b2b'], [180, 102, '#6d28d9']].forEach(([x, y, c]) => {
          svgEl('circle', { cx: x, cy: y, r: 9, fill: c, stroke: '#141414', 'stroke-width': 2 }, s);
          svgEl('line', { x1: x - 4, y1: y, x2: x + 4, y2: y, stroke: '#fffdf8', 'stroke-width': 2 }, s);
        });
        break;
      }
      case 'glow-grid': {
        const lit = [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const on = lit.some(([lr, lc]) => lr === r && lc === c);
            const x = 68 + c * 36;
            const y = 23 + r * 36;
            svgEl('rect', { x, y, width: 32, height: 32, fill: on ? '#f5b82e' : '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
            svgEl('circle', { cx: x + 16, cy: y + 16, r: 8, fill: on ? '#d93b2b' : '#ebe3d3', stroke: '#141414', 'stroke-width': 2 }, s);
          }
        }
        break;
      }
      case 'mono-pixel': {
        const heart = ['.#.#.', '#####', '#####', '.###.', '..#..'];
        heart.forEach((row, r) => {
          [...row].forEach((ch, c) => {
            svgEl('rect', { x: 74 + c * 19, y: 28 + r * 19, width: 19, height: 19, fill: ch === '#' ? '#141414' : '#fffdf8', stroke: '#141414', 'stroke-width': 1.5 }, s);
          });
        });
        break;
      }
      case 'pipe-loop': {
        svgEl('rect', { x: 52, y: 18, width: 136, height: 114, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polyline', { points: '78,44 120,44 120,76 162,76 162,108', fill: 'none', stroke: '#1d4ed8', 'stroke-width': 14, 'stroke-linecap': 'square', 'stroke-linejoin': 'miter' }, s);
        svgEl('polyline', { points: '120,76 78,76 78,108', fill: 'none', stroke: '#9aa5b1', 'stroke-width': 14, 'stroke-linecap': 'square', 'stroke-linejoin': 'miter' }, s);
        svgEl('circle', { cx: 120, cy: 76, r: 11, fill: '#0e9aa7', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'crate-push': {
        svgEl('rect', { x: 46, y: 24, width: 148, height: 102, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 64, y: 40, width: 112, height: 70, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 152, cy: 75, r: 10, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 104, y: 60, width: 30, height: 30, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 84, cy: 75, r: 11, fill: '#6d28d9', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'num-grid': {
        const nums = [['5', '', '9'], ['', '3', ''], ['7', '', '1']];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const x = 66 + c * 36;
            const y = 21 + r * 36;
            svgEl('rect', { x, y, width: 36, height: 36, fill: (r + c) % 2 === 0 ? '#fffdf8' : '#ebe3d3', stroke: '#141414', 'stroke-width': 2.5 }, s);
            if (nums[r][c]) {
              const t = svgEl('text', { x: x + 18, y: y + 25, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 900, fill: r === 1 ? '#1d4ed8' : '#141414' }, s);
              t.textContent = nums[r][c];
            }
          }
        }
        break;
      }
      case 'tile-fifteen': {
        const vals = ['1', '2', '3', '4', '5', '6', '7', ''];
        vals.forEach((v, i) => {
          const r = Math.floor(i / 4);
          const c = i % 4;
          const x = 48 + c * 36;
          const y = 39 + r * 36;
          if (!v) return;
          svgEl('rect', { x, y, width: 34, height: 34, fill: i % 2 === 0 ? '#fffdf8' : '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
          const t = svgEl('text', { x: x + 17, y: y + 23, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 900, fill: '#141414' }, s);
          t.textContent = v;
        });
        break;
      }
      case 'node-untangle': {
        const pts = [[62, 42], [178, 42], [178, 112], [62, 112], [120, 76]];
        [[0, 2], [1, 3]].forEach(([a, b]) => {
          svgEl('line', { x1: pts[a][0], y1: pts[a][1], x2: pts[b][0], y2: pts[b][1], stroke: '#d93b2b', 'stroke-width': 3 }, s);
        });
        [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [2, 4]].forEach(([a, b]) => {
          svgEl('line', { x1: pts[a][0], y1: pts[a][1], x2: pts[b][0], y2: pts[b][1], stroke: '#166534', 'stroke-width': 2.5 }, s);
        });
        pts.forEach(([x, y], i) => {
          svgEl('circle', { cx: x, cy: y, r: 9, fill: i === 4 ? '#f5b82e' : '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        });
        break;
      }
      case 'pair-match': {
        const cards = [
          [56, 26, '#d93b2b', 'diamond'],
          [104, 26, '#141414', 'back'],
          [152, 26, '#1d4ed8', 'circle'],
          [56, 80, '#1d4ed8', 'circle'],
          [104, 80, '#d93b2b', 'diamond'],
          [152, 80, '#141414', 'back'],
        ];
        cards.forEach(([x, y, c, kind]) => {
          svgEl('rect', { x, y, width: 36, height: 46, rx: 4, fill: kind === 'back' ? '#141414' : '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
          if (kind === 'diamond') {
            svgEl('polygon', { points: `${x + 18},${y + 11} ${x + 28},${y + 23} ${x + 18},${y + 35} ${x + 8},${y + 23}`, fill: c }, s);
          } else if (kind === 'circle') {
            svgEl('circle', { cx: x + 18, cy: y + 23, r: 9, fill: c }, s);
          } else {
            svgEl('rect', { x: x + 9, y: y + 12, width: 18, height: 22, fill: '#f5b82e' }, s);
          }
        });
        break;
      }
      case 'twenty-one': {
        svgEl('rect', { x: 64, y: 26, width: 58, height: 84, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const ta = svgEl('text', { x: 93, y: 66, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#141414' }, s);
        ta.textContent = 'A';
        svgEl('polygon', { points: '93,76 101,88 93,96 85,88', fill: '#141414' }, s);
        svgEl('rect', { x: 118, y: 40, width: 58, height: 84, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const tk = svgEl('text', { x: 147, y: 80, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#d93b2b' }, s);
        tk.textContent = 'K';
        svgEl('polygon', { points: '147,90 155,100 147,110 139,100', fill: '#d93b2b' }, s);
        break;
      }
      case 'blind-duel': {
        svgEl('rect', { x: 54, y: 30, width: 58, height: 88, rx: 6, fill: '#141414', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const tq = svgEl('text', { x: 83, y: 85, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 900, fill: '#f5b82e' }, s);
        tq.textContent = '?';
        svgEl('rect', { x: 128, y: 30, width: 58, height: 88, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const t10 = svgEl('text', { x: 157, y: 84, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#d93b2b' }, s);
        t10.textContent = '10';
        break;
      }
      case 'draw-poker': {
        const specs = [
          [34, '#141414', 'A', false],
          [70, '#d93b2b', 'K', true],
          [106, '#d93b2b', 'Q', true],
          [142, '#d93b2b', 'J', true],
          [178, '#141414', '9', false],
        ];
        specs.forEach(([x, c, rank, held]) => {
          const y = held ? 24 : 38;
          svgEl('rect', { x, y, width: 32, height: 82, rx: 4, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.2 }, s);
          const t = svgEl('text', { x: x + 16, y: y + 48, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 900, fill: c }, s);
          t.textContent = rank;
          if (held) {
            svgEl('rect', { x: x + 2, y: y - 10, width: 28, height: 11, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 1.5 }, s);
          }
        });
        break;
      }
      case 'high-low': {
        svgEl('rect', { x: 64, y: 28, width: 64, height: 92, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const t7 = svgEl('text', { x: 96, y: 84, 'text-anchor': 'middle', 'font-size': 36, 'font-weight': 900, fill: '#141414' }, s);
        t7.textContent = '7';
        svgEl('polygon', { points: '162,36 184,68 140,68', fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '162,114 184,82 140,82', fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'sky-shield': {
        svgEl('line', { x1: 30, y1: 18, x2: 96, y2: 74, stroke: '#d93b2b', 'stroke-width': 3 }, s);
        svgEl('line', { x1: 204, y1: 14, x2: 148, y2: 66, stroke: '#d93b2b', 'stroke-width': 3 }, s);
        svgEl('circle', { cx: 102, cy: 68, r: 22, fill: '#f5b82e', 'fill-opacity': 0.45, stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 148, cy: 66, r: 16, fill: '#1d4ed8', 'fill-opacity': 0.35, stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('line', { x1: 16, y1: 126, x2: 224, y2: 126, stroke: '#141414', 'stroke-width': 3 }, s);
        [36, 76, 164, 204].forEach((x) => svgEl('rect', { x: x - 10, y: 106, width: 20, height: 20, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2 }, s));
        svgEl('polygon', { points: '120,104 134,126 106,126', fill: '#166534', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'soft-drop': {
        svgEl('polyline', { points: '0,126 38,94 68,116 146,116 184,82 240,118 240,150 0,150', fill: '#d6cebe', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 72, y1: 116, x2: 142, y2: 116, stroke: '#166534', 'stroke-width': 5 }, s);
        svgEl('polygon', { points: '108,42 124,70 92,70', fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 96, y1: 70, x2: 90, y2: 82, stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 120, y1: 70, x2: 126, y2: 82, stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '102,72 108,92 114,72', fill: '#d93b2b' }, s);
        break;
      }
      case 'deck-solitaire': {
        [[48, '#141414', 'K'], [88, '#d93b2b', 'Q'], [128, '#141414', 'J'], [168, '#d93b2b', '10']].forEach(([x, c, rank], i) => {
          const y = 26 + i * 14;
          svgEl('rect', { x, y, width: 42, height: 64, rx: 4, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.2 }, s);
          const t = svgEl('text', { x: x + 21, y: y + 39, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 900, fill: c }, s);
          t.textContent = rank;
        });
        break;
      }
      case 'core-turret': {
        svgEl('circle', { cx: 120, cy: 75, r: 52, fill: 'none', stroke: '#141414', 'stroke-width': 1.5, 'stroke-dasharray': '5 5' }, s);
        svgEl('circle', { cx: 120, cy: 75, r: 18, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 120, y1: 75, x2: 158, y2: 42, stroke: '#141414', 'stroke-width': 7, 'stroke-linecap': 'square' }, s);
        svgEl('polygon', { points: '188,36 172,44 180,58', fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 42, y: 88, width: 20, height: 20, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 184, cy: 112, r: 10, fill: '#6d28d9', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'rail-dash': {
        svgEl('polygon', { points: '96,18 144,18 220,150 20,150', fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 112, y1: 18, x2: 86, y2: 150, stroke: '#141414', 'stroke-width': 2, 'stroke-dasharray': '6 6' }, s);
        svgEl('line', { x1: 128, y1: 18, x2: 154, y2: 150, stroke: '#141414', 'stroke-width': 2, 'stroke-dasharray': '6 6' }, s);
        svgEl('rect', { x: 64, y: 74, width: 32, height: 18, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 132, y: 98, width: 40, height: 12, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 120, cy: 62, r: 8, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 120, cy: 124, r: 12, fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'dice-vault': {
        const dice = [
          { x: 54, y: 42, bg: '#fffdf8', pips: [[14, 14], [34, 34]] },
          { x: 102, y: 28, bg: '#f5b82e', pips: [[14, 14], [34, 14], [24, 24], [14, 34], [34, 34]] },
          { x: 144, y: 66, bg: '#fffdf8', pips: [[14, 14], [24, 24], [34, 34]] },
        ];
        dice.forEach(({ x, y, bg, pips }) => {
          svgEl('rect', { x, y, width: 48, height: 48, rx: 7, fill: bg, stroke: '#141414', 'stroke-width': 2.5 }, s);
          pips.forEach(([px, py]) => svgEl('circle', { cx: x + px, cy: y + py, r: 4, fill: '#141414' }, s));
        });
        break;
      }
      case 'jet-scroll': {
        svgEl('polygon', { points: '0,0 240,0 240,34 180,22 120,38 60,18 0,32', fill: '#d6cebe', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '0,150 240,150 240,118 190,128 126,112 66,130 0,118', fill: '#d6cebe', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '42,64 82,76 42,88 52,76', fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 92, y: 74, width: 22, height: 5, fill: '#141414' }, s);
        svgEl('rect', { x: 148, y: 58, width: 22, height: 22, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 196, cy: 90, r: 10, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'pop-mole': {
        [[72, 54, '#1d4ed8'], [120, 54, '#ebe3d3'], [168, 54, '#f5b82e'], [72, 102, '#ebe3d3'], [120, 102, '#d93b2b'], [168, 102, '#166534']].forEach(([x, y, c]) => {
          svgEl('ellipse', { cx: x, cy: y + 12, rx: 18, ry: 7, fill: '#141414' }, s);
          if (c !== '#ebe3d3') {
            svgEl('circle', { cx: x, cy: y, r: 12, fill: c, stroke: '#141414', 'stroke-width': 2.5 }, s);
            svgEl('circle', { cx: x - 4, cy: y - 2, r: 2, fill: '#fffdf8' }, s);
            svgEl('circle', { cx: x + 4, cy: y - 2, r: 2, fill: '#fffdf8' }, s);
          }
        });
        break;
      }
      case 'flip-reversi': {
        svgEl('rect', { x: 56, y: 18, width: 128, height: 114, fill: '#166534', stroke: '#141414', 'stroke-width': 3 }, s);
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            svgEl('rect', { x: 56 + c * 32, y: 18 + r * 28.5, width: 32, height: 28.5, fill: 'none', stroke: '#141414', 'stroke-width': 1.5 }, s);
          }
        }
        [[104, 61, '#141414'], [136, 61, '#fffdf8'], [104, 89, '#fffdf8'], [136, 89, '#141414']].forEach(([x, y, c]) => {
          svgEl('circle', { cx: x, cy: y, r: 10, fill: c, stroke: '#141414', 'stroke-width': 2 }, s);
        });
        break;
      }
      case 'tank-arena': {
        svgEl('rect', { x: 26, y: 18, width: 188, height: 114, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('rect', { x: 108, y: 42, width: 24, height: 66, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 50, y: 82, width: 30, height: 22, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 65, y1: 93, x2: 88, y2: 78, stroke: '#141414', 'stroke-width': 4 }, s);
        svgEl('polyline', { points: '88,78 120,24 176,62', fill: 'none', stroke: '#d93b2b', 'stroke-width': 2.5, 'stroke-dasharray': '5 4' }, s);
        svgEl('rect', { x: 162, y: 54, width: 30, height: 22, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'mini-hockey': {
        svgEl('rect', { x: 30, y: 20, width: 180, height: 110, rx: 14, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('line', { x1: 120, y1: 20, x2: 120, y2: 130, stroke: '#1d4ed8', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 120, cy: 75, r: 18, fill: 'none', stroke: '#d93b2b', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 68, cy: 75, r: 13, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 172, cy: 75, r: 13, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 120, cy: 75, r: 7, fill: '#141414' }, s);
        break;
      }
      case 'cell-deck': {
        for (let i = 0; i < 4; i++) {
          svgEl('rect', { x: 38 + i * 44, y: 22, width: 32, height: 22, rx: 3, fill: i === 1 ? '#f5b82e' : '#fffdf8', stroke: '#141414', 'stroke-width': 2 }, s);
        }
        [[38, '#141414', 'A'], [82, '#d93b2b', '7'], [126, '#141414', '6'], [170, '#d93b2b', '5']].forEach(([x, c, rank], i) => {
          svgEl('rect', { x, y: 58 + (i % 2) * 14, width: 34, height: 56, rx: 4, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.2 }, s);
          const t = svgEl('text', { x: x + 17, y: 92 + (i % 2) * 14, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 900, fill: c }, s);
          t.textContent = rank;
        });
        break;
      }
      case 'four-row': {
        svgEl('rect', { x: 46, y: 22, width: 148, height: 108, rx: 6, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 3 }, s);
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            const fill = (r === c) ? '#d93b2b' : (r === 2 && c < 2 ? '#f5b82e' : '#fffdf8');
            svgEl('circle', { cx: 70 + c * 33, cy: 44 + r * 32, r: 11, fill, stroke: '#141414', 'stroke-width': 2 }, s);
          }
        }
        break;
      }
      case 'swarm-dodge': {
        svgEl('circle', { cx: 120, cy: 75, r: 12, fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        [[56, 36, '#d93b2b'], [182, 42, '#d93b2b'], [64, 112, '#1d4ed8'], [178, 108, '#6d28d9']].forEach(([x, y, c]) => {
          svgEl('circle', { cx: x, cy: y, r: 9, fill: c, stroke: '#141414', 'stroke-width': 2 }, s);
        });
        svgEl('circle', { cx: 92, cy: 56, r: 5, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 1.5 }, s);
        svgEl('circle', { cx: 150, cy: 62, r: 3.5, fill: '#141414' }, s);
        break;
      }
      case 'point-nine': {
        svgEl('rect', { x: 46, y: 28, width: 58, height: 88, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const tp = svgEl('text', { x: 75, y: 82, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 900, fill: '#1d4ed8' }, s);
        tp.textContent = '9';
        svgEl('rect', { x: 136, y: 34, width: 58, height: 88, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const tb = svgEl('text', { x: 165, y: 88, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 900, fill: '#d93b2b' }, s);
        tb.textContent = '8';
        break;
      }
      case 'five-line': {
        svgEl('rect', { x: 52, y: 18, width: 136, height: 114, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        for (let i = 1; i <= 3; i++) {
          svgEl('line', { x1: 52 + i * 34, y1: 18, x2: 52 + i * 34, y2: 132, stroke: '#141414', 'stroke-width': 1.5 }, s);
          svgEl('line', { x1: 52, y1: 18 + i * 28.5, x2: 188, y2: 18 + i * 28.5, stroke: '#141414', 'stroke-width': 1.5 }, s);
        }
        [[86, 46, '#141414'], [120, 75, '#141414'], [154, 103, '#141414'], [120, 46, '#d93b2b'], [86, 103, '#d93b2b']].forEach(([x, y, c]) => {
          svgEl('circle', { cx: x, cy: y, r: 9, fill: c, stroke: '#141414', 'stroke-width': 1.8 }, s);
        });
        break;
      }
      case 'ring-jump': {
        svgEl('circle', { cx: 120, cy: 78, r: 44, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 5 }, s);
        svgEl('polygon', { points: '120,16 112,34 128,34', fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 168, cy: 52, r: 9, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 78, cy: 58, r: 5, fill: '#1d4ed8' }, s);
        break;
      }
      case 'wave-bouncer': {
        svgEl('circle', { cx: 82, cy: 52, r: 22, fill: '#6d28d9', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 162, cy: 76, r: 14, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 120, y1: 124, x2: 120, y2: 32, stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('polygon', { points: '120,24 114,36 126,36', fill: '#141414' }, s);
        svgEl('rect', { x: 106, y: 120, width: 28, height: 14, fill: '#166534', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('line', { x1: 16, y1: 134, x2: 224, y2: 134, stroke: '#141414', 'stroke-width': 3 }, s);
        break;
      }
      case 'ore-break': {
        svgEl('polygon', { points: '68,120 56,82 82,36 128,28 170,52 178,96 154,126', fill: '#57534e', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('polygon', { points: '88,58 106,50 112,68 94,74', fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('polygon', { points: '132,78 152,70 156,92 136,96', fill: '#38bdf8', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('line', { x1: 120, y1: 30, x2: 110, y2: 68, stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('line', { x1: 110, y1: 68, x2: 134, y2: 104, stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'dish-wash': {
        svgEl('circle', { cx: 120, cy: 76, r: 44, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('circle', { cx: 120, cy: 76, r: 28, fill: '#dbeafe', stroke: '#1d4ed8', 'stroke-width': 2 }, s);
        ['←', '↑', '→'].forEach((glyph, i) => {
          const x = 76 + i * 32;
          svgEl('rect', { x, y: 62, width: 24, height: 24, fill: i === 1 ? '#f5b82e' : '#fffdf8', stroke: '#141414', 'stroke-width': 2 }, s);
          const t = svgEl('text', { x: x + 12, y: 79, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 900, fill: '#141414' }, s);
          t.textContent = glyph;
        });
        svgEl('circle', { cx: 66, cy: 36, r: 9, fill: '#bae6fd', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 174, cy: 40, r: 12, fill: '#e0f2fe', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'odd-even': {
        svgEl('rect', { x: 56, y: 40, width: 54, height: 54, rx: 8, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        const t1 = svgEl('text', { x: 83, y: 76, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#d93b2b' }, s);
        t1.textContent = '3';
        svgEl('rect', { x: 130, y: 56, width: 54, height: 54, rx: 8, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        const t2 = svgEl('text', { x: 157, y: 92, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#1d4ed8' }, s);
        t2.textContent = '4';
        break;
      }
      case 'track-race': {
        [36, 62, 88, 114].forEach((y, i) => {
          svgEl('rect', { x: 24, y, width: 184, height: 18, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2 }, s);
          const rx = [148, 112, 132, 92][i];
          const rc = ['#f5b82e', '#1d4ed8', '#d93b2b', '#166534'][i];
          svgEl('rect', { x: rx, y: y + 3, width: 22, height: 12, fill: rc, stroke: '#141414', 'stroke-width': 1.8 }, s);
        });
        svgEl('line', { x1: 196, y1: 28, x2: 196, y2: 138, stroke: '#141414', 'stroke-width': 3, 'stroke-dasharray': '5 4' }, s);
        break;
      }
      case 'spin-wheel': {
        svgEl('circle', { cx: 120, cy: 78, r: 48, fill: '#141414', stroke: '#d4a644', 'stroke-width': 5 }, s);
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          svgEl('line', { x1: 120, y1: 78, x2: 120 + Math.cos(a) * 46, y2: 78 + Math.sin(a) * 46, stroke: '#d4a644', 'stroke-width': 2 }, s);
        }
        svgEl('circle', { cx: 120, cy: 78, r: 14, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('polygon', { points: '120,30 112,16 128,16', fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'parcel-sort': {
        svgEl('rect', { x: 88, y: 26, width: 64, height: 58, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 3 }, s);
        const tp = svgEl('text', { x: 120, y: 65, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#fffdf8' }, s);
        tp.textContent = '▲';
        [['←', '#d93b2b', 42], ['↓', '#166534', 102], ['→', '#1d4ed8', 162]].forEach(([g, c, x]) => {
          svgEl('rect', { x, y: 100, width: 36, height: 28, fill: c, stroke: '#141414', 'stroke-width': 2 }, s);
          const t = svgEl('text', { x: x + 18, y: 119, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 900, fill: '#fffdf8' }, s);
          t.textContent = g;
        });
        break;
      }
      case 'crash-rocket': {
        svgEl('rect', { x: 26, y: 20, width: 188, height: 110, fill: '#14120f', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('polyline', { points: '38,116 90,104 140,76 196,34', fill: 'none', stroke: '#f6d57a', 'stroke-width': 4 }, s);
        svgEl('circle', { cx: 196, cy: 34, r: 7, fill: '#4ade80', stroke: '#141414', 'stroke-width': 2 }, s);
        const tm = svgEl('text', { x: 96, y: 62, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 900, fill: '#f6d57a' }, s);
        tm.textContent = '3.4×';
        break;
      }
      case 'mine-gems': {
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const x = 66 + c * 38;
            const y = 20 + r * 38;
            const isGem = (r === 0 && c === 1) || (r === 1 && c === 0) || (r === 2 && c === 2);
            const isBomb = r === 1 && c === 2;
            svgEl('rect', { x, y, width: 32, height: 32, fill: isGem ? '#166534' : (isBomb ? '#b91c1c' : '#2e2720'), stroke: '#141414', 'stroke-width': 2 }, s);
            if (isGem || isBomb) {
              const t = svgEl('text', { x: x + 16, y: y + 22, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 900, fill: isGem ? '#86efac' : '#fecaca' }, s);
              t.textContent = isGem ? '◆' : '×';
            }
          }
        }
        break;
      }
      case 'triple-reels': {
        ['7', '7', '7'].forEach((ch, i) => {
          const x = 44 + i * 54;
          svgEl('rect', { x, y: 38, width: 44, height: 72, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
          const t = svgEl('text', { x: x + 22, y: 86, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 900, fill: i === 1 ? '#d93b2b' : '#141414' }, s);
          t.textContent = ch;
        });
        break;
      }
      case 'shell-game': {
        [64, 120, 176].forEach((cx, i) => {
          if (i === 1) svgEl('circle', { cx, cy: 108, r: 10, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
          const y = i === 1 ? 34 : 58;
          svgEl('rect', { x: cx - 20, y, width: 40, height: 50, rx: 10, fill: '#8c2d19', stroke: '#141414', 'stroke-width': 2.5 }, s);
        });
        break;
      }
      case 'maze-escape': {
        svgEl('rect', { x: 46, y: 20, width: 148, height: 110, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('polyline', { points: '46,56 120,56 120,92 162,92', fill: 'none', stroke: '#141414', 'stroke-width': 4 }, s);
        svgEl('polyline', { points: '86,20 86,40', fill: 'none', stroke: '#141414', 'stroke-width': 4 }, s);
        svgEl('polyline', { points: '158,20 158,64', fill: 'none', stroke: '#141414', 'stroke-width': 4 }, s);
        svgEl('circle', { cx: 64, cy: 38, r: 9, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 168, y: 102, width: 18, height: 18, fill: '#166534', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'lake-cast': {
        svgEl('rect', { x: 0, y: 78, width: 240, height: 72, fill: '#60a5fa' }, s);
        svgEl('line', { x1: 28, y1: 18, x2: 146, y2: 78, stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 146, cy: 78, r: 12, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 136, y: 78, width: 20, height: 10, fill: '#fffdf8' }, s);
        svgEl('ellipse', { cx: 146, cy: 90, rx: 34, ry: 8, fill: 'none', stroke: '#fffdf8', 'stroke-width': 2 }, s);
        break;
      }
      case 'word-sprint': {
        svgEl('rect', { x: 36, y: 34, width: 168, height: 82, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        const tw = svgEl('text', { x: 120, y: 74, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#141414' }, s);
        tw.textContent = 'ABC';
        svgEl('rect', { x: 64, y: 88, width: 112, height: 10, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'step-tower': {
        [0, 1, 2].forEach((r) => {
          [0, 1, 2].forEach((c) => {
            const x = 66 + c * 38;
            const y = 96 - r * 32;
            const fill = (r === 1 && c === 1) ? '#d93b2b' : (r === 0 && c === 0 ? '#166534' : '#2b241d');
            svgEl('rect', { x, y, width: 32, height: 24, fill, stroke: '#d4a644', 'stroke-width': 2 }, s);
          });
        });
        break;
      }
      case 'over-under-seven': {
        svgEl('rect', { x: 46, y: 40, width: 52, height: 52, rx: 7, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('rect', { x: 142, y: 40, width: 52, height: 52, rx: 7, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        const t7 = svgEl('text', { x: 120, y: 82, 'text-anchor': 'middle', 'font-size': 36, 'font-weight': 900, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 1.5 }, s);
        t7.textContent = '7';
        break;
      }
      case 'penalty-shot': {
        svgEl('rect', { x: 42, y: 26, width: 156, height: 74, fill: 'none', stroke: '#141414', 'stroke-width': 5 }, s);
        svgEl('rect', { x: 108, y: 48, width: 24, height: 42, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2.5 }, s);
        svgEl('circle', { cx: 120, cy: 118, r: 12, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2.5 }, s);
        break;
      }
      case 'coin-flip': {
        svgEl('circle', { cx: 120, cy: 76, r: 42, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 4 }, s);
        svgEl('circle', { cx: 120, cy: 76, r: 30, fill: 'none', stroke: '#141414', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, s);
        const tc = svgEl('text', { x: 120, y: 86, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#141414' }, s);
        tc.textContent = 'H';
        break;
      }
      case 'brew-stop': {
        svgEl('rect', { x: 78, y: 42, width: 64, height: 58, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('rect', { x: 84, y: 62, width: 52, height: 32, fill: '#7c4a26' }, s);
        svgEl('rect', { x: 46, y: 114, width: 148, height: 14, fill: '#e5e7eb', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('rect', { x: 106, y: 114, width: 28, height: 14, fill: '#f5b82e' }, s);
        break;
      }
      case 'web-deck': {
        for (let i = 0; i < 6; i++) {
          const x = 30 + i * 31;
          svgEl('rect', { x, y: 24, width: 26, height: 36, rx: 3, fill: '#2b4f4a', stroke: '#141414', 'stroke-width': 2 }, s);
          svgEl('rect', { x, y: 54 + (i % 3) * 14, width: 26, height: 38, rx: 3, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2 }, s);
          const tx = svgEl('text', { x: x + 13, y: 78 + (i % 3) * 14, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 900, fill: i % 2 ? '#b3261e' : '#141414' }, s);
          tx.textContent = i % 2 ? '♥' : '♠';
        }
        break;
      }
      case 'hex-link': {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const cx = 74 + c * 26 + r * 11;
            const cy = 38 + r * 23;
            const fill = (r === 1 && c <= 2) ? '#0f766e' : (c === 2 && r >= 1) ? '#c2410c' : '#fffdf8';
            svgEl('polygon', { points: `${cx},${cy - 11} ${cx + 10},${cy - 5} ${cx + 10},${cy + 5} ${cx},${cy + 11} ${cx - 10},${cy + 5} ${cx - 10},${cy - 5}`, fill, stroke: '#141414', 'stroke-width': 2 }, s);
          }
        }
        break;
      }
      case 'bow-target': {
        svgEl('circle', { cx: 148, cy: 76, r: 44, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        svgEl('circle', { cx: 148, cy: 76, r: 30, fill: '#1d4ed8', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 148, cy: 76, r: 18, fill: '#d93b2b', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('circle', { cx: 148, cy: 76, r: 8, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        svgEl('line', { x1: 42, y1: 102, x2: 146, y2: 76, stroke: '#141414', 'stroke-width': 3.5 }, s);
        svgEl('polygon', { points: '148,76 135,72 138,83', fill: '#141414' }, s);
        break;
      }
      case 'beat-lane': {
        const lanes = ['#d93b2b', '#f5b82e', '#0f766e', '#1d4ed8'];
        lanes.forEach((col, i) => {
          const x = 52 + i * 36;
          svgEl('rect', { x, y: 18, width: 28, height: 116, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 2 }, s);
          svgEl('rect', { x: x + 2, y: 30 + ((i * 29) % 58), width: 24, height: 14, rx: 3, fill: col, stroke: '#141414', 'stroke-width': 2 }, s);
        });
        svgEl('line', { x1: 44, y1: 108, x2: 196, y2: 108, stroke: '#141414', 'stroke-width': 4 }, s);
        break;
      }
      case 'peak-duel': {
        svgEl('rect', { x: 46, y: 32, width: 58, height: 84, rx: 6, fill: '#fffdf8', stroke: '#d4a644', 'stroke-width': 3 }, s);
        svgEl('rect', { x: 136, y: 32, width: 58, height: 84, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
        const ts = svgEl('text', { x: 75, y: 84, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#b45309' }, s);
        ts.textContent = 'K';
        const tm = svgEl('text', { x: 165, y: 84, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 900, fill: '#1e3a8a' }, s);
        tm.textContent = 'Q';
        const tv = svgEl('text', { x: 120, y: 80, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 900, fill: '#141414' }, s);
        tv.textContent = 'VS';
        break;
      }
      case 'tri-dice': {
        [[56, 56, '3'], [104, 42, '5'], [152, 56, '6']].forEach(([x, y, v]) => {
          svgEl('rect', { x, y, width: 38, height: 38, rx: 6, fill: '#fffdf8', stroke: '#141414', 'stroke-width': 3 }, s);
          const td = svgEl('text', { x: x + 19, y: y + 26, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 900, fill: '#141414' }, s);
          td.textContent = v;
        });
        svgEl('rect', { x: 56, y: 112, width: 134, height: 18, rx: 4, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        break;
      }
      case 'pin-drop': {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c <= r + 1; c++) {
            const cx = 120 - (r + 1) * 16 + c * 32;
            const cy = 34 + r * 22;
            svgEl('circle', { cx, cy, r: 4, fill: '#141414' }, s);
          }
        }
        svgEl('circle', { cx: 128, cy: 52, r: 8, fill: '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        [44, 80, 116, 152].forEach((x, i) => {
          svgEl('rect', { x, y: 116, width: 32, height: 18, fill: i === 0 || i === 3 ? '#d93b2b' : '#f5b82e', stroke: '#141414', 'stroke-width': 2 }, s);
        });
        break;
      }
      case 'hand-duel': {
        [[64, '#f5b82e', 'V'], [120, '#d93b2b', 'O'], [176, '#1d4ed8', '□']].forEach(([cx, col, ch]) => {
          svgEl('circle', { cx, cy: 76, r: 24, fill: col, stroke: '#141414', 'stroke-width': 3 }, s);
          const th = svgEl('text', { x: cx, y: 84, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 900, fill: '#fffdf8' }, s);
          th.textContent = ch;
        });
        break;
      }
      default:
        break;
    }

    return s;
  }

  const STORAGE = {
    favorites: 'orcaArcade.favorites',
    recent: 'orcaArcade.recent',
    lang: 'orcaArcade.lang',
    lounge: 'orcaArcade.lounge',
    maxRecent: 6,
  };

  const GUIDES_KO = window.ORCA_GAME_GUIDES || {};
  const GUIDES_EN = window.ORCA_GAME_GUIDES_EN || {};
  const NAMES_KO = window.ORCA_GAME_NAMES_KO || {};

  const I18N = {
    ko: {
      title: 'Orca Arcade — 고전 미니게임 모음집',
      metaCatalog: '오리지널 아케이드 카탈로그 · 총 76종',
      loungeBtn: '비밀 라운지',
      loungeTitle: '비밀 라운지',
      loungeDesc: '기본 500칩 제공. 게임을 진행하여 칩을 벌고 테이블에 앉으세요!',
      loungeOre: '⛏ 광석 부수기',
      loungeDish: '🫧 설거지',
      loungeParcel: '📦 택배 분류',
      loungeBrew: '☕ 커피 내리기',
      loungeExit: '나가기',
      loungeChips: '보유 칩',
      alleyCategory: '비밀 라운지',
      chipJobsTitle: '칩 벌기',
      chipJobsDesc: '칩이 부족하면 여기서 채워 가세요.',
      keyPrefix: '공통 조작 ',
      keyPause: '정지',
      keyRestart: '재시작',
      keyMute: '음소거',
      commonPrefix: '공통: ',
      searchPlaceholder: '게임 이름·설명·조작 검색 (/ 키)',
      searchAria: '게임 검색',
      clearSearchAria: '검색어 지우기',
      randomBtn: '랜덤 게임 →',
      recentLabel: '최근 플레이',
      footerDesc: ' · Orca AI 테스트로 제작되었으며, 상업 출시·스토어 배포·수익화 계획이 전혀 없습니다.',
      emptyFav: '즐겨찾기한 게임이 아직 없습니다. 카드 우측 하단 ☆ 버튼을 눌러 추가해 보세요.',
      emptySearch: '검색 조건에 맞는 게임이 없습니다.',
      guideBtn: '? 설명',
      guideBtnAria: (title) => `${title} 게임 방법 및 설명 보기`,
      favAddAria: (title) => `${title} 즐겨찾기 추가`,
      favRemoveAria: (title) => `${title} 즐겨찾기 해제`,
      goalHeading: '목표',
      stepsHeading: '게임 하는 방법',
      controlsHeading: '조작법',
      tipsHeading: '플레이 팁',
      closeBtn: '닫기 (Esc)',
      closeAria: '설명 닫기',
      playNow: '바로 플레이 →',
      fallbackStep: '화면의 안내에 따라 플레이하세요.',
      genreLabel: {
        '전체': '전체',
        '즐겨찾기': '★ 즐겨찾기',
        '액션': '액션',
        '슈팅': '슈팅',
        '퍼즐': '퍼즐',
        '카드': '카드',
      },
      bestLabel: {
        AI승: 'AI승',
      },
    },
    en: {
      title: 'Orca Arcade — Classic Minigame Collection',
      metaCatalog: 'Original Arcade Catalog · 76 Games',
      loungeBtn: 'Secret Lounge',
      loungeTitle: 'Secret Lounge',
      loungeDesc: 'Start with 500 chips. Play games to earn more and take a seat!',
      loungeOre: '⛏ Mine Chips',
      loungeDish: '🫧 Dish Dash',
      loungeParcel: '📦 Parcel Sort',
      loungeBrew: '☕ Brew Stop',
      loungeExit: 'Exit',
      loungeChips: 'Chips',
      alleyCategory: 'Secret Lounge',
      chipJobsTitle: 'Earn Chips',
      chipJobsDesc: 'Running low? Fill your stack here.',
      keyPrefix: 'Keys ',
      keyPause: 'Pause',
      keyRestart: 'Restart',
      keyMute: 'Mute',
      commonPrefix: 'Common: ',
      searchPlaceholder: 'Search games, descriptions, controls (/)',
      searchAria: 'Search games',
      clearSearchAria: 'Clear search',
      randomBtn: 'Random Game →',
      recentLabel: 'RECENT',
      footerDesc: ' · Built as an Orca AI test · No commercial release, store distribution, or monetization planned',
      emptyFav: 'No favorite games yet. Click the ☆ button on a card to save one.',
      emptySearch: 'No games match your search.',
      guideBtn: '? Guide',
      guideBtnAria: (title) => `How to play ${title}`,
      favAddAria: (title) => `Add ${title} to favorites`,
      favRemoveAria: (title) => `Remove ${title} from favorites`,
      goalHeading: 'Objective',
      stepsHeading: 'How to Play',
      controlsHeading: 'Controls',
      tipsHeading: 'Tips',
      closeBtn: 'Close (Esc)',
      closeAria: 'Close guide',
      playNow: 'Play Now →',
      fallbackStep: 'Follow the on-screen instructions to play.',
      genreLabel: {
        '전체': 'All',
        '즐겨찾기': '★ Favorites',
        '액션': 'Action',
        '슈팅': 'Shooter',
        '퍼즐': 'Puzzle',
        '카드': 'Card',
      },
      bestLabel: {
        AI승: 'AI W',
      },
    },
  };

  const filtersEl = document.getElementById('filters');
  const gridEl = document.getElementById('grid');
  const countEl = document.getElementById('countLabel');
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const randomBtn = document.getElementById('randomBtn');
  const recentWrap = document.getElementById('recentWrap');
  const recentList = document.getElementById('recentList');
  const recentLabel = document.getElementById('recentLabel');
  const metaCatalogText = document.getElementById('metaCatalogText');
  const mastheadTagline = document.getElementById('mastheadTagline');
  const mastheadKeyLine = document.getElementById('mastheadKeyLine');
  const footerLeft = document.getElementById('footerLeft');
  const langButtons = [...document.querySelectorAll('.lang-btn')];
  const volEasterEgg = document.getElementById('volEasterEgg');
  const loungeBtn = document.getElementById('loungeBtn');
  const loungeBanner = document.getElementById('loungeBanner');
  const loungeTitle = document.getElementById('loungeTitle');
  const loungeDesc = document.getElementById('loungeDesc');
  const loungeOreLink = document.getElementById('loungeOreLink');
  const loungeDishLink = document.getElementById('loungeDishLink');
  const loungeParcelLink = document.getElementById('loungeParcelLink');
  const loungeBrewLink = document.getElementById('loungeBrewLink');
  const loungeExitBtn = document.getElementById('loungeExitBtn');
  const loungeChips = document.getElementById('loungeChips');
  const loungeChipsLabel = document.getElementById('loungeChipsLabel');
  const loungeChipsValue = document.getElementById('loungeChipsValue');
  const chipJobsSection = document.getElementById('chipJobsSection');
  const chipJobsTitle = document.getElementById('chipJobsTitle');
  const chipJobsDesc = document.getElementById('chipJobsDesc');
  const chipJobsGrid = document.getElementById('chipJobsGrid');

  const ALLEY_KEY = '__alley__';
  const BETTING_IDS = new Set([
    'twenty-one', 'blind-duel', 'draw-poker', 'high-low', 'point-nine',
    'odd-even', 'track-race', 'spin-wheel',
    'crash-rocket', 'mine-gems', 'triple-reels', 'shell-game',
    'step-tower', 'over-under-seven', 'penalty-shot', 'coin-flip',
    'peak-duel', 'tri-dice', 'pin-drop', 'hand-duel',
  ]);
  const CHIP_JOB_IDS = new Set(['ore-break', 'dish-wash', 'parcel-sort', 'brew-stop']);
  const HIDDEN_BY_DEFAULT = new Set([...BETTING_IDS, ...CHIP_JOB_IDS]);
  let loungeMode = (() => {
    try { return localStorage.getItem(STORAGE.lounge) === '1'; }
    catch { return false; }
  })();
  let volClicks = 0;

  const guideModal = document.getElementById('guideModal');
  const guideDialog = document.getElementById('guideDialog');
  const guideNum = document.getElementById('guideNum');
  const guideGenre = document.getElementById('guideGenre');
  const guideTitle = document.getElementById('guideTitle');
  const guideSummary = document.getElementById('guideSummary');
  const guideGoalHeading = document.getElementById('guideGoalHeading');
  const guideGoal = document.getElementById('guideGoal');
  const guideStepsHeading = document.getElementById('guideStepsHeading');
  const guideSteps = document.getElementById('guideSteps');
  const guideControlsHeading = document.getElementById('guideControlsHeading');
  const guideControls = document.getElementById('guideControls');
  const guideCommonKeys = document.getElementById('guideCommonKeys');
  const guideTipsWrap = document.getElementById('guideTipsWrap');
  const guideTipsHeading = document.getElementById('guideTipsHeading');
  const guideTips = document.getElementById('guideTips');
  const guideCloseBtn = document.getElementById('guideCloseBtn');
  const guideCancelBtn = document.getElementById('guideCancelBtn');
  const guidePlayLink = document.getElementById('guidePlayLink');

  let lastFocusedEl = null;
  let activeGuideGame = null;

  function loadLang() {
    try {
      const saved = localStorage.getItem(STORAGE.lang);
      return saved === 'en' ? 'en' : 'ko';
    } catch {
      return 'ko';
    }
  }

  let currentLang = loadLang();

  function t() {
    return I18N[currentLang] || I18N.ko;
  }

  function getLocalizedGame(game) {
    const koGuide = GUIDES_KO[game.id] || {};
    const enGuide = GUIDES_EN[game.id] || {};
    const isEn = currentLang === 'en';
    const guide = isEn ? enGuide : koGuide;
    const koName = NAMES_KO[game.id] || game.title;
    return {
      displayTitle: isEn ? game.title : koName,
      subTitle: isEn ? '' : (koName !== game.title ? game.title : ''),
      genreLabel: t().genreLabel[game.genre] || game.genre,
      description: isEn ? (enGuide.description || game.description) : game.description,
      controls: isEn ? (enGuide.controls || game.controls) : game.controls,
      bestLabel: (t().bestLabel && t().bestLabel[game.bestLabel]) || game.bestLabel,
      goal: guide.goal || (isEn ? (enGuide.description || game.description) : game.description),
      steps: guide.steps || [t().fallbackStep],
      tips: guide.tips || [],
    };
  }

  function appendKeyLine(el, prefix, slashSep = false) {
    const dict = t();
    el.textContent = '';
    el.append(prefix);
    const makeKbd = (txt) => {
      const k = document.createElement('kbd');
      k.textContent = txt;
      return k;
    };
    el.append(makeKbd('Esc'));
    el.append(slashSep ? '/' : ' ');
    el.append(makeKbd('P'));
    el.append(` ${dict.keyPause} · `);
    el.append(makeKbd('R'));
    el.append(` ${dict.keyRestart} · `);
    el.append(makeKbd('M'));
    el.append(` ${dict.keyMute}`);
  }

  /** 비밀 라운지 배너의 공용 보유 칩 배지. 배너와 함께 숨겨지므로 일반 모드에서는 보이지 않는다 */
  function renderLoungeChips() {
    const bank = window.ORCA_CHIP_BANK;
    if (!loungeChips || !bank) return;
    loungeChipsLabel.textContent = t().loungeChips;
    loungeChipsValue.textContent = String(bank.getBalance());
    loungeChips.hidden = false;
  }

  function applyLanguage() {
    const dict = t();
    document.documentElement.lang = currentLang;
    document.title = dict.title;
    metaCatalogText.textContent = dict.metaCatalog;

    if (mastheadTagline) {
      mastheadTagline.textContent = '';
    }
    appendKeyLine(mastheadKeyLine, dict.keyPrefix, false);

    searchInput.placeholder = dict.searchPlaceholder;
    searchInput.setAttribute('aria-label', dict.searchAria);
    clearSearchBtn.setAttribute('aria-label', dict.clearSearchAria);
    randomBtn.textContent = dict.randomBtn;
    recentLabel.textContent = dict.recentLabel;

    footerLeft.textContent = '';
    const strong = document.createElement('strong');
    strong.textContent = 'ORCA ARCADE';
    footerLeft.append(strong, dict.footerDesc);

    guideGoalHeading.textContent = dict.goalHeading;
    guideStepsHeading.textContent = dict.stepsHeading;
    guideControlsHeading.textContent = dict.controlsHeading;
    appendKeyLine(guideCommonKeys, dict.commonPrefix, true);
    guideTipsHeading.textContent = dict.tipsHeading;
    guideCloseBtn.setAttribute('aria-label', dict.closeAria);
    guideCancelBtn.textContent = dict.closeBtn;
    guidePlayLink.textContent = dict.playNow;
    if (loungeBtn) {
      loungeBtn.textContent = dict.loungeBtn;
      loungeTitle.textContent = dict.loungeTitle;
      loungeDesc.textContent = dict.loungeDesc;
      loungeOreLink.textContent = dict.loungeOre;
      loungeDishLink.textContent = dict.loungeDish;
      if (loungeParcelLink) loungeParcelLink.textContent = dict.loungeParcel;
      if (loungeBrewLink) loungeBrewLink.textContent = dict.loungeBrew;
      loungeExitBtn.textContent = dict.loungeExit;
    }
    if (chipJobsTitle) {
      chipJobsTitle.textContent = dict.chipJobsTitle;
      chipJobsDesc.textContent = dict.chipJobsDesc;
    }

    langButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === currentLang));
    });

    if (activeGuideGame && guideModal && !guideModal.hidden) {
      populateGuide(activeGuideGame);
    }
    renderLoungeChips();
    renderRecent();
    renderFilters();
    renderGrid();
  }

  function setLanguage(lang) {
    if (lang !== 'ko' && lang !== 'en') return;
    currentLang = lang;
    try {
      localStorage.setItem(STORAGE.lang, lang);
    } catch {
      // 시크릿 모드 등 저장 불가 환경에서는 메모리 상태만 유지
    }
    applyLanguage();
  }

  const baseGenres = ['전체', '즐겨찾기', ...new Set(GAMES.filter((g) => !HIDDEN_BY_DEFAULT.has(g.id)).map((g) => g.genre))];
  let activeGenre = '전체';
  let searchQuery = '';

  function loadBest(key) {
    if (!key) return null;
    try {
      const value = localStorage.getItem(key);
      return value !== null && value !== '' ? value : null;
    } catch {
      return null;
    }
  }

  function loadList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  function saveList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      // 시크릿 모드 등 저장 불가 환경에서는 메모리 상태만 유지
    }
  }

  const favorites = new Set(loadList(STORAGE.favorites));
  let recentIds = loadList(STORAGE.recent).filter((id) => GAMES.some((g) => g.id === id));

  function toggleFavorite(id) {
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    saveList(STORAGE.favorites, [...favorites]);
    renderFilters();
    renderGrid();
  }

  function recordRecent(id) {
    recentIds = [id, ...recentIds.filter((item) => item !== id)].slice(0, STORAGE.maxRecent);
    saveList(STORAGE.recent, recentIds);
  }

  function getCatalogGames() {
    if (activeGenre === ALLEY_KEY && loungeMode) {
      return GAMES.filter((g) => BETTING_IDS.has(g.id));
    }
    return GAMES.filter((g) => !HIDDEN_BY_DEFAULT.has(g.id));
  }

  function getVisibleGames() {
    const q = searchQuery.trim().toLowerCase();
    const pool = getCatalogGames();
    return pool.filter((game) => {
      if (activeGenre === ALLEY_KEY && loungeMode) {
        if (!BETTING_IDS.has(game.id)) return false;
      } else {
        if (activeGenre === '즐겨찾기' && !favorites.has(game.id)) return false;
        if (activeGenre !== '전체' && activeGenre !== '즐겨찾기' && game.genre !== activeGenre) return false;
      }
      if (!q) return true;
      const ko = GUIDES_KO[game.id] || {};
      const en = GUIDES_EN[game.id] || {};
      const genreEn = I18N.en.genreLabel[game.genre] || '';
      const haystack = [
        game.title,
        NAMES_KO[game.id] || '',
        game.genre,
        genreEn,
        game.description,
        game.controls,
        ko.goal || '',
        ...(ko.steps || []),
        ...(ko.tips || []),
        en.description || '',
        en.controls || '',
        en.goal || '',
        ...(en.steps || []),
        ...(en.tips || []),
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }

  function populateGuide(game) {
    const loc = getLocalizedGame(game);
    const catalogIndex = GAMES.indexOf(game) + 1;

    guideDialog.setAttribute('data-genre', game.genre);
    guideNum.textContent = `NO.${String(catalogIndex).padStart(2, '0')}`;
    guideGenre.textContent = loc.genreLabel;
    guideTitle.textContent = loc.subTitle ? `${loc.displayTitle} (${loc.subTitle})` : loc.displayTitle;
    guideSummary.textContent = loc.description;
    guideGoal.textContent = loc.goal;
    guideControls.textContent = loc.controls;

    guideSteps.textContent = '';
    loc.steps.forEach((step) => {
      const li = document.createElement('li');
      li.textContent = step;
      guideSteps.appendChild(li);
    });

    guideTips.textContent = '';
    guideTipsWrap.hidden = loc.tips.length === 0;
    loc.tips.forEach((tip) => {
      const li = document.createElement('li');
      li.textContent = tip;
      guideTips.appendChild(li);
    });

    guidePlayLink.href = game.url;
  }

  function openGuide(game, triggerEl = null) {
    if (!guideModal) return;
    lastFocusedEl = triggerEl || document.activeElement;
    activeGuideGame = game;
    populateGuide(game);
    guideModal.hidden = false;
    document.body.classList.add('modal-open');
    guideCloseBtn.focus();
  }

  function closeGuide() {
    if (!guideModal || guideModal.hidden) return;
    guideModal.hidden = true;
    document.body.classList.remove('modal-open');
    activeGuideGame = null;
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  function renderRecent() {
    recentList.textContent = '';
    if (!recentIds.length) {
      recentWrap.hidden = true;
      return;
    }
    recentWrap.hidden = false;
    recentIds.forEach((id) => {
      const game = GAMES.find((g) => g.id === id);
      if (!game) return;
      const a = document.createElement('a');
      a.className = 'recent-link';
      a.href = game.url;
      a.textContent = getLocalizedGame(game).displayTitle;
      a.addEventListener('click', () => recordRecent(game.id));
      recentList.appendChild(a);
    });
  }

  function renderFilters() {
    filtersEl.textContent = '';
    const normalGames = GAMES.filter((g) => !HIDDEN_BY_DEFAULT.has(g.id));
    const list = loungeMode ? [...baseGenres, ALLEY_KEY] : baseGenres;
    for (const genre of list) {
      const count = genre === '전체'
        ? normalGames.length
        : genre === '즐겨찾기'
          ? normalGames.filter((g) => favorites.has(g.id)).length
          : genre === ALLEY_KEY
            ? BETTING_IDS.size
            : normalGames.filter((g) => g.genre === genre).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-btn${genre === ALLEY_KEY ? ' alley-btn' : ''}`;
      btn.textContent = genre === ALLEY_KEY
        ? `${t().alleyCategory} (${count})`
        : `${t().genreLabel[genre] || genre} (${count})`;
      btn.setAttribute('aria-pressed', String(genre === activeGenre));
      btn.addEventListener('click', () => {
        activeGenre = genre;
        renderFilters();
        renderGrid();
      });
      filtersEl.appendChild(btn);
    }
  }

  function createGameCard(game) {
    const loc = getLocalizedGame(game);
    const catalogIndex = GAMES.indexOf(game) + 1;
    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('data-genre', game.genre);

    const thumb = document.createElement('div');
    thumb.className = 'thumb';
    thumb.appendChild(makeArt(game));

    const num = document.createElement('span');
    num.className = 'card-num';
    num.textContent = `NO.${String(catalogIndex).padStart(2, '0')}`;
    thumb.appendChild(num);

    const badge = document.createElement('span');
    badge.className = 'card-genre';
    badge.textContent = loc.genreLabel;
    thumb.appendChild(badge);

    const isFav = favorites.has(game.id);
    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'fav-btn';
    favBtn.textContent = isFav ? '★' : '☆';
    favBtn.setAttribute('aria-pressed', String(isFav));
    favBtn.setAttribute('aria-label', isFav ? t().favRemoveAria(game.title) : t().favAddAria(game.title));
    favBtn.addEventListener('click', () => toggleFavorite(game.id));
    thumb.appendChild(favBtn);

    const body = document.createElement('div');
    body.className = 'card-body';

    const titleRow = document.createElement('div');
    titleRow.className = 'card-title-row';

    const title = document.createElement('h2');
    title.textContent = loc.displayTitle;
    if (loc.subTitle) {
      const sub = document.createElement('span');
      sub.className = 'card-title-sub';
      sub.textContent = loc.subTitle;
      title.appendChild(sub);
    }
    titleRow.appendChild(title);

    // 라운지·칩 벌기 24종은 공용 지갑을 쓰므로 카드 배지 대신 배너의 보유 칩 배지 하나로 표시한다
    const bestVal = HIDDEN_BY_DEFAULT.has(game.id) ? null : loadBest(game.bestKey);
    if (bestVal !== null) {
      const pill = document.createElement('span');
      pill.className = 'best-pill';
      pill.textContent = `${loc.bestLabel} ${bestVal}`;
      titleRow.appendChild(pill);
    }

    const desc = document.createElement('p');
    desc.textContent = loc.description;

    const foot = document.createElement('div');
    foot.className = 'card-foot';

    const ctrl = document.createElement('span');
    ctrl.className = 'ctrl-text';
    ctrl.textContent = loc.controls;

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.className = 'guide-btn';
    guideBtn.textContent = t().guideBtn;
    guideBtn.setAttribute('aria-label', t().guideBtnAria(game.title));
    guideBtn.addEventListener('click', () => openGuide(game, guideBtn));

    const link = document.createElement('a');
    link.className = 'play-link';
    link.href = game.url;
    link.textContent = 'PLAY →';
    link.addEventListener('click', () => recordRecent(game.id));

    actions.append(guideBtn, link);
    foot.append(ctrl, actions);
    body.append(titleRow, desc, foot);
    card.append(thumb, body);
    return card;
  }

  function renderGrid() {
    gridEl.textContent = '';
    const visible = getVisibleGames();
    const totalPool = getCatalogGames().length;
    countEl.textContent = `SHOWING ${visible.length} / ${totalPool}`;

    if (!visible.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = activeGenre === '즐겨찾기' ? t().emptyFav : t().emptySearch;
      gridEl.appendChild(empty);
    } else {
      visible.forEach((game) => gridEl.appendChild(createGameCard(game)));
    }

    if (chipJobsSection && chipJobsGrid) {
      const showJobs = loungeMode && activeGenre === ALLEY_KEY;
      chipJobsSection.hidden = !showJobs;
      chipJobsGrid.textContent = '';
      if (showJobs) {
        GAMES.filter((g) => CHIP_JOB_IDS.has(g.id)).forEach((g) => {
          chipJobsGrid.appendChild(createGameCard(g));
        });
      }
    }
  }

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    clearSearchBtn.hidden = !searchQuery;
    renderGrid();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.hidden = true;
    searchInput.focus();
    renderGrid();
  });

  randomBtn.addEventListener('click', () => {
    const pool = getVisibleGames();
    const fallbackPool = getCatalogGames();
    const list = pool.length ? pool : fallbackPool;
    const pick = list[Math.floor(Math.random() * list.length)];
    recordRecent(pick.id);
    window.location.href = pick.url;
  });

  if (guideModal) {
    guideCloseBtn.addEventListener('click', closeGuide);
    guideCancelBtn.addEventListener('click', closeGuide);
    guidePlayLink.addEventListener('click', () => {
      if (activeGuideGame) recordRecent(activeGuideGame.id);
    });
    guideModal.addEventListener('click', (e) => {
      if (e.target === guideModal) closeGuide();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && guideModal && !guideModal.hidden) {
      e.preventDefault();
      closeGuide();
      return;
    }
    if (e.key === '/' && document.activeElement !== searchInput && (!guideModal || guideModal.hidden) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === 'Escape' && document.activeElement === searchInput && searchQuery) {
      searchQuery = '';
      searchInput.value = '';
      clearSearchBtn.hidden = true;
      renderGrid();
    }
  });

  function setLoungeMode(on) {
    loungeMode = Boolean(on);
    try { localStorage.setItem(STORAGE.lounge, loungeMode ? '1' : '0'); } catch { /* ignore */ }
    document.body.classList.toggle('lounge-mode', loungeMode);
    if (loungeBanner) loungeBanner.hidden = !loungeMode;
    if (loungeBtn) loungeBtn.setAttribute('aria-pressed', String(loungeMode));
    renderLoungeChips();
    if (loungeMode) activeGenre = ALLEY_KEY;
    else if (activeGenre === ALLEY_KEY) activeGenre = '전체';
    renderFilters();
    renderGrid();
  }

  if (loungeBtn) {
    loungeBtn.addEventListener('click', () => setLoungeMode(!loungeMode));
  }
  if (loungeExitBtn) {
    loungeExitBtn.addEventListener('click', () => setLoungeMode(false));
  }
  if (volEasterEgg) {
    volEasterEgg.addEventListener('click', () => {
      volClicks += 1;
      if (volClicks >= 3) {
        volClicks = 0;
        setLoungeMode(!loungeMode);
      }
    });
  }

  langButtons.forEach((btn) => {
    btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
  });

  if (loungeMode) {
    setLoungeMode(true);
  }
  applyLanguage();
  if (window.ORCA_CHIP_BANK) window.ORCA_CHIP_BANK.onChange(renderLoungeChips); // 다른 탭 변경·뒤로 가기 복원
  // 뒤로 가기로 복원되면 일반 게임 카드의 최고 기록 배지도 다시 읽는다
  window.addEventListener('pageshow', (event) => { if (event.persisted) renderGrid(); });
})();
