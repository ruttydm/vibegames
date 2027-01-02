import type { Game } from '../types'

export const snake: Game = {
  slug: 'snake',
  since: '2025-12-30',
  title: 'Snake',
  label: 'Snake',
  what: 'Arcade snake battle',
  tagline: 'Eat, grow, don’t bite yourself',
  description: 'Eat to grow, box the other snakes in and be the last one moving while the hedge closes in. Fight computer snakes, join a public battle, or play the old game on your own: one garden, three apples, faster with every bite.',
  together: 'Up to 16 snakes on one field. The last one moving wins.',
  categories: ['arcade', 'classic'],
  minPlayers: 1,
  maxPlayers: 16,
  minutes: [2, 4],
  company: 'Solo or online',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'SNAK', window: true },
  controls: [
    { key: 'Arrow Keys / WASD', action: 'Steer' },
    { key: 'Space', action: 'Hold to sprint; it costs length' },
    { key: 'Swipe', action: 'Steer on a phone' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#ffcf21',
  on: 'ink'
}
