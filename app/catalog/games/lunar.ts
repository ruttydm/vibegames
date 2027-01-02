import type { Game } from '../types'

export const lunar: Game = {
  slug: 'lunar',
  since: '2026-12-21',
  title: 'Lunar',
  label: 'Lunar',
  what: 'Moon lander',
  tagline: 'Down gently, on nine worlds',
  description: 'Turn, burn and set your lander down on a deck in one piece. Then lift off, swing into orbit and do it again, from tiny Enceladus to heavy Mars. Friends can fly along.',
  together: 'Up to eight pilots over one world. Race for points, or shoot each other down.',
  categories: ['arcade', 'simulation', 'classic'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [1, 4],
  company: 'Solo or online',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'MOON' },
  controls: [
    { key: 'A D / ← →', action: 'Turn' },
    { key: 'W / ↑', action: 'Thrust' },
    { key: 'S / ↓', action: 'Brake: turn the engine against your flight' },
    { key: 'Space / F', action: 'Boost, fire' },
    { key: 'M / P', action: 'Map, pause and all keys' }
  ],
  ground: '#f58220',
  on: 'ink'
}
