import { overWorld, type Fleet, type OrbitMine, type OrbitView, type Rock, type World } from './engine'
import { CLOCK, coast, pass, size, SUN, TAU } from './orbit'
import { heads, INKS, SHIPS, WILDINK, type Crew, type Kind, type Ship } from './rules'
import { airBrake, along, type Arc, type Trip } from './trip'
import { angleAt, BODIES, grab, reach, worldAt, type Body, type Spot } from './worlds'

export interface Mark { world?: string; fleet?: number; rock?: number }
/** What a plan looks like on the chart */
export interface Plan { trip?: Trip; bad?: boolean; target?: Spot; /** Arrivals on the orbit of the target that can be paid, as times */ open?: [number, number][]; label?: string; rock?: boolean }
export interface Scene { view: OrbitView; mine?: OrbitMine; you: number; chosen?: Mark; /** A target has to be picked. */ aiming?: boolean; plan?: Plan; still: boolean }
interface Point { x: number; y: number }
interface Effect { what: 'burst' | 'salvo' | 'flag'; key?: string; fleet?: number; at?: Point; t: number; ink: string }

const STAGE = '#10131f', LINE = '#3a4262', TEXT = '#f1f3fb', DIM = '#adb5d1', SUL = '#ffcf21', BAD = '#ff5a45', FIRE = '#f58220'
const FAR = 205e3
const path = (d: string) => new Path2D(d)
let shapes: { ship: Record<Ship, Path2D>; kind: Record<Kind, Path2D>; rock: Path2D; flame: Path2D; crumb: Path2D } | undefined
/** Path2D only exists in a browser. */
const art = () => shapes ??= {
  ship: { raider: path('M9 0L-5 6L-2.500 0L-5-6Z'), lander: path('M7 0C7 4 3 6 0 6H-6V-6H0C3-6 7-4 7 0Z'), tug: path('M7-5L3-1.500H0V-5H-7V5H0V1.500H3L7 5L5 0Z') },
  kind: {
    mine: path('M-8 1V-9L0-16L8-9V1Z'), still: path('M-7 1V-11A7 6 0 0 1 7-11V1Z'), yard: path('M-11 1V-8H11V1ZM-3-7V-19H8V-15H3V-7Z'), battery: path('M-9 1A9 8 0 0 1 9 1ZM-2-5L7-18L11-15L4-4Z'),
    slinger: path('M-10 1V-5H10V1ZM-4-5L6-20L10-17L3-5ZM5-21A4 4 0 1 1 12-16A4 4 0 1 1 5-21Z'), workshop: path('M-10 1V-10L-3-6V-10L4-6V-17H9V1Z')
  },
  rock: path('M-6-2L-2-6L4-5L7 1L3 6L-4 5Z'), flame: path('M-5-3L-14 0L-5 3Z'), crumb: path('M-.9-.35L-.45-.9L.3-.85L.95-.3L.8.5L.25.95L-.5.8L-1 .25Z')
}
const smooth = (x: number) => {
  const k = Math.max(0, Math.min(1, x))
  return k * k * (3 - 2 * k)
}

/** The chart of the whole system. Worlds and ships are drawn a lot larger than they are, or there would be nothing to see. */
export class Chart {
  w = 0
  h = 0
  /** What the panels cover */
  pad = { top: 0, right: 0, bottom: 0, left: 0 }
  /** How large words and ships are */
  u = 1
  private cam = { x: 0, y: 0, k: 0.001 }
  private on?: string
  private goal?: { x: number; y: number; k: number; on?: string }
  private spots: Record<string, Spot> = {}
  private hits: { x: number; y: number; r: number; mark: Mark }[] = []
  private effects: Effect[] = []
  private lift = new Map<number, number>()
  private from = new Map<string, string | undefined>()
  private ring?: Point
  private t = 0

  private get mid() {
    const { top, right, bottom, left } = this.pad
    return { x: left + (this.w - left - right) / 2, y: top + (this.h - top - bottom) / 2 }
  }
  private get room() {
    const { top, right, bottom, left } = this.pad
    return Math.max(120, Math.min(this.w - left - right, this.h - top - bottom))
  }
  private get fit() {
    return this.room / 2 / (FAR * 1.13)
  }
  /** Is a world close enough to see what stands on it? */
  get close() {
    return this.goal ? this.goal.on : this.on
  }
  sizes(w: number, h: number, pad: Partial<Chart['pad']>, u: number) {
    const first = !this.w
    Object.assign(this.pad, { top: 0, right: 0, bottom: 0, left: 0 }, pad)
    this.w = w
    this.h = h
    this.u = u
    if (first) this.cam = { x: 0, y: 0, k: this.fit }
    else if (!this.on && !this.goal) this.goal = { x: this.cam.x, y: this.cam.y, k: Math.max(this.cam.k, this.fit) }
  }
  reset() {
    this.cam = { x: 0, y: 0, k: this.fit }
    this.on = this.goal = undefined
    this.effects = []
    this.lift.clear()
    this.from.clear()
  }

