import { think } from './bot'
import { newCook, tickCook, type Cook } from './cook'
import { DT, FPS, GRAB, JUMP, KEYS, PAUSE, ROLL, SUBS, type Order } from './keys'
import { clamp, copy, DIRS, gap, near } from './maths'
import { ROOMS } from './rooms'
import { READY, SCENES, type SceneId } from './scenes'
import { GROUND, push, topAt, touch, type Solid } from './solids'

/** How a potato moves. One unit is about its own height. */
export const MOVE = {
  run: 7.6, speedUp: 78, slowDown: 62, air: 36, airSlow: 7,
  jump: 11.2, rise: 27, cut: 62, fall: 38, most: 25, coyote: 6, early: 8,
  roll: 12.4, rollFor: 30, rollLeast: 9.2, rollWait: 14, step: .37, hop: .95,
  swim: 4, toss: [11, 14.2] as const, throwUp: 30, carrying: .84, prized: .78, hauling: .5
}
export const R = .46, TALL = 1.1, LOW = .78

export interface Spud {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  /** Where it faces */
  fx: number; fz: number
  keys: number
  queue: Order[]
  bot: boolean
  /** What it stands on: an index in `fixed`, 1000 and up for `movers`, -1 in the air */
  on: number
  air: number
  early: number
  /** Ticks left of a roll, and until the next one */
  roll: number
  wait: number
  rollX: number; rollZ: number
  /** Ticks that Shift was held while standing still: an ordinary potato from 8 on */
  still: number
  /** In the hands of the other one */
  held: boolean
  /** A thing's index, 100 for the friend, -1 for empty hands */
  hands: number
  /** Presses to get out of somebody's hands */
  wriggle: number
  /** Thrown and not landed yet */
  fly: number
  stun: number
  /** Under the sieve: ticks until it gets out by itself */
  jail: number
  /** Frozen in a block of ice */
  ice: boolean
  /** Ticks until it drops back in after a fall */
  gone: number
  wet: number; flour: number; hot: number; butter: number
  /** How much of you Bernard has seen, 0 to 1 */
  seen: number
  swim: boolean
  /** Ticks since a tackle, when nobody may take the prize from or with you */
  cool: number
  /** Where a fall puts you back */
  sx: number; sy: number; sz: number
}
export interface Thing {
  kind: 'prize' | 'pin' | 'pea' | 'crumb' | 'pat'
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  r: number
  /** Whose hands it is in, -1 for nobody's */
  by: number
  /** Ticks that nobody can take it */
  cool: number
  /** Waits in its place until somebody takes it */
  fast: boolean
  off: boolean
}
export type Count = 'thrown' | 'caught' | 'tackles' | 'hid' | 'rolled' | 'drops' | 'freed' | 'far'
export type Phase = 'scene' | 'play' | 'won' | 'end'

/** Everything that changes, as plain data, so a screen can copy it and look ahead. */
export interface World {
  /** Ticks since the start. Orders count by this clock, which runs on in a pause; the game itself goes by `t`. */
  clock: number
  paused: boolean
  t: number
  seed: number
  act: number
  phase: Phase
  /** Ticks in this phase, and in this step of the room */
  pt: number
  step: number
  st: number
  scene: SceneId
  skips: boolean[]
  spuds: [Spud, Spud]
  things: Thing[]
  movers: Solid[]
  cook: Cook
  /** Rooms keep their own numbers here */
  n: Record<string, number>
  /** Who won each room's sticker, -1 when it was given away */
  won: number[]
  /** Who gave the sticker away in the freezer */
  hero: number
  counts: [Record<Count, number>, Record<Count, number>]
  /** How many people play; the rest is the computer */
  people: number
}
/** Something happened that a screen wants to show or play. `who` is a player, or -1. */
export interface News { kind: string; who: number; x: number; y: number; z: number; much: number }

const newSpud = (bot: boolean): Spud => ({
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: 1, fz: 0, keys: 0, queue: [], bot, on: -1, air: 0, early: 0, roll: 0, wait: 0, rollX: 1, rollZ: 0, still: 0, held: false, hands: -1, wriggle: 0,
  fly: 0, stun: 0, jail: 0, ice: false, gone: 0, wet: 0, flour: 0, hot: 0, butter: 0, seen: 0, swim: false, cool: 0, sx: 0, sy: 0, sz: 0
})
const counts = (): Record<Count, number> => ({ thrown: 0, caught: 0, tackles: 0, hid: 0, rolled: 0, drops: 0, freed: 0, far: 0 })
export const FRIEND = 100

