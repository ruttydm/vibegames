import type { TransactionSql } from 'postgres'
import { useGames } from '../../app/composables/useGames'
import { marksOf } from '../../app/utils/achievements'
import { A_DAY, ENDINGS, FROM_BEFORE, MOST_PEOPLE, POCKET, worth, type Ending, type Play, type Settled } from '../../app/utils/levels'
import { KINDS, type Kind } from '../../app/utils/ratings'
import { accounts, tokenIn, type Account } from './accounts'
import { achieve } from './achievements'
import { database, type Database } from './database'
import { finds } from './finds'
import { Limit } from './ratings'

interface Open { id: string; account: Account; began: number; /** When we last heard of it */ seen: number; play: Play }
interface Row { account: Account; play: Play; sticks: number; at: Date; tries: number; done: (settled?: Settled) => void }

/** A play that was just saved, for whatever else comes from it */
export interface Played { id: string; account: Account; play: Play; at: Date; /** Sticks it brought, and what they had before and have now */ got: number; before: number; sticks: number }
/** One more thing that a play can bring. It runs in the transaction that saves the play. When it breaks, nothing of it stays, and the play still counts. */
export type Step = (sql: TransactionSql, played: Played) => Promise<Partial<Settled> | undefined>

/** Nothing heard for so long: they left without saying so. A phone may sleep for a while in between. */
const PATIENCE = 30 * 60000
/** Plays that wait for the database */
const WAITING = 500
const WEEK = 604800
const whole = (value: unknown, least: number, most: number): value is number => Number.isInteger(value) && (value as number) >= least && (value as number) <= most
const optional = (value: unknown, most: number, least = 1) => whole(value, least, most) ? value : undefined

/** What a browser says about a play, or nothing when it makes no sense. */
export function readPlay(data: unknown): Play | undefined {
  if (!data || typeof data !== 'object') return
  const { game, kind, people, seconds, ended, place, of, score, marks } = data as Record<string, unknown>
  if (typeof game !== 'string' || !useGames().getGameBySlug(game) || !KINDS.includes(kind as Kind)) return
  if (!whole(people, 1, MOST_PEOPLE) || !whole(seconds, 0, WEEK) || !ENDINGS.includes(ended as Ending)) return
  const seen = Array.isArray(marks) ? marksOf(game).filter(mark => marks.includes(mark)) : []
  const places = optional(of, 100), rank = places && optional(place, places)
  return { game, kind: kind as Kind, people, seconds, ended: ended as Ending, ...rank && { place: rank, of: places }, score: optional(score, 2e9, -2e9), ...seen.length && { marks: seen } }
}
const endless = (game: string) => useGames().getGameBySlug(game)?.endless

/**
 * What people with an account play, one game at a time. The browser says what happened, because most games run there.
 * The time is ours: nobody gets more of it than really went by. Guests never come here.
 */
export class Plays {
  /** By account */
  private open = new Map<number, Open>()
  private waiting: Row[] = []
  private busy = false
  constructor(private database: Database, private steps: Step[] = []) {}

  /** Somebody starts a game. Whatever else they had open ends there. */
  begin(account: Account, play: Play, now = Date.now()) {
    const last = this.open.get(account.id)
    if (last) void this.close(last)
    const id = crypto.randomUUID()
    this.open.set(account.id, { id, account, began: now, seen: now, play: { ...play, seconds: 0, ended: 'left' } })
    return id
  }
  /** How it goes. False when this play isn't open any more. */
  beat(account: Account, id: unknown, play: Play, now = Date.now()) {
    const open = this.open.get(account.id)
    if (open?.id !== id || open?.play.game !== play.game) return false
    open.seen = now
    // A few seconds of grace: the start took a moment to reach us.
    open.play = { ...play, seconds: Math.min(play.seconds, Math.round((now - open.began) / 1000) + 5) }
    return true
  }
  /** It's over: what did it bring? */
  async end(account: Account, id: unknown, play: Play, now = Date.now()) {
    return this.beat(account, id, play, now) ? this.close(this.open.get(account.id)!, now) : undefined
  }
  /** Another game of theirs is open, on another screen. */
  elsewhere = (account: Account) => this.open.has(account.id)

