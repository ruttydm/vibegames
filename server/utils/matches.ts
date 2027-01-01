import type { Matches, PublicMatch } from '../../app/utils/matches'

/** One public match: what it is called, and what the game needs to know. `size` counts everybody, the computer players too. */
export interface Offer { name: string; about: string; size: number; setup?: unknown }
export interface PublicGame { title: string; /** Most people */ seats: number; offer: (turn: number) => Offer }
/** The room behind a match. There is none until somebody comes in. */
export interface PublicRoom {
  code: string
  /** Real people who are in, and still playing once it is on */
  people: () => number
  begin: () => void
  over: () => boolean
  /** A newcomer can take a computer's place in the running game. */
  spot: () => boolean
}
export interface Match {
  id: number
  slug: string
  game: PublicGame
  offer: Offer
  /** When it starts */
  at: number
  /** When it was going to start */
  planned: number
  begun: boolean
  room?: PublicRoom
  timer?: unknown
}

/** Matches that wait for players. Few, so that people find each other. */
export const OPEN = 3
/** More only when people are in all of them */
const MOST = 6
/** Something starts this often, in milliseconds. */
export const GAP = 20000
/** Whoever comes in at the last moment still sees who is there. */
const LOOK = 5000
const LATEST = 10000

/**
 * Public matches that keep coming, a few games side by side. The clock starts them, nobody leads.
 * Nothing runs while nobody is in: a match without people makes way for the next one when somebody looks.
 */
export class PublicMatches {
  open: Match[] = []
  running: Match[] = []
  clock = { now: () => Date.now(), after: (ms: number, act: () => void): unknown => setTimeout(act, ms), stop: (timer: unknown) => clearTimeout(timer as never) }
  private ids = 1
  private turn: number
  private turns: Record<string, number> = {}

  constructor(readonly games: Record<string, PublicGame>, private random: () => number = Math.random) {
    this.turn = this.dice()
  }
  private dice() {
    return Math.floor(this.random() * 1000)
  }
  private joinable = (match: Match) => !match.room!.over() && match.room!.people() > 0 && match.room!.spot()

  private make(slug: string, at: number): Match {
    const game = this.games[slug]!, turn = this.turns[slug] = (this.turns[slug] ?? this.dice()) + 1
    return { id: this.ids++, slug, game, offer: game.offer(turn), at, planned: at, begun: false }
  }
  /** The next game that nobody can join yet */
  private next() {
    const slugs = Object.keys(this.games), busy = [...this.open, ...this.running.filter(this.joinable)].map(({ slug }) => slug)
    for (let i = 0; i < slugs.length; i++) {
      const slug = slugs[this.turn++ % slugs.length]!
      if (!busy.includes(slug)) return slug
    }
    return slugs[this.turn++ % slugs.length]!
  }

  /** Bring everything up to date. */
  look() {
    const now = this.clock.now()
    for (const match of [...this.open]) {
      if (match.at > now) continue
      if (match.room?.people()) this.begin(match)
      else this.open = this.open.filter(other => other !== match)
    }
    this.running = this.running.filter(({ room }) => !room!.over())
    while (this.open.length < OPEN) this.open.push(this.make(this.next(), Math.max(now, ...this.open.map(({ at }) => at)) + GAP))
  }
  private begin(match: Match) {
    if (match.begun) return
    this.clock.stop(match.timer)
    match.begun = true
    this.open = this.open.filter(other => other !== match)
    this.running.push(match)
    match.room!.begin()
  }

  /** Where somebody who wants this game goes: a match that waits, one that is on (unless they want a fresh one), or a new one. */
  seek(slug: string, fresh = false): Match | undefined {
    if (!Object.hasOwn(this.games, slug)) return
    this.look()
    const match = this.open.find(match => match.slug === slug && this.free(match)) ?? (fresh ? undefined : this.running.find(match => match.slug === slug && this.joinable(match)))
    if (match) return match
    // It takes the place of the last match that is still empty.
    const spare = this.open.findLast(({ room }) => !room?.people())
    if (!spare && this.open.length >= MOST) return
    const added = this.make(slug, this.clock.now() + GAP)
    this.open = [...this.open.filter(other => other !== spare), added].sort((a, b) => a.at - b.at)
    return added
  }
  private free = (match: Match) => (match.room?.people() ?? 0) < match.game.seats
  /** Somebody with a link to this very match may still come in. */
  takes(match: Match) {
    this.look()
    return match.begun ? this.joinable(match) : this.open.includes(match) && this.free(match)
  }

  /** Somebody came in. */
  arrived(match: Match) {
    if (match.begun) return
    if (!this.free(match)) return this.begin(match)
    const now = this.clock.now()
    // Nobody waits longer than this. The first one in brings a match forward that was still far away.
    if (match.room!.people() === 1 && match.at > now + GAP) {
      match.at = match.planned = now + GAP
      this.open.sort((a, b) => a.at - b.at)
    }
    match.at = Math.max(match.at, Math.min(now + LOOK, match.planned + LATEST))
    this.clock.stop(match.timer)
    match.timer = this.clock.after(Math.max(0, match.at - now), () => this.look())
  }
  /** Somebody left. Without people a match that waits has no room. */
  left(match: Match) {
    if (match.begun || match.room?.people()) return
    this.clock.stop(match.timer)
    match.room = undefined
    match.at = match.planned
  }

  /** What everybody may see: waiting people first, then games you can still get into, then whatever starts soonest. */
  board(): Matches {
    this.look()
    const now = this.clock.now(), rank = ({ begun, room }: Match) => begun ? 1 : room?.people() ? 0 : 2
    const matches = [...this.open, ...this.running.filter(this.joinable)].sort((a, b) => rank(a) - rank(b) || (a.begun ? b.at - a.at : a.at - b.at))
    return { games: Object.keys(this.games), matches: matches.map(({ id, slug, game, offer: { name, about, size }, at, begun, room }): PublicMatch => ({
      id, game: slug, title: game.title, name, about, people: room?.people() ?? 0, size, starts: begun ? null : Math.max(0, at - now)
    })) }
  }
}
