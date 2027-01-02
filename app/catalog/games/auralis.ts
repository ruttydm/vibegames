import type { Game } from '../types'

export const auralis: Game = {
  slug: 'auralis',
  since: '2027-01-02',
  title: 'Auralis',
  label: 'Auralis',
  what: 'Open-world monster hunt',
  tagline: 'One painted world, always open',
  description: 'Nine painted lands that used to be one, full of creatures. Pick a fire mage, a gladiator, a tidecaller or a beastwarden, walk the maps, tame what you beat, forge your own gear and find out who broke the world. Alone or together, and your hero keeps hunting while you are away.',
  together: 'One painted world with everybody in it. No room and no code: meet at the well, ask each other along and fight side by side.',
  categories: ['strategy', 'simulation'],
  minPlayers: 1,
  maxPlayers: 40,
  minutes: null,
  company: 'Alone, or in one world with everybody',
  plays: ['keyboard', 'touch', 'mouse'],
  world: true,
  controls: [
    { key: 'Tap / click', action: 'Walk there, or pick a place, a beast or a person' },
    { key: 'Drag', action: 'Look around the map' },
    { key: '1 to 6', action: 'Use a skill right now' },
    { key: 'Q / E', action: 'Drink a health or a mana potion' },
    { key: 'Tab', action: 'Go for the other one' },
    { key: 'H B F K J L', action: 'Hero, beasts, forge, book, quests and lands' },
    { key: 'Escape', action: 'Back to the map, while the world goes on' }
  ],
  ground: '#7a2e1d',
  on: 'paper'
}