  /** What a new account played as a guest, newest last. We count it again, and no more than a little of it. */
  async bring(account: Account, pocket: unknown, now = Date.now()) {
    if (!Array.isArray(pocket)) return
    let left = FROM_BEFORE
    const all: Promise<unknown>[] = []
    for (const old of pocket.slice(-POCKET).reverse()) {
      const play = readPlay(old), at = (old as { at?: unknown } | null)?.at
      if (!play) continue
      const { total } = worth(play, endless(play.game)), sticks = Math.min(left, total)
      // Without sticks left it still counts for achievements.
      if (!total) continue
      left -= sticks
      all.push(this.settle(account, play, sticks, new Date(whole(at, now - 90 * 86400000, now) ? at : now)))
    }
    await Promise.all(all)
  }

  /** People who never said goodbye */
  sweep(now = Date.now()) {
    for (const open of this.open.values()) if (now - open.seen > PATIENCE) void this.close(open, open.seen)
    void this.flush()
  }
  /** The server stops: save what there is. */
  async stop() {
    await Promise.all([...this.open.values()].map(open => this.close(open)))
  }

  private close(open: Open, now = Date.now()) {
    this.open.delete(open.account.id)
    const { total } = worth(open.play, endless(open.play.game))
    return total ? this.settle(open.account, open.play, total, new Date(now)) : Promise.resolve(undefined)
  }

  /**
   * The one place where a finished play becomes something you have. Everything a play can bring is decided here and
   * saved in the same go. While the database is away it waits; then the answer is what it will most likely be.
   */
  private settle(account: Account, play: Play, sticks: number, at: Date): Promise<Settled | undefined> {
    return new Promise((done) => {
      if (account.gone || this.waiting.length >= WAITING) return done(undefined)
      this.waiting.push({ account, play, sticks, at, tries: 0, done })
      void this.flush()
    })
  }
  private async flush() {
    if (this.busy) return
    this.busy = true
    for (let row = this.waiting[0]; row && this.database.open; row = this.waiting[0]) {
      const settled = row.account.gone ? undefined : await this.save(row)
      // The database went away, or was too busy; a play that it refuses must not hold up the others.
      if (!settled && !row.account.gone && ++row.tries < 3) break
      this.waiting.shift()
      if (settled) row.account.sticks = settled.sticks
      row.done(settled)
    }
    this.busy = false
    // Nobody waits for the database.
    for (const { account, sticks, done } of this.waiting) done({ got: sticks, sticks: account.sticks + sticks })
  }
  private save({ account, play, sticks, at }: Row) {
    return this.database.ask(sql => sql.begin(async (sql): Promise<Settled | undefined> => {
      const [kept] = await sql<{ id: string; got: number; sticks: number }[]>`with today as (select coalesce(sum(sticks), 0)::integer as had from plays where account = ${account.id} and ended_at >= ${at}::timestamptz::date and ended_at < ${at}::timestamptz::date + 1),
      kept as (
        insert into plays (account, game, kind, people, seconds, ended, place, places, score, marks, sticks, ended_at)
        select ${account.id}, ${play.game}, ${play.kind}, ${play.people}, ${play.seconds}, ${play.ended}, ${play.place ?? null}, ${play.of ?? null}, ${play.score ?? null}, ${play.marks ?? null}, greatest(0, least(${sticks}, ${A_DAY} - had)), ${at} from today
        returning id, sticks
      )
      update accounts set sticks = accounts.sticks + kept.sticks from kept where accounts.id = ${account.id} returning kept.id, kept.sticks as got, accounts.sticks as sticks`
      if (!kept) return
      const { id, got, sticks: all } = kept, settled: Settled = { got, sticks: all }
      for (const step of this.steps) {
        try {
          Object.assign(settled, await sql.savepoint(sql => step(sql, { id, account, play, at, got, before: all - got, sticks: all })))
        } catch (error) {
          console.error('Plays: a step broke', (error as { code?: string }).code ?? (error as Error).message)
        }
      }
      return settled
    }))
  }
}

/** Everything a play brings besides its sticks, in this order */
const STEPS: Step[] = [achieve, finds.boxes]
export const plays = new Plays(database, STEPS)
/** Games one account may start */
export const starts = new Limit(60, 20000, 10 * 60000)
export const player = (cookie: string | undefined) => accounts.find(tokenIn(cookie))
