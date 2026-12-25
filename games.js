(() => {
  'use strict';

  const GAMES = [
    {
      title: 'Prism Breaker',
      genre: 'Action',
      url: 'games/prism-breaker/',
      controls: 'Arrows / Mouse · Space launch',
      description: 'Deflect energy orbs through layered brick walls and catch multi-ball, wide-paddle, and slow-orb drops.',
      bestKey: 'orcaArcade.prismBreaker.best',
      bestLabel: 'Best',
    },
    {
      title: 'Grid Serpent',
      genre: 'Action',
      url: 'games/grid-serpent/',
      controls: 'Arrows / WASD',
      description: 'Guide a glowing serpent through accelerating speed tiers, bonus shards, and optional wrap-around walls.',
      bestKey: 'orcaArcade.gridSerpent.best',
      bestLabel: 'Best',
    },
    {
      title: 'Orbit Shatter',
      genre: 'Shooter',
      url: 'games/orbit-shatter/',
      controls: 'Arrows / WASD · Space fire',
      description: 'Pilot an inertia-driven craft through splitting rock drifts with screen-wrap physics and hyperspace boost.',
      bestKey: 'orcaArcade.orbitShatter.best',
      bestLabel: 'Best',
    },
    {
      title: 'Pulse Volley',
      genre: 'Action',
      url: 'games/pulse-volley/',
      controls: 'W/S or Arrows · 1P/2P toggle',
      description: 'Classic rally duel with accelerating volley speed, paddle-edge spin angles, and AI or local 2-player mode.',
      bestKey: 'orcaArcade.pulseVolley.best',
      bestLabel: 'Best Streak',
    },
    {
      title: 'Safe Grid',
      genre: 'Puzzle',
      url: 'games/safe-grid/',
      controls: 'Left reveal · Right flag',
      description: 'Logic grid sweep with guaranteed safe first click, flag counter, number chording, and best-time tracking.',
      bestKey: 'orcaArcade.safeGrid.bestTime',
      bestLabel: 'Best (s)',
    },
    {
      title: 'Star Swarm',
      genre: 'Shooter',
      url: 'https://hyun27.github.io/orca-test-star-swarm/',
      controls: 'Arrows / AD · Space fire',
      description: 'Standalone retro fixed-shooter with wave progression, destructible barriers, and synthesized sound effects.',
      external: true,
    },
    {
      title: 'Tetris',
      genre: 'Puzzle',
      url: 'https://hyun27.github.io/orca-test-tetris/',
      controls: 'Arrows · Space drop · C hold',
      description: 'Standalone single-file block stacker featuring Hold, SRS/T-Spin, Web Audio SFX, and Esc pause.',
      external: true,
    },
  ];

  const filtersEl = document.getElementById('filters');
  const gridEl = document.getElementById('grid');
  const genres = ['All', ...new Set(GAMES.map((g) => g.genre))];
  let activeGenre = 'All';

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
    const visible = activeGenre === 'All' ? GAMES : GAMES.filter((g) => g.genre === activeGenre);
    for (const game of visible) {
      const card = document.createElement('article');
      card.className = 'card';

      const top = document.createElement('div');
      top.className = 'card-top';

      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = game.genre;
      top.appendChild(badge);

      if (game.external) {
        const ext = document.createElement('span');
        ext.className = 'badge external';
        ext.textContent = 'External Repo';
        top.appendChild(ext);
      }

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
      link.textContent = game.external ? 'Open Game ↗' : 'Play';
      if (game.external) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }

      card.append(top, title, desc, meta, link);
      gridEl.appendChild(card);
    }
  }

  renderFilters();
  renderGrid();
})();
