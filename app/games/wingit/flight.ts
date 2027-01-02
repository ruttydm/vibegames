/**
 * How a bird flies. Height is money: dive and it turns into speed, pull up and you get most of it back, flap to earn some.
 * Nothing here draws or listens to keys, so the tests and the computer birds fly with the very same wings.
 */
import { airAt } from './air'
import type { Bird } from './birds'
import { bump, EDGE, floor, perchesNear, type Perch, type Solid } from './land'
import { clamp, ease, easeAngle, mix, smooth, turn } from './maths'

export const GRAVITY = 9.8
export type Mode = 'air' | 'ground' | 'perch' | 'water' | 'tumble' | 'ride'
export interface Wishes {
  /** -1 left to 1 right */
  turn: number
  /** 1 leans forward: faster and down. -1 leans back: up, then slower, then you land. */
  lean: number
  /** Held or tapped */
  flap: boolean
  /** Fly to where somebody looks: heading and how steep. It goes before `turn`. */
  aim?: { h: number; g: number }
  /** On the ground: walk this way, -1 to 1 east and south */
  walk?: [number, number]
}
/** What just happened, for sound, feathers and the list of silly things */
export type Deed = 'flap' | 'leap' | 'land' | 'perch' | 'splash' | 'bonk' | 'brush' | 'roll'
export interface Flyer {
  x: number; y: number; z: number
  /** Speed along its path, and how steep that path is */
  v: number
  g: number
  h: number
  bank: number
  /** Metres a second up that don't come from the path: wing beats, falling */
  w: number
  mode: Mode
  /** Where it sits */
  on?: Perch
  /** What it stands on */
  solid?: Solid
  /** Where it is being pulled to, for the last metres of a landing */
  to?: Perch
  /** Seconds since the last wing beat */
  beat: number
  /** Seconds of dizziness left */
  dizzy: number
  /** Wet feathers, 0 to 1 */
  wet: number
  /** How far its wings are tucked in, 0 to 1. For the picture and for speed. */
  tuck: number
  /** A barrel roll that is on: 0 to 1, and which way */
  roll: number
  rolls: number
  /** What the air did last */
  up: number
  warm: number
  /** Metres to what is below */
  high: number
  /** What it carries weighs this much */
  load: number
  /** How fast it walks */
  pace: number
  /** Hands off: whatever it does next, this may not catch it again for a moment */
  shy: number
}
export const hatch = (x = 0, y = 0, z = 0, h = 0): Flyer => ({ x, y, z, v: 0, g: 0, h, bank: 0, w: 0, mode: 'ground', beat: 9, dizzy: 0, wet: 0, tuck: 0, roll: 0, rolls: 0, up: 0, warm: 0, high: 0, load: 0, pace: 0, shy: 0 })
/** Put it on a perch, looking that way */
export const sit = (f: Flyer, on: Perch, h = f.h) => Object.assign(f, { x: on.x, y: on.y + FEET, z: on.z, h, v: 0, g: 0, w: 0, bank: 0, pace: 0, mode: 'perch', on, to: undefined, solid: undefined })
/** As fast as anything falls here */
export const FASTEST = 40
/** The body, from its middle to its feet */
const FEET = .12
/** How near you have to be for a perch to take you */
export const REACH = 5

/** The perch this bird would get if it came in now: near, ahead, and not above its head. */
export function perchAhead(f: Flyer, far = 16): Perch | undefined {
  const px = f.x + Math.sin(f.h) * far * .45, pz = f.z - Math.cos(f.h) * far * .45
  let best: Perch | undefined, least = Infinity
  for (const p of perchesNear(px, pz, far * .75)) {
    const dx = p.x - f.x, dz = p.z - f.z, dy = p.y - f.y, d = Math.hypot(dx, dz), side = Math.abs(turn(Math.atan2(dx, -dz) - f.h))
    if (dy > 2.5 || dy < -Math.max(4, d * 1.1) || (d > 3 && side > .75)) continue
    const cost = d + Math.abs(dy) * 1.3 + side * 5 - (p.name ? 2 : 0)
    if (cost < least) {
      least = cost
      best = p
    }
  }
  return best
}

