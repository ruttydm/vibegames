import type { ISql } from 'postgres'
import { useGames } from '../../app/composables/useGames'
import { ACHIEVEMENTS, progress, reached, type Past, type Tally } from '../../app/utils/achievements'
import type { Ending } from '../../app/utils/levels'
import type { Kind } from '../../app/utils/ratings'
import type { Step } from './plays'

const games = useGames().getAllGames()
const ENDLESS = games.flatMap(({ slug, endless }) => endless ? [slug] : [])

/** Everything an account ever played, added up. Games that are gone don't count any more. */
export async function pastOf(sql: ISql, account: number): Promise<Past> {
  const all = await sql<(Tally & { game: string })[]>`select game, count(*)::integer as plays,
      count(*) filter (where ended <> 'left' or game = any(${ENDLESS}))::integer as finished,
      count(*) filter (where ended = 'won')::integer as won, count(*) filter (where ended = 'lost')::integer as lost,
      count(*) filter (where ended = 'won' and kind = 'public')::integer as open,
      sum(seconds)::float8 as seconds, max(seconds) as longest, max(score) as best,
      coalesce(max(people) filter (where ended <> 'left' or game = any(${ENDLESS})), 0) as people,
      coalesce(max(people) filter (where ended = 'won'), 0) as beaten,
      coalesce((select array_agg(distinct mark) from plays as other, unnest(other.marks) as mark where other.account = ${account} and other.game = plays.game), '{}') as marks
    from plays where account = ${account} and game = any(${games.map(({ slug }) => slug)}) group by game`
  const [time] = await sql<{ days: number; busiest: number }[]>`select count(*)::integer as days, coalesce(max(games), 0)::integer as busiest
    from (select count(distinct game) as games from plays where account = ${account} group by ended_at::date) as day`
  return { games: Object.fromEntries(all.map(({ game, ...tally }) => [game, tally])), ...time! }
}

/**
 * Give these to an account, and say which ones are new. Somebody keeps what they have, also when the rule changes.
 * Whatever else can bring an achievement (a find, a finished picture) calls this inside its own transaction.
 */
export async function award(sql: ISql, account: number, ids: string[]) {
  const known = ids.filter(id => ACHIEVEMENTS.some(one => one.id === id))
  if (!known.length) return []
  const fresh = await sql<{ achievement: string }[]>`insert into achievements (account, achievement) select ${account}, id from unnest(${known}::text[]) as id on conflict do nothing returning achievement`
  return known.filter(id => fresh.some(({ achievement }) => achievement === id))
}

/** What a play that was just saved is good for, together with everything before it */
export const achieve: Step = async (sql, { account }) => {
  const achievements = await award(sql, account.id, reached(await pastOf(sql, account.id), games.length))
  return achievements.length ? { achievements } : undefined
}

export interface Shelf {
  /** Plays, different games and seconds, all together */
  plays: number
  games: number
  seconds: number
  /** When they got what they have */
  got: Record<string, number>
  /** How far they are with what takes more than one */
  have: Record<string, number>
  last: { game: string; kind: Kind; people: number; seconds: number; ended: Ending; place: number | null; places: number | null; score: number | null; sticks: number; at: number }[]
}
/** Everything for somebody's own page */
export async function shelfOf(sql: ISql, account: number): Promise<Shelf> {
  const past = await pastOf(sql, account), all = Object.values(past.games)
  const got = await sql<{ achievement: string; at: number }[]>`select achievement, (extract(epoch from got_at) * 1000)::float8 as at from achievements where account = ${account}`
  const last = await sql<Shelf['last']>`select game, kind, people, seconds, ended, place, places, score, sticks, (extract(epoch from ended_at) * 1000)::float8 as at from plays where account = ${account} order by ended_at desc limit 12`
  return {
    plays: all.reduce((sum, { plays }) => sum + plays, 0), games: all.length, seconds: all.reduce((sum, { seconds }) => sum + seconds, 0),
    got: Object.fromEntries(got.map(({ achievement, at }) => [achievement, at])),
    have: Object.fromEntries(ACHIEVEMENTS.flatMap(one => one.goal ? [[one.id, progress(one, past, games.length).have]] : [])),
    last: [...last]
  }
}
