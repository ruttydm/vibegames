import type { Game } from '../types'

export const pivot: Game = {
  slug: 'pivot',
  since: '2027-01-01',
  title: 'PIVOT!',
  label: 'PIVOT!',
  what: 'Shouting startup race',
  tagline: 'Two startups, one mic, race to $1B',
  description: 'Run rival startups fighting over 18 silly markets on one shared screen or with phones. Push your luck to build a pot, shout PROVE IT to dare your rival, or shout PIVOT before the fuse burns out. Play by voice from the couch, tap on your phone, or tap any yellow bubble.',
  together: 'Two rival startups on a TV with one mic, or on two phones. Shout PUSH, SHIP IT, PROVE IT and PIVOT from the couch, or tap commands on your phone.',
  categories: ['strategy', 'party'],
  minPlayers: 2,
  maxPlayers: 2,
  minutes: [8, 20],
  company: 'Two on one screen or phones',
  plays: ['tv', 'touch', 'mouse'],
  room: { prefix: 'PIV', from: 2 },
  controls: [
    { key: 'Voice', action: 'Say anything shown in a yellow bubble out loud' },
    { key: 'Phone', action: 'Optional: scan the TV code to tap commands from the couch' },
    { key: 'Click / Tap', action: 'Tap any yellow bubble or glowing market instead' },
    { key: 'Space / Enter', action: 'Push / Ship it' },
    { key: 'P / Escape / H', action: 'Prove it / Pivot, undo or pause, rules sheet' }
  ],
  ground: '#0d4a3b',
  on: 'paper'
}
