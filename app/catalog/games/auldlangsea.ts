import type { Game } from '../types'

export const auldlangsea: Game = {
  slug: 'auldlangsea',
  since: '2027-01-01',
  title: 'Auld Lang Sea',
  label: 'Auld Lang Sea',
  what: 'Pirate poker for islands',
  tagline: 'Bluff for islands until midnight',
  description: 'Conquer the islands with a hand of poker. Send your pirate ships out, bet on your secret cards and outbluff the captain next door, while mermaids guard the rest of the sea. The richest pirate at midnight wins.',
  together: 'Up to eight pirate captains bluff for islands with a hand of poker. Your cards stay secret on your own phone.',
  categories: ['strategy', 'party'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [8, 15],
  company: 'Solo, online or in one room',
  plays: ['tv', 'touch', 'mouse'],
  room: { prefix: 'SEA' },
  controls: [
    { key: 'TV or laptop', action: 'Shows the sea, the battles and the shared cards' },
    { key: 'Phone', action: 'Scan the code; your cards and orders stay secret' },
    { key: 'Tap an island', action: 'Place ships, then tap its neighbour to raid' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
  ],
  ground: '#14508c',
  on: 'paper'
}
