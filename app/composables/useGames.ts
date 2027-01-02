import type { Game, Category } from '~/types/game'

const games: Game[] = [
  {
    slug: 'snake',
    title: 'Snake',
    label: 'Snake',
    tagline: 'Eat, grow, don’t bite yourself',
    description: 'Eat to grow, box the other snakes in and be the last one moving while the hedge closes in. Fight computer snakes, join a public battle, or play the old game on your own: one garden, three apples, faster with every bite.',
    thumbnail: '/games/snake/thumbnail.svg',
    categories: ['arcade', 'classic'],
    mode: 'coop',
    controls: [
      { key: 'Arrow Keys / WASD', action: 'Steer' },
      { key: 'Space', action: 'Hold to sprint; it costs length' },
      { key: 'Swipe', action: 'Steer on a phone' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 16,
    ground: '#ffcf21',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch'],
    company: 'Solo or online'
  },
  {
    slug: 'asteroids',
    title: 'Asteroids',
    label: 'Asteroids',
    tagline: 'One fleet, a lot of rocks',
    description: 'Turn, thrust and shoot your way through a drifting rock field. Big rocks break into small ones, and small ones are harder to dodge. Fly solo with three lives or share a fleet and score with up to three friends.',
    thumbnail: '/games/asteroids/thumbnail.svg',
    categories: ['arcade', 'shooter', 'classic'],
    mode: 'coop',
    minPlayers: 1,
    maxPlayers: 4,
    controls: [
      { key: 'Arrow Keys / WASD', action: 'Turn and thrust' },
      { key: 'Space', action: 'Fire' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    ground: '#151a2e',
    on: 'paper',
    plays: ['tv', 'keyboard', 'touch'],
    company: 'Solo or co-op'
  },
  {
    slug: 'evosim',
    title: 'EvoSim: Nodes',
    label: 'EvoSim',
    tagline: 'Design a swimmer, let it evolve',
    description: 'Build a microscopic swimmer, release it and watch its descendants change. Reshape eight habitats, trace every lineage, or race another player’s design in the arena.',
    thumbnail: '/games/evosim/thumbnail.svg',
    categories: ['simulation', 'strategy'],
    mode: 'coop',
    minPlayers: 1,
    maxPlayers: 4,
    controls: [
      { key: 'Tap / Drag', action: 'Inspect life or pan the ocean' },
      { key: 'Wheel / + −', action: 'Zoom' },
      { key: 'P / . / H', action: 'Pause, step or hide interface' },
      { key: 'Play tab', action: 'Change mode or open a room' }
    ],
    endless: true,
    ground: '#0b6f78',
    on: 'paper',
    plays: ['tv', 'touch', 'mouse'],
    company: 'Solo or online'
  },
  {
    slug: 'antcolony',
    title: 'Ant Colony Tycoon',
    label: 'Ant Colony',
    tagline: 'Paint trails, dig a nest',
    description: 'Paint scent trails to send workers out for food, then dig chambers and grow the colony across seven biomes. Run it alone or share one nest with friends.',
    thumbnail: '/games/antcolony/thumbnail.svg',
    categories: ['simulation', 'strategy'],
    mode: 'coop',
    minPlayers: 1,
    maxPlayers: 4,
    controls: [
      { key: 'Drag / 1–6', action: 'Paint pheromone trails' },
      { key: 'Shift-drag / Wheel', action: 'Pan and zoom' },
      { key: 'P / H', action: 'Pause or hide the interface' },
      { key: 'Co-op tab', action: 'Open or join a shared nest' }
    ],
    endless: true,
    ground: '#7cc04a',
    on: 'ink',
    plays: ['tv', 'touch', 'mouse'],
    company: 'Solo or co-op'
  },
  {
    slug: 'liquidwar',
    title: 'Liquid War',
    label: 'Liquid War',
    tagline: 'Your army is a puddle',
    description: 'Thousands of fighters flow after your cursor like water. Lead them round the walls, surround the other armies and swallow them until one colour is left. There are 184 maps, with their original pictures, sounds and music.',
    thumbnail: '/games/liquidwar/thumbnail.svg',
    categories: ['strategy', 'arcade', 'classic'],
    mode: 'coop',
    minPlayers: 1,
    maxPlayers: 32,
    controls: [
      { key: 'Arrow Keys / WASD', action: 'Lead your army' },
      { key: 'Click / Tap', action: 'Send it to that spot' },
      { key: 'Drag a finger', action: 'Steer with a joystick' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    ground: '#ff8fc0',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo or online'
  },
  {
    slug: 'lunar',
    title: 'Lunar',
    label: 'Lunar',
    tagline: 'Down gently, on nine worlds',
    description: 'Turn, burn and set your lander down on a deck in one piece. Then lift off, swing into orbit and do it again, from tiny Enceladus to heavy Mars. Friends can fly along.',
    thumbnail: '/games/lunar/thumbnail.svg',
    categories: ['arcade', 'simulation', 'classic'],
    mode: 'coop',
    minPlayers: 1,
    maxPlayers: 8,
    controls: [
      { key: 'A D / ← →', action: 'Turn' },
      { key: 'W / ↑', action: 'Thrust' },
      { key: 'S / ↓', action: 'Brake: turn the engine against your flight' },
      { key: 'Space / F', action: 'Boost, fire' },
      { key: 'M / P', action: 'Map, pause and all keys' }
    ],
    ground: '#f58220',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch'],
    company: 'Solo or online'
  },
  {
    slug: 'waterloo',
    title: 'Waterloo Mini',
    label: 'Waterloo',
    tagline: 'Small soldiers, big battle',
    description: 'Lead regiments of tin soldiers over an old map. Drag them into line, hit the enemy from the side, form square when the cavalry comes, and break their nerve before they break yours. Alone, with friends or in a public battle.',
    thumbnail: '/games/waterloo/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'coop',
    controls: [
      { key: 'Drag a regiment', action: 'March there, or drop it on an enemy to attack' },
      { key: 'Drag / Right-drag', action: 'Pick several, or draw their line' },
      { key: 'S / C / H', action: 'Square, charge, halt' },
      { key: '1 – 4', action: 'Pick infantry, cavalry, cannon or all' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 8,
    ground: '#d92b1e',
    on: 'paper',
    plays: ['tv', 'mouse', 'touch'],
    company: 'Solo or online'
  },
  {
    slug: 'mudcrowns',
    title: 'Mud & Crowns',
    label: 'Mud & Crowns',
    tagline: 'From mud huts to a castle',
    description: 'A medieval strategy game that fits your phone. Send villagers out for food, wood, gold and stone, grow your town through three ages, train spears, bows, knights and catapults, and knock down the other halls before they get to yours.',
    thumbnail: '/games/mudcrowns/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'coop',
    controls: [
      { key: 'Tap / click', action: 'Pick people, then tap where to go, what to gather or who to fight' },
      { key: 'Hold and drag', action: 'Draw a box around a group' },
      { key: 'B / T / L', action: 'Build, train, learn' },
      { key: 'I / A / F', action: 'Idle villagers, the army, fall back' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 8,
    ground: '#8fd8ff',
    on: 'ink',
    plays: ['tv', 'touch', 'mouse'],
    company: 'Solo or online'
  },
  {
    slug: 'deepfurrow',
    title: 'Deep Furrow',
    label: 'Deep Furrow',
    tagline: 'Dig in secret, burst out on top',
    description: 'Two potato clans fight for one hill. Dig tunnels on your own laptop, grow troops and push up fake leaves, while the TV shows where the ground breaks open. Then a harvester with headlights comes, and you sink it together.',
    thumbnail: '/games/deepfurrow/thumbnail.svg',
    categories: ['strategy', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Hold the mouse button', action: 'Dig to your pointer' },
      { key: 'Space', action: 'Grow a troop, flood, smash or slam' },
      { key: 'E', action: 'Switch troop' },
      { key: 'Q', action: 'Push up fake leaves' },
      { key: 'W', action: 'Pop up on the hill, and dive back' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    ground: '#5b3a29',
    on: 'paper',
    plays: ['tv', 'mouse', 'keyboard', 'touch'],
    company: 'Solo or online'
  },
  {
    slug: 'digin',
    title: 'Dig In',
    label: 'Dig In',
    tagline: 'You dig in. So do they.',
    description: 'You start in an empty field with a handgun, a spade and one lamp. At night they come up, and your guns fire by themselves. By day you dig ditches, build walls, traps and turrets, and decide where the next ones will walk. Alone or with four.',
    thumbnail: '/games/digin/thumbnail.svg',
    categories: ['strategy', 'shooter'],
    mode: 'coop',
    controls: [
      { key: 'WASD / Arrows', action: 'Walk. Your guns fire by themselves' },
      { key: 'Mouse', action: 'Point where to shoot' },
      { key: 'Left thumb / Right thumb', action: 'Walk / aim, or let go and you aim at the nearest' },
      { key: 'B', action: 'Build: pick something and draw it in the light' },
      { key: '1 – 7', action: 'Throw a bottle, dynamite, an alarm clock' },
      { key: 'C', action: 'Pick a card' },
      { key: 'R', action: 'Ring the bell: let the night begin' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 4,
    ground: '#5d4a7a',
    on: 'paper',
    plays: ['tv', 'mouse', 'keyboard', 'touch'],
    company: 'Solo or online'
  },
  {
    slug: 'overthetop',
    title: 'Over the Top',
    label: 'Over the Top',
    tagline: 'Over by Christmas, they said',
    description: 'A war along one muddy line, from 1914 on. Dig in, build factories and barracks behind the front, and blow the whistle. For years the line will hardly move, whatever you throw at it. Then somebody invents the tank.',
    thumbnail: '/games/overthetop/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'coop',
    controls: [
      { key: 'Tap / click', action: 'Pick a trench or a place to dig' },
      { key: 'Drag / Wheel', action: 'Look along the front, and zoom' },
      { key: '1 – 9', action: 'Train a squad' },
      { key: 'D / W / B', action: 'Dig, wire, barrage' },
      { key: 'Space', action: 'Blow the whistle: everyone in the front trench goes' },
      { key: 'T', action: 'Build behind the front' },
      { key: 'I', action: 'Ideas: what to invent next' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 6,
    ground: '#cdb36a',
    on: 'ink',
    plays: ['tv', 'touch', 'mouse', 'keyboard'],
    company: 'Solo or online'
  },
  {
    slug: 'auralis',
    title: 'Auralis',
    label: 'Auralis',
    tagline: 'One painted world, always open',
    description: 'Nine painted lands that used to be one, full of creatures. Pick a fire mage, a gladiator, a tidecaller or a beastwarden, walk the maps, tame what you beat, forge your own gear and find out who broke the world. Alone or together, and your hero keeps hunting while you are away.',
    thumbnail: '/games/auralis/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'multiplayer',
    controls: [
      { key: 'Tap / click', action: 'Walk there, or pick a place, a beast or a person' },
      { key: 'Drag', action: 'Look around the map' },
      { key: '1 to 6', action: 'Use a skill right now' },
      { key: 'Q / E', action: 'Drink a health or a mana potion' },
      { key: 'Tab', action: 'Go for the other one' },
      { key: 'H B F K J L', action: 'Hero, beasts, forge, book, quests and lands' },
      { key: 'Escape', action: 'Back to the map, while the world goes on' }
    ],
    minPlayers: 1,
    maxPlayers: 40,
    ground: '#7a2e1d',
    on: 'paper',
    plays: ['keyboard', 'touch', 'mouse'],
    company: 'Alone, or in one world with everybody',
    world: true,
    endless: true
  },
  {
    slug: 'wingit',
    title: 'Wing It',
    label: 'Wing It',
    tagline: 'You are a bird. That’s the plan',
    description: 'A town by the sea, and you are a bird in it. Flap, glide over the roofs, circle in warm air and land on any wire you like. Steal chips, aim at hats, build a nest, raise chicks that take after you. Fly alone, or share the town with friends and strangers. There is no clock and nothing to lose.',
    thumbnail: '/games/wingit/thumbnail.svg',
    categories: ['simulation', 'arcade'],
    mode: 'coop',
    controls: [
      { key: 'Space', action: 'Flap. Let go to glide' },
      { key: 'W / S', action: 'Dive, climb and slow down' },
      { key: 'A / D', action: 'Turn. Twice for a barrel roll' },
      { key: 'Mouse', action: 'Click, then fly where you look' },
      { key: 'F / click', action: 'Drop something on somebody' },
      { key: 'E', action: 'Take, eat, build, feed' },
      { key: 'C', action: 'Call' },
      { key: 'Touch', action: 'Steer with your left thumb, buttons on the right' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 12,
    ground: '#8fc4d6',
    on: 'ink',
    endless: true,
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'whatgoesaround',
    title: 'What Goes Around',
    label: 'Goes Around',
    tagline: 'A space war with real orbits',
    description: 'Everybody gets a planet round the same sun. Build mines and ships, wait for the right moment and let gravity do the work: launch windows, fuel, slingshots and air brakes are all real. Send fleets, throw asteroids, and mind the ones that miss, because they come back. Hold every world to win.',
    thumbnail: '/games/whatgoesaround/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'coop',
    controls: [
      { key: 'Tap / click', action: 'Pick a world, a fleet or a rock. Tap a world twice to look closer' },
      { key: 'Cheap / Fast', action: 'Let the autopilot find the way' },
      { key: 'Drag the ring', action: 'Choose where you meet your target' },
      { key: 'Drag the prices', action: 'Choose when you leave' },
      { key: 'Scroll / pinch', action: 'Zoom' },
      { key: 'H', action: 'Hurry: time runs faster when everybody wants it' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
    ],
    minPlayers: 1,
    maxPlayers: 6,
    ground: '#5c1a3c',
    on: 'paper',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'promptwars',
    title: 'Prompt Wars',
    label: 'Prompt Wars',
    tagline: 'Your agent commands, you lead',
    description: 'A grand war in the age of Napoleon, fought by AI agents. Bring your own: copy one prompt, and your agent commands every battalion, battery and rider. You watch from above, draw on the map and say what you want.',
    thumbnail: '/games/promptwars/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'coop',
    controls: [
      { key: 'Your agent', action: 'Gives every order, from the command line or over MCP' },
      { key: 'Drag / Wheel', action: 'Look around and zoom' },
      { key: 'Tap / click', action: 'See a unit, or the name of a place' },
      { key: 'Pin, line, area', action: 'Draw on the map; your agent knows them by letter' },
      { key: 'Q / E', action: 'Turn the camera' },
      { key: 'H / Space', action: 'My army, and where something happened' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 4,
    ground: '#fdfaf0',
    on: 'ink',
    plays: ['tv', 'touch', 'mouse', 'keyboard'],
    company: 'Solo or online'
  },
  {
    slug: 'auldlangsea',
    title: 'Auld Lang Sea',
    label: 'Auld Lang Sea',
    tagline: 'Bluff for islands until midnight',
    description: 'Conquer the islands with a hand of poker. Send your pirate ships out, bet on your secret cards and outbluff the captain next door, while mermaids guard the rest of the sea. The richest pirate at midnight wins.',
    thumbnail: '/games/auldlangsea/thumbnail.svg',
    categories: ['strategy', 'party'],
    mode: 'coop',
    controls: [
      { key: 'TV or laptop', action: 'Shows the sea, the battles and the shared cards' },
      { key: 'Phone', action: 'Scan the code; your cards and orders stay secret' },
      { key: 'Tap an island', action: 'Place ships, then tap its neighbour to raid' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
    ],
    minPlayers: 1,
    maxPlayers: 8,
    ground: '#14508c',
    on: 'paper',
    plays: ['tv', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'brightspark',
    title: 'Bright Spark',
    label: 'Bright Spark',
    tagline: 'An IQ test for the whole room',
    description: 'An IQ test you can play with friends. Crack patterns, finish number series, fold paper in your head and dig up what you once knew. Fast answers earn more, and you can strike a match to double one. At the end, everyone lights up their own spot on the bell curve.',
    thumbnail: '/games/brightspark/thumbnail.svg',
    categories: ['quiz', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Tap / 1–6', action: 'Choose your answer. You get one try' },
      { key: 'Match / M', action: 'Strike a match first to double the points, or lose some' },
      { key: 'TV or laptop', action: 'Shows the questions, the answers and the scores' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the test' }
    ],
    minPlayers: 1,
    maxPlayers: 12,
    ground: '#7fd8be',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'gutfeeling',
    title: 'Gut Feeling',
    label: 'Gut Feeling',
    tagline: 'Trivia for people who know nothing',
    description: 'A party quiz where you don’t have to know anything. Look at a farm for five seconds and say how many sheep there were, or how many spots were on the cow. Find the second sun, stop after exactly eleven seconds, guess how many bathrooms a palace has. Close is good enough, and way off is funnier.',
    thumbnail: '/games/gutfeeling/thumbnail.svg',
    categories: ['quiz', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Tap / 0–9', action: 'Type your guess, or choose an answer' },
      { key: 'Drag / Arrow Keys', action: 'Pour, cut and put things in their place' },
      { key: 'Space', action: 'Stop the clock in your head' },
      { key: 'TV or laptop', action: 'Shows the pictures, the questions and the scores' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
    ],
    minPlayers: 1,
    maxPlayers: 12,
    ground: '#ff7d6b',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'whereonearth',
    title: 'Where on Earth',
    label: 'Where on Earth',
    tagline: 'The whole world, and everyone lost in it',
    description: 'Find countries by their place, their shape or a flag that opens piece by piece. Recognise a city by its rivers and streets, drop capitals on the map and send a rival a postcard from a country they won’t find. The questions follow what you know, so a beginner can beat a teacher. Alone, you travel around the world on three tickets.',
    thumbnail: '/games/whereonearth/thumbnail.svg',
    categories: ['quiz', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Tap / 1–8', action: 'Choose a name, a flag or a country on the map' },
      { key: 'Drag, pinch / Arrow Keys, + −', action: 'Move the map and come closer' },
      { key: 'Enter', action: 'Pick what is in the middle, and press again to confirm' },
      { key: 'Stamp / S', action: 'Sure of it? Double the points, or lose some' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
    ],
    minPlayers: 1,
    maxPlayers: 8,
    ground: '#4aa8d8',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'onemorerule',
    title: 'One More Rule',
    label: 'One More Rule',
    tagline: 'Chess, until you lose track',
    description: 'It starts with a pawn, a rook and a king on a small board. Every few rounds one more rule joins in, and it stays: cannons, a tunnel, a cow, pieces that trade moves. Then the board stops helping you. The first one to lose track loses.',
    thumbnail: '/games/onemorerule/thumbnail.svg',
    categories: ['strategy', 'classic'],
    mode: 'coop',
    controls: [
      { key: 'Tap / click', action: 'Pick a piece, then tap where it goes' },
      { key: 'Arrow Keys / Enter', action: 'Walk over the board and pick a square' },
      { key: 'Tap a rule', action: 'Look it up, as long as the book is open' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
    ],
    minPlayers: 1,
    maxPlayers: 8,
    ground: '#c9b1ff',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, one against one, or in two teams'
  },
  {
    slug: 'bumpercrop',
    title: 'Bumper Crop',
    label: 'Bumper Crop',
    tagline: 'Two animals, one field of fruit',
    description: 'You and a friend share one field. Drag an arrow from your animal, let go, and you both shoot off at the same moment: bounce off the hay bales, eat the fruit, knock down the rosettes. Hit each other and the top of your pile flies off. First to three rounds wins, and the next one is a tap away.',
    thumbnail: '/games/bumpercrop/thumbnail.svg',
    categories: ['arcade', 'classic'],
    mode: 'coop',
    controls: [
      { key: 'Drag', action: 'Point the arrow from your animal to where it should go, and let go' },
      { key: 'Arrow Keys / Enter', action: 'Turn the arrow, make it longer or shorter, and shoot' },
      { key: 'A D W S / Space', action: 'The same for the second player on one computer' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    ground: '#2b62c9',
    on: 'paper',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or side by side'
  },
  {
    slug: 'mindthestep',
    title: 'Mind the Step',
    label: 'Mind the Step',
    tagline: 'Two houses, two burglars, no grown-ups',
    description: 'Your parents are out, and a raccoon and a goose are on their way. Rig your house with marbles, a skateboard and a flat iron on a rope, so that one trap throws a burglar into the next. At the same time you plan a raid on your friend’s house. Then you both sit back and watch the two plans meet.',
    thumbnail: '/games/mindthestep/thumbnail.svg',
    categories: ['strategy', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Tap / click', action: 'Pick a trap and a place for it, or the next place on a burglar’s way' },
      { key: 'Drag', action: 'Move a trap to another place' },
      { key: '1–8, R, T, Delete', action: 'Pick a trap, turn the skateboard, try a trap out, remove it' },
      { key: 'W, L, Backspace', action: 'While you plan a raid: walk, look first, take a step back' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    ground: '#3c4fb8',
    on: 'paper',
    plays: ['tv', 'touch', 'mouse'],
    company: 'Solo or online'
  },
  {
    slug: 'escargo',
    title: 'Escargo!',
    label: 'Escargo!',
    tagline: 'The slowest Grand Prix there is',
    description: 'Race your snail to the other side of the garden. Crawl a square or drop a match in somebody’s way, slide along on everyone’s slime, and open matchboxes for espresso, runaway shells and a very hungry thrush. But mind your fences: they’re matches, and fire spreads.',
    thumbnail: '/games/escargo/thumbnail.svg',
    categories: ['strategy', 'classic', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Tap / click', action: 'Tap a dot to crawl, or a line between two squares to put a fence there' },
      { key: 'Arrow Keys / Enter', action: 'Choose a square, press again to slide further, and go' },
      { key: 'F, then R / Enter', action: 'Take a fence, turn it and put it down' },
      { key: 'E', action: 'Use what was in your matchbox' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
    ],
    minPlayers: 1,
    maxPlayers: 4,
    ground: '#d3e97a',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'pivot',
    title: 'PIVOT!',
    label: 'PIVOT!',
    tagline: 'Two startups, one mic, race to $1B',
    description: 'Run rival startups fighting over 18 silly markets on one shared screen or with phones. Push your luck to build a pot, shout PROVE IT to dare your rival, or shout PIVOT before the fuse burns out. Play by voice from the couch, tap on your phone, or tap any yellow bubble.',
    thumbnail: '/games/pivot/thumbnail.svg',
    categories: ['strategy', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Voice', action: 'Say anything shown in a yellow bubble out loud' },
      { key: 'Phone', action: 'Optional: scan the TV code to tap commands from the couch' },
      { key: 'Click / Tap', action: 'Tap any yellow bubble or glowing market instead' },
      { key: 'Space / Enter', action: 'Push / Ship it' },
      { key: 'P / Escape / H', action: 'Prove it / Pivot, undo or pause, rules sheet' }
    ],
    minPlayers: 2,
    maxPlayers: 2,
    ground: '#0d4a3b',
    on: 'paper',
    plays: ['tv', 'touch', 'mouse'],
    company: 'Two on one screen or phones'
  },
  {
    slug: 'suepeople',
    title: 'Move Fast, Sue People',
    label: 'Sue People',
    tagline: 'Two startups, one city, no manners',
    description: 'Build a startup right next to somebody else’s. Every feature is a room in your office, and customers walk to whoever suits them best. So lower your price, break into their office at night and copy the whiteboard, send robots, and take them to court with a folder that may be empty. After one year, the company that is worth the most wins.',
    thumbnail: '/games/suepeople/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'coop',
    controls: [
      { key: 'Mouse', action: 'Pick a feature, put the room in your office, drag your guards' },
      { key: 'R', action: 'Turn the room in your hand' },
      { key: 'W A S D / Arrow Keys', action: 'Sneak through an office at night, or hold the mouse' },
      { key: 'Shift', action: 'Run. It is louder, and it leaves footprints' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    ground: '#6d4ee6',
    on: 'paper',
    plays: ['tv', 'keyboard', 'mouse', 'touch'],
    company: 'Solo or one against one'
  },
  {
    slug: 'peelout',
    title: 'Peel Out',
    label: 'Peel Out',
    tagline: 'Escape the mash. Steal the gold.',
    description: 'Two bickering potatoes escape from a weeping cook’s giant kitchen. Throw each other, hide from his eyes and work together to open every door, because only one of you carries the gold sticker out. For two laptops and a TV, or practise with a computer friend.',
    thumbnail: '/games/peelout/thumbnail.svg',
    categories: ['arcade', 'strategy'],
    mode: 'coop',
    controls: [
      { key: 'WASD / Arrow Keys', action: 'Run' },
      { key: 'Space', action: 'Jump' },
      { key: 'E', action: 'Grab your friend or the sticker, and throw' },
      { key: 'Shift', action: 'Roll, or hide while you stand still' },
      { key: 'Mouse', action: 'Hold and drag to look around' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    ground: '#ff8a3c',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch'],
    company: 'Solo or for two'
  },
  {
    slug: 'poker',
    title: 'Matchstick Poker',
    label: 'Poker',
    tagline: 'Every kind of poker, for matches',
    description: 'A classic poker table where you play for matches, never for money. Choose from twenty-one games: hold’em, Omaha, stud, draw, and oddities like Razz and Badugi. Or let the dealer pick. Play with friends around a TV, online, or against computer players who know how to bluff.',
    thumbnail: '/games/poker/thumbnail.svg',
    categories: ['cards', 'classic', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Tap / F, C, R', action: 'Fold, check or call, bet or raise' },
      { key: 'Slider / ↑ ↓', action: 'Choose how many matches you raise' },
      { key: 'Tap a card / 1–5', action: 'Pick the cards to change or throw away' },
      { key: 'TV or laptop', action: 'Shows the table, the pot and who wins' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the table' }
    ],
    minPlayers: 1,
    maxPlayers: 8,
    ground: '#0f7a46',
    on: 'paper',
    plays: ['tv', 'keyboard', 'touch', 'mouse'],
    company: 'Solo, online or in one room'
  },
  {
    slug: 'notmymess',
    title: 'Not My Mess',
    label: 'Not My Mess',
    tagline: 'Flick it into another phone',
    description: 'The TV is the street and your phone is a room under it. Junk falls off the TV into your phone. Flick it out through the top, over the houses and into somebody else’s. Watch out for the alarm clock, the cat and the piano. The cleanest room wins.',
    thumbnail: '/games/notmymess/thumbnail.svg',
    categories: ['party', 'arcade'],
    mode: 'coop',
    controls: [
      { key: 'Flick up', action: 'Throw junk out through the top of your phone' },
      { key: 'Stroke', action: 'The cat, until it leaves' },
      { key: 'Hold', action: 'A balloon to keep it, a piano to push it up' },
      { key: 'Mouse', action: 'Works like a finger' },
      { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
    ],
    minPlayers: 1,
    maxPlayers: 8,
    ground: '#ffc59e',
    on: 'ink',
    plays: ['tv', 'touch', 'mouse'],
    company: 'Best on a TV with a phone each, or solo'
  },
  {
    slug: 'treadlightly',
    title: 'Tread Lightly',
    label: 'Tread Lightly',
    tagline: 'Something under the sand has ears',
    description: 'Two tinkers, one desert, and a landlady the size of a house who lives under it. Carry copper pots home, but every pot makes you louder, and she goes for whoever she hears best. Freeze, hop from rock to rock, or throw a pot at the other one’s feet. A round takes about two minutes.',
    thumbnail: '/games/treadlightly/thumbnail.svg',
    categories: ['arcade', 'party'],
    mode: 'coop',
    controls: [
      { key: 'WASD / Arrow Keys', action: 'Walk. Let go to stand still and make no sound' },
      { key: 'F / K / Space', action: 'Hold to run, which is loud' },
      { key: 'G / L / E', action: 'Throw a pot' },
      { key: 'Drag a finger', action: 'Walk on a phone. Drag further to run' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    ground: '#f3d9a0',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch'],
    company: 'Two on one keyboard, online, or solo'
  },
  {
    slug: 'heavystarch',
    title: 'Heavy Starch',
    label: 'Heavy Starch',
    tagline: 'Two potatoes, two laptops, one TV',
    description: 'You are a potato inside a walking war machine. Shovel coal, load shells and dodge what comes at you on the TV. Fight your brother for the driveway, then weld your two halves back together against the county.',
    thumbnail: '/games/heavystarch/thumbnail.svg',
    categories: ['strategy', 'shooter', 'party'],
    mode: 'coop',
    controls: [
      { key: 'Arrow Keys / WASD', action: 'Walk and climb; down on a trapdoor to drop' },
      { key: 'E', action: 'Pick up and load; hold it at a lever, the cannon or a fire' },
      { key: 'Space', action: 'Jump; on the jump pad the whole machine jumps' },
      { key: 'F', action: 'Throw what you carry, also through the hatch' },
      { key: 'Tab', action: 'Without a TV: make the outside view big' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    ground: '#e58a1f',
    on: 'ink',
    plays: ['tv', 'keyboard', 'touch'],
    company: 'Solo or two laptops and a TV'
  },
  {
    slug: 'party',
    title: 'Midnight Fever',
    label: 'Midnight Fever',
    tagline: 'A New Year’s show for your TV',
    description: 'Put the show on your TV and let everyone join with a phone. Guess, sketch, bluff and time it right until midnight, with a proper countdown at the end.',
    thumbnail: '/games/party/thumbnail.svg',
    categories: ['party'],
    mode: 'multiplayer',
    controls: [
      { key: 'TV or laptop', action: 'Shows the game and the room code' },
      { key: 'Phone', action: 'Scan the code to join' },
      { key: 'Touch', action: 'Tap buttons, draw, vote' }
    ],
    minPlayers: 2,
    maxPlayers: 10,
    ground: '#4a1c9c',
    on: 'paper',
    plays: ['tv', 'touch'],
    company: 'In one room'
  }
]

const categories: Category[] = [
  { slug: 'arcade', name: 'Arcade', icon: 'mdi:pac-man' },
  { slug: 'shooter', name: 'Shooter', icon: 'mdi:target' },
  { slug: 'classic', name: 'Classic', icon: 'mdi:gamepad-classic' },
  { slug: 'strategy', name: 'Strategy', icon: 'mdi:chess-knight' },
  { slug: 'cards', name: 'Cards', icon: 'mdi:cards-playing' },
  { slug: 'quiz', name: 'Quiz', icon: 'mdi:lightbulb-on' },
  { slug: 'party', name: 'Party', icon: 'mdi:party-popper' },
  { slug: 'simulation', name: 'Simulation', icon: 'mdi:dna' }
]

export const gamePath = (game: Game) => game.slug === 'party' ? '/party' : `/games/${game.slug}`

/** What it looks like while it is being played. `scripts/pictures.ts` makes them. */
export const gamePictures = ({ slug }: Pick<Game, 'slug'>) => [1, 2, 3].map(n => `/games/${slug}/play-${n}.webp`)

export const playerRange = ({ minPlayers = 1, maxPlayers = 1, world }: Game) =>
  world ? 'Everybody at once' : maxPlayers === 1 ? '1 player' : minPlayers === maxPlayers ? `${maxPlayers} players` : `${minPlayers}–${maxPlayers} players`

/** Can this many people play it? 5 stands for "five or more". */
export const seats = ({ minPlayers = 1, maxPlayers = 1 }: Game, people: number) =>
  people >= minPlayers && people <= maxPlayers

export function useGames() {
  const getAllGames = () => games

  const getGameBySlug = (slug: string) => games.find(g => g.slug === slug)

  const getGamesByCategory = (category: string) =>
    games.filter(g => g.categories.includes(category))

  const getMultiplayerGames = () =>
    games.filter(g => g.mode === 'multiplayer' || g.mode === 'coop')

  const getNightGames = () => getMultiplayerGames().filter(game => !game.world)

  const getAllCategories = () => categories

  const getCategoryBySlug = (slug: string) =>
    categories.find(c => c.slug === slug)

  return {
    getAllGames,
    getGameBySlug,
    getGamesByCategory,
    getMultiplayerGames,
    getNightGames,
    getAllCategories,
    getCategoryBySlug
  }
}
