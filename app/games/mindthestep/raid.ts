import { back, BASKET, dirTo, DOOR, doorBetween, DOORS, height, LINKS, LOOT, outside, spot, stairs, STEPS, tile, W, H, blocked, walk, WAYS, wayOut, type Dir } from './house'
import { DIZZY, KINDS, LATE, LEAP, LOOKS, NERVE, STUCK, SWING, type Kind, type Trap } from './traps'

/** What one burglar means to do: every tile from a doorstep on (twice the same one is waiting), and which of those steps to look at first. */
export interface Route { way: number[]; looks: number[] }
export type Plan = [Route, Route]
export type Who = 0 | 1

export type Act =
  | { who: Who; act: 'walk'; from: number; to: number; chute?: boolean }
  | { who: Who; act: 'wait' | 'dizzy' | 'stuck' }
  | { who: Who; act: 'look'; at: number; found?: Kind }
/** Everything that happens, in order. The screens play this as a film. */
export type Cue =
  | { cue: 'beat'; beat: number; acts: Act[] }
  | { cue: 'spring'; who: Who; kind: Kind; at: number; dir: Dir; bumps: number; links: number }
  | { cue: 'slide'; who: Who; dir: Dir; path: number[]; how: 'slide' | 'roll' | 'thrown' | 'pushed'; links: number }
  | { cue: 'fly'; who: Who; from: number; to: number; dir: Dir; bumps: number; links: number }
  | { cue: 'crash'; who: Who; at: number; dir: Dir; bumps: number; links: number }
  | { cue: 'tumble'; who: Who; at: number; bumps: number; links: number }
  | { cue: 'chute'; who: Who; from: number; to: number; links: number }
  | { cue: 'bowl'; who: Who; into: Who; at: number; hit: number; dir: Dir; bumps: number; links: number }
  | { cue: 'rest'; who: Who; links: number }
  | { cue: 'grab'; who: Who; loot: number; at: number }
  | { cue: 'help'; who: Who; other: Who }
  | { cue: 'out'; who: Who; at: number; loot: number[] }
  | { cue: 'home'; who: Who; at: number; loot: number[] }
  | { cue: 'hurry'; who: Who }
  | { cue: 'late'; who: Who[]; loot: number[] }

export interface Result {
  cues: Cue[]
  /** What the loot that got out is worth */
  worth: number
  /** Which pieces that was */
  got: number[]
  bumps: [number, number]
  /** The longest chain, in links */
  chain: number
  out: [boolean, boolean]
  beats: number
}

/** The whole way of a burglar: what was drawn, and then the shortest way out. */
export function whole(way: readonly number[]): number[] {
  return way.length > 1 && !outside(way.at(-1)!) ? [...way, ...wayOut(way.at(-1)!)] : [...way]
}
/** Steps a route takes: one for every tile, and one for every look. */
export const long = ({ way, looks }: Route) => Math.max(0, whole(way).length - 1) + looks.length

/** A plan as a browser sent it, or nothing when it can't be done. Somebody may stay at home with an empty way. */
export function readPlan(data: unknown): Plan | undefined {
  if (!Array.isArray(data) || data.length !== 2) return
  const plan = data.map((one): Route | undefined => {
    const { way, looks } = (one ?? {}) as Partial<Route>
    if (!Array.isArray(way) || !Array.isArray(looks) || way.length > LATE + 1 || looks.length > LOOKS) return
    if (!way.length) return looks.length ? undefined : { way: [], looks: [] }
    if (!WAYS.some(({ step }) => step === way[0]) || way.some((at, i) => i && at !== way[i - 1] && (!Number.isInteger(at) || dirTo(way[i - 1]!, at) < 0))) return
    // Outside is where it begins and ends.
    if (way.some((at, i) => i && i < way.length - 1 && outside(at) && at !== way[0])) return
    const all = whole(way)
    if (new Set(looks).size !== looks.length || looks.some(i => !Number.isInteger(i) || i < 1 || i >= all.length || outside(all[i]!) || all[i] === all[i - 1])) return
    const route = { way: [...way], looks: [...looks].sort((a, b) => a - b) }
    return long(route) <= LATE ? route : undefined
  })
  return plan[0] && plan[1] ? plan as Plan : undefined
}

interface Burglar {
  who: Who
  at: number
  way: number[]
  looks: Set<number>
  /** How far along the way, and a detour back to it */
  k: number
  detour?: { path: number[]; join: number }
  bumps: number
  dizzy: number
  stuck: number
  state: 'in' | 'out' | 'home' | 'away'
  loot: number[]
  hurry: boolean
}

