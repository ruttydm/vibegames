import { landsAt, type Leg } from './air'
import { junk, PIANO, print } from './art'
import type { Flight, Item, Piano } from './engine'
import { KINDS, PLAIN, type Kind } from './junk'
import type { Sky } from './sky'

/** Junk in your room. The room is 1 wide, y runs down from the ceiling, and speeds are per second. */
interface Body { id: number; item: Item; x: number; y: number; vx: number; vy: number; a: number; va: number; r: number; out?: { since: number }; top?: number; purr: number }
interface Grip { pointer: number; id: number; x: number; y: number; trail: [x: number, y: number, at: number][] }
export interface DenCalls {
  /** `after` is how many milliseconds it takes to reach the ceiling. */
  throw: (id: number, x: number, vx: number, vy: number, after: number) => void
  slip: (id: number, kind: Kind) => void
  stick: (gum: number, other: number) => void
  push: (on: boolean) => void
  land: (kind: Kind, speed: number) => void
  purr: () => void
}

const STEP = 1 / 120
const FALL = 5.2
/** A flick has to be this quick to count as a throw. */
const FLICK = 0.9
const SLOW = 3
const PURR = 3.4
const plain = (kind: Kind) => (PLAIN as readonly Kind[]).includes(kind)
const size = ({ kind, stuck }: Item) => KINDS[kind].r * (1 + 0.38 * (stuck?.length ?? 0))

export class Den {
  bodies: Body[] = []
  high = 1.6
  private grips = new Map<number, Grip>()
  private pushing?: number
  private asked = new Map<number, number>()
  private rest = 0
  private shake = 0
  /** More junk than fits makes everything a little smaller. */
  private squeeze = 1
  piano?: { side: 1 | -1; piano: Piano }

  constructor(private calls: DenCalls) {}

  clear() {
    this.bodies = []
    this.grips.clear()
    this.asked.clear()
    this.piano = undefined
    this.letGo()
  }
  /** What the server says is in here. Things that are on their way in come with their flight. */
  sync(items: Item[], you: number, sky: Sky, now: number) {
    for (const item of items) {
      const body = this.bodies.find(({ id }) => id === item.id)
      if (!body) this.enter(item, sky.known.get(item.id)?.flight)
      else {
        body.item = item
        // The server never heard of this throw, so it falls back in.
        if (body.out && now - body.out.since > 1800) Object.assign(body, { out: undefined, top: undefined, purr: 0, y: -body.r, vx: 0, vy: 0.5 })
      }
    }
    const here = new Set(items.map(({ id }) => id))
    this.bodies = this.bodies.filter(({ id, out }) => out || here.has(id) || sky.known.get(id)?.flight.to === you)
  }
  /** Let in what has reached the ceiling. */
  arrive(you: number, sky: Sky, now: number) {
    for (const known of sky.known.values()) {
      const { flight } = known
      if (known.landed || flight.to !== you || now < landsAt(flight)) continue
      known.landed = true
      const old = this.bodies.find(({ id }) => id === flight.id)
      if (old && !old.out) continue
      this.bodies = this.bodies.filter(body => body !== old)
      this.enter(flight, flight)
    }
  }
  private enter({ id, kind, rings, stuck }: Item, flight?: Flight) {
    const r = size({ id, kind, stuck }), last: Leg | undefined = flight?.legs.at(-1)
    const fall = last ? Math.min(4.2, (last.g * last.ms / 1000 - last.vy) * 0.16) : 1
    this.bodies.push({ id, item: { id, kind, rings, stuck }, x: Math.min(1 - r, Math.max(r, flight?.x ?? 0.2 + Math.random() * 0.6)), y: -r, vx: (Math.random() - 0.5) * 0.4, vy: kind === 'balloon' ? 0.9 : fall, a: 0, va: (flight?.spin ?? 0) * 0.4, r, purr: 0 })
    this.calls.land(kind, fall)
  }
  jolt() {
    this.shake = 1
    for (const body of this.bodies) {
      body.vy -= 0.8 + Math.random()
      body.vx += (Math.random() - 0.5) * 2
    }
  }

