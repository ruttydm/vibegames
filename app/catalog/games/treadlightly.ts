import type { Game } from '../types'

export const treadlightly: Game = {
  slug: 'treadlightly',
  since: '2027-01-01',
  title: 'Tread Lightly',
  label: 'Tread Lightly',
  what: 'Two-player heist',
  tagline: 'Something under the sand has ears',
  description: 'Two tinkers, one desert, and a landlady the size of a house who lives under it. Carry copper pots home, but every pot makes you louder, and she goes for whoever she hears best. Freeze, hop from rock to rock, or throw a pot at the other one’s feet. A round takes about two minutes.',
  together: 'Two tinkers fetch pots off the sand while the Landlady listens underneath. One phone or computer each, or two on one keyboard.',
  categories: ['arcade', 'party'],
  minPlayers: 1,
  maxPlayers: 2,
  minutes: [1, 2],
  company: 'Two on one keyboard, online, or solo',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'SAND', window: true },
  controls: [
    { key: 'WASD / Arrow Keys', action: 'Walk. Let go to stand still and make no sound' },
    { key: 'F / K / Space', action: 'Hold to run, which is loud' },
    { key: 'G / L / E', action: 'Throw a pot' },
    { key: 'Drag a finger', action: 'Walk on a phone. Drag further to run' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#f3d9a0',
  on: 'ink'
}
