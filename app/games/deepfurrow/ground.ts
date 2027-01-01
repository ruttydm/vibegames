import { CELL, DEEP, FAR_HOMES, HOMES, KNOTS, LONG, SEAM, WIDE, ZONE, ZONES } from './rules'

export interface Rock { x: number; y: number; r: number; /** Finale: hits left before it breaks */ hp?: number; last?: boolean }
/** Between two stones: a hero is 3.1 wide */
const GAP = 3.3
export interface Pocket { x: number; y: number; r: number; left: number; full: number; compost: boolean; owner: number; tapped: number }
/** Soil that is still there at a cell, 0 to this */
export const FULL = 250
/** Less than this is open: you can walk there */
export const OPEN = 120

/** One cut through the hill. The numbers are whole, so every browser digs the same tunnel; the screen draws it smooth. */
export class Ground {
  readonly w: number
  readonly h: number
  readonly soil: Uint8Array
  /** How slowly it digs: 1 loam, 2 clay, 3 packed by the machine */
  readonly hard: Uint8Array
  /** Who dug here: 1 red, 2 gold, 3 both */
  readonly by: Uint8Array
  /** What each clan has seen of the other's tunnels */
  readonly seen: [Uint8Array, Uint8Array]
  /** First row under the grass, by column */
  readonly top: Float64Array
  rocks: Rock[] = []
  pockets: Pocket[] = []
  /** Goes up when a cell opens or closes, so routes are found again */
  version = 1

  constructor(readonly wide: number, readonly act: number, rnd: () => number) {
    this.w = wide / CELL
    this.h = DEEP / CELL
    const size = this.w * this.h
    this.soil = new Uint8Array(size).fill(FULL)
    this.hard = new Uint8Array(size).fill(1)
    this.by = new Uint8Array(size)
    this.seen = [new Uint8Array(size), new Uint8Array(size)]
    this.top = new Float64Array(this.w + 1)
    for (let i = 0; i <= this.w; i++) this.top[i] = surface(i * CELL, wide)
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (y * CELL + CELL / 2 < this.top[x]!) this.soil[y * this.w + x] = 0
    this.scatter(rnd)
    for (const [team, [x, y]] of this.homes.entries()) this.dig(x, y, 4.3, FULL, team, true)
  }

  get homes() {
    return this.wide === WIDE ? HOMES : FAR_HOMES
  }
  /** Depth of the grass at x */
  lid(x: number) {
    const at = Math.max(0, Math.min(this.w, x / CELL)), i = Math.min(this.w - 1, Math.floor(at)), k = at - i
    return this.top[i]! * (1 - k) + this.top[i + 1]! * k
  }
  at(x: number, y: number) {
    return Math.max(0, Math.min(this.h - 1, Math.floor(y / CELL))) * this.w + Math.max(0, Math.min(this.w - 1, Math.floor(x / CELL)))
  }

