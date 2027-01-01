import type { Peel } from './engine'
import { clamp, gap, mix, near } from './maths'
import { between, topAt } from './solids'

/** off: not in this room. busy: back to his pots. turn: about to look. search: his gaze is on the counter. lock: he wants one of you. wipe, sore and lean speak for themselves. */
export type CookMode = 'off' | 'busy' | 'turn' | 'search' | 'lock' | 'wipe' | 'sore' | 'lean'
export type Strike = '' | 'hand' | 'masher' | 'cloth'
export interface Cook {
  mode: CookMode
  /** Ticks in this mode, and how many it lasts */
  t: number
  long: number
  /** Where he stands along the counter */
  x: number
  /** His gaze on the counter: where it is, where it goes, how wide it is */
  gx: number; gz: number; tx: number; tz: number; r: number
  /** The loudest thing he heard, and where */
  ear: number; ex: number; ez: number
  /** What he does after his pots: look or wipe. Only the TV may tell. */
  next: 'look' | 'wipe'
  /** With what he strikes next */
  tool: Strike
  /** Whom he is after, or -1 */
  who: number
  hit: { kind: Strike; x: number; z: number; t: number; who: number; way: number; done: boolean }
  /** Goes up every time you slip away */
  rage: number
  /** What he mutters about: picks a line on the TV */
  hum: number
}
export interface CookRules {
  /** Seconds at his pots, and seconds of looking: least and most */
  busy: [number, number]
  look: [number, number]
  /** How wide and quick his gaze is */
  r: number
  speed: number
  /** Seconds in plain sight before he has you */
  patience: number
  tools: Strike[]
  /** How often he wipes instead of looks, 0 to 1 */
  wipe: number
  /** The counter he can see and reach: x and z */
  from: [number, number]
  to: [number, number]
  /** The room decides when he strikes */
  own?: (p: Peel) => boolean
  /** He hits the roof over your head, so you only fall over */
  soft?: boolean
}
export const newCook = (): Cook => ({ mode: 'off', t: 0, long: 0, x: 0, gx: 0, gz: 0, tx: 0, tz: 0, r: 3, ear: 0, ex: 0, ez: 0, next: 'look', tool: 'hand', who: -1, hit: { kind: '', x: 0, z: 0, t: 0, who: -1, way: 1, done: false }, rage: 0, hum: 0 })

/** Ticks from the first shadow to the hit, and how long of that it still follows you */
export const WARN = { hand: 84, masher: 92, cloth: 80 }, FOLLOW = { hand: 56, masher: 62 }
export const WIDE = { hand: 1.8, masher: 2.3 }
/** The masher's shock runs out over the counter this fast and this far */
export const SHOCK = .15, SHOCK_END = 7
export const CLOTH = { speed: .24, half: 1.5, high: 1.15 }
export const EYE = { y: 17, z: -19 }

export function setMode(p: Peel, mode: CookMode, seconds: number) {
  const c = p.s.cook
  c.mode = mode
  c.t = 0
  c.long = Math.round(seconds * 60)
  p.say('cook', -1, c.x, 0, 0, ['off', 'busy', 'turn', 'search', 'lock', 'wipe', 'sore', 'lean'].indexOf(mode))
}
/** A hand, the masher or the cloth comes down. */
export function strike(p: Peel, kind: Strike, x: number, z: number, who = -1) {
  const { hit } = p.s.cook
  Object.assign(hit, { kind, x, z, t: 0, who, done: false })
  if (kind === 'cloth') {
    const { from, to } = p.room.cook
    hit.way = p.rnd() < .5 ? 1 : -1
    hit.x = hit.way > 0 ? from[0] - 3 : to[0] + 3
  }
  p.say('warn', who, x, 0, z, kind === 'hand' ? 1 : kind === 'masher' ? 2 : 3)
}

/** Can his eyes reach this spot? */
export function inSight(p: Peel, x: number, y: number, z: number) {
  const c = p.s.cook
  for (const list of [p.fixed, p.s.movers]) for (const o of list) if (!o.off && !o.thin && !o.ghost && between(o, c.x, EYE.y, EYE.z, x, y + .7, z)) return false
  return true
}
const roofed = (p: Peel, x: number, y: number, z: number) => p.fixed.some(o => !o.off && !o.ghost && !o.thin && o.lo > y + .8 && topAt(o, x, z) > -Infinity)
/** 0 is invisible, 1 in plain sight, more with something shiny */
export function shows(p: Peel, i: 0 | 1) {
  const o = p.s.spuds[i]
  if (o.gone || o.jail || o.ice || o.flour) return 0
  const c = p.s.cook, d = gap(o.x, o.z, c.gx, c.gz)
  if (d > c.r + .3 || !inSight(p, o.x, o.y, o.z)) return 0
  const still = o.still > 8 && !o.held, pile = p.room.piles?.some(q => gap(q[0], q[1], o.x, o.z) < q[2])
  if (still) return pile ? 0 : p.holder === i ? .35 : .12
  return (p.holder === i ? 1.5 : 1) * (o.roll ? 1.2 : 1) * (d < c.r * .5 ? 1.25 : 1)
}

