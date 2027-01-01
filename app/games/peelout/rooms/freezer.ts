import { rest } from '../cook'
import { clamp, gap } from '../maths'
import { box, fence, round } from '../solids'
import type { Place, Room } from '.'
import { chase, closest, kick, leads, leave, thing, throwing } from './parts'

/** The floor of ice: five rows of four slabs, from x -16 on */
export const ICE = { cols: 5, rows: 4, size: 4, x: -14, z: -6 }
const CUBE: [number, number] = [10, 0], LATCH: [number, number] = [22.6, 4.4], STUCK = 3.5
/** Ticks until the door falls shut */
export const SHUT = 30 * 60
const SIEVES: Place[] = [[-20, 0, 4], [7, 0, 4.6], [17, 0, -4]]

export const freezer: Room = {
  id: 'freezer', scene: 'freezer', start: [[-23, 0, -1], [-23, 0, 1.2]], deep: -6, way: [1, 0], door: [24.8, 0, 0],
  fixed: [
    box('left', 'snow', -21, 0, 5, 9, -4, 0), box('right', 'ice', 15, 0, 11, 9, -4, 0),
    box('tray', 'plate', -19.6, -5.6, 2.2, 1.4, 0, 1.6), round('tub', 'plate', 6.6, -5.8, 1.9, 0, 3), box('packet', 'plate', 13.2, -5.9, 2.2, 1.3, 0, 3.4), box('fish', 'plate', 18.8, -6, 2, 1.2, 0, 2.2),
    fence(0, -10, 28, .6), fence(0, 10, 28, .6), fence(-26.6, 0, .6, 10), box('frame', 'steel', 25.6, -6.4, .7, 3.6, 0, 9), box('frame', 'steel', 25.6, 6.4, .7, 3.6, 0, 9)
  ],
  checks: { 0: [-19, 0, 0], 1: [5.4, 0, 0], 2: [10, 0, 0], 3: [12, 0, 0] },
  cook: { busy: [8, 11], look: [3.5, 5], r: 3.2, speed: 7.4, patience: 1, tools: ['hand'], wipe: 0, from: [-22, -7], to: [22, 7] },
  piles: [[-23.4, 6, 1.9], [18.4, 3.4, 0]],
  sieve: (p, i) => closest(p.s.spuds[i].x, p.s.spuds[i].z, SIEVES),
  home: p => [p.s.step > 1 ? 16 : 12, .6, 0],
  begin(p) {
    const { s } = p, { n } = s
    // One row is good in every column, and you can always step across to the next.
    let good = Math.floor(p.rnd(0, 4))
    s.movers = []
    for (let col = 0; col < ICE.cols; col++) {
      const next = clamp(good + Math.floor(p.rnd(0, 3)) - 1, 0, 3)
      for (let row = 0; row < ICE.rows; row++) {
        const thin = row !== good && row !== next && p.rnd() < .8, i = col * 4 + row
        n['thin' + i] = thin ? 1 : 0
        s.movers.push(box('slab', 'ice', ICE.x + col * ICE.size, ICE.z + row * ICE.size, 2, 2, -1, 0))
      }
      good = next
    }
    s.movers.push(box('cube', 'ice', ...CUBE, 1.35, 1.35, 0, 2.7), box('door', 'steel', 25.6, 7, .45, 2.9, 0, 8))
    s.things.push(thing('prize', CUBE[0], 1.35, CUBE[1], .42, { fast: true, cool: 1e9 }))
    for (let i = 0; i < 9; i++) s.things.push(thing('pea', 0, -9, 0, .72, { off: true }))
    Object.assign(n, { pea: 0, crack: 0, h0: -999, h1: -999, shut: 0, latch: 0, frozen: -1, blast: 0 })
    rest(p)
  },
  tick(p) {
    const { s } = p, { n } = s
    kick(p)
    for (let i = 0; i < ICE.cols * ICE.rows; i++) {
      const o = s.movers[i]!, key = 'crack' + i, on = s.spuds.some(q => q.on === 1000 + i)
      if (!n['thin' + i]) continue
      if (o.off) {
        if (--n[key]! <= 0) o.off = false
        continue
      }
      n[key] = clamp((n[key] ?? 0) + (on ? 1 : -.5), 0, 99)
      if (on && n[key] === 4) p.say('creak', -1, o.x, 0, o.z)
      if (n[key]! > 30) {
        o.off = true
        n[key] = 240
        p.say('crack', -1, o.x, 0, o.z)
      }
    }
    // Peas roll over the ice, one column after the other
    if (s.step < 3 && ++n.pea! > 72) {
      n.pea = 0
      const pea = s.things.find(o => o.kind === 'pea' && o.off)
      if (pea) {
        const way = p.rnd() < .5 ? 1 : -1
        Object.assign(pea, { x: ICE.x + Math.floor(p.rnd(0, s.step ? 9 : 5)) * 4 + p.rnd(-1, 1), y: 2.6, z: -8.6 * way, vx: 0, vy: 0, vz: p.rnd(5.5, 7.5) * way, off: false })
        p.say('pea', -1, pea.x, 1, pea.z)
      }
    }
    for (const o of s.things) {
      if (o.kind !== 'pea' || o.off) continue
      if (Math.abs(o.z) > 8.7 && o.z * o.vz > 0) o.off = true
      for (const i of [0, 1] as const) {
        const q = s.spuds[i]
        if (q.gone || q.held || q.jail || q.ice || q.cool || gap(o.x, o.z, q.x, q.z) > o.r + .42 || Math.abs(q.y + .5 - o.y) > 1) continue
        if (q.roll) {
          o.vx += q.vx * .9
          o.vz += q.vz * .9
          p.say('bonk', i, o.x, o.y, o.z)
        } else {
          p.knock(i, (q.x - o.x) * 6, 6, o.vz * 1.1, 26)
          p.say('pead', i, q.x, q.y, q.z)
        }
      }
    }
    if (s.phase !== 'play') return
    if (s.step === 0 && s.spuds.every(o => o.x > 4.4 && !o.gone)) p.next()
    const cube = p.mover('cube')
    if (!cube.off) for (const i of [0, 1] as const) {
      const o = s.spuds[i]
      if (o.fly && Math.abs(o.x - CUBE[0]) < 2.1 && Math.abs(o.z - CUBE[1]) < 2.1 && o.y < 2.9) shatter(p, i)
    }
    if (s.step < 2 && cube.off && p.holder >= 0) p.next(2)
    if (s.step === 2) {
      const who = p.holder
      if (n.frozen! < 0 && who >= 0 && s.spuds[who as 0 | 1].x > 15) {
        const other = who ? 0 : 1, o = s.spuds[other]
        if (!o.held && !o.gone && !o.jail && !o.stun) {
          n.frozen = other
          n.blast = 90
          // Frozen hands hold nothing, or the one with the sticker could never walk on
          p.letGo(other)
          Object.assign(o, { ice: true, roll: 0, still: 0, fly: 0, vx: 0, vz: 0 })
          p.say('frozen', other, o.x, o.y, o.z)
        }
      }
      if (n.frozen! >= 0) n.shut!++
      if (n.shut === SHUT) {
        // It bounces open again: nobody has to start over.
        n.shut = SHUT / 2
        p.say('slam', -1, 25, 0, 0)
      }
    }
    const ice = s.spuds[n.frozen as 0 | 1]
    if (ice && n.blast) {
      n.blast--
      ice.x += (STUCK - ice.x) * .06
      ice.z += (0 - ice.z) * .06
    }
    const door = p.mover('door'), k = n.latch ? .46 : n.shut! / SHUT, to = 7.1 - 7.1 * k
    door.mz = to - door.z
    door.z = to
    if (s.step === 3 && ice) {
      const hero = s.spuds[s.hero as 0 | 1]
      if (hero.hands === 100 && hero.x > 23.4) {
        ice.ice = false
        p.say('thaw', n.frozen, ice.x, ice.y, ice.z)
        p.finish(-1)
      }
    } else if (s.step === 9) leave(p)
  },
  grab(p, i) {
    const { s } = p, { n } = s, o = s.spuds[i]
    if (s.step !== 2 || n.frozen! < 0 || p.holder !== i || gap(o.x, o.z, ...LATCH) > 2.5) return false
    const it = p.prize!
    it.by = -1
    it.off = true
    o.hands = -1
    n.latch = 1
    s.hero = i
    p.say('latch', i, LATCH[0], 2, LATCH[1])
    p.next()
    return true
  },
  hit(p, i, on) {
    const { s } = p, { n } = s
    if (on.tag !== 'cube' || on.off) return
    n['h' + i] = s.t
    p.say('chip', i, s.spuds[i].x, 1, s.spuds[i].z)
    n.crack = Math.min(2, n.crack! + 1)
    if (Math.abs(n.h0! - n.h1!) < 110) shatter(p, i)
  },
  spots: { left: [-17, 0, 0], ice: [5.4, 0, 0] },
  ways: [],
  plan(p, i) {
    const { s } = p, { n } = s, o = s.spuds[i], friend = s.spuds[i ? 0 : 1]
    if (o.x < 4) {
      const col = Math.floor((o.x + 16) / 4) + 1, row = clamp(Math.floor((o.z + 8) / 4), 0, 3)
      if (col >= ICE.cols) return { at: [6, 0, o.z] }
      const sound = (c: number, r: number) => r >= 0 && r < 4 && !n['thin' + (c * 4 + r)]
      const x = ICE.x + col * 4, rows = [0, 1, 2, 3].filter(r => sound(col, r)).sort((a, b) => Math.abs(a - row) - Math.abs(b - row)), to = rows[0] ?? row
      // Step across on good ice first, then ahead
      if (col > 0 && to !== row) return { at: [x - 4, 0, ICE.z + to * 4], near: .7 }
      return { at: [x, 0, ICE.z + to * 4], near: .7 }
    }
    if (s.step === 0) return { at: [6.2, 0, i ? 2.4 : -2], then: 'stay' }
    if (s.step === 1) {
      const cube = p.mover('cube')
      if (cube.off) return chase(p, i)
      if (friend.x < 4) return { at: [6, 0, i ? 2 : -2], then: 'stay' }
      if (s.st % 1600 > 900 && leads(p, i)) return throwing(p, i, [4.9, 0, .4], [CUBE[0], 0, CUBE[1]])
      return { at: [CUBE[0] - 4.2, 0, i ? .8 : -.8], then: 'roll', face: [CUBE[0], i ? .5 : -.5], near: .6 }
    }
    if (s.step === 2) {
      if (p.holder === i) return n.frozen! < 0 ? { at: [17, 0, 0], then: 'stay' } : { at: [LATCH[0] - .6, 0, LATCH[1] - .6], then: 'grab', near: 1.3 }
      return p.holder < 0 ? chase(p, i) : { at: [friend.x - 2.5, 0, friend.z], then: 'stay' }
    }
    if (s.hero !== i) return { at: [o.x, o.y, o.z], then: 'stay' }
    return o.hands === 100 ? { at: [25.4, 0, 0], near: .2 } : { at: [friend.x, 0, friend.z], then: 'lift', near: 1.5 }
  }
}
function shatter(p: Parameters<Room['tick']>[0], i: number) {
  const cube = p.mover('cube'), it = p.prize!
  if (cube.off) return
  cube.off = true
  Object.assign(it, { fast: false, cool: 25, vy: 8, vx: p.rnd(-2, 2), vz: p.rnd(-2, 2), y: 1.6 })
  p.say('shatter', i, CUBE[0], 1.3, CUBE[1])
  p.noise(CUBE[0], CUBE[1], .8)
}