/** One night in one house. The same traps and the same plan always give the same night, on the server and on every screen. */
export class Raid {
  cues: Cue[] = []
  burglars: [Burglar, Burglar]
  private traps: Map<number, Trap>
  /** Where each piece of loot stands; gone when somebody has it */
  private stands = new Map<number, number>()
  private chain = 0
  private beats = 0

  constructor(traps: readonly Trap[], plan: Plan, loot: readonly number[]) {
    this.traps = new Map(traps.map(trap => [trap.at, trap]))
    loot.forEach((at, i) => this.stands.set(i, at))
    this.burglars = plan.map(({ way, looks }, who): Burglar => ({
      who: who as Who, at: way[0] ?? WAYS[0].step, way: whole(way), looks: new Set(looks), k: 0, bumps: 0, dizzy: 0, stuck: 0, state: way.length > 1 ? 'in' : 'away', loot: [], hurry: false
    })) as [Burglar, Burglar]
  }

  private other = (one: Burglar) => this.burglars[1 - one.who]!
  private near = (a: Burglar, b: Burglar) => a.at === b.at || LINKS[a.at]!.some(link => link?.to === b.at && !link.chute)

  private grab(one: Burglar, reach = false) {
    if (one.state !== 'in') return
    for (const [piece, at] of this.stands) {
      if (at !== one.at && !(reach && LINKS[one.at]!.some(link => link?.to === at && !link.chute) && this.dropped.has(piece))) continue
      this.stands.delete(piece)
      one.loot.push(piece)
      this.cues.push({ cue: 'grab', who: one.who, loot: piece, at })
    }
  }
  /** Loot that lies where somebody gave up: a partner who comes past takes it along. */
  private dropped = new Set<number>()
  private drop(one: Burglar) {
    for (const piece of one.loot) {
      this.stands.set(piece, one.at)
      this.dropped.add(piece)
    }
    const { loot } = one
    one.loot = []
    return loot
  }

  /** Back to the way he had in mind, but never past loot he still wants. */
  private find(one: Burglar): number | undefined {
    const { way } = one
    if (one.hurry) return walk(one.at, outside)?.[0]
    if (way[one.k] === one.at && !one.detour) return way[one.k + 1]
    if (!one.detour) {
      const last = way.findIndex((at, i) => i > one.k && [...this.stands].some(([piece, stands]) => stands === at && !this.dropped.has(piece))), end = last < 0 ? way.length - 1 : last
      let best: { path: number[]; join: number } | undefined
      for (let join = end; join >= Math.min(one.k, end); join--) {
        const path = walk(one.at, at => at === way[join])
        if (path && (!best || path.length < best.path.length)) best = { path, join }
      }
      one.detour = best ?? { path: wayOut(one.at), join: way.length - 1 }
      if (!one.detour.path.length) {
        one.k = one.detour.join
        one.detour = undefined
        return way[one.k + 1]
      }
    }
    return one.detour.path[0]
  }
  /** Steps he still has to go */
  private left(one: Burglar) {
    this.find(one)
    return one.detour ? one.detour.path.length + one.way.length - 1 - one.detour.join : one.way.length - 1 - one.k
  }

  private hurt(one: Burglar, bumps: number) {
    one.bumps += bumps
    return bumps
  }

  /** A hand on a hot doorknob, and a hop back */
  private burn(one: Burglar, door: number, dir: Dir) {
    this.cues.push({ cue: 'spring', who: one.who, kind: 'knob', at: door, dir, bumps: this.hurt(one, KINDS.knob.bumps), links: 1 })
    this.tumble(one, back(dir), { dir: back(dir), left: 1, how: 'thrown' }, 1)
  }

