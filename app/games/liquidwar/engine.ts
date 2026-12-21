// SPDX-License-Identifier: GPL-2.0-or-later
// Port of the Liquid War 5 rules (fighter.c, army.c, cursor.c). See LICENSE.md in this folder.
import { Mesh } from './mesh'
import { CLOSE, DIR_X, DIR_Y, DIRS, FILL, TRIES } from './tables'

export const UP = 1, RIGHT = 2, DOWN = 4, LEFT = 8
export const MAX_TEAMS = 8
export const FULL = 16384
const WALL = -1

export interface Floor {
  w: number
  h: number
  /** 1 where fighters can walk, 0 for wall. The outer edge is always wall. */
  open: Uint8Array
}

export interface Cursor {
  x: number
  y: number
  keys: number
  active: boolean
  value: number
}

export class LiquidWar {
  readonly w: number
  readonly h: number
  readonly mesh: Mesh
  readonly cell: Int32Array
  /** Fighter standing on each pixel, or -1. */
  readonly standing: Int32Array
  readonly cursors: Cursor[] = []
  /** Fighters per team, as counted during the last tick. */
  readonly count: Int32Array
  clock = 2
  army = 0
  fx = new Int16Array(0)
  fy = new Int16Array(0)
  health = new Int16Array(0)
  team = new Int8Array(0)

  constructor(readonly floor: Floor, readonly teams: number, size = 16) {
    const { w, h, open } = floor
    this.w = w
    this.h = h
    this.mesh = new Mesh(open, w, h, teams)
    this.count = new Int32Array(teams)
    this.cell = new Int32Array(w * h).fill(WALL)
    this.standing = new Int32Array(w * h).fill(-1)
    let room = 0
    for (let n = 0; n < this.mesh.count; n++) {
      const s = this.mesh.size[n]!, x = this.mesh.x[n]!, y = this.mesh.y[n]!
      room += s * s
      for (let j = 0; j < s; j++) this.cell.fill(n, (y + j) * w + x, (y + j) * w + x + s)
    }
    const each = Math.max(1, Math.trunc(Math.max(1, Math.trunc(room * FILL[size]! / 100)) / teams))
    this.fx = new Int16Array(each * teams)
    this.fy = new Int16Array(each * teams)
    this.health = new Int16Array(each * teams).fill(FULL - 1)
    this.team = new Int8Array(each * teams)
    for (let t = 0; t < teams; t++) this.muster(t, each)
  }