  // ---- The camera
  private where(key: string | undefined, t = this.t): Point {
    const spot = key === undefined ? undefined : this.spots[key]
    return spot ? worldAt(spot, t) : { x: 0, y: 0 }
  }
  private hold(key: string | undefined) {
    if (key === this.on) return
    const a = this.where(this.on), b = this.where(key)
    this.cam.x += a.x - b.x
    this.cam.y += a.y - b.y
    this.on = key
  }
  whole() {
    this.goal = { x: 0, y: 0, k: this.fit }
  }
  look(key: string) {
    if (this.spots[key]) this.goal = { x: 0, y: 0, k: this.room * 0.36 / BODIES[key]!.park, on: key }
  }
  zoom(by: number, x = this.mid.x, y = this.mid.y) {
    this.goal = undefined
    const k = Math.max(this.fit * 0.8, Math.min(this.room / 1400, this.cam.k * by)), { mid } = this, dx = x - mid.x, dy = mid.y - y
    this.cam.x += dx / this.cam.k - dx / k
    this.cam.y += dy / this.cam.k - dy / k
    this.cam.k = k
    if (k <= this.fit * 1.02) this.whole()
    // Near a world the camera flies along with it.
    const a = this.where(this.on), cx = a.x + this.cam.x, cy = a.y + this.cam.y
    let near: string | undefined
    for (const key in this.spots) {
      const w = this.where(key)
      if (size(w.x - cx, w.y - cy) < reach(BODIES[key]!) * 1.4 && BODIES[key]!.park * k > 40 * this.u) near = key
    }
    this.hold(near)
  }
  pan(dx: number, dy: number) {
    this.goal = undefined
    this.cam.x -= dx / this.cam.k
    this.cam.y += dy / this.cam.k
    const far = size(this.cam.x, this.cam.y), most = this.on ? reach(BODIES[this.on]!) * 1.5 : FAR * 1.1
    if (far > most) {
      this.cam.x *= most / far
      this.cam.y *= most / far
    }
  }
  private ease(dt: number, still: boolean) {
    const { goal } = this
    if (!goal) return
    this.hold(goal.on)
    const k = still ? 1 : 1 - Math.exp(-dt * 6)
    this.cam.k *= (goal.k / this.cam.k) ** k
    this.cam.x += (goal.x - this.cam.x) * k
    this.cam.y += (goal.y - this.cam.y) * k
    if (Math.abs(Math.log(goal.k / this.cam.k)) < 0.002 && size(goal.x - this.cam.x, goal.y - this.cam.y) * this.cam.k < 0.5) {
      Object.assign(this.cam, { x: goal.x, y: goal.y, k: goal.k })
      if (goal.on === undefined) return
      this.goal = undefined
    }
  }
  private px({ x, y }: Point): Point {
    const a = this.where(this.on), { mid, cam } = this
    return { x: mid.x + (x - a.x - cam.x) * cam.k, y: mid.y - (y - a.y - cam.y) * cam.k }
  }
  /** From the glass back to kilometres */
  private km(x: number, y: number): Point {
    const a = this.where(this.on), { mid, cam } = this
    return { x: a.x + cam.x + (x - mid.x) / cam.k, y: a.y + cam.y - (y - mid.y) / cam.k }
  }

  // ---- Touch
  pick(x: number, y: number, touch: boolean, only?: (mark: Mark) => boolean): Mark | undefined {
    let found: Mark | undefined, least = touch ? 20 : 8
    for (const { mark, r, ...at } of this.hits) {
      const far = size(at.x - x, at.y - y) - r
      if (far < least && (!only || only(mark))) {
        least = far
        found = mark
      }
    }
    return found
  }
  /** Is this the ring where you meet? */
  grabs(x: number, y: number) {
    return !!this.ring && size(this.ring.x - x, this.ring.y - y) < 34 * this.u
  }
  /** When the target is where this finger points, as close as it can be to `near` */
  meets(x: number, y: number, target: Spot, near: number) {
    const at = this.km(x, y), way = Math.atan2(at.y, at.x), round = angleAt(target, near)
    let turn = (way - round) % TAU
    if (turn > Math.PI) turn -= TAU
    else if (turn < -Math.PI) turn += TAU
    const { far } = BODIES[target.key]!
    return near + turn / (Math.sqrt(SUN / far ** 3) * CLOCK)
  }

  // ---- Sizes that are larger than life
  private disc(body: Body) {
    // Close by a world is still larger than life, or you could not see who lives there.
    return Math.max(Math.min(body.radius * 1.8, Math.max(body.radius, body.park * 0.46)) * this.cam.k, this.u * (5 + 6.5 * Math.sqrt(Math.min(body.radius, 1900) / 800)))
  }
  private orbit(body: Body) {
    return Math.max(body.park * this.cam.k, this.disc(body) * 1.8)
  }
  private ink = (who: number | null | undefined, view: OrbitView) => who === null || who === undefined || who < 0 ? WILDINK : INKS[Math.max(0, view.people.findIndex(({ id }) => id === who)) % INKS.length]!