  /** From this tile on, somebody is no longer in charge of his own feet. Every link of a chain is one cue. */
  private tumble(first: Burglar, dir: Dir, start: { dir: Dir; left: number; how: 'thrown' } | undefined, links: number) {
    let one = first, move: { dir: Dir; left: number; how: 'slide' | 'roll' | 'thrown' | 'pushed' } | undefined = start
    let path: number[] = []
    const hit = new Set<Burglar>([one])
    const slid = () => {
      if (path.length > 1) this.cues.push({ cue: 'slide', who: one.who, dir: move!.dir, path, how: move!.how, links })
      path = [one.at]
    }
    path = [one.at]
    for (;;) {
      // On a doorstep there is room enough to hop.
      if (outside(one.at)) break
      const trap = this.traps.get(one.at)
      if (trap) {
        slid()
        this.traps.delete(one.at)
        const { kind } = trap, steep = stairs(one.at)
        if (kind !== 'duck') links++
        this.cues.push({ cue: 'spring', who: one.who, kind, at: one.at, dir, bumps: kind === 'spring' ? 0 : this.hurt(one, KINDS[kind].bumps), links })
        // On the stairs everything goes down.
        if (kind === 'marbles') move = { dir: steep ? 1 : dir, left: Infinity, how: 'slide' }
        else if (kind === 'board') move = { dir: steep ? 1 : trap.dir!, left: Infinity, how: 'roll' }
        else if (kind === 'paint') move = { dir: steep ? 1 : back(dir), left: SWING, how: 'thrown' }
        else if (kind === 'iron' || (kind === 'duck' && move && move.left <= 0)) move = undefined
        else if (kind === 'honey') {
          one.stuck = STUCK
          move = undefined
        } else if (kind === 'spring') {
          const from = one.at, to = leap(from, dir)
          one.at = to
          links++
          this.cues.push({ cue: 'fly', who: one.who, from, to, dir, bumps: this.hurt(one, height(to) < height(from) && !stairs(from) ? 2 : 1), links })
          this.grab(one)
          path = [one.at]
          move = undefined
          if (this.traps.has(one.at)) continue
          if (stairs(one.at)) move = { dir: 1, left: Infinity, how: 'slide' }
        }
        if (move) dir = move.dir
      }
      if (!move) break
      const link = LINKS[one.at]![move.dir], other = this.other(one)
      if (!link || height(link.to) > height(one.at) || (stairs(one.at) && move.dir !== 1)) {
        slid()
        links++
        this.cues.push({ cue: 'crash', who: one.who, at: one.at, dir: move.dir, bumps: this.hurt(one, 1), links })
        break
      }
      if (other.at === link.to && !link.chute && !outside(link.to) && (other.state === 'in' || other.state === 'out')) {
        slid()
        links++
        this.hurt(other, 1)
        this.cues.push({ cue: 'bowl', who: one.who, into: other.who, at: one.at, hit: link.to, dir: move.dir, bumps: this.hurt(one, 1), links })
        // He takes over the slide, like a billiard ball.
        move = { ...move, how: 'pushed' }
        other.stuck = other.dizzy = 0
        one = other
        hit.add(one)
        path = [one.at]
        continue
      }
      if (link.chute) {
        slid()
        links++
        this.cues.push({ cue: 'chute', who: one.who, from: one.at, to: BASKET, links })
        one.at = BASKET
        path = [one.at]
        dir = 1
        move = undefined
        if (this.traps.has(one.at)) continue
        break
      }
      one.at = link.to
      path.push(one.at)
      if (outside(one.at)) {
        slid()
        // Out of the window is a storey down.
        if (height(one.at)) {
          links++
          this.cues.push({ cue: 'tumble', who: one.who, at: one.at, bumps: this.hurt(one, 1), links })
        }
        break
      }
      const took = [...this.stands.values()].includes(one.at)
      if (took && one.state === 'in') {
        slid()
        this.grab(one)
      }
      if (stairs(one.at)) move = { ...move, dir: 1, left: Infinity }
      else if (stairs(tile(one.at % W, Math.floor(one.at / W) - 1)) && move.dir === 1) {
        slid()
        links++
        this.cues.push({ cue: 'tumble', who: one.who, at: one.at, bumps: this.hurt(one, 1), links })
      }
      move.left--
      if (move.left <= 0 && !this.traps.has(one.at)) {
        slid()
        break
      }
    }
    this.chain = Math.max(this.chain, links)
    if (!links) return
    this.cues.push({ cue: 'rest', who: one.who, links })
    for (const body of hit) {
      body.detour = undefined
      if (body.state !== 'in') continue
      if (body.bumps >= NERVE) {
        body.state = 'out'
        body.stuck = body.dizzy = 0
        this.cues.push({ cue: 'out', who: body.who, at: body.at, loot: this.drop(body) })
      } else if (!body.stuck) body.dizzy = DIZZY
    }
  }

  private arrive(one: Burglar, dir: Dir) {
    this.grab(one, true)
    if (this.traps.has(one.at)) this.tumble(one, dir, undefined, 0)
  }
  private home(one: Burglar) {
    if (one.state !== 'in' || !outside(one.at) || one.dizzy || (!one.hurry && this.wants(one))) return
    one.state = 'home'
    this.cues.push({ cue: 'home', who: one.who, at: one.at, loot: [...one.loot] })
  }
  /** Is there still loot on the rest of his way? */
  private wants = (one: Burglar) => one.way.some((at, i) => i > one.k && [...this.stands.values()].includes(at))

