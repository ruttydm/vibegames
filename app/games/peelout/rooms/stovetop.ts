import { inSight, setMode, strike } from '../cook'
import { clamp, DIRS, gap, near } from '../maths'
import { box, fence, round } from '../solids'
import type { Place, Room } from '.'
import { closest, crumbs, kick, throwing } from './parts'

export const DISHES: [number, number][] = [[-10, 2], [0, 4.6], [10, 2]]
/** Dishes that have to go before he slips, per round */
export const NEED = [3, 2, 2]
/** Where his hat is while he leans on the counter */
export const HAT: Place = [0, 4.3, -7]
const MILL: [number, number] = [5.5, 3], SPLASH = 3.1
const SIEVES: Place[] = [[-14, 0, -2], [14, 0, -2]]

export const stovetop: Room = {
  id: 'stovetop', scene: 'boss', start: [[-3, 0, 5], [3, 0, 5]], deep: -6, way: [0, -1], door: [0, 0, -8],
  fixed: [
    box('top', 'glass', 0, 0, 18, 8.6, -4, 0),
    round('pan', 'steel', -15.4, 5, 1.8, 0, 2.4), round('mug', 'plate', 15, 5.6, 1.5, 0, 3.3),
    fence(0, -9.2, 18, .6), fence(0, 9.4, 18, .6), fence(-18.8, 0, .6, 10), fence(18.8, 0, .6, 10)
  ],
  cook: { busy: [2, 3], look: [9, 9], r: 3.3, speed: 7.6, patience: .8, tools: ['masher'], wipe: 0, from: [-15, -6], to: [15, 7], own: () => true },
  sieve: (p, i) => closest(p.s.spuds[i].x, p.s.spuds[i].z, SIEVES),
  begin(p) {
    const { s } = p
    s.movers = [...DISHES.map(([x, z], i) => round('dish' + i, 'plate', x, z, 1.35, 0, .95)), round('mill', 'wood', ...MILL, 1.9, 0, 7.4, { off: true })]
    Object.assign(s.n, { round: 0, splat: 0, hp: 3, push: 0, hat: 0, turns: 0 })
    crumbs(p, 14, [-12, 12], [-5, 7])
    setMode(p, 'busy', 3)
  },
  tick(p) {
    const { s } = p, { n } = s
    kick(p)
    DISHES.forEach(([x, z], i) => {
      const o = s.movers[i]!
      // A puddle stays where a dish broke.
      if (o.off && n['wet' + i]) for (const q of s.spuds) if (q.on >= 0 && gap(q.x, q.z, x, z) < SPLASH) q.butter = 8
    })
    if (s.phase !== 'play') return
    if (n.hat) n.hat--
    if (s.step === 1) {
      for (const i of [0, 1] as const) {
        const o = s.spuds[i], dx = o.x - n.hx!, dy = o.y + .5 - HAT[1], dz = o.z - HAT[2]
        if (!o.fly || n.hat || dx * dx + dy * dy + dz * dz > 7.3) continue
        n.hp!--
        n.hat = 60
        o.vx = p.rnd(-3, 3)
        o.vy = 10
        o.vz = 8
        o.fly = 0
        p.say('hat', i, n.hx!, HAT[1], HAT[2], n.hp)
        n.round!++
        n.splat = 0
        if (n.hp === 0) {
          s.movers[3]!.off = false
          setMode(p, 'sore', 999)
          p.say('mill', -1, MILL[0], 3, MILL[1])
          p.next(2)
        } else {
          p.next(0)
          setMode(p, 'sore', 3)
          DISHES.forEach((_, k) => {
            s.movers[k]!.off = false
          })
          n.wet0 = n.wet1 = n.wet2 = 0
          if (n.hp === 1) p.play('dazed')
        }
        return
      }
    }
    if (s.step === 2) {
      const mill = s.movers[3]!
      const pushing = s.spuds.map((o) => {
        const [, dz] = DIRS[o.keys & 127] ?? [0, 0]
        return gap(o.x, o.z, mill.x, mill.z) < 1.9 + 1.1 && o.z > mill.z - .4 && dz < -.5
      })
      n.p = (pushing[0] ? 1 : 0) + (pushing[1] ? 2 : 0)
      n.push = near(n.push!, pushing[0] && pushing[1] ? .03 : 0, .0012)
      mill.mz = -n.push
      mill.z -= n.push
      if (n.push > .01 && s.st % 22 === 0) p.say('heave', -1, mill.x, 1, mill.z, (MILL[1] - mill.z) / 9)
      if (mill.z < -5.6) {
        p.say('topple', -1, mill.x, 3, -8)
        p.finish(-1)
      }
    }
  },
  struck(p, x, z) {
    const { s } = p, { n } = s
    DISHES.forEach(([dx, dz], i) => {
      const o = s.movers[i]!
      if (o.off || gap(x, z, dx, dz) > 3.3) return
      o.off = true
      n['wet' + i] = 1
      n.splat!++
      p.say('splat', -1, dx, .5, dz, n.splat)
    })
  },
  boss(p) {
    const { s } = p, { n } = s, c = s.cook
    if (s.step === 2) return
    if (c.mode === 'busy' || c.mode === 'sore') {
      if (c.t > c.long) {
        setMode(p, 'search', 99)
        c.ear = 0
      }
    } else if (c.mode === 'search') {
      // He goes for whoever he sees best: the nearest to his gaze, and the one who makes noise
      const all = s.spuds.map((o, i) => ({ o, i, d: gap(o.x, o.z, c.gx, c.gz) + (o.still > 8 ? 9 : 0) + (o.gone || o.jail ? 99 : 0) + (inSight(p, o.x, o.y, o.z) ? 0 : 8) })), prey = all[0]!.d < all[1]!.d ? all[0]! : all[1]!
      if (c.ear > .28) {
        c.tx = c.ex
        c.tz = c.ez
        c.ear = 0
        p.say('heard', -1, c.ex, 0, c.ez)
        n.turns = 60
      } else if (n.turns) n.turns--
      else if (prey.d < 60) {
        c.tx = prey.o.x
        c.tz = prey.o.z
      }
      const d = gap(c.gx, c.gz, c.tx, c.tz), by = Math.min(d, (5.6 + n.round!) / 60)
      if (d > .01) {
        c.gx += (c.tx - c.gx) / d * by
        c.gz += (c.tz - c.gz) / d * by
      }
      const who = s.spuds[0].seen > s.spuds[1].seen ? 0 : 1
      if (s.spuds[who].seen >= 1) {
        c.who = who
        setMode(p, 'lock', 9)
        strike(p, 'masher', c.gx, c.gz, who)
        p.say('spotted', who, s.spuds[who].x, 0, s.spuds[who].z)
      }
    } else if (c.mode === 'lock') {
      if (c.hit.kind) return
      for (const o of s.spuds) o.seen = 0
      const left = DISHES.filter((_, i) => !s.movers[i]!.off).length
      if (n.splat! >= NEED[Math.min(n.round!, 2)]! || !left) {
        n.hx = clamp(c.x, -7, 7)
        c.x = n.hx
        setMode(p, 'lean', 11)
        p.say('slip', -1, n.hx, 4, -8)
        p.next(1)
      } else if (n.round && p.rnd() < .35) {
        setMode(p, 'wipe', 6)
        strike(p, 'cloth', 0, 0)
      } else setMode(p, 'busy', 1.6 - n.round! * .4)
    } else if (c.mode === 'wipe') {
      if (!c.hit.kind) setMode(p, 'busy', 1)
    } else if (c.mode === 'lean' && c.t > c.long) {
      // Up again. One dish comes back, so the next try is quick.
      n.splat = NEED[Math.min(n.round!, 2)]! - 1
      s.movers[1]!.off = false
      n.wet1 = 0
      setMode(p, 'busy', 1.5)
      p.next(0)
    }
  },
  spots: { middle: [0, 0, 0] },
  ways: [],
  plan(p, i) {
    const { s } = p, { n } = s, c = s.cook
    if (s.step === 2) {
      const mill = s.movers[3]!
      return { at: [mill.x + (i ? 1 : -1), 0, mill.z + 2.2], then: 'push', face: [0, -1], near: .8 }
    }
    if (s.step === 1) {
      const hx = n.hx ?? 0
      return throwing(p, i, [hx, 0, .3], [hx, 4, -7])
    }
    // Stand so that the dish lies between you and a clear way out
    const left = DISHES.filter((_, k) => !s.movers[k]!.off), [x, z] = left[i % left.length] ?? [0, 0]
    if (c.hit.kind === 'masher' && c.hit.t < 62 && c.hit.who === i) return { at: [x, 0, z + 1.9], near: .3, then: 'stay' }
    return { at: [x + (i ? 2.1 : -2.1), 0, z + 1], then: 'stay', near: .5 }
  }
}
