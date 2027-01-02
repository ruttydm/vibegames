import type { Game } from '../types'

export const peelout: Game = {
  slug: 'peelout',
  since: '2027-01-01',
  title: 'Peel Out',
  label: 'Peel Out',
  what: 'Two-potato kitchen escape',
  tagline: 'Escape the mash. Steal the gold.',
  description: 'Two bickering potatoes escape from a weeping cook’s giant kitchen. Throw each other, hide from his eyes and work together to open every door, because only one of you carries the gold sticker out. For two laptops and a TV, or practise with a computer friend.',
  together: 'Two potatoes escape a giant kitchen together, and only one carries the sticker out. Two laptops, and a TV for the cook.',
  categories: ['arcade', 'strategy'],
  minPlayers: 1,
  maxPlayers: 2,
  minutes: [10, 20],
  company: 'Solo or for two',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'PEEL', window: true },
  controls: [
    { key: 'WASD / Arrow Keys', action: 'Run' },
    { key: 'Space', action: 'Jump' },
    { key: 'E', action: 'Grab your friend or the sticker, and throw' },
    { key: 'Shift', action: 'Roll, or hide while you stand still' },
    { key: 'Mouse', action: 'Hold and drag to look around' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#ff8a3c',
  on: 'ink'
}
