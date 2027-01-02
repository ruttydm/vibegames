import type { Game } from '../types'

export const digin: Game = {
  slug: 'digin',
  since: '2027-01-02',
  title: 'Dig In',
  label: 'Dig In',
  what: 'Zombie night defence',
  tagline: 'You dig in. So do they.',
  description: 'You start in an empty field with a handgun, a spade and one lamp. At night they come up, and your guns fire by themselves. By day you dig ditches, build walls, traps and turrets, and decide where the next ones will walk. Alone or with four.',
  together: 'Up to four of you, one lamp, and everybody who used to live here. Dig in together until the last grave is closed.',
  categories: ['strategy', 'shooter'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: [20, 45],
  company: 'Solo or online',
  plays: ['tv', 'mouse', 'keyboard', 'touch'],
  room: { prefix: 'DIG', window: true },
  controls: [
    { key: 'WASD / Arrows', action: 'Walk. Your guns fire by themselves' },
    { key: 'Mouse', action: 'Point where to shoot' },
    { key: 'Left thumb / Right thumb', action: 'Walk / aim, or let go and you aim at the nearest' },
    { key: 'B', action: 'Build: pick something and draw it in the light' },
    { key: '1 – 7', action: 'Throw a bottle, dynamite, an alarm clock' },
    { key: 'C', action: 'Pick a card' },
    { key: 'R', action: 'Ring the bell: let the night begin' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#5d4a7a',
  on: 'paper'
}
