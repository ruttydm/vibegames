import { RATE, move, type Body } from './plan'
import type { HeavyStarch } from './engine'

interface Beat { keys: number; fresh: number; serial: number }
/** Never run further ahead than this: a very slow connection then feels slow, instead of wrong. */
const MOST = 14

/**
 * Your own potato, ahead of the server. It runs on your keys at once; whenever the engine plays a tick, we start again from where
 * the engine has you and run the ticks that are still on their way. What is left of a difference fades out in a blink.
 */
export class Ahead {
  private waiting: Beat[] = []
  private keys = 0
  private fresh = 0
  /** Orders sent, and orders that came back */
  private sent = 0
  private back = 0
  private asked = new Map<number, number>()
  private clock = 0
  private now?: Body
  private dx = 0
  private dy = 0
  private stage = ''
  /** From key press to the engine's answer, in ms; smoothed */
  lag = 0
  /** The biggest jump we had to hide */
  worst = 0

  constructor(private team: number) {}

  /** Your keys changed. Returns the order to send: the keys, and a number that tells us when it comes back. */
  press(keys: number) {
    this.fresh |= keys & ~this.keys
    this.keys = keys
    this.asked.set(++this.sent, performance.now())
    return keys + 256 * (this.sent % 256)
  }
  /** The engine is about to take one of your orders. Some may have got lost in a crowd. */
  took(order: number) {
    const number = Math.floor(order / 256), serial = this.sent - (this.sent - number + 512) % 256
    if (serial <= this.back) return
    const at = this.asked.get(serial)
    for (let i = this.back + 1; i <= serial; i++) this.asked.delete(i)
    this.back = serial
    if (at === undefined) return
    const ms = performance.now() - at
    this.lag = this.lag ? this.lag * .85 + ms * .15 : ms
  }
  /** The server dropped the line between us: forget what was on its way. */
  clear() {
    this.waiting = []
    this.asked.clear()
    this.back = this.sent
    this.now = undefined
  }
  /** The engine played one tick. */
  played() {
    const first = this.waiting[0]
    while (this.waiting.length && this.waiting[0]!.serial < this.back) this.waiting.shift()
    if (first && first === this.waiting[0] && first.serial <= this.back) this.waiting.shift()
  }

  /** Where to draw you, `ms` after the last frame. */
  body(game: HeavyStarch, ms: number): Body {
    const real = game.pilots[this.team]!.body, slow = game.slow(this.team)
    const stage = game.phase + game.step
    const held = game.paused || !['lesson', 'duel', 'raid', 'stand', 'boss'].includes(game.phase)
    if (stage !== this.stage || held || !game.pilots[this.team]!.human) {
      this.stage = stage
      this.waiting = []
      this.clock = this.dx = this.dy = 0
      this.now = undefined
      this.fresh = 0
      return real
    }
    this.clock += Math.min(ms, 120) * RATE / 1000
    const before = this.now ? { ...this.now } : undefined
    let ticks = 0
    for (; this.clock >= 1; this.clock--) {
      this.waiting.push({ keys: this.keys, fresh: this.fresh, serial: this.sent })
      this.fresh = 0
      ticks++
    }
    if (this.waiting.length > MOST) this.waiting.splice(0, this.waiting.length - MOST)
    const b = { ...real }
    for (const w of this.waiting) move(b, w.keys, w.fresh, slow)
    if (before) {
      // Where we thought we would be now; the rest of the difference came from the engine.
      const last = this.waiting.slice(-ticks)
      if (ticks) for (const w of last) move(before, w.keys, w.fresh, slow)
      const ex = before.x - b.x, ey = before.y - b.y, far = Math.abs(ex) + Math.abs(ey)
      if (far > 3.2) this.dx = this.dy = 0
      else {
        this.dx += ex
        this.dy += ey
      }
      this.worst = Math.max(this.worst * .999, far)
    }
    this.now = { ...b }
    const ease = Math.exp(-ms / 70)
    this.dx *= ease
    this.dy *= ease
    // The part of a tick that hasn't happened yet: your key shows in the very next frame.
    const next = { ...b }
    move(next, this.keys, this.fresh, slow)
    next.x = b.x + (next.x - b.x) * this.clock + this.dx
    next.y = b.y + (next.y - b.y) * this.clock + this.dy
    return next
  }
}
