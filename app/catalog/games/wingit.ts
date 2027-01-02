import type { Game } from '../types'

export const wingit: Game = {
  slug: 'wingit',
  since: '2027-01-02',
  title: 'Wing It',
  label: 'Wing It',
  what: 'Bird mischief sandbox',
  tagline: 'You are a bird. That’s the plan',
  description: 'A town by the sea, and you are a bird in it. Flap, glide over the roofs, circle in warm air and land on any wire you like. Steal chips, aim at hats, build a nest, raise chicks that take after you. Fly alone, or share the town with friends and strangers. There is no clock and nothing to lose.',
  together: 'Up to twelve birds over one town, and nobody in a hurry. Steal chips, share a wire and do the town’s odd jobs together.',
  categories: ['simulation', 'arcade'],
  minPlayers: 1,
  maxPlayers: 12,
  minutes: null,
  company: 'Solo, online or in one room',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'WING', window: true },
  controls: [
    { key: 'Space', action: 'Flap. Let go to glide' },
    { key: 'W / S', action: 'Dive, climb and slow down' },
    { key: 'A / D', action: 'Turn. Twice for a barrel roll' },
    { key: 'Mouse', action: 'Click, then fly where you look' },
    { key: 'F / click', action: 'Drop something on somebody' },
    { key: 'E', action: 'Take, eat, build, feed' },
    { key: 'C', action: 'Call' },
    { key: 'Touch', action: 'Steer with your left thumb, buttons on the right' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#8fc4d6',
  on: 'ink'
}
