import type { Game } from '../types'

export const deepfurrow: Game = {
  slug: 'deepfurrow',
  since: '2027-01-01',
  title: 'Deep Furrow',
  label: 'Deep Furrow',
  what: 'Potato tunnel war',
  tagline: 'Dig in secret, burst out on top',
  description: 'Two potato clans fight for one hill. Dig tunnels on your own laptop, grow troops and push up fake leaves, while the TV shows where the ground breaks open. Then a harvester with headlights comes, and you sink it together.',
  together: 'Two laptops dig in secret, the TV shows the hill. Fight each other, then sink the machine together.',
  categories: ['strategy', 'party'],
  minPlayers: 1,
  maxPlayers: 2,
  minutes: [15, 25],
  company: 'Solo or online',
  plays: ['tv', 'mouse', 'keyboard', 'touch'],
  room: { prefix: 'FURR', window: true },
  controls: [
    { key: 'Hold the mouse button', action: 'Dig to your pointer' },
    { key: 'Space', action: 'Grow a troop, flood, smash or slam' },
    { key: 'E', action: 'Switch troop' },
    { key: 'Q', action: 'Push up fake leaves' },
    { key: 'W', action: 'Pop up on the hill, and dive back' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#5b3a29',
  on: 'paper'
}