export class Peel {
  s: World
  /** What happened in the last steps. The screen empties it. */
  news: News[] = []
  /** Solid things that never move, per room */
  fixed: Solid[] = []
  /** The screen looks ahead with a copy; that one keeps quiet. */
  constructor(seed = 1, people = 2, act = 0, scenes = true) {
    this.s = {
      clock: 0, paused: false, t: 0, seed: Math.floor(seed) % 2147483646 + 1, act, phase: 'scene', pt: 0, step: 0, st: 0, scene: 'prologue', skips: [false, false], spuds: [newSpud(people < 1), newSpud(people < 2)],
      things: [], movers: [], cook: newCook(), n: {}, won: [], hero: -1, counts: [counts(), counts()], people
    }
    this.enter(act)
    if (scenes) this.play(ROOMS[act]!.scene)
    else this.s.phase = 'play'
  }

  /** The same world, to look ahead in. */
  ahead() {
    const other = Object.create(Peel.prototype) as Peel
    other.s = copy(this.s)
    other.news = []
    other.fixed = this.fixed
    return other
  }
  get room() { return ROOMS[this.s.act]! }

  /** Chance for the rules, the same in every browser */
  rnd(least = 0, most = 1) {
    this.s.seed = this.s.seed * 16807 % 2147483647
    return least + (most - least) * (this.s.seed / 2147483647)
  }
  say(kind: string, who = -1, x = 0, y = 0, z = 0, much = 1) {
    this.news.push({ kind, who, x, y, z, much })
  }
  solid(on: number): Solid | undefined {
    return on < 0 ? undefined : on >= 1000 ? this.s.movers[on - 1000] : this.fixed[on]
  }
  mover(tag: string) {
    return this.s.movers.find(o => o.tag === tag)!
  }
  get prize() { return this.s.things.find(o => o.kind === 'prize') }
  /** Who carries the sticker, or -1 */
  get holder() { return this.prize?.by ?? -1 }

  // ---------------------------------------------------------------- the story

  enter(act: number) {
    const { s } = this
    s.act = act
    s.step = s.st = s.pt = 0
    s.things = []
    s.movers = []
    s.n = {}
    s.cook = newCook()
    const room = ROOMS[act]!
    this.fixed = room.fixed
    for (const i of [0, 1] as const) {
      const old = s.spuds[i], [x, y, z] = room.start[i]!
      s.spuds[i] = { ...newSpud(old.bot), keys: old.keys, queue: old.queue, x, y, z, sx: x, sy: y, sz: z }
    }
    room.begin(this)
  }
  play(scene: SceneId) {
    this.s.phase = 'scene'
    this.s.scene = scene
    this.s.pt = 0
    this.s.skips = [false, false]
  }
  /** On to the next thing to do in this room */
  next(step = this.s.step + 1) {
    this.s.step = step
    this.s.st = 0
    for (const o of this.s.spuds) {
      const at = this.room.checks?.[step]
      if (at) [o.sx, o.sy, o.sz] = at
    }
    this.say('step', -1, 0, 0, 0, step)
  }
  /** Somebody took the sticker out of the door, or nobody did. */
  finish(who: number) {
    const { s } = this
    if (s.phase !== 'play') return
    s.won[s.act] = who
    s.phase = 'won'
    s.pt = 0
    for (const o of s.spuds) o.seen = 0
    this.say('won', who, 0, 0, 0)
  }
  private onward() {
    const { s } = this
    if (s.act === ROOMS.length - 1) {
      s.pt = 0
      if (s.scene === 'ending') s.phase = 'end'
      else this.play('ending')
      return
    }
    this.enter(s.act + 1)
    this.play(this.room.scene)
  }

  // ---------------------------------------------------------------- the clock

  /** One beat of the server */
  step(orders: [team: number, order: Order][] = [], hands: [team: number, computer: boolean][] = []) {
    for (const [team, [at, keys]] of orders) this.order(team, at, keys)
    for (const [team, bot] of hands) this.hand(team, bot)
    for (let i = 0; i < SUBS; i++) this.tick()
  }
  /** To the computer, or back */
  hand(team: number, bot: boolean) {
    const o = this.s.spuds[team]
    if (o) Object.assign(o, { bot, keys: 0, queue: [] })
  }
  order(team: number, at: number, keys: number) {
    const o = this.s.spuds[team], t = this.s.clock
    // A player can ask for a moment that is still to come, but not for long.
    if (o && !o.bot && o.queue.length < 90) o.queue.push([clamp(at, t, t + FPS), keys])
  }

