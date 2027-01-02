import type { Game } from '../types'

export const asteroids: Game = {
  slug: 'asteroids',
  since: '2025-12-30',
  title: 'Asteroids',
  label: 'Asteroids',
  what: 'Space shooter',
  tagline: 'One fleet, a lot of rocks',
  description: 'Turn, thrust and shoot your way through a drifting rock field. Big rocks break into small ones, and small ones are harder to dodge. Fly solo with three lives or share a fleet and score with up to three friends.',
  together: 'Fly up to four ships together. Share the score and keep your fleet alive.',
  categories: ['arcade', 'shooter', 'classic'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: [3, 8],
  company: 'Solo or co-op',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'ROCK', window: true, from: 2 },
  controls: [
    { key: 'Arrow Keys / WASD', action: 'Turn and thrust' },
    { key: 'Space', action: 'Fire' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#151a2e',
  on: 'paper'
}
