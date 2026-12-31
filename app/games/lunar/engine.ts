import { angleOf, clamp, lerp, nose, shotVelocity, speeds, toWorld, upAt, uprightAt, wrap, type Motion, type Pose } from './flight'
import { METRES, MOON_GRAVITY, type Body, type Lander, type Pad, type Vec } from './model'
import { Terrain } from './terrain'

export const STEP = 1 / 120
/** Touching down softer than this counts as a landing (m/s, m/s, radians). */
export const SOFT = { fall: 5.8, drift: 4.2, tilt: 0.38 }
const ROUGH = { fall: 8.2, drift: 6.4, tilt: 0.62 }
/** Points that can touch the ground: both feet and the engine bell. */
const FEET: Vec[] = [{ x: -30, y: 30 }, { x: 30, y: 30 }, { x: 0, y: 22 }]
const REACH = 28
const SHOT_LIFE = 60

export type Verdict = 'soft' | 'rough' | 'crash'
export type State = 'flying' | 'landed' | 'crashed'
/** Climbing to orbit pays a bonus; landing on a deck is always the next step. */
export type Goal = 'land' | 'orbit'

export interface Controls {
  /** -1 left to 1 right */
  turn: number
  /** Sideways jets, -1 to 1 */
  slide: number
  /** Full power for as long as it is held */
  thrust: boolean
  /** Power that stays where you put it, 0 to 1 */
  throttle: number
  boost: boolean
  brake: boolean
  fire: boolean
  /** Stops the lander from spinning on */
  steady: boolean
}

export interface Shot extends Motion {
  age: number
  mine: boolean
}
export interface Spark extends Motion {
  life: number
  full: number
  size: number
  ink: string
}
export interface Craft extends Motion, Pose {
  spin: number
  fuel: number
  hull: number
}
export interface Landing {
  pad: string
  points: number
  /** Metres from the middle of the deck */
  off: number
  /** m/s */
  fall: number
}
export type Happening =
  | { type: 'landed'; landing: Landing }
  | { type: 'crashed'; cause: string }
  | { type: 'orbit' }
  | { type: 'shot'; shot: [number, number, number, number] }
  | { type: 'thud' }
  | { type: 'alarm' }

export const freshControls = (): Controls =>
  ({ turn: 0, slide: 0, thrust: false, throttle: 0, boost: false, brake: false, fire: false, steady: true })

/** One pilot over one world. Knows nothing about screens, sound or sockets. */
export class Flight {
  readonly terrain: Terrain
  readonly gravity: number
  readonly controls = freshControls()
  craft!: Craft
  state: State = 'flying'
  goal: Goal = 'land'
  score = 0
  landings = 0
  target = 0
  shots: Shot[] = []
  sparks: Spark[] = []
  /** What happened since the last look; the owner empties it. */
  news: Happening[] = []
  /** Power the engine gives right now, 0 to 1 */
  burn = 0
  private reload = 0
  private quiet = 0
  private sore = 0

  constructor(readonly body: Body, public lander: Lander, private random: () => number = Math.random) {
    this.terrain = new Terrain(body)
    this.gravity = body.gravity / METRES
    this.spawn()
  }

  get pad(): Pad {
    return this.terrain.pads[this.target]!
  }

  /** Metres between the lowest foot and the ground */
  get altitude() {
    return Math.max(0, this.clearance(this.craft)) * METRES
  }

  /** Engines are rated for the Moon, tuned up to lift off heavy worlds and down so light ones keep hold of you. */
  get rating() {
    return clamp(MOON_GRAVITY, this.body.gravity * 0.85, this.body.gravity * 3) / METRES
  }

  /** Speeds in m/s and the lean away from upright */
  get readings() {
    const { climb, drift } = speeds(this.craft)
    return { climb: climb * METRES, drift: drift * METRES, tilt: Math.abs(wrap(this.craft.angle - uprightAt(this.craft))) }
  }

  get orbitSpeed() {
    return Math.sqrt(this.gravity * Math.hypot(this.craft.x, this.craft.y))
  }

  /** A new run: falling in from the side towards a random deck. */
  spawn() {
    this.score = 0
    this.landings = 0
    this.goal = 'land'
    this.target = Math.floor(this.random() * this.terrain.pads.length)
    const side = this.random() < 0.5 ? -1 : 1
    // The same distance over the ground everywhere, but closer on the small worlds.
    const from = this.pad.angle - side * Math.min(0.8, (2300 + this.random() * 1100) / this.body.radius)
    const height = this.terrain.height(from) + 360 + this.random() * 260
    const up = { x: Math.cos(from), y: Math.sin(from) }
    const speed = Math.sqrt(this.gravity * height) * 0.56, fall = 4 + this.random() * 5
    this.place({
      x: up.x * height,
      y: up.y * height,
      vx: -up.y * side * speed - up.x * fall,
      vy: up.x * side * speed - up.y * fall
    }, this.lander.fuel, this.lander.hull)
  }