  private beat() {
    const acts: Act[] = [], after: (() => void)[] = []
    this.beats++
    for (const one of this.burglars) {
      if (one.state !== 'in') continue
      const { who } = one, other = this.other(one)
      if (one.stuck || one.dizzy) {
        // A partner who is near pulls him up.
        if (other.state === 'in' && !other.stuck && !other.dizzy && this.near(other, one)) {
          one.stuck = one.dizzy = 0
          after.push(() => this.cues.push({ cue: 'help', who: other.who, other: who }))
        } else {
          acts.push({ who, act: one.stuck ? 'stuck' : 'dizzy' })
          if (one.stuck) one.stuck--
          else one.dizzy--
        }
        if (!one.stuck && !one.dizzy) after.push(() => this.home(one))
        continue
      }
      if (!one.hurry && this.left(one) > LATE - this.beats + 1) {
        one.hurry = true
        one.detour = undefined
        after.push(() => this.cues.push({ cue: 'hurry', who }))
      }
      const next = this.find(one)
      if (next === undefined) {
        after.push(() => this.home(one))
        continue
      }
      if (next === one.at) {
        one.k++
        acts.push({ who, act: 'wait' })
        continue
      }
      const door = doorBetween(one.at, next), step = one.k + 1
      if (!one.detour && !one.hurry && one.looks.has(step)) {
        one.looks.delete(step)
        // He checks the door and what is behind it.
        const found = [door, next].flatMap(at => at !== undefined && this.traps.has(at) ? [this.traps.get(at)!] : [])
        for (const trap of found) this.traps.delete(trap.at)
        acts.push({ who, act: 'look', at: next, found: found[0]?.kind })
        continue
      }
      const dir = dirTo(one.at, next) as Dir
      if (door !== undefined && this.traps.has(door)) {
        // Used up, so the other one can open it in the same moment.
        this.traps.delete(door)
        acts.push({ who, act: 'wait' })
        after.push(() => this.burn(one, door, dir))
        continue
      }
      acts.push({ who, act: 'walk', from: one.at, to: next, chute: LINKS[one.at]![dir]!.chute })
      one.at = next
      if (one.detour) {
        one.detour.path.shift()
        if (!one.detour.path.length) {
          one.k = one.detour.join
          one.detour = undefined
        }
      } else one.k++
      after.push(() => {
        // Somebody may have knocked him over in the same moment.
        if (one.at !== next || one.state !== 'in') return
        if (!outside(next)) this.arrive(one, dir)
        this.home(one)
      })
    }
    this.cues.push({ cue: 'beat', beat: this.beats, acts })
    for (const then of after) then()
  }

  run(): Result {
    while (this.beats < LATE && this.burglars.some(({ state }) => state === 'in')) this.beat()
    const caught = this.burglars.filter(({ state }) => state === 'in')
    if (caught.length) this.cues.push({ cue: 'late', who: caught.map(({ who }) => who), loot: caught.flatMap(({ loot }) => loot) })
    const got = this.burglars.flatMap(({ state, loot }) => state === 'home' ? loot : []).sort()
    return {
      cues: this.cues, got, worth: got.reduce((sum, piece) => sum + LOOT[piece]!.worth, 0),
      bumps: this.burglars.map(({ bumps }) => bumps) as [number, number], chain: this.chain, out: this.burglars.map(({ state }) => state === 'out') as [boolean, boolean], beats: this.beats
    }
  }

  /** What happens to somebody who steps here from that side: for the kid who wants to know before it gets dark. */
  static test(traps: readonly Trap[], at: number, dir: Dir, loot: readonly number[]) {
    const raid = new Raid(traps, [{ way: [], looks: [] }, { way: [], looks: [] }], loot), [one] = raid.burglars
    one.state = 'in'
    const door = DOORS[at - DOOR]
    const from = door ? dirTo(door.a, door.b) === dir ? door.a : door.b : LINKS[at]![back(dir)]?.to
    one.at = door ? from! : at
    if (door) {
      raid.traps.delete(at)
      raid.burn(one, at, dir)
    }
    else raid.tumble(one, dir, undefined, 0)
    return { cues: raid.cues, bumps: one.bumps, /** The tile he came from */ from }
  }
}

/** Where the bed spring throws somebody: the farthest free tile, and never up a floor or out of the house. */
export function leap(from: number, dir: Dir) {
  const [x, y] = spot(from), [dx, dy] = STEPS[dir]!
  for (let far = LEAP; far > 0; far--) {
    const to = tile(x + dx * far, y + dy * far)
    if (x + dx * far < 0 || x + dx * far >= W || y + dy * far < 0 || y + dy * far >= H || blocked(to) || height(to) > height(from)) continue
    return to
  }
  return from
}

export const raid = (traps: readonly Trap[], plan: Plan, loot: readonly number[]) => new Raid(traps, plan, loot).run()
