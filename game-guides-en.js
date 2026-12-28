(() => {
  'use strict';

  // Orca Arcade English metadata & how-to-play guides for all 76 games
  window.ORCA_GAME_GUIDES_EN = {
    'prism-breaker': {
      description: 'Break bricks with angled bounces, multiball, wide paddle, and slow-motion power-ups.',
      controls: '←→ / Mouse · Space',
      goal: 'Bounce the ball off your paddle to clear every brick and set a high score.',
      steps: [
        'Move the bottom paddle with Left/Right arrow keys or the mouse.',
        'Hitting the ball near the paddle edges creates sharper bounce angles.',
        'Catch falling power-ups such as multiball, wide paddle, and slow motion.',
        'Missing all balls costs a life.',
      ],
      tips: [
        'Slip the ball behind the top row to trigger rapid chain bounces.',
      ],
    },
    'grid-serpent': {
      description: 'Eat shards to speed up and chase golden cores in a classic snake game with wrap toggle.',
      controls: '←↑↓→ / WASD',
      goal: 'Collect shards and golden cores to grow your serpent and survive as long as possible.',
      steps: [
        'Steer with arrow keys or WASD (you cannot reverse directly into yourself).',
        'Regular shards lengthen your tail and raise score and speed.',
        'Grab golden cores before they expire for bonus points.',
        'Running into your own tail or a wall (when wrap is off) ends the run.',
      ],
      tips: [
        'Loop around the outer border early to keep the center open and avoid trapping yourself.',
      ],
    },
    'orbit-shatter': {
      description: 'Pilot with inertia rotation, thrust, and screen wrap to shatter three-tier asteroids.',
      controls: '←→ Rotate · ↑ Thrust · Space',
      goal: 'Destroy all asteroids to clear each wave and rack up points.',
      steps: [
        'Rotate with Left/Right and thrust with Up while managing momentum.',
        'Press Space to fire; asteroids split across three sizes (large → medium → small).',
        'Flying off one edge wraps your ship to the opposite side.',
        'Avoid incoming fragments using short, controlled bursts of thrust.',
      ],
      tips: [
        'Finish off one large asteroid completely before splitting the rest to reduce clutter.',
      ],
    },
    'pulse-volley': {
      description: 'Fast rally duel where the ball accelerates each hit. Supports AI and 2P local.',
      controls: 'W/S · ↑↓ · 1P/2P',
      goal: 'Outscore your opponent or build the longest rally.',
      steps: [
        'Play solo against the AI or locally with two players (W/S vs Up/Down).',
        'Slide your paddle to return the ball across the court.',
        'Every hit speeds the ball up, raising the intensity of each rally.',
        'Missing the ball awards a point to the opponent.',
      ],
      tips: [
        'Strike with the paddle edges for steeper angles that force your opponent to scramble.',
      ],
    },
    'safe-grid': {
      description: 'Grid deduction puzzle with safe first click, flags, number chording, and 3 difficulties.',
      controls: 'Left-click Open · Right-click Flag',
      goal: 'Open every safe tile without triggering a mine in the fastest time.',
      steps: [
        'Left-click to reveal a tile; your first click is always safe.',
        'Numbers tell you how many mines sit in the 8 surrounding tiles.',
        'Right-click suspected mines to place a flag.',
        'When the matching number of flags surrounds a number, chord it to open the rest quickly.',
      ],
      tips: [
        'Start by resolving corner and wall 1-2 patterns to open large safe regions.',
      ],
    },
    'tile-surge': {
      description: 'Slide and merge matching number tiles with one-step Undo support.',
      controls: '←↑↓→ · Z Undo',
      goal: 'Merge matching tiles to reach 2048 or higher.',
      steps: [
        'Press an arrow key to slide every tile as far as possible in that direction.',
        'Two identical tiles colliding merge into a single tile of double value.',
        'Each move spawns a new 2 or 4 tile in an empty spot.',
        'Press Z to undo your last move if you make a mistake.',
      ],
      tips: [
        'Keep your highest tile anchored in one corner and build descending chains toward it.',
      ],
    },
    'orb-pop': {
      description: 'Use wall-banked aim guides to match 3+ same-color orbs and drop floating clusters.',
      controls: 'Mouse Aim/Click · Space',
      goal: 'Clear orbs in groups of 3+ and stop them from reaching the bottom line.',
      steps: [
        'Aim with the mouse and click or press Space to launch an orb.',
        'Use the dotted wall-reflection guide to reach tight gaps.',
        'Connecting three or more orbs of the same color pops them.',
        'Clusters disconnected from the top drop for bonus points.',
      ],
      tips: [
        'Aim at the upper anchor orbs to drop whole sections at once instead of popping one by one.',
      ],
    },
    'lane-hop': {
      description: 'Dodge highway traffic and hop across river logs in this timing arcade classic.',
      controls: '←↑↓→ / WASD',
      goal: 'Cross traffic lanes and river logs safely to reach the goal bank.',
      steps: [
        'Move one tile at a time using arrow keys or WASD.',
        'Time your crossing to slip through gaps in highway traffic.',
        'In the river, ride moving logs to stay out of the water.',
        'Getting hit by a vehicle or falling in the water costs a life.',
      ],
      tips: [
        'Pause briefly on safe medians to read the rhythm of the next lane before jumping.',
      ],
    },
    'sky-wing': {
      description: 'Intercept enemy squadrons that swoop in with curved formations and diving attacks.',
      controls: '←→ / AD · Space',
      goal: 'Shoot down every diving formation and survive wave after wave.',
      steps: [
        'Move horizontally with Left/Right or A/D and shoot with Space.',
        'Enemies enter along curves, line up overhead, and peel off to dive.',
        'Dodge enemy fire and prioritize diving ships heading straight for you.',
        'Clearing a full wave advances you to the next.',
      ],
      tips: [
        'Sweep along the left and right edges to lure incoming fire away from your path.',
      ],
    },
    'star-swarm': {
      description: 'Defend behind destructible bunkers against descending rows of alien drones.',
      controls: '←→ / AD · Space',
      goal: 'Eliminate the entire drone swarm before it reaches the bottom.',
      steps: [
        'Move with Left/Right or A/D and fire upward with Space.',
        'The swarm marches side to side and drops closer each time it hits an edge.',
        'Take cover behind destructible barriers, remembering your shots erode them too.',
        'Losing all lives or letting drones touch the floor ends the game.',
      ],
      tips: [
        'Trim the outermost columns first so the formation takes longer to drop down.',
      ],
    },
    tetris: {
      description: 'Single-file Tetris with Hold, SRS/T-Spin, Web Audio SFX, and Esc pause.',
      controls: '←→↑ · Space · C Hold',
      goal: 'Stack falling tetrominoes to clear horizontal lines and maximize your score.',
      steps: [
        'Move with Left/Right, rotate with Up, hard-drop with Space, and hold with C.',
        'Completing a full horizontal row clears it and awards points.',
        'Four-line clears and T-Spins earn big bonus scores.',
        'The game ends when blocks stack past the top spawn zone.',
      ],
      tips: [
        'Use Hold and the next preview to keep one vertical well ready for an I-piece four-line clear.',
      ],
    },
    'dot-runner': {
      description: 'Maze chase with 4 distinct pursuer AIs and power orbs that flip the hunt.',
      controls: '←↑↓→ / WASD',
      goal: 'Collect every dot in the maze while evading four chasers.',
      steps: [
        'Navigate the maze with arrow keys or WASD to eat all small dots.',
        'Each of the four pursuers follows a unique tracking behavior.',
        'Power orbs temporarily weaken pursuers so you can chase them for bonus points.',
        'Clearing all dots advances you to the next stage.',
      ],
      tips: [
        'Save power orbs until pursuers close in so you can score the biggest turnarounds.',
      ],
    },
    'spore-crawler': {
      description: 'Multi-segment crawler shooter where hitting the middle splits it in two.',
      controls: '←↑↓→ · Space',
      goal: 'Clear every crawler segment and survive escalating waves.',
      steps: [
        'Move freely around the lower zone with arrow keys and hold Space to shoot.',
        'Crawlers drop down a row and reverse direction when hitting obstacles.',
        'Hitting a middle segment splits the crawler into two independent chains.',
        'Destroy every segment to advance to the next wave.',
      ],
      tips: [
        'Focus fire on the head rather than splitting the body to keep fewer threats on screen.',
      ],
    },
    'echo-pad': {
      description: 'Memory sequence game with glowing pads and synthesized Web Audio tones.',
      controls: 'Keys 1–4 / Click',
      goal: 'Repeat increasingly long light-and-sound sequences without a mistake.',
      steps: [
        'Watch and listen as the four colored pads play a sequence.',
        'After playback ends, repeat the exact order using keys 1–4 or clicks.',
        'Each correct round adds one more step to the sequence.',
        'A single wrong input ends the run.',
      ],
      tips: [
        'Chunk the tones into groups of two or three beats rather than memorizing single colors.',
      ],
    },
    'stack-tower': {
      description: 'Timing combo arcade where overhanging block edges are sliced away.',
      controls: 'Space / Click Drop',
      goal: 'Stack moving slabs with precision to build the tallest tower possible.',
      steps: [
        'Press Space or click when the sliding slab lines up over the tower below.',
        'Any overhanging edge is sliced off, making the next slab narrower.',
        'Consecutive exact drops build combos and help preserve slab width.',
        'Missing the tower entirely ends the run.',
      ],
      tips: [
        'Focus on the edge alignment and steady tempo instead of eyeing the center.',
      ],
    },
    'air-flit': {
      description: 'One-button flyer: fight gravity and thread through narrow gates.',
      controls: 'Space / ↑ / Click',
      goal: 'Fly through as many consecutive gates as possible without crashing.',
      steps: [
        'Tap Space, Up, or click to pulse upward against gravity.',
        'Releasing input lets the flyer drop quickly.',
        'Score 1 point for every gate gap you pass cleanly.',
        'Touching any pillar, ceiling, or floor ends the run.',
      ],
      tips: [
        'Use short, rhythmic taps rather than frantic bursts to stay centered in the gap.',
      ],
    },
    'color-flask': {
      description: 'Sort mixed colored ink into single-color flasks with Undo and spare flask support.',
      controls: 'Click Pour · Z Undo',
      goal: 'Organize the ink so every flask is either empty or holds one solid color.',
      steps: [
        'Click a source flask, then click a destination flask to pour.',
        'You can pour only into an empty flask or onto a matching top color with room.',
        'Use Z to undo or open an extra flask if you get stuck.',
        'Clear the level when all colors are completely separated.',
      ],
      tips: [
        'Prioritize emptying one flask completely to unlock maneuvering space.',
      ],
    },
    'bus-dispatch': {
      description: 'Dispatch unblocked buses matching the front passenger color to clear the queue.',
      controls: 'Click Bus · Z Undo',
      goal: 'Send buses in the right order to pick up every waiting passenger.',
      steps: [
        'Click an unblocked bus (or use Tab+Enter) to dispatch it to the stop.',
        'Passengers board from the front of the queue when their color matches the bus.',
        'Use Z to undo if a wrong dispatch clogs the loading lane.',
        'Board every passenger to clear the stage.',
      ],
      tips: [
        'Trace backward from the color you need next to clear whichever bus blocks its exit.',
      ],
    },
    'park-escape': {
      description: 'Slide vehicles inside a 6×6 parking lot to free the red car across 8 stages.',
      controls: 'Drag / Arrows · Z Undo',
      goal: 'Clear a path and slide the red car out through the right-side exit.',
      steps: [
        'Drag vehicles or use arrow keys inside the 6×6 lot.',
        'Horizontal cars move left/right only; vertical cars move up/down only.',
        'Move the red hero car to the exit marker to complete the stage.',
        'Press Z to undo a step or R to restart the stage.',
      ],
      tips: [
        'Work backward from the exit lane to decide which blocker needs to shift first.',
      ],
    },
    'bolt-unwind': {
      description: 'Remove bolts from layered metal plates and pack matching colors 3 per box (5 stages).',
      controls: 'Click Bolt · R Restart',
      goal: 'Unscrew every visible bolt, drop the plates, and fill all color boxes.',
      steps: [
        'Click any exposed bolt not covered by another plate to unscrew it.',
        'Bolts matching an active top box go inside; 3 of a kind completes that box.',
        'Non-matching bolts wait in the temporary buffer slots.',
        'Clear boxes before the buffer slots fill up completely.',
      ],
      tips: [
        'Prioritize bolts matching the current box color to keep buffer slots free.',
      ],
    },
    'glow-grid': {
      description: 'Toggle a tile and its 4 neighbors to turn off every light (4×4 to 6×6 grids).',
      controls: 'Click Tile · Z Undo',
      goal: 'Turn off every light on the grid, ideally within the par move count.',
      steps: [
        'Clicking a tile flips itself plus its up, down, left, and right neighbors.',
        'Compare your move count against the displayed minimum target.',
        'Press Z to undo or R to reset the board.',
        'Clear the stage when every single light is off.',
      ],
      tips: [
        'Sweep down row by row, toggling directly beneath any lit cell in the row above.',
      ],
    },
    'mono-pixel': {
      description: 'Nonogram logic puzzle with 13 line-solvable pixel pictures verified 100%.',
      controls: 'Left-click Fill · Right-click ×',
      goal: 'Use row and column number clues to reveal the hidden pixel illustration.',
      steps: [
        'Clue numbers indicate lengths of consecutive filled runs in that line.',
        'Left-click (or drag) to fill squares; right-click to mark definitely empty squares with ×.',
        'Separate runs must have at least one blank square between them.',
        'Completing every correct cell reveals the picture.',
      ],
      tips: [
        'Start with lines whose clue exceeds half the grid width to lock in guaranteed center cells.',
      ],
    },
    'pipe-loop': {
      description: 'Rotate pipe tiles to connect the central source to every tile (5×5 to 7×7).',
      controls: 'Click Tile 90° Rotate',
      goal: 'Connect the entire pipe network to the central water source with no loose ends.',
      steps: [
        'Click any pipe tile to rotate it 90 degrees clockwise.',
        'Pipes connected to the center light up so flow is easy to trace.',
        'Eliminate dangling openings and disconnected branches.',
        'The stage clears once every tile is connected.',
      ],
      tips: [
        'Lock in edge and corner tiles first—they cannot point off the board.',
      ],
    },
    'crate-push': {
      description: 'Warehouse box-pushing logic puzzle (8 stages, BFS minimum moves verified).',
      controls: 'Arrows / Drag · Z Undo',
      goal: 'Push every crate onto a target pad to clear the warehouse.',
      steps: [
        'Move with arrow keys or drag to push crates one square at a time.',
        'You can only push crates (never pull), and only one crate at a time.',
        'If a crate gets stuck in a corner, press Z to undo immediately.',
        'Cover every target pad with a crate to clear the stage.',
      ],
      tips: [
        'Fill the deepest pads first and always leave space to step behind a crate.',
      ],
    },
    'num-grid': {
      description: '9×9 number placement puzzle (36 unique-solution boards, notes and conflict hints).',
      controls: '1–9 Input · N Note · Z Undo',
      goal: 'Fill every row, column, and 3×3 box with digits 1–9 without repeats.',
      steps: [
        'Select a cell and press 1–9 to enter a digit (conflicts highlight automatically).',
        'Toggle N (Note mode) to jot down candidate numbers inside a cell.',
        'Press Z to undo your previous edit.',
        'Complete the entire grid cleanly to finish.',
      ],
      tips: [
        'Scan the most-filled digit or 3×3 box first to spot forced single placements.',
      ],
    },
    'tile-fifteen': {
      description: 'Sliding number tile puzzle in 3×3 to 5×5 sizes with guaranteed solvability.',
      controls: 'Click / Arrows · Z Undo',
      goal: 'Slide tiles into ascending order from top-left to bottom-right.',
      steps: [
        'Click a tile next to the empty space or use arrow keys to slide it.',
        'Choose from 3×3, 4×4, or 5×5 grids.',
        'Every shuffle is parity-verified so it can always be solved.',
        'Press Z to undo your last move.',
      ],
      tips: [
        'Solve top rows left-to-right, and cycle the last two tiles of a row together.',
      ],
    },
    'node-untangle': {
      description: 'Planar graph puzzle: drag tangled nodes until zero edges cross (6–20 nodes).',
      controls: 'Drag Node · R Restart',
      goal: 'Reposition nodes so no two connecting edges intersect.',
      steps: [
        'Drag circular nodes freely across the board.',
        'Crossing edges appear in red; clean edges turn green.',
        'Spread nodes apart to reveal the underlying structure.',
        'Reach 0 crossings to clear the stage.',
      ],
      tips: [
        'Anchor high-degree hub nodes near the center or outer corners first.',
      ],
    },
    'pair-match': {
      description: 'Memory matching puzzle with custom geometric SVG symbols (4×3 / 4×4 / 6×4).',
      controls: 'Click Card · R Restart',
      goal: 'Flip cards two at a time and match every identical geometric pair.',
      steps: [
        'Click two face-down cards to reveal their symbols.',
        'Matching pairs stay face up.',
        'Mismatched cards flip back over—remember their positions.',
        'Find all pairs in as few attempts as possible.',
      ],
      tips: [
        'Pair shape and color mentally with row/column position for faster recall.',
      ],
    },
    'twenty-one': {
      description: 'Classic 21 with Hit, Stand, Double Down, and 3:2 natural blackjack. Free virtual chips.',
      controls: 'Space Deal · 1 Hit · 2 Stand · 3 Double',
      goal: 'Beat the dealer by getting closer to 21 without busting. (Free virtual chips)',
      steps: [
        'Place your bet and press Space (Deal) to receive two cards.',
        'Press 1 (Hit) to draw another card or 2 (Stand) to hold your total.',
        'A natural 21 pays 3:2, and press 3 (Double Down) on eligible hands.',
        'Going over 21 busts immediately. Refill virtual chips anytime for free.',
      ],
      tips: [
        'Aces automatically count as 11 or 1. Consider standing on modest totals when the dealer shows 2–6.',
      ],
    },
    'blind-duel': {
      description: 'Mind-game betting duel where you only see your opponent’s card. Free virtual chips.',
      controls: '1 Call · 2·3 Raise · 4 Fold',
      goal: 'Win the pot by reading your opponent’s card and betting behavior. (Free virtual chips)',
      steps: [
        'Both players hold one hidden card (1–10); you see only the AI’s card.',
        'Choose 1 (Check/Call), 2/3 (Raise), or 4 (Fold).',
        'Folding with a 10 triggers a steep penalty—watch carefully!',
        'Track the revealed-card tally to estimate remaining high cards.',
      ],
      tips: [
        'Raise aggressively when the AI shows 1–3, and tread lightly against 8–10.',
      ],
    },
    'draw-poker': {
      description: 'Five-card draw poker with one replacement round from One Pair to Royal Flush.',
      controls: '1–5 Hold · Space Draw',
      goal: 'Hold the best cards, redraw once, and hit the strongest poker hand. (Free virtual chips)',
      steps: [
        'Click cards or press 1–5 to hold the ones you want to keep.',
        'Press Space (Draw) to replace all unheld cards once.',
        'Final payouts follow standard poker hand rankings.',
        'Refill free virtual chips whenever your stack runs out.',
      ],
      tips: [
        'Even a low pair is usually worth holding; keep four to a flush when chasing big payouts.',
      ],
    },
    'high-low': {
      description: 'Predict whether the next card is higher or lower with deck-odds multipliers.',
      controls: '↑/1 High · ↓/2 Low · 3 Cash Out',
      goal: 'Chain accurate predictions and cash out before a miss wipes the round. (Free virtual chips)',
      steps: [
        'Predict whether the next card will be Higher (↑/1) or Lower (↓/2).',
        'Each correct guess multiplies your payout based on remaining deck odds.',
        'Press 3 (Cash Out) at any time to lock in your winnings.',
        'A wrong guess forfeits the current round’s pot.',
      ],
      tips: [
        'On middle cards like 7 or 8, cashing out a solid streak is often the smartest play.',
      ],
    },
    'sky-shield': {
      description: 'Intercept falling meteors with timed shockwaves to protect 4 signal towers.',
      controls: 'Click / Space Fire',
      goal: 'Defend all four signal towers from incoming meteor strikes.',
      steps: [
        'Click (or press Space) ahead of a meteor’s path to launch an interceptor.',
        'The shockwave detonates at the cursor point and clears nearby meteors.',
        'Direct hits destroy your signal towers.',
        'Survive waves for higher scores until all towers fall.',
      ],
      tips: [
        'Lead your shots slightly ahead of the falling trail instead of clicking directly on the meteor.',
      ],
    },
    'soft-drop': {
      description: 'Control gravity, speed, tilt, and fuel to land gently on flat pads.',
      controls: '←→ Rotate · ↑/Space Thrust',
      goal: 'Touch down upright and softly on a flat green landing pad.',
      steps: [
        'Rotate with Left/Right and fire thrusters with Up or Space.',
        'Aim for the flat green landing pad with minimal vertical speed and tilt.',
        'Hard impacts, steep angles, or rough terrain cause a crash.',
        'Conserve fuel—once it runs out you cannot slow down.',
      ],
      tips: [
        'Feather short bursts during descent rather than slamming the thruster at the last second.',
      ],
    },
    'deck-solitaire': {
      description: 'Classic 7-column solitaire with 1/3 draw modes, auto-foundation, drag, and Undo.',
      controls: 'Click/Drag · D Draw · A Auto',
      goal: 'Move all 52 cards onto the four foundations sorted by suit from A to K.',
      steps: [
        'Stack tableau columns in descending order alternating red and black.',
        'Only Kings fill empty columns; press D to draw from the stock (1 or 3 card mode).',
        'Use click, drag, or double-click to move cards; press A for auto-collect.',
        'Press Z to undo whenever needed.',
      ],
      tips: [
        'Uncover face-down cards in the tallest columns first to unlock more options.',
      ],
    },
    'core-turret': {
      description: 'Spin a central 360° turret to repel waves of geometric enemies.',
      controls: 'Mouse / ←→ Aim · Space Fire',
      goal: 'Keep enemies away from the central core and survive as long as possible.',
      steps: [
        'Aim 360° around the arena using the mouse or Left/Right keys.',
        'Fire with Space or click to destroy approaching shapes.',
        'Every enemy touching the core drains its durability.',
        'Later waves introduce faster and tougher enemy patterns.',
      ],
      tips: [
        'Sweep around in a circle targeting the closest threat first instead of tunnel-visioning.',
      ],
    },
    'rail-dash': {
      description: 'High-speed 3-lane perspective runner with jumps, obstacles, and coins.',
      controls: '←→ Lane · ↑/Space Jump',
      goal: 'Dodge barriers, collect coins, and run as far as possible.',
      steps: [
        'Switch between the three lanes with Left/Right arrow keys.',
        'Jump over low barriers with Up or Space.',
        'Side-step tall obstacles that cannot be jumped.',
        'Chain coin pickups to boost your score.',
      ],
      tips: [
        'Keep your eyes focused far down the track so lane switches feel effortless.',
      ],
    },
    'dice-vault': {
      description: 'Roll 5 dice up to 3 times per turn to fill 13 classic scoring categories.',
      controls: '1–5 Hold · Space Roll',
      goal: 'Fill all 13 scorecard rows for the highest total score.',
      steps: [
        'Roll five dice up to three times per turn using Space.',
        'Click dice or press 1–5 to lock the ones you want to keep.',
        'Record your hand in one empty scoring category on the sheet.',
        'The game finishes once all 13 categories are filled.',
      ],
      tips: [
        'Chase the upper number section bonus early to build a strong score cushion.',
      ],
    },
    'jet-scroll': {
      description: 'Side-scrolling canyon shooter dodging terrain while destroying drones and turrets.',
      controls: 'Arrows / Drag · Space Fire',
      goal: 'Fly through narrowing canyons and rack up kills without crashing.',
      steps: [
        'Steer up/down/left/right with arrow keys or drag.',
        'Hold Space to shoot flying drones and ground turrets.',
        'Colliding with canyon walls or enemy shots deals damage.',
        'Distance traveled and targets destroyed build your score.',
      ],
      tips: [
        'Stay slightly left of center for extra reaction time against incoming terrain.',
      ],
    },
    'pop-mole': {
      description: '60-second 3×3 reflex game: tap golden targets and avoid traps.',
      controls: 'Click / Numpad 1–9',
      goal: 'Score as many points as possible in 60 seconds without hitting traps.',
      steps: [
        'Tap targets popping up in the 3×3 grid using clicks or numpad 1–9.',
        'Normal and golden targets award points; trap targets subtract points.',
        'Consecutive accurate hits trigger combo bonuses.',
        'Your score locks in when the 60-second timer hits zero.',
      ],
      tips: [
        'Take a split second to confirm color before striking—avoiding traps beats blind speed.',
      ],
    },
    'flip-reversi': {
      description: 'Classic 8×8 strategy board game flipping trapped opponent discs (1P AI / 2P local).',
      controls: 'Click Cell · Z Undo',
      goal: 'Finish the match with more discs of your color than your opponent.',
      steps: [
        'Place a disc where it sandwiches one or more opponent discs in any direction.',
        'All trapped opponent discs flip to your color.',
        'Players pass automatically if no legal move exists.',
        'Supports 1P AI, 2P local play, and Z to undo.',
      ],
      tips: [
        'Corners can never be flipped—guard the squares adjacent to empty corners carefully.',
      ],
    },
    'tank-arena': {
      description: 'Top-down ricochet tank shooter across 5 arenas with bouncing shells.',
      controls: 'WASD / Arrows · Mouse / Space',
      goal: 'Destroy all enemy AI tanks across 5 arenas using bank shots.',
      steps: [
        'Drive with WASD or arrow keys and aim/fire with mouse or Space.',
        'Shells bounce off walls to hit tanks hiding behind cover.',
        'Your own ricocheting shells can hit you—stay on the move.',
        'Clear every enemy tank to advance to the next arena.',
      ],
      tips: [
        'Use walls like mirrors to catch stationary AI tanks from unexpected angles.',
      ],
    },
    'mini-hockey': {
      description: 'Velocity-based physics air hockey duel (1P AI / 2P local, first to 7).',
      controls: 'Mouse / Touch · T 1P/2P',
      goal: 'Score 7 goals in your opponent’s net before they do.',
      steps: [
        'Move your striker with the mouse or touch to hit the puck.',
        'Faster swings impart stronger speed and angle.',
        'Press T to switch between 1P AI and 2P local modes.',
        'First player to reach 7 points wins.',
      ],
      tips: [
        'Bank shots off the side walls often slip past defenders guarding the center line.',
      ],
    },
    'cell-deck': {
      description: 'Open-deck 8-column card puzzle with 4 free cells, supermoves, auto-collect, and Undo.',
      controls: 'Click/Drag · A Auto · Z Undo',
      goal: 'Move all 52 visible cards to the four home cells by suit from A to K.',
      steps: [
        'Build columns downward with alternating red and black cards.',
        'The 4 top-left free cells temporarily hold one card each.',
        'Open free cells and empty columns allow multi-card supermoves.',
        'Press A for auto-collect and Z to undo.',
      ],
      tips: [
        'Avoid filling all four free cells—keeping 1–2 open dramatically expands your moves.',
      ],
    },
    'four-row': {
      description: '7×6 gravity board strategy game: connect four discs in a row (1P AI / 2P local).',
      controls: 'Click Column / 1–7 · T 1P/2P',
      goal: 'Connect four of your discs horizontally, vertically, or diagonally first.',
      steps: [
        'Click a column or press 1–7 to drop a disc.',
        'Discs fall to the lowest available slot in that column.',
        'Press T to toggle between 1P AI and 2P local play.',
        'First to link four wins; a full board ends in a draw.',
      ],
      tips: [
        'Contest the center column early—it unlocks the most horizontal and diagonal threats.',
      ],
    },
    'swarm-dodge': {
      description: 'Arena survival shooter: dodge geometric swarms, defeat enemies, and pick upgrades.',
      controls: 'WASD Move · Mouse / Auto Aim',
      goal: 'Survive endless waves while collecting drops and leveling up your build.',
      steps: [
        'Move around the arena with WASD to dodge pursuing shapes.',
        'Shoot with mouse aim or auto-aim and gather experience drops.',
        'Choose upgrades on level-up to boost firepower and mobility.',
        'The run ends when your health reaches zero.',
      ],
      tips: [
        'Circle widely around the arena to herd enemies into a clean pack behind you.',
      ],
    },
    'point-nine': {
      description: 'Predict whether Player or Banker lands closer to 9 (mod 10). Free virtual chips.',
      controls: '1·2·3 Side · Space Deal',
      goal: 'Pick the hand whose total modulo 10 is closest to 9. (Free virtual chips)',
      steps: [
        'Choose 1 (Player), 2 (Banker), or 3 (Tie), pick chip size (keys 4–9: 10–500), and press Space to deal.',
        'A=1, 2–9=face value, 10/J/Q/K=0; only the ones digit counts.',
        'Natural 8 or 9 ends immediately; otherwise third-card draw rules apply.',
        'Payouts: Player 1:1, Banker 0.95:1, Tie 8:1 (ties push Player/Banker bets).',
      ],
      tips: [
        'Uses free practice chips only—explore the payout differences and third-card rules freely.',
      ],
    },
    'five-line': {
      description: '15×15 intersection board game: be first to make five in a row (1P AI / 2P local).',
      controls: 'Click Intersection · Z Undo',
      goal: 'Connect five consecutive stones horizontally, vertically, or diagonally.',
      steps: [
        'Click any open intersection to place your stone.',
        'First player to link five unbroken stones wins.',
        'Supports 1P AI, 2P local play, and Z to undo.',
      ],
      tips: [
        'Build open threes (unblocked on both ends) to force winning double threats.',
      ],
    },
    'ring-jump': {
      description: 'One-button circular track rhythm runner with double-jump over spikes.',
      controls: 'Space / ↑ / Click Jump',
      goal: 'Stay alive on the spinning ring by leaping over incoming spikes.',
      steps: [
        'Press Space, Up, or click to jump off the circular track.',
        'Tap again in midair for a double jump.',
        'Track speed ramps up gradually, testing your rhythm.',
        'Touching any spike ends the run immediately.',
      ],
      tips: [
        'Against tightly spaced spikes, keep the first hop low and save height for the second jump.',
      ],
    },
    'wave-bouncer': {
      description: 'Shoot vertical harpoons to split bouncing orbs (large → medium → small) across 5 stages.',
      controls: '←→ Move · Space Harpoon',
      goal: 'Clear every bouncing orb across all five stages.',
      steps: [
        'Move left and right with arrow keys to dodge bouncing orbs.',
        'Press Space to fire a vertical harpoon straight up.',
        'Large orbs split into smaller tiers until the smallest pops away.',
        'Clear all orbs on screen to advance to the next stage.',
      ],
      tips: [
        'Fire directly beneath an orb at the peak of its bounce for safer dodging room after the split.',
      ],
    },
    'ore-break': {
      description: 'Click rocks in a 3×3 grid across 4 tiers to earn free practice chips.',
      controls: 'Mouse Click (3×3 Grid)',
      goal: 'Break tiered rocks in the 3×3 grid to stock up on free practice chips.',
      steps: [
        'Click any of the 9 rocks in the 3×3 grid to crack it open.',
        'Higher tiers require more clicks (Granite 3 · Iron 5 · Gold 8 · Diamond 12).',
        'Each broken rock adds free practice chips directly to your shared chip wallet.',
        'Click-only gameplay—holding Space does not mine.',
      ],
      tips: [
        'Diamond veins take 12 clicks but pay +85 chips!',
      ],
    },
    'dish-wash': {
      description: 'Enter 5–10 random arrows in order and press Space to rinse dishes for chips.',
      controls: '←↑↓→ Sequence · Space Rinse',
      goal: 'Complete random arrow sequences cleanly to earn free practice chips.',
      steps: [
        'Press the displayed 5–10 random arrows in exact order.',
        'After the final arrow, press Space to rinse the dish.',
        'Every wrong key press counts as a miss and subtracts from your payout.',
        'Net gain or loss is applied directly to your shared chip wallet.',
      ],
      tips: [
        'Accuracy beats speed—mistakes can turn a dish negative!',
      ],
    },
    'odd-even': {
      description: 'Roll two dice and predict Odd, Even, or Doubles (free practice chips).',
      controls: '1 Odd · 2 Even · 3 Double',
      goal: 'Guess whether the two-dice sum is Odd, Even, or a Double.',
      steps: [
        'Choose your bet chip amount (10–100).',
        'Press 1 (Odd), 2 (Even), or 3 (Double) to roll.',
        'Odd/Even pay 1:1; Doubles pay 5:1.',
      ],
      tips: [
        'Uses free practice chips only—enjoy quick streaks stress-free!',
      ],
    },
    'track-race': {
      description: 'Pick one of five runners with varied odds and watch them race to the finish.',
      controls: 'Click Runner · Race!',
      goal: 'Back the winning runner for free practice chip payouts.',
      steps: [
        'Select a runner (2×–8× odds) on the track.',
        'Choose your bet amount (10–100) and click Race!.',
        'First runner across the finish line wins.',
      ],
      tips: [
        'Balance steady favorites (1–2) with occasional underdog shots (4–5).',
      ],
    },
    'spin-wheel': {
      description: 'Spin the 12-slot wheel and bet on Red, Black, Odd, Even, or Gold 0.',
      controls: 'Select Bet · Spin!',
      goal: 'Predict where the pointer lands on the 12-slot roulette wheel.',
      steps: [
        'Choose a bet amount (10–100).',
        'Pick Red, Black, Odd, Even (2×), or Gold 0 (10×).',
        'Click Spin! to watch the wheel slow to a stop.',
      ],
      tips: [
        'Gold 0 hits rarely—but pays 10×!',
      ],
    },
    'parcel-sort': {
      description: 'Sort red, green, and blue parcels left, down, or right to earn practice chips.',
      controls: '← / ↓ / → or Click Bin',
      goal: 'Sort incoming parcels accurately to build combos and earn free chips.',
      steps: [
        'Check the current parcel color and shape (Red ▲, Green ●, Blue ■).',
        'Press ←, ↓, or → (or click the matching bin).',
        'Correct sorts award +6 chips (+combo bonus); mistakes cost -4 chips.',
      ],
      tips: [
        'Glance ahead at the next-parcel queue to keep your combo rolling.',
      ],
    },
    'crash-rocket': {
      description: 'Cash out as the multiplier climbs before it crashes.',
      controls: 'Space Launch / Cash Out',
      goal: 'Lock in a multiplier before the rocket crashes.',
      steps: [
        'Select a bet amount (10–100) and press Launch! or Space.',
        'Watch the multiplier climb from 1.00× in real time (MAX 15×).',
        'Press Space or Cash Out before it crashes to claim your payout.',
        'Chips are paid right away while the rocket keeps climbing to its real crash point. You can relaunch without waiting.',
      ],
      tips: [
        'Taking steady early cash-outs beats waiting too long.',
      ],
    },
    'mine-gems': {
      description: 'Uncover gems on a 5×5 grid while dodging 4 hidden bombs.',
      controls: 'Click Tile · Cash Out',
      goal: 'Open gems to grow your multiplier and cash out safely.',
      steps: [
        'Pick your bet amount and click Start!.',
        'Click tiles to reveal gems (◆) and raise your multiplier.',
        'Click Cash Out before hitting a bomb (×).',
      ],
      tips: [
        'Cashing out after 3–5 gems keeps your stack climbing steadily.',
      ],
    },
    'triple-reels': {
      description: 'Classic 3-reel retro slot with 2-of-a-kind and 3-of-a-kind payouts.',
      controls: 'Space / Click Spin',
      goal: 'Match 2 or 3 symbols across the reels for chip payouts.',
      steps: [
        'Select a bet amount (10–100).',
        'Click Spin! or press Space.',
        '2 matching pays 2×; 3 matching pays 4× up to 20×.',
      ],
      tips: [
        'Every spin is pure random with no rigging.',
      ],
    },
    'shell-game': {
      description: 'Follow the 3 cups and pick the one hiding the ball for 3×.',
      controls: 'Click Cup / Keys 1–3',
      goal: 'Spot which cup hides the ball after the shuffle.',
      steps: [
        'Choose your bet and press Shuffle!.',
        'Watch the ball get covered and shuffled.',
        'Pick a cup with a click or keys 1, 2, 3.',
      ],
      tips: [
        'A correct pick pays 3× your bet.',
      ],
    },
    'maze-escape': {
      description: 'Navigate procedurally generated mazes (11×11 to 19×19) for your best time.',
      controls: 'Arrow Keys / WASD',
      goal: 'Escape the generated maze as fast as possible.',
      steps: [
        'Move with Arrow keys, WASD, or touch direction buttons.',
        'Pick between 11×11, 15×15, and 19×19 maze sizes.',
        'Reach the exit to save your best time.',
      ],
      tips: [
        'Trace along one wall to eliminate dead ends quickly.',
      ],
    },
    'lake-cast': {
      description: 'Wait for the bobber splash and reel in fish tiers for your best score.',
      controls: 'Space / Click',
      goal: 'React quickly when a fish bites to land the biggest catch.',
      steps: [
        'Press Space or click to cast your line.',
        'Wait for the bite splash, then press Space/click in time.',
        'Too early or too late lets the fish get away.',
      ],
      tips: [
        'Listen for the splash cue along with the bobber motion.',
      ],
    },
    'word-sprint': {
      description: '45-second typing speed sprint supporting both Korean and English words.',
      controls: 'Type · Enter',
      goal: 'Type as many words as you can in 45 seconds without mistakes.',
      steps: [
        'Type the displayed word into the input box.',
        'Matching words advance automatically (or press Enter) to build combos.',
        'Word list follows your KO/EN language setting or the in-game toggle.',
      ],
      tips: [
        'Steady accuracy builds high combo multipliers.',
      ],
    },
    'step-tower': {
      description: 'Climb a 6-floor tower dodging 1 hidden bomb per floor (up to 8×).',
      controls: '1·2·3 Tile · Space Cash Out',
      goal: 'Climb floors safely and cash out before hitting a bomb.',
      steps: [
        'Select your bet and start climbing.',
        'Pick one of 3 tiles per floor with clicks or keys 1, 2, 3.',
        'Press Space or Cash Out anytime to lock in your payout.',
      ],
      tips: [
        'Reaching floor 6 pays 8.0× your bet.',
      ],
    },
    'over-under-seven': {
      description: 'Roll two dice and call Under 7 (2×), Exact 7 (5×), or Over 7 (2×).',
      controls: '1 Under · 2 Seven · 3 Over',
      goal: 'Predict the two-dice total relative to 7.',
      steps: [
        'Select your bet chip amount.',
        'Press 1 (Under 7), 2 (Exact 7), or 3 (Over 7) to roll.',
        'Check recent results pills as you play.',
      ],
      tips: [
        'Exact 7 is rarer but pays 5×.',
      ],
    },
    'penalty-shot': {
      description: 'Pick left, center, or right to beat the diving keeper for 2×.',
      controls: '1 Left · 2 Center · 3 Right',
      goal: 'Score past the keeper to win 2× and grow your streak.',
      steps: [
        'Select your bet chip amount.',
        'Shoot with 1 (Left), 2 (Center), 3 (Right), or click a goal zone.',
        'Beat the keeper to double your bet.',
      ],
      tips: [
        'Keeper dives use pure Math.random().',
      ],
    },
    'coin-flip': {
      description: 'Quick Heads or Tails flip with 2× payout and streak counter.',
      controls: '1 Heads · 2 Tails',
      goal: 'Call the coin flip correctly for 2× payouts.',
      steps: [
        'Choose your bet chip amount.',
        'Press 1 (Heads) or 2 (Tails) to flip.',
        'Win consecutive flips to build your streak.',
      ],
      tips: [
        'Fastest one-click round in the Secret Lounge.',
      ],
    },
    'brew-stop': {
      description: 'Stop the oscillating brew gauge in the gold zone to earn chips.',
      controls: 'Space / Click Stop',
      goal: 'Time the brew gauge to earn chips for the Secret Lounge.',
      steps: [
        'Watch the indicator sweep left and right.',
        'Press Space or click inside the gold sweet spot.',
        'Perfect +20 chips (+combo), Good +10 chips, Miss -5 chips.',
      ],
      tips: [
        'Count the rhythm to chain back-to-back perfect brews.',
      ],
    },
    'web-deck': {
      description: '10-column Spider card puzzle with 1-suit and 2-suit modes, Undo, and hints.',
      controls: 'Drag/Click · D Deal · Z Undo',
      goal: 'Build 8 complete same-suit K-to-A sequences to clear the board.',
      steps: [
        'Pick 1-suit (beginner) or 2-suit (challenge) mode.',
        'Stack cards descending by 1; move same-suit runs together.',
        'Press D or click the stock pile to deal 10 new cards.',
      ],
      tips: [
        'Opening empty columns early makes organizing long runs much easier.',
      ],
    },
    'hex-link': {
      description: 'Hexagonal connection board game (7×7 to 11×11) with 1P AI and 2P local modes.',
      controls: 'Click Hex · T 1P/2P · Z Undo',
      goal: 'Connect your two opposite borders with an unbroken chain before your opponent.',
      steps: [
        'Choose board size (7×7, 9×9, 11×11) and 1P AI or 2P local.',
        'P1 connects Top ↔ Bottom; P2/AI connects Left ↔ Right.',
        'Click empty hexes to place stones, block threats, and complete a path.',
      ],
      tips: [
        'Controlling the center gives you flexible paths in both directions.',
      ],
    },
    'bow-target': {
      description: '10-arrow outdoor archery challenge with shifting wind, distance, and combos.',
      controls: 'Drag Aim · ↑↓/Space Shoot',
      goal: 'Read the wind and distance over 10 shots for the highest total score.',
      steps: [
        'Drag to aim or adjust angle with ↑/↓ (W/S) and fire with Space.',
        'Distance, target height, and wind change on every shot.',
        'Consecutive 8+ point hits award combo bonuses.',
      ],
      tips: [
        'Aim slightly higher and add power when shooting into a headwind.',
      ],
    },
    'beat-lane': {
      description: '4-lane original Web Audio rhythm game with 3 synthesized tracks and grading.',
      controls: 'D·F·J·K / 1–4 / Click',
      goal: 'Hit falling notes on beat to build combos and earn an S–C grade.',
      steps: [
        'Select Easy, Normal, or Hard track and start.',
        'Tap D·F·J·K, keys 1–4, or click each lane as notes cross the line.',
        'Keep hitting PERFECT and GREAT to maximize accuracy and score.',
      ],
      tips: [
        'Audio cues make timing the synthesized beats much easier.',
      ],
    },
    'peak-duel': {
      description: 'Fast 1-card showdown: call SUN (2×), MOON (2×), or TIE (11×).',
      controls: '1 SUN · 2 TIE · 3 MOON · Space Deal',
      goal: 'Predict which side reveals the higher card (or a tie).',
      steps: [
        'Choose your chip amount and multiplier (×1–×10).',
        'Pick 1 (SUN), 2 (TIE), or 3 (MOON), then press Space or Deal.',
        'SUN/MOON pay 2× (50% refunded on ties); TIE pays 11×.',
      ],
      tips: [
        'Ace is low (1) and King is high (13). Results use pure Math.random().',
      ],
    },
    'tri-dice': {
      description: '3-dice table game: bet Small (2×), Big (2×), or Triple (24×).',
      controls: '1 Small · 2 Big · 3 Triple · Space',
      goal: 'Call the sum of three dice or hit a rare triple for 24×.',
      steps: [
        'Choose your chip amount and multiplier (×1–×10).',
        'Select 1 (Small 4–10), 2 (Big 11–17), or 3 (Triple), then roll.',
        'Triples lose on Small/Big bets and pay 24× on Triple.',
      ],
      tips: [
        'Small and Big are steady 2× bets; Triple is rare with high payout.',
      ],
    },
    'pin-drop': {
      description: 'Physics peg-drop game with 8 rows and 0.5× to 8× payout slots.',
      controls: '←/→ Lane · Space/Click Drop',
      goal: 'Drop the ball through the peg pyramid into high-multiplier slots.',
      steps: [
        'Choose your chip amount, multiplier, and top drop lane (←/→).',
        'Press Space or click the board to release the ball.',
        'Payouts settle based on the exact slot the ball lands in.',
      ],
      tips: [
        'Center slots are steadier; edge 8× slots are rare big hits.',
      ],
    },
    'hand-duel': {
      description: 'Quick Scissors-Rock-Paper lounge duel: 2× win, 1× tie refund, streak best.',
      controls: '1 Scissors · 2 Rock · 3 Paper · Space',
      goal: 'Beat the opponent’s hand for 2× payouts and build your streak.',
      steps: [
        'Choose your chip amount and multiplier (×1–×10).',
        'Pick 1 (Scissors), 2 (Rock), or 3 (Paper), then press Space or the duel button.',
        'Win pays 2×, Tie refunds 1×, Loss pays 0.',
      ],
      tips: [
        'Each round uses pure Math.random() with no pattern or rigging.',
      ],
    },
  };
})();
