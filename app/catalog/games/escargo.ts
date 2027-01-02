import type { Game } from '../types'

export const escargo: Game = {
  slug: 'escargo',
  since: '2027-01-01',
  title: 'Escargo!',
  label: 'Escargo!',
  what: 'Snail race board game',
  tagline: 'The slowest Grand Prix there is',
  description: 'Race your snail to the other side of the garden. Crawl a square or drop a match in somebody’s way, slide along on everyone’s slime, and open matchboxes for espresso, runaway shells and a very hungry thrush. But mind your fences: they’re matches, and fire spreads.',
  together: 'Two to four snails race across the garden, fence each other in with matches and open matchboxes full of tricks. Computer snails fill the grid.',
  categories: ['strategy', 'classic', 'party'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: [6, 15],
  company: 'Solo, online or in one room',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'SLOW' },
  controls: [
    { key: 'Tap / click', action: 'Tap a dot to crawl, or a line between two squares to put a fence there' },
    { key: 'Arrow Keys / Enter', action: 'Choose a square, press again to slide further, and go' },
    { key: 'F, then R / Enter', action: 'Take a fence, turn it and put it down' },
    { key: 'E', action: 'Use what was in your matchbox' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
  ],
  ground: '#d3e97a',
  on: 'ink'
}
