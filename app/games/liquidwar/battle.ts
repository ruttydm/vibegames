// SPDX-License-Identifier: GPL-2.0-or-later
import type { Engine, Floor, Rules } from './engine'

/** Battle ticks per second, as on the original server. */
export const RATE = 20

export interface Orders {
  seed: number
  /** One entry per team; the first `people` are played by people, the rest by the computer. */
  names: string[]
  people: number
  rules: Rules
}

/** Keys to hold, or a spot to go to. */
export type Order = number | [x: number, y: number]

export interface Cursor { x: number; y: number; active: boolean }

/** One round, played by the Rust engine in rust/. The same orders always give the same round. */
export class Battle {
  /** Ticks, counted from 2 as in the original. */
  clock = 2
  /** The last team standing, once there is one. */
  won = -1
  readonly w: number
  readonly h: number
  /** Fighters in all. The four lists after it have one entry each, and look straight into the engine's memory. */
  readonly army: number
  readonly fx: Int16Array
  readonly fy: Int16Array
  readonly health: Int16Array
  readonly team: Int8Array
  /** Fighters per team, as counted during the last tick. */
  readonly count: Int32Array
  readonly cursors: Cursor[]
  private readonly marks: Int32Array

  private constructor(private engine: Engine, private self: number, floor: Floor, readonly orders: Orders) {
    const { buffer } = engine.memory, teams = orders.names.length
    this.w = floor.w
    this.h = floor.h
    this.army = engine.army(self)
    this.fx = new Int16Array(buffer, engine.fx(self), this.army)
    this.fy = new Int16Array(buffer, engine.fy(self), this.army)
    this.health = new Int16Array(buffer, engine.health(self), this.army)
    this.team = new Int8Array(buffer, engine.sides(self), this.army)
    this.count = new Int32Array(buffer, engine.count(self), teams)
    this.marks = new Int32Array(buffer, engine.cursors(self), teams * engine.cursor_size())
    this.cursors = orders.names.map(() => ({ x: 0, y: 0, active: true }))
    this.look()
  }

  /** `module` is engine.wasm. Every battle gets memory of its own, which goes when the battle does. */
  static async open(module: WebAssembly.Module, floor: Floor, orders: Orders) {
    const engine = (await WebAssembly.instantiate(module)).exports as unknown as Engine
    const { w, h, open } = floor, { names, people, seed, rules } = orders
    const at = engine.floor(open.length)
    new Uint8Array(engine.memory.buffer, at, open.length).set(open)
    const { attack, defense, health, influence, army, speed } = rules
    const self = engine.open(at, w, h, names.length, people, seed, attack, defense, health, influence, army, speed)
    return new Battle(engine, self, floor, orders)
  }

  private look() {
    const size = this.engine.cursor_size()
    this.cursors.forEach((cursor, team) => {
      cursor.x = this.marks[team * size]!
      cursor.y = this.marks[team * size + 1]!
      cursor.active = !!this.marks[team * size + 2]
    })
  }

  step() {
    if (this.won >= 0) return
    this.won = this.engine.step(this.self)
    this.clock++
    this.look()
  }

  lead(team: number, order: Order) {
    if (typeof order === 'number') this.engine.lead(this.self, team, order, 0, 0)
    else this.engine.lead(this.self, team, 0, ...order)
  }

  /** Whether the computer plays this team from now on, or a person. */
  hand(team: number, computer: boolean) {
    this.engine.hand(this.self, team, computer)
  }

  /** Cursor pixels per tick. */
  set speed(pixels: number) {
    this.engine.speed(this.self, pixels)
  }

  /** The floor closest to a point. */
  near(x: number, y: number): [number, number] {
    const spot = this.engine.near(this.self, x, y)
    return [spot & 0xffff, spot >> 16]
  }

  /** A number that differs as soon as two battles differ. */
  checksum() {
    return this.engine.checksum(this.self) >>> 0
  }
}
