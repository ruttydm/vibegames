/** The birds that always live here. They fly with the same wings as everybody else, sit on wires, and do what birds do above people. */
import { bird, type BirdId } from './birds'
import type { Town } from './engine'
import { fly, hatch, sit, type Flyer, type Wishes } from './flight'
import { people, whereIs } from './folk'
import { floor, perches, solidAt, type Perch } from './land'
import { clamp, turn } from './maths'
import { MODES, type Wing } from './room'
import { CLASSIC } from './rules'

/** Names nobody has to be ashamed of */
export const LOCALS: [name: string, bird: BirdId][] = [['Gary', 'gull'], ['Colin', 'pigeon'], ['Peep', 'sparrow'], ['Lady Tchak', 'magpie'], ['Zip', 'swift'], ['Bernice', 'goose'], ['Dusk', 'owl'], ['Maracas', 'parrot'], ['Coo Ripken', 'pigeon'], ['Salt', 'gull'], ['Pepper', 'gull'], ['Dot', 'sparrow']]
export const wingOf = (f: Flyer, ride = -1): Wing => [f.x, f.y, f.z, f.h, f.g, f.bank, f.v, MODES.indexOf(f.mode), Math.min(9, f.beat), f.tuck, f.pace, ride, f.roll ? f.roll * f.rolls : 0]
const NICE = perches.filter(p => p.kind !== 'bench' && Math.hypot(p.x + 20, p.z - 10) < 210)

export class Local {
  readonly f: Flyer
  private goal: { x: number; y: number; z: number; perch?: Perch } = { x: 0, y: 30, z: 0 }
  private until = 0
  private next = 0
  private flaps = 0
  constructor(readonly id: number, readonly kind: BirdId, private chance: () => number = Math.random) {
    this.f = hatch()
    sit(this.f, this.pick(), chance() * 6)
    this.until = chance() * 12
  }
  private pick(at?: { x: number; z: number }) {
    const list = at ? NICE.filter(p => Math.hypot(p.x - at.x, p.z - at.z) < 30) : NICE
    return (list.length ? list : NICE)[Math.floor(this.chance() * (list.length || NICE.length))]!
  }
  /** One step of its life. `others` are who it likes to be near. */
  live(town: Town, dt: number, t: number) {
    const { f, chance } = this, b = bird(this.kind)
    if (f.mode === 'tumble') return fly(f, b, { turn: 0, lean: 0, flap: false }, dt, t)
    if (f.mode !== 'air') {
      // Time to go? Take off, and decide on the way
      const wish: Wishes = { turn: 0, lean: 0, flap: false }
      if (!this.until) this.until = t + 5 + chance() * 16
      if (t > this.until || f.mode === 'water' || f.mode === 'ground') {
        this.until = 0
        this.choose(town, t)
        f.h = Math.atan2(this.goal.x - f.x, f.z - this.goal.z)
        wish.flap = true
      }
      return fly(f, b, wish, dt, t)
    }
    const { goal } = this, dx = goal.x - f.x, dz = goal.z - f.z, flat = Math.hypot(dx, dz)
    if (goal.perch ? flat < 12 && Math.abs(goal.y - f.y) < 7 && this.next < t : flat < 14) {
      if (goal.perch) {
        f.to = goal.perch
        this.next = t + 4
      } else this.choose(town, t)
    }
    if (f.to) return fly(f, b, { turn: 0, lean: 0, flap: false }, dt, t)
    // Over the roofs until it is nearly there
    const safe = Math.max(goal.y, flat > 26 ? 24 : goal.y + flat * .25), up = safe - f.y, aim = { h: Math.atan2(dx, -dz), g: clamp(up / 16, -.55, .45) }, sin = Math.sin(f.h), cos = Math.cos(f.h)
    for (const far of [4, 8, 13]) if (solidAt(f.x + sin * far, f.y + Math.sin(f.g) * far * .5, f.z - cos * far, 1)) {
      aim.g = .9
      const left = solidAt(f.x + Math.sin(f.h - .7) * far, f.y, f.z - Math.cos(f.h - .7) * far, 1)
      aim.h = turn(f.h + (left ? .9 : -.9))
      break
    }
    this.flaps -= dt
    if (this.flaps < -.9 - chance() && (up > 1 || f.v < b.cruise * .8)) this.flaps = .5 + chance() * .9
    fly(f, b, { turn: 0, lean: 0, flap: this.flaps > 0 || up > 7 || aim.g > .8, aim }, dt, t)
    // Oops
    if (this.next < t && f.y < 34) {
      this.next = t + 1.5
      const fall = Math.sqrt(2 * Math.max(0, f.y - floor(f.x, f.z, f.y).y) / 9.8), x = f.x + sin * f.v * .55 * fall, z = f.z - cos * f.v * .55 * fall
      if (chance() < .4 && people.some((p) => {
        const at = whereIs(p, town.state.people[p.id]!, t + fall)
        return Math.hypot(at.x - x, at.z - z) < 1.6
      })) {
        town.hear(this.id, { poop: [f.x, f.y - .2, f.z], v: [sin * f.v * .55, 0, -cos * f.v * .55], t, ink: CLASSIC }, t)
        this.next = t + 14
      }
    }
  }
  private choose(town: Town, _t: number) {
    const { chance } = this, friend = town.state.seats.filter(s => s.id !== this.id && !s.away && s.wing[7] === 2)[0]
    // It likes company, a good wire, and a round over town
    const roll = chance(), perch = roll < .3 && friend ? this.pick({ x: friend.wing[0], z: friend.wing[2] }) : roll < .7 ? this.pick() : undefined
    this.goal = perch ? { x: perch.x, y: perch.y, z: perch.z, perch } : { x: -20 + (chance() - .5) * 260, y: 14 + chance() * 30, z: 10 + (chance() - .5) * 240 }
  }
}
/** Lets the locals live, and tells the town where they are */
export class Locals {
  private list: Local[] = []
  constructor(private town: Town, private chance: () => number = Math.random) {}
  /** Keep this many around. Ids from 500 up are theirs. */
  fill(n: number, t: number) {
    while (this.list.length > n) this.town.leave(this.list.pop()!.id, t)
    while (this.list.length < n) {
      const used = new Set(this.town.state.seats.map(s => s.id))
      let id = 500
      while (used.has(id)) id++
      const [name, kind] = LOCALS[(id - 500) % LOCALS.length]!, local = new Local(id, kind, this.chance)
      this.list.push(local)
      this.town.enter({ id, name, bird: kind, bot: true, wing: wingOf(local.f), at: t }, t)
    }
  }
  live(dt: number, t: number) {
    for (const local of this.list) {
      local.live(this.town, dt, t)
      const seat = this.town.seat(local.id)
      if (seat) Object.assign(seat, { wing: wingOf(local.f), at: t })
    }
  }
}