  tick() {
    const { s } = this
    for (const i of [0, 1] as const) {
      const o = s.spuds[i]
      while (o.queue.length && o.queue[0]![0] <= s.clock) {
        const keys = o.queue.shift()![1]
        // A key that went down and up within a tick still counts.
        const fresh = keys & ~o.keys & KEYS
        o.keys = keys
        if (fresh & PAUSE) {
          s.paused = !s.paused
          this.say('pause', i)
        }
        if (!s.paused) this.pressed(i, fresh & ~PAUSE)
      }
    }
    s.clock++
    if (s.paused) return
    s.t++
    s.pt++
    if (s.phase === 'scene') {
      const all = SCENES[s.scene], long = all.reduce((sum, shot) => sum + shot.long, 0) * FPS
      // Behind the title every screen makes the new room ready. Nobody may start to play before that is done.
      if (s.pt >= long || s.pt > (all[0]!.id === 'title' ? READY * FPS : 0) && s.spuds.every((o, i) => o.bot || s.skips[i])) {
        if (s.scene === 'ending') {
          s.phase = 'end'
          s.pt = 0
        } else if (s.scene === 'dazed') {
          s.phase = 'play'
          s.pt = 0
        } else {
          s.phase = 'play'
          s.pt = s.st = 0
          this.say('begin')
        }
      }
      return
    }
    if (s.phase === 'end') return
    if (s.phase === 'won') {
      if (s.pt > 4.5 * FPS) return this.onward()
    } else s.st++
    for (const o of s.movers) o.mx = o.my = o.mz = 0
    this.room.tick(this)
    for (const i of [0, 1] as const) if (s.spuds[i].bot && s.phase === 'play' && s.t % 2 === i) {
      const keys = think(this, i)
      const fresh = keys & ~s.spuds[i].keys & KEYS
      s.spuds[i].keys = keys
      this.pressed(i, fresh)
    }
    this.move(0)
    this.move(1)
    this.meet()
    this.carry()
    for (let i = 0; i < s.things.length; i++) this.roll(s.things[i]!)
    if (s.phase === 'play') tickCook(this)
  }

  // ---------------------------------------------------------------- keys

  private pressed(i: 0 | 1, keys: number) {
    const { s } = this, o = s.spuds[i]
    if (!keys) return
    if (s.phase === 'scene') {
      // Not with the jump that ended the last room
      if (keys & (JUMP | GRAB) && s.pt > 30) s.skips[i] = true
      return
    }
    if (o.jail) {
      o.jail = Math.max(1, o.jail - 22)
      this.say('rattle', i, o.x, o.y, o.z)
      return
    }
    if (o.ice) return this.say('rattle', i, o.x, o.y, o.z)
    if (o.gone || o.stun) return
    if (o.held) {
      if (keys & (JUMP | ROLL) && ++o.wriggle >= 2) {
        this.letGo(this.other(i))
        o.vy = 8
        o.fly = 0
      }
      return
    }
    if (keys & JUMP) o.early = MOVE.early
    if (keys & GRAB) this.grab(i)
    if (keys & ROLL) this.startRoll(i)
  }
  other(i: number): 0 | 1 { return i ? 0 : 1 }

  private startRoll(i: 0 | 1) {
    const o = this.s.spuds[i], [dx, dz] = DIRS[o.keys & 127] ?? [0, 0]
    if (o.wait || o.roll || o.hands === FRIEND || o.swim || (!dx && !dz)) return
    o.roll = MOVE.rollFor
    o.rollX = dx
    o.rollZ = dz
    const have = o.vx * dx + o.vz * dz, speed = Math.max(have, MOVE.roll * (o.hands >= 0 ? .84 : 1))
    o.vx = dx * speed
    o.vz = dz * speed
    o.fx = dx
    o.fz = dz
    this.s.counts[i].rolled++
    this.say('roll', i, o.x, o.y, o.z)
  }

