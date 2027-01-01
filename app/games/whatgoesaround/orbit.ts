/** Two-body orbits in kilometres and seconds of flight. Everything that coasts is one of these. */
export interface State { x: number; y: number; vx: number; vy: number }

/** One second on the clock is a quarter of an hour of flight. */
export const CLOCK = 900
/** Pull of the sun, km³/s² */
export const SUN = 1.83e6
export const TAU = Math.PI * 2

export const size = (x: number, y: number) => Math.sqrt(x * x + y * y)

/** On a round orbit, counter-clockwise like everything here */
export function circle(r: number, angle: number, mu = SUN): State {
  const v = Math.sqrt(mu / r), c = Math.cos(angle), s = Math.sin(angle)
  return { x: r * c, y: r * s, vx: -s * v, vy: c * v }
}

/** Stumpff's two functions: one formula for ellipses, parabolas and hyperbolas. */
function stumpff(z: number): [number, number] {
  if (z > 1e-6) {
    const s = Math.sqrt(z)
    return [(1 - Math.cos(s)) / z, (s - Math.sin(s)) / (s * s * s)]
  }
  if (z < -1e-6) {
    const s = Math.sqrt(-z)
    return [(Math.cosh(s) - 1) / -z, (Math.sinh(s) - s) / (s * s * s)]
  }
  return [0.5 - z / 24, 1 / 6 - z / 120]
}

/** Where something that touches nothing is `dt` seconds later. */
export function coast(s: State, dt: number, mu = SUN): State {
  if (!dt) return { ...s }
  const r0 = size(s.x, s.y), q = Math.sqrt(mu), rv = s.x * s.vx + s.y * s.vy
  const alpha = 2 / r0 - (s.vx * s.vx + s.vy * s.vy) / mu
  // The way back in time is the way forward with every speed turned round.
  if (dt < 0 && alpha <= 0) {
    const back = coast({ x: s.x, y: s.y, vx: -s.vx, vy: -s.vy }, -dt, mu)
    return { x: back.x, y: back.y, vx: -back.vx, vy: -back.vy }
  }
  let chi: number, low = 0, high = Infinity
  if (alpha > 0) {
    const round = TAU / (q * alpha ** 1.5)
    dt = (dt % round + round) % round
    chi = q * alpha * dt
    high = TAU / Math.sqrt(alpha)
  } else {
    const a = 1 / Math.min(alpha, -1e-12)
    chi = Math.sqrt(-a) * Math.log(Math.max(1.01, -2 * mu * dt / (a * (rv + Math.sqrt(-mu * a) * (1 - r0 / a)))))
    if (!(chi > 0)) chi = q * dt / r0
  }
  let c: number, d: number, r: number
  for (let i = 0; i < 80; i++) {
    const x2 = chi * chi, z = alpha * x2
    ;[c, d] = stumpff(z)
    r = x2 * c + rv / q * chi * (1 - z * d) + r0 * (1 - z * c)
    const over = rv / q * x2 * c + (1 - alpha * r0) * x2 * chi * d + r0 * chi - q * dt, was = chi
    // Beyond all numbers is too far as well.
    if (over < 0) low = chi
    else high = chi
    chi -= over / r
    // Close to the sun a step can jump too far; the answer is always between these two.
    if (!(chi > low && chi < high)) chi = high < Infinity ? (low + high) / 2 : Math.max(1, was * 2)
    if (Math.abs(chi - was) < 1e-8) break
  }
  const x2 = chi * chi, z = alpha * x2
  ;[c, d] = stumpff(z)
  const f = 1 - x2 / r0 * c, g = dt - x2 * chi / q * d
  const x = f * s.x + g * s.vx, y = f * s.y + g * s.vy
  r = size(x, y)
  const fd = q / (r * r0) * (z * d - 1) * chi, gd = 1 - x2 / r * c
  return { x, y, vx: fd * s.x + gd * s.vx, vy: fd * s.y + gd * s.vy }
}

