import { rest } from '../cook'
import { clamp, gap, near, swing } from '../maths'
import { box, fence, log, round } from '../solids'
import type { Place, Room } from '.'
import { chase, closest, crumbs, kick, leads, leave, thing, throwing } from './parts'

/** Water line, the sponge, the tap and the tall bottle */
const WATER = -1, SPONGE = .7, TAP = 6, TALL = 4.4
const PLATES: [number, number, number][] = [[-12.3, 1, 0], [-8.9, -1.8, .33], [-5.6, 1.4, .66]]
export const PUMPS = ['pink', 'blue', 'yellow'] as const
const PUMP_AT: Place[] = [[-1.5, 2.3, -1.9], [1.4, 1.2, 6.6], [7.1, TALL, -5.7]]
const LIFT: [number, number] = [8.1, .4], CHAIN: Place = [21, 4.9, -4.2], DRAIN: [number, number] = [6.2, 6]
const SIEVES: Place[] = [[-18, 0, 4.5], [1.6, SPONGE, 1.8], [18, 0, 3]]
const plateTop = -.5

export const sink: Room = {
  id: 'sink', scene: 'sink', start: [[-21, 0, .2], [-21, 0, 2.2]], deep: -9, way: [1, 0], door: [25.4, 0, 2],
  fixed: [
    box('left', 'tile', -21, 0, 6, 9.4, -6, 0), box('right', 'tile', 21, 0, 6, 9.4, -6, 0),
    box('sponge', 'sponge', 0, 0, 3.3, 3.1, -3, SPONGE),
    box('dish', 'plate', 1.4, 6.6, 1.7, 1.3, -2, -.3),
    round('bottle', 'plate', 7.1, -5.7, 1.15, -6, TALL - .5),
    box('tap', 'steel', 12, .2, 1.75, 1.75, -6, TAP), box('pipe', 'steel', 16.9, .2, 3.3, .72, TAP - .9, TAP),
    round('soapbottle', 'plate', -20, -4.4, 1.35, 0, 4.6), round('mug', 'plate', 17.9, -2.6, 1.5, 0, 3.4), log('brush', 'wood', -17.3, 6.4, 1.9, .5, 0, { c: .8, s: .6 }),
    box('rack', 'steel', 22.4, 6.6, 2.4, .5, 0, 2.2),
    fence(0, -10, 28, .6), fence(0, 10, 28, .6), fence(-27.6, 0, .6, 10), fence(27.4, 0, .6, 10)
  ],
  water: { y: WATER, in: (x, z) => x > -15 && x < 15 && Math.abs(z) < 9.4 },
  stream(p, x, z) {
    const d = gap(x, z, ...DRAIN)
    if (d > 7.5) return [1.2, 0]
    const k = (1 - d / 7.5) * 17
    // In, and round and round
    return [((DRAIN[0] - x) * .8 - (DRAIN[1] - z) * .6) / d * k, ((DRAIN[1] - z) * .8 + (DRAIN[0] - x) * .6) / d * k]
  },
  checks: { 0: [-18, 0, 1], 1: [-1.5, SPONGE, 1], 2: [1, SPONGE, 0], 3: [18, 0, 1] },
  cook: { busy: [7, 10], look: [4, 6], r: 3, speed: 7, patience: 1.15, tools: ['hand'], wipe: 0, from: [-24, -7], to: [24, 7] },
  piles: [[-22.6, 6, 2], [18.6, 6.4, 1.9]],
  sieve: (p, i) => closest(p.s.spuds[i].x, p.s.spuds[i].z, SIEVES),
  home: p => p.s.step < 3 ? [19.4, TAP + .5, .2] : [18, .6, 1],
  begin(p) {
    const { s } = p, order = [0, 1, 2]
    s.movers = [
      ...PLATES.map(([x, z], i) => round('plate' + i, 'plate', x, z, 1.7, plateTop - .3, plateTop)),
      ...PUMP_AT.map(([x, y, z], i) => round('pump' + i, 'plate', x, z, i === 2 ? .95 : .8, y - (i === 2 ? .5 : 1.5), y)),
      round('foam', 'foam', LIFT[0], LIFT[1], 1.9, WATER - 2, WATER - 1, { off: true }),
      round('valve', 'steel', 12, -2.5, .95, TAP - .5, TAP + .35)
    ]
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(p.rnd(0, i + 1))
      ;[order[i], order[j]] = [order[j]!, order[i]!]
    }
    order.forEach((pump, i) => {
      s.n['card' + i] = pump
    })
    s.n.right = 0
    s.things.push(thing('prize', 19.4, TAP + .55, .2, .42, { fast: true }))
    crumbs(p, 10, [-25, -17], [-6, 7])
    rest(p)
  },
  tick(p) {
    const { s } = p, { n } = s
    kick(p)
    // Plates drift, dip under your feet and go down when you stay
    PLATES.forEach(([, z, from], i) => {
      const o = s.movers[i]!, load = s.spuds.filter(q => q.on === 1000 + i).length, key = 'wet' + i
      n[key] = clamp((n[key] ?? 0) + (load ? load / 110 : -1 / 90), 0, 1.5)
      const sunk = n[key]!, to = plateTop - .22 * load - (sunk > 1 ? (sunk - 1) * 4 : 0), y = o.hi + (to - o.hi) * .12, at = z + 1.5 * swing(s.t, 400, from)
      o.my = y - o.hi
      o.mz = at - o.z
      o.hi = y
      o.lo = y - .3
      o.z = at
    })
    for (let i = 0; i < 3; i++) {
      const o = p.mover('pump' + i), down = s.spuds.some(q => p.solid(q.on) === o) || n['in' + i], to = PUMP_AT[i]![1] - (down ? .32 : 0), y = near(o.hi, to, .05)
      o.my = y - o.hi
      o.hi = y
    }
    for (const o of s.spuds) if (o.swim && gap(o.x, o.z, ...DRAIN) < 1) p.lose(s.spuds.indexOf(o) as 0 | 1, 'flushed')
    if (s.phase !== 'play') return
    if (s.step === 0) {
      if (s.spuds.every(o => p.solid(o.on)?.tag === 'sponge')) p.next()
    }
    const foam = p.mover('foam'), valve = p.mover('valve')
    if (!foam.off) {
      // Up with somebody on it, down again a little later
      const load = s.spuds.some(o => p.solid(o.on) === foam)
      n.rise = clamp((n.rise ?? 0) + (load ? 1 : -1), 0, 250)
      const to = (n.rise > 24 && load) || n.rise > 130 ? TAP : WATER + .9, y = near(foam.hi, to, .055)
      foam.my = y - foam.hi
      foam.hi = y
      foam.lo = y - 1.2
    }
    const held = s.spuds.some(o => p.solid(o.on) === valve), turn = near(valve.hi, TAP + (held ? .1 : .35), .02)
    valve.my = turn - valve.hi
    valve.hi = turn
    n.dry = clamp((n.dry ?? 0) + (held ? 1 : -2), 0, 30)
    if (n.dry < 20) for (const i of [0, 1] as const) {
      const o = s.spuds[i]
      if (o.held || o.gone || o.x < 14.9 || o.x > 16.5 || Math.abs(o.z - .2) > 1.2 || o.y < 1.5) continue
      if (!o.stun) p.say('hosed', i, o.x, o.y, o.z)
      o.vz = 8
      o.vy = Math.min(o.vy, 0)
      o.on = -1
      o.air = 99
      o.stun = Math.max(o.stun, 12)
      o.wet = 200
    }
    if (s.step === 2 && p.prize && !p.prize.fast) p.next()
    if (s.step === 3) {
      // The suds wash it back ashore
      const it = p.prize
      if (it && it.by < 0 && it.x < 15 && it.y < WATER) {
        Object.assign(it, { x: 17.4, y: 2, z: 4.6, vx: 0, vy: 3, vz: 0 })
        p.say('back', -1, it.x, it.y, it.z)
      }
      for (const i of [0, 1] as const) {
        const o = s.spuds[i]
        if (n.open || o.held || gap(o.x, o.z, CHAIN[0], CHAIN[2]) > 1.25 || Math.abs(o.y + .8 - CHAIN[1]) > 1.2) continue
        n.open = 1
        o.vy = 5
        p.say('door', i, CHAIN[0], CHAIN[1], CHAIN[2])
        p.noise(CHAIN[0], CHAIN[2], .7)
      }
      if (n.open) leave(p)
    }
  },
  land(p, i, on) {
    const { s } = p, { n } = s
    if (!on.tag.startsWith('pump') || s.step !== 1) return
    const pump = Number(on.tag.slice(4)), o = s.spuds[i]
    if (n['in' + pump]) return
    if (n['card' + n.right] === pump) {
      n['in' + pump] = 1
      n.right!++
      p.say('pump', i, o.x, o.y, o.z, pump)
      if (n.right === 3) {
        p.mover('foam').off = false
        p.say('foam', -1, LIFT[0], WATER, LIFT[1])
        p.next()
      }
    } else {
      n.in0 = n.in1 = n.in2 = n.right = 0
      o.vy = 9
      p.say('wrong', i, o.x, o.y, o.z)
      p.noise(o.x, o.z, .8)
    }
  },
  spots: {
    left: [-17.5, 0, 1], plate0: 'plate0', plate1: 'plate1', plate2: 'plate2', sponge: [0, SPONGE, 0], east: [2.5, SPONGE, .4], pump0: 'pump0', dish: 'pump1', south: [1.2, SPONGE, 2.4],
    foam: 'foam', tap: [12, TAP, .3], valve: [12, TAP + .35, -2.5], pipe: [18.6, TAP, .2], right: [18, 0, 2.6], bath: [12.5, -1.4, 4.5], dock: [15.6, 0, 4.5]
  },
  ways: [['left', 'plate0'], ['plate0', 'plate1'], ['plate1', 'plate2'], ['plate2', 'sponge'], ['sponge', 'pump0'], ['sponge', 'south'], ['south', 'dish'], ['sponge', 'east'],
    ['east', 'foam', p => !p.mover('foam').off && p.mover('foam').hi < 1], ['foam', 'tap', p => p.mover('foam').hi > TAP - .5], ['tap', 'valve'], ['tap', 'pipe', p => (p.s.n.dry ?? 0) >= 20], ['pipe', 'right', () => false], ['bath', 'dock'], ['dock', 'right'], ['sponge', 'bath'], ['east', 'bath'], ['south', 'bath'], ['foam', 'bath']],
  plan(p, i) {
    const { s } = p, { n } = s, o = s.spuds[i], friend = s.spuds[i ? 0 : 1]
    if (s.step === 0) return { at: [i ? 1.5 : -.6, SPONGE, i ? 1.6 : .8], then: 'stay' }
    if (s.step === 1) {
      const pump = n['card' + n.right]!
      if (pump === 2) {
        if (o.fly || (o.y > 2.6 && o.x > 4)) return { at: PUMP_AT[2]! }
        return throwing(p, i, [1.1, SPONGE, -1.1], PUMP_AT[2]!)
      }
      // The other one waits out of the way.
      if (!leads(p, i) && (friend.bot || s.st < 720)) return { at: [-.4, SPONGE, 1.4], then: 'stay' }
      if (p.solid(o.on)?.tag === 'pump' + pump) return { at: 'sponge' }
      return { at: pump ? 'dish' : 'pump0', near: .2 }
    }
    if (s.step === 2) {
      // One of you on the tap, the other over the pipe
      const crosses = friend.bot ? i === (Math.floor(s.st / 2400) + s.act) % 2 : p.solid(friend.on)?.tag === 'valve'
      if (o.x > 15 && o.y < 2) return { at: 'bath' }
      if (!crosses) return { at: 'valve', then: 'stay', near: .25 }
      return (n.dry ?? 0) >= 20 || o.x > 16.5 ? { at: [19.2, TAP, .2], then: 'grab', near: 1 } : { at: 'tap', then: 'stay' }
    }
    if (!n.open) {
      if (o.fly && o.x > 15) return throwing(p, i, [16.9, 0, .4], CHAIN)
      if (o.x < 15 && o.y > 3) return { at: [12.5, WATER, 5.5], straight: true }
      if (o.x < 15 || o.y > 3) return { at: 'right' }
      if (p.holder === i && friend.x > 15 && friend.bot === o.bot && o.hands >= 0 && o.hands < 100) return { at: [16.6, 0, 3.6], then: 'toss', face: [0, 1] }
      if (p.holder < 0 && !leads(p, i) && friend.x > 15) return { at: [16.2, 0, -2.6], then: 'stay' }
      return throwing(p, i, [16.9, 0, .4], CHAIN)
    }
    if (o.x < 15 && o.y < 3) return { at: 'right' }
    return chase(p, i)
  }
}
