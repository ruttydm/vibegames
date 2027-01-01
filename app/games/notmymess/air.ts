import { KINDS, type Kind } from './junk'

/** The street is 16 wide. y = 0 is the pavement, and below it the shafts run to the bottom of the TV, where the phones begin. */
export const WIDE = 16
export const DEEP = 1.6
export const HIGH = 8.4
export const GRAVITY = 26
export const TRUCK_TOP = 2.5
const EDGE = 0.45
const HOP = 7

/** One smooth piece of a flight. Times are in milliseconds, the rest in street units and seconds. */
export interface Leg { at: number; ms: number; x: number; y: number; vx: number; vy: number; g: number }
export interface Truck { at: number; ms: number; right: boolean }

/** How wide a shaft is. On the phone that same width fills the screen, so junk keeps its size against it. */
export const shaft = (rooms: number) => Math.min(WIDE / rooms * 0.86, 3.4)
export const middle = (seat: number, rooms: number) => (seat + 0.5) * WIDE / rooms
export const seatAt = (x: number, rooms: number) => Math.min(rooms - 1, Math.max(0, Math.floor(x / (WIDE / rooms))))

export function truckX({ at, ms, right }: Truck, now: number) {
  const part = (now - at) / ms
  return -3 + (right ? part : 1 - part) * (WIDE + 6)
}

/** Where a flight is now; it waits at its ends. */
export function along(legs: Leg[], now: number) {
  const leg = legs.findLast(({ at }) => at <= now) ?? legs[0]!
  const t = Math.min(Math.max(now - leg.at, 0), leg.ms) / 1000
  return { x: leg.x + leg.vx * t, y: leg.y + leg.vy * t - leg.g * t * t / 2, vx: leg.vx, vy: leg.vy - leg.g * t }
}

/** A flick on the glass becomes a throw in the street: the same angle, and a speed that stays on the screen. */
export function launch(vx: number, vy: number) {
  const up = Math.min(21.5, Math.max(14.5, 9.5 + Math.max(vy, 0) * 2))
  const slope = Math.max(-1.3, Math.min(1.3, vx / Math.max(vy, 0.5)))
  return { vx: slope * up, vy: up }
}
/** Seconds from the bottom of a shaft until it comes down on the pavement */
export const hang = (vy: number) => (vy + Math.sqrt(vy * vy - 2 * GRAVITY * DEEP)) / GRAVITY

interface Landing { legs: Leg[]; seat: number; /** Where it enters the room, 0 to 1 */ x: number; binned: boolean }

/** From the pavement into the nearest shaft, with a hop when it lands next to it */
function drop(legs: Leg[], at: number, x: number, vy: number, rooms: number, r: number, nudge: number): Landing {
  const seat = seatAt(x, rooms), half = shaft(rooms) / 2 - r, centre = middle(seat, rooms)
  if (Math.abs(x - centre) > half) {
    const s = 2 * HOP / GRAVITY, to = centre + nudge * half * 0.6
    legs.push({ at, ms: s * 1000, x, y: 0, vx: (to - x) / s, vy: HOP, g: GRAVITY })
    at += s * 1000
    x = to
    vy = -HOP
  }
  const s = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * DEEP)) / GRAVITY
  legs.push({ at, ms: s * 1000, x, y: 0, vx: 0, vy, g: GRAVITY })
  return { legs, seat, x: 0.5 + (x - centre) / shaft(rooms), binned: false }
}

/** Follow a throw from the bottom of a shaft, off the walls, into a room or into the truck. */
export function toss(at: number, x: number, vx: number, vy: number, rooms: number, kind: Kind, nudge: number, truck?: Truck): Landing {
  const legs: Leg[] = [], r = KINDS[kind].r * shaft(rooms), total = hang(vy)
  let t = 0, y = -DEEP
  while (t < total) {
    const wall = vx > 0 ? WIDE - EDGE : EDGE, s = Math.min(vx ? Math.max((wall - x) / vx, 0) : Infinity, total - t)
    const leg: Leg = { at: at + t * 1000, ms: s * 1000, x, y, vx, vy, g: GRAVITY }
    legs.push(leg)
    if (truck && vy * vy > 2 * GRAVITY * (TRUCK_TOP - y)) {
      const high = (vy + Math.sqrt(vy * vy - 2 * GRAVITY * (TRUCK_TOP - y))) / GRAVITY
      if (high <= s && high > 0 && Math.abs(x + vx * high - truckX(truck, leg.at + high * 1000)) < 1.55) {
        leg.ms = high * 1000
        return { legs, seat: -1, x: 0.5, binned: true }
      }
    }
    x += vx * s
    y += vy * s - GRAVITY * s * s / 2
    vy -= GRAVITY * s
    vx = -vx * 0.8
    t += s
  }
  return drop(legs, at + total * 1000, x, vy, rooms, r, nudge)
}

/** Out of the sky, straight above a room */
export function fall(at: number, seat: number, rooms: number, offset: number): Landing {
  const x = middle(seat, rooms) + offset * shaft(rooms) * 0.3, vy = -2, s = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * (HIGH + 1))) / GRAVITY
  return drop([{ at, ms: s * 1000, x, y: HIGH + 1, vx: 0, vy, g: GRAVITY }], at + s * 1000, x, vy - GRAVITY * s, rooms, 0, 0)
}

/** A cat jumps out, walks along the pavement and lets itself in next door. */
export function stroll(at: number, from: number, to: number, rooms: number): Landing {
  const way = to > from ? 1 : -1, half = shaft(rooms) / 2, start = middle(from, rooms) + way * (half + 0.3), end = middle(to, rooms) - way * (half + 0.3)
  const up = 14, rise = (up + Math.sqrt(up * up - 2 * GRAVITY * DEEP)) / GRAVITY, walk = Math.abs(end - start) / 4.5, hop = 2 * HOP / GRAVITY
  const a = middle(from, rooms), b = middle(to, rooms), t1 = at + rise * 1000, t2 = t1 + walk * 1000, t3 = t2 + hop * 1000
  return drop([
    { at, ms: rise * 1000, x: a, y: -DEEP, vx: (start - a) / rise, vy: up, g: GRAVITY },
    { at: t1, ms: walk * 1000, x: start, y: 0, vx: (end - start) / walk, vy: 0, g: 0 },
    { at: t2, ms: hop * 1000, x: end, y: 0, vx: (b - end) / hop, vy: HOP, g: GRAVITY }
  ], t3, b, -HOP, rooms, 0, 0)
}

/** A balloon takes its time. */
export function drift(at: number, x: number, to: number, rooms: number): Landing {
  const top = 5.5, up = (top + DEEP) / 4.2, over = Math.max(0.6, Math.abs(middle(to, rooms) - x) / 4), down = (top + DEEP) / 3.6, b = middle(to, rooms)
  return {
    legs: [
      { at, ms: up * 1000, x, y: -DEEP, vx: 0, vy: 4.2, g: 0 },
      { at: at + up * 1000, ms: over * 1000, x, y: top, vx: (b - x) / over, vy: 0, g: 0 },
      { at: at + (up + over) * 1000, ms: down * 1000, x: b, y: top, vx: 0, vy: -3.6, g: 0 }
    ],
    seat: to, x: 0.5, binned: false
  }
}
export const landsAt = ({ legs }: { legs: Leg[] }) => legs.at(-1)!.at + legs.at(-1)!.ms
