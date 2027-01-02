/** What a game's box says: everything the site knows about a game, in one place. Each game has a file in `games/`. */
export interface Game {
  slug: string
  /** The day it came to the site */
  since: string
  title: string
  /** The name on the card, where space is tight */
  label: string
  /** What kind of game it is, in two to four plain words. It is what people read to choose, so no jokes. */
  what: string
  /** One short line with the character of the game, under its name on its own page */
  tagline: string
  description: string
  /** What it is like with others */
  together: string
  categories: CategorySlug[]
  /** People, without the computer players that fill the empty places */
  minPlayers: number
  maxPlayers: number
  /** One normal game from start to result, in minutes. null: it has no end, and whoever stops has played it to the end. */
  minutes: [low: number, high: number] | null
  /** Short answer to "with whom?" */
  company: string
  /** What you can play it with, the best one first. 'tv' is a shared screen with a phone each. */
  plays: ('keyboard' | 'touch' | 'mouse' | 'tv')[]
  /** Its rooms. A world has none. */
  room?: Room
  /** Runs on the shared TV screen without opening a phone room. */
  sharedScreen?: boolean
  /** One world that everybody is in, instead of rooms: no code, no TV, and not for a game night. */
  world?: boolean
  /** What everybody has to bring first, so it never comes up at random */
  bring?: string
  controls: { key: string; action: string }[]
  /** The colour of its card, and whether ink or paper prints on it. Must match the thumbnail's background. */
  ground: string
  on: 'ink' | 'paper'
}

export interface Room {
  /** Its codes are PREFIX-XXXX */
  prefix?: string
  /** Codes of another shape, with one to show */
  code?: RegExp
  example?: string
  /** A laptop can send the whole battle to a TV as a second window. */
  window?: boolean
  /** The fewest people it needs, when that is more than one. Everywhere else computer players fill the rest. */
  from?: number
}

export const CATEGORIES = [
  { slug: 'arcade', name: 'Arcade', icon: 'mdi:pac-man' },
  { slug: 'shooter', name: 'Shooter', icon: 'mdi:target' },
  { slug: 'classic', name: 'Classic', icon: 'mdi:gamepad-classic' },
  { slug: 'strategy', name: 'Strategy', icon: 'mdi:chess-knight' },
  { slug: 'cards', name: 'Cards', icon: 'mdi:cards-playing' },
  { slug: 'quiz', name: 'Quiz', icon: 'mdi:lightbulb-on' },
  { slug: 'party', name: 'Party', icon: 'mdi:party-popper' },
  { slug: 'simulation', name: 'Simulation', icon: 'mdi:dna' }
] as const
export type Category = typeof CATEGORIES[number]
export type CategorySlug = Category['slug']