  // ---- Fingers
  down(pointer: number, x: number, y: number, now: number) {
    if (this.piano && !this.piano.piano.done && y < 0.62 && (this.piano.side > 0 ? x > 0.42 : x < 0.58)) {
      this.pushing = pointer
      this.calls.push(true)
      return
    }
    const held = new Set([...this.grips.values()].map(({ id }) => id))
    const near = this.bodies.filter(({ id, out }) => !out && !held.has(id)).map(body => ({ body, far: Math.hypot(body.x - x, body.y - y) - body.r * this.squeeze })).sort((a, b) => a.far - b.far)[0]
    if (near && near.far < 0.07) this.grips.set(pointer, { pointer, id: near.body.id, x, y, trail: [[x, y, now]] })
  }
  drag(pointer: number, x: number, y: number, now: number) {
    const grip = this.grips.get(pointer)
    if (!grip) return
    const body = this.bodies.find(({ id }) => id === grip.id)
    if (body?.item.kind === 'cat') this.stroke(body, Math.hypot(x - grip.x, y - grip.y), x, y, now)
    Object.assign(grip, { x, y })
    grip.trail.push([x, y, now])
    while (grip.trail.length > 2 && now - grip.trail[0]![2] > 90) grip.trail.shift()
    // Carried all the way out
    if (y < -0.02 && body && body.item.kind !== 'cat') this.up(pointer, now)
  }
  up(pointer: number, now: number) {
    if (this.pushing === pointer) this.letGo()
    const grip = this.grips.get(pointer), body = this.bodies.find(({ id }) => id === grip?.id)
    this.grips.delete(pointer)
    if (!grip || !body || body.out || body.item.kind === 'cat' || body.item.kind === 'balloon') return
    const [x, y, at] = grip.trail[0]!, s = Math.max((now - at) / 1000, 0.016)
    let vx = (grip.x - x) / s, vy = (y - grip.y) / s
    // A finger that stopped is not a flick.
    if (now - grip.trail.at(-1)![2] > 80) vx = vy = 0
    if (vy < FLICK && grip.y > 0.02) {
      Object.assign(body, { vx: vx * 0.6, vy: -vy * 0.6 })
      return
    }
    this.leave(body, vx, Math.max(vy, 0.5), now)
  }
  private letGo() {
    if (this.pushing === undefined) return
    this.pushing = undefined
    this.calls.push(false)
  }
  /** Straight up and out. By the time it is at the ceiling the TV knows. */
  private leave(body: Body, vx: number, vy: number, now: number) {
    const fast = Math.max(vy, SLOW), slope = vx / vy, after = Math.max(0, body.y) / fast
    Object.assign(body, { vx: slope * fast, vy: -fast, va: slope * 6, out: { since: now } })
    this.calls.throw(body.id, Math.min(1, Math.max(0, body.x + slope * fast * after)), vx, vy, after * 1000)
  }
  private stroke(body: Body, way: number, x: number, y: number, now: number) {
    if (body.out || Math.hypot(body.x - x, body.y - y) > body.r * 1.5) return
    const before = Math.floor(body.purr * 2)
    body.purr += Math.min(way, 0.25)
    if (Math.floor(body.purr * 2) > before) this.calls.purr()
    if (body.purr < PURR) return
    Object.assign(body, { vx: 0, vy: -3.4, out: { since: now } })
    this.calls.slip(body.id, 'cat')
  }

