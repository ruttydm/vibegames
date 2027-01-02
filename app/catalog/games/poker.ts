import type { Game } from '../types'

export const poker: Game = {
  slug: 'poker',
  since: '2027-01-02',
  title: 'Matchstick Poker',
  label: 'Poker',
  what: 'Poker, 21 kinds',
  tagline: 'Every kind of poker, for matches',
  description: 'A classic poker table where you play for matches, never for money. Choose from twenty-one games: hold’em, Omaha, stud, draw, and oddities like Razz and Badugi. Or let the dealer pick. Play with friends around a TV, online, or against computer players who know how to bluff.',
  together: 'Up to eight people, twenty-one kinds of poker and a box of matches each. Computer players fill the empty chairs.',
  categories: ['cards', 'classic', 'party'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [8, 15],
  company: 'Solo, online or in one room',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'CARD' },
  controls: [
    { key: 'Tap / F, C, R', action: 'Fold, check or call, bet or raise' },
    { key: 'Slider / ↑ ↓', action: 'Choose how many matches you raise' },
    { key: 'Tap a card / 1–5', action: 'Pick the cards to change or throw away' },
    { key: 'TV or laptop', action: 'Shows the table, the pot and who wins' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the table' }
  ],
  ground: '#0f7a46',
  on: 'paper'
}
