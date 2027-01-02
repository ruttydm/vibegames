import type { Game } from '../types'

export const waterloo: Game = {
  slug: 'waterloo',
  since: '2025-12-31',
  title: 'Waterloo Mini',
  label: 'Waterloo',
  what: 'Tin soldier battle',
  tagline: 'Small soldiers, big battle',
  description: 'Lead regiments of tin soldiers over an old map. Drag them into line, hit the enemy from the side, form square when the cavalry comes, and break their nerve before they break yours. Alone, with friends or in a public battle.',
  together: 'Up to eight generals share two armies. Fight each other, or together against the computer.',
  categories: ['strategy', 'simulation'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [4, 7],
  company: 'Solo or online',
  plays: ['tv', 'mouse', 'touch'],
  room: { prefix: 'WAT', window: true },
  controls: [
    { key: 'Drag a regiment', action: 'March there, or drop it on an enemy to attack' },
    { key: 'Drag / Right-drag', action: 'Pick several, or draw their line' },
    { key: 'S / C / H', action: 'Square, charge, halt' },
    { key: '1 – 4', action: 'Pick infantry, cavalry, cannon or all' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#d92b1e',
  on: 'paper'
}
