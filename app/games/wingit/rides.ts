/** Everything that moves and lets you sit on it: the big wheel, the crane's hook, the bus, other roofs on wheels, and heads. */
import { carAt, cars, people, whereIs } from './folk'
import { CRANE, WHEEL } from './land'
import type { TownState } from './room'

/** Where a cabin of the big wheel hangs */
export const cabinAt = (i: number, t: number): [number, number, number] => {
  const a = t / WHEEL.round * Math.PI * 2 + i / WHEEL.cabins * Math.PI * 2
  return [WHEEL.x + Math.cos(a) * WHEEL.r, WHEEL.y + Math.sin(a) * WHEEL.r, WHEEL.z]
}
/** Which way the crane looks */
export const jibAt = (t: number) => Math.sin(t / 47) * 1.3 + .6
export const CABIN = 100
const HOOK = 200, HEAD = 300
export interface Ride { x: number; y: number; z: number; h: number }
/** Where this ride is. The number says what it is: a car, a cabin, the hook or a head. */
export function rideAt(key: number, s: TownState, t: number): Ride | undefined {
  if (key >= HEAD) {
    const p = people[key - HEAD]
    if (!p) return
    const w = whereIs(p, s.people[p.id]!, t)
    if (w.stance === 'lie') return
    return { x: w.x, y: w.y + (w.stance === 'sit' ? 1.3 : 1.78) * p.size + (p.hat && s.heads[p.id]! < t && p.hat !== 'glasses' && p.hat !== 'wig' ? .12 : 0), z: w.z, h: w.h }
  }
  if (key === HOOK) {
    const a = jibAt(t), r = CRANE.long * .8
    return { x: CRANE.x + Math.cos(a) * r, y: CRANE.h - 18.9, z: CRANE.z - Math.sin(a) * r, h: -a + Math.PI / 2 }
  }
  if (key >= CABIN) {
    const [x, y, z] = cabinAt(key - CABIN, t)
    return { x, y: y + .02, z, h: Math.PI }
  }
  const c = cars[key]
  if (!c) return
  const w = carAt(c, s.loops[c.loop]!, t)
  return { x: w.x, y: c.tall, z: w.z, h: w.h }
}
/** The ride you would get if you came down here */
export function rideNear(x: number, y: number, z: number, s: TownState, t: number, far = 3): number | undefined {
  let best: number | undefined, least = far
  const look = (key: number) => {
    const r = rideAt(key, s, t)
    if (!r || y < r.y - .5) return
    const d = Math.hypot(r.x - x, r.y - y, r.z - z)
    if (d < least) {
      least = d
      best = key
    }
  }
  if (y < 8) for (const c of cars) look(c.id)
  if (Math.hypot(x - WHEEL.x, z - WHEEL.z) < 20) for (let i = 0; i < WHEEL.cabins; i++) look(CABIN + i)
  if (y > 20 && Math.hypot(x - CRANE.x, z - CRANE.z) < 40) look(HOOK)
  if (best === undefined) for (const p of people) if (Math.abs((p.y ?? 0) - y) < 5 || p.way) look(HEAD + p.id)
  return best
}
