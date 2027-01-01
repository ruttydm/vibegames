import { FRIEND, type Peel, type Thing, type World } from '../engine'
import { gap } from '../maths'
import type { Place, Task } from '.'

export const thing = (kind: Thing['kind'], x: number, y: number, z: number, r: number, more: Partial<Thing> = {}): Thing => ({ kind, x, y, z, vx: 0, vy: 0, vz: 0, r, by: -1, cool: 0, fast: false, off: false, ...more })
/** Bits of food to kick about */
export const crumbs = (p: Peel, count: number, x: [number, number], z: [number, number], y = 1) => {
  for (let i = 0; i < count; i++) p.s.things.push(thing('crumb', p.rnd(...x), y, p.rnd(...z), .16))
}
/** Kick what lies in front of your feet. */
export function kick(p: Peel) {
  for (const o of p.s.spuds) {
    if (o.held || o.gone || o.on < 0) continue
    for (const it of p.s.things) {
      if (it.kind !== 'crumb' || it.off || it.y > o.y + .8 || gap(o.x, o.z, it.x, it.z) > .62) continue
      it.vx = o.vx * 1.15 + p.rnd(-1, 1)
      it.vz = o.vz * 1.15 + p.rnd(-1, 1)
      it.vy = Math.sqrt(o.vx * o.vx + o.vz * o.vz) * .5
    }
  }
}
/** The sticker goes out of the door with whoever carries it. */
export function leave(p: Peel, r = 1.5) {
  const [x, y, z] = p.room.door, who = p.holder
  if (who < 0) return
  const o = p.s.spuds[who as 0 | 1]
  // Thrown out of the door with the sticker in your hands counts too.
  if (gap(o.x, o.z, x, z) < r && Math.abs(o.y - y) < 2) p.finish(who)
}
export const closest = (x: number, z: number, all: Place[]) => all.reduce((a, b) => gap(x, z, b[0], b[2]) < gap(x, z, a[0], a[2]) ? b : a)

/**
 * Who takes the lead when only one can. The words on the screen, the hints and the computer all ask this, so they agree.
 * Of two people first the one, and if that doesn't work out, the other. With a computer it's up to you first, and the computer does it
 * itself when nothing happens; sooner while the cook hangs over the counter, because he is up again in eleven seconds.
 */
export function leads(p: { s: World }, i: number) {
  // The TV has no potato
  if (i < 0) return false
  const { s } = p, [a, b] = s.spuds
  if (a.bot === b.bot) return Math.floor(s.st / 1500) % 2 === i
  return s.spuds[i as 0 | 1].bot === s.st > (s.act === 5 ? 240 : 720)
}
/** Bring a friend to `from`, pick them up and throw them toward `to`. */
export function throwing(p: Peel, i: 0 | 1, from: Place, to: Place): Task {
  const o = p.s.spuds[i], friend = p.s.spuds[i ? 0 : 1], face: [number, number] = [to[0] - from[0], to[2] - from[2]]
  if (o.fly) return { at: to }
  if (o.hands === FRIEND) return { at: from, then: 'toss', face, near: .5 }
  if (!leads(p, i)) return { at: [from[0] - .9, from[1], from[2] + .5], then: 'stay' }
  if (gap(o.x, o.z, friend.x, friend.z) < 1.8 && Math.abs(friend.y - o.y) < 1) return { at: [friend.x, friend.y, friend.z], then: 'lift', near: 1.5 }
  // Somebody who doesn't come gets fetched
  const far = gap(friend.x, friend.z, from[0], from[2])
  return far < 4 || (!friend.bot && o.bot && far < 14 && friend.on >= 0 && Math.abs(friend.y - from[1]) < 1) ? { at: [friend.x, friend.y, friend.z], then: 'lift', near: 1.5 } : { at: from, then: 'stay' }
}
/** The sticker: fetch it, carry it out, or take it from the other one. */
export function chase(p: Peel, i: 0 | 1, out = true): Task | undefined {
  const it = p.prize, who = p.holder
  if (!it || it.off) return undefined
  if (who === i) return out ? { at: p.room.door, near: .3 } : undefined
  if (who < 0) {
    const friend = p.s.spuds[i ? 0 : 1]
    // Let a person who is closer have it.
    if (!friend.bot && gap(friend.x, friend.z, it.x, it.z) < gap(p.s.spuds[i].x, p.s.spuds[i].z, it.x, it.z) + 1) return { at: p.room.door, then: 'stay', near: 4 }
    return { at: [it.x, it.y - .5, it.z], then: it.cool ? 'stay' : 'grab', near: 1.1 }
  }
  const o = p.s.spuds[who as 0 | 1]
  return { at: [o.x, o.y, o.z], then: 'roll', near: 3.4, face: [o.x + o.vx * .2, o.z + o.vz * .2] }
}
