import { bend, between, climb, CLOCK, coast, pass, shape, size, type State } from './orbit'
import { BODIES, worldAt, type Spot } from './worlds'

/** A path round the sun: this is where it was at time `t` on the clock. */
export interface Arc extends State { t: number }
export type Place = { spot: Spot } | { arc: Arc }
/** How a trip ends: brake with the engine or in the air, match something's speed, or fly straight through. */
export type End = 'brake' | 'air' | 'meet' | 'cross'

/** Lower than this and the sun has you. */
export const SCORCH = 15e3
/** Coming in faster than this, the air burns you up: km/s */
export const HOT = 2.2
/** How deep an air brake goes, in km under the top of the air */
const DIP = 30

export const along = (arc: Arc, t: number): State => coast(arc, (t - arc.t) * CLOCK)
export const placeAt = (place: Place, t: number): State => 'spot' in place ? worldAt(place.spot, t) : along(place.arc, t)

export interface Wish { from: Place; to: Place; leave: number; /** Seconds on the clock */ fly: number; end: End; /** Swing past this world on the way, after so many seconds */ via?: { spot: Spot; fly: number }; /** Heat shields */ shield?: boolean }
export interface Trip {
  legs: Arc[]
  /** When the next leg begins; one fewer than legs */
  turns: number[]
  /** km/s: to leave, at each swing, to stop */
  out: number
  turn: number
  stop: number
  total: number
  leave: number
  arrive: number
  /** When it has settled in its orbit */
  settled: number
  /** Speed on arrival, against what it meets */
  closing: number
}
export type Trouble = 'sun' | 'hot' | 'none'

/** What it costs to stop a pass over a world, by braking in its air first. */
export function airBrake(key: string, far: number) {
  const { mu, air, park } = BODIES[key]!, low = air! - DIP, a = (low + park) / 2
  const slow = Math.sqrt(mu * (2 / park - 1 / a))
  return { cost: Math.sqrt(mu / park) - slow, loop: Math.PI * Math.sqrt(a ** 3 / mu) / CLOCK, low, loses: Math.sqrt(far * far + 2 * mu / low) - Math.sqrt(mu * (2 / low - 1 / a)) }
}

/** What a swing past a world costs: nothing, if its pull bends the path far enough by itself. */
export function swing(key: string, ix: number, iy: number, ox: number, oy: number) {
  const { mu, radius, air } = BODIES[key]!, least = Math.max(radius * 1.08, (air ?? 0) + 20)
  const vi = size(ix, iy), vo = size(ox, oy), need = Math.acos(Math.max(-1, Math.min(1, (ix * ox + iy * oy) / (vi * vo || 1))))
  const most = bend(mu, least, vi) + bend(mu, least, vo)
  let r = least
  if (need < most) {
    // Fly higher, until it bends just enough.
    let high = BODIES[key]!.far
    for (let i = 0; i < 40; i++) {
      const mid = (r + high) / 2
      if (bend(mu, mid, vi) + bend(mu, mid, vo) > need) r = mid
      else high = mid
    }
  }
  const a = Math.sqrt(vi * vi + 2 * mu / r), b = Math.sqrt(vo * vo + 2 * mu / r)
  return { r, cost: Math.abs(a - b) + (need > most ? 2 * Math.min(a, b) * Math.sin((need - most) / 2) : 0) }
}

function leg(from: State, leave: number, to: State, fly: number) {
  const way = between(from.x, from.y, to.x, to.y, fly * CLOCK)
  if (!way) return undefined
  const arc: Arc = { t: leave, x: from.x, y: from.y, vx: way.vx, vy: way.vy }, { low, h } = shape(arc)
  if (h <= 0) return undefined
  // Only a path that really passes its lowest point can burn there.
  const rises = from.x * way.vx + from.y * way.vy < 0, falls = to.x * way.ux + to.y * way.uy > 0
  const wide = (from.x * to.y - from.y * to.x) < 0
  if (low < SCORCH && ((rises && falls) || (wide && (rises || falls)) || size(from.x, from.y) < SCORCH)) return 'sun' as const
  return { arc, ux: way.ux - to.vx, uy: way.uy - to.vy }
}

