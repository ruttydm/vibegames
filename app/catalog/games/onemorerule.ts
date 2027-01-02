import type { Game } from '../types'

export const onemorerule: Game = {
  slug: 'onemorerule',
  since: '2027-01-01',
  title: 'One More Rule',
  label: 'One More Rule',
  what: 'Chess with extra rules',
  tagline: 'Chess, until you lose track',
  description: 'It starts with a pawn, a rook and a king on a small board. Every few rounds one more rule joins in, and it stays: cannons, a tunnel, a cow, pieces that trade moves. Then the board stops helping you. The first one to lose track loses.',
  together: 'Chess that keeps adding rules. One against one, or two teams of up to four who take turns. The first side to lose track loses.',
  categories: ['strategy', 'classic'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [6, 15],
  company: 'Solo, one against one, or in two teams',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'RULE' },
  controls: [
    { key: 'Tap / click', action: 'Pick a piece, then tap where it goes' },
    { key: 'Arrow Keys / Enter', action: 'Walk over the board and pick a square' },
    { key: 'Tap a rule', action: 'Look it up, as long as the book is open' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
  ],
  ground: '#c9b1ff',
  on: 'ink'
}