  /** Lift off from the deck you stand on, with a topped-up tank and a new target. */
  launch() {
    if (this.state !== 'landed') return
    const up = upAt(this.craft), climb = Math.sqrt(2 * this.gravity * 160)
    this.target = (this.target + 1) % this.terrain.pads.length
    this.goal = 'orbit'
    this.place({
      x: this.craft.x + up.x * 12,
      y: this.craft.y + up.y * 12,
      vx: up.x * climb,
      vy: up.y * climb
    }, Math.max(this.craft.fuel, this.lander.fuel * 0.85), Math.min(this.lander.hull, this.craft.hull + this.lander.hull * 0.25))
  }

  private place(motion: Motion, fuel: number, hull: number) {
    this.craft = { ...motion, angle: uprightAt(motion), spin: 0, fuel, hull }
    this.state = 'flying'
    this.controls.throttle = 0
    this.shots = []
    this.sparks = []
    this.sore = 0
    this.reload = 0
  }

  nextPad() {
    this.target = (this.target + 1) % this.terrain.pads.length
  }

  /** Someone else's shot arrives. */
  incoming([x, y, vx, vy]: number[]) {
    if (this.shots.length < 80) this.shots.push({ x: x!, y: y!, vx: vx!, vy: vy!, age: 0, mine: false })
  }

  step(dt: number, spectator = false) {
    if (!spectator && this.state === 'flying') this.fly(dt)
    else {
      this.burn = 0
      if (this.state === 'landed') this.settle(Math.min(1, dt * 8))
    }
    this.moveShots(dt, spectator)
    this.sparks = this.sparks.filter((s) => {
      const up = upAt(s)
      s.vx -= up.x * this.gravity * 0.25 * dt
      s.vy -= up.y * this.gravity * 0.25 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      return (s.life -= dt) > 0
    })
  }

  /** Both feet down */
  private settle(t: number) {
    const { craft } = this
    const up = upAt(craft), gap = this.clearance(craft)
    craft.angle += wrap(uprightAt(craft) - craft.angle) * t
    craft.x -= up.x * gap * t
    craft.y -= up.y * gap * t
  }

  private fly(dt: number) {
    const { craft, lander, controls: c, gravity } = this
    craft.spin += c.turn * lander.turn * dt
    if (c.brake) this.turnBack(dt)
    else if (c.steady && !c.turn) craft.spin *= 0.03 ** dt
    craft.spin *= 0.18 ** dt
    craft.angle = wrap(craft.angle + craft.spin * dt)

    const before = Math.hypot(craft.vx, craft.vy)
    const aim = nose(craft.angle)
    let power = c.thrust ? 1 : c.throttle
    if (c.brake && before > 0.5) {
      const lined = -(aim.x * craft.vx + aim.y * craft.vy) / before
      if (lined > 0.58) power = Math.max(power, 0.25 + lined * 0.65)
    }
    if (!craft.fuel) power = 0
    this.burn = power
    let ax = 0, ay = 0
    if (power > 0.01) {
      const boost = c.boost ? 1.35 : 1
      const thrust = this.rating * lander.power * power * boost
      ax += aim.x * thrust
      ay += aim.y * thrust
      craft.fuel = Math.max(0, craft.fuel - power * boost * lander.fuel / 58 * dt)
      this.exhaust(dt, power)
    }
    const up = upAt(craft)
    if (c.slide && craft.fuel) {
      const jets = c.slide * this.rating * 0.6
      ax += up.y * jets
      ay -= up.x * jets
      craft.fuel = Math.max(0, craft.fuel - 0.4 * dt)
    }
    // A braking burn stops you; it never throws you back the way you came.
    if (c.brake && ax * craft.vx + ay * craft.vy < 0) {
      const vx = craft.vx + (ax - up.x * gravity) * dt, vy = craft.vy + (ay - up.y * gravity) * dt
      const after = Math.hypot(vx, vy), k = after > before && after ? before / after : 1
      craft.vx = vx * k
      craft.vy = vy * k
    } else {
      craft.vx += (ax - up.x * gravity) * dt
      craft.vy += (ay - up.y * gravity) * dt
    }

    const was = { x: craft.x, y: craft.y, angle: craft.angle }
    craft.x += craft.vx * dt
    craft.y += craft.vy * dt
    this.sore = Math.max(0, this.sore - dt)
    this.quiet = Math.max(0, this.quiet - dt)
    this.reload = Math.max(0, this.reload - dt)
    if (this.clearance(craft) <= 0) this.touch(was)
    else if (Math.hypot(craft.x, craft.y) > this.body.radius * 5) this.crash('You drifted off into space.')
    if (this.state !== 'flying') return

    if (c.fire && !this.reload) this.shoot()
    const { climb } = this.readings
    if (!this.quiet && climb < -SOFT.fall && this.altitude < -climb * 5) {
      this.quiet = 0.85
      this.news.push({ type: 'alarm' })
    }
    if (this.goal === 'orbit') this.checkOrbit()
  }