  /** The world where this path began, if it began at one */
  private home(arc: Arc) {
    const id = `${arc.t}/${arc.x}`
    if (!this.from.has(id)) {
      if (this.from.size > 300) this.from.clear()
      this.from.set(id, Object.keys(this.spots).find((key) => {
        const w = this.where(key, arc.t)
        return size(w.x - arc.x, w.y - arc.y) < 400
      }))
    }
    return this.from.get(id)
  }
  /** A flying thing close to a world, against that world: first round it, then away. In pixels. */
  private by(key: string, arc: Arc, t: number, when: number, out: boolean, rock = false): Point | undefined {
    const body = BODIES[key]!, p = along(arc, t), w = worldAt(this.spots[key]!, t), dx = p.x - w.x, dy = p.y - w.y, far = size(dx, dy), edge = reach(body) * 2.2
    if (far > edge) return undefined
    const { k } = this.cam
    if (rock) {
      const r = far + (this.disc(body) / k - grab(body)) * (1 - smooth(far / edge))
      return { x: dx / far * r * k, y: -dy / far * r * k }
    }
    const e = along(arc, when), v = worldAt(this.spots[key]!, when), low = pass(body.mu, body.park, e.vx - v.vx, e.vy - v.vy, out)
    const h = coast(low, (t - when) * CLOCK, body.mu), up = size(h.x, h.y), w1 = smooth(far / edge)
    const orbit = this.orbit(body), real = body.park * k > orbit * 0.99, m = (real ? up * k : Math.sqrt(orbit * orbit + far * far * k * k)) * (1 - w1) + far * k * w1
    const x = h.x / up * (1 - w1) + dx / (far || 1) * w1, y = h.y / up * (1 - w1) + dy / (far || 1) * w1, n = size(x, y) || 1
    return { x: x / n * m, y: -y / n * m }
  }
  /** Where something that flies is on the glass */
  private flying(arc: Arc, t: number, end: { t: number; key?: string } | undefined, rock = false): Point {
    for (const [key, when, out] of [[this.home(arc), arc.t, true], [end?.key, end?.t ?? 0, false]] as const) {
      if (!key || (rock && out)) continue
      const off = this.by(key, arc, t, when, out, rock)
      if (!off) continue
      const w = this.px(this.where(key))
      return { x: w.x + off.x, y: w.y + off.y }
    }
    return this.px(along(arc, t))
  }
  private parked(fleet: Fleet, t: number): Point & { turn: number; dip: boolean } {
    const body = BODIES[fleet.at!]!, w = this.px(this.where(fleet.at)), orbit = this.orbit(body)
    if (fleet.air && fleet.came && t < fleet.air) {
      // Half an ellipse: in through the air, and out on the other side.
      const { low, loop } = airBrake(body.key, size(...fleet.came)), a = (low + body.park) / 2, begin = fleet.air - loop
      const s = coast({ x: low, y: 0, vx: 0, vy: Math.sqrt(body.mu * (2 / low - 1 / a)) }, (t - begin) * CLOCK, body.mu), turn = fleet.angle - Math.PI + Math.atan2(s.y, s.x)
      const disc = this.disc(body), r = disc + (orbit - disc) * (size(s.x, s.y) - low) / (body.park - low)
      return { x: w.x + Math.cos(turn) * r, y: w.y - Math.sin(turn) * r, turn: -turn - Math.PI / 2, dip: t - begin < loop * 0.3 }
    }
    const { angle } = overWorld(fleet, t), { strike } = fleet, lifted = strike && t > strike.burn ? 1 + 0.7 * Math.sin(Math.min(1, (t - strike.burn) / (strike.meet - strike.burn)) * Math.PI / 2) : 1
    const was = this.lift.get(fleet.id) ?? 1, r = was + (lifted - was) * 0.12
    if (Math.abs(r - 1) > 0.01) this.lift.set(fleet.id, r)
    else this.lift.delete(fleet.id)
    return { x: w.x + Math.cos(angle) * orbit * r, y: w.y - Math.sin(angle) * orbit * r, turn: -angle - Math.PI / 2, dip: false }
  }

