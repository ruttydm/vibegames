import { clamp } from './maths'

/** What the world is made of: boxes that may turn and slope, round pots, bowls with a hollow, and things lying on their side. */
export const RING = 2
const BOX = 0, CYL = 1, LOG = 3

/** How the ground feels: grip, and how hard it throws you back. */
export const GROUND = {
  wood: { grip: 1, bounce: 0 }, steel: { grip: .8, bounce: 0 }, tile: { grip: .9, bounce: 0 }, glass: { grip: .75, bounce: 0 }, cloth: { grip: 1.1, bounce: 0 },
  plate: { grip: .7, bounce: 0 }, soap: { grip: .3, bounce: 0 }, sponge: { grip: 1, bounce: .5 }, butter: { grip: .32, bounce: .22 }, slick: { grip: .1, bounce: 0 }, ice: { grip: .12, bounce: 0 }, snow: { grip: .8, bounce: 0 }, flour: { grip: .8, bounce: 0 }, foam: { grip: .9, bounce: 0 }
} satisfies Record<string, { grip: number; bounce: number }>
export type Stuff = keyof typeof GROUND

export interface Solid {
  k: number
  x: number
  z: number
  /** Box: half width and half depth. Round: radius. Ring: radius outside and inside. Log: half length and radius. */
  a: number
  b: number
  /** Turned this way: a direction, [1, 0] is straight */
  c: number
  s: number
  lo: number
  hi: number
  /** How much the top rises for every unit along its own width and depth */
  gx: number
  gz: number
  m: Stuff
  /** What the screen draws, and what the rules look for */
  tag: string
  /** Not there now */
  off: boolean
  /** You jump through it from below and it hides nobody */
  thin: boolean
  /** A fence that nobody sees */
  ghost: boolean
  /** How far it moved in the last tick; whoever stands on it goes along */
  mx: number
  my: number
  mz: number
}
const solid = (k: number, tag: string, m: Stuff, x: number, z: number, a: number, b: number, lo: number, hi: number, more: Partial<Solid> = {}): Solid =>
  ({ k, tag, m, x, z, a, b, lo, hi, c: 1, s: 0, gx: 0, gz: 0, off: false, thin: false, ghost: false, mx: 0, my: 0, mz: 0, ...more })
export const box = (tag: string, m: Stuff, x: number, z: number, a: number, b: number, lo: number, hi: number, more?: Partial<Solid>) => solid(BOX, tag, m, x, z, a, b, lo, hi, more)
export const round = (tag: string, m: Stuff, x: number, z: number, r: number, lo: number, hi: number, more?: Partial<Solid>) => solid(CYL, tag, m, x, z, r, r, lo, hi, more)
export const ring = (tag: string, m: Stuff, x: number, z: number, out: number, inside: number, lo: number, hi: number, more?: Partial<Solid>) => solid(RING, tag, m, x, z, out, inside, lo, hi, more)
/** A rolling pin or a cucumber: lies along its own x */
export const log = (tag: string, m: Stuff, x: number, z: number, half: number, r: number, lo: number, more?: Partial<Solid>) => solid(LOG, tag, m, x, z, half, r, lo, lo + r * 2, more)
export const fence = (x: number, z: number, a: number, b: number, lo = -20, hi = 60) => box('fence', 'wood', x, z, a, b, lo, hi, { ghost: true })

/** Height of the top above a place, or -Infinity next to it. `reach` lets you stand a bit over the edge. */
export function topAt(o: Solid, x: number, z: number, reach = 0) {
  const dx = x - o.x, dz = z - o.z
  if (o.k === CYL || o.k === RING) {
    const d = dx * dx + dz * dz, r = o.a + reach
    if (d > r * r) return -Infinity
    if (o.k === RING) {
      const hole = o.b - reach
      if (hole > 0 && d < hole * hole) return -Infinity
    }
    return o.hi
  }
  const lx = dx * o.c + dz * o.s, lz = dz * o.c - dx * o.s
  if (o.k === LOG) {
    if (Math.abs(lx) > o.a + reach || Math.abs(lz) > o.b) return -Infinity
    return o.hi - o.b + Math.sqrt(o.b * o.b - lz * lz)
  }
  if (Math.abs(lx) > o.a + reach || Math.abs(lz) > o.b + reach) return -Infinity
  return o.hi + o.gx * clamp(lx, -o.a, o.a) + o.gz * clamp(lz, -o.b, o.b)
}