  /** E: take what is in reach, or throw what you hold. */
  private grab(i: 0 | 1) {
    const { s } = this, o = s.spuds[i], friend = s.spuds[this.other(i)]
    if (this.room.grab?.(this, i)) return
    if (o.hands >= 0) return this.toss(i)
    let best = -1, least = 1.75
    for (let n = 0; n < s.things.length; n++) {
      const it = s.things[n]!
      if (it.off || it.by >= 0 || it.cool || it.kind === 'crumb' || (it.kind === 'prize' && o.cool)) continue
      // The thing you look at wins from the thing behind you
      const d = gap(o.x, o.z, it.x, it.z) + Math.abs(o.y + .5 - it.y) * .6 - (it.kind === 'prize' || it.kind === 'pin' ? .5 : 0)
      if (d < least) {
        least = d
        best = n
      }
    }
    const d = gap(o.x, o.z, friend.x, friend.z), ahead = (friend.x - o.x) * o.fx + (friend.z - o.z) * o.fz
    if (best < 0 && d < 1.9 && Math.abs(friend.y - o.y) < 1 && ahead > -.35 && !friend.held && !friend.jail && !friend.gone && friend.hands !== FRIEND) {
      o.hands = FRIEND
      friend.held = true
      friend.wriggle = friend.roll = friend.still = friend.fly = 0
      friend.on = -1
      this.say('lift', i, friend.x, friend.y, friend.z)
      return
    }
    if (best < 0) return this.say('miss', i, o.x, o.y, o.z)
    const it = s.things[best]!
    it.by = i
    it.fast = false
    o.hands = best
    this.say(it.kind === 'prize' ? 'prize' : 'take', i, it.x, it.y, it.z)
  }
  private toss(i: 0 | 1) {
    const { s } = this, o = s.spuds[i], [ahead, up] = MOVE.toss, x = o.fx * ahead + o.vx * .45, z = o.fz * ahead + o.vz * .45
    if (o.hands === FRIEND) {
      const friend = s.spuds[this.other(i)]
      friend.held = false
      if (friend.ice) {
        friend.vx = o.fx * 3
        friend.vz = o.fz * 3
        friend.vy = 2
      } else {
        friend.vx = x
        friend.vz = z
        friend.vy = up + Math.max(0, o.vy) * .4
        friend.fly = 1
      }
      friend.air = 99
      friend.fx = o.fx
      friend.fz = o.fz
      friend.sx = o.sx
      friend.sy = o.sy
      friend.sz = o.sz
      s.counts[i].thrown++
      s.n.tx = friend.x
      s.n.tz = friend.z
      s.n.tp = this.holder === this.other(i) ? 1 : 0
      this.say('throw', i, friend.x, friend.y, friend.z)
      this.noise(friend.x, friend.z, .5)
    } else {
      const it = s.things[o.hands]!
      it.by = -1
      it.cool = 12
      it.vx = x * .9
      it.vz = z * .9
      it.vy = up * .62
      this.say('throw', i, it.x, it.y, it.z, .4)
    }
    o.hands = -1
    // The thrower leans back
    if (o.on < 0) {
      o.vx -= o.fx * 2
      o.vz -= o.fz * 2
    }
  }
  /** Put down whatever is in these hands. */
  letGo(i: 0 | 1, hard = false) {
    const { s } = this, o = s.spuds[i]
    if (o.hands === FRIEND) {
      const friend = s.spuds[this.other(i)]
      friend.held = false
      friend.vx = o.vx
      friend.vz = o.vz
      friend.vy = 3
      friend.air = 99
    } else if (o.hands >= 0) {
      const it = s.things[o.hands]!
      it.by = -1
      it.cool = hard ? 20 : 8
      it.vx = o.vx * .5 + (hard ? this.rnd(-4, 4) : o.fx * 2)
      it.vz = o.vz * .5 + (hard ? this.rnd(-4, 4) : o.fz * 2)
      it.vy = hard ? 9 : 3
      if (hard && it.kind === 'prize') {
        s.counts[i].drops++
        this.say('loose', i, it.x, it.y, it.z)
      }
    }
    o.hands = -1
  }
  /** Knock somebody over: away, up, and dizzy for so many ticks. */
  knock(i: 0 | 1, x: number, up: number, z: number, stun: number) {
    const o = this.s.spuds[i]
    if (o.held) this.letGo(this.other(i))
    this.letGo(i, true)
    o.vx = x
    o.vy = up
    o.vz = z
    o.on = -1
    o.air = 99
    o.roll = o.still = o.fly = 0
    o.stun = Math.max(o.stun, stun)
    o.cool = 50
  }
  /** Bernard hears it. */
  noise(x: number, z: number, much: number) {
    const c = this.s.cook
    if (much > c.ear) {
      c.ear = much
      c.ex = x
      c.ez = z
    }
  }
  /** Fell off, flushed or scooped up: back at the last safe place in a moment. */
  lose(i: 0 | 1, why: string) {
    const o = this.s.spuds[i]
    if (o.gone) return
    this.say(why, i, o.x, o.y, o.z)
    if (o.held) this.letGo(this.other(i))
    const it = this.s.things[o.hands]
    this.letGo(i, true)
    // The sticker never falls off the edge of the world.
    if (it) this.home(it)
    Object.assign(o, { gone: 50, vx: 0, vy: 0, vz: 0, roll: 0, stun: 0, fly: 0, still: 0, seen: 0, on: -1 })
  }
  private home(it: Thing) {
    const at = this.room.home?.(this, it)
    if (!at) {
      it.off = it.kind !== 'prize' && it.kind !== 'pin'
      return
    }
    [it.x, it.y, it.z] = at
    it.vx = it.vz = 0
    it.vy = 0
    it.cool = 20
  }

