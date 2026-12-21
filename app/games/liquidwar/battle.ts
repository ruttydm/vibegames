// SPDX-License-Identifier: GPL-2.0-or-later
import { DOWN, LEFT, LiquidWar, RIGHT, UP, type Floor, type Rules } from './engine'

/** Battle ticks per second, as on the original server. */
export const RATE = 20

export interface Orders {
  seed: number
  /** One entry per team; the first `people` are played by people, the rest by the computer. */
  names: string[]
  people: number
  rules: Rules
}

export type Order = number | [x: number, y: number]

const WORD = (1n << 64n) - 1n
interface Plan { x: number; y: number; go: number; rest: number }

/** One round: the engine and its computer players. The same orders and keys always give the same round. */
export class Battle extends LiquidWar {
  private seed: bigint
  private plans: Plan[]
  /** The last team standing, once there is one. */
  won = -1

  constructor(floor: Floor, readonly orders: Orders) {
    super(floor, orders.names.length, { ...orders.rules })
    this.seed = BigInt(orders.seed || 1)
    this.plans = orders.names.map(() => ({ x: 0, y: 0, go: 0, rest: 0 }))
  }

  private random(below: number) {
    this.seed ^= this.seed << 13n & WORD
    this.seed ^= this.seed >> 7n
    this.seed ^= this.seed << 17n & WORD
    return Number(this.seed % BigInt(below))
  }

  /** What a player wants: keys to hold, or a spot to go to. */
  lead(team: number, order: Order) {
    const cursor = this.cursors[team]!
    cursor.keys = typeof order === 'number' ? order : 0
    cursor.aim = typeof order === 'number' ? undefined : { x: order[0], y: order[1] }
  }

  step() {
    if (this.won >= 0) return
    for (let team = this.orders.people; team < this.teams; team++) this.cursors[team]!.keys = this.think(team)
    this.tick()
    if (this.clock <= 100) return
    const last = this.team[0]!
    if (this.team.every(team => team === last)) this.won = last
  }

  /** Go for one of the nearest enemies in a random handful, then hold still while the army piles in. */
  private think(team: number) {
    const plan = this.plans[team]!, { x, y } = this.cursors[team]!
    const towards = () => (y > plan.y ? UP : 0) | (y < plan.y ? DOWN : 0) | (x < plan.x ? RIGHT : 0) | (x > plan.x ? LEFT : 0)
    if (plan.rest > 0) {
      plan.rest--
      return 0
    }
    if (plan.go > 0) {
      const there = Math.abs(x - plan.x) <= 2 && Math.abs(y - plan.y) <= 2
      plan.go = there ? 0 : plan.go - 1
      if (!plan.go) plan.rest = 40 + this.random(80)
      return there ? 0 : towards()
    }
    const seen: { x: number; y: number; far: number }[] = []
    for (let i = 0; i < 10_000 && seen.length < 20; i++) {
      const f = this.random(this.army)
      if (this.health[f]! <= 0 || this.team[f] === team) continue
      const spot = { x: this.fx[f]!, y: this.fy[f]! }
      seen.push({ ...spot, far: Math.abs(spot.x - x) + Math.abs(spot.y - y) })
    }
    if (!seen.length) return 0
    seen.sort((a, b) => a.far - b.far)
    const pick = seen[this.random(Math.min(5, seen.length))]!
    plan.x = pick.x
    plan.y = pick.y
    plan.go = Math.min(100, Math.max(Math.abs(pick.x - x), Math.abs(pick.y - y))) + 5
    return towards()
  }
}
