import type { Game } from '../types'

export const liquidwar: Game = {
  slug: 'liquidwar',
  since: '2026-12-21',
  title: 'Liquid War',
  label: 'Liquid War',
  what: 'Fluid army battle',
  tagline: 'Your army is a puddle',
  description: 'Thousands of fighters flow after your cursor like water. Lead them round the walls, surround the other armies and swallow them until one colour is left. There are 184 maps, with their original pictures, sounds and music.',
  together: 'Up to 32 armies on one map. Computer generals fill the empty places.',
  categories: ['strategy', 'arcade', 'classic'],
  minPlayers: 1,
  maxPlayers: 32,
  minutes: [3, 10],
  company: 'Solo or online',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'LIQ', window: true },
  controls: [
    { key: 'Arrow Keys / WASD', action: 'Lead your army' },
    { key: 'Click / Tap', action: 'Send it to that spot' },
    { key: 'Drag a finger', action: 'Steer with a joystick' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#ff8fc0',
  on: 'ink'
}