  // ---------------------------------------------------------------- moving

  private move(i: 0 | 1) {
    const { s } = this, o = s.spuds[i]
    for (const key of ['wait', 'cool', 'wet', 'flour', 'hot', 'butter'] as const) if (o[key]) o[key]--
    if (o.early) o.early--
    if (o.gone) {
      if (!--o.gone) {
        Object.assign(o, { x: o.sx + (i ? .7 : -.7), y: o.sy + 5, z: o.sz, vy: -2, air: 99, flour: 0, wet: 0, hot: 0 })
        this.say('back', i, o.x, o.sy, o.z)
      }
      return
    }
    if (o.held) return
    const base = this.solid(o.on)
    if (base && (base.mx || base.mz || base.my)) {
      o.x += base.mx
      o.y += base.my
      o.z += base.mz
    }
    let [dx, dz] = DIRS[o.keys & 127] ?? [0, 0]
    if (o.jail) {
      o.vx = o.vz = 0
      if (!--o.jail) this.free(i, -1)
      dx = dz = 0
    }
    if (o.stun) {
      o.stun--
      dx = dz = 0
    }
    if (o.ice || s.phase === 'won') dx = dz = 0
    const moving = dx !== 0 || dz !== 0, grounded = o.on >= 0
    const ground = base ? GROUND[base.m] : undefined
    let grip = o.ice ? .05 : ground?.grip ?? 1
    if (o.butter) grip = Math.min(grip, .18)

    // Still with Shift held: an ordinary potato
    if (o.keys & ROLL && !moving && !o.roll && grounded && !o.jail && !o.stun && o.hands !== FRIEND) {
      o.still++
      if (o.still > 8) s.counts[i].hid++
    } else {
      // Held Shift starts a roll as soon as you go
      if (o.still && moving && o.keys & ROLL && !o.wait) this.startRoll(i)
      o.still = 0
    }

    if (o.roll) {
      o.roll--
      if (moving && grounded) {
        // Steer a roll, but not on a coin
        const turn = .09 * Math.max(.5, grip)
        let x = o.rollX + dx * turn, z = o.rollZ + dz * turn
        const long = Math.sqrt(x * x + z * z) || 1
        x /= long
        z /= long
        const speed = o.vx * o.rollX + o.vz * o.rollZ
        o.rollX = x
        o.rollZ = z
        o.vx = x * speed
        o.vz = z * speed
      }
      const speed = Math.sqrt(o.vx * o.vx + o.vz * o.vz), least = MOVE.rollLeast * (o.hands >= 0 ? .85 : 1)
      if (speed > least && grounded) {
        const k = near(speed, least, 7 * DT) / speed
        o.vx *= k
        o.vz *= k
      }
      o.fx = o.rollX
      o.fz = o.rollZ
      // Hold Shift to keep rolling a little longer
      if (!o.roll) {
        if (o.keys & ROLL && moving && o.wait === 0 && speed > 6) {
          o.roll = 2
          const k = Math.max(0, 1 - .9 * DT)
          o.vx *= k
          o.vz *= k
        } else o.wait = MOVE.rollWait
      }
    } else {
      const top = MOVE.run * (o.swim ? MOVE.swim / MOVE.run : 1) * (o.hands === FRIEND ? s.spuds[this.other(i)].ice ? MOVE.hauling : MOVE.carrying : o.hands >= 0 && s.things[o.hands]!.kind !== 'pat' ? MOVE.prized : 1) * (o.hot ? 1.25 : 1)
      const wx = dx * top, wz = dz * top, ux = wx - o.vx, uz = wz - o.vz, far = Math.sqrt(ux * ux + uz * uz)
      const fast = (grounded || o.swim ? moving ? MOVE.speedUp : MOVE.slowDown : moving ? MOVE.air * (o.fly ? .45 : 1) : o.fly ? 0 : MOVE.airSlow) * grip * (o.swim ? .5 : 1) * (o.stun ? .3 : 1)
      if (far > 1e-6) {
        const k = Math.min(1, fast * DT / far)
        o.vx += ux * k
        o.vz += uz * k
      }
      if (moving && !o.fly) {
        // Face where you go, quicker than you can slide there
        let x = o.fx + dx * .34, z = o.fz + dz * .34
        // Straight back has no shorter way round: swing out to one side, or you would walk backwards
        if (o.fx * dx + o.fz * dz < -.9) {
          const side = o.fx * dz - o.fz * dx < 0 ? -.34 : .34
          x -= o.fz * side
          z += o.fx * side
        }
        const long = Math.sqrt(x * x + z * z) || 1
        o.fx = x / long
        o.fz = z / long
      }
    }

    // Jump: just after the edge and just before the landing both count
    if (o.early && !o.stun && !o.jail && !o.ice && (grounded || o.air <= MOVE.coyote || o.swim) && s.phase === 'play') {
      o.vy = o.swim ? 10.6 : MOVE.jump * (o.hands === FRIEND ? .86 : 1) * (base?.m === 'sponge' ? 1.22 : 1)
      if (base) {
        // A plate that goes up gives you a push.
        o.vx += base.mx * FPS * .5
        o.vz += base.mz * FPS * .5
      }
      o.early = 0
      o.air = 99
      o.on = -1
      o.swim = false
      o.still = 0
      this.say('jump', i, o.x, o.y, o.z)
    }

    // Up and down
    const wasOn = o.on, water = this.room.water
    if (o.on < 0) {
      o.air++
      const pull = o.fly ? MOVE.throwUp : o.vy > 0 ? o.keys & JUMP || o.air > 120 ? MOVE.rise : MOVE.cut : MOVE.fall
      o.vy = Math.max(-MOVE.most, o.vy - pull * DT)
    } else o.vy = 0
    o.swim = false
    if (water && o.y < water.y - .35 && o.vy < 4 && water.in(o.x, o.z)) {
      // It bobs, and the water takes it along
      o.swim = true
      if (o.vy < -6 && o.wet < 170) this.say('splash', i, o.x, water.y, o.z)
      if (!o.wet) this.say('wet', i, o.x, water.y, o.z)
      o.wet = 200
      o.fly = 0
      o.roll = 0
      o.hot = o.flour = 0
      const deep = water.y - .35 - o.y
      o.vy += (MOVE.fall + deep * 46) * DT
      o.vy *= .86
      const pull = this.room.stream?.(this, o.x, o.z)
      if (pull) {
        o.vx += pull[0] * DT
        o.vz += pull[1] * DT
      }
    }

    const speed = o.vy
    o.x += o.vx * DT
    o.z += o.vz * DT
    o.y += o.vy * DT
    const tall = o.roll || o.still ? LOW : TALL
    this.walls(o, tall, dx, dz)
    this.floor(o, i, wasOn >= 0, speed)
    if (o.y < this.room.deep) this.lose(i, 'fell')
  }

