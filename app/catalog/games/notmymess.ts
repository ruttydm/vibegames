import type { Game } from '../types'

export const notmymess: Game = {
  slug: 'notmymess',
  since: '2027-01-02',
  title: 'Not My Mess',
  label: 'Not My Mess',
  what: 'Junk fight, phone to TV',
  tagline: 'Flick it into another phone',
  description: 'The TV is the street and your phone is a room under it. Junk falls off the TV into your phone. Flick it out through the top, over the houses and into somebody else’s. Watch out for the alarm clock, the cat and the piano. The cleanest room wins.',
  together: 'Your phone is a room under the TV. Flick your junk out through the top and it lands in somebody else’s phone. Up to eight.',
  categories: ['party', 'arcade'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [4, 4],
  company: 'Best on a TV with a phone each, or solo',
  plays: ['tv', 'touch', 'mouse'],
  room: { prefix: 'MESS' },
  controls: [
    { key: 'Flick up', action: 'Throw junk out through the top of your phone' },
    { key: 'Stroke', action: 'The cat, until it leaves' },
    { key: 'Hold', action: 'A balloon to keep it, a piano to push it up' },
    { key: 'Mouse', action: 'Works like a finger' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
  ],
  ground: '#ffc59e',
  on: 'ink'
}
