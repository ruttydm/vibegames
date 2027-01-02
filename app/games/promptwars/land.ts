import { SIZES, SQUARE, type Size, type Trade } from './rules'

/** One cell of the land is 25 m. */
export const CELL = 25
export const OPEN = 0, WOOD = 1, WATER = 2, STREET = 3
export interface Site { name: string; x: number; y: number; trade: Trade; level: number; /** Who starts here: 0, 1, or -1 */ side: number }
export interface Crossing { x: number; y: number; name: string; /** Shallow water instead of a bridge: slow */ ford: boolean }
export type Point = [x: number, y: number]

const NAMES = ['Ligny', 'Wavre', 'Genappe', 'Fleurus', 'Nivelles', 'Gembloux', 'Sombreffe', 'Brye', 'Plancenoit', 'Ohain', 'Tilly', 'Mellery', 'Limal', 'Rixensart', 'Lasne', 'Bousval', 'Sart', 'Marbais', 'Corbais', 'Perwez']

export function dice(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32
  }
}

/** The land of one war. It is the same for everybody, and both sides have the same ground, turned half a circle. */
export class Land {
  /** Metres from west to east and from north to south, and the cells in them */
  readonly w: number
  readonly h: number
  readonly cols: number
  readonly rows: number
  readonly height: Float32Array
  readonly cover: Uint8Array
  readonly sites: Site[] = []
  readonly roads: { from: number; to: number; way: Point[] }[] = []
  readonly crossings: Crossing[] = []
  /** Centres and sizes of the woods, for drawing */
  readonly woods: [x: number, y: number, rx: number, ry: number][] = []
  private readonly bends: [number, number, number][] = []