  /** Stones, clay, water and compost: the same on both sides, so nobody starts ahead. */
  private scatter(rnd: () => number) {
    const { wide, homes } = this, half = wide / 2, taken: [number, number, number][] = [[...homes[0]!, 6.5]]
    // The very first tunnels go straight up, and along the grass to the first leaves.
    if (this.act === 0) for (const [x, y] of [[17, 7], [17, 12], [17, 17], [17, 22], [22, 8], [28, 8]] as const) taken.push([x, y, 3])
    if (this.act === 4) for (const [x, y] of KNOTS) taken.push([x, y, 4])
    if (this.act === 5) for (const x of ZONES) taken.push([x, surface(x, wide) + 9, 0])
    const spot = (r: number, low: number, high: number, stone = false) => {
      // A hero fits between two stones, also a stone and its twin, and between a stone and the edge. Or it gets stuck on its way up.
      const room = stone ? GAP : 2
      for (let tries = 0; tries < 60; tries++) {
        const side = 4 + (stone ? r : 0), x = side + rnd() * (half - side), y = surface(x, wide) + low + rnd() * (high - low)
        if (y + r > DEEP - 1.5 || (stone && wide - x * 2 < r * 2 + GAP)) continue
        if (taken.some(([a, b, c]) => near(a, b, x, y, c + r + room) || (stone && near(wide - a, b, x, y, c + r + room)))) continue
        // In the finale the ground under the machine is clay and boulders, nothing else.
        if (this.act === 5 && ZONES.some(z => x + r > z - ZONE.half - 1 && x - r < z + ZONE.half + 1) && y < surface(x, wide) + ZONE.deep + 2) continue
        taken.push([x, y, r])
        return [x, y] as const
      }
    }
    const both = (x: number, y: number, put: (x: number, y: number) => void) => {
      put(x, y)
      if (half - x > 1) put(wide - x, y)
    }
    const water = (r: number, low: number, high: number, compost = false) => {
      const at = spot(r, low, high)
      // Close to the middle it becomes one pocket that both want.
      if (at) both(half - at[0] < r + 4 ? half : at[0], at[1], (x, y) => this.pockets.push({ x, y, r, left: 0, full: compost ? 3 : 5, compost, owner: -1, tapped: 0 }))
    }
    water(2.3, 9, 14)
    water(2.6, 18, 30)
    water(2.1, 6, 24)
    if (this.act >= 2) water(2.4, 20, 30, true)
    if (this.act === 5) for (let i = 0; i < 3; i++) water(2.4, 16, 30)
    for (let i = 0; i < (this.act === 5 ? 12 : 7); i++) {
      const r = 1 + rnd() * 1.1, at = spot(r, 5, 32, true)
      if (at) both(...at, (x, y) => this.rocks.push({ x, y, r }))
    }
    for (const pocket of this.pockets) pocket.left = pocket.full
    for (let i = 0; i < (this.act === 5 ? 10 : 6); i++) {
      const r = 2.5 + rnd() * 3.5, x = rnd() * half, y = surface(x, wide) + 6 + rnd() * 26
      both(x, y, (x, y) => this.each(x, y, r, (i) => {
        this.hard[i] = 2
      }))
    }
    if (this.act === 5) {
      for (const [n, z] of ZONES.entries()) {
        this.zone(z, i => void (this.hard[i] = 3))
        if (n < 2) this.rocks.push({ x: z - 6, y: this.lid(z - 6) + 8, r: 2.4, hp: 7 }, { x: z + 6, y: this.lid(z + 6) + 11, r: 2.4, hp: 7 })
        else this.rocks.push({ x: SEAM, y: this.lid(SEAM) + 10, r: 4.2, hp: 5, last: true })
      }
    }
  }

