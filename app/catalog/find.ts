import { seats } from '.'
import type { Charts } from './charts'
import type { CategorySlug, Game } from './types'

/** Finding a game: what somebody asks for, and the games that fit it. It lives in the address, so a list can be shared. */
export interface Wish {
  text: string
  /** 0: any number. 5: five or more */
  people: number
  /** The most minutes they have. 0: as long as it takes. Infinity: a game without an end */
  time: number
  kind: CategorySlug | ''
  sort: Sort
}
export const SORTS = { liked: 'Best liked', played: 'Most played', quick: 'Shortest', new: 'Newest', name: 'A to Z' } as const
export type Sort = keyof typeof SORTS
export const TIMES = [[5, 'Up to 5 min'], [15, 'Up to 15 min'], [30, 'Up to 30 min'], [Infinity, 'No end']] as const
export const ANY: Wish = { text: '', people: 0, time: 0, kind: '', sort: 'liked' }

/** Lower case without accents, so "cafe" finds "café" */
const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, '')
const words = (game: Game) => plain([game.title, game.label, game.what, game.tagline, game.description, ...game.categories].join(' '))
/** How well it answers: its name before its kind, and that before a word somewhere in the description */
function rank(game: Game, text: string) {
  const name = plain(`${game.title} ${game.label}`), what = plain(`${game.what} ${game.categories.join(' ')}`)
  return name.startsWith(text) ? 0 : name.includes(text) ? 1 : what.includes(text) ? 2 : 3
}

const fitsTime = ({ minutes }: Game, time: number) => !time || (time === Infinity ? !minutes : !!minutes && minutes[1] <= time)

export function find(games: readonly Game[], { text, people, time, kind, sort }: Wish, charts: Charts) {
  const asked = plain(text).trim(), parts = asked.split(/\s+/)
  const liked = new Map(charts.liked.map((slug, i) => [slug, i])), place = ({ slug }: Game) => liked.get(slug) ?? Infinity
  // Without an answer from the server, the newest come first.
  const fans = (a: Game, b: Game) => (place(a) === place(b) ? 0 : place(a) - place(b)) || b.since.localeCompare(a.since)
  const order: Record<Sort, (a: Game, b: Game) => number> = {
    liked: fans,
    played: (a, b) => (charts.games[b.slug]?.plays ?? 0) - (charts.games[a.slug]?.plays ?? 0) || fans(a, b),
    quick: (a, b) => (a.minutes?.[1] ?? 1e9) - (b.minutes?.[1] ?? 1e9) || fans(a, b),
    new: (a, b) => b.since.localeCompare(a.since) || fans(a, b),
    name: (a, b) => a.title.localeCompare(b.title)
  }
  return games.filter(game => (!people || seats(game, people)) && fitsTime(game, time)
    && (!kind || game.categories.includes(kind)) && (!asked || parts.every(part => words(game).includes(part))))
    .sort((a, b) => (asked ? rank(a, asked) - rank(b, asked) : 0) || order[sort](a, b))
}

type Query = Record<string, unknown>
const one = <T>(list: readonly T[], value: unknown, other: T) => list.find(item => String(item) === String(value ?? '')) ?? other
/** What the address asks for; anything odd is left out. */
export const wishOf = (query: Query, kinds: readonly CategorySlug[]): Wish => ({
  text: typeof query.q === 'string' ? query.q.slice(0, 80) : '',
  people: Math.min(5, Math.max(0, Math.floor(Number(query.players)) || 0)),
  time: query.time === 'endless' ? Infinity : one(TIMES.map(([most]) => most as number), query.time, 0),
  kind: one<CategorySlug | ''>(kinds, query.kind, ''),
  sort: one(Object.keys(SORTS) as Sort[], query.sort, 'liked')
})
export const queryOf = ({ text, people, time, kind, sort }: Wish) => ({
  q: text.trim() || undefined, players: people || undefined, time: time === Infinity ? 'endless' : time || undefined, kind: kind || undefined, sort: sort === 'liked' ? undefined : sort
})