  /** Out of the walls, and up onto an edge that is nearly in reach. */
  private walls(o: Spud, tall: number, dx: number, dz: number) {
    const all = this.fixed, movers = this.s.movers, n = all.length
    for (let j = 0; j < n + movers.length; j++) {
      const w = j < n ? all[j]! : movers[j - n]!
      if (w.off || w.thin || o.y + tall <= w.lo || o.y >= w.hi + Math.abs(w.gx) * w.a + Math.abs(w.gz) * w.b - .02) continue
      if (!touch(w, o.x, o.z, R) || push.top - o.y <= MOVE.step || o.y + tall <= w.lo) continue
      if (w.gx || w.gz) {
        // Ran into a slope: up with it, not out through its side
        const here = topAt(w, o.x, o.z)
        if (here > o.y && here - o.y < 1) {
          o.y = here
          o.vy = Math.max(0, o.vy)
          continue
        }
      }
      const up = push.top - o.y
      const into = o.vx * push.nx + o.vz * push.nz
      if (!w.ghost && o.on < 0 && up < (o.swim ? 1.5 : MOVE.hop) && (o.fly ? into < -2 : dx * push.nx + dz * push.nz < -.3) && o.vy < 5 && !o.stun) {
        // The little hop that saves a short jump
        o.vy = Math.max(o.vy, Math.sqrt(2 * MOVE.rise * (up + .12)))
        o.x = push.x
        o.z = push.z
        continue
      }
      o.x = push.x
      o.z = push.z
      if (into < 0) {
        if (o.roll && into < -7.5 && !w.ghost) {
          // A roll into a wall bounces
          o.vx -= push.nx * into * 1.5
          o.vz -= push.nz * into * 1.5
          o.roll = 0
          o.wait = MOVE.rollWait
          if (o.on >= 0) o.vy = 3.4
          o.on = -1
          o.air = 99
          const who = o === this.s.spuds[0] ? 0 : 1
          this.say('bonk', who, o.x, o.y, o.z)
          this.noise(o.x, o.z, .45)
          this.room.hit?.(this, who, w)
        } else {
          o.vx -= push.nx * into
          o.vz -= push.nz * into
        }
      }
    }
  }
  /** The highest thing under these feet */
  private ground = { top: -Infinity, on: -1 }
  under(x: number, y: number, z: number, step = MOVE.step, reach = R * .55) {
    const all = this.fixed, movers = this.s.movers, n = all.length, found = this.ground ??= { top: -Infinity, on: -1 }
    found.top = -Infinity
    found.on = -1
    for (let j = 0; j < n + movers.length; j++) {
      const w = j < n ? all[j]! : movers[j - n]!
      if (w.off || w.ghost) continue
      const top = topAt(w, x, z, reach)
      if (top > found.top && top <= y + step) {
        found.top = top
        found.on = j < n ? j : 1000 + j - n
      }
    }
    return found
  }
  private floor(o: Spud, i: 0 | 1, was: boolean, speed: number) {
    // Nothing may rise through a thin shelf because it stands near it
    const { top, on } = this.under(o.x, o.y, o.z, was ? MOVE.step : Math.max(.08, -o.vy * DT + .05))
    if (o.vy <= 0 && (o.y <= top || (was && o.y - top < .34))) {
      o.y = top
      const it = this.solid(on)!
      if (!was) {
        const hard = -speed
        const { bounce } = GROUND[it.m]
        this.say('land', i, o.x, o.y, o.z, clamp(hard / 14, .1, 1.6))
        if (o.fly > 0) this.landed(i)
        o.fly = 0
        if (hard > 15) this.noise(o.x, o.z, .35)
        this.room.land?.(this, i, it, hard)
        if (bounce && hard > 7 && !o.still) {
          o.vy = hard * bounce
          o.air = 99
          this.say('boing', i, o.x, o.y, o.z)
          return
        }
      }
      if (o.gone) return
      o.on = on
      o.air = 0
      o.vy = 0
      return
    }
    if (was) o.air = 0
    o.on = -1
    if (o.vy > 0) {
      const tall = o.roll ? LOW : TALL, all = this.fixed, movers = this.s.movers, n = all.length
      for (let j = 0; j < n + movers.length; j++) {
        const w = j < n ? all[j]! : movers[j - n]!
        if (w.off || w.thin || w.ghost || o.y + tall < w.lo || o.y + tall > w.lo + .6 || topAt(w, o.x, o.z) === -Infinity) continue
        o.y = w.lo - tall
        o.vy = 0
      }
    }
  }
  private landed(i: 0 | 1) {
    const { s } = this, o = s.spuds[i], far = gap(s.n.tx ?? o.x, s.n.tz ?? o.z, o.x, o.z), by = this.other(i)
    s.counts[by].far = Math.max(s.counts[by].far, far)
    if (far > 8) this.say('far', by, o.x, o.y, o.z, far)
  }

