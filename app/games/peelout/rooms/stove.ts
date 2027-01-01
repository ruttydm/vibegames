import { rest } from '../cook'
import { clamp, gap, near, swing } from '../maths'
import { box, fence, log, ring, round } from '../solids'
import type { Place, Room } from '.'
import { chase, closest, crumbs, kick, leads, leave, thing, throwing } from './parts'

const HOB = .15, RAIL = 6, SHELF = 5, BOWL: [number, number] = [30, 0], RIM = SHELF + 3.7
/** Middles of the six hot plates, and half their size */
export const HOT: [number, number][] = [[-14, -3.9], [-14, 3.9], [-8, -3.9], [-8, 3.9], [-2, -3.9], [-2, 3.9]]
const HALF = 2.7, VENT: [number, number] = [5.2, -3.4], BELLOWS: [number, number] = [3.4, 5.4]
const LADLES: [number, number][] = [[13, 0], [16.1, .5], [19.2, 0]]
const PADS: [number, number][] = [[35, -5.6], [35, 5.6]]
const SIEVES: Place[] = [[-20, 0, 3], [3, 0, 1.5], [23.5, SHELF, 4]]
/** A plate burns for this long, and shows on the TV for this long before */
export const BURN = 150

export const stove: Room = {
  id: 'stove', scene: 'stove', start: [[-25, 0, -1], [-25, 0, 1.4]], deep: -5, way: [1, 0], door: [40.6, SHELF, 0],
  fixed: [
    box('left', 'tile', -22.6, 0, 5.6, 9, -4, 0), box('hob', 'glass', -8, 0, 9, 9, -4, HOB), box('middle', 'steel', 5.9, 0, 4.9, 9, -4, 0),
    box('rail', 'steel', 9.3, -2.2, 1.7, 4.3, RAIL - .4, RAIL),
    box('shelf', 'tile', 31.5, 0, 10.5, 8, SHELF - 3, SHELF),
    ring('bowl', 'plate', ...BOWL, 3.35, 2.9, SHELF, RIM), round('flour', 'flour', ...BOWL, 2.95, SHELF, SHELF + 2),
    round('oil', 'glass', -21, -4, 1.3, 0, 5), round('salt', 'plate', -23.6, 4.6, 1.2, 0, 3), round('kettle', 'steel', 1.9, -6.2, 1.9, 0, 3.6),
    log('roller', 'wood', 38, -5.6, 1.6, .7, SHELF, { c: 0, s: 1 }), round('pepper', 'wood', 25.6, 5, 1.2, SHELF, SHELF + 3.9),
    fence(8, -9.6, 38, .6), fence(8, 9.6, 38, .6), fence(-28.8, 0, .6, 10), fence(42.6, 0, .6, 10)
  ],
  checks: { 0: [-19, 0, 0], 1: [2.2, 0, 3.6], 2: [9.3, RAIL, -1], 3: [22.6, SHELF, 2], 4: [24, SHELF, 0] },
  cook: { busy: [6.5, 9], look: [4, 6], r: 3.1, speed: 7.4, patience: 1, tools: ['hand', 'masher'], wipe: .25, from: [-26, -7], to: [40, 7] },
  piles: [[-25.6, -5.4, 1.9], [7.6, 6.6, 1.9], [39, 5.6, 1.9]],
  sieve: (p, i) => closest(p.s.spuds[i].x, p.s.spuds[i].z, SIEVES),
  home: p => p.s.step < 4 ? [BOWL[0], SHELF + 2.5, BOWL[1]] : [24, SHELF + .6, 0],
  begin(p) {
    const { s } = p
    s.movers = [
      round('bellows', 'wood', ...BELLOWS, 1.5, 0, .55),
      box('towel', 'cloth', 5.1, .9, 2.5, 1.1, 0, RAIL / 2, { gx: RAIL / 5, off: true }),
      ...LADLES.map(([x], i) => round('ladle' + i, 'steel', x, -1, 1.35, 5.2, 5.6)),
      ...PADS.map(([x, z], i) => round('pad' + i, 'steel', x, z, 1.3, SHELF, SHELF + .3))
    ]
    s.things.push(thing('prize', BOWL[0], SHELF + 2.5, BOWL[1], .42, { fast: true }))
    Object.assign(s.n, { hot: 0, soon: 0, beat: 0, steam: 0, cloud: 0, open: 0 })
    crumbs(p, 8, [-27, -18], [-6, 7])
    crumbs(p, 8, [1, 10], [-6, 7])
    light(p)
    rest(p)
  },
  tick(p) {
    const { s } = p, { n } = s
    kick(p)
    // The plates: what burns now, and what burns next
    if (++n.beat! >= BURN) {
      n.beat = 0
      n.hot = n.soon!
      light(p)
      p.say('burner', -1, -8, 0, 0)
    }
    LADLES.forEach(([x, from], i) => {
      const o = p.mover('ladle' + i), k = swing(s.t, 230, from), to = x + 1.35 * k, y = 5.6 + .35 * k * k
      o.mx = to - o.x
      o.my = y - o.hi
      o.x = to
      o.hi = y
      o.lo = y - .4
    })
    const bellows = p.mover('bellows'), on = s.spuds.some(o => p.solid(o.on) === bellows), y = near(bellows.hi, on ? .2 : .55, .03)
    bellows.my = y - bellows.hi
    bellows.hi = y
    n.steam = clamp(n.steam! + (on ? 1 : -1), 0, 40)
    for (const i of [0, 1] as const) {
      const o = s.spuds[i], cell = HOT.findIndex(([x, z]) => Math.abs(o.x - x) < HALF && Math.abs(o.z - z) < HALF + .7)
      if (o.gone || o.held || o.jail) continue
      if (cell >= 0 && n.hot! >> cell & 1 && n.beat! > 10 && o.on >= 0 && o.y < .5) {
        p.letGo(i, true)
        o.vy = 12.5
        o.vx = (o.x - HOT[cell]![0]) * 1.6 + 2
        o.vz = (o.z - HOT[cell]![1]) * 1.2
        o.on = -1
        o.air = 99
        o.roll = 0
        o.hot = 100
        p.say('burn', i, o.x, o.y, o.z)
        p.noise(o.x, o.z, .5)
      }
      // The steam carries you up
      if (n.steam! > 18 && gap(o.x, o.z, ...VENT) < 1.6 && o.y < 8) {
        if (o.on >= 0) p.say('steam', i, o.x, o.y, o.z)
        o.on = -1
        o.air = 99
        o.vy = Math.min(9.5, o.vy + 1.5)
      }
      if (o.y < 1.6 && o.x > 10.9 && o.x < 21) p.lose(i, 'boiled')
      if (o.flour < 60 && n.cloud! > 0 && gap(o.x, o.z, ...BOWL) < 7) o.flour = 60
    }
    if (n.cloud) n.cloud--
    for (const it of s.things) if (it.kind === 'prize' && it.by < 0 && !it.fast && it.y < 1.6 && it.x > 10.9 && it.x < 21) [it.x, it.y, it.z, it.vy] = [24, SHELF + 1, 0, 0]
    if (s.phase !== 'play') return
    if (s.step === 0 && s.spuds.every(o => o.x > 1.2 && !o.gone)) p.next()
    const towel = p.mover('towel')
    for (const o of s.spuds) if (towel.off && o.on >= 0 && p.solid(o.on)?.tag === 'rail' && o.z > .2) {
      towel.off = false
      p.say('spoon', -1, 5, 3, .9)
    }
    if (s.step === 1 && s.spuds.every(o => o.y > RAIL - .5)) p.next()
    if (s.step === 2 && s.spuds.every(o => o.x > 21.2 && o.on >= 0)) p.next()
    if (s.step === 3 && p.prize && !p.prize.fast && p.holder >= 0) p.next()
    if (s.step === 4) {
      PADS.forEach((_, i) => {
        const o = p.mover('pad' + i), down = s.spuds.some(q => p.solid(q.on) === o)
        n['pad' + i] = down || n.open ? 1 : 0
        o.hi = near(o.hi, SHELF + (n['pad' + i] ? .1 : .3), .02)
      })
      if (!n.open && n.pad0 && n.pad1) {
        n.open = 1
        p.say('door', -1, ...p.room.door)
        p.noise(40, 0, .7)
      }
      if (n.open) leave(p)
    }
  },
  land(p, i, on, hard) {
    const { s } = p
    if (on.tag !== 'flour' || hard < 5) return
    s.n.cloud = 7 * 60
    for (const o of s.spuds) if (gap(o.x, o.z, ...BOWL) < 7) o.flour = 60
    p.say('flour', i, BOWL[0], SHELF + 3, BOWL[1])
  },
  spots: {
    left: [-18.2, 0, 0], a0: [-14, HOB, -3.9], a1: [-14, HOB, 3.9], b0: [-8, HOB, -3.9], b1: [-8, HOB, 3.9], c0: [-2, HOB, -3.9], c1: [-2, HOB, 3.9], middle: [1.9, 0, 3.4], bellows: 'bellows',
    low: [1.9, 0, .9], top: [8.3, RAIL, .8], rail: [9.3, RAIL, -1], end: [10.5, RAIL, -1], ladle0: 'ladle0', ladle1: 'ladle1', ladle2: 'ladle2', shelf: [22.3, SHELF, -1], south: [30, SHELF, 5.8], north: [30, SHELF, -5.8], east: [36, SHELF, 0]
  },
  ways: [['left', 'a0', p => cool(p, 0)], ['left', 'a1', p => cool(p, 1)], ['a0', 'a1', p => cool(p, 0) && cool(p, 1)], ['a0', 'b0', p => cool(p, 2)], ['a1', 'b1', p => cool(p, 3)], ['b0', 'b1', p => cool(p, 2) && cool(p, 3)], ['b0', 'c0', p => cool(p, 4)], ['b1', 'c1', p => cool(p, 5)], ['c0', 'middle'], ['c1', 'middle'],
    ['middle', 'bellows'], ['middle', 'low'], ['low', 'top', p => !p.mover('towel').off], ['top', 'rail'], ['rail', 'end'], ['end', 'ladle0'], ['ladle0', 'ladle1'], ['ladle1', 'ladle2'], ['ladle2', 'shelf'], ['shelf', 'south'], ['shelf', 'north'], ['south', 'east'], ['north', 'east']],
  plan(p, i) {
    const { s } = p, { n } = s, o = s.spuds[i], friend = s.spuds[i ? 0 : 1]
    if (o.x < .8 && o.y < 3) {
      // From cool plate to cool plate, and wait while the next one burns
      const col = o.x < -17 ? -1 : o.x < -11 ? 0 : o.x < -5 ? 1 : 2, row = o.z > 0 ? 1 : 0
      if (col === 2) return { at: [1.9, 0, 3.4] }
      const ahead = [row, 1 - row].find(r => cool(p, (col + 1) * 2 + r) && (r === row || col < 0 || cool(p, col * 2 + r)))
      const [x, z] = ahead === undefined ? [o.x, o.z] : HOT[(col + 1) * 2 + ahead]!
      if (ahead === undefined && col >= 0 && !cool(p, col * 2 + row)) return { at: [HOT[col * 2 + 1 - row]![0], HOB, HOT[col * 2 + 1 - row]![1]] }
      return { at: [x, HOB, z], then: 'stay', near: .5 }
    }
    if (s.step <= 1) {
      const towel = !p.mover('towel').off
      if (o.y > RAIL - .6) return towel ? { at: 'rail', then: 'stay' } : { at: [9.6, RAIL, .9] }
      if (towel) return { at: 'rail' }
      const pumps = friend.bot ? i === Math.floor(s.st / 1500) % 2 : gap(friend.x, friend.z, ...VENT) < 3 || (p.solid(friend.on)?.tag !== 'bellows' && s.st > 500)
      if (o.x > 10 && o.y < 5) return { at: 'middle' }
      if (pumps) return { at: 'bellows', then: 'stay', near: .5 }
      return o.y > 1 ? { at: [8.9, RAIL, -2.8], straight: true } : { at: [VENT[0], 0, VENT[1]], then: 'stay', near: .5 }
    }
    if (o.x < 20.8) return { at: [22.6, SHELF, -1] }
    if (s.step === 2) return { at: [23.4, SHELF, i ? 2.5 : -2.5], then: 'stay' }
    if (s.step === 3) {
      if (gap(o.x, o.z, ...BOWL) < 3.9 && o.y > SHELF + 1) return { at: [BOWL[0], SHELF + 2, BOWL[1]], then: 'grab', near: 1.2 }
      return throwing(p, i, [22.5, SHELF, 0], [BOWL[0], SHELF, BOWL[1]])
    }
    if (!n.open) {
      if (gap(o.x, o.z, ...BOWL) < 2.9 && o.y > SHELF + 1) return { at: [BOWL[0] + 5.2, SHELF, 2.5] }
      // Each to the nearest pad that is still free
      const mine = friend.bot ? i : p.solid(friend.on)?.tag === 'pad0' ? 1 : p.solid(friend.on)?.tag === 'pad1' ? 0 : friend.z < 0 ? 1 : 0
      if (p.holder < 0 && !leads(p, i) === false && p.prize!.y < SHELF + 1.4) return chase(p, i)
      return { at: [PADS[mine]![0], SHELF + .3, PADS[mine]![1]], then: 'stay', near: .5 }
    }
    return chase(p, i)
  }
}
/** Will this plate stay cool for the next moment? */
const cool = (p: Parameters<Room['tick']>[0], cell: number) => !(p.s.n.hot! >> cell & 1) && (p.s.n.beat! < BURN - 55 || !(p.s.n.soon! >> cell & 1))
/** Pick the plates that burn next: never both of a pair, so there is always a way. */
function light(p: Parameters<Room['tick']>[0]) {
  let all = 0
  for (let col = 0; col < 3; col++) {
    const k = Math.floor(p.rnd(0, 5))
    if (k < 4) all |= 1 << col * 2 + k % 2
  }
  p.s.n.soon = all
}
