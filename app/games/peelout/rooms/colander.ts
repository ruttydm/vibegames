import { setMode, strike } from '../cook'
import { clamp, DIRS, gap, swing } from '../maths'
import { box, log, ring, round } from '../solids'
import type { Place, Room } from '.'
import { crumbs, kick, thing } from './parts'

export const ROUND = 10
export const HINGES: [number, number][] = [[-8.7, 0], [8.7, 0], [0, -8.7]]
const PINS: [number, number][] = [[6, 5], [-5, 6.5], [-6.5, -5], [5.5, -5.5], [0, 7.5], [7.5, .5], [-7.5, 1]]
/** Where both have to push in the end */
export const RIM: [number, number] = [0, 8.9]
/** The moving spots of light: middle, how far they go, how fast */
export const beams = (t: number): [number, number][] => [
  [6.5 * swing(t, 620), 6 * swing(t, 470, .25)], [5.5 * swing(t, 540, .5), 6.5 * swing(t, 700)], [7.4 * swing(t, 830, .2), 4.5 * swing(t, 390, .6)]
]
export const BEAM = 1.7
/** So long you hold the pin in the hinge */
const TURN = 42

export const colander: Room = {
  id: 'colander', scene: 'colander', start: [[-2.6, 0, 0], [2.6, 0, 0]], deep: -6, way: [0, 1], door: [RIM[0], 0, RIM[1]],
  fixed: [
    box('floor', 'wood', 0, 0, 13, 13, -2, 0), ring('wall', 'steel', 0, 0, 12, ROUND, 0, 14, { thin: false }),
    round('garlic', 'plate', 3.3, 2.9, 1.25, 0, 1.7), round('thimble', 'steel', -3.4, -2.8, 1, 0, 1.9), log('carrot', 'wood', -1.6, 4.6, 2, .55, 0, { c: .8, s: .6 }), box('cheese', 'butter', 2.6, -6, 1.5, .9, 0, 1.5, { c: .94, s: .34 })
  ],
  cook: { busy: [99, 99], look: [9, 9], r: BEAM, speed: 0, patience: .95, tools: ['masher'], wipe: 0, from: [-9, -9], to: [9, 9], own: () => true, soft: true },
  sieve: () => [0, 0, 0],
  home: (p, it) => it.kind === 'pin' ? [p.s.n.px!, .6, p.s.n.pz!] : [0, .6, 0],
  begin(p) {
    const { s } = p
    Object.assign(s.n, { p0: 0, p1: 0, hinge: Math.floor(p.rnd(0, 2)), turn: 0, push: 0 })
    s.things.push(thing('pin', 0, .5, 0, .4))
    crumbs(p, 18, [-7, 7], [-7, 7])
    drop(p)
    setMode(p, 'busy', 999)
  },
  tick(p) {
    const { s } = p, { n } = s
    kick(p)
    if (s.phase !== 'play') return
    const pin = s.things.find(o => o.kind === 'pin')!
    if (s.step === 0) {
      const who = pin.by, o = s.spuds[who as 0 | 1], [hx, hz] = HINGES[n.hinge!]!
      if (o && gap(o.x, o.z, hx, hz) < 1.75 && o.on >= 0) {
        if (n.turn! % 10 === 0) p.say('turn', who, hx, 1, hz, n.turn! / TURN)
        if (++n.turn! >= TURN) {
          n.turn = 0
          n['p' + who]!++
          p.say('click', who, hx, 1, hz, n['p' + who])
          p.noise(hx, hz, .5)
          if (n['p' + who] === 2) {
            o.hands = -1
            pin.by = -1
            pin.off = true
            s.things.push(thing('prize', o.x, 1, o.z, .42, { by: who }))
            o.hands = s.things.length - 1
            p.say('prize', who, o.x, 1, o.z)
            return p.next()
          }
          p.letGo(who as 0 | 1)
          n.hinge = (n.hinge! + 1 + Math.floor(p.rnd(0, 2))) % 3
          drop(p)
        }
      } else n.turn = Math.max(0, n.turn! - 2)
    } else {
      // Shoulder to shoulder, against the rim
      const pushing = s.spuds.map((o) => {
        const [dx, dz] = DIRS[o.keys & 127] ?? [0, 0]
        return gap(o.x, o.z, ...RIM) < 2.9 && dx * RIM[0] + dz * RIM[1] > 5 && !o.stun
      })
      n.p = (pushing[0] ? 1 : 0) + (pushing[1] ? 2 : 0)
      const both = pushing[0] && pushing[1]
      n.push = clamp(n.push! + (both ? 1 : -.7), 0, 130)
      if (both && s.st % 24 === 0) p.say('heave', -1, RIM[0], 1, RIM[1], n.push! / 130)
      if (n.push! >= 130) {
        p.say('door', -1, RIM[0], 1, RIM[1])
        p.finish(n.p0! > n.p1! ? 0 : 1)
      }
    }
  },
  /** He can't look in, but he sees who stands in a beam of light. */
  boss(p) {
    const { s } = p, c = s.cook, spots = beams(s.t)
    if (s.step) return
    for (const i of [0, 1] as const) {
      const o = s.spuds[i], lit = spots.some(([x, z]) => gap(o.x, o.z, x, z) < BEAM)
      o.seen = clamp(o.seen + (lit && !c.hit.kind ? (o.still > 8 ? .003 : .017) : -.012), 0, 1)
      if (o.seen < 1) continue
      o.seen = 0
      strike(p, 'masher', o.x, o.z, i)
      p.say('spotted', i, o.x, o.y, o.z)
    }
  },
  spots: { middle: [0, 0, 0] },
  ways: [],
  plan(p, i) {
    const { s } = p, { n } = s, pin = s.things.find(o => o.kind === 'pin')!
    if (s.step) return { at: [RIM[0] + (i ? .8 : -.8), 0, RIM[1] - .2] as Place, then: 'push', face: [0, 1], near: .9 }
    const [hx, hz] = HINGES[n.hinge!]!
    if (pin.by === i) return { at: [hx * .93, 0, hz * .93], then: 'stay', near: .5 }
    if (pin.by >= 0) {
      const o = s.spuds[pin.by as 0 | 1]
      return { at: [o.x, 0, o.z], then: 'roll', near: 3.2, face: [o.x + o.vx * .2, o.z + o.vz * .2] }
    }
    return { at: [pin.x, 0, pin.z], then: pin.y < 2.5 && !pin.cool ? 'grab' : 'stay', near: 1.1 }
  }
}
/** The pin lands somewhere in the dark, never next to the hinge. */
function drop(p: Parameters<Room['tick']>[0]) {
  const { n, things } = p.s, pin = things.find(o => o.kind === 'pin')!, [hx, hz] = HINGES[n.hinge!]!
  const all = PINS.filter(([x, z]) => gap(x, z, hx, hz) > 8 && p.s.spuds.every(o => gap(o.x, o.z, x, z) > 3)), [x, z] = all[Math.floor(p.rnd(0, all.length))] ?? PINS[4]!
  Object.assign(pin, { x, y: 7, z, vx: 0, vy: 0, vz: 0, by: -1, cool: 30 })
  n.px = x
  n.pz = z
  p.say('pin', -1, x, 0, z)
}
