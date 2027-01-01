import { useGames } from '../../app/composables/useGames'
import { KINDS, LONGEST, type Kind } from '../../app/utils/ratings'
import { database, type Database } from './database'

/** One player's stars for one game. There is nothing in here that says who it was. */
export interface Rating {
  game: string
  /** A random number that the browser made up */
  player: string
  stars: number
  /** Left out when only the stars changed, so the words from before stay. */
  feedback?: string
  kind: Kind
  /** Real people who played along */
  people: number
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const whole = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max

/** What strangers type: one line, without control characters, text direction tricks or broken halves of a character. */
export const plain = (text: string) => text.normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replace(/(?!\u200D)[\p{Cf}\p{Cs}\p{Co}\p{Cn}]/gu, '').replace(/\s+/g, ' ').trim()

/** Only what we know and expect; anything else in the message is left behind. */
export function readRating(data: unknown): Rating | undefined {
  if (!data || typeof data !== 'object') return
  const { game, player, stars, feedback, kind, people } = data as Record<string, unknown>
  if (typeof game !== 'string' || !useGames().getGameBySlug(game)) return
  if (typeof player !== 'string' || !UUID.test(player) || !whole(stars, 1, 5) || !whole(people, 1, 50)) return
  if (!KINDS.includes(kind as Kind) || (feedback !== undefined && (typeof feedback !== 'string' || feedback.length > LONGEST))) return
  // Cleaning can make text longer, and the table counts whole characters.
  const words = feedback === undefined ? '' : [...plain(feedback as string)].slice(0, LONGEST).join('').trim()
  return { game, player, stars, kind: kind as Kind, people, ...words && { feedback: words } }
}

/** So many in so many milliseconds for each key, and for everybody together. Lives in memory only. */
export class Limit {
  private seen = new Map<string, number>()
  private all = 0
  private since = 0
  constructor(private each: number, private total: number, private span: number) {}
  allow(key: string, now = Date.now()) {
    if (now - this.since >= this.span) {
      this.seen.clear()
      this.all = 0
      this.since = now
    }
    const count = (this.seen.get(key) ?? 0) + 1
    if (count > this.each || this.all >= this.total) return false
    this.seen.set(key, count)
    this.all++
    return true
  }
}
/** Somebody with IPv6 has a whole /64 to pick addresses from. */
export const addressKey = (address = '') => address.includes(':') && !address.includes('.') ? address.split('::')[0]!.split(':').slice(0, 4).join(':') : address

/** The stars. Games never wait for them: without a database they don't show, and a rating that was on its way is dropped. */
export class Ratings {
  private version: string
  constructor(private database: Database, version = 'dev') {
    this.version = version.slice(0, 40)
  }
  get open() {
    return this.database.open
  }
  async save({ game, player, stars, feedback, kind, people }: Rating) {
    return !!await this.database.ask(sql => sql`
      insert into ratings (game, player, stars, feedback, version, kind, people)
      values (${game}, ${player}, ${stars}, ${feedback ?? null}, ${this.version}, ${kind}, ${people})
      on conflict (game, player) do update set stars = excluded.stars, feedback = coalesce(excluded.feedback, ratings.feedback),
        version = excluded.version, kind = excluded.kind, people = excluded.people, updated_at = now()`)
  }
}

export const ratings = new Ratings(database, process.env.VERSION || 'dev')
/** A whole party behind one address can rate a few games in a row. */
export const ratingLimit = new Limit(80, 2000, 10 * 60000)