  /** Line a team up in a square spiral around its corner of the map. */
  private muster(team: number, wanted: number) {
    const { w, h } = this
    const sixth = [[w / 6, h / 4], [w / 2, h / 4], [5 * w / 6, h / 4], [w / 6, 3 * h / 4], [w / 2, 3 * h / 4], [5 * w / 6, 3 * h / 4]][team]
    const [sx, sy] = sixth ? this.near(Math.trunc(sixth[0]!), Math.trunc(sixth[1]!)) : this.farthest()
    let left = sx, right = sx, top = sy, bottom = sy, placed = 0, sumX = 0, sumY = 0
    const add = (x: number, y: number) => {
      if (placed >= wanted || x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return
      const i = y * w + x
      if (this.cell[i]! < 0 || this.standing[i]! >= 0) return
      this.fx[this.army] = x
      this.fy[this.army] = y
      this.team[this.army] = team
      this.standing[i] = this.army++
      placed++
      sumX += x
      sumY += y
    }
    while (placed < wanted) {
      for (let x = left; x <= right; x++) add(x, top)
      if (right < w - 2) right++
      for (let y = top; y <= bottom; y++) add(right, y)
      if (bottom < h - 2) bottom++
      for (let x = right; x >= left; x--) add(x, bottom)
      if (left > 1) left--
      for (let y = bottom; y >= top; y--) add(left, y)
      if (top > 1) top--
      if (left <= 1 && right >= w - 2 && top <= 1 && bottom >= h - 2) break
    }
    const [x, y] = placed ? this.near(Math.trunc(sumX / placed), Math.trunc(sumY / placed)) : [sx, sy]
    this.cursors.push({ x, y, keys: 0, active: placed > 0, value: 1_000_000 })
  }

  private open(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && !!this.floor.open[y * this.w + x]
  }

  /** The floor closest to a point. */
  near(x: number, y: number): [number, number] {
    if (this.open(x, y)) return [x, y]
    for (let r = 1; r < Math.max(this.w, this.h); r++) {
      for (let dx = -r; dx <= r; dx++) for (const dy of [-r, r]) if (this.open(x + dx, y + dy)) return [x + dx, y + dy]
      for (let dy = -r + 1; dy < r; dy++) for (const dx of [-r, r]) if (this.open(x + dx, y + dy)) return [x + dx, y + dy]
    }
    return [x, y]
  }

  /** Teams seven and eight start as far from everyone else as they can. */
  private farthest(): [number, number] {
    let best: [number, number] = [Math.trunc(this.w / 2), Math.trunc(this.h / 2)], most = 0
    for (let y = 2; y < this.h - 2; y += 4) {
      for (let x = 2; x < this.w - 2; x += 4) {
        if (!this.open(x, y)) continue
        const d = Math.min(...this.cursors.map(c => (x - c.x) ** 2 + (y - c.y) ** 2))
        if (d > most) {
          most = d
          best = [x, y]
        }
      }
    }
    return best
  }

  tick() {
    const { w, h, mesh, teams, clock } = this
    for (let t = 0; t < teams; t++) {
      const c = this.cursors[t]!
      if (!c.active) continue
      if (c.keys) {
        const x = Math.min(w - 2, Math.max(1, c.x + (c.keys & RIGHT ? 1 : 0) - (c.keys & LEFT ? 1 : 0)))
        const y = Math.min(h - 2, Math.max(1, c.y + (c.keys & DOWN ? 1 : 0) - (c.keys & UP ? 1 : 0)))
        const from = this.cell[c.y * w + c.x]!, to = this.cell[y * w + x]!
        if (from >= 0) mesh.seen[from * teams + t] = -1
        if (x !== c.x || y !== c.y || clock % 13 === 0) c.value--
        c.x = x
        c.y = y
        if (to >= 0) {
          mesh.cursorX[to * teams + t] = x
          mesh.cursorY[to * teams + t] = y
          mesh.seen[to * teams + t] = 1
        }
      }
    }
    for (let t = 0; t < teams; t++) {
      const c = this.cursors[t]!
      const n = this.cell[c.y * w + c.x]!
      if (c.active && n >= 0) mesh.grad[n * teams + t] = c.value
    }
    mesh.spread(clock)
    this.march()
    for (let t = 0; t < teams; t++) if (!this.count[t]) this.cursors[t]!.active = false
    this.clock++
  }

  private march() {
    const { w, mesh, teams, clock, cell, standing, fx, fy, health, team: side, army } = this
    const { attack, defense, fresh } = STRENGTH
    const tries = TRIES[Math.trunc(clock / 3) % 2]!
    let sense = 0
    let start = Math.trunc(clock / 6) % DIRS
    this.count.fill(0)

    const hit = (at: number, team: number, damage: number) => {
      const foe = cell[at]! < 0 ? -1 : standing[at]!
      if (foe < 0 || side[foe] === team) return false
      let left = health[foe]! - damage
      if (left < 0) {
        while (left < 0) left += fresh
        side[foe] = team
      }
      health[foe] = left
      return true
    }

    for (let f = 0; f < army; f++) {
      const team = side[f]!
      this.count[team]!++
      start = start < DIRS - 1 ? start + 1 : 0
      const x = fx[f]!, y = fy[f]!
      const here = y * w + x
      const n = cell[here]!
      const m = n * teams + team
      const seen = mesh.seen[m]!
      if (seen >= 0) {
        const cx = mesh.cursorX[m]!, cy = mesh.cursorY[m]!
        const side4 = (cy < y ? 1 : 0) + (cx > x ? 2 : 0) + (cy > y ? 4 : 0) + (cx < x ? 8 : 0)
        mesh.dir[m] = side4 ? CLOSE[(side4 - 1) * 2 + (sense & 1)]! : start
        sense++
      } else if (-seen < clock) {
        mesh.dir[m] = mesh.downhill(n, team, sense & 1, start)
        mesh.seen[m] = -clock
        sense++
      }

      const row = mesh.dir[m]! * 5
      let moved = false
      for (let p = 0; p < 5; p++) {
        const d = tries[row + p]!
        const to = here + DIR_Y[d]! * w + DIR_X[d]!
        if (cell[to]! >= 0 && standing[to]! < 0) {
          standing[here] = -1
          standing[to] = f
          fx[f] = x + DIR_X[d]!
          fy[f] = y + DIR_Y[d]!
          moved = true
          break
        }
      }
      if (moved) continue

      // Boxed in: fight what is ahead, then what is beside it, else patch up the friend in front.
      const ahead = here + DIR_Y[tries[row]!]! * w + DIR_X[tries[row]!]!
      if (hit(ahead, team, attack)) continue
      if (hit(here + DIR_Y[tries[row + 1]!]! * w + DIR_X[tries[row + 1]!]!, team, attack >> 4)) continue
      if (hit(here + DIR_Y[tries[row + 2]!]! * w + DIR_X[tries[row + 2]!]!, team, attack >> 4)) continue
      const friend = cell[ahead]! < 0 ? -1 : standing[ahead]!
      if (friend >= 0) health[friend] = Math.min(FULL - 1, health[friend]! + defense)
    }
  }

  /** The only team with fighters left, or -1 while the battle goes on. */
  winner() {
    let last = -1
    for (let t = 0; t < this.teams; t++) {
      if (!this.count[t]) continue
      if (last >= 0) return -1
      last = t
    }
    return last
  }

  /** A number that differs as soon as two battles differ. */
  checksum() {
    let sum = this.clock
    for (let f = 0; f < this.army; f++) {
      sum = Math.imul(sum ^ this.fx[f]!, 16777619)
      sum = Math.imul(sum ^ this.fy[f]!, 16777619)
      sum = Math.imul(sum ^ this.health[f]!, 16777619)
      sum = Math.imul(sum ^ this.team[f]!, 16777619)
    }
    return sum >>> 0
  }
}

/** Liquid War 5's strengths at the default settings, where every team fights equally well. */
const root4 = (power: number) => {
  const fixed = (v: number) => Math.trunc(Math.sqrt(v / 65536) * 65536)
  return fixed(fixed(2 ** power))
}
const STRENGTH = {
  attack: Math.min(FULL - 1, Math.trunc(root4(8) / 8)),
  defense: Math.max(1, Math.trunc(root4(8) / 256)),
  fresh: Math.min(FULL - 1, Math.trunc(root4(8) / 4))
}
