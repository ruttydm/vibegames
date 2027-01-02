import type { Game } from '../types'

export const antcolony: Game = {
  slug: 'antcolony',
  since: '2025-12-31',
  title: 'Ant Colony Tycoon',
  label: 'Ant Colony',
  what: 'Ant nest builder',
  tagline: 'Paint trails, dig a nest',
  description: 'Paint scent trails to send workers out for food, then dig chambers and grow the colony across seven biomes. Run it alone or share one nest with friends.',
  together: 'Everyone runs the same colony: paint, dig and defend together.',
  categories: ['simulation', 'strategy'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: null,
  company: 'Solo or co-op',
  plays: ['tv', 'touch', 'mouse'],
  room: { code: /^[A-F0-9]{6}$/, example: '4C07BE' },
  controls: [
    { key: 'Drag / 1–6', action: 'Paint pheromone trails' },
    { key: 'Shift-drag / Wheel', action: 'Pan and zoom' },
    { key: 'P / H', action: 'Pause or hide the interface' },
    { key: 'Co-op tab', action: 'Open or join a shared nest' }
  ],
  ground: '#7cc04a',
  on: 'ink'
}