  // ---- The picture
  effect(effect: Effect) {
    this.effects.push(effect)
  }
  draw(ctx: CanvasRenderingContext2D, scene: Scene, t: number, dt: number) {
    const { view, still, plan } = scene, { w, h, u, cam } = this
    this.t = t
    this.spots = Object.fromEntries(view.worlds.map(world => [world.key, world]))
    this.ease(dt, still)
    this.hits = []
    this.ring = undefined
    ctx.fillStyle = STAGE
    ctx.fillRect(0, 0, w, h)
    this.stars(ctx)
    const sun = this.px({ x: 0, y: 0 })
    ctx.lineJoin = ctx.lineCap = 'round'
    for (const far of new Set(view.worlds.map(({ key }) => BODIES[key]!.far))) {
      ctx.strokeStyle = LINE
      ctx.lineWidth = Math.max(1, u)
      const own = plan?.target && BODIES[plan.target.key]!.far === far
      this.circle(ctx, sun, far * cam.k)
      ctx.stroke()
      if (own) this.open(ctx, plan)
    }
    this.sun(ctx, sun)
    for (const rock of view.rocks) this.rockPath(ctx, rock, scene)
    for (const fleet of view.fleets) if (fleet.arc) this.fleetPath(ctx, fleet, scene)
    for (const world of view.worlds) this.world(ctx, world, scene)
    if (plan) this.plan(ctx, plan)
    const sky = new Map<string, { fleet: Fleet; at: Point }[]>()
    for (const fleet of view.fleets) {
      const at = this.fleet(ctx, fleet, scene)
      if (fleet.at) sky.set(fleet.at, [...sky.get(fleet.at) ?? [], { fleet, at }])
    }
    for (const rock of view.rocks) this.rock(ctx, rock, scene)
    for (const [key, list] of sky) this.shots(ctx, key, list, scene)
    for (const world of view.worlds) this.label(ctx, world, scene)
    this.sparks(ctx, view)
  }
  private circle(ctx: CanvasRenderingContext2D, { x, y }: Point, r: number) {
    ctx.beginPath()
    ctx.arc(x, y, Math.max(0, r), 0, TAU)
  }
  private stars(ctx: CanvasRenderingContext2D) {
    let q = 7
    const next = () => (q = q * 16807 % 2147483647) / 2147483647, n = Math.min(160, this.w * this.h / 5000)
    ctx.fillStyle = '#5a6288'
    for (let i = 0; i < n; i++) {
      const s = next() > 0.85 ? 2.4 : 1.4
      ctx.fillRect(next() * this.w, next() * this.h, s, s)
    }
  }
  private sun(ctx: CanvasRenderingContext2D, at: Point) {
    const r = Math.max(4200 * this.cam.k, 10 * this.u)
    if (at.x < -r * 2 || at.x > this.w + r * 2 || at.y < -r * 2 || at.y > this.h + r * 2) return
    ctx.fillStyle = FIRE
    this.circle(ctx, at, r)
    ctx.fill()
    ctx.beginPath()
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, c = Math.cos(a), s = Math.sin(a)
      ctx.moveTo(at.x + r * (1.22 * c - 0.17 * s), at.y + r * (1.22 * s + 0.17 * c))
      ctx.lineTo(at.x + r * (1.22 * c + 0.17 * s), at.y + r * (1.22 * s - 0.17 * c))
      ctx.lineTo(at.x + r * 1.75 * c, at.y + r * 1.75 * s)
      ctx.closePath()
    }
    ctx.fill()
  }
  private trace(ctx: CanvasRenderingContext2D, points: Point[]) {
    ctx.beginPath()
    points.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    ctx.stroke()
  }
  private curve(arc: Arc, from: number, to: number, n = 48) {
    return Array.from({ length: n + 1 }, (_, i) => this.px(along(arc, from + (to - from) * i / n)))
  }
  /** Close to a world you watch from that world, so a path has to be drawn against it. */
  private local(ctx: CanvasRenderingContext2D, key: string, arc: Arc, out: boolean, when: number, from: number, to: number) {
    const w = this.px(this.where(key)), points: Point[] = []
    for (let i = 0; i <= 60; i++) {
      // The closer, the faster it turns.
      const part = out ? (i / 60) ** 2 : 1 - (1 - i / 60) ** 2, off = this.by(key, arc, from + (to - from) * part, when, out)
      if (off) points.push({ x: w.x + off.x, y: w.y + off.y })
    }
    if (points.length > 1) this.trace(ctx, points)
  }
  private fleetPath(ctx: CanvasRenderingContext2D, fleet: Fleet, { view, mine, you, chosen }: Scene) {
    const arc = fleet.arc!, { t, u } = this, ink = this.ink(fleet.who, view), course = mine?.fleets[fleet.id]?.course, picked = chosen?.fleet === fleet.id, end = fleet.near
    ctx.strokeStyle = ink
    ctx.lineWidth = 2.2 * u
    if (this.on && this.home(arc) === this.on && t - arc.t < 16) return this.local(ctx, this.on, arc, true, arc.t, arc.t, t)
    if (this.on && end?.world === this.on && end.t - t < 16) {
      ctx.setLineDash([2 * u, 6 * u])
      this.local(ctx, this.on, arc, false, end.t, t, end.t)
      ctx.setLineDash([])
      return this.local(ctx, this.on, arc, false, end.t, Math.max(arc.t, t - 6), t)
    }
    // From close by, a path round the sun says nothing.
    if (this.on) return
    this.trace(ctx, this.curve(arc, Math.max(arc.t, t - 26), t))
    ctx.lineWidth = 1.2 * u
    if (t - 26 > arc.t) this.trace(ctx, this.curve(arc, Math.max(arc.t, t - 60), t - 26, 24))
    // What lies ahead: your own plan, or what anybody could work out about somebody else.
    ctx.lineWidth = (picked ? 2.4 : 1.6) * u
    ctx.setLineDash([7 * u, 6 * u])
    if (course && fleet.who === you) {
      this.trace(ctx, this.curve(arc, t, course.turns[course.leg] ?? course.arrive))
      for (let i = course.leg + 1; i < course.legs.length; i++) this.trace(ctx, this.curve(course.legs[i]!, course.turns[i - 1]!, course.turns[i] ?? course.arrive))
    } else if (picked) this.trace(ctx, this.curve(arc, t, end?.t ?? t + 120))
    ctx.setLineDash([])
    if (picked && end?.world) this.cross(ctx, this.px(this.where(end.world, end.t)), ink, 6)
  }
  private rockPath(ctx: CanvasRenderingContext2D, rock: Rock, { view, chosen }: Scene) {
    if (this.on) return
    const { t, u } = this, ink = this.ink(rock.who, view), until = rock.hit?.t ?? t + (chosen?.rock === rock.id ? 240 : 40)
    ctx.strokeStyle = ink
    ctx.lineWidth = (rock.hit ? 2.4 : 1.8) * u
    ctx.setLineDash([0.1, 6 * u])
    this.trace(ctx, this.curve(rock.arc, t, until, 64))
    ctx.setLineDash([])
    if (rock.hit) this.cross(ctx, this.px(this.where(rock.hit.key, rock.hit.t)), BAD, 7)
  }
  private cross(ctx: CanvasRenderingContext2D, { x, y }: Point, ink: string, r: number) {
    r *= this.u
    ctx.strokeStyle = ink
    ctx.lineWidth = 3 * this.u
    ctx.beginPath()
    ctx.moveTo(x - r, y - r)
    ctx.lineTo(x + r, y + r)
    ctx.moveTo(x + r, y - r)
    ctx.lineTo(x - r, y + r)
    ctx.stroke()
  }
  private seen = ({ x, y }: Point, r: number) => x > -r && y > -r && x < this.w + r && y < this.h + r

  private world(ctx: CanvasRenderingContext2D, world: World, { view, chosen, aiming }: Scene) {
    const body = BODIES[world.key]!, at = this.px(this.where(world.key)), r = this.disc(body), orbit = this.orbit(body), { u } = this, ink = this.ink(world.who, view)
    this.hits.push({ ...at, r: Math.max(r, 14 * u), mark: { world: world.key } })
    if (!this.seen(at, orbit * 1.2)) return
    if (orbit > 38 * u || view.fleets.some(fleet => fleet.at === world.key)) {
      ctx.strokeStyle = LINE
      ctx.lineWidth = u
      ctx.setLineDash([1, 5 * u])
      this.circle(ctx, at, orbit)
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (chosen?.world === world.key || aiming) {
      ctx.strokeStyle = chosen?.world === world.key ? TEXT : SUL
      ctx.lineWidth = 2 * u
      this.circle(ctx, at, r + 6 * u)
      if (chosen?.world !== world.key) ctx.setLineDash([4 * u, 4 * u])
      ctx.stroke()
      ctx.setLineDash([])
    }
    const crumb = world.key === 'nib' || world.key === 'tuck'
    if (body.air) {
      ctx.fillStyle = LINE
      this.circle(ctx, at, Math.max(body.air * this.cam.k, r + 2.5 * u))
      ctx.fill()
    }
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.scale(r, r)
    ctx.beginPath()
    if (crumb) {
      if (world.key === 'tuck') ctx.scale(-1, 1)
      ctx.clip(art().crumb)
    } else {
      ctx.arc(0, 0, 1, 0, TAU)
      ctx.clip()
    }
    ctx.fillStyle = ink
    ctx.fillRect(-1, -1, 2, 2)
    this.skin(ctx, world.key)
    if (crumb && world.key === 'tuck') ctx.scale(-1, 1)
    // Night is where the sun is not.
    const s = this.where(world.key)
    ctx.rotate(-Math.atan2(s.y, s.x))
    ctx.fillStyle = '#10131f66'
    ctx.beginPath()
    ctx.arc(-0.35, 0, 1.12, 0, TAU)
    ctx.rect(1.2, -1.2, -2.4, 2.4)
    ctx.fill('evenodd')
    ctx.restore()
    if (r > 22 * u) this.town(ctx, world, at, r)
  }
  /** Every world has its own face. */
  private skin(ctx: CanvasRenderingContext2D, key: string) {
    ctx.fillStyle = ctx.strokeStyle = '#10131f4d'
    const spots = (list: [number, number, number, number?][]) => {
      ctx.beginPath()
      for (const [x, y, a, b = a] of list) {
        ctx.moveTo(x + a, y)
        ctx.ellipse(x, y, a, b, 0, 0, TAU)
      }
      ctx.fill()
    }
    const bands = (list: [number, number][], tilt = 0) => {
      ctx.save()
      ctx.rotate(tilt)
      for (const [y, high] of list) ctx.fillRect(-1.1, y - high / 2, 2.2, high)
      ctx.restore()
    }
    if (key === 'tarn') spots([[-0.3, -0.32, 0.42, 0.17], [0.3, 0.18, 0.46, 0.19], [-0.35, 0.58, 0.26, 0.11]])
    else if (key === 'mere') spots([[0.08, -0.05, 0.56, 0.38], [-0.55, 0.6, 0.22, 0.1]])
    else if (key === 'ochre') bands([[-0.45, 0.2], [0.02, 0.12], [0.45, 0.26]], -0.2)
    else if (key === 'umber') bands([[-0.3, 0.34], [0.5, 0.14]], 0.3)
    else if (key === 'brine') spots([[0, -1, 0.75, 0.42], [0, 1, 0.62, 0.34], [0.2, 0.05, 0.2, 0.08]])
    else if (key === 'dune') bands([[-0.6, 0.12], [-0.25, 0.12], [0.1, 0.12], [0.45, 0.12], [0.8, 0.12]], 0.7)
    else if (key === 'bellow') {
      bands([[-0.62, 0.16], [-0.2, 0.24], [0.28, 0.12], [0.66, 0.24]], -0.12)
      spots([[0.35, 0.28, 0.26, 0.15]])
    } else if (key === 'cinder') spots([[-0.35, -0.3, 0.24], [0.35, 0.12, 0.3], [-0.2, 0.5, 0.17], [0.3, -0.55, 0.12]])
    else spots([[-0.2, -0.2, 0.26], [0.35, 0.3, 0.18]])
  }
  /** What stands on a world */
  private town(ctx: CanvasRenderingContext2D, { places }: World, at: Point, r: number) {
    const z = Math.max(0.55, Math.min(2, r / 58)) * Math.sqrt(this.u)
    places.forEach((place, i) => {
      const a = (i + 0.5) * TAU / places.length - 0.35
      ctx.save()
      ctx.translate(at.x + Math.sin(a) * (r - z), at.y - Math.cos(a) * (r - z))
      ctx.rotate(a)
      ctx.scale(z, z)
      if (!place || place.done) {
        ctx.fillStyle = STAGE
        ctx.strokeStyle = place ? SUL : DIM
        ctx.lineWidth = 2
        ctx.setLineDash([3, 3])
        ctx.beginPath()
        ctx.arc(0, -8, 8, 0, TAU)
        ctx.fill()
        ctx.stroke()
        ctx.setLineDash([])
      }
      if (place) {
        ctx.fillStyle = place.done ? SUL : TEXT
        ctx.strokeStyle = STAGE
        ctx.lineWidth = 1.6
        if (place.done) ctx.scale(0.55, 0.55)
        ctx.stroke(art().kind[place.kind])
        ctx.fill(art().kind[place.kind], 'evenodd')
      }
      ctx.restore()
    })
  }
  private words(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, ink: string, px: number, align: CanvasTextAlign = 'center', bold = 700) {
    ctx.font = `${bold} ${px * this.u}px "Sofia Sans Condensed", "Arial Narrow", sans-serif`
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.strokeStyle = STAGE
    ctx.lineWidth = 4 * this.u
    ctx.strokeText(text, x, y)
    ctx.fillStyle = ink
    ctx.fillText(text, x, y)
    return ctx.measureText(text).width
  }
  /** Three little ships and how many there are of each */
  private crew(ctx: CanvasRenderingContext2D, crew: Crew, x: number, y: number, ink: string, center: boolean) {
    const { u } = this, list = SHIPS.filter(ship => crew[ship] > 0), step = 27 * u
    let at = center ? x - (list.length - 1) * step / 2 - 6 * u : x
    for (const ship of list) {
      ctx.save()
      ctx.translate(at, y)
      ctx.rotate(-Math.PI / 2)
      ctx.scale(0.78 * u, 0.78 * u)
      ctx.strokeStyle = STAGE
      ctx.lineWidth = 4
      ctx.stroke(art().ship[ship])
      ctx.fillStyle = ink
      ctx.fill(art().ship[ship])
      ctx.restore()
      this.words(ctx, String(crew[ship]), at + 7 * u, y + 0.5 * u, TEXT, 14, 'left')
      at += step
    }
  }
  private label(ctx: CanvasRenderingContext2D, world: World, { view, you }: Scene) {
    const body = BODIES[world.key]!, at = this.px(this.where(world.key)), { u } = this, far = this.orbit(body) > 52 * u
    if (!this.seen(at, 60 * u) || (far && this.on === world.key)) return
    let y = at.y + (view.fleets.some(fleet => fleet.at === world.key) || far ? this.orbit(body) : this.disc(body)) + 13 * u
    const wide = this.words(ctx, body.name, at.x - (world.guards ? 9 * u : 0), y, world.who === you ? SUL : TEXT, 15)
    if (world.guards) {
      // A shield for the guards
      const x = at.x + wide / 2 + 1 * u
      ctx.fillStyle = this.ink(world.who, view)
      ctx.beginPath()
      ctx.moveTo(x - 4.5 * u, y - 5 * u)
      ctx.lineTo(x + 4.5 * u, y - 5 * u)
      ctx.lineTo(x + 4.5 * u, y)
      ctx.lineTo(x, y + 6 * u)
      ctx.lineTo(x - 4.5 * u, y)
      ctx.fill()
      this.words(ctx, String(world.guards), x + 7 * u, y, TEXT, 14, 'left')
    }
    if (far) return
    const over = new Map<number, Crew>()
    for (const { at: key, who, crew } of view.fleets) {
      if (key !== world.key) continue
      const sum = over.get(who) ?? { raider: 0, lander: 0, tug: 0 }
      over.set(who, { raider: sum.raider + crew.raider, lander: sum.lander + crew.lander, tug: sum.tug + crew.tug })
    }
    for (const [who, crew] of over) this.crew(ctx, crew, at.x, y += 16 * u, this.ink(who, view), true)
  }
  private fleet(ctx: CanvasRenderingContext2D, fleet: Fleet, { view, chosen, still, you, mine }: Scene): Point {
    const { t, u } = this, ink = this.ink(fleet.who, view)
    let at: Point, turn: number, flame: boolean, big = 1
    if (fleet.arc) {
      const { arc } = fleet, end = fleet.near && { t: fleet.near.t, key: fleet.near.world }
      at = this.flying(arc, t, end)
      const ahead = this.flying(arc, t + 0.3, end)
      turn = Math.atan2(ahead.y - at.y, ahead.x - at.x)
      if (this.on) {
        // Against the world you watch from, not against the sun.
        const a = this.where(this.on), b = this.where(this.on, t + 0.3)
        if (this.home(arc) !== this.on && end?.key !== this.on) turn = Math.atan2(ahead.y - at.y + (b.y - a.y) * this.cam.k, ahead.x - at.x - (b.x - a.x) * this.cam.k)
      }
      flame = t - arc.t < 1.6
    } else {
      const spot = this.parked(fleet, t)
      at = spot
      turn = spot.turn
      flame = spot.dip || (!fleet.air && t - fleet.since >= 0 && t - fleet.since < 1.4) || (!!fleet.strike && t > fleet.strike.burn && t < fleet.strike.burn + 1.2)
      if (this.orbit(BODIES[fleet.at!]!) < 52 * u) big = 0.72
    }
    if (!this.seen(at, 30 * u)) return at
    const lead = fleet.crew.raider ? 'raider' : fleet.crew.lander ? 'lander' : 'tug', z = u * (1.05 + Math.min(0.5, heads(fleet.crew) * 0.04)) * big
    const waits = fleet.who === you && fleet.at && (mine?.fleets[fleet.id]?.next || (fleet.strike && t < fleet.strike.burn))
    if (chosen?.fleet === fleet.id || waits) {
      ctx.strokeStyle = waits ? SUL : TEXT
      ctx.lineWidth = 2 * u
      this.circle(ctx, at, 14 * u * big)
      ctx.stroke()
    }
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.rotate(turn)
    ctx.scale(z, z)
    if (flame && !still) {
      ctx.fillStyle = Math.sin(t * 40) > 0 ? SUL : FIRE
      ctx.fill(art().flame)
    }
    ctx.strokeStyle = STAGE
    ctx.lineWidth = 3
    ctx.stroke(art().ship[lead])
    ctx.fillStyle = ink
    ctx.fill(art().ship[lead])
    ctx.restore()
    if (!fleet.at || big === 1) this.crew(ctx, fleet.crew, at.x + 13 * u, at.y - 13 * u, ink, false)
    this.hits.push({ ...at, r: 9 * u, mark: { fleet: fleet.id } })
    return at
  }
  private rock(ctx: CanvasRenderingContext2D, rock: Rock, { view, chosen, still }: Scene) {
    const { t, u } = this, at = this.flying(rock.arc, t, rock.hit && { t: rock.hit.t, key: rock.hit.key }, true)
    this.hits.push({ ...at, r: 9 * u, mark: { rock: rock.id } })
    if (chosen?.rock === rock.id) {
      ctx.strokeStyle = TEXT
      ctx.lineWidth = 2 * u
      this.circle(ctx, at, 14 * u)
      ctx.stroke()
    }
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.rotate(still ? rock.id : t * 0.5 + rock.id)
    ctx.scale(1.15 * u, 1.15 * u)
    ctx.strokeStyle = STAGE
    ctx.lineWidth = 3
    ctx.stroke(art().rock)
    ctx.fillStyle = this.ink(rock.who, view)
    ctx.fill(art().rock)
    ctx.restore()
  }

  // ---- A plan
  private open(ctx: CanvasRenderingContext2D, { target, open = [] }: Plan) {
    const sun = this.px({ x: 0, y: 0 }), { far } = BODIES[target!.key]!
    ctx.strokeStyle = '#ffcf2170'
    ctx.lineWidth = 6 * this.u
    for (const [from, to] of open) {
      ctx.beginPath()
      ctx.arc(sun.x, sun.y, far * this.cam.k, -angleAt(target!, from), -angleAt(target!, to), true)
      ctx.stroke()
    }
  }
  private plan(ctx: CanvasRenderingContext2D, { trip, bad, target, label, rock }: Plan) {
    if (!trip) return
    const { u } = this, ink = bad ? BAD : SUL, first = trip.legs[0]!
    ctx.strokeStyle = ink
    ctx.lineWidth = 3 * u
    ctx.setLineDash(rock ? [0.1, 7 * u] : [9 * u, 6 * u])
    trip.legs.forEach((leg, i) => this.trace(ctx, this.curve(leg, i ? trip.turns[i - 1]! : trip.leave, trip.turns[i] ?? trip.arrive, 60)))
    ctx.setLineDash([])
    const a = this.px(first)
    if (trip.leave > this.t + 2) {
      ctx.fillStyle = STAGE
      ctx.lineWidth = 2.2 * u
      this.circle(ctx, a, 7 * u)
      ctx.fill()
      ctx.stroke()
    }
    for (const turn of trip.turns) {
      const key = this.home({ ...trip.legs[1]!, t: turn })
      ctx.lineWidth = 2.2 * u
      this.circle(ctx, this.px(trip.legs[1]!), 12 * u)
      ctx.stroke()
      if (key) this.words(ctx, BODIES[key]!.name, this.px(trip.legs[1]!).x, this.px(trip.legs[1]!).y - 22 * u, ink, 14)
    }
    const b = this.px(target ? worldAt(target, trip.arrive) : along(trip.legs.at(-1)!, trip.arrive))
    if (target) this.ring = b
    ctx.fillStyle = bad ? '#ff5a4529' : '#ffcf2129'
    this.circle(ctx, b, 26 * u)
    ctx.fill()
    ctx.fillStyle = STAGE
    ctx.strokeStyle = ink
    ctx.lineWidth = 3 * u
    this.circle(ctx, b, 11 * u)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = ink
    this.circle(ctx, b, 3.5 * u)
    ctx.fill()
    if (label) this.words(ctx, label, b.x, b.y - 36 * u, TEXT, 15)
  }

  // ---- Fire
  private shots(ctx: CanvasRenderingContext2D, key: string, list: { fleet: Fleet; at: Point }[], { view, still }: Scene) {
    const side = (who: number | null) => view.people.find(({ id }) => id === who)?.side ?? -1, world = view.worlds.find(world => world.key === key)!
    const gun = world.places.some(place => place?.kind === 'battery' && !place.done) && world.who !== null, w = this.px(this.where(key)), { t, u } = this
    const guns = [...list.filter(({ fleet }) => fleet.crew.raider > 0).map(({ fleet, at }) => ({ at, who: fleet.who as number | null })), ...gun ? [{ at: w, who: world.who }] : []]
    let n = Math.floor(t * 7)
    for (const from of guns) {
      const foes = list.filter(({ fleet }) => !fleet.air && side(fleet.who) !== side(from.who))
      if (!foes.length) continue
      n = (n * 7919 + 13) % 10007
      if (!still && n % 3) continue
      const { at } = foes[n % foes.length]!
      ctx.strokeStyle = this.ink(from.who, view)
      ctx.lineWidth = 1.6 * u
      const k = still ? 0 : (t * 7) % 1
      this.trace(ctx, [0, 0.35].map(part => ({ x: from.at.x + (at.x - from.at.x) * Math.min(1, k + part), y: from.at.y + (at.y - from.at.y) * Math.min(1, k + part) })))
    }
  }
  private sparks(ctx: CanvasRenderingContext2D, view: OrbitView) {
    const { t, u } = this
    this.effects = this.effects.filter(({ t: begin }) => t - begin < 1.6 && t >= begin - 1)
    for (const { what, key, fleet, at, t: begin, ink } of this.effects) {
      const k = Math.max(0, (t - begin) / 1.6), ship = view.fleets.find(({ id }) => id === fleet)
      const spot = key ? this.px(this.where(key)) : ship?.arc ? this.px(along(ship.arc, t)) : at && this.px(at)
      if (!spot) continue
      const r = (key ? this.disc(BODIES[key]!) : 6 * u) + 30 * u * (1 - (1 - k) ** 3)
      ctx.strokeStyle = what === 'flag' ? ink : k < 0.3 ? SUL : FIRE
      ctx.lineWidth = (what === 'flag' ? 5 : 4) * u * (1 - k)
      if (what === 'flag') {
        this.circle(ctx, spot, r)
        ctx.stroke()
        continue
      }
      for (let i = 0; i < 10; i++) {
        const a = i * TAU / 10 + begin, c = Math.cos(a), s = Math.sin(a)
        this.trace(ctx, [{ x: spot.x + c * r * 0.7, y: spot.y + s * r * 0.7 }, { x: spot.x + c * r, y: spot.y + s * r }])
      }
    }
  }
}

