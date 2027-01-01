import { blob, dot, hash, INK, line, PAPER, picture, put, rect, sheet, weave, woven, type Ctx } from '../overthetop/pixels'
import type { Dig } from './engine'
import { fallen } from './figures'
import { CELL, ditch, type Fill } from './kit'
import { BOARDS, CONCRETE, DRY, EARTHEN, FULL, GRASS, H, M, MUD, N, OIL, PLANK, SAND, SEA, STAKES, STONE, TRAPDOOR, W, WATER } from './rules'

const LOOK: Record<number, readonly [main: string, dark: string, light: string]> = {
  [GRASS]: ['#7d9a44', '#6c8a3e', '#8dab4e'], [STONE]: ['#8a8f9c', '#767b8a', '#a0a5b0'], [CONCRETE]: ['#a9a396', '#979184', '#bab4a6'],
  [SEA]: ['#3a6fae', '#2f5d98', '#5b93cc'], [SAND]: ['#d9bd7c', '#c7a866', '#e9d296'], [MUD]: ['#86663f', '#735433', '#9b7a4c']
}
/** One of sixteen squares of ground, each with its own stones and flowers */
const tile = (kind: number, seed: number) => picture(`dirt${kind}-${seed}`, [0, 0, CELL, CELL], (c) => {
  const [main, dark, light] = LOOK[kind]!, at = (n: number) => hash(seed * 7.3 + n * 3.1 + kind)
  rect(c, 0, 0, CELL, CELL, main)
  const spots = Math.floor(at(2) * 3)
  for (let n = 0; n < spots + 1; n++) {
    const x = 1 + at(n + 4) * 11, y = 4 + at(n + 9) * 10
    if (kind === GRASS) {
      const what = Math.floor(at(n + 14) * 9)
      if (what < 5) {
        line(c, x, y, x - 1, y - 3, '#587534')
        line(c, x + 2, y, x + 3, y - 3, '#a6c25c')
        dot(c, x + 1, y - 1, '#587534')
      } else if (what < 7) rect(c, x, y, 2, 1, '#5f7c38')
      else if (what === 7) {
        dot(c, x, y, seed & 1 ? PAPER : '#e0a3b4')
        dot(c, x + 1, y, '#ffcf21')
      } else {
        rect(c, x, y, 3, 2, '#8c93a1')
        rect(c, x, y, 3, 1, '#b6bdc8')
      }
    } else if (kind === STONE) {
      line(c, x, y, x + 4, y - 2, dark)
      if (at(n + 20) < 0.4) rect(c, x, y, 2, 1, light)
    } else if (kind === CONCRETE) {
      if (at(n + 20) < 0.5) line(c, x, y, x + 3, y + 2, dark)
      else rect(c, x, y, 2, 1, light)
    } else if (kind === SEA) rect(c, x, y, 4, 1, light)
    else rect(c, x, y, 2 + Math.floor(at(n + 5) * 2), 1, n & 1 ? light : dark)
  }
  if (kind === CONCRETE) {
    rect(c, 0, 0, CELL, 1, dark)
    rect(c, 0, 0, 1, CELL, dark)
  }
}, true)
/** Lighter and darker patches that flow on from one cell to the next: how light each corner of the cell is, from 0 to 4 */
const patch = (kind: number, corners: readonly number[]) => picture(`patch${kind}-${corners.join('')}`, [0, 0, CELL, CELL], (c) => {
  const [, dark, light] = LOOK[kind]!, [a, b, d, e] = corners as [number, number, number, number]
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const u = (x + 0.5) / CELL, w = (y + 0.5) / CELL, v = (a * (1 - u) + b * u) * (1 - w) + (d * (1 - u) + e * u) * w - 2
    if (woven(x, y, Math.min(0.75, Math.abs(v) * 0.55 - 0.1))) dot(c, x, y, v < 0 ? dark : light)
  }
}, true)
const smooth = (x: number, y: number, size: number) => {
  const cx = Math.floor(x / size), cy = Math.floor(y / size), u = x / size - cx, w = y / size - cy, at = (a: number, b: number) => hash((cx + a) * 12.7 + (cy + b) * 78.3 + size)
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - w) + (at(0, 1) * (1 - u) + at(1, 1) * u) * w
}
/** How light the ground is at the corner of a cell */
const shade = (x: number, y: number) => Math.max(0, Math.min(4, Math.round((smooth(x, y, 5) * 0.65 + smooth(x, y, 2) * 0.35 - 0.5) * 9 + 2)))
/** Which ground creeps over its neighbour's edge */
const OVER = [5, 1, 0, 6, 3, 4]
const pit = (fill: Fill, sides: number, seed: number) => picture(`pit${fill}${sides}-${seed}`, [0, 0, CELL, CELL + 2], c => ditch(c, seed % 2, seed >> 1, fill, !!(sides & 1), !!(sides & 2), !!(sides & 4), !!(sides & 8)), true)
const pitAt = (c: Ctx, x: number, y: number, fill: Fill, sides: number, seed: number) => {
  // Drawn at a place of its own, so that the grain differs from cell to cell
  const made = pit(fill, sides, seed)
  c.drawImage(made.canvas, x - made.x - 0, y - made.y)
}

