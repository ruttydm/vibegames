import type { Game } from '../catalog'
import type { Worn } from '../utils/levels'

/** Games whose rooms run in step: the server deals out seeds and orders, and every browser plays the same battle. */

/** What the host decides before a round; each game adds its own. */
export interface BattleSetup {
  bots: number
}

export interface RoomState<S extends BattleSetup = BattleSetup> {
  code: string
  you: number
  host: number
  people: { id: number; name: string; /** Only for who has an account */ worn?: Worn }[]
  /** TVs that show this room */
  screens: number
  running: boolean
  setup: S
  /** Only in a public match: what it is, its places, and the milliseconds until it starts. */
  open?: { name: string; about: string; size: number; starts: number }
}

export interface RoundStart<S extends BattleSetup = BattleSetup> {
  seed: number
  /** One per team: first the people, then the computer players. */
  names: string[]
  people: number
  setup: S
  /** Your team */
  team: number
  /** Shows the server that this team is yours when you come back */
  key: string
  /** The round is already on: what you missed comes next. */
  late?: boolean
  /** Only when you come in late, in a game that the server follows: everything as it is now, from `save()`. Begin from there and not from the seed. */
  state?: unknown
}

/**
 * The same battle on the server, for a game that can last for hours. Nobody has to play those hours again to come in, and the
 * server doesn't have to remember them: it hands out the battle as it is. It comes from the server and never from a browser,
 * so nobody can make one up.
 */
export interface Follower<O = unknown> {
  play: (beat: Beat<O>) => void
  /** Everything there is to know, as plain JSON. Whoever goes on from it gets exactly the same battle. */
  save: () => unknown
}

/** One tick, with the orders that came in before it. */
export interface Beat<O = unknown> {
  orders: [team: number, order: O][]
  /** Teams that change hands: to the computer while their player is away, and back. */
  hands?: [team: number, computer: boolean][]
}

/** What a returning player still has to play: this many beats, all empty but the ones listed by place. */
interface Missed<O = unknown> {
  beats: number
  log: [at: number, beat: Beat<O>][]
}

export type FromRoom<S extends BattleSetup = BattleSetup, O = unknown> =
  | { room: RoomState<S> }
  | { start: RoundStart<S> }
  | { beat: Beat<O> }
  | { missed: Missed<O> }
  /** A newcomer took this team over from the computer. */
  | { named: [team: number, name: string] }
  /** There is no room in public matches of this game; go to this one. */
  | { moved: string }
  | { error: string }

/** What the server has to know about a game. */
export interface BattleGame<S extends BattleSetup = BattleSetup, O = unknown> {
  title: string
  /** Room codes start with this */
  prefix: string
  /** Ticks per second */
  rate: number
  seats: number
  computers: string[]
  /** Pass on every order, not only the last one before a tick */
  every?: boolean
  /** For a game that takes a while to load: the first tick waits until every screen has called `ready()`, this many milliseconds at most. */
  waits?: number
  validSetup: (value: unknown) => S | null
  validOrder: (value: unknown) => value is O
  /** Only for long games: play along on the server. Costs the server a tick for every beat, so keep the engine quick. */
  follow?: (start: Omit<RoundStart<S>, 'team' | 'key'>) => Follower<O>
  /** A public match, a different one each turn. `size` counts everybody. */
  open: (turn: number) => { name: string; about: string; size: number; setup: S }
}

/** The next public match, as `/api/next` tells it. */
export interface NextBattle {
  game: string
  title: string
  name: string
  about: string
  people: number
  /** Milliseconds until it starts */
  starts: number | null
}

/** Facts that every battle room takes from the catalog. */
export const catalogRoom = (game: Game, title = game.title) => ({
  title,
  prefix: game.room!.prefix!,
  seats: game.maxPlayers
})

export const whole = (value: unknown, least: number, most: number): value is number =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most

/** People first, then the computer on the seats that are left. */
export const rollCall = (people: string[], bots: number, computers: string[]) => [...people, ...computers.slice(people.length, people.length + bots)]

/** The computer's teams for a newcomer: first on the side with the fewest people, so strangers meet each other. */
export function lonely(side: readonly number[], computer: readonly boolean[]) {
  const people = (on: number) => side.filter((other, team) => other === on && !computer[team]).length
  return side.map((_, team) => team).filter(team => computer[team]).sort((a, b) => people(side[a]!) - people(side[b]!) || a - b)
}
