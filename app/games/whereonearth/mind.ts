import { PARTS, type Part } from './countries'
import { KINDS, type Kind } from './kinds'

/** How hard a country is, from about -2 for France to 2 for Tuvalu. The same number for a player means they know it half of the time. */
export const hard = (fame: number) => fame * 0.95 - 2.9
/** Some kinds of questions ask for more than others. */
const EXTRA: Record<Kind, number> = { lit: 0, find: 0, shape: 0.5, pieces: 0.4, flags: -0.1, capital: 0.3, drop: 0.5, missing: 0.1, bigger: -0.3, plan: 0.4, post: 0, route: 0 }
const ALL = Object.keys(KINDS) as Kind[]
export type Help = 0 | 1 | 2 | 3
/** A right answer among so many is worth that much less as proof. */
export const NAMES: Record<Help, number> = { 0: 3, 1: 4, 2: 6, 3: 8 }
const LUCK: Record<Help, number> = { 0: 0.42, 1: 0.28, 2: 0.15, 3: 0.08 }
/** How much easier it gets with that much help */
const EASE: Record<Help, number> = { 0: 1.5, 1: 0.8, 2: 0.2, 3: -0.3 }
const curve = (x: number) => 1 / (1 + Math.exp(-x * 1.3))
const clamp = (x: number, low: number, top: number) => Math.min(top, Math.max(low, x))
const fine = (x: unknown) => typeof x === 'number' && Number.isFinite(x) ? clamp(x, -4, 4) : 0

/**
 * What one player knows: a level, and how much better or worse they are at each kind of question and in each part of the world. Every answer
 * moves it a little. It also keeps an atlas: for each country 0 (never right) to 5, and whether they missed it the last time.
 */
export class Mind {
  base = -0.4
  kinds: Partial<Record<Kind, number>> = {}
  parts: Partial<Record<Part, number>> = {}
  seen = 0
  constructor(readonly size: number, public atlas: string[] = Array.from({ length: size }, () => '0')) {}

  level(kind: Kind, part?: Part) {
    return this.base + (this.kinds[kind] ?? 0) + (part ? this.parts[part] ?? 0 : 0) - EXTRA[kind]
  }
  /** How likely they are to know it without any help */
  knows(kind: Kind, part: Part, fame: number) {
    return curve(this.level(kind, part) - hard(fame))
  }
  /** As little help as it takes to give them a good chance: about two in three, and more when one mistake costs a lot. */
  help(kind: Kind, part: Part, fame: number, good = 0.62): Help {
    for (const help of [3, 2, 1] as const) if (this.chance(kind, part, fame, help) >= good) return help
    return 0
  }
  chance(kind: Kind, part: Part, fame: number, help: Help) {
    const knows = curve(this.level(kind, part) - hard(fame) + EASE[help])
    return knows + (1 - knows) * LUCK[help]
  }
  /** `part` of 1 is right, and something in between was close. */
  learn(kind: Kind, part: Part, fame: number, help: Help, score: number, shape?: number) {
    const off = score - this.chance(kind, part, fame, help), step = 0.28 + 0.9 / (1 + this.seen / 6)
    this.base = clamp(this.base + off * step * 0.6, -3.5, 3.5)
    this.kinds[kind] = clamp((this.kinds[kind] ?? 0) + off * step * 0.45, -2, 2)
    this.parts[part] = clamp((this.parts[part] ?? 0) + off * step * 0.35, -2, 2)
    this.seen++
    if (shape !== undefined && shape < this.size) this.mark(shape, score >= 1)
  }
  private mark(shape: number, right: boolean) {
    const box = this.box(shape)
    this.atlas[shape] = right ? String(Math.min(5, box + 1)) : 'abcdef'[Math.max(0, box - 1)]!
  }
  /** How well they know it: 0 never right, 3 and more for good */
  box(shape: number) {
    const code = this.atlas[shape] ?? '0'
    return /\d/.test(code) ? Number(code) : 'abcdef'.indexOf(code)
  }
  /** They missed it, so it comes back. */
  due(shape: number) {
    return /[a-f]/.test(this.atlas[shape] ?? '0')
  }

  save() {
    const short = (x: number | undefined) => Math.round((x ?? 0) * 100) / 100
    return JSON.stringify({ v: 1, b: short(this.base), k: ALL.map(kind => short(this.kinds[kind])), p: PARTS.map(part => short(this.parts[part])), n: this.seen, a: this.atlas.join('') })
  }
  /** From a browser, so it can be anything. */
  static load(text: unknown, size: number) {
    const mind = new Mind(size)
    if (typeof text !== 'string' || text.length > 900) return mind
    try {
      const { v, b, k, p, n, a } = JSON.parse(text)
      if (v !== 1) return mind
      mind.base = clamp(fine(b), -3.5, 3.5)
      if (Array.isArray(k)) ALL.forEach((kind, i) => mind.kinds[kind] = clamp(fine(k[i]), -2, 2))
      if (Array.isArray(p)) PARTS.forEach((part, i) => mind.parts[part] = clamp(fine(p[i]), -2, 2))
      mind.seen = Math.max(0, Math.floor(typeof n === 'number' && Number.isFinite(n) ? Math.min(n, 1e6) : 0))
      if (typeof a === 'string' && a.length === size && /^[0-5a-f]+$/.test(a)) mind.atlas = [...a]
    } catch {
      // Something else was in there. They start fresh.
    }
    return mind
  }
}
