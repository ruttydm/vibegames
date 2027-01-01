import type { Crew, Dig } from './engine'
import { far } from './math'
import { RATE } from './rules'

interface Spot { x: number; y: number }
/** Never run further ahead than this: a very slow connection then feels slow, instead of wrong. */
const MOST = 15

/**
 * Your own steps, ahead of the server. They show in the next frame; whenever the engine plays a tick we start again from where it
 * has you, and walk the ticks that are still on their way. What is left of a difference fades out in a blink.
 */
export class Ahead {
  private waiting: { walk: number; serial: number }[] = []
  private walk = 0
  private sent = 0
  private back = 0
  private clock = 0
  private now?: Spot
  private dx = 0
  private dy = 0

  constructor(private readonly me: number) {}

  /** You go another way. Returns the number to send along. */
  press(walk: number) {
    this.walk = walk
    return ++this.sent % 256
  }
  /** The engine played one tick. */
  played(c: Crew) {
    const serial = this.sent - (this.sent - c.serial + 512) % 256
    this.back = Math.max(this.back, serial)
    const first = this.waiting[0]
    while (this.waiting.length && this.waiting[0]!.serial < this.back) this.waiting.shift()
    if (first && first === this.waiting[0] && first.serial <= this.back) this.waiting.shift()
  }
  /** Forget what was on its way. */
  clear() {
    this.waiting = []
    this.back = this.sent
    this.now = undefined
    this.clock = this.dx = this.dy = 0
  }

  /** Where to draw you, `ms` after the last frame. Nothing when the game itself should say so. */
  body(game: Dig, ms: number): Spot | undefined {
    const c = game.crew[this.me]!
    if (c.bot || c.under >= 0 || game.phase === 'over') return void this.clear()
    this.clock += Math.min(ms, 120) * RATE / 1000
    const before = this.now && { ...this.now }
    let ticks = 0
    for (; this.clock >= 1; this.clock--) {
      this.waiting.push({ walk: this.walk, serial: this.sent })
      ticks++
    }
    if (this.waiting.length > MOST) this.waiting.splice(0, this.waiting.length - MOST)
    const b = { x: c.x, y: c.y }
    for (const { walk } of this.waiting) game.move(c, b, walk)
    if (before) {
      for (const { walk } of ticks ? this.waiting.slice(-ticks) : []) game.move(c, before, walk)
      const ex = before.x - b.x, ey = before.y - b.y
      if (far(ex, ey) > 1.6) this.dx = this.dy = 0
      else {
        this.dx += ex
        this.dy += ey
      }
    }
    this.now = { ...b }
    const ease = Math.exp(-ms / 80), next = { ...b }
    this.dx *= ease
    this.dy *= ease
    // The part of a tick that hasn't happened yet
    game.move(c, next, this.walk)
    return { x: b.x + (next.x - b.x) * this.clock + this.dx, y: b.y + (next.y - b.y) * this.clock + this.dy }
  }
}
