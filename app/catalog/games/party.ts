import type { Game } from '../types'

export const party: Game = {
  slug: 'party',
  since: '2025-12-30',
  title: 'Midnight Fever',
  label: 'Midnight Fever',
  what: 'TV party show',
  tagline: 'A New Year’s show for your TV',
  description: 'Put the show on your TV and let everyone join with a phone. Guess, sketch, bluff and time it right until midnight, with a proper countdown at the end.',
  together: 'Best in one room, with a TV or laptop as the screen and a phone each.',
  categories: ['party'],
  minPlayers: 2,
  maxPlayers: 10,
  minutes: [4, 9],
  company: 'In one room',
  plays: ['tv', 'touch'],
  controls: [
    { key: 'TV or laptop', action: 'Shows the game and the room code' },
    { key: 'Phone', action: 'Scan the code to join' },
    { key: 'Touch', action: 'Tap buttons, draw, vote' }
  ],
  ground: '#4a1c9c',
  on: 'paper'
}