export interface Shape { /** How far from round */ e: number; p: number; /** Direction of the lowest point */ turn: number; low: number; /** Infinity when it never comes back */ high: number; /** Below zero: the wrong way round */ h: number }
export function shape(s: State, mu = SUN): Shape {
  const r = size(s.x, s.y), v2 = s.vx * s.vx + s.vy * s.vy, rv = s.x * s.vx + s.y * s.vy, h = s.x * s.vy - s.y * s.vx
  const ex = ((v2 - mu / r) * s.x - rv * s.vx) / mu, ey = ((v2 - mu / r) * s.y - rv * s.vy) / mu
  const e = size(ex, ey), p = h * h / mu
  return { e, p, turn: Math.atan2(ey, ex), low: p / (1 + e), high: e < 1 ? p / (1 - e) : Infinity, h }
}

/** Lambert's problem: the one orbit that goes from here to there, counter-clockwise, in this time. Undefined when there is none. */
export function between(ax: number, ay: number, bx: number, by: number, dt: number, mu = SUN) {
  const r1 = size(ax, ay), r2 = size(bx, by), cross = ax * by - ay * bx, dot = ax * bx + ay * by
  let angle = Math.atan2(cross, dot)
  if (angle < 0) angle += TAU
  const A = Math.sin(angle) * Math.sqrt(r1 * r2 / (1 - Math.cos(angle)))
  // Straight across the sun there is no single plane, and no single answer.
  if (!(Math.abs(A) > 2e-3 * r1) || dt <= 0) return undefined
  const q = Math.sqrt(mu)
  let y = 0
  const miss = (z: number) => {
    const [c, s] = stumpff(z)
    y = r1 + r2 + A * (z * s - 1) / Math.sqrt(c)
    if (y <= 0) return -40
    const time = ((y / c) ** 1.5 * s + A * Math.sqrt(y)) / q
    return time > 0 ? Math.log(time / dt) : -40
  }
  let low = 0, high = TAU * TAU - 1e-4, fLow = miss(0), fHigh: number
  if (fLow > 0) {
    high = 0
    fHigh = fLow
    low = -6
    while ((fLow = miss(low)) > 0) {
      high = low
      fHigh = fLow
      if (low < -400) return undefined
      low *= 2.5
    }
  } else if ((fHigh = miss(high)) < 0) return undefined
  // The Illinois method: as sure as halving, and a lot quicker.
  let z = 0, side = 0
  for (let i = 0; i < 60; i++) {
    z = fLow <= -39 ? (low + high) / 2 : (low * fHigh - high * fLow) / (fHigh - fLow)
    const f = miss(z)
    if (Math.abs(f) < 1e-11 || high - low < 1e-12) break
    if (f > 0) {
      high = z
      fHigh = f
      if (side === 1) fLow /= 2
      side = 1
    } else {
      low = z
      fLow = f
      if (side === -1) fHigh /= 2
      side = -1
    }
  }
  miss(z)
  if (y <= 0) return undefined
  const f = 1 - y / r1, g = A * Math.sqrt(y / mu), gd = 1 - y / r2
  return { vx: (bx - f * ax) / g, vy: (by - f * ay) / g, ux: (gd * bx - ax) / g, uy: (gd * by - ay) / g }
}

/** Burn low over a world that leaves you with this speed far away from it. Low is where a burn counts most: that is Oberth. */
export const climb = (mu: number, r: number, far: number) => Math.sqrt(far * far + 2 * mu / r) - Math.sqrt(mu / r)

/** How far a pass bends, in radians, for each half of it */
export const bend = (mu: number, r: number, far: number) => Math.asin(1 / (1 + r * far * far / mu))

/** The lowest point of a pass over a world, from the speed you come in with (`out` false) or want to leave with. */
export function pass(mu: number, r: number, vx: number, vy: number, out: boolean): State {
  const far = size(vx, vy) || 1e-6, turn = bend(mu, r, far) * (out ? -1 : 1), c = Math.cos(turn), s = Math.sin(turn)
  const ux = (vx * c - vy * s) / far, uy = (vx * s + vy * c) / far, v = Math.sqrt(far * far + 2 * mu / r)
  return { x: uy * r, y: -ux * r, vx: ux * v, vy: uy * v }
}