  /** Swing the engine round against the direction of flight. */
  private turnBack(dt: number) {
    const { craft } = this
    if (Math.hypot(craft.vx, craft.vy) < 0.5) return
    const error = wrap(Math.atan2(-craft.vx, -craft.vy) - craft.angle)
    craft.angle = wrap(craft.angle + error * Math.min(1, dt * 4.5))
    craft.spin = 0
  }

  private checkOrbit() {
    const { climb, drift } = speeds(this.craft)
    if (this.clearance(this.craft) < this.body.radius * 0.12 || Math.abs(climb) > this.orbitSpeed * 0.08) return
    if (Math.abs(Math.abs(drift) / this.orbitSpeed - 1) > 0.15) return
    this.goal = 'land'
    this.score += 250
    this.news.push({ type: 'orbit' })
  }

  /** Units between the ground and the lowest point of a pose. */
  clearance(pose: Pose) {
    return Math.min(...FEET.map(foot => this.terrain.above(toWorld(foot, pose))))
  }

  private touch(was: Pose) {
    const { craft, lander } = this
    let low = 0, high = 1
    const now = { x: craft.x, y: craft.y }
    for (let i = 0; i < 10; i++) {
      const t = (low + high) / 2
      if (this.clearance({ x: lerp(was.x, now.x, t), y: lerp(was.y, now.y, t), angle: craft.angle }) > 0) low = t
      else high = t
    }
    craft.x = lerp(was.x, now.x, low)
    craft.y = lerp(was.y, now.y, low)
    const up = upAt(craft)
    // Turning on the spot can push a foot into the ground; lift the lander out.
    const sunk = this.clearance(craft)
    if (sunk <= 0) {
      craft.x += up.x * (0.1 - sunk)
      craft.y += up.y * (0.1 - sunk)
    }
    const { climb, drift, tilt } = this.readings
    const fall = Math.max(0, -climb), slip = Math.abs(drift)
    const pad = this.terrain.padAt(craft)
    if (pad && this.verdict() === 'soft') return this.land(pad, fall)

    if (!this.sore) {
      const toppled = tilt > 1.15
      const harm = (Math.max(0, fall - 5.4) * 8 + Math.max(0, slip - 4.2) * 5 + Math.max(0, tilt - 0.42) * 30 + (toppled ? 60 : 0)) * Math.sqrt(lander.mass / 1000)
      if (harm > 1) {
        this.sore = 0.25
        craft.hull = Math.max(0, craft.hull - harm)
        this.news.push({ type: 'thud' })
        this.burst(craft, this.body.line, 6 + Math.round(harm / 8))
      }
      if (!craft.hull) return this.crash(pad ? 'You hit the deck too hard.' : toppled ? 'You tipped over on the rocks.' : 'You flew into the ground.')
    }
    // Bounce a little, scrape along and settle upright.
    const { climb: v, drift: w } = speeds(craft)
    const climbs = v < 0 ? -v * 0.12 : v, slides = w * 0.985
    craft.vx = up.x * climbs - up.y * slides
    craft.vy = up.y * climbs + up.x * slides
    craft.spin += wrap(uprightAt(craft) - craft.angle) * 0.05
    if (!craft.fuel && Math.hypot(craft.vx, craft.vy) < 3) this.crash('You ran out of fuel, far from a deck.')
  }

