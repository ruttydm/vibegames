import type { Vec } from './model'

export interface Pose extends Vec {
  /** Clockwise from straight up in world space */
  angle: number
}
export interface Motion extends Vec {
  vx: number
  vy: number
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))

/** The same angle between -π and π. */
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

export const angleOf = ({ x, y }: Vec) => Math.atan2(y, x)

/** Straight up at this point of a round world. */
export function upAt({ x, y }: Vec): Vec {
  const length = Math.hypot(x, y) || 1
  return { x: x / length, y: y / length }
}

/** The pose angle of a lander that stands upright here. */
export const uprightAt = ({ x, y }: Vec) => Math.atan2(x, y)

/** Speed away from the ground and speed along it (counter-clockwise). */
export function speeds(m: Motion) {
  const up = upAt(m)
  return { climb: m.vx * up.x + m.vy * up.y, drift: m.vy * up.x - m.vx * up.y }
}

export const nose = (angle: number): Vec => ({ x: Math.sin(angle), y: Math.cos(angle) })

/** A point on the lander (x right, y down, as it is drawn) in world space. */
export function toWorld(point: Vec, pose: Pose): Vec {
  const sin = Math.sin(pose.angle), cos = Math.cos(pose.angle)
  return {
    x: pose.x + point.x * cos - point.y * sin,
    y: pose.y - point.x * sin - point.y * cos
  }
}

const MUZZLE = 82, SLOWEST = 34, ESCAPE = 0.72

/** Shots inherit the lander's speed, but never leave the world for good. */
export function shotVelocity(from: Vec, inherited: Vec, aim: Vec, gravity: number): Vec {
  const most = Math.sqrt(2 * gravity * Math.max(1, Math.hypot(from.x, from.y))) * ESCAPE
  const along = inherited.x * aim.x + inherited.y * aim.y
  const room = along ** 2 - (inherited.x ** 2 + inherited.y ** 2 - most ** 2)
  const muzzle = room <= 0 ? SLOWEST : clamp(Math.sqrt(room) - along, SLOWEST, MUZZLE)
  return { x: inherited.x + aim.x * muzzle, y: inherited.y + aim.y * muzzle }
}