  // ---- Falling and stacking
  step(seconds: number, now: number) {
    this.rest = Math.min(this.rest + seconds, 0.1)
    const area = this.bodies.reduce((sum, { r, item }) => sum + (item.kind === 'balloon' ? 0 : r * r * Math.PI), 0)
    this.squeeze += (Math.min(1, Math.sqrt(this.high * 0.58 / Math.max(area, 0.01))) - this.squeeze) * Math.min(1, seconds * 3)
    this.shake = Math.max(0, this.shake - seconds * 2)
    for (; this.rest >= STEP; this.rest -= STEP) this.tick(now)
    this.bodies = this.bodies.filter(({ y, r, out }) => !out || y > -r * 2 || now - out.since < 1800)
  }
  private tick(now: number) {
    const held = new Map([...this.grips.values()].map(grip => [grip.id, grip]))
    for (const body of this.bodies) {
      const grip = held.get(body.id), balloon = body.item.kind === 'balloon'
      body.r += (size(body.item) * this.squeeze - body.r) * 0.1
      if (body.purr) body.purr = Math.max(0, body.purr - STEP * 0.25)
      if (!body.out) {
        if (grip && body.item.kind !== 'cat') {
          body.vx = (grip.x - body.x) * 22
          body.vy = (grip.y - body.y) * 22
          body.va *= 0.9
        } else if (balloon) {
          // It is not in a hurry, but it does want to leave.
          body.vy += (-0.42 - body.vy) * STEP * 2.5
          body.vx += Math.sin(now / 600 + body.id) * STEP * 0.3
          body.vx *= 0.995
          body.va = -body.a * 2
        } else {
          body.vy += FALL * STEP
          body.vx *= 0.999
        }
      }
      body.x += body.vx * STEP
      body.y += body.vy * STEP
      body.a += body.va * STEP
      if (body.out) {
        body.x = Math.min(1 - body.r * 0.6, Math.max(body.r * 0.6, body.x))
        continue
      }
      if (balloon && !grip && body.y < body.r) {
        body.top ??= now
        if (now - body.top > 900) {
          Object.assign(body, { out: { since: now }, vy: -1.4 })
          this.calls.slip(body.id, 'balloon')
        }
      } else if (body.y > body.r) body.top = undefined
    }
    const solid = this.bodies.filter(({ out, item }) => !out && item.kind !== 'balloon')
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) this.touch(solid[i]!, solid[j]!, held, now)
      for (const body of this.bodies) if (!body.out) this.walls(body, !!held.get(body.id))
    }
  }
  private touch(a: Body, b: Body, held: Map<number, Grip>, now: number) {
    const dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 0.001, deep = (a.r + b.r) * 0.94 - far
    if (deep < 0) return
    const nx = dx / far, ny = dy / far, fa = held.has(a.id) ? 0.15 : 1, fb = held.has(b.id) ? 0.15 : 1, sum = fa + fb
    a.x -= nx * deep * 0.5 * fa / sum * 1.2
    a.y -= ny * deep * 0.5 * fa / sum * 1.2
    b.x += nx * deep * 0.5 * fb / sum * 1.2
    b.y += ny * deep * 0.5 * fb / sum * 1.2
    const along = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
    if (along < 0) {
      const push = along * (along < -0.8 ? 0.62 : 0.5)
      a.vx += nx * push * fa
      a.vy += ny * push * fa
      b.vx -= nx * push * fb
      b.vy -= ny * push * fb
    }
    // Rubbing makes things roll, and then lie still.
    const slide = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx
    a.va += (slide * 2 - a.va) * 0.03
    b.va += (slide * 2 - b.va) * 0.03
    for (const body of [a, b]) {
      body.vx *= 0.992
      body.va *= 0.985
    }
    const gum = a.item.kind === 'gum' ? a : b.item.kind === 'gum' ? b : undefined, other = gum === a ? b : a
    if (!gum || !plain(other.item.kind) || (gum.item.stuck?.length ?? 0) >= 2 || held.has(other.id) || now < (this.asked.get(gum.id) ?? 0)) return
    this.asked.set(gum.id, now + 700)
    this.calls.stick(gum.id, other.id)
  }
  private walls(body: Body, held: boolean) {
    const { r } = body, reach = r * 0.94
    if (body.x < reach) {
      body.x = reach
      if (body.vx < 0) body.vx *= -0.35
    } else if (body.x > 1 - reach) {
      body.x = 1 - reach
      if (body.vx > 0) body.vx *= -0.35
    }
    if (body.y > this.high - reach) {
      body.y = this.high - reach
      if (body.vy > 0) body.vy *= body.vy > 0.7 ? -0.28 : 0
      body.vx *= 0.96
      body.va += (body.vx / r - body.va) * 0.2
    }
    // A full room stays shut: only what you throw gets out.
    if (!held && body.y < reach && body.vy < 0) body.vy = 0
  }

  // ---- On the glass
  draw(ctx: CanvasRenderingContext2D, width: number, now: number, still: boolean) {
    const s = width
    ctx.save()
    if (this.shake && !still) ctx.translate(Math.sin(now / 17) * this.shake * s * 0.025, Math.cos(now / 13) * this.shake * s * 0.02)
    const held = new Set([...this.grips.values()].map(({ id }) => id))
    const order = [...this.bodies].sort((a, b) => Number(held.has(a.id) || !!a.out) - Number(held.has(b.id) || !!b.out))
    for (const body of order) {
      const r = body.r * s * (held.has(body.id) ? 1.08 : 1), purring = body.item.kind === 'cat' && body.purr > 0.25
      // A cat always sits upright.
      const a = body.item.kind === 'cat' ? (purring && !still ? Math.sin(now / 40) * 0.04 : 0) : body.a
      junk(ctx, body.item, body.x * s, body.y * s, body.item.stuck?.length ? KINDS.gum.r * 1.15 * this.squeeze * s : r, a, now, purring)
      if (purring) {
        ctx.fillStyle = '#151a2e'
        ctx.fillRect((body.x - body.r) * s, (body.y - body.r * 1.25) * s, body.r * 2 * s, 9)
        ctx.fillStyle = '#ff8fc0'
        ctx.fillRect((body.x - body.r) * s + 2, (body.y - body.r * 1.25) * s + 2, (body.r * 2 * s - 4) * Math.min(1, body.purr / PURR), 5)
      }
    }
    if (this.piano) this.drawPiano(ctx, s, now, this.piano, still)
    ctx.restore()
  }
  private drawPiano(ctx: CanvasRenderingContext2D, s: number, now: number, { piano, side }: NonNullable<Den['piano']>, still: boolean) {
    const fell = Math.min(1, Math.max(0, (now - piano.at - 700) / 400))
    let y = (-0.5 + 0.72 * fell * fell) * s, angle = 0
    if (piano.done) {
      const t = (now - piano.done) / 1000
      if (piano.saved) y -= t * 2.6 * s
      else y += t * t * 4 * s
    } else if (piano.pushing.length) {
      angle = piano.pushing.length === 1 ? (this.pushing === undefined ? -0.03 : 0.05) * side : 0
      y -= (piano.since ? 0.05 + (now - piano.since) / 1000 * 0.12 : 0.02) * s
      if (!still) y += Math.sin(now / 22) * 2
    }
    print(ctx, PIANO, side > 0 ? s : 0, y, s * 0.27, angle)
  }
}
