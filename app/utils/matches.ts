/** Public matches, as every page shows them. Only real people count; nobody's name is in here. */
export interface PublicMatch {
  id: number
  game: string
  title: string
  name: string
  about: string
  /** Real people who are in */
  people: number
  /** Places, with the ones a computer player fills */
  size: number
  /** Milliseconds until it starts, or null when it is on and a computer's place is free */
  starts: number | null
}
export interface Matches {
  /** The best one to join comes first. */
  matches: PublicMatch[]
  /** Every game that has public matches */
  games: string[]
}

/** The code that opens a public match of a game. */
export const PUBLIC = 'PUBLIC'
export const publicPath = (slug: string) => `/games/${slug}?join=${PUBLIC}`
/** Matches on show */
export const SHOWN = 3

/** Keep everything in its place while somebody is about to tap: the ones that stay hold their spot, new ones take the free spots. */
export function inPlace<T extends { id: number }>(before: T[], now: T[]): T[] {
  const fresh = now.filter(({ id }) => !before.some(old => old.id === id))
  return before.map(old => now.find(({ id }) => id === old.id) ?? fresh.shift()).filter(match => match !== undefined).concat(fresh)
}