  private land(pad: Pad, fall: number) {
    const { craft } = this
    const off = this.terrain.along(angleOf(craft), pad.angle)
    this.state = 'landed'
    this.landings++
    const points = Math.max(80, Math.round(180 + (1 - off / pad.half) * 180 + (1 - fall / SOFT.fall) * 120 + craft.fuel / this.lander.fuel * 200 + this.landings * 25))
    this.score += points
    this.target = this.terrain.pads.indexOf(pad)
    craft.vx = craft.vy = craft.spin = 0
    this.burst(craft, this.body.line, 14)
    this.news.push({ type: 'landed', landing: { pad: pad.name, points, off: off * METRES, fall } })
  }

  private crash(cause: string) {
    this.state = 'crashed'
    this.burn = 0
    this.craft.hull = 0
    this.burst(this.craft, '#d92b1e', 26)
    this.burst(this.craft, '#ffcf21', 18)
    this.news.push({ type: 'crashed', cause })
  }

  verdict(): Verdict {
    const { climb, drift, tilt } = this.readings
    const within = (limit: typeof SOFT) => -climb < limit.fall && Math.abs(drift) < limit.drift && tilt < limit.tilt
    return within(SOFT) ? 'soft' : within(ROUGH) ? 'rough' : 'crash'
  }

  private shoot() {
    const { craft } = this
    const aim = nose(craft.angle), from = toWorld({ x: 0, y: -46 }, craft)
    const v = shotVelocity(from, { x: craft.vx, y: craft.vy }, aim, this.gravity)
    this.reload = 0.9
    this.shots.push({ ...from, vx: v.x, vy: v.y, age: 0, mine: true })
    this.news.push({ type: 'shot', shot: [from.x, from.y, v.x, v.y] })
  }

  private moveShots(dt: number, spectator: boolean) {
    this.shots = this.shots.filter((s) => {
      const up = upAt(s)
      s.vx -= up.x * this.gravity * dt
      s.vy -= up.y * this.gravity * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.age += dt
      if (this.terrain.above(s) <= 0) {
        this.burst(s, '#ffcf21', 8)
        return false
      }
      // Your own shot can come all the way round the world.
      if (!spectator && this.state === 'flying' && (!s.mine || s.age > 1) && Math.hypot(s.x - this.craft.x, s.y - this.craft.y) < REACH) {
        this.struck(s)
        return false
      }
      return s.age < SHOT_LIFE
    })
  }

  private struck(shot: Shot) {
    const { craft } = this
    craft.hull = Math.max(0, craft.hull - 60)
    craft.vx += shot.vx * 0.06
    craft.vy += shot.vy * 0.06
    craft.spin += clamp((shot.x - craft.x) * 0.03, -1, 1)
    this.burst(shot, '#d92b1e', 16)
    this.news.push({ type: 'thud' })
    if (!craft.hull) this.crash(shot.mine ? 'Your own shot came all the way round.' : 'Another pilot shot you down.')
  }

  /** Where you end up if you touch nothing: the path, and the ground at the end of it if there is any. */
  forecast(steps = 170, dt = 0.24) {
    let { x, y, vx, vy } = this.craft
    const path: Vec[] = []
    for (let i = 0; i < steps; i++) {
      const up = upAt({ x, y })
      vx -= up.x * this.gravity * dt
      vy -= up.y * this.gravity * dt
      x += vx * dt
      y += vy * dt
      path.push({ x, y })
      if (this.terrain.above({ x, y }) <= 0) return { path, hit: true }
    }
    return { path, hit: false }
  }

  private exhaust(dt: number, power: number) {
    if (Math.random() > power * dt * 60) return
    const { craft } = this
    const out = nose(craft.angle), from = toWorld({ x: 0, y: 24 }, craft)
    const speed = 50 + Math.random() * 40, side = (Math.random() - 0.5) * 22
    this.sparks.push({
      ...from,
      vx: craft.vx - out.x * speed + out.y * side,
      vy: craft.vy - out.y * speed - out.x * side,
      life: 0.5,
      full: 0.5,
      size: 2 + Math.random() * 3,
      ink: Math.random() < 0.5 ? '#ffcf21' : '#ff8c26'
    })
  }

  private burst(at: Vec, ink: string, count: number) {
    const up = upAt(at)
    for (let i = 0; i < count; i++) {
      const a = (Math.random() - 0.5) * Math.PI, speed = 18 + Math.random() * 60, life = 0.7 + Math.random() * 0.5
      this.sparks.push({
        x: at.x - up.x * 20,
        y: at.y - up.y * 20,
        vx: (up.x * Math.cos(a) - up.y * Math.sin(a)) * speed,
        vy: (up.y * Math.cos(a) + up.x * Math.sin(a)) * speed,
        life,
        full: 1.2,
        size: 2 + Math.random() * 5,
        ink
      })
    }
  }
}
