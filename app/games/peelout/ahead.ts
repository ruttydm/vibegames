import { Peel, type News, type World } from './engine'
import { FPS, SUBS, type Order } from './keys'
import { clamp } from './maths'
import type { Beat } from '../battle'

/** What a screen draws: two moments next to each other, how far it is between them, and what is left of a correction. */
export interface Frame {
  a: World
  b: World
  k: number
  /** Per potato: how far it is still drawn from where it really is */
  off: [number, number, number][]
}
/** What you hear and see of yourself before the server knows it */
const OWN = new Set(['jump', 'land', 'roll', 'lift', 'throw', 'miss', 'take'])
/** The fewest ticks that an order should be early, at the server */
const EARLY = 1.5
/** Corrections fade this quickly, in seconds */
const SETTLE = .085

/**
 * The game on this screen. The world of the server is always a moment old, so your own potato runs ahead of it:
 * the same engine plays on with the keys you already pressed, and starts again from every beat that comes in.
 * The engine waits with an order until its tick, so when it arrives in time the two agree exactly.
 */
export class Ahead {
  /** What is true for everybody */
  readonly peel: Peel
  /** What this player sees */
  private ghost: Peel
  private was: World
  /** Orders that the server hasn't returned yet */
  private mine: Order[] = []
  private keys = 0
  private sent = 0
  /** The moment that is on the screen, in ticks */
  private at: number
  private early: { at: number; by: number }[] = []
  private played: { kind: string; at: number }[] = []
  private furthest = 0
  private off: [number, number, number][] = [[0, 0, 0], [0, 0, 0]]
  /** For the TV: the last seconds, to show them again */
  readonly tape: World[] = []
  /** For tests: how big the corrections are, and how far we run ahead */
  readonly stats = { lead: 0, early: 0, worst: 0, total: 0, beats: 0, late: 0 }

  /** `team` is -1 for a screen without a player. Without `send` the game runs here, and nobody has to wait for anybody. */
  constructor(seed: number, people: number, readonly team: number, private news: (news: News) => void, private send?: (order: Order) => void, act = 0, scenes = true) {
    this.peel = new Peel(seed, people, act, scenes)
    this.ghost = this.peel.ahead()
    this.was = this.ghost.s
    this.at = this.peel.s.clock + (send && team >= 0 ? 6 : 0)
  }
  get local() { return !this.send && this.team >= 0 }

  /** The keys that are down now. A turn can wait a moment, a press can't. */
  hold(keys: number) {
    this.keys = keys
  }

  /** What the server sent. In a `hurry`, after a while away, only the rules run. */
  beat(beat: Beat<Order>, hurry = false) {
    const { peel, team } = this, from = peel.s.clock
    for (const [who, [at, keys]] of beat.orders) {
      if (who !== team) continue
      this.early.push({ at: from, by: at - from })
      const mine = this.mine.findIndex(o => o[0] === at && o[1] === keys)
      if (mine >= 0) this.mine.splice(0, mine + 1)
    }
    for (const [who] of beat.hands ?? []) if (who === team) {
      this.mine = []
      this.sent = -99
    }
    for (const [who, [at, keys]] of beat.orders) peel.order(who, at, keys)
    for (const [who, computer] of beat.hands ?? []) peel.hand(who, computer)
    for (let i = 0; i < SUBS; i++) {
      peel.tick()
      if (team < 0 && !hurry) this.record()
    }
    if (hurry) {
      this.hurried = true
      peel.news = []
      return
    }
    if (this.hurried) this.afresh()
    for (const news of peel.news) this.tell(news)
    peel.news = []
    if (team < 0) return
    this.early = this.early.filter(o => from - o.at < FPS * 1.5)
    this.again()
  }
  /** Nothing from before is worth keeping: start again from what is true now. */
  private afresh() {
    const { peel } = this
    this.hurried = false
    this.ghost = peel.ahead()
    this.was = this.ghost.s
    this.at = peel.s.clock + (this.team < 0 ? -3 : 6)
    this.mine = []
    this.early = []
    this.played = []
    this.tape.length = 0
    this.furthest = peel.s.clock
    this.sent = -99
    this.held = peel.s.spuds[this.team as 0 | 1]?.keys ?? 0
    for (const o of this.off) o.fill(0)
  }
  private tell(news: News) {
    if (news.who === this.team && OWN.has(news.kind)) {
      const i = this.played.findIndex(o => o.kind === news.kind && Math.abs(o.at - this.peel.s.clock) < 24)
      if (i >= 0) return void this.played.splice(i, 1)
    }
    this.news(news)
  }
  private record() {
    const world = this.peel.ahead().s
    this.tape.push(world)
    if (this.tape.length > FPS * 5) this.tape.splice(0, this.tape.length - FPS * 5)
  }

