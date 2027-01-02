import type { Game } from '../types'

export const mudcrowns: Game = {
  slug: 'mudcrowns',
  since: '2027-01-01',
  title: 'Mud & Crowns',
  label: 'Mud & Crowns',
  what: 'Medieval town war',
  tagline: 'From mud huts to a castle',
  description: 'A medieval strategy game that fits your phone. Send villagers out for food, wood, gold and stone, grow your town through three ages, train spears, bows, knights and catapults, and knock down the other halls before they get to yours.',
  together: 'Up to eight towns on one map, each on its own phone. Alone, in two sides, or together against the computer.',
  categories: ['strategy', 'simulation'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [15, 30],
  company: 'Solo or online',
  plays: ['tv', 'touch', 'mouse'],
  room: { prefix: 'MUD', window: true },
  controls: [
    { key: 'Tap / click', action: 'Pick people, then tap where to go, what to gather or who to fight' },
    { key: 'Hold and drag', action: 'Draw a box around a group' },
    { key: 'B / T / L', action: 'Build, train, learn' },
    { key: 'I / A / F', action: 'Idle villagers, the army, fall back' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#8fd8ff',
  on: 'ink'
}