/** One step, `dt` seconds at the clock `t`. Keep it under a twentieth of a second. */
export function fly(f: Flyer, b: Bird, wish: Wishes, dt: number, t: number, say: (deed: Deed, hard?: number) => void = () => {}) {
  f.beat += dt
  f.shy = Math.max(0, f.shy - dt)
  f.wet = Math.max(0, f.wet - dt / (f.mode === 'water' ? 1e9 : 9))
  if (f.roll) {
    f.roll += dt / .62
    if (f.roll >= 1) f.roll = 0
  }
  if (f.mode === 'ride') return
  if (f.mode === 'ground' || f.mode === 'perch' || f.mode === 'water') return stand(f, b, wish, dt, t, say)
  if (f.mode === 'tumble') return tumble(f, dt, say)
  if (f.to && !wish.flap) return settle(f, dt, say)
  f.to = undefined

  const air = airAt(f.x, f.y, f.z, t), heavy = f.load / b.strong, weak = 1 - .45 * clamp(heavy - .4) - .35 * f.wet
  f.up = air.up
  f.warm = air.warm
  const hold = clamp((f.v - b.slow) / (b.cruise - b.slow))
  let lean = clamp(wish.lean, -1, 1), steer = clamp(wish.turn, -1, 1)
  if (wish.aim) {
    steer = clamp(turn(wish.aim.h - f.h) * 2.1, -1, 1)
    lean = 0
  }

  // A wing beat
  if (wish.flap && f.beat >= b.rhythm * (1 + .25 * heavy)) {
    f.beat = 0
    const slow = 1 - hold
    f.w += b.beat * weak * (1 + slow * .5)
    f.v += b.push * weak * clamp(1.5 - f.v / (b.cruise * 1.25), 0, 1.3) * (lean < -.5 ? .25 : 1)
    say('flap')
  }
  const flapping = f.beat < b.rhythm * 1.6

  // How steep: on its own it settles into a glide, and after a dive it levels out and swoops up a little
  const rest = -b.sink * (1 + .25 * heavy) + clamp((f.v - b.cruise) / b.cruise, -.6, 1) * .34 + (flapping ? .1 : 0)
  let steep = rest
  if (wish.aim) steep = mix(rest, clamp(wish.aim.g, -1.3, 1.15), .15 + .85 * (wish.aim.g < 0 ? 1 : hold))
  else if (lean > 0) steep = mix(rest, -1.22, lean)
  else if (lean < 0) steep = mix(rest, 1.02, -lean * hold)
  // Too slow, and the nose goes down by itself
  steep = Math.min(steep, mix(-.5, 1.3, clamp(f.v / b.slow - .25)))
  // No bird dives into the street: it pulls up in time and races along it. What lies a little ahead counts too.
  const below = floor(f.x, f.z, f.y), high = f.high = f.y - FEET - below.y, soon = f.v * .3, next = floor(f.x + Math.sin(f.h) * soon, f.z - Math.cos(f.h) * soon, f.y)
  const least = -clamp((Math.min(high, f.y - FEET - next.y) - .35) / Math.max(4, f.v * .5), -.3, 1.3), saves = steep < least && f.v > b.slow
  f.g = ease(f.g, saves ? least : steep, saves ? 9 : lean || wish.aim ? 3.6 : 2.1, dt)

  // Close to the ground and the water the air carries you
  const cushion = smooth(2.6, .5, high) * hold * (lean > .2 ? 0 : 1)
  if (cushion && f.g < 0 && (!wish.aim || wish.aim.g > -.22)) f.g = ease(f.g, -.012, 7 * cushion, dt)

  const brake = lean < 0 ? -lean * (1 - hold * .85) : 0
  const drag = GRAVITY * Math.sin(b.sink) / b.cruise ** 2
  f.v += (-GRAVITY * Math.sin(f.g) - drag * f.v * f.v * (1 - .5 * cushion) * (1 + .4 * Math.abs(f.bank)) - brake * 7 * smooth(b.slow * .3, b.slow, f.v)) * dt
  f.v = clamp(f.v, 0, FASTEST)
  f.tuck = ease(f.tuck, wish.flap ? 0 : clamp(-f.g * 1.5 - .25), 7, dt)

  // What wings can't hold sinks. Leaning back spreads them, and then it is more of a flutter.
  const sinks = f.v < b.slow ? (1 - f.v / b.slow) * (brake ? 2.3 : 6) + f.wet * 1.5 : 0
  f.w = ease(f.w, -sinks, f.w > 0 ? 2.6 : 3.4, dt)

  // Lean into the turn. Slow birds turn tighter.
  f.bank = ease(f.bank, steer * mix(.5, 1.12, hold), wish.aim ? 7 : 5.2, dt)
  f.h = turn(f.h + Math.sin(f.bank) * b.turn * (1.35 - .35 * clamp(f.v / b.cruise, 0, 2)) * .96 * dt + (1 - hold) * steer * 1.4 * dt)

  const ahead = f.v * Math.cos(f.g), sin = Math.sin(f.h), cos = Math.cos(f.h)
  let x = f.x + (sin * ahead + air.x * .45) * dt, z = f.z + (-cos * ahead + air.z * .45) * dt
  const y = Math.min(260, f.y + (f.v * Math.sin(f.g) + f.w + air.up) * dt)

  // Far out the sea breeze turns you round
  const far = Math.hypot(x, z)
  if (far > EDGE) {
    const home = Math.atan2(-x, z)
    f.h = easeAngle(f.h, home, 2.2 * smooth(EDGE, EDGE + 40, far) + .6, dt)
    if (far > EDGE + 60) {
      x *= (EDGE + 60) / far
      z *= (EDGE + 60) / far
    }
  }

  // Walls
  const wall = bump(x, y, z, .42)
  if (wall) {
    const into = -(sin * wall.nx - cos * wall.nz) * ahead
    x += wall.nx * wall.deep
    z += wall.nz * wall.deep
    if (into > 8.5) {
      Object.assign(f, { x: x + wall.nx * .3, y, z: z + wall.nz * .3, mode: 'tumble', dizzy: 1.15, v: into * .28, h: Math.atan2(wall.nx, -wall.nz), w: 1.6, g: 0, to: undefined })
      return say('bonk', into)
    }
    // Brush along it
    if (into > 0) {
      const along = Math.atan2(wall.nz * (cos * wall.nx + sin * wall.nz > 0 ? 1 : -1), wall.nx * (cos * wall.nx + sin * wall.nz > 0 ? 1 : -1))
      const way = [along, turn(along + Math.PI)].reduce((a, c) => Math.abs(turn(a - f.h)) < Math.abs(turn(c - f.h)) ? a : c)
      f.h = easeAngle(f.h, way, 9, dt)
      f.v *= 1 - clamp(into / 30) * dt * 6
      say('brush', into)
    }
  }

  // The ground, a roof, the water
  const land = floor(x, z, Math.max(f.y, y)), feet = land.y + FEET
  if (y <= feet) {
    const hard = -(f.v * Math.sin(f.g) + f.w + air.up)
    f.x = x
    f.z = z
    f.y = feet
    if (land.wet) {
      say('splash', hard)
      if (!b.swims) f.wet = 1
      return Object.assign(f, { mode: 'water', v: Math.min(4, f.v * .4), w: 0, g: 0, bank: 0, solid: undefined, on: undefined })
    }
    if (hard > 12.5) {
      Object.assign(f, { mode: 'tumble', dizzy: 1, v: f.v * .3, w: 2.6, g: 0 })
      return say('bonk', hard)
    }
    Object.assign(f, { mode: 'ground', v: Math.min(7, f.v * .6), w: 0, g: 0, solid: land.on, on: undefined, shy: .15 })
    return say('land', hard)
  }
  f.x = x
  f.y = y
  f.z = z

  // Coming in slowly next to a good place to sit
  if (!f.shy && !wish.flap && (lean < -.35 || (f.v < b.slow && f.beat > .9))) {
    const perch = perchAhead(f, REACH * 2)
    if (perch && Math.hypot(perch.x - x, perch.y - y, perch.z - z) < REACH && f.v < b.cruise * 1.15) f.to = perch
  }
}

