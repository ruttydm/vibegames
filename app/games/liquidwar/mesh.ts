// SPDX-License-Identifier: GPL-2.0-or-later
// Port of Liquid War 5's mesh.c and grad.c. See LICENSE.md in this folder.
import { DIRS, ENE, ESE, FORWARD, NE, NNE, NNW, NW, SE, SSE, SSW, SW, WNW, WSW } from './tables'

const START = 2_000_000
const LARGEST = 16

/**
 * The floor, cut into square cells of 1 to 16 pixels that link to their neighbours in twelve directions.
 * Every cell keeps, per team, a distance to that team's cursor. All values are integers, so every
 * machine that runs the same inputs ends up with the same battle.
 */
export class Mesh {
  readonly count: number
  readonly x: Int16Array
  readonly y: Int16Array
  readonly size: Uint8Array
  readonly link: Int32Array
  readonly grad: Int32Array
  readonly dir: Int8Array
  /** Positive while the cursor is in the cell, else minus the tick its direction was last worked out. */
  readonly seen: Int32Array
  readonly cursorX: Int16Array
  readonly cursorY: Int16Array

  constructor(floor: Uint8Array, w: number, h: number, readonly teams: number) {
    const total = w * h
    const used = floor.slice()
    const size = new Uint8Array(total).fill(1)
    const link = new Int32Array(total * DIRS).fill(-1)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        if (!used[i]) continue
        const join = (to: number, ...dirs: number[]) => {
          if (used[to]) for (const d of dirs) link[i * DIRS + d] = to
        }
        join(i - w, NNW, NNE)
        join(i - w + 1, NE)
        join(i + 1, ENE, ESE)
        join(i + w + 1, SE)
        join(i + w, SSE, SSW)
        join(i + w - 1, SW)
        join(i - 1, WSW, WNW)
        join(i - w - 1, NW)
      }
    }
    for (let step = 1; step <= LARGEST / 2; step *= 2) if (!merge(used, size, link, w, h, step)) break

    let count = 0
    const index = new Int32Array(total).fill(-1)
    for (let i = 0; i < total; i++) if (used[i]) index[i] = count++
    this.count = count
    this.x = new Int16Array(count)
    this.y = new Int16Array(count)
    this.size = new Uint8Array(count)
    this.link = new Int32Array(count * DIRS)
    this.grad = new Int32Array(count * teams).fill(START)
    this.dir = new Int8Array(count * teams)
    this.seen = new Int32Array(count * teams).fill(-1)
    this.cursorX = new Int16Array(count * teams)
    this.cursorY = new Int16Array(count * teams)
    for (let i = 0; i < total; i++) {
      const n = index[i]!
      if (n < 0) continue
      this.x[n] = i % w
      this.y[n] = Math.floor(i / w)
      this.size[n] = size[i]!
      for (let d = 0; d < DIRS; d++) {
        const to = link[i * DIRS + d]!
        this.link[n * DIRS + d] = to < 0 ? -1 : index[to]!
      }
      for (let t = 0; t < teams; t++) this.dir[n * teams + t] = (n + t) % DIRS
    }
  }

  /** Pass distances on in one of the twelve directions. One direction per tick is what makes it feel liquid. */
  spread(clock: number) {
    const { count, teams, link, grad, size } = this
    const d = (clock * 7) % DIRS
    const forward = FORWARD[d]
    for (let k = 0; k < count; k++) {
      const n = forward ? k : count - 1 - k
      const to = link[n * DIRS + d]!
      if (to < 0) continue
      const s = size[n]!
      let from = n * teams, target = to * teams
      for (let t = 0; t < teams; t++, from++, target++) {
        const value = grad[from]! + s
        if (grad[target]! > value) grad[target] = value
      }
    }
  }

  /** The neighbour nearest the cursor, scanning from `start` in one sense or the other. */
  downhill(n: number, team: number, sense: number, start: number) {
    const { teams, link, grad } = this
    let best = START, dir = 0
    let i = start
    do {
      const to = link[n * DIRS + i]!
      if (to >= 0) {
        const g = grad[to * teams + team]!
        if (g < best) {
          best = g
          dir = i
        }
      }
      if (sense) i = i < DIRS - 1 ? i + 1 : 0
      else i = i > 0 ? i - 1 : DIRS - 1
    } while (i !== start)
    return dir
  }
}

/** Join blocks of four equal cells whose outer edges are uniform. */
function merge(used: Uint8Array, size: Uint8Array, link: Int32Array, w: number, h: number, step: number) {
  let merges = 0
  const at = (i: number, d: number) => link[i * DIRS + d]!
  for (let y = 0; y < h - step; y += step * 2) {
    for (let x = 0; x < w - step; x += step * 2) {
      const nw = y * w + x, ne = nw + step, sw = nw + step * w, se = sw + step
      if (!used[nw] || !used[ne] || !used[sw] || !used[se]) continue
      if (size[nw] !== step || size[ne] !== step || size[sw] !== step || size[se] !== step) continue
      if (at(ne, NNW) !== at(ne, NNE) || at(ne, ENE) !== at(ne, ESE) || at(se, ENE) !== at(se, ESE) || at(se, SSE) !== at(se, SSW)
        || at(sw, SSE) !== at(sw, SSW) || at(sw, WSW) !== at(sw, WNW) || at(nw, WSW) !== at(nw, WNW) || at(nw, NNW) !== at(nw, NNE)) continue
      if (at(ne, NE) < 0 || at(se, SE) < 0 || at(sw, SW) < 0 || at(nw, NW) < 0) continue

      used[ne] = used[se] = used[sw] = 0
      size[nw] = step * 2
      const take = (from: number, ...dirs: number[]) => {
        for (const d of dirs) link[nw * DIRS + d] = at(from, d)
      }
      take(ne, NNE, NE, ENE)
      take(se, ESE, SE, SSE)
      take(sw, SSW, SW, WSW)
      for (let j = 0; j < DIRS; j++) {
        const other = at(nw, j)
        if (other < 0) continue
        for (let k = 0; k < DIRS; k++) {
          const to = at(other, k)
          if (to === ne || to === se || to === sw) link[other * DIRS + k] = nw
        }
      }
      merges++
    }
  }
  return merges
}