  constructor(readonly seed: number, readonly size: Size) {
    const spec = SIZES[size], { w, h } = spec, cols = w / CELL, rows = h / CELL, scale = w / SIZES.large.w
    this.w = w
    this.h = h
    this.cols = cols
    this.rows = rows
    this.height = new Float32Array((cols + 1) * (rows + 1))
    this.cover = new Uint8Array(cols * rows)
    const random = dice(seed), between = (a: number, b: number) => a + random() * (b - a)
    this.bends = [[between(120, 260) * scale, between(0.9, 1.5), 0], [between(40, 110) * scale, between(2.2, 3.4), 0]]

    // Hills: ridges mostly stand across the way from west to east, so there is something to hold.
    const hills: [number, number, number, number, number][] = []
    for (let i = 0; i < spec.hills; i++) {
      const x = between(w / 12, w / 2 - 250), y = between(200, h - 200), tall = random() < 0.65
      const hill: [number, number, number, number, number] = [x, y, tall ? between(140, 260) : between(300, 600) * scale, tall ? between(450, 900) * scale : between(150, 260), between(18, 52)]
      hills.push(hill, [w - x, h - y, hill[2], hill[3], hill[4]])
    }
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const x = c * CELL, y = r * CELL
        let rise = 4 + Math.sin(x / 410) * Math.cos(y / 370) * 3
        for (const [hx, hy, rx, ry, high] of hills) {
          const a = (x - hx) / rx, b = (y - hy) / ry, d = a * a + b * b
          if (d < 9) rise += high * Math.exp(-d)
        }
        // The river lies low.
        const far = Math.abs(x - this.river(y))
        this.height[r * (cols + 1) + c] = far < 320 ? rise * (0.12 + 0.88 * Math.min(1, far / 320)) - (far < 40 ? 2 : 0) : rise
      }
    }

    // Towns: a capital each, some more each, and a few along the river that nobody owns
    const names = [...NAMES].sort(() => random() - 0.5)
    spec.towns.forEach(([across, down, trade], i) => {
      const x = typeof across === 'number' ? across : between(...across), y = between(...down)
      const site = (px: number, py: number, side: number, name: string): Site => ({ name, x: Math.round(px), y: Math.round(py), trade, level: i ? 1 : 3, side })
      this.sites.push(site(x, y, 0, names[i * 2]!), site(w - x, h - y, 1, names[i * 2 + 1]!))
    })
    // Every free town has a twin on the other side, so nobody starts closer to more of them.
    const free = (x: number, y: number, trade: Trade, level: number, i: number) => {
      this.sites.push({ name: names[i]!, x: Math.round(x), y: Math.round(y), trade, level, side: -1 }, { name: names[i + 1]!, x: Math.round(w - x), y: Math.round(h - y), trade, level, side: -1 })
    }
    const north = between(500, 800), middle = h / 2 - between(170, 260), named = spec.towns.length * 2
    // In a valley the powder is in the middle, so both want it.
    free(this.river(middle) - 240, middle, spec.towns.some(t => t[2] === 'powder') ? 'market' : 'powder', 2, named)
    if (spec.open > 1) free(this.river(north) - 420, north, 'powder', 1, named + 2)

    // Woods stay away from the towns.
    for (let i = 0; i < spec.woods; i++) {
      const x = between(250, w / 2 - 250), y = between(150, h - 150), rx = between(90, 260), ry = between(90, 260)
      if (this.sites.some(s => Math.hypot(s.x - x, s.y - y) < 330 + Math.max(rx, ry)) || Math.abs(this.river(y) - x) < rx + 90) continue
      this.woods.push([x, y, rx, ry], [w - x, h - y, rx, ry])
    }
    // Small maps have little room between the towns: then smaller woods, wherever they fit.
    const again = dice(seed + 77)
    for (let i = 0; i < 300 && this.woods.length < spec.woods; i++) {
      const rx = 70 + again() * 90, ry = 70 + again() * 90, x = 180 + again() * (w / 2 - 300), y = 120 + again() * (h - 240)
      if (this.sites.some(s => Math.hypot(s.x - x, s.y - y) < 170 + Math.max(rx, ry)) || Math.abs(this.river(y) - x) < rx + 90 || this.woods.some(o => Math.hypot(o[0] - x, o[1] - y) < 380)) continue
      this.woods.push([x, y, rx, ry], [w - x, h - y, rx, ry])
    }
    this.pave(random, spec)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) * CELL, y = (r + 0.5) * CELL
        if (Math.abs(x - this.river(y)) < 32) this.cover[r * cols + c] = WATER
        else if (this.sites.some(s => Math.hypot(s.x - x, s.y - y) < 130)) this.cover[r * cols + c] = STREET
        else if (this.woods.some(([wx, wy, rx, ry]) => {
          const a = (x - wx) / rx, b = (y - wy) / ry, edge = 1 + Math.sin(x / 61 + wy) * 0.12 + Math.sin(y / 47 + wx) * 0.12
          return a * a + b * b < edge * edge
        })) this.cover[r * cols + c] = WOOD
      }
    }
  }

  /** Where the river runs at this height of the map; turned half a circle it is the same river. */
  river(y: number) {
    const t = (y - this.h / 2) / this.h * Math.PI * 2
    return this.w / 2 + this.bends.reduce((sum, [size, turns]) => sum + Math.sin(t * turns) * size, 0)
  }
  /** -1 west of the river, 1 east of it */
  bank(x: number, y: number) {
    return x < this.river(y) ? -1 : 1
  }

  private pave(random: () => number, { reach, fords: shallow }: { reach: number; fords: number[] }) {
    // The twin of town 4 is town 5: every road is there twice, turned half a circle.
    const { sites, w, h } = this, linked = new Set([0]), links: [number, number][] = [], twin = (i: number) => i ^ 1
    const far = (a: number, b: number) => Math.hypot(sites[a]!.x - sites[b]!.x, sites[a]!.y - sites[b]!.y)
    const has = (a: number, b: number) => links.some(([c, d]) => (a === c && b === d) || (a === d && b === c))
    const add = (a: number, b: number) => {
      if (!has(a, b)) links.push([a, b])
      if (!has(twin(a), twin(b))) links.push([twin(a), twin(b)])
    }
    while (linked.size < sites.length) {
      let best: [number, number] | undefined, least = Infinity
      for (const a of linked) for (let b = 0; b < sites.length; b++) if (!linked.has(b) && far(a, b) < least) [best, least] = [[a, b], far(a, b)]
      linked.add(best![1])
      add(...best!)
    }
    for (let a = 0; a < sites.length; a++) {
      for (let b = a + 1; b < sites.length; b++) if (far(a, b) < reach && links.filter(l => l.includes(a)).length < 4) add(a, b)
    }
    const done = new Set<string>(), lay = (from: number, to: number, way: Point[]) => {
      done.add(`${from}.${to}`)
      this.roads.push({ from, to, way })
      for (let i = 1; i < way.length; i++) {
        const [x1, y1] = way[i - 1]!, [x2, y2] = way[i]!
        if (this.bank(x1, y1) === this.bank(x2, y2)) continue
        let y = (y1 + y2) / 2
        if (Math.abs(y - h / 2) < 90) y = h / 2
        if (!this.crossings.some(c => Math.abs(c.y - y) < 160)) this.crossings.push({ x: this.river(y), y, name: '', ford: false })
      }
    }
    for (const [a, b] of links) {
      if (done.has(`${a}.${b}`) || done.has(`${b}.${a}`)) continue
      const p = sites[a]!, q = sites[b]!, n = Math.ceil(far(a, b) / 60), self = twin(a) === b, bow = self ? 0 : (random() - 0.5) * 0.18
      const way = Array.from({ length: n + 1 }, (_, i): Point => {
        const t = i / n, s = Math.sin(t * Math.PI) * bow
        return [p.x + (q.x - p.x) * t - (q.y - p.y) * s, p.y + (q.y - p.y) * t + (q.x - p.x) * s]
      })
      lay(a, b, way)
      if (!self) lay(twin(a), twin(b), way.map(([x, y]): Point => [w - x, h - y]))
    }
    // Fords between the bridges, so there is always a way around
    const between = Math.min(430, (shallow[1]! - shallow[0]!) * 0.75)
    for (const y of shallow) if (!this.crossings.some(c => Math.abs(c.y - y) < between)) this.crossings.push({ x: this.river(y), y, name: '', ford: true })
    this.crossings.sort((a, b) => a.y - b.y)
    let bridges = 0, fords = 0
    for (const c of this.crossings) c.name = c.ford ? `ford ${++fords}` : `bridge ${++bridges}`
  }

  high(x: number, y: number) {
    const u = Math.min(this.cols - 0.001, Math.max(0, x / CELL)), v = Math.min(this.rows - 0.001, Math.max(0, y / CELL))
    const c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r, at = r * (this.cols + 1) + c, { height } = this
    return (height[at]! * (1 - a) + height[at + 1]! * a) * (1 - b) + (height[at + this.cols + 1]! * (1 - a) + height[at + this.cols + 2]! * a) * b
  }
  ground(x: number, y: number) {
    return this.cover[Math.min(this.rows - 1, Math.max(0, Math.floor(y / CELL))) * this.cols + Math.min(this.cols - 1, Math.max(0, Math.floor(x / CELL)))]!
  }
  onRoad(x: number, y: number) {
    return this.paved ??= this.lay(), !!this.paved[Math.min(this.rows - 1, Math.max(0, Math.floor(y / CELL))) * this.cols + Math.min(this.cols - 1, Math.max(0, Math.floor(x / CELL)))]
  }
  private paved?: Uint8Array
  private lay() {
    const paved = new Uint8Array(this.cols * this.rows)
    for (const { way } of this.roads) {
      for (let i = 1; i < way.length; i++) {
        for (let t = 0; t < 1; t += 0.2) {
          const x = way[i - 1]![0] + (way[i]![0] - way[i - 1]![0]) * t, y = way[i - 1]![1] + (way[i]![1] - way[i - 1]![1]) * t
          for (const [dx, dy] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]] as const) {
            const c = Math.floor((x + dx) / CELL), r = Math.floor((y + dy) / CELL)
            if (c >= 0 && r >= 0 && c < this.cols && r < this.rows) paved[r * this.cols + c] = 1
          }
        }
      }
    }
    return paved
  }
  /** Can somebody at a see somebody at b, over the hills? */
  clear(ax: number, ay: number, bx: number, by: number) {
    const far = Math.hypot(bx - ax, by - ay), steps = Math.min(12, Math.floor(far / 60)), from = this.high(ax, ay) + 3, to = this.high(bx, by) + 3
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      if (this.high(ax + (bx - ax) * t, ay + (by - ay) * t) > from + (to - from) * t + 1.5) return false
    }
    return true
  }
  /** From town to town over the roads */
  roadway(from: number, to: number): Point[] {
    const cost = this.sites.map(() => Infinity), via: (number | undefined)[] = [], open = new Set(this.sites.keys())
    cost[from] = 0
    while (open.size) {
      let at = -1
      for (const i of open) if (at < 0 || cost[i]! < cost[at]!) at = i
      open.delete(at)
      if (at === to || cost[at] === Infinity) break
      this.roads.forEach((road, i) => {
        const next = road.from === at ? road.to : road.to === at ? road.from : -1
        if (next >= 0 && cost[at]! + road.way.length < cost[next]!) {
          cost[next] = cost[at]! + road.way.length
          via[next] = i
        }
      })
    }
    const out: Point[] = []
    for (let at = to; at !== from && via[at] !== undefined;) {
      const road = this.roads[via[at]!]!, forward = road.to === at
      out.unshift(...(forward ? road.way : [...road.way].reverse()).filter((_, i) => i % 3 === 0))
      at = forward ? road.from : road.to
    }
    return out
  }
}

/** The lettered square of a place, like "K7" */
export const squareOf = (x: number, y: number) => String.fromCharCode(65 + Math.min(23, Math.max(0, Math.floor(x / SQUARE)))) + (Math.min(15, Math.max(0, Math.floor(y / SQUARE))) + 1)