/** Work a trip out. The phone does it to show the price and the server does it again before it believes it. */
export function trip(wish: Wish): Trip | Trouble {
  const { from, to, leave, fly, end, via } = wish, arrive = leave + fly
  const a = placeAt(from, leave), b = placeAt(to, arrive)
  const start = (arc: Arc) => {
    const far = size(arc.vx - a.vx, arc.vy - a.vy)
    if (!('spot' in from)) return far
    const body = BODIES[from.spot.key]!
    return climb(body.mu, body.park, far)
  }
  const legs: Arc[] = [], turns: number[] = []
  let turn = 0, last
  if (via && via.fly > 4 && via.fly < fly - 4) {
    const when = leave + via.fly, c = worldAt(via.spot, when)
    const one = leg(a, leave, c, via.fly), two = leg(c, when, b, fly - via.fly)
    if (one === 'sun' || two === 'sun') return 'sun'
    if (!one || !two) return 'none'
    turn = swing(via.spot.key, one.ux, one.uy, two.arc.vx - c.vx, two.arc.vy - c.vy).cost
    legs.push(one.arc, two.arc)
    turns.push(when)
    last = two
  } else {
    const one = leg(a, leave, b, fly)
    if (one === 'sun') return 'sun'
    if (!one) return 'none'
    legs.push(one.arc)
    last = one
  }
  const closing = size(last.ux, last.uy), out = start(legs[0]!)
  let stop = 0, settled = arrive
  if (end === 'meet') stop = closing
  else if (end !== 'cross' && 'spot' in to) {
    const body = BODIES[to.spot.key]!
    if (end === 'air' && body.air) {
      if (closing > HOT && !wish.shield) return 'hot'
      const brake = airBrake(body.key, closing)
      stop = brake.cost
      settled += brake.loop
    } else stop = climb(body.mu, body.park, closing)
  }
  return { legs, turns, out, turn, stop, total: out + turn + stop, leave, arrive, settled, closing }
}

/** Flight times worth trying between two places, in seconds on the clock */
export function span(from: Place, to: Place, t: number): [number, number] {
  const a = placeAt(from, t), b = placeAt(to, t), r = (size(a.x, a.y) + size(b.x, b.y)) / 2
  const half = Math.PI * Math.sqrt(r ** 3 / 1.83e6) / CLOCK
  return [half * 0.16, half * 1.55]
}

export interface Option { leave: number; fly: number; total: number; trip: Trip }
/** Every flight time that works for one moment of leaving */
export function column(wish: Omit<Wish, 'leave' | 'fly'>, leave: number, tries = 26, range = span(wish.from, wish.to, leave)): Option[] {
  const list: Option[] = []
  for (let i = 0; i < tries; i++) {
    const fly = range[0] + (range[1] - range[0]) * (i / (tries - 1)) ** 1.25, found = trip({ ...wish, leave, fly })
    if (typeof found === 'object') list.push({ leave, fly, total: found.total, trip: found })
  }
  return list
}
/** The cheapest way, or the quickest that stays under `budget` */
export function best(options: Option[], budget: number, quick = false) {
  let pick: Option | undefined
  for (const option of options) {
    if (option.total > budget) continue
    if (!pick || (quick ? option.leave + option.fly < pick.leave + pick.fly : option.total < pick.total)) pick = option
  }
  return pick
}

/** The cheapest way past another world. Two tables of legs, and then every pair that fits. */
export function detour(wish: Omit<Wish, 'leave' | 'fly' | 'via'>, spot: Spot, leaves: number[], budget = Infinity): { leave: number; fly: number; via: { spot: Spot; fly: number }; total: number } | undefined {
  const first = span(wish.from, { spot }, leaves[0]!), then = span({ spot }, wish.to, leaves[0]!), N = 15
  let found: { leave: number; fly: number; via: { spot: Spot; fly: number }; total: number } | undefined
  for (const leave of leaves) {
    for (let i = 0; i < N; i++) {
      const one = first[0] + (first[1] - first[0]) * i / (N - 1)
      for (let j = 0; j < N; j++) {
        const fly = one + then[0] + (then[1] - then[0]) * j / (N - 1), way = trip({ ...wish, leave, fly, via: { spot, fly: one } })
        if (typeof way === 'object' && way.total < (found?.total ?? budget)) found = { leave, fly, via: { spot, fly: one }, total: way.total }
      }
    }
  }
  return found
}