  each(x: number, y: number, r: number, visit: (i: number, d: number) => void) {
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(this.w - 1, Math.floor((x + r) / CELL)), y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(this.h - 1, Math.floor((y + r) / CELL))
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const dx = (cx + .5) * CELL - x, dy = (cy + .5) * CELL - y, d = Math.sqrt(dx * dx + dy * dy)
      if (d < r) visit(cy * this.w + cx, d)
    }
  }
  /** The block of soil that carries the machine at `z` */
  zone(z: number, visit: (i: number) => void) {
    for (let cx = Math.floor((z - ZONE.half) / CELL); cx < (z + ZONE.half) / CELL; cx++) {
      const top = this.top[cx]!
      for (let cy = Math.ceil((top + ZONE.top) / CELL); cy < (top + ZONE.deep) / CELL; cy++) visit(cy * this.w + cx)
    }
  }
  /** How much of that block is left, 0 to 1 */
  support(z: number) {
    let left = 0, all = 0
    this.zone(z, (i) => {
      left += this.soil[i]!
      all += FULL
    })
    return left / all
  }

  private inRock(x: number, y: number) {
    return this.rocks.some(rock => near(rock.x, rock.y, x, y, rock.r - .25))
  }
  /** Take soil away in a ball. Edges keep a slope, so the drawn wall is round. Gives back how much came loose. */
  dig(x: number, y: number, r: number, power: number, team: number, sharp = false) {
    const mark = team < 0 ? 0 : 1 << team
    let loose = 0
    this.each(x, y, r, (i, d) => {
      const now = this.soil[i]!, want = Math.floor((1 - Math.min(1, (r - d) / .9)) * FULL)
      if (now <= want) {
        if (now < FULL) this.by[i]! |= mark
        return
      }
      const cx = (i % this.w + .5) * CELL, cy = (Math.floor(i / this.w) + .5) * CELL
      if (!sharp && this.inRock(cx, cy)) return
      const next = sharp ? want : Math.max(want, now - Math.floor(power / this.hard[i]!))
      loose += now - next
      this.soil[i] = next
      this.by[i]! |= mark
      if (next < OPEN && now >= OPEN) this.version++
    })
    return loose
  }
  /** Fill a part up again: the machine stamps the ground. */
  fill(z: number, amount: number) {
    this.zone(z, (i) => {
      this.soil[i] = Math.min(FULL, this.soil[i]! + amount)
    })
    this.version++
  }
  /** How dense it is just ahead, 0 to 1, and how hard */
  density(x: number, y: number, dx: number, dy: number): [number, number] {
    let sum = 0, hard = 1
    for (const side of [-1, 0, 1]) {
      const i = this.at(x + dx * 1.5 - dy * side * .9, y + dy * 1.5 + dx * side * .9)
      sum += this.soil[i]!
      if (this.soil[i]! > OPEN) hard = Math.max(hard, this.hard[i]!)
    }
    return [sum / (3 * FULL), hard]
  }
  open(x: number, y: number) {
    return this.soil[this.at(x, y)]! < OPEN
  }
  look(team: number, x: number, y: number, r: number) {
    const seen = this.seen[team]!
    this.each(x, y, r, (i) => {
      if (this.soil[i]! < OPEN + 90) seen[i] = 1
    })
  }

  /** Steps to (x, y) through open ground from everywhere, -1 where there is no way. */
  routes(x: number, y: number, into?: Int16Array, from = 1.6) {
    const { w, h, soil } = this, map = into ?? new Int16Array(w * h), queue = scratch
    map.fill(-1)
    let head = 0, tail = 0
    this.each(x, y, from, (i) => {
      if (soil[i]! < OPEN && this.under(i)) {
        map[i] = 0
        queue[tail++] = i
      }
    })
    while (head < tail) {
      const i = queue[head++]!, cx = i % w, next = map[i]! + 1
      for (const j of [cx ? i - 1 : -1, cx < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= w * h || map[j] !== -1 || soil[j]! >= OPEN || !this.under(j)) continue
        map[j] = next
        queue[tail++] = j
      }
    }
    return map
  }
  private under(i: number) {
    return (Math.floor(i / this.w) + .5) * CELL > this.top[i % this.w]! + .6
  }
  /** One step along a route: a direction, or nothing at the end or off the map. */
  way(map: Int16Array, x: number, y: number): [number, number] | undefined {
    const { w } = this
    let i = this.at(x, y)
    if (map[i]! < 0) {
      // Pushed into a wall: find open ground close by.
      let best = 1e9, found = -1
      this.each(x, y, 2.5, (j, d) => {
        if (map[j]! >= 0 && d < best) {
          best = d
          found = j
        }
      })
      if (found < 0) return
      return unit((found % w + .5) * CELL - x, (Math.floor(found / w) + .5) * CELL - y)
    }
    if (!map[i]) return
    let dx: number, dy: number
    const from = i
    // Look a few steps ahead, or everyone walks in stairs.
    for (let n = 0; n < 5; n++) {
      const cx = i % w
      let best = map[i]!, to = -1
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if ((!ox && !oy) || cx + ox < 0 || cx + ox >= w) continue
        const j = i + oy * w + ox, value = map[j]
        if (value !== undefined && value >= 0 && value < best) {
          best = value
          to = j
        }
      }
      if (to < 0) break
      i = to
    }
    dx = (i % w - from % w)
    dy = (Math.floor(i / w) - Math.floor(from / w))
    // Keep off the walls.
    for (let a = 0; a < 4; a++) {
      const ox = [1, -1, 0, 0][a]!, oy = [0, 0, 1, -1][a]!
      if (this.soil[this.at(x + ox * 1.3, y + oy * 1.3)]! > OPEN) {
        dx -= ox * 1.4
        dy -= oy * 1.4
      }
    }
    return unit(dx, dy)
  }
}
const scratch = new Int32Array(LONG / CELL * DEEP / CELL)

export const near = (ax: number, ay: number, bx: number, by: number, r: number) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by) < r * r
export const gap = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by))
export function unit(dx: number, dy: number): [number, number] {
  const d = Math.sqrt(dx * dx + dy * dy)
  return d > 1e-6 ? [dx / d, dy / d] : [0, 0]
}
/** Depth of the grass: one round hill in a duel, a long low field in the finale. */
export function surface(x: number, wide: number) {
  const u = (x - wide / 2) / (wide / 2), q = u * u
  if (wide === WIDE) return 4.5 + 7.5 * q * (1.6 - .6 * q)
  // Two soft swells, one under each laptop
  const v = 1 - 2 * Math.abs(u), s = 1 - v * v
  return 7 + 1.4 * s * s
}
