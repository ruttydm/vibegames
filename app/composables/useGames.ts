import type { Game, Category } from '~/types/game'

const games: Game[] = [
  {
    slug: 'snake',
    title: 'Snake',
    description: 'Classic snake game. Eat food, grow longer, don\'t hit yourself! Play solo or compete with friends.',
    thumbnail: '/games/snake/thumbnail.svg',
    categories: ['arcade', 'classic'],
    mode: 'both',
    controls: [
      { key: 'Arrow Keys / WASD', action: 'Move' },
      { key: 'P / Escape', action: 'Pause' },
      { key: 'Space', action: 'Start / Restart' }
    ],
    minPlayers: 1,
    maxPlayers: 4,
    featured: true
  },
  {
    slug: 'asteroids',
    title: 'Asteroids',
    description: 'Blast through space! Destroy asteroids, avoid collisions, and survive as long as you can in this classic arcade shooter.',
    thumbnail: '/games/asteroids/thumbnail.svg',
    categories: ['arcade', 'shooter', 'classic'],
    mode: 'singleplayer',
    controls: [
      { key: 'Arrow Keys / WASD', action: 'Rotate & Thrust' },
      { key: 'Space', action: 'Fire' },
      { key: 'P / Escape', action: 'Pause' }
    ],
    featured: true
  },
  {
    slug: 'evosim',
    title: 'EvoSim: Nodes',
    description: 'Design microscopic swimmers, trace evolving lineages and reshape eight aquatic habitats. Run solo experiments or compete with a friend.',
    thumbnail: '/games/evosim/thumbnail.svg',
    categories: ['simulation', 'strategy'],
    mode: 'coop',
    minPlayers: 1,
    maxPlayers: 4,
    controls: [
      { key: 'Tap / Drag', action: 'Inspect life or pan the ocean' },
      { key: 'Wheel / + −', action: 'Zoom' },
      { key: 'P / . / H', action: 'Pause, step or hide interface' },
      { key: 'Play', action: 'New modes and multiplayer rooms' }
    ],
    featured: true
  },
  {
    slug: 'antcolony',
    title: 'Ant Colony Tycoon',
    description: 'Paint pheromone trails, excavate a nest and evolve your colony across seven biomes. Play solo or invite friends in Co-op.',
    thumbnail: '/games/antcolony/thumbnail.svg',
    categories: ['simulation', 'strategy'],
    mode: 'coop',
    minPlayers: 1,
    maxPlayers: 4,
    controls: [
      { key: 'Drag / 1–6', action: 'Paint pheromone trails' },
      { key: 'Shift-drag / Wheel', action: 'Pan and zoom' },
      { key: 'P / H', action: 'Pause / Cinema' },
      { key: 'Co-op', action: 'Create or join a room in game' }
    ],
    featured: true
  },
  {
    slug: 'waterloo',
    title: 'Waterloo Mini',
    description: 'Command your Napoleonic army in epic tactical battles! Deploy infantry, cavalry, and artillery in formation combat.',
    thumbnail: '/games/waterloo/thumbnail.svg',
    categories: ['strategy', 'simulation'],
    mode: 'local',
    controls: [
      { key: 'Left-Click / Drag', action: 'Select units' },
      { key: 'Right-Click', action: 'Move / Attack' },
      { key: 'Right-Click + Drag', action: 'Draw formation line' }
    ],
    minPlayers: 1,
    maxPlayers: 2,
    featured: true
  },
  {
    slug: 'party',
    title: 'Midnight Fever • NYE Party',
    description: 'Host a midnight game show on your TV. Guess, sketch, time it and toast with up to 10 phones.',
    thumbnail: '/games/party/thumbnail.svg',
    categories: ['party'],
    mode: 'multiplayer',
    controls: [
      { key: 'Phone', action: 'Scan QR code to join' },
      { key: 'Touch', action: 'Tap buttons, draw, vote' }
    ],
    minPlayers: 2,
    maxPlayers: 10,
    featured: true
  }
]

const categories: Category[] = [
  { slug: 'arcade', name: 'Arcade', icon: 'mdi:pac-man' },
  { slug: 'shooter', name: 'Shooter', icon: 'mdi:target' },
  { slug: 'classic', name: 'Classic', icon: 'mdi:gamepad-classic' },
  { slug: 'strategy', name: 'Strategy', icon: 'mdi:chess-knight' },
  { slug: 'party', name: 'Party', icon: 'mdi:party-popper' },
  { slug: 'simulation', name: 'Simulation', icon: 'mdi:dna' }
]

export function useGames() {
  const getAllGames = () => games

  const getFeaturedGames = () => games.filter(g => g.featured)

  const getGameBySlug = (slug: string) => games.find(g => g.slug === slug)

  const getGamesByCategory = (category: string) =>
    games.filter(g => g.categories.includes(category))

  const getMultiplayerGames = () =>
    games.filter(g => g.mode === 'multiplayer' || g.mode === 'both' || g.mode === 'coop')

  const getAllCategories = () => categories

  const getCategoryBySlug = (slug: string) =>
    categories.find(c => c.slug === slug)

  return {
    getAllGames,
    getFeaturedGames,
    getGameBySlug,
    getGamesByCategory,
    getMultiplayerGames,
    getAllCategories,
    getCategoryBySlug
  }
}
