import { setMode } from '../cook'
import { swing } from '../maths'
import { box, fence, log, round } from '../solids'
import type { Room } from '.'
import { chase, crumbs, kick, leads, leave, thing, throwing } from './parts'

const HIGH = 3.7, SPOON = -1.5
export const lesson: Room = {
  id: 'lesson', scene: 'prologue', start: [[-12.6, .34, 1], [-12.6, .34, 3]], deep: -6, way: [1, 0], door: [20.2, HIGH, -1],
  fixed: [
    box('counter', 'tile', 2.5, 0, 20.5, 9, -3, 0),
    box('board', 'wood', -8.5, 1, 5.6, 4.6, 0, .34),
    box('butter', 'butter', -8.5, .6, 1.9, 1.3, .34, 1.9),
    round('mug', 'plate', .6, -.6, 1.75, 0, 3.9), log('pin', 'wood', 4.2, 6, 3.4, .75, 0, { c: .96, s: -.28 }),
    round('jar1', 'wood', 10, SPOON, 1.7, 0, HIGH), round('jar2', 'wood', 13.3, SPOON, 1.7, 0, HIGH),
    box('tin', 'steel', 18, -1, 3.1, 3.4, 0, HIGH),
    fence(2.5, -9.6, 20.5, .6), fence(-18.6, 0, .6, 9.6), fence(21.9, 0, .8, 9.6)
  ],
  checks: { 0: [-12.6, .34, 2], 1: [-4, 0, 2], 2: [4, 0, 2], 3: [13.3, HIGH, SPOON] },
  cook: { busy: [5, 7], look: [3, 4], r: 2.9, speed: 6.5, patience: 1.5, tools: ['hand'], wipe: 0, from: [-16, -7], to: [20, 7], own: p => p.s.step < 3 },
  piles: [[-3.2, 5.6, 1.9]],
  sieve: () => [4, 0, 2.6],
  home: () => [13.3, HIGH + 1, SPOON],
  begin(p) {
    p.s.movers = [box('spoon', 'wood', 5.5, SPOON, 2.9, 1, 0, HIGH / 2, { gx: HIGH / 5.8, off: true })]
    crumbs(p, 16, [-13, 3], [-5, 7])
  },
  tick(p) {
    const { s } = p, { n } = s, [a, b] = s.spuds
    kick(p)
    if (s.phase !== 'play') return
    if (s.step === 0) {
      for (const i of [0, 1] as const) {
        const o = s.spuds[i]
        if (!n['did' + i] && p.solid(o.on)?.tag === 'butter') {
          n['did' + i] = 1
          p.say('did', i, o.x, o.y, o.z)
        }
      }
      if (n.did0 && n.did1) p.next()
    } else if (s.step === 1) {
      if (s.st === 40) setMode(p, 'turn', 1.6)
      if (n.hid0 && n.hid1 && s.st > 300) {
        setMode(p, 'busy', 999)
        p.next()
      }
    } else if (s.step === 2) {
      const spoon = p.mover('spoon')
      for (const o of s.spuds) if (spoon.off && !o.held && o.on >= 0 && o.y > HIGH - .3 && o.x < 9.6) {
        spoon.off = false
        p.say('spoon', -1, 5.5, 2, SPOON)
        p.noise(6, SPOON, .5)
      }
      if (!spoon.off && a.y > HIGH - .4 && b.y > HIGH - .4 && a.on >= 0 && b.on >= 0) {
        s.things.push(thing('prize', 13.3, HIGH + 9, SPOON, .42))
        p.say('reveal', -1, 13.3, HIGH, SPOON)
        p.next()
        setMode(p, 'busy', 5)
      }
    } else leave(p)
  },
  /** He only looks; nobody gets caught before they know how to hide. */
  boss(p) {
    const { s } = p, c = s.cook
    if (c.mode === 'turn') {
      c.gx = c.tx = -9
      c.gz = c.tz = 1.5
      if (c.t > c.long) setMode(p, 'search', 999)
    } else if (c.mode === 'search') {
      c.gx = 4.5 - 12 * swing(s.st, 660, .25)
      c.gz = 1.6 + 2.6 * swing(s.st, 410)
      for (const i of [0, 1] as const) {
        const o = s.spuds[i]
        if (o.seen >= 1) {
          o.seen = .2
          p.say('spotted', i, o.x, o.y, o.z)
        }
        const safe = o.still > 20
        if (!safe || s.n['hid' + i]) continue
        s.n['hide' + i] = (s.n['hide' + i] ?? 0) + 1
        if (s.n['hide' + i]! > 70) {
          s.n['hid' + i] = 1
          p.say('did', i, o.x, o.y, o.z)
        }
      }
    }
  },
  spots: { start: [-12.6, .34, 2], board: [-8.5, .34, 4], butter: [-8.5, 1.9, .6], mug: [.6, 0, 2.6], foot: [1.6, 0, SPOON + 2.2], low: [2.2, 0, SPOON], jar1: [10, HIGH, SPOON], jar2: [13.3, HIGH, SPOON], tin: [17, HIGH, -1] },
  ways: [['start', 'board'], ['board', 'butter'], ['board', 'mug'], ['mug', 'foot'], ['foot', 'low'], ['low', 'jar1', p => !p.mover('spoon').off], ['jar1', 'jar2'], ['jar2', 'tin']],
  plan(p, i) {
    const { s } = p, o = s.spuds[i]
    if (s.step === 0) return s.n['did' + i] ? { at: 'mug', then: 'stay' } : { at: 'butter' }
    if (s.step === 1) return { at: [.6 + (i ? 1.1 : -.5), 0, 2.4], then: 'hide', near: .8 }
    if (s.step === 2) {
      const spoon = p.mover('spoon')
      if (o.y > HIGH - .4) return spoon.off ? { at: [9, HIGH, SPOON], near: .2 } : { at: 'jar2', then: 'stay' }
      if (!spoon.off) return { at: 'jar2', then: 'stay' }
      if (!leads(p, i) && s.spuds[i ? 0 : 1].bot) return { at: [3.6, 0, 2.4], then: 'stay' }
      return throwing(p, i, [4, 0, 1.3], [10.4, HIGH, SPOON])
    }
    return chase(p, i)
  }
}