  /** What a potato holds goes where it goes. */
  private carry() {
    const { s } = this
    for (const i of [0, 1] as const) {
      const o = s.spuds[i], tall = o.roll ? .7 : 1.18
      if (o.hands === FRIEND) {
        const friend = s.spuds[this.other(i)]
        Object.assign(friend, { x: o.x, y: o.y + tall, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz, on: -1, air: 99, sx: o.sx, sy: o.sy, sz: o.sz })
        if (!friend.keys) {
          friend.fx = o.fx
          friend.fz = o.fz
        }
      } else if (o.hands >= 0) Object.assign(s.things[o.hands]!, { x: o.x + o.fx * .1, y: o.y + tall + .35, z: o.z + o.fz * .1, vx: o.vx, vy: o.vy, vz: o.vz })
    }
  }

  /** The two of them: bump, tackle, hop on a head, free from the sieve. */
  private meet() {
    const { s } = this, [a, b] = s.spuds
    if (a.held || b.held || a.gone || b.gone || s.phase !== 'play') return
    const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, high = b.y - a.y
    const reach = a.jail || b.jail || a.ice || b.ice ? 1.35 : R * 2
    if (d2 >= reach * reach || Math.abs(high) > TALL) return
    const d = Math.sqrt(d2) || .01, nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0
    for (const i of [0, 1] as const) {
      const me = s.spuds[i], you = s.spuds[this.other(i)], side = i ? -1 : 1, into = (me.vx * nx + me.vz * nz) * side
      if (you.jail) {
        if (me.roll || me.fly) this.free(this.other(i), i)
        return
      }
      // A hop on the head
      if (me.vy < -3 && me.y - you.y > .55 && !you.ice) {
        me.vy = me.keys & JUMP ? 13.4 : 9
        me.air = 99
        me.on = -1
        // The end of a throw, and off to one side: nobody bounces there for good
        me.fly = 0
        me.vx -= nx * side * 1.8
        me.vz -= nz * side * 1.8
        this.say('bop', i, me.x, me.y, me.z)
        return
      }
      if (me.roll && into > 5.5 && !you.ice && !you.cool) {
        const both = you.roll > 0
        me.roll = 0
        me.wait = MOVE.rollWait
        const had = this.holder === this.other(i)
        this.knock(this.other(i), nx * side * 8.5, 6.5, nz * side * 8.5, both ? 14 : 34)
        me.vx = -nx * side * 3
        me.vz = -nz * side * 3
        if (me.on >= 0) me.vy = 3.5
        me.on = -1
        s.counts[i].tackles++
        this.say('tackle', i, you.x, you.y + .5, you.z, had ? 2 : 1)
        this.noise(you.x, you.z, .4)
        return
      }
    }
    if (d2 < R * R * 4) {
      const by = (R * 2 - d) / 2, [p, q] = a.ice || a.jail ? [0, 2] : b.ice || b.jail ? [2, 0] : [1, 1]
      a.x -= nx * by * p
      a.z -= nz * by * p
      b.x += nx * by * q
      b.z += nz * by * q
    }
  }