export function tickCook(p: Peel) {
  const { s } = p, c = s.cook, rules = p.room.cook, spuds = s.spuds
  c.t++
  tickStrike(p)
  const lit = c.mode === 'search' || c.mode === 'lock'
  if (c.mode === 'off') return
  c.r = rules.r
  for (const i of [0, 1] as const) {
    const o = spuds[i], much = lit ? shows(p, i) : 0, was = o.seen
    o.seen = much ? Math.min(1, o.seen + much / (rules.patience * 60)) : Math.max(0, o.seen - .011)
    if (was < .3 && o.seen >= .3) p.say('eyed', i, o.x, o.y, o.z)
  }
  // He walks along with what he looks at.
  const face = c.hit.kind && c.hit.kind !== 'cloth' ? c.hit.x : lit || c.mode === 'turn' ? c.gx : c.tx
  c.x += clamp((clamp(face * .75, rules.from[0] * .7, rules.to[0] * .7) - c.x) * .02, -.11, .11)
  if (rules.own?.(p)) return p.room.boss?.(p)

  if (c.mode === 'busy') {
    // A loud noise makes him turn early
    if ((c.ear > .6 && c.t > 90) || c.t > c.long) {
      if (c.next === 'wipe' && c.ear < .6) {
        setMode(p, 'wipe', 6)
        strike(p, 'cloth', 0, 0)
      } else {
        const heard = c.ear > .28
        setMode(p, 'turn', 1.1)
        c.tx = c.gx = heard ? c.ex : clamp(spuds[p.rnd() < .5 ? 0 : 1].x + p.rnd(-7, 7), rules.from[0], rules.to[0])
        c.tz = c.gz = heard ? c.ez : p.rnd(rules.from[1], rules.to[1])
        if (heard) p.say('heard', -1, c.ex, 0, c.ez)
        c.ear = 0
      }
    }
  } else if (c.mode === 'turn') {
    if (c.t > c.long) setMode(p, 'search', p.rnd(...rules.look))
  } else if (c.mode === 'search') {
    const prey = spuds[0].seen > spuds[1].seen ? 0 : 1, o = spuds[prey]
    if (o.seen >= 1) {
      c.who = prey
      setMode(p, 'lock', 3.4)
      strike(p, c.tool, o.x, o.z, prey)
      p.say('spotted', prey, o.x, o.y, o.z)
      c.tool = rules.tools[Math.floor(p.rnd(0, rules.tools.length))]!
      return
    }
    if (o.seen > .12 && shows(p, prey) > .5) {
      c.tx = o.x
      c.tz = o.z
    } else if (c.ear > .28) {
      c.tx = c.ex
      c.tz = c.ez
      p.say('heard', -1, c.ex, 0, c.ez)
      c.ear = 0
    } else if (gap(c.gx, c.gz, c.tx, c.tz) < .5 && c.t % 30 === 0) {
      // Somewhere near one of them, or just somewhere
      const close = spuds[p.rnd() < .5 ? 0 : 1], lost = close.jail || close.gone || p.rnd() < .4
      c.tx = clamp(lost ? p.rnd(rules.from[0], rules.to[0]) : close.x + p.rnd(-5, 5), rules.from[0], rules.to[0])
      c.tz = clamp(lost ? p.rnd(rules.from[1], rules.to[1]) : close.z + p.rnd(-4, 4), rules.from[1], rules.to[1])
    }
    const d = gap(c.gx, c.gz, c.tx, c.tz), by = Math.min(d, rules.speed * (o.seen > .12 ? .78 : 1) / 60)
    if (d > .01) {
      c.gx += (c.tx - c.gx) / d * by
      c.gz += (c.tz - c.gz) / d * by
    }
    if (c.t > c.long && o.seen < .2) rest(p)
  } else if (c.mode === 'lock') {
    const o = spuds[c.who as 0 | 1]
    if (!c.hit.done && o && !o.gone && !o.jail) {
      c.gx = mix(c.gx, c.hit.x, .12)
      c.gz = mix(c.gz, c.hit.z, .12)
    }
    if (!c.hit.kind) {
      for (const q of spuds) q.seen = 0
      if (c.rage % 2 === 1 && c.rage) setMode(p, 'sore', 2.6)
      else rest(p)
    }
  } else if (c.mode === 'wipe') {
    if (!c.hit.kind) rest(p)
  } else if (c.mode === 'sore' && c.t > c.long) rest(p)
}
/** Back to his pots, with something in mind for later */
export function rest(p: Peel) {
  const { cook: rules } = p.room, c = p.s.cook
  setMode(p, 'busy', p.rnd(...rules.busy))
  c.next = p.rnd() < rules.wipe ? 'wipe' : 'look'
  c.who = -1
  c.ear = 0
  c.hum = Math.floor(p.rnd(0, 1000))
  c.tx = clamp(c.x + p.rnd(-8, 8), rules.from[0], rules.to[0])
}