/** The land as it lies there, in one big picture. Only what changed is drawn again. */
export class Ground {
  readonly canvas: HTMLCanvasElement
  private readonly c: Ctx
  private readonly todo = new Set<number>()
  constructor(private readonly game: Dig) {
    const { canvas, c } = sheet(W * CELL, H * CELL)
    this.canvas = canvas
    this.c = c
    for (let i = 0; i < N; i++) this.under(i)
    for (let i = 0; i < N; i++) if (game.bodies[i]) this.lying(i)
  }
  /** Draws what changed since last time; a lot at once is spread over some frames. */
  refresh() {
    const { game, todo } = this
    if (game.fresh.size) {
      for (const i of game.fresh) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const j = i + y * W + x
        if (j >= 0 && j < N) todo.add(j)
      }
      game.fresh.clear()
    }
    let most = 160
    for (const i of todo) {
      todo.delete(i)
      this.again(i)
      if (!--most) break
    }
  }
  private again(i: number) {
    const { c } = this, x = i % W * CELL, y = Math.floor(i / W) * CELL
    c.save()
    c.beginPath()
    c.rect(x, y, CELL, CELL)
    c.clip()
    this.under(i)
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (this.game.bodies[i + b * W + a]) this.lying(i + b * W + a)
    c.restore()
  }
  private under(i: number) {
    const { c, game } = this, cx = i % W, cy = Math.floor(i / W), x = cx * CELL, y = cy * CELL, kind = game.ground[i]!, seed = Math.floor(hash(i * 1.7) * 16)
    const block = tile(kind, seed)
    c.drawImage(block.canvas, 1, 1, CELL, CELL, x, y, CELL, CELL)
    if (kind !== CONCRETE) c.drawImage(patch(kind, [shade(cx, cy), shade(cx + 1, cy), shade(cx, cy + 1), shade(cx + 1, cy + 1)]).canvas, 1, 1, CELL, CELL, x, y, CELL, CELL)
    for (const [d, side] of [[-W, 0], [1, 1], [W, 2], [-1, 3]] as const) {
      const other = game.ground[i + d]
      if (other === undefined || other === kind || OVER[other]! < OVER[kind]!) continue
      const ink = LOOK[other]![0]
      for (let n = 0; n < CELL; n += 2) {
        const deep = 1 + Math.floor(hash(i * 3 + n * 5 + side * 11) * 4)
        if (side === 0) rect(c, x + n, y, 2, deep, ink)
        else if (side === 2) rect(c, x + n, y + CELL - deep, 2, deep, ink)
        else if (side === 1) rect(c, x + CELL - deep, y + n, deep, 2, ink)
        else rect(c, x, y + n, deep, 2, ink)
      }
      if (kind === SEA) rect(c, side === 1 ? x + CELL - 5 : x + 1, side === 2 ? y + CELL - 5 : y + 4, side & 1 ? 1 : 12, side & 1 ? 10 : 1, '#dff0f6')
    }
    if (game.paved[i]) {
      rect(c, x, y, CELL, CELL, '#b3a586')
      for (let n = 0; n < 4; n++) {
        rect(c, x, y + n * 4 + 3, CELL, 1, '#8f8164')
        for (const m of [2, 10]) rect(c, x + (m + (n & 1) * 4) % CELL, y + n * 4, 1, 3, '#8f8164')
      }
      rect(c, x + hash(i) * 10, y + 5, 3, 1, '#c9bb9a')
    }
    if (game.thing[i] === EARTHEN) return this.earth(i, x, y)
    const hole = game.hole[i]!
    if (hole) this.hole(i, hole, x, y)
  }
  /** Earth nobody has dug away yet: you look at the top of it, and at its front where there is room below. */
  private earth(i: number, x: number, y: number) {
    const { c, game } = this, solid = (j: number) => game.thing[j] === EARTHEN || (game.thing[j]! > 0 && game.setup.map === M.downstairs)
    rect(c, x, y, CELL, CELL, '#3b2a33')
    weave(c, x, y, CELL, CELL, '#4b3640', 0.15 + hash(i) * 0.3)
    for (let n = 0; n < 2; n++) if (hash(i * 5 + n) < 0.5) rect(c, x + hash(i + n) * 12, y + hash(i * 3 + n) * 12, 3, 2, n ? '#5d4650' : '#2c1f29')
    if (!solid(i + W)) {
      rect(c, x, y + 7, CELL, 9, '#80573a')
      rect(c, x, y + 7, CELL, 1, '#c99255')
      weave(c, x, y + 8, CELL, 8, '#64412f', 0.35)
      rect(c, x, y + 15, CELL, 1, '#4b2f2b')
      rect(c, x + hash(i) * 11, y + 10, 3, 2, '#a8713f')
    }
    if (!solid(i - W)) rect(c, x, y, CELL, 1, '#6d5560')
    if (!solid(i - 1)) rect(c, x, y, 1, CELL, '#6d5560')
    if (!solid(i + 1)) rect(c, x + CELL - 1, y, 1, CELL, '#281b25')
  }
  private hole(i: number, hole: number, x: number, y: number) {
    const { c, game } = this, goes = (j: number) => game.hole[j]! > 0 && game.hole[j] !== TRAPDOOR, sides = Number(goes(i - W)) | Number(goes(i + W)) << 1 | Number(goes(i - 1)) << 2 | Number(goes(i + 1)) << 3, seed = Math.floor(hash(i * 2.3) * 8)
    if (hole === TRAPDOOR) {
      // You know where it is. They don't.
      rect(c, x, y, CELL, CELL, '#6c8a3e')
      for (let n = 0; n < 4; n++) rect(c, x + 1, y + 1 + n * 4, 14, 3, n & 1 ? '#94623a' : '#8a5631')
      weave(c, x + 1, y + 1, 14, 14, '#7d9a44', 0.5)
      rect(c, x, y, CELL, 1, INK)
      rect(c, x, y + 15, CELL, 1, INK)
      rect(c, x + 6, y + 7, 4, 2, '#ffcf21')
      return
    }
    const fill: Fill = hole === BOARDS ? 'boards' : hole === WATER ? 'water' : hole === STAKES ? 'stakes' : hole === OIL ? 'oil' : hole === DRY || hole === PLANK ? 'dry' : 'dry'
    pitAt(c, x, y, fill, sides, seed)
    if (game.ice[i]) {
      rect(c, x, y + 2, CELL, CELL - 2, '#a9dcec')
      weave(c, x, y + 2, CELL, CELL - 2, '#dffbff', 0.35)
      line(c, x + 2, y + 5, x + 9, y + 11, '#7ab9d6')
      line(c, x + 9, y + 11, x + 13, y + 8, '#7ab9d6')
    }
    if (hole === PLANK || game.bridge[i]) for (let n = 0; n < 3; n++) {
      rect(c, x + 1 + n * 5, y - 0, 4, CELL, n & 1 ? '#94623a' : '#c99255')
      rect(c, x + 1 + n * 5, y, 1, CELL, '#ecc98a')
      dot(c, x + 3 + n * 5, y + 2, INK)
      dot(c, x + 3 + n * 5, y + 13, INK)
    }
  }
  private lying(i: number) {
    const { c, game } = this, n = game.bodies[i]!, hole = game.hole[i]! > 0, x = i % W * CELL, y = Math.floor(i / W) * CELL
    if (hole && n >= FULL) blob(c, x + 8, y + 9, 10, 6, '#3f3a35')
    for (let k = 0; k < n; k++) {
      const at = hash(i * 3.7 + k * 5.3), up = hole ? k * 0.8 : 0
      put(c, fallen(Math.floor(at * 60) + k), x + 3 + at * 10, y + 7 + hash(i + k * 9.1) * 8 - up, hash(i * 2 + k) < 0.5 ? 1 : -1)
    }
  }
}
