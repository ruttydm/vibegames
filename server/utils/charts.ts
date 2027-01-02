import { GAMES, gameBySlug } from '../../app/catalog'
import { chartsOf, NO_CHARTS, scores, type Plays, type Stars } from '../../app/catalog/charts'
import { database, type Database } from './database'
import { Limit } from './ratings'

/** The first time in this browser, back on another day, or once more today */
const VISITS = ['first', 'back', 'again'] as const
export interface Visit { game: string; visit: typeof VISITS[number] }
/** Only what we know and expect; anything else in the message is left behind. */
export function readVisit(data: unknown): Visit | undefined {
  const { game, visit } = (data ?? {}) as Record<string, unknown>
  if (typeof game === 'string' && gameBySlug(game) && VISITS.includes(visit as Visit['visit'])) return { game, visit: visit as Visit['visit'] }
}

/** From every game's ratings to how often it is drawn, next to a game without any. One star more is twice as often, within limits. */
export function weigh(rows: Stars[]) {
  const { mean, of } = scores(rows)
  return new Map([...of].map(([game, score]) => [game, Math.min(3, Math.max(1 / 3, 2 ** (score - mean)))]))
}

/**
 * How every game does: its stars and how much it is played. It works with what it knows and never waits; without a database
 * every game is the same. A play is counted as a number per game and day, so nothing says who it was.
 */
export class GameCharts {
  /** For everybody to see */
  board = NO_CHARTS
  private weights = new Map<string, number>()
  private next = 0
  constructor(private database: Pick<Database, 'ask'>) {}
  /** How often a random pick draws it. Not for players to see. */
  of(game: string) {
    return this.weights.get(game) ?? 1
  }
  /** Ask the database again, at most every ten minutes. */
  async look(now = Date.now()) {
    if (now < this.next) return
    this.next = now + 10 * 60000
    const rows = await this.database.ask(sql => Promise.all([
      sql<Stars[]>`select game, sum(stars)::int as stars, count(*)::int as ratings from ratings group by game`,
      sql<Plays[]>`select game, sum(plays)::int as plays, sum(back)::int as back from tally where day > current_date - 30 group by game`
    ]))
    // It wasn't there. That costs nothing to find out, so try again the next time.
    if (!rows) return void (this.next = 0)
    this.weights = weigh(rows[0])
    this.board = chartsOf(GAMES, rows[0], rows[1])
  }
  async count({ game, visit }: Visit) {
    return !!await this.database.ask(sql => sql`
      insert into tally (game, plays, first, back) values (${game}, 1, ${visit === 'first' ? 1 : 0}, ${visit === 'back' ? 1 : 0})
      on conflict (game, day) do update set plays = tally.plays + 1, first = tally.first + excluded.first, back = tally.back + excluded.back`)
  }
}

export const charts = new GameCharts(database)
/** A house full of people behind one address plays a lot of games in an evening. */
export const visitLimit = new Limit(120, 20000, 10 * 60000)
