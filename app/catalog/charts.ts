import type { Game } from './types'

/** How a game does with the people who play it. Everybody may see this. */
export interface Chart {
  /** The average, from the first rating on. Show it with `ratings` where there is room. */
  stars?: number
  ratings: number
  /** In the last thirty days, by everybody, account or not */
  plays: number
}
export interface Charts {
  games: Record<string, Chart>
  /** Every game, the best liked first: see `likedOrder` */
  liked: string[]
}
export const NO_CHARTS: Charts = { games: {}, liked: [] }

/** So many average ratings every game starts with, as in scripts/ratings.mjs. One happy player then doesn't beat fifty. */
const HEAD_START = 5

export interface Stars { game: string; /** All stars together */ stars: number; ratings: number }
export interface Plays { game: string; plays: number; /** Times that somebody came back to it on another day */ back: number }

/** The average of all ratings, and a score per game that is close to it until many people rated that game */
export function scores(rows: Stars[]) {
  const mean = rows.reduce((all, { stars }) => all + stars, 0) / rows.reduce((all, { ratings }) => all + ratings, 0)
  return { mean, of: new Map(rows.map(({ game, stars, ratings }) => [game, (HEAD_START * mean + stars) / (HEAD_START + ratings)])) }
}

/**
 * The best liked first. Scores within a quarter of a star say the same; then it counts how much a game is played, where somebody
 * who comes back on another day weighs as much as three plays. What nobody rated or played yet keeps the order of the catalog, newest first.
 */
export function likedOrder(games: readonly Pick<Game, 'slug' | 'since'>[], stars: Stars[], plays: Plays[]) {
  const { mean, of } = scores(stars), played = new Map(plays.map(row => [row.game, row.plays + 3 * row.back]))
  const step = (slug: string) => Math.round((of.get(slug) ?? (mean || 0)) * 4), heat = (slug: string) => played.get(slug) ?? 0
  return [...games].sort((a, b) => step(b.slug) - step(a.slug) || heat(b.slug) - heat(a.slug) || b.since.localeCompare(a.since)).map(({ slug }) => slug)
}

export function chartsOf(games: readonly Pick<Game, 'slug' | 'since'>[], stars: Stars[], plays: Plays[]): Charts {
  return {
    liked: likedOrder(games, stars, plays),
    games: Object.fromEntries(games.flatMap(({ slug }) => {
      const rated = stars.find(({ game }) => game === slug), played = plays.find(({ game }) => game === slug)
      if (!rated && !played) return []
      return [[slug, { ...rated && { stars: Math.round(rated.stars / rated.ratings * 10) / 10 }, ratings: rated?.ratings ?? 0, plays: played?.plays ?? 0 }]]
    }))
  }
}