export function tickStrike(p: Peel) {
  const { s } = p, c = s.cook, { hit } = c, rules = p.room.cook
  if (!hit.kind) return
  hit.t++
  if (hit.kind === 'cloth') {
    if (hit.t < WARN.cloth) return
    if (hit.t === WARN.cloth) p.say('wipe', -1, hit.x, 0, 0)
    hit.x += CLOTH.speed * hit.way
    const floor = p.room.wipeAt ?? 0
    for (const i of [0, 1] as const) {
      const o = s.spuds[i]
      if (o.gone || o.jail || o.ice || o.held || Math.abs(o.x - hit.x) > CLOTH.half + .3 || o.y > floor + CLOTH.high || o.y < floor - .5 || o.stun > 10 || o.z < rules.from[1] - 1.5 || o.z > rules.to[1] + 1.5) continue
      if (sheltered(p, o.x, o.z, hit.way, floor)) continue
      p.knock(i, hit.way * 11, 7, p.rnd(-2, 2), 34)
      p.say('wiped', i, o.x, o.y, o.z)
    }
    for (const it of s.things) if (it.kind === 'crumb' && !it.off && Math.abs(it.x - hit.x) < CLOTH.half) it.vx = hit.way * 12
    if (hit.way > 0 ? hit.x > rules.to[0] + 5 : hit.x < rules.from[0] - 5) hit.kind = ''
    return
  }
  const warn = WARN[hit.kind], o = s.spuds[hit.who as 0 | 1]
  if (hit.t < FOLLOW[hit.kind] && o && !o.gone && !o.jail) {
    // The shadow hunts you, a little slower than you run
    const d = gap(hit.x, hit.z, o.x, o.z), by = Math.min(d, 7.2 / 60)
    if (d > .01) {
      hit.x += (o.x - hit.x) / d * by
      hit.z += (o.z - hit.z) / d * by
    }
    hit.x = near(hit.x, clamp(hit.x, rules.from[0] - 2, rules.to[0] + 2), 1)
  }
  if (hit.t === warn) {
    hit.done = true
    p.say(hit.kind === 'hand' ? 'slap' : 'slam', -1, hit.x, 0, hit.z)
    let got = false
    for (const i of [0, 1] as const) {
      const q = s.spuds[i], d = gap(q.x, q.z, hit.x, hit.z), wide = WIDE[hit.kind]
      if (q.gone || q.jail || q.ice || q.y > 7) continue
      if (d < wide && !roofed(p, q.x, q.y, q.z) && !q.flour) {
        if (!q.held) {
          got = true
          if (rules.soft) p.knock(i, (q.x - hit.x) * 3, 8, (q.z - hit.z) * 3, 50)
          else p.trap(i)
        }
      } else if (d < wide + 1.4 && i === hit.who) p.say('close', i, q.x, q.y, q.z)
    }
    c.rage = got ? 0 : c.rage + 1
    p.room.struck?.(p, hit.x, hit.z, hit.kind)
  }
  if (hit.kind === 'masher' && hit.t > warn) {
    const r = WIDE.masher + (hit.t - warn) * SHOCK
    for (const i of [0, 1] as const) {
      const q = s.spuds[i], d = gap(q.x, q.z, hit.x, hit.z)
      if (r > SHOCK_END || q.on < 0 || q.jail || q.ice || q.stun || q.cool || Math.abs(d - r) > .3 || q.y > (p.room.wipeAt ?? 0) + 1.6) continue
      p.knock(i, (q.x - hit.x) / d * 4, 6, (q.z - hit.z) / d * 4, 16)
      p.say('shock', i, q.x, q.y, q.z)
    }
  }
  if (hit.t > warn + 55) hit.kind = ''
}
/** Something big stands between you and the cloth. */
const sheltered = (p: Peel, x: number, z: number, way: number, floor: number) => p.fixed.some((o) => {
  if (o.ghost || o.thin || o.off || o.hi < floor + 1.2 || o.lo > floor + 1) return false
  for (let d = .5; d < 2.6; d += .5) if (topAt(o, x - way * d, z) > -Infinity) return true
  return false
})