/** The last metres to a perch: a flare, and there you sit. */
function settle(f: Flyer, dt: number, say: (deed: Deed, hard?: number) => void) {
  const p = f.to!, dx = p.x - f.x, dy = p.y + FEET - f.y, dz = p.z - f.z, d = Math.hypot(dx, dy, dz), speed = clamp(d * 3.4, 1.6, 9)
  f.h = d > 1 ? easeAngle(f.h, Math.atan2(dx, -dz), 6, dt) : f.h
  f.g = ease(f.g, .5, 6, dt)
  f.bank = ease(f.bank, 0, 6, dt)
  f.v = ease(f.v, speed, 7, dt)
  f.w = 0
  f.tuck = ease(f.tuck, 0, 8, dt)
  const go = f.v * dt
  if (d <= go + .04) {
    Object.assign(f, { x: p.x, y: p.y + FEET, z: p.z, v: 0, g: 0, bank: 0, mode: 'perch', on: p, to: undefined, solid: undefined })
    return say('perch')
  }
  f.x += dx / d * go
  // First over it, then down on it
  f.y += (dy / d + (d > 1.2 ? .25 : 0)) * go
  f.z += dz / d * go
}

/** Dizzy from a wall: fall a little, then find your wings again. Nobody gets hurt. */
function tumble(f: Flyer, dt: number, say: (deed: Deed, hard?: number) => void) {
  f.dizzy -= dt
  f.w -= GRAVITY * .8 * dt
  f.v = ease(f.v, 0, 1.4, dt)
  f.bank += dt * 9
  let x = f.x + Math.sin(f.h) * f.v * dt, z = f.z - Math.cos(f.h) * f.v * dt
  f.y += f.w * dt
  const wall = bump(x, f.y, z, .42)
  if (wall) {
    x += wall.nx * wall.deep
    z += wall.nz * wall.deep
  }
  f.x = x
  f.z = z
  const land = floor(x, z, f.y - f.w * dt + .3), feet = land.y + FEET
  if (f.y <= feet) {
    f.y = feet
    if (land.wet) {
      say('splash', 4)
      f.wet = 1
      return Object.assign(f, { mode: 'water', w: 0, bank: 0, v: 0, dizzy: 0 })
    }
    if (f.w < -3) {
      f.w *= -.3
      return
    }
    return Object.assign(f, { mode: 'ground', w: 0, bank: 0, v: 0, solid: land.on })
  }
  if (f.dizzy <= 0) Object.assign(f, { mode: 'air', bank: turn(f.bank), v: Math.max(f.v, 4), g: -.4 })
}

