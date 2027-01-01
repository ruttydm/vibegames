import postgres from 'postgres'
import { useGames } from '../../app/composables/useGames'
import { KINDS, LONGEST, type Kind } from '../../app/utils/ratings'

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

const MIGRATIONS: [string, string][] = [
  ['001_ratings', `create table ratings (
    game text not null check (length(game) between 1 and 40),
    player uuid not null,
    stars smallint not null check (stars between 1 and 5),
    feedback text check (length(feedback) between 1 and ${LONGEST}),
    version text not null,
    kind text not null check (kind in ('solo', 'public', 'private')),
    people smallint not null check (people between 1 and 50),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (game, player)
  )`]
]

interface Options { /** Milliseconds before a question to the database is given up */ patience?: number; /** Between two tries to reach it */ pause?: number; version?: string; schema?: string }

/**
 * The stars, in PostgreSQL. Games never wait for this: without a database, or with one that is down or slow,
 * `open` is false, the stars don't show and a rating that was on its way is dropped.
 */
export class Ratings {
  open = false
  private sql?: postgres.Sql
  private timer?: ReturnType<typeof setTimeout>
  private busy = 0
  private ended = false
  private patience: number
  private pause: number
  private version: string

  constructor(private url: string | undefined, { patience = 3000, pause = 30000, version = 'dev', schema = 'public' }: Options = {}) {
    this.patience = patience
    this.pause = pause
    this.version = version.slice(0, 40)
    if (!url) return
    try {
      this.sql = postgres(url, {
        max: 1, idle_timeout: 30, connect_timeout: Math.ceil(patience / 1000), prepare: false, onnotice: () => {},
        connection: { application_name: 'vibegames', search_path: schema, statement_timeout: patience, lock_timeout: patience }
      })
    } catch {
      this.say('DATABASE_URL is not a PostgreSQL address')
    }
  }

  /** Look for the database, and keep looking. */
  async start() {
    const { sql } = this
    clearTimeout(this.timer)
    if (!sql || this.ended) return
    try {
      await this.inTime(this.migrate(sql))
      if (!this.open) this.say('open')
      this.open = true
    } catch (error) {
      this.fail(error)
    }
  }
  async save({ game, player, stars, feedback, kind, people }: Rating) {
    const { sql, version } = this
    // A handful may wait for the one connection; more than that means it is stuck.
    if (!sql || !this.open || this.busy >= 20) return false
    this.busy++
    try {
      await this.inTime(sql`
        insert into ratings (game, player, stars, feedback, version, kind, people)
        values (${game}, ${player}, ${stars}, ${feedback ?? null}, ${version}, ${kind}, ${people})
        on conflict (game, player) do update set stars = excluded.stars, feedback = coalesce(excluded.feedback, ratings.feedback),
          version = excluded.version, kind = excluded.kind, people = excluded.people, updated_at = now()`)
      return true
    } catch (error) {
      // Something about this one rating (bad data, a broken rule) says nothing about the database: nobody else may notice.
      if (/^2[23]/.test(String((error as { code?: unknown }).code))) this.say('dropped one: ' + (error as { code: string }).code)
      else this.fail(error)
      return false
    } finally {
      this.busy--
    }
  }
  async stop() {
    this.ended = true
    this.open = false
    clearTimeout(this.timer)
    await this.sql?.end({ timeout: 1 }).catch(() => {})
  }

  private async migrate(sql: postgres.Sql) {
    await sql.begin(async (sql) => {
      await sql`select pg_advisory_xact_lock(5990)`
      await sql`create table if not exists migrations (name text primary key, ran_at timestamptz not null default now())`
      const done = new Set((await sql`select name from migrations`).map(({ name }) => name))
      for (const [name, text] of MIGRATIONS) if (!done.has(name)) {
        await sql.unsafe(text)
        await sql`insert into migrations (name) values (${name})`
      }
    })
  }
  private async inTime<T>(work: Promise<T>) {
    let timer: ReturnType<typeof setTimeout> | undefined
    // When time is up we stop listening, so a late failure must not end the server.
    work.catch(() => {})
    try {
      return await Promise.race([work, new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('no answer in time')), this.patience)
      })])
    } finally {
      clearTimeout(timer)
    }
  }
  private fail(error: unknown) {
    if (this.ended) return
    // Never the error itself: it can hold what somebody typed.
    const { code, message } = error as { code?: string; message?: string }
    this.say('closed for now: ' + (code ?? (message === 'no answer in time' ? message : 'error')))
    this.open = false
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.start(), this.pause)
    this.timer.unref?.()
  }
  private last = ''
  private say(text: string) {
    if (text !== this.last) console.info('Ratings: ' + text)
    this.last = text
  }
}

export const ratings = new Ratings(process.env.DATABASE_URL, { version: process.env.VERSION || 'dev' })
/** A whole party behind one address can rate a few games in a row. */
export const ratingLimit = new Limit(80, 2000, 10 * 60000)