  /** From the truth to now, once more */
  private again() {
    const until = Math.max(Math.floor(this.at), this.peel.s.clock), old = this.pose(), { act, phase } = this.ghost.s
    this.ghost = this.peel.ahead()
    for (const [at, keys] of this.mine) this.ghost.order(this.team, at, keys)
    this.was = this.ghost.s
    while (this.ghost.s.clock < until) this.forward()
    const now = this.pose(), { stats } = this
    stats.beats++
    stats.lead = until - this.peel.s.clock
    if (act !== this.ghost.s.act || phase !== this.ghost.s.phase) return
    for (let i = 0; i < 2; i++) {
      const [x, y, z] = [old[i]![0] - now[i]![0], old[i]![1] - now[i]![1], old[i]![2] - now[i]![2]], far = Math.sqrt(x * x + y * y + z * z)
      if (i === this.team) {
        stats.total += far
        stats.worst = Math.max(stats.worst, far)
      }
      const o = this.off[i]!
      // Somebody who fell and is back is simply there
      if (far > 4) o.fill(0)
      else {
        o[0] += x
        o[1] += y
        o[2] += z
      }
    }
  }
  private pose(): [number, number, number][] {
    const k = clamp(this.at - Math.floor(this.at), 0, 1), a = this.was.spuds, b = this.ghost.s.spuds
    return b.map((o, i) => [a[i]!.x + (o.x - a[i]!.x) * k, a[i]!.y + (o.y - a[i]!.y) * k, a[i]!.z + (o.z - a[i]!.z) * k])
  }
  private forward() {
    this.was = this.ghost.ahead().s
    this.ghost.tick()
    const { clock } = this.ghost.s
    if (clock > this.furthest) {
      this.furthest = clock
      for (const news of this.ghost.news) if (news.who === this.team && OWN.has(news.kind)) {
        this.played.push({ kind: news.kind, at: clock })
        this.news(news)
      }
      this.played = this.played.filter(o => clock - o.at < FPS * 2)
    }
    this.ghost.news = []
  }

  /** On with the clock, by so many seconds */
  run(seconds: number) {
    const { peel, team } = this, step = Math.min(seconds, .25) * FPS, fade = Math.exp(-seconds / SETTLE)
    for (const o of this.off) for (let i = 0; i < 3; i++) o[i]! *= fade
    if (team < 0) {
      // A little behind, so there is always a next moment to go to
      const last = peel.s.clock, back = last - this.at
      this.at = back > 30 || back < 0 ? last - 3 : this.at + step * (1 + clamp((back - 3) * .06, -.35, .5))
      this.at = Math.min(this.at, last)
      return
    }
    if (!this.send) {
      this.at += step
      for (let n = 0; peel.s.clock < Math.floor(this.at) && n < 15; n++) {
        peel.order(team, peel.s.clock, this.keys)
        this.was = peel.ahead().s
        peel.tick()
        for (const news of peel.news) this.news(news)
        peel.news = []
      }
      this.at = Math.min(this.at, peel.s.clock + 1)
      return
    }
    // The server counts to three before its first beat, and an order from long ago is no use to it
    if (!peel.s.clock || this.hurried) return
    // Early enough for the slowest order of the last moments, and not earlier
    const { clock } = peel.s, least = this.early.reduce((a, o) => Math.min(a, o.by), 99)
    this.stats.early = least
    let rate = 1
    if (least < 99) {
      if (least < 0) {
        this.stats.late++
        this.at += Math.min(4, -least + .5)
        this.early = this.early.map(o => ({ at: o.at, by: o.by + Math.min(4, -least + .5) }))
      } else rate = 1 + clamp((EARLY - least) * .012, -.25, .05)
    }
    this.at = clamp(this.at + step * rate, clock + 1, clock + FPS * .9)
    const until = Math.floor(this.at)
    while (this.ghost.s.clock < until) {
      const { clock } = this.ghost.s, last = this.mine.at(-1)?.[1] ?? this.held, turned = (this.keys & 127) !== (last & 127), pressed = this.keys >> 7 !== last >> 7, still = !(this.keys & 127) !== !(last & 127)
      if (pressed || still || (turned && clock - this.sent >= 2) || clock - this.sent >= 10) {
        const order: Order = [clock, this.keys]
        this.sent = clock
        this.held = this.keys
        this.mine.push(order)
        this.ghost.order(team, ...order)
        this.send(order)
      }
      this.forward()
    }
  }
  private held = 0
  private hurried = false

  /** What to draw now */
  frame(): Frame {
    if (this.team < 0) {
      const { tape } = this, last = tape.length - 1
      if (last < 1) return { a: this.peel.s, b: this.peel.s, k: 1, off: this.off }
      const i = clamp(last - (this.peel.s.clock - this.at), 0, last - .0001), n = Math.floor(i)
      return { a: tape[n]!, b: tape[n + 1]!, k: i - n, off: this.off }
    }
    return { a: this.was, b: this.send ? this.ghost.s : this.peel.s, k: clamp(this.at - Math.floor(this.at), 0, 1), off: this.off }
  }
}
