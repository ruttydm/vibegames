import { FOOD, GOLD, STONE, WOOD } from './rules'

/** The ground a battle is fought on, grown from a seed. Every town starts with the same berries, trees and mines at the same distance. */
export const GRASS = 0, WATER = 1, ROCK = 2
export interface Land {
  size: number
  ground: Uint8Array
  /** What grows or lies on each tile: a resource, or -1 */
  kind: Int8Array
  left: Int16Array
  /** The middle of each town's hall, by place on the ring */
  homes: [x: number, y: number][]
}
export const MAPS = [
  { id: 'meadow', name: 'Long Meadow', about: 'open ground and small woods' },
  { id: 'lake', name: 'Duck Lake', about: 'a lake in the middle' },
  { id: 'wood', name: 'The Deep Wood', about: 'narrow roads between the trees' },
  { id: 'crag', name: 'Gold Crag', about: 'rocks around a heap of gold' }
]
/** Trees and bushes are used up. Mines give little once they are empty, but they never stop. */
export const PILE = [180, 120, 900, 700]

export function random(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6D2B79F5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A circle in 24 steps. Written out, because browsers round sines differently. */
const QUARTER = [1, 0.9659, 0.866, 0.7071, 0.5, 0.2588]
const around = (i: number): [number, number] => {
  const at = (k: number) => {
    k = ((k % 24) + 24) % 24
    return k < 6 ? QUARTER[k]! : k === 6 || k === 18 ? 0 : k <= 12 ? -(QUARTER[12 - k] ?? 0) : k < 18 ? -QUARTER[k - 12]! : QUARTER[24 - k]!
  }
  return [at(i), at(i - 6)]
}

export const sizeFor = (towns: number) => towns <= 2 ? 44 : towns <= 4 ? 56 : towns <= 6 ? 68 : 76

export function growLand(map: string, towns: number, seed: number): Land {
  const size = sizeFor(towns), count = size * size, rnd = random(seed), mid = size / 2
  const ground = new Uint8Array(count), kind = new Int8Array(count).fill(-1), left = new Int16Array(count)
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size
  const put = (x: number, y: number, what: number) => {
    x = Math.floor(x)
    y = Math.floor(y)
    if (!inside(x, y)) return
    const t = y * size + x
    if (ground[t] !== GRASS) return
    kind[t] = what
    left[t] = what < 0 ? 0 : PILE[what]!
  }
  const each = (x: number, y: number, r: number, visit: (tx: number, ty: number, far: number) => void) => {
    for (let ty = Math.floor(y - r); ty <= y + r; ty++) {
      for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
        const dx = tx + 0.5 - x, dy = ty + 0.5 - y, far = Math.sqrt(dx * dx + dy * dy)
        if (far <= r && inside(tx, ty)) visit(tx, ty, far)
      }
    }
  }
  const grove = (x: number, y: number, r: number) => each(x, y, r, (tx, ty, far) => {
    if (far < r * 0.7 || rnd() < 0.55) put(tx, ty, WOOD)
  })
  const lay = (x: number, y: number, r: number, what: number) => each(x, y, r, (tx, ty, far) => {
    if (far > r * 0.75 && rnd() < 0.4) return
    const t = ty * size + tx
    put(tx, ty, -1)
    ground[t] = what
  })
  const clear = (x: number, y: number, r: number) => each(x, y, r, (tx, ty) => {
    const t = ty * size + tx
    ground[t] = GRASS
    kind[t] = -1
    left[t] = 0
  })
  const road = (ax: number, ay: number, bx: number, by: number, r: number) => {
    const dx = bx - ax, dy = by - ay, steps = Math.ceil(Math.sqrt(dx * dx + dy * dy))
    for (let i = 0; i <= steps; i++) clear(ax + dx * i / steps, ay + dy * i / steps, r)
  }

  const turn = Math.floor(rnd() * 24), ring = size * 0.5 - 8.5
  const dirs = Array.from({ length: towns }, (_, i) => turn + Math.round(24 * i / towns))
  const homes = dirs.map((d): [number, number] => {
    const [x, y] = around(d)
    return [Math.floor(mid + x * ring) + 0.5, Math.floor(mid + y * ring) + 0.5]
  })

  if (map === 'wood') {
    for (let t = 0; t < count; t++) if (rnd() < 0.93) put(t % size, Math.floor(t / size), WOOD)
    for (let i = 0; i < towns; i++) {
      const [x, y] = homes[i]!, [nx, ny] = homes[(i + 1) % towns]!
      road(x, y, mid, mid, 2.2)
      if (towns > 2) road(x, y, nx, ny, 1.8)
    }
    for (let i = 0; i < towns * 2; i++) clear(4 + rnd() * (size - 8), 4 + rnd() * (size - 8), 2 + rnd() * 1.5)
    clear(mid, mid, 5)
  } else {
    for (let i = 0; i < count / 95; i++) grove(rnd() * size, rnd() * size, 1.3 + rnd() * 2.1)
    if (map === 'meadow') for (let i = 0; i < towns; i++) lay(rnd() * size, rnd() * size, 1 + rnd() * 1.2, WATER)
    if (map === 'lake') {
      for (let i = 0; i < 5; i++) {
        const [x, y] = around(turn + i * 5)
        lay(mid + x * size * 0.07, mid + y * size * 0.07, size * (0.09 + rnd() * 0.04), WATER)
      }
    }
    if (map === 'crag') {
      const r = size * 0.15
      clear(mid, mid, r + 1.5)
      for (let i = 0; i < 24; i++) if (i % 6 > 1) {
        const [x, y] = around(i + turn)
        lay(mid + x * r, mid + y * r, 1.1, ROCK)
      }
    }
  }
  // Trees frame the map.
  for (let t = 0; t < count; t++) {
    const x = t % size, y = Math.floor(t / size), rim = Math.min(x, y, size - 1 - x, size - 1 - y)
    if (rim < 1 || (rim < 2 && rnd() < 0.5)) put(x, y, WOOD)
  }

  const spots: [number, number, number][] = [[0, 0, FOOD], [1, 0, FOOD], [0, 1, FOOD], [1, 1, FOOD], [2, 0, FOOD], [0, 2, FOOD]]
  homes.forEach(([x, y], i) => {
    clear(x, y, map === 'wood' ? 9 : 7)
    // Away from the middle is the safe side.
    const back = dirs[i]!, hand = rnd() < 0.5 ? 1 : -1
    const spot = (d: number, far: number): [number, number] => {
      const [dx, dy] = around(back + hand * d)
      return [Math.min(size - 4, Math.max(3, x + dx * far)), Math.min(size - 4, Math.max(3, y + dy * far))]
    }
    const [bx, by] = spot(5, 4.6)
    for (const [dx, dy, what] of spots) put(bx + dx - 1, by + dy - 1, what)
    const [gx, gy] = spot(-6, 5.6)
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) put(gx + dx - 0.5, gy + dy - 0.5, GOLD)
    const [sx, sy] = spot(9, 6.2)
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) put(sx + dx - 0.5, sy + dy - 0.5, STONE)
    for (const [d, far] of [[0, 6.6], [-10, 7.4]] as const) {
      const [wx, wy] = spot(d, far)
      each(wx, wy, 2.3, (tx, ty) => {
        const t = ty * size + tx
        if (kind[t]! < 0) put(tx, ty, WOOD)
      })
    }
  })
  // More between the towns, to fight over.
  for (let i = 0; i < towns; i++) {
    const [dx, dy] = around(dirs[i]! + Math.round(12 / towns)), far = ring * (map === 'wood' ? 0.62 : 0.72), x = mid + dx * far, y = mid + dy * far
    clear(x, y, 2.6)
    for (const [ox, oy, what] of [[0, 0, GOLD], [1, 0, GOLD], [0, 1, GOLD], [-2, 0, STONE], [-2, 1, STONE]] as const) put(x + ox, y + oy, what)
  }
  if (map === 'crag' || map === 'wood') each(mid, mid, 1.8, (tx, ty) => put(tx, ty, GOLD))

  // Nobody is cut off.
  for (let again = 0; again < towns; again++) {
    const reached = flood(size, t => ground[t] === GRASS && kind[t]! < 0, homes[0]!), lost = homes.find(([x, y]) => !reached[Math.floor(y) * size + Math.floor(x)])
    if (!lost) break
    const [ax, ay] = lost, [bx, by] = homes[0]!
    const dx = bx - ax, dy = by - ay, steps = Math.ceil(Math.sqrt(dx * dx + dy * dy))
    for (let i = 4; i <= steps - 4; i++) clear(ax + dx * i / steps, ay + dy * i / steps, 1.2)
  }
  return { size, ground, kind, left, homes }
}

/** Every tile you can walk to. */
export function flood(size: number, open: (tile: number) => boolean, [x, y]: [number, number]) {
  const seen = new Uint8Array(size * size), from = Math.floor(y) * size + Math.floor(x), queue = [from]
  seen[from] = 1
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i]!, tx = t % size
    for (const next of [tx > 0 ? t - 1 : -1, tx < size - 1 ? t + 1 : -1, t - size, t + size]) {
      if (next < 0 || next >= seen.length || seen[next] || !open(next)) continue
      seen[next] = 1
      queue.push(next)
    }
  }
  return seen
}
