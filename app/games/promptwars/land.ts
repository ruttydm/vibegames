import { H, SQUARE, W, type Trade } from './rules'

/** One cell of the land is 25 m. */
export const CELL = 25, COLS = W / CELL, ROWS = H / CELL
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
  readonly height = new Float32Array((COLS + 1) * (ROWS + 1))
  readonly cover = new Uint8Array(COLS * ROWS)
  readonly sites: Site[] = []
  readonly roads: { from: number; to: number; way: Point[] }[] = []
  readonly crossings: Crossing[] = []
  /** Centres and sizes of the woods, for drawing */
  readonly woods: [x: number, y: number, rx: number, ry: number][] = []
  private readonly bends: [number, number, number][] = []

  constructor(readonly seed: number) {
    const random = dice(seed), between = (a: number, b: number) => a + random() * (b - a)
    this.bends = [[between(120, 260), between(0.9, 1.5), 0], [between(40, 110), between(2.2, 3.4), 0]]

    // Hills: ridges mostly stand across the way from west to east, so there is something to hold.
    const hills: [number, number, number, number, number][] = []
    for (let i = 0; i < 9; i++) {
      const x = between(500, 2750), y = between(200, H - 200), tall = random() < 0.65
      const hill: [number, number, number, number, number] = [x, y, tall ? between(140, 260) : between(300, 600), tall ? between(450, 900) : between(150, 260), between(18, 52)]
      hills.push(hill, [W - x, H - y, hill[2], hill[3], hill[4]])
    }
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) {
        const x = c * CELL, y = r * CELL
        let h = 4 + Math.sin(x / 410) * Math.cos(y / 370) * 3
        for (const [hx, hy, rx, ry, high] of hills) {
          const a = (x - hx) / rx, b = (y - hy) / ry, d = a * a + b * b
          if (d < 9) h += high * Math.exp(-d)
        }
        // The river lies low.
        const far = Math.abs(x - this.river(y))
        this.height[r * (COLS + 1) + c] = far < 320 ? h * (0.12 + 0.88 * Math.min(1, far / 320)) - (far < 40 ? 2 : 0) : h
      }
    }

    // Towns: a capital each, four more each, and four along the river that nobody owns
    const names = [...NAMES].sort(() => random() - 0.5)
    const trades: Trade[] = ['market', 'recruits', 'horses', 'powder', 'recruits']
    const half: Point[] = [[480, 2000 + between(-350, 350)], [1050, between(560, 900)], [1150, between(3050, 3400)], [1850, between(1350, 1750)], [1950, between(2400, 2750)]]
    half.forEach(([x, y], i) => {
      const site = (px: number, py: number, side: number, name: string): Site => ({ name, x: Math.round(px), y: Math.round(py), trade: trades[i]!, level: i ? 1 : 3, side })
      this.sites.push(site(x, y, 0, names[i * 2]!), site(W - x, H - y, 1, names[i * 2 + 1]!))
    })
    // Every free town has a twin on the other side, so nobody starts closer to more of them.
    const free = (x: number, y: number, trade: Trade, level: number, i: number) => {
      this.sites.push({ name: names[i]!, x: Math.round(x), y: Math.round(y), trade, level, side: -1 }, { name: names[i + 1]!, x: Math.round(W - x), y: Math.round(H - y), trade, level, side: -1 })
    }
    const north = between(500, 800), middle = H / 2 - between(170, 260)
    free(this.river(middle) - 240, middle, 'market', 2, 10)
    free(this.river(north) - 420, north, 'powder', 1, 12)

    // Woods stay away from the towns.
    for (let i = 0; i < 11; i++) {
      const x = between(250, 2750), y = between(150, H - 150), rx = between(90, 260), ry = between(90, 260)
      if (this.sites.some(s => Math.hypot(s.x - x, s.y - y) < 330 + Math.max(rx, ry)) || Math.abs(this.river(y) - x) < rx + 90) continue
      this.woods.push([x, y, rx, ry], [W - x, H - y, rx, ry])
    }
    this.pave(random)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = (c + 0.5) * CELL, y = (r + 0.5) * CELL
        if (Math.abs(x - this.river(y)) < 32) this.cover[r * COLS + c] = WATER
        else if (this.sites.some(s => Math.hypot(s.x - x, s.y - y) < 130)) this.cover[r * COLS + c] = STREET
        else if (this.woods.some(([wx, wy, rx, ry]) => {
          const a = (x - wx) / rx, b = (y - wy) / ry, edge = 1 + Math.sin(x / 61 + wy) * 0.12 + Math.sin(y / 47 + wx) * 0.12
          return a * a + b * b < edge * edge
        })) this.cover[r * COLS + c] = WOOD
      }
    }
  }

  /** Where the river runs at this height of the map; turned half a circle it is the same river. */
  river(y: number) {
    const t = (y - H / 2) / H * Math.PI * 2
    return W / 2 + this.bends.reduce((sum, [size, turns]) => sum + Math.sin(t * turns) * size, 0)
  }
  /** -1 west of the river, 1 east of it */
  bank(x: number, y: number) {
    return x < this.river(y) ? -1 : 1
  }

  private pave(random: () => number) {
    // The twin of town 4 is town 5: every road is there twice, turned half a circle.
    const { sites } = this, linked = new Set([0]), links: [number, number][] = [], twin = (i: number) => i ^ 1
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
      for (let b = a + 1; b < sites.length; b++) if (far(a, b) < 1500 && links.filter(l => l.includes(a)).length < 4) add(a, b)
    }
    const done = new Set<string>(), lay = (from: number, to: number, way: Point[]) => {
      done.add(`${from}.${to}`)
      this.roads.push({ from, to, way })
      for (let i = 1; i < way.length; i++) {
        const [x1, y1] = way[i - 1]!, [x2, y2] = way[i]!
        if (this.bank(x1, y1) === this.bank(x2, y2)) continue
        let y = (y1 + y2) / 2
        if (Math.abs(y - H / 2) < 90) y = H / 2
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
      if (!self) lay(twin(a), twin(b), way.map(([x, y]): Point => [W - x, H - y]))
    }
    // Fords between the bridges, so there is always a way around
    for (const y of [420, 1230, 2000, 2770, 3580]) if (!this.crossings.some(c => Math.abs(c.y - y) < 430)) this.crossings.push({ x: this.river(y), y, name: '', ford: true })
    this.crossings.sort((a, b) => a.y - b.y)
    let bridges = 0, fords = 0
    for (const c of this.crossings) c.name = c.ford ? `ford ${++fords}` : `bridge ${++bridges}`
  }

  high(x: number, y: number) {
    const u = Math.min(COLS - 0.001, Math.max(0, x / CELL)), v = Math.min(ROWS - 0.001, Math.max(0, y / CELL))
    const c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r, at = r * (COLS + 1) + c, { height } = this
    return (height[at]! * (1 - a) + height[at + 1]! * a) * (1 - b) + (height[at + COLS + 1]! * (1 - a) + height[at + COLS + 2]! * a) * b
  }
  ground(x: number, y: number) {
    return this.cover[Math.min(ROWS - 1, Math.max(0, Math.floor(y / CELL))) * COLS + Math.min(COLS - 1, Math.max(0, Math.floor(x / CELL)))]!
  }
  onRoad(x: number, y: number) {
    return this.paved ??= this.lay(), !!this.paved[Math.min(ROWS - 1, Math.max(0, Math.floor(y / CELL))) * COLS + Math.min(COLS - 1, Math.max(0, Math.floor(x / CELL)))]
  }
  private paved?: Uint8Array
  private lay() {
    const paved = new Uint8Array(COLS * ROWS)
    for (const { way } of this.roads) {
      for (let i = 1; i < way.length; i++) {
        for (let t = 0; t < 1; t += 0.2) {
          const x = way[i - 1]![0] + (way[i]![0] - way[i - 1]![0]) * t, y = way[i - 1]![1] + (way[i]![1] - way[i - 1]![1]) * t
          for (const [dx, dy] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]] as const) {
            const c = Math.floor((x + dx) / CELL), r = Math.floor((y + dy) / CELL)
            if (c >= 0 && r >= 0 && c < COLS && r < ROWS) paved[r * COLS + c] = 1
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