/** What a fleet in orbit can do to one that comes in: burn so the two cross at speed. Times count from the arrival. */
export interface Strike { burn: number; meet: number; cost: number; closing: number; path: State }
export function strike(key: string, ix: number, iy: number, angle: number, /** Not sooner than this */ first = -Infinity): Strike | undefined {
  const { mu, park, radius } = BODIES[key]!, top = Math.sqrt(mu / park ** 3) * CLOCK
  const enemy = pass(mu, park, ix, iy, false)
  let found: Strike | undefined
  for (const meet of [-3, -2.2, -1.5, -0.8]) {
    const e = coast(enemy, meet * CLOCK, mu)
    for (let burn = meet - 5; burn < meet - 0.7; burn += 0.6) {
      if (burn < first) continue
      const a = angle + top * burn, v = Math.sqrt(mu / park), x = park * Math.cos(a), y = park * Math.sin(a), vx = -Math.sin(a) * v, vy = Math.cos(a) * v
      const way = between(x, y, e.x, e.y, (meet - burn) * CLOCK, mu)
      if (!way) continue
      const path = { x, y, vx: way.vx, vy: way.vy }, { low, h } = shape(path, mu)
      if (h <= 0 || low < radius * 1.1) continue
      const push = size(way.vx - vx, way.vy - vy), closing = size(way.ux - e.vx, way.uy - e.vy)
      // There and back again
      if (push < 1.1 && (!found || closing - push > found.closing - found.cost / 2)) found = { burn, meet, cost: push * 2, closing, path }
    }
  }
  return found
}

/** When a coasting thing next comes this close to a world: [when, which]. */
export function nextHit(arc: Arc, spots: Spot[], near: (key: string) => number, from: number, until: number, skip?: { key: string; until: number }) {
  const STEP = 2
  let a = along(arc, from), then = spots.map(spot => worldAt(spot, from))
  for (let t = from; t < until; t += STEP) {
    const b = along(arc, t + STEP), now = spots.map(spot => worldAt(spot, t + STEP))
    let first: { t: number; key: string } | undefined
    for (let i = 0; i < spots.length; i++) {
      const { key } = spots[i]!
      if (skip?.key === key && t < skip.until) continue
      const r = near(key), x = a.x - then[i]!.x, y = a.y - then[i]!.y, dx = b.x - now[i]!.x - x, dy = b.y - now[i]!.y - y
      const k = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)))
      if (size(x + dx * k, y + dy * k) < r && (!first || t + k * STEP < first.t)) first = { t: t + k * STEP, key }
    }
    if (first) return first
    a = b
    then = now
  }
  return undefined
}

/** The smallest push that makes a rock miss a world, as a new path from time `t` on. */
export function aside(arc: Arc, spot: Spot, hit: number, t: number, near: number): { arc: Arc; push: number } | undefined {
  const s = along(arc, t), w = worldAt(spot, hit), left = (hit - t) * CLOCK
  if (left < 300) return undefined
  let found: { arc: Arc; push: number } | undefined
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, c = Math.cos(a), d = Math.sin(a)
    const misses = (push: number) => {
      const e = coast({ ...s, vx: s.vx + c * push, vy: s.vy + d * push }, left), x = e.x - w.x, y = e.y - w.y, vx = e.vx - w.vx, vy = e.vy - w.vy
      return Math.abs(x * vy - y * vx) / size(vx, vy) > near * 1.2
    }
    let low = 0, high = found?.push ?? 3
    if (!misses(high)) continue
    for (let k = 0; k < 12; k++) {
      const mid = (low + high) / 2
      if (misses(mid)) high = mid
      else low = mid
    }
    if (!found || high < found.push) found = { push: high, arc: { ...s, t, vx: s.vx + c * high, vy: s.vy + d * high } }
  }
  return found
}