  /** Under the sieve with you */
  trap(i: 0 | 1) {
    const { s } = this, o = s.spuds[i], [sx, y, z] = this.room.sieve(this, i), x = sx + (i ? .9 : -.9)
    const had = this.holder === i
    if (o.held) this.letGo(this.other(i))
    this.letGo(i, true)
    Object.assign(o, { x, y, z, vx: 0, vy: 0, vz: 0, on: -1, air: 99, roll: 0, still: 0, fly: 0, stun: 0, seen: 0, jail: 7 * FPS })
    s.counts[i].caught++
    this.say('caught', i, x, y, z, had ? 2 : 1)
  }
  free(i: 0 | 1, by: number) {
    const o = this.s.spuds[i]
    Object.assign(o, { jail: 0, vy: 9, on: -1, air: 99, cool: 60 })
    if (by >= 0) this.s.counts[by]!.freed++
    this.say('free', i, o.x, o.y, o.z, by >= 0 ? 1 : 0)
  }

  // ---------------------------------------------------------------- loose things

  private roll(o: Thing) {
    if (o.cool) o.cool--
    if (o.by >= 0 || o.fast || o.off) return
    o.vy = Math.max(-MOVE.most, o.vy - 30 * DT)
    const water = this.room.water
    if (water && o.y < water.y && water.in(o.x, o.z)) {
      o.vy += (30 + (water.y - o.y) * 60) * DT
      o.vy *= .9
      o.vx *= .985
      o.vz *= .985
    }
    o.x += o.vx * DT
    o.y += o.vy * DT
    o.z += o.vz * DT
    const all = this.fixed, movers = this.s.movers, n = all.length
    for (let j = 0; j < n + movers.length; j++) {
      const w = j < n ? all[j]! : movers[j - n]!
      if (w.off || w.thin || o.y + o.r <= w.lo || o.y - o.r >= w.hi + Math.abs(w.gx) * w.a || !touch(w, o.x, o.z, o.r) || push.top - (o.y - o.r) <= .2) continue
      o.x = push.x
      o.z = push.z
      const into = o.vx * push.nx + o.vz * push.nz
      if (into < 0) {
        o.vx -= push.nx * into * 1.5
        o.vz -= push.nz * into * 1.5
      }
    }
    const { top, on } = this.under(o.x, o.y - o.r, o.z, .25, 0)
    if (o.y - o.r <= top && o.vy <= 0) {
      o.y = top + o.r
      if (o.vy < -4) {
        this.say('drop', -1, o.x, o.y, o.z, clamp(-o.vy / 14, .1, 1))
        if (o.kind !== 'pea') this.noise(o.x, o.z, .3)
      }
      o.vy = o.vy < -2.5 ? -o.vy * .42 : 0
      const slow = o.kind === 'pea' ? .999 : 1 - 2.6 * DT * Math.max(.15, GROUND[this.solid(on)!.m].grip)
      o.vx *= slow
      o.vz *= slow
      const base = this.solid(on)!
      o.x += base.mx
      o.z += base.mz
      o.y += base.my
    }
    if (o.y < this.room.deep) {
      if (o.kind === 'prize' || o.kind === 'pin') this.home(o)
      else o.off = true
    }
  }
}