/** On your feet, or paddling */
function stand(f: Flyer, b: Bird, wish: Wishes, dt: number, t: number, say: (deed: Deed, hard?: number) => void) {
  f.bank = ease(f.bank, 0, 9, dt)
  f.g = ease(f.g, 0, 9, dt)
  f.tuck = ease(f.tuck, 0, 5, dt)
  f.up = f.warm = f.high = 0
  if (wish.flap && !f.shy) {
    Object.assign(f, { mode: 'air', v: Math.max(f.v, f.mode === 'perch' && f.y > 7 ? b.cruise * .9 : b.slow * 1.2), w: b.beat * (f.mode === 'water' && !b.swims ? 1.5 : 2.1), g: .25, beat: 0, on: undefined, solid: undefined, shy: 1, pace: 0 })
    say('leap')
    return say('flap')
  }
  let [wx, wz] = wish.walk ?? [0, 0]
  const wants = Math.min(1, Math.hypot(wx, wz))
  // From a perch the first step is a step off it
  if (f.mode === 'perch' && f.on) {
    if (wants > .3) f.h = easeAngle(f.h, Math.atan2(wx, -wz), 9, dt)
    f.pace = 0
    if (f.on.kind !== 'wire' || wants < .3) return
    // Along a wire you can shuffle
    const next = perchesNear(f.x, f.z, 2.4).filter(p => p.kind === 'wire' && p !== f.on && Math.abs(p.y - f.on!.y) < .7).map(p => ({ p, d: Math.hypot(p.x - f.x, p.z - f.z), k: ((p.x - f.x) * wx + (p.z - f.z) * wz) / Math.hypot(p.x - f.x, p.z - f.z) })).filter(({ k, d }) => k > .6 && d < 2).sort((a, c) => a.d - c.d)[0]
    if (!next || f.shy) return
    Object.assign(f, { on: next.p, x: next.p.x, y: next.p.y + FEET, z: next.p.z, shy: .22 })
    return
  }
  if (wants > .05) f.h = easeAngle(f.h, Math.atan2(wx, -wz), 9, dt)
  const speed = b.walk * (f.mode === 'water' ? .8 : 1) * (1 - .3 * clamp(f.load / b.strong - .5))
  f.pace = ease(f.pace, wants * speed, 10, dt)
  f.v = ease(f.v, 0, f.mode === 'water' ? 1.4 : 5, dt)
  const go = f.pace + f.v
  wx = Math.sin(f.h)
  wz = -Math.cos(f.h)
  let x = f.x + wx * go * dt, z = f.z + wz * go * dt
  const wall = bump(x, f.y + .1, z, .3)
  // Kerbs, steps and low walls are no trouble
  if (wall && (floor(wall.s.x, wall.s.z, Infinity).y > f.y + .8 || wall.s.y1 > f.y + .8)) {
    x += wall.nx * wall.deep
    z += wall.nz * wall.deep
  }
  if (Math.hypot(x, z) > EDGE + 40) return
  const land = floor(x, z, f.y + .8), feet = land.y + FEET
  f.x = x
  f.z = z
  if (feet < f.y - .9) return Object.assign(f, { mode: 'air', v: Math.max(3, go), g: -.25, w: 0, solid: undefined, shy: .3 })
  f.y = ease(f.y, feet, 18, dt)
  f.solid = land.on
  if (land.wet && f.mode !== 'water') {
    f.mode = 'water'
    if (!b.swims) f.wet = Math.max(f.wet, .6)
    say('splash', 1)
  } else if (!land.wet) f.mode = 'ground'
  if (f.mode === 'water') f.y += Math.sin(t * 2 + f.x) * .03
}

/** Start a barrel roll */
export function roll(f: Flyer, way: number, say: (deed: Deed) => void = () => {}) {
  if (f.mode !== 'air' || f.roll || f.to) return
  f.roll = .001
  f.rolls = Math.sign(way) || 1
  say('roll')
}
