/** The air over town: the wind, warm air that carries you up, and what the wind does when it meets a cliff or a roof. The same for everybody in a town. */
import { clamp, smooth } from './maths'
import { coast, ground, HILL, MILL, solidsAt, topOf } from './land'

/** A column of warm air. It leans with the wind and comes and goes a little. */
export interface Warm { x: number; z: number; r: number; /** Metres a second in the middle */ up: number; top: number; from: number; /** Why it is warm */ why: string }
export const WARM: Warm[] = [
  { x: -50, z: -2, r: 11, up: 6.2, top: 120, from: 1, why: 'the market grills' },
  { x: 208, z: 30, r: 10, up: 8.5, top: 170, from: 36, why: 'the brickworks' },
  { x: 105, z: -10, r: 15, up: 5.4, top: 110, from: 1, why: 'the school yard' },
  { x: 190, z: -58, r: 20, up: 6, top: 150, from: 3, why: 'the ripe wheat' },
  { x: -96, z: 97, r: 15, up: 5, top: 100, from: 0, why: 'the hot sand' },
  { x: 36, z: -14, r: 10, up: 5.4, top: 105, from: 11, why: 'the bakery' },
  { x: -210, z: -130, r: 20, up: 5.6, top: 150, from: 4, why: 'the dark field' },
  { x: 152, z: 268, r: 14, up: 5.5, top: 120, from: 12, why: 'the rocks' }
]
/** Metres a second. It comes from the sea, roughly, and turns slowly. */
export function wind(t: number): [number, number] {
  const a = -.35 + Math.sin(t / 97) * .5 + Math.sin(t / 41) * .18, power = 3.1 + Math.sin(t / 61) * 1.3 + Math.sin(t / 23) * .5
  return [Math.sin(a) * power, -Math.cos(a) * power]
}
export interface Air { x: number; z: number; up: number; /** In a column of warm air, 0 to 1 */ warm: number }
const air: Air = { x: 0, z: 0, up: 0, warm: 0 }
/** What the air does here. The answer is one object that is used again. */
export function airAt(x: number, y: number, z: number, t: number): Air {
  const [wx, wz] = wind(t), floor = ground(x, z), high = y - floor
  let up = 0, warm = 0
  for (const w of WARM) {
    if (y > w.top + 12) continue
    const lean = Math.max(0, y - w.from) * .05, d = Math.hypot(x - w.x - wx * lean, z - w.z - wz * lean) / (w.r * (1 + Math.max(0, y) * .003))
    if (d > 1.25) continue
    const k = smooth(1.2, .35, d) * smooth(w.top + 10, w.top - 14, y)
    warm = Math.max(warm, k)
    up += w.up * k * (.88 + .12 * Math.sin(t / 7 + w.x))
  }
  // Wind that meets a slope goes up it
  const step = 9, sx = (ground(x + step, z) - ground(x - step, z)) / (2 * step), sz = (ground(x, z + step) - ground(x, z - step)) / (2 * step)
  up += clamp((sx * wx + sz * wz) * 1.7, -1.6, 5) * smooth(46, 5, high)
  // Over the sea it has nothing to push against until the cliffs
  if (x < -150) {
    const past = z - coast(x)
    if (past > -6 && past < 30) up += 3.6 * smooth(30, 8, past) * smooth(60, 20, y) * smooth(-150, -190, x)
  }
  // And over the roofs
  for (const s of solidsAt(x, z)) {
    const top = topOf(s, x, z, 2.5)
    if (top !== undefined && y > top - 1 && y < top + 7 && s.y1 > 4) {
      up += 1.1 * smooth(7, 1, y - top)
      break
    }
  }
  // Higher up it blows harder, and between the houses hardly at all
  const open = .3 + .9 * smooth(3, 50, high) + .5 * smooth(HILL.h * .5, HILL.h, y) * (MILL.h > 0 ? 1 : 0)
  air.x = wx * open
  air.z = wz * open
  air.up = up
  air.warm = warm
  return air
}
