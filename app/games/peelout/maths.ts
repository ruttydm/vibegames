import { TURNS } from './keys'

/** Only + - * / and square roots, so every browser gets the same answer. */
export const clamp = (v: number, least: number, most: number) => v < least ? least : v > most ? most : v
export const near = (v: number, to: number, by: number) => v < to ? Math.min(to, v + by) : Math.max(to, v - by)
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const gap = (x: number, z: number, u: number, v: number) => Math.sqrt((x - u) * (x - u) + (z - v) * (z - v))
/** A swing from -1 to 1 and back, one every `period`; within a hair of a sine. */
export function swing(t: number, period: number, from = 0) {
  let k = t / period + from
  k -= Math.floor(k)
  const half = k < .5 ? k * 2 : k * 2 - 1, q = half * (1 - half), s = 16 * q / (5 - 4 * q)
  return k < .5 ? s : -s
}
/** Ease in and out */
export const ease = (k: number) => {
  k = clamp(k, 0, 1)
  return k * k * (3 - 2 * k)
}

/** Unit vectors, made by halving a right angle: no sines. */
export const DIRS: [number, number][] = (() => {
  let c = 0, s = 1
  for (let n = 4; n < TURNS; n *= 2) {
    const half = Math.sqrt((1 + c) / 2)
    s = s / (2 * half)
    c = half
  }
  const all: [number, number][] = [[0, 0]]
  let x = 1, z = 0
  for (let i = 0; i < TURNS; i++) {
    all.push([x, z])
    ;[x, z] = [x * c - z * s, x * s + z * c]
  }
  return all
})()
/** The order for a direction; any length, 0 when it is too short to mean something. For screens, not for the engine. */
export function dirOf(x: number, z: number) {
  if (x * x + z * z < .04) return 0
  return 1 + (Math.round(Math.atan2(z, x) / (Math.PI * 2) * TURNS) + TURNS) % TURNS
}
/** The same for the engine's own computer players, without an arctangent */
export function aim(x: number, z: number) {
  let best = 0, most = 0
  for (let i = 1; i <= TURNS; i++) {
    const d = DIRS[i]![0] * x + DIRS[i]![1] * z
    if (d > most) {
      most = d
      best = i
    }
  }
  return best
}

/** A deep copy of plain data, many times quicker than structuredClone. */
export function copy<T>(o: T): T {
  if (typeof o !== 'object' || o === null) return o
  if (Array.isArray(o)) {
    const all = new Array(o.length)
    for (let i = 0; i < o.length; i++) all[i] = typeof o[i] === 'object' ? copy(o[i]) : o[i]
    return all as T
  }
  const to: Record<string, unknown> = {}
  for (const key in o) {
    const v = o[key]
    to[key] = typeof v === 'object' ? copy(v) : v
  }
  return to as T
}
