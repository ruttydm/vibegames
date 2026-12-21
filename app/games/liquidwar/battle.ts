// SPDX-License-Identifier: GPL-2.0-or-later
import { DOWN, LEFT, LiquidWar, RIGHT, UP, type Floor } from './engine'

/** Battle ticks per second. Rooms send three ticks per message. */
export const RATE = 60

export interface Orders {
  seed: number
  /** One entry per team; the first `people` are played by people, the rest by the computer. */
  names: string[]
  people: number
  minutes: number
}

export const heading = (dx: number, dy: number, slack = 0) =>
  (dy < -slack ? UP : 0) | (dy > slack ? DOWN : 0) | (dx > slack ? RIGHT : 0) | (dx < -slack ? LEFT : 0)

interface Plan { x: number; y: number; go: number; rest: number }

/** One round: the engine, its computer players and the clock. The same orders and keys always give the same round. */
export class Battle extends LiquidWar {
  readonly limit: number
  private seed: number
  private plans = new Map<number, Plan>()
  /** Set once the round is decided. */
  won = -1

  constructor(floor: Floor, readonly orders: Orders) {
    super(floor, orders.names.length)
    this.limit = orders.minutes * 60 * RATE
    this.seed = orders.seed | 0 || 1
    for (let t = orders.people; t < this.teams; t++) this.enlist(t)
  }

  get played() {
    return this.clock - 2
  }

  /** Let the computer take over a team. */
  enlist(team: number) {
    this.plans.set(team, { x: 0, y: 0, go: 0, rest: this.random(RATE) })
  }

  private random(below: number) {
    this.seed ^= this.seed << 13
    this.seed ^= this.seed >>> 17
    this.seed ^= this.seed << 5
    return (this.seed >>> 0) % below
  }

  step() {
    if (this.won >= 0) return
    for (const [team, plan] of this.plans) this.think(team, plan)
    this.tick()
    this.won = this.winner()
    if (this.won < 0 && this.played >= this.limit) this.won = this.count.indexOf(Math.max(...this.count))
  }

  /** Go for one of the nearest enemies in a random handful, then hold still while the army piles in. */
  private think(team: number, plan: Plan) {
    const cursor = this.cursors[team]!
    cursor.keys = 0
    if (!cursor.active) return
    if (plan.rest > 0) {
      plan.rest--
      return
    }
    if (!plan.go) {
      const seen: [number, number, number][] = []
      for (let i = 0; i < 400 && seen.length < 20; i++) {
        const f = this.random(this.army)
        if (this.team[f] !== team) seen.push([this.fx[f]!, this.fy[f]!, Math.abs(this.fx[f]! - cursor.x) + Math.abs(this.fy[f]! - cursor.y)])
      }
      if (!seen.length) return
      seen.sort((a, b) => a[2] - b[2])
      const [x, y] = seen[this.random(Math.min(5, seen.length))]!
      plan.x = x
      plan.y = y
      plan.go = Math.min(100, Math.max(Math.abs(x - cursor.x), Math.abs(y - cursor.y))) + 5
    }
    plan.go--
    cursor.keys = heading(plan.x - cursor.x, plan.y - cursor.y)
    if (!plan.go || (Math.abs(plan.x - cursor.x) <= 2 && Math.abs(plan.y - cursor.y) <= 2)) {
      plan.go = 0
      plan.rest = 40 + this.random(80)
    }
  }
}
