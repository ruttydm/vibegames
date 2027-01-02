import type { Game } from '../types'

export const mindthestep: Game = {
  slug: 'mindthestep',
  since: '2027-01-02',
  title: 'Mind the Step',
  label: 'Mind the Step',
  what: 'House of traps duel',
  tagline: 'Two houses, two burglars, no grown-ups',
  description: 'Your parents are out, and a raccoon and a goose are on their way. Rig your house with marbles, a skateboard and a flat iron on a rope, so that one trap throws a burglar into the next. At the same time you plan a raid on your friend’s house. Then you both sit back and watch the two plans meet.',
  together: 'Rig your house with marbles, irons and skateboards, plan a raid on your friend’s, and watch both go wrong. One against one, about five minutes.',
  categories: ['strategy', 'party'],
  minPlayers: 1,
  maxPlayers: 2,
  minutes: [4, 8],
  company: 'Solo or online',
  plays: ['tv', 'touch', 'mouse'],
  room: { prefix: 'STEP' },
  controls: [
    { key: 'Tap / click', action: 'Pick a trap and a place for it, or the next place on a burglar’s way' },
    { key: 'Drag', action: 'Move a trap to another place' },
    { key: '1–8, R, T, Delete', action: 'Pick a trap, turn the skateboard, try a trap out, remove it' },
    { key: 'W, L, Backspace', action: 'While you plan a raid: walk, look first, take a step back' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#3c4fb8',
  on: 'paper'
}