/** Where a wall pushes a round body: fills `push` and answers whether it touches. */
export const push = { x: 0, z: 0, nx: 0, nz: 0, top: 0 }
export function touch(o: Solid, x: number, z: number, r: number) {
  const dx = x - o.x, dz = z - o.z
  if (o.k === CYL || o.k === RING) {
    const d2 = dx * dx + dz * dz, out = o.a + r
    if (d2 >= out * out) return false
    const d = Math.sqrt(d2), nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0
    push.top = o.hi
    if (o.k === RING) {
      if (d <= o.b - r) return false
      if (d < (o.a + o.b) / 2) {
        // From the inside out: back to the middle
        push.nx = -nx
        push.nz = -nz
        push.x = o.x + nx * (o.b - r)
        push.z = o.z + nz * (o.b - r)
        return true
      }
    }
    push.nx = nx
    push.nz = nz
    push.x = o.x + nx * out
    push.z = o.z + nz * out
    return true
  }
  const lx = dx * o.c + dz * o.s, lz = dz * o.c - dx * o.s, cx = clamp(lx, -o.a, o.a), cz = clamp(lz, -o.b, o.b)
  let ux = lx - cx, uz = lz - cz
  const d2 = ux * ux + uz * uz
  if (d2 >= r * r) return false
  let tx, tz
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2)
    ux /= d
    uz /= d
    tx = cx + ux * r
    tz = cz + uz * r
  } else {
    // The middle is inside: out through the nearest side
    const ex = o.a - Math.abs(lx), ez = o.b - Math.abs(lz)
    if (ex < ez) {
      ux = lx < 0 ? -1 : 1
      uz = 0
      tx = ux * (o.a + r)
      tz = lz
    } else {
      ux = 0
      uz = lz < 0 ? -1 : 1
      tx = lx
      tz = uz * (o.b + r)
    }
  }
  push.top = o.k === LOG ? o.hi - o.b + Math.sqrt(Math.max(0, o.b * o.b - cz * cz)) : o.hi + o.gx * cx + o.gz * cz
  push.nx = ux * o.c - uz * o.s
  push.nz = ux * o.s + uz * o.c
  push.x = o.x + tx * o.c - tz * o.s
  push.z = o.z + tx * o.s + tz * o.c
  return true
}

/** Does this thing stand between two points? */
export function between(o: Solid, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  let px = ax - o.x, pz = az - o.z, qx = bx - o.x, qz = bz - o.z, from = 0, to = 1
  if (o.k === CYL || o.k === RING) {
    const dx = qx - px, dz = qz - pz, a = dx * dx + dz * dz, b = px * dx + pz * dz, c = px * px + pz * pz - o.a * o.a, d = b * b - a * c
    if (d <= 0 || a < 1e-9) return false
    const root = Math.sqrt(d)
    from = Math.max(from, (-b - root) / a)
    to = Math.min(to, (-b + root) / a)
  } else {
    ;[px, pz, qx, qz] = [px * o.c + pz * o.s, pz * o.c - px * o.s, qx * o.c + qz * o.s, qz * o.c - qx * o.s]
    for (const [p, q, half] of [[px, qx, o.a], [pz, qz, o.k === LOG ? o.b * .85 : o.b]] as const) {
      const d = q - p
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(p) > half) return false
        continue
      }
      const one = (-half - p) / d, two = (half - p) / d
      from = Math.max(from, Math.min(one, two))
      to = Math.min(to, Math.max(one, two))
    }
  }
  if (from >= to) return false
  const high = o.k === BOX ? o.hi + Math.abs(o.gx) * o.a * .4 + Math.abs(o.gz) * o.b * .4 : o.hi, y1 = ay + (by - ay) * from, y2 = ay + (by - ay) * to
  return Math.min(y1, y2) < high && Math.max(y1, y2) > o.lo
}
