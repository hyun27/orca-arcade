(() => {
  'use strict';

  const GAMES = [
    {
      title: 'Prism Breaker',
      genre: '액션',
      url: 'games/prism-breaker/',
      controls: '방향키 / 마우스 · Space 발사',
      description: '각도 반사와 멀티볼·패들 확장·슬로우 파워업을 활용한 벽돌깨기 게임입니다.',
      bestKey: 'orcaArcade.prismBreaker.best',
      bestLabel: '최고',
    },
    {
      title: 'Grid Serpent',
      genre: '액션',
      url: 'games/grid-serpent/',
      controls: '방향키 / WASD',
      description: '조각을 먹어 속도를 높이고 황금 코어를 노리는 스네이크 게임입니다. 벽 통과 토글을 지원합니다.',
      bestKey: 'orcaArcade.gridSerpent.best',
      bestLabel: '최고',
    },
    {
      title: 'Orbit Shatter',
      genre: '슈팅',
      url: 'games/orbit-shatter/',
      controls: '방향키 / WASD · Space 발사',
      description: '관성 회전·추진과 화면 워프를 활용해 3단계로 분열하는 소행성을 격추합니다.',
      bestKey: 'orcaArcade.orbitShatter.best',
      bestLabel: '최고',
    },
    {
      title: 'Pulse Volley',
      genre: '액션',
      url: 'games/pulse-volley/',
      controls: 'W/S 또는 방향키 · 1P/2P 토글',
      description: '랠리가 길어질수록 빨라지는 공을 주고받는 대전 게임입니다. AI 대전과 2인 로컬을 지원합니다.',
      bestKey: 'orcaArcade.pulseVolley.best',
      bestLabel: '최고 랠리',
    },
    {
      title: 'Safe Grid',
      genre: '퍼즐',
      url: 'games/safe-grid/',
      controls: '좌클릭 열기/초드 · 우클릭 깃발',
      description: '첫 클릭 안전 보장, 깃발, 숫자 초드, 3종 난이도와 최단시간 기록을 지원하는 그리드 퍼즐입니다.',
      bestKey: 'orcaArcade.safeGrid.bestTime',
      bestLabel: '최단(초)',
    },
    {
      title: 'Tile Surge',
      genre: '퍼즐',
      url: 'games/tile-surge/',
      controls: '방향키 / WASD · Z 되돌리기',
      description: '같은 숫자 타일을 밀어 합치는 슬라이딩 퍼즐입니다. 1회 되돌리기(Undo)를 지원합니다.',
      bestKey: 'orcaArcade.tileSurge.best',
      bestLabel: '최고',
    },
    {
      title: 'Orb Pop',
      genre: '퍼즐',
      url: 'games/orb-pop/',
      controls: '마우스 조준/클릭 · 방향키/Space',
      description: '벽 반사 조준선을 활용해 같은 색 구슬 3개 이상을 터뜨리고 고립된 묶음을 떨어뜨립니다.',
      bestKey: 'orcaArcade.orbPop.best',
      bestLabel: '최고',
    },
    {
      title: 'Lane Hop',
      genre: '액션',
      url: 'games/lane-hop/',
      controls: '방향키 / WASD',
      description: '차량 차선을 피해 달리고 강 위 통나무를 밟아 건너는 타이밍 아케이드 게임입니다.',
      bestKey: 'orcaArcade.laneHop.best',
      bestLabel: '최고',
    },
    {
      title: 'Sky Wing',
      genre: '슈팅',
      url: 'games/sky-wing/',
      controls: '방향키 / AD · Space 발사',
      description: '곡선으로 진입해 편대를 이루고 다이빙 공격을 펼치는 적을 요격하는 슈팅 게임입니다.',
      bestKey: 'orcaArcade.skyWing.best',
      bestLabel: '최고',
    },
    {
      title: 'Star Swarm',
      genre: '슈팅',
      url: 'games/star-swarm/',
      controls: '방향키 / AD · Space 발사',
      description: '파괴 가능한 방어벽 뒤에서 내려오는 드론 편대를 막아내는 고정 슈팅 게임입니다.',
      bestKey: 'starSwarm.highScore',
      bestLabel: '최고',
    },
    {
      title: 'Tetris',
      genre: '퍼즐',
      url: 'games/tetris/',
      controls: '방향키 · Space 드롭 · C 홀드',
      description: '홀드, SRS/T-Spin, Web Audio 효과음, Esc 일시정지를 지원하는 단일 파일 테트리스입니다.',
    },
    {
      title: 'Dot Runner',
      genre: '액션',
      url: 'games/dot-runner/',
      controls: '방향키 / WASD',
      description: '4가지 성격의 추격자 AI를 피해 점을 모두 모으고 파워 오브로 역전하는 미로 추격전입니다.',
      bestKey: 'orcaArcade.dotRunner.best',
      bestLabel: '최고',
    },
    {
      title: 'Spore Crawler',
      genre: '슈팅',
      url: 'games/spore-crawler/',
      controls: '방향키 / WASD · Space 발사',
      description: '중간을 쏘면 둘로 분열하는 다중 마디 크롤러와 장애물 필드를 공략하는 슈팅 게임입니다.',
      bestKey: 'orcaArcade.sporeCrawler.best',
      bestLabel: '최고',
    },
    {
      title: 'Echo Pad',
      genre: '퍼즐',
      url: 'games/echo-pad/',
      controls: '1~4 키 / 클릭',
      description: '빛과 Web Audio 음정으로 재생되는 시퀀스를 순서대로 따라 누르는 기억력 게임입니다.',
      bestKey: 'orcaArcade.echoPad.best',
      bestLabel: '최고 라운드',
    },
    {
      title: 'Stack Tower',
      genre: '액션',
      url: 'games/stack-tower/',
      controls: 'Space / 클릭 드롭',
      description: '타이밍에 맞춰 움직이는 블록을 쌓고 튀어나온 부분을 잘라내는 콤보 아케이드입니다.',
      bestKey: 'orcaArcade.stackTower.best',
      bestLabel: '최고 층',
    },
    {
      title: 'Air Flit',
      genre: '액션',
      url: 'games/air-flit/',
      controls: 'Space / ↑ / 클릭 부스트',
      description: '중력을 거슬러 점프하며 좁은 게이트를 연속으로 통과하는 원버튼 비행 게임입니다.',
      bestKey: 'orcaArcade.airFlit.best',
      bestLabel: '최고 게이트',
    },
  ];

  const filtersEl = document.getElementById('filters');
  const gridEl = document.getElementById('grid');
  const genres = ['전체', ...new Set(GAMES.map((g) => g.genre))];
  let activeGenre = '전체';

  function loadBest(key) {
    if (!key) return null;
    try {
      const value = localStorage.getItem(key);
      return value !== null && value !== '' ? value : null;
    } catch {
      return null;
    }
  }

  function renderFilters() {
    filtersEl.textContent = '';
    for (const genre of genres) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-btn';
      btn.textContent = genre;
      btn.setAttribute('aria-pressed', String(genre === activeGenre));
      btn.addEventListener('click', () => {
        activeGenre = genre;
        renderFilters();
        renderGrid();
      });
      filtersEl.appendChild(btn);
    }
  }

  function renderGrid() {
    gridEl.textContent = '';
    const visible = activeGenre === '전체' ? GAMES : GAMES.filter((g) => g.genre === activeGenre);
    for (const game of visible) {
      const card = document.createElement('article');
      card.className = 'card';

      const top = document.createElement('div');
      top.className = 'card-top';

      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = game.genre;
      top.appendChild(badge);

      const title = document.createElement('h2');
      title.textContent = game.title;

      const desc = document.createElement('p');
      desc.textContent = game.description;

      const meta = document.createElement('div');
      meta.className = 'meta';
      const ctrl = document.createElement('span');
      ctrl.textContent = game.controls;
      meta.appendChild(ctrl);

      const bestVal = loadBest(game.bestKey);
      if (bestVal !== null) {
        const best = document.createElement('span');
        best.className = 'best';
        best.textContent = `${game.bestLabel}: ${bestVal}`;
        meta.appendChild(best);
      }

      const link = document.createElement('a');
      link.className = 'play-link';
      link.href = game.url;
      link.textContent = '플레이';

      card.append(top, title, desc, meta, link);
      gridEl.appendChild(card);
    }
  }

  renderFilters();
  renderGrid();
})();
