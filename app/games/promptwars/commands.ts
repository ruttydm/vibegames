import { bearing, curved, facing, fits, type Chore, type Cut, type Fire, type Job, type Load, type Order, type Parcel, type Rule, type Spot, type Stop, type Town, type Unit, type Verb, type War } from './engine'
import { GROUPS, SHAPES, type GroupName, type Shape, type ShapeName, type Slot, type Spacing } from './formations'
import { squareOf, type Point } from './land'
import { BREACH, BUILDINGS, BUY, KINDS, limit, RATE, SELL, SQUARE, TECHS, VOICE, WORKS, type BuildingKey, type Cost, type TechKey, type WorkKey } from './rules'
import { jobLine } from './staff'
import { readCond, type Cond, type Who } from './when'

/**
 * What an agent can say, and what it gets back. Everything is checked before anything happens, and every mistake is
 * answered with what would have been right.
 */
export type Said = Record<string, unknown>
export interface Answer { ok: boolean; text: string }
/** Who speaks: a team, and the corps a helper is limited to */
export interface Speaker { team: number; corps?: string[] }

class Wrong extends Error {}
const wrong = (text: string): never => {
  throw new Wrong(text)
}
const DOES: Record<Verb, string> = {
  move: 'Go there and stand',
  attack: 'Go there, then shoot it out with whoever is there from a good distance. Without "at" or "target": whoever is closest. Columns change into line on the way in, unless you give a "shape"',
  assault: 'Go there, one volley close by, then bayonets',
  charge: 'Ride or run straight into them ("target", or whoever is closest)',
  occupy: 'Like attack, and when nobody is left they walk INTO the town there until it is yours. Guns alone can\'t',
  pursue: 'Horse only: ride down units that run away, up to "keep" metres (900) from that place, so they can\'t rally',
  hold: 'Stand there, turn to whoever comes and shoot',
  retreat: 'Step back, facing them when they are close. Without "at": away from the enemy, "keep" metres',
  threaten: 'Stay "keep" metres from the target: horse that does this keeps infantry in square',
  bombard: 'Guns: go where they can hit that place or target, unlimber and fire at who is there, or at what they built there. They need a clear line: no hill and no friends in front',
  follow: 'Stay "keep" metres behind a unit of yours ("target")',
  skirmish: 'Shoot from "keep" metres and step back when they come closer',
  build: 'Engineers build "what" there',
  breach: 'Guns and engineers break the walls of the town there',
  raze: 'Foot or engineers tear down the redoubt, depot, bridge, abatis or balloon there, yours or theirs',
  rest: 'Stand down and recover faster. They only shoot at who comes within 90 m (guns 260 m) or shoots at them',
  halt: 'Stop everything',
  form: 'Change shape or facing where it stands',
  merge: 'Put weak units of one kind, within 300 m, into one. Men above its full strength go back to the store',
  corps: 'Move units to corps "name" (paperwork, no rider)',
  signal: 'Fire signal gun "name": every condition "signal NAME" is true at once, without riders'
}
export const VERBS = DOES
export const UNREADABLE = 'This order could not be read. Check the type of each field with the manual (page "orders")'
const ALIAS: Record<string, Verb> = { advance: 'attack', march: 'move', go: 'move', defend: 'hold', stop: 'halt', withdraw: 'retreat', fallback: 'retreat', fire: 'bombard', shoot: 'bombard', screen: 'skirmish', reform: 'form', storm: 'assault', siege: 'breach', demolish: 'raze', dismantle: 'raze', destroy: 'raze', take: 'occupy', capture: 'occupy', chase: 'pursue', hunt: 'pursue' }
const DIRECTIONS: Record<string, number> = { 'north': 0, 'n': 0, 'north-east': 45, 'northeast': 45, 'ne': 45, 'east': 90, 'e': 90, 'south-east': 135, 'southeast': 135, 'se': 135, 'south': 180, 's': 180, 'south-west': 225, 'southwest': 225, 'sw': 225, 'west': 270, 'w': 270, 'north-west': 315, 'northwest': 315, 'nw': 315 }
const clean = (s: unknown) => typeof s === 'string' ? s.trim().toLowerCase().replace(/\s+/g, ' ') : ''
const number = (n: unknown, what: string, low: number, high: number): number | undefined => {
  if (n === undefined || n === null) return
  const v = typeof n === 'number' ? n : typeof n === 'string' ? Number(n.replace(/ ?(m|metres|meters|s|deg|°|%)$/, '')) : Number.NaN
  return Number.isFinite(v) && v >= low && v <= high ? v : wrong(`"${what}" must be a number from ${low} to ${high}`)
}
const list = <T>(v: T | T[] | undefined): T[] => v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]
/** The closest name, for "did you mean" */
function like(word: string, names: readonly string[]) {
  const score = (a: string, b: string) => {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
      let corner = row[0]!
      row[0] = i
      for (let j = 1; j <= b.length; j++) {
        const up = row[j]!
        row[j] = Math.min(up + 1, row[j - 1]! + 1, corner + (a[i - 1] === b[j - 1] ? 0 : 1))
        corner = up
      }
    }
    return row[b.length]!
  }
  const best = names.map(n => [score(word, n.toLowerCase()), n] as const).sort((a, b) => a[0] - b[0])[0]
  return best && best[0] <= Math.max(2, word.length / 2) ? ` Did you mean "${best[1]}"?` : ''
}

export class Desk {
  constructor(readonly war: War, readonly by: Speaker) {}
  private get team() {
    return this.war.teams[this.by.team]!
  }
  get side() {
    return this.team.side
  }
  own() {
    return this.war.of(this.by.team)
  }

  // ——— Who ———

  /** Who was named in the last "to" and is gone */
  private lost: string[] = []
  /** Own units by name ("3/I"), corps ("I", "corps I"), kind ("foot", "guns of II", "all hussars") or "all" */
  who(to: unknown): Unit[] {
    const words = list(to as string | string[]).flatMap(w => typeof w === 'string' ? w.split(/\s*[,;]\s*/) : wrong('"to" must be names, like "3/I", "I", "guns of II" or "all"')).filter(Boolean)
    if (!words.length) wrong('"to" is missing: who gets this order? For example "3/I", "corps II", "guns of I", "all horse"')
    const own = this.own(), found = new Map<number, Unit>(), gone: string[] = this.lost = []
    for (const word of words) {
      const s = clean(word).replace(/^all of /, '').replace(/^(the|all) (?=.)/, '').replace(/^(corps|the) /, '')
      const units = this.pick(s, own)
      // One battery that is gone doesn't stop the rest of the order.
      if (!units.length && this.war.was(this.by.team, s)) {
        gone.push(word)
        continue
      }
      if (!units.length) {
        const names = [...new Set(own.map(u => u.corps)), ...own.map(u => u.name)]
        wrong(`You have no unit or corps "${word}"${['running', 'idle', 'weak'].includes(s) ? ' right now' : ''}.${like(s, names)} Your corps: ${[...new Set(own.map(u => u.corps))].join(', ') || 'none'}`)
      }
      for (const u of units) found.set(u.id, u)
    }
    if (!found.size) wrong(`${gone.join(', ')} ${gone.length > 1 ? 'are' : 'is'} gone: destroyed, merged or given up`)
    const units = [...found.values()], foreign = this.by.corps && units.find(u => !this.by.corps!.includes(u.corps))
    if (foreign) wrong(`Your token only commands corps ${this.by.corps!.join(', ')}; ${foreign.name} is in ${foreign.corps}`)
    return units
  }
  private pick(s: string, own: Unit[]): Unit[] {
    if (s === 'all' || s === 'everybody' || s === 'army') return this.by.corps ? own.filter(u => this.by.corps!.includes(u.corps)) : own
    const exact = own.filter(u => u.name.toLowerCase() === s || this.war.code(u).toLowerCase() === s)
    if (exact.length) return exact
    const corps = own.filter(u => u.corps.toLowerCase() === s.replace(/^corps /, ''))
    if (corps.length) return corps
    const state = new Map<string, (u: Unit) => boolean>([['running', u => u.routing], ['idle', u => !u.task && !u.routing], ['weak', u => !u.routing && (u.men < u.most * 0.5 || this.war.resolve(u) < 40)]]).get(s)
    if (state) return own.filter(u => state(u) && (!this.by.corps || this.by.corps.includes(u.corps)))
    const kind = (k: string) => {
      const arm = ({ foot: 'foot', infantry: 'foot', horse: 'horse', cavalry: 'horse', guns: 'guns', artillery: 'guns', batteries: 'guns' } as Record<string, string>)[k]
      return own.filter(u => arm ? KINDS[u.kind]!.arm === arm : [KINDS[u.kind]!.key, KINDS[u.kind]!.name.toLowerCase(), KINDS[u.kind]!.key + 's', KINDS[u.kind]!.key.replace('battery', 'batteries')].includes(k))
    }
    const part = s.match(/^(.+?) (?:of|in|from) (?:corps )?(.+)$/)
    if (part) return kind(part[1]!).filter(u => u.corps.toLowerCase() === part[2])
    const turned = s.match(/^(\S+) (foot|infantry|horse|cavalry|guns|artillery)$/)
    if (turned) return kind(turned[2]!).filter(u => u.corps.toLowerCase() === turned[1])
    return kind(s).filter(u => !this.by.corps || this.by.corps.includes(u.corps))
  }
  /** Any unit this side may know about: its own by name, others by code */
  known(text: unknown): Unit | undefined {
    const s = clean(text), { war, side } = this
    return war.units.find(u => !u.gone && (u.team === this.by.team ? u.name.toLowerCase() === s || war.code(u).toLowerCase() === s : war.code(u).toLowerCase() === s && (war.side(u) === side || war.visible(u, side) || !!war.ghosts[side as 0 | 1][u.id])))
  }

  // ——— Where ———

  /** A place, in any of the ways people and agents name one */
  spot(at: unknown, what = 'at'): Spot & { mark?: { length: number; face: number } } {
    const { war } = this
    const inside = (x: number, y: number) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x <= war.land.w && y <= war.land.h ? { x, y } : wrong(`"${what}": [${x}, ${y}] is off the map. x runs 0 to ${war.land.w} (west to east), y 0 to ${war.land.h} (north to south)`)
    if (Array.isArray(at)) return inside(Number(at[0]), Number(at[1]))
    if (at && typeof at === 'object') {
      const o = at as Said
      if (o.unit !== undefined) {
        const u = this.known(o.unit) ?? wrong(`"${what}": I don't know unit "${o.unit}"`)
        return { x: number(o.right, 'right', -3000, 3000) ?? 0, y: number(o.ahead, 'ahead', -3000, 3000) ?? 0, unit: this.war.side(u) === this.side ? u.id : undefined, turned: true, ...(this.war.side(u) === this.side ? {} : this.beside(u, Number(o.right ?? 0), Number(o.ahead ?? 0))) }
      }
      return inside(Number(o.x), Number(o.y))
    }
    const s = clean(at)
    if (!s) return wrong(`"${what}" is missing: give a place, like "Ligny", "K7", "pin A", "200 m west of 3/I" or [2450, 1800]`)
    const pair = s.match(/^\[?\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*\]?$/)
    if (pair) return inside(Number(pair[1]), Number(pair[2]))
    const beside = s.match(/^(\d+) ?(?:m|metres|meters)? (.+?) (?:of )?(?:from )?(the )?(\S.*)$/)
    if (beside) {
      for (const [word, degrees] of Object.entries(DIRECTIONS).sort((a, b) => b[0].length - a[0].length)) {
        const m = s.match(new RegExp(`^(\\d+) ?(?:m|metres|meters)? ${word} (?:of|from) (.+)$`))
        if (!m) continue
        const from = this.spot(m[2], what), [fx, fy] = facing(degrees), d = Number(m[1])
        if (from.unit !== undefined && !from.turned) return { ...from, x: from.x + fx * d, y: from.y + fy * d }
        const [x, y] = war.where(from)
        return { x: Math.min(war.land.w, Math.max(0, x + fx * d)), y: Math.min(war.land.h, Math.max(0, y + fy * d)) }
      }
      const m = s.match(/^(\d+) ?(?:m|metres|meters)? (behind|ahead of|in front of|before|left of|right of|to the left of|to the right of) (.+)$/)
      if (m) {
        const d = Number(m[1]), way = m[2]!, right = way.includes('left') ? -d : way.includes('right') ? d : 0, ahead = way === 'behind' ? -d : right ? 0 : d, u = this.known(m[3])
        if (u) return this.war.side(u) === this.side ? { x: right, y: ahead, unit: u.id, turned: true } : this.beside(u, right, ahead)
        // Behind a place is the side of our own headquarters.
        const from = this.spot(m[3], what), [x, y] = war.where(from), { hq } = this.team, far = Math.hypot(x - hq.x, y - hq.y) || 1, fx = (x - hq.x) / far, fy = (y - hq.y) / far
        return { x: Math.min(war.land.w, Math.max(0, x + fx * ahead - fy * right)), y: Math.min(war.land.h, Math.max(0, y + fy * ahead + fx * right)) }
      }
    }
    const middle = s.match(/^(?:between|halfway between) (.+) and (.+)$/)
    if (middle) {
      const [a, b] = [war.where(this.spot(middle[1], what)), war.where(this.spot(middle[2], what))]
      return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }
    }
    if (/^(hq|headquarters|our hq)$/.test(s)) return { x: this.team.hq.x, y: this.team.hq.y }
    const mark = this.team.marks.find(m => m.name.toLowerCase() === s || (s.length === 1 && m.name.toLowerCase().endsWith(' ' + s)))
    if (mark) {
      if (mark.kind === 'route') return { x: mark.x2, y: mark.y2 }
      if (mark.kind !== 'line') return { x: mark.x, y: mark.y }
      const dx = mark.x2 - mark.x, dy = mark.y2 - mark.y, length = Math.hypot(dx, dy) || 1, x = (mark.x + mark.x2) / 2, y = (mark.y + mark.y2) / 2, foe = this.threat(x, y)
      // Face away from our own headquarters, or to the enemy we know of.
      let fx = -dy / length, fy = dx / length
      if (fx * (foe.x - x) + fy * (foe.y - y) < 0) [fx, fy] = [-fx, -fy]
      return { x, y, mark: { length, face: bearing(fx, fy) } }
    }
    const town = this.town(s)
    if (town) return { x: town.x, y: town.y }
    const bridge = war.land.crossings.find(c => c.name === s || c.name === s.replace('the ', ''))
    if (bridge) return { x: bridge.x, y: bridge.y }
    const u = this.known(s)
    if (u) {
      if (war.side(u) === this.side) return { x: 0, y: 0, unit: u.id }
      const [x, y] = this.seenAt(u)
      return { x, y }
    }
    const square = s.match(/^([a-z])([1-9]\d?)(?: (.+))?$/)
    if (square && (!square[3] || DIRECTIONS[square[3]] !== undefined)) {
      const [fx, fy] = square[3] ? facing(DIRECTIONS[square[3]]!) : [0, 0]
      const x = (square[1]!.charCodeAt(0) - 97 + 0.5) * SQUARE, y = (Number(square[2]) - 0.5) * SQUARE
      if (x > war.land.w || y > war.land.h) return wrong(`"${what}": there is no square ${s.split(' ')[0]!.toUpperCase()} on this map. The squares go from A1 to ${squareOf(war.land.w - 1, war.land.h - 1)}`)
      return { x: x + fx * 80, y: y + fy * 80 }
    }
    // "Cav", "guns of I": the middle of them
    const group = this.pick(s.replace(/^(the|all) (?=.)/, '').replace(/^corps /, ''), this.own())
    if (group.length) return { x: group.reduce((a, g) => a + g.x, 0) / group.length, y: group.reduce((a, g) => a + g.y, 0) / group.length }
    const names = [...war.towns.map(t => t.name), ...war.land.crossings.map(c => c.name), ...this.team.marks.map(m => m.name), ...this.own().map(x => x.name)]
    return wrong(`"${what}": I don't know the place "${String(at).slice(0, 60)}".${like(s, names)} A place is a town, a bridge, a mark (${this.team.marks.map(m => m.name).join(', ') || 'none drawn yet'}), a unit, a map square like K7, [x, y], or "200 m west of …", "150 m behind …", "between … and …"`)
  }
  private seenAt(u: Unit): Point {
    const ghost = this.war.ghosts[this.side as 0 | 1][u.id]
    return this.war.visible(u, this.side) || !ghost ? [u.x, u.y] : [ghost.x, ghost.y]
  }
  private beside(u: Unit, right: number, ahead: number): Spot {
    const [x, y] = this.seenAt(u)
    return { x: x - u.fy * right + u.fx * ahead, y: y + u.fx * right + u.fy * ahead }
  }
  private threat(x: number, y: number) {
    const seen = this.war.units.filter(u => !u.gone && this.war.side(u) !== this.side && this.war.visible(u, this.side)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
    return seen && Math.hypot(seen.x - x, seen.y - y) < 2000 ? seen : { x: this.side ? 0 : this.war.land.w, y }
  }
  town(s: unknown): Town | undefined {
    const name = clean(s)
    return this.war.towns.find(t => t.name.toLowerCase() === name)
  }

  // ——— When ———

  when(text: unknown): Cond {
    if (typeof text !== 'string') return wrong('"when" must be a condition in words, like "enemy within 200 m"')
    const cond = readCond(text, { town: name => this.town(name)?.name })
    return typeof cond === 'string' ? wrong(cond) : this.bind(cond)
  }
  /** Names in a condition become ids and places. */
  private bind(c: Cond): Cond {
    if (c.k === 'all' || c.k === 'any') return { k: c.k, of: c.of.map(x => this.bind(x)) }
    if (c.k === 'not') return { k: 'not', of: this.bind(c.of) }
    if (c.k === 'reaches') {
      const [x, y] = this.war.where(this.spot(c.place, 'when'))
      return { ...c, of: c.of && this.ids(c.of), place: `${Math.round(x)},${Math.round(y)}` }
    }
    if (!('of' in c) || !c.of || c.of === 'it' || c.of === 'me') return 'of' in c ? { ...c, of: undefined } as Cond : c
    if (c.k === 'within' || c.k === 'beyond') {
      const unit = this.known(c.of) || this.pick(c.of, this.own()).length
      if (unit) return { ...c, of: this.ids(c.of) }
      const [x, y] = this.war.where(this.spot(c.of, 'when'))
      return { ...c, of: `@${Math.round(x)},${Math.round(y)}` }
    }
    return { ...c, of: this.ids(c.of as string) } as Cond
  }
  private ids(name: string) {
    const own = this.pick(name.replace(/^corps /, ''), this.own()), other = own.length ? own : [this.known(name)].filter(u => !!u)
    return other.length ? '#' + other.map(u => u.id).join(',') : wrong(`"when": I don't know "${name}"`)
  }

  // ——— What ———

  private shape(s: Said): ShapeName | Cut | undefined {
    const v = s.shape
    if (v === undefined) return
    if (typeof v === 'string') return SHAPES.find(n => n === clean(v)) ?? wrong(`I don't know the shape "${v}".${like(clean(v), SHAPES)} Shapes: ${SHAPES.join(', ')}, or numbers: {"files": 180} (men in front), {"ranks": 3}, {"front": 90} (metres), with "gap" (1 shoulder to shoulder, 3 loose) and "square": true`)
    if (!v || typeof v !== 'object') return wrong('"shape" is a name or an object with files, ranks or front')
    const o = v as Said, cut: Cut = {}
    for (const [key, low, high] of [['files', 1, 700], ['ranks', 1, 60], ['front', 4, 600], ['gap', 0.8, 4]] as const) {
      const n = number(o[key], key, low, high)
      if (n !== undefined) cut[key] = n
    }
    if (o.square) cut.square = true
    return cut
  }
  private slots(v: unknown, units: Unit[]): GroupName | Slot[] | undefined {
    if (v === undefined) return
    if (typeof v === 'string') {
      const name = clean(v), known = GROUPS.find(g => g === name)
      if (known) return known
      const saved = (Object.hasOwn(this.team.saved, name) ? this.team.saved[name] : undefined) ?? wrong(`I don't know the formation "${v}".${like(name, [...GROUPS, ...Object.keys(this.team.saved)])} Formations: ${[...GROUPS, ...Object.keys(this.team.saved)].join(', ')}, or your own list of places: [{"unit": "1/I", "right": -100, "ahead": 0, "shape": "line"}, …]`)
      return saved
    }
    if (!Array.isArray(v) || !v.length || v.length > 120) return wrong('"group" is a formation name or a list of 1 to 120 places')
    const made = v.map((p) => {
      const o = (p ?? {}) as Said
      return { unit: o.unit, slot: { x: number(o.right ?? o.x, 'right', -3000, 3000) ?? 0, y: number(o.ahead ?? o.y, 'ahead', -3000, 3000) ?? 0, face: number(o.face, 'face', -180, 360) ?? 0, shape: this.shape(o) as ShapeName | Shape | undefined } }
    })
    return units.map((u, i) => (made.find(m => clean(m.unit) === u.name.toLowerCase()) ?? made.filter(m => m.unit === undefined)[i] ?? made[i] ?? made[made.length - 1]!).slot)
  }
  private fire(v: unknown): Fire | undefined {
    if (v === undefined) return
    if (typeof v === 'string') {
      const s = clean(v), at = s.match(/(\d+) ?m/)
      if (/never|hold|no/.test(s) && !at) return { how: 'never' }
      if (/platoon/.test(s)) return { how: 'platoon', hold: at ? Number(at[1]) : undefined }
      if (/volley|free|at will|within|at/.test(s)) return { how: 'volley', hold: at ? Number(at[1]) : undefined }
      return wrong('"fire": "volley", "platoon", "never", "volley within 60 m", or {"hold": 60, "at": "horse", "target": "Br12", "how": "volley"}')
    }
    const o = v as Said, fire: Fire = { hold: number(o.hold, 'hold', 0, 2000) }
    if (o.at !== undefined) fire.at = (['enemy', 'foot', 'horse', 'guns'] as Who[]).find(w => w === clean(o.at)) ?? wrong('"fire.at": enemy, foot, horse or guns')
    if (o.target !== undefined) fire.target = this.enemy(o.target).id
    if (o.how !== undefined) fire.how = (['volley', 'platoon', 'never'] as const).find(h => h === clean(o.how)) ?? wrong('"fire.how": volley, platoon or never')
    return fire
  }
  private enemy(v: unknown): Unit {
    const u = this.known(v)
    if (u) return u
    return wrong(`You don't know a unit "${v}". Enemies have codes like ${this.war.units.filter(x => !x.gone && this.war.side(x) !== this.side && this.war.visible(x, this.side)).slice(0, 3).map(x => this.war.code(x)).join(', ') || 'Br12, and you see nobody now'}`)
  }

  /** Points on the way: places, or places with something to do there. The route that the player drew counts as all its points. */
  private stops(v: unknown, what: string): Stop[] {
    const single = typeof v === 'string' || (Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number')), all = (single ? [v] : list(v as unknown[])).flatMap((p): Stop[] => {
      const o = p && typeof p === 'object' && !Array.isArray(p) && 'at' in p ? p as Said : undefined, place = o ? o.at : p, drawn = this.drawn(place)
      if (o) {
        const extra = Object.keys(o).filter(k => !['at', 'pace', 'shape', 'wait', 'face'].includes(k))
        if (extra.length) wrong(`"${what}": a point can have "at", "pace", "shape", "wait" (seconds) and "face", not "${extra[0]}"`)
      }
      const more: Omit<Stop, 'at'> = o ? { pace: o.pace === undefined ? undefined : (['slow', 'march', 'quick'] as const).find(n => n === clean(o.pace)) ?? wrong('"pace": slow, march or quick'), shape: this.shape(o), wait: number(o.wait, 'wait', 0, 3600), face: o.face === undefined ? undefined : this.facing(o.face) } : {}
      if (!drawn) {
        const { mark: _, ...at } = this.spot(place, what)
        return [{ at, ...more }]
      }
      return drawn.map(([x, y], i) => ({ at: { x, y }, ...(i === drawn.length - 1 ? more : {}) }))
    })
    return !all.length || all.length > 40 ? wrong(`"${what}" is a list of 1 to 40 places: ["Ligny", "K7", [2450, 1800], {"at": "bridge 1", "pace": "quick", "shape": "column", "wait": 20}]`) : all
  }
  /** The points of a route on the map; with "back" from its end to its beginning */
  private drawn(v: unknown): Point[] | undefined {
    const s = clean(v), back = / (back|backwards|reversed)$/.test(s), name = s.replace(/ (back|backwards|reversed)$/, ''), points = this.team.marks.find(m => m.kind === 'route' && (m.name.toLowerCase() === name || (name.length === 1 && m.name.toLowerCase().endsWith(' ' + name))))?.points
    return back ? points?.toReversed() : points
  }
  private facing(v: unknown): number | Spot {
    const s = clean(v)
    return typeof v === 'number' ? v : Object.hasOwn(DIRECTIONS, s) ? DIRECTIONS[s]! : /^\d+(°| ?deg(rees)?)?$/.test(s) ? Number.parseInt(s) : this.spot(v, 'face')
  }

  /** One order, checked */
  order(s: Said, units: Unit[], depth = 0): Order {
    const word = clean(s.do), verb = (Object.hasOwn(DOES, word) ? word : Object.hasOwn(ALIAS, word) ? ALIAS[word] : undefined) as Verb | undefined
    if (!verb) return wrong(`"do": ${word ? `I don't know "${word}".${like(word, Object.keys(DOES))}` : 'is missing.'} Choose: ${Object.keys(DOES).join(', ')}`)
    const extra = Object.keys(s).filter(k => !KEYS.includes(k))
    if (extra.length) wrong(`I don't know "${extra[0]}" in an order.${like(extra[0]!, KEYS)} Possible: ${KEYS.join(', ')}`)
    const order: Order = { do: verb }
    if (s.target !== undefined) order.target = verb === 'follow' ? this.enemy(s.target).id : this.enemy(s.target).id
    const route = s.path === undefined ? undefined : this.stops(s.path, 'path'), end = route?.at(-1)
    if (route && s.at !== undefined) wrong('Use "path" or "at", not both: the last point of "path" is the goal')
    if (end) {
      order.at = end.at
      order.face = end.face
      order.shape = end.shape
    } else if (s.at !== undefined) {
      const { mark, ...at } = this.spot(s.at)
      order.at = at
      // Along a line that the player drew
      if (mark && s.group === undefined) {
        const n = units.length, wide = mark.length / n
        order.group = units.map((u, i): Slot => ({ x: (i + 0.5) * wide - mark.length / 2, y: 0, face: 0, shape: this.shape(s) as Shape | undefined ?? (KINDS[u.kind]!.arm === 'foot' ? 'line' : undefined) }))
      }
      if (mark) order.face = mark.face
    } else if (['move', 'occupy', 'bombard', 'breach', 'build', 'raze'].includes(verb) && order.target === undefined) wrong(`"${verb}" needs "at" (a place)${verb === 'build' || verb === 'move' || verb === 'occupy' || verb === 'breach' || verb === 'raze' ? '' : ' or "target" (an enemy code)'}`)
    if (verb === 'raze' && units.length && !units.some(u => ['foot', 'work'].includes(KINDS[u.kind]!.arm))) wrong('Only foot and engineers can tear something down')
    if (verb === 'occupy' && !units.some(u => KINDS[u.kind]!.arm !== 'guns')) wrong('Guns can\'t occupy a town: send foot or horse')
    if (verb === 'pursue' && units.some(u => KINDS[u.kind]!.arm !== 'horse')) wrong('Only horse can pursue; leave the others out')
    if (['threaten', 'follow'].includes(verb) && order.target === undefined && !order.at) wrong(`"${verb}" needs "target"`)
    if (s.face !== undefined) order.face = this.facing(s.face)
    order.shape = this.shape(s) ?? order.shape
    order.group ??= this.slots(s.group, units)
    if (s.spacing !== undefined) {
      const o = (typeof s.spacing === 'object' && s.spacing ? s.spacing : { gap: s.spacing }) as Said, space: Spacing = { gap: number(o.gap, 'spacing.gap', 0, 800), depth: number(o.depth, 'spacing.depth', 0, 1500) }
      const shape = this.shape(o)
      if (shape) space.shape = shape as ShapeName
      order.spacing = space
    }
    if (s.pace !== undefined) order.pace = (['slow', 'march', 'quick'] as const).find(p => p === clean(s.pace)) ?? wrong('"pace": slow, march or quick')
    if (s.road !== undefined) order.road = !!s.road
    if (route) order.stops = route.slice(0, -1)
    if (s.via !== undefined) order.stops = [...this.stops(s.via, 'via'), ...order.stops ?? []]
    if (s.loop) {
      if (!order.stops?.length) wrong('"loop" needs a "path" of at least two points')
      order.loop = true
    }
    order.keep = number(s.keep, 'keep', 0, 3000)
    order.fire = this.fire(s.fire)
    if (verb === 'build') {
      order.what = (Object.keys(WORKS) as WorkKey[]).find(k => k === clean(s.what)) ?? wrong(`"what": ${Object.keys(WORKS).join(', ')}`)
      if (!units.some(u => KINDS[u.kind]!.arm === 'work')) wrong('Only engineers can build')
    }
    if (verb === 'corps' || verb === 'signal') {
      const name = typeof s.name === 'string' ? s.name.trim().replace(/_/g, ' ') : '', most = verb === 'signal' ? 20 : 12
      if (!/^[A-Za-z0-9 -]+$/.test(name) || name.length > most) wrong(`"name": 1 to ${most} letters, digits or spaces`)
      if (verb === 'corps' && this.by.corps && !this.by.corps.includes(name)) wrong('Only the chief of staff gives units to another corps')
      order.name = verb === 'signal' ? name.toLowerCase() : name
    }
    if (s.add !== undefined) Object.assign(order, { rules: this.rules(s.add), more: true })
    else if (s.rules !== undefined) order.rules = this.rules(s.rules)
    if (s.then !== undefined) {
      if (depth > 5) wrong('"then" goes too deep: at most 6 steps')
      order.then = list(s.then as Said | Said[]).slice(0, 8).map((t) => {
        const { when, each, ...rest } = t && typeof t === 'object' ? t : wrong('"then" is a list of orders: [{"when": "arrived", "do": "hold"}]')
        if (each && rest.group !== undefined) wrong('"each" and "group" don\'t go together in "then": a formation needs everybody')
        return { when: when === undefined ? undefined : this.when(when), each: each === undefined ? undefined : !!each, order: this.order(rest, units, depth + 1) }
      })
    }
    return order
  }
  rules(v: unknown): Rule[] {
    if (!Array.isArray(v)) return wrong('"rules" is a list: [{"name": "…", "when": "horse within 170 m", "do": "form", "shape": "square", "resume": true}]')
    if (v.length > 12) return wrong('At most 12 standing orders for a unit')
    return (v as Said[]).map((r, i) => {
      const { name, when, resume, wait, ...rest } = r ?? {}
      return { name: typeof name === 'string' ? name.slice(0, 40) : `rule ${i + 1}`, when: this.when(when), order: this.order(rest, []), resume: resume === undefined ? true : !!resume, wait: number(wait, 'wait', 0, 3600) ?? 10 }
    })
  }
  /** In words that give away no names */
  private words(o: Order, when?: string): string {
    const at = o.at ? this.war.where(o.at) : undefined
    return `${when ? 'later: ' : ''}${o.do}${o.what ? ' ' + o.what : ''}${o.stops?.length ? ` by ${o.stops.map(p => squareOf(...this.war.where(p.at))).filter((q, i, all) => q !== all[i - 1]).join(', ')}` : ''}${at ? ` ${['move', 'retreat'].includes(o.do) ? 'to' : 'at'} ${squareOf(...at)}` : ''}${o.loop ? ', round and round' : ''}${typeof o.group === 'string' ? ` in ${o.group}` : ''}${o.then?.length ? `, then ${o.then.map(t => t.order.do).join(', ')}` : ''}`
  }

  // ——— A whole batch ———

  /** Check and, unless `dry`, carry out a list of orders. Orders for units that stand together share one rider. */
  orders(batch: unknown, dry = false): { ok: boolean; answers: Answer[]; riders: number } {
    const items = list(batch as Said | Said[]), answers: Answer[] = [], loads: (Load & { x: number; y: number; n: number; now: boolean })[] = []
    if (!items.length || items.length > 80) return { ok: false, answers: [{ ok: false, text: 'Send 1 to 80 orders at a time, as a list' }], riders: 0 }
    const moved: [Unit, string][] = []
    items.forEach((item, n) => {
      try {
        if (!item || typeof item !== 'object') wrong('An order is an object, like {"to": "I", "do": "move", "at": "Ligny"}')
        answers.push({ ok: true, text: this.one(item, n, loads, dry, moved) })
      } catch (e) {
        // Something nobody thought of: say so, and carry on with the other orders.
        if (!(e instanceof Wrong)) console.warn('Prompt Wars could not read an order:', (e as Error).message)
        answers.push({ ok: false, text: e instanceof Wrong ? e.message : UNREADABLE })
      }
    })
    // A check changes nothing, so everybody goes back to the corps they came from.
    if (dry) for (const [u, corps] of moved.reverse()) u.corps = corps
    // One rider for everybody within 600 m of each other. Who stands near headquarters hears it, and doesn't carry it further for nothing.
    const { hq } = this.team, free = this.team.riders, hears = (l: { x: number; y: number }) => Math.hypot(l.x - hq.x, l.y - hq.y) < VOICE
    const trips: (typeof loads)[] = []
    for (const load of loads) {
      const trip = load.now ? undefined : trips.find(t => !t[0]!.now && hears(t[0]!) === hears(load) && Math.hypot(t[0]!.x - load.x, t[0]!.y - load.y) < 600)
      if (trip) trip.push(load)
      else trips.push([load])
    }
    let riders = 0
    for (const trip of trips) {
      const far = Math.hypot(trip[0]!.x - hq.x, trip[0]!.y - hq.y), near = trip[0]!.now || hears(trip[0]!)
      if (!near) riders++
      const sent = dry ? (near ? { seconds: 0 } : riders > free ? 'no riders' as const : { seconds: Math.ceil(far / this.war.ride(this.by.team)) }) : this.war.send(this.by.team, trip.map(({ units, parcel }) => ({ units, parcel })), near)
      for (const { n } of trip) {
        const a = answers[n]!
        if (sent === 'no riders') Object.assign(a, { ok: false, text: `NOT SENT, no rider is free (all ${free ? 'will be used by earlier orders' : 'are on the road'}). They come back by themselves: wait, move headquarters closer (within ${VOICE} m orders need no rider), or put orders for units that stand together in one batch. ${a.text}` })
        else a.text += near ? (trip[0]!.now ? '' : ' | heard at once') : ` | rider arrives in ${sent.seconds} s`
      }
    }
    return { ok: answers.every(a => a.ok), answers, riders }
  }

  private one(s: Said, n: number, loads: (Load & { x: number; y: number; n: number; now: boolean })[], dry: boolean, moved: [Unit, string][]): string {
    const { war, team } = this
    if (s.town !== undefined) return this.townwork(s, dry)
    if (s.hq !== undefined) {
      if (this.by.corps) wrong('Only the chief of staff moves headquarters')
      const [x, y] = war.where(this.spot(s.hq, 'hq'))
      if (!dry) team.hq.goal = [x, y]
      const far = Math.hypot(x - team.hq.x, y - team.hq.y)
      return `Headquarters rides to ${squareOf(x, y)}, there in ${Math.ceil(far / 14)} s`
    }
    if (s.save !== undefined) {
      const name = clean(s.save)
      if (!/^[a-z0-9 -]{1,24}$/.test(name) || (GROUPS as readonly string[]).includes(name)) wrong('"save": a new name of 1 to 24 letters, digits or spaces')
      if (Object.keys(team.saved).length >= 40) wrong('You have 40 formations already')
      const slots = Array.isArray(s.group) ? (s.group as Said[]).slice(0, 120).map((_, i, all) => (this.slots(all, all.map(() => ({ name: '' } as Unit))) as Slot[])[i]!) : wrong('"group": a list of places, like [{"right": -100, "ahead": 0, "shape": "line"}, …]')
      if (!dry) team.saved[name] = slots
      return `Saved the formation "${name}" with ${slots.length} places. Use it with "group": "${name}"`
    }
    if (s.doctrine !== undefined) {
      if (this.by.corps) wrong('Only the chief of staff sets the standing orders of new units')
      const rules = s.doctrine === 'default' ? undefined : this.rules(s.doctrine)
      if (!dry) team.rules = rules
      return `Every unit raised from now on gets ${rules ? `these ${rules.length} standing orders` : 'the usual standing orders'}. Send {"to": "all", "rules": […]} for the units you have`
    }
    const units = this.who(s.to), ids = units.map(u => u.id), x = units.reduce((a, u) => a + u.x, 0) / units.length, y = units.reduce((a, u) => a + u.y, 0) / units.length
    const missing = this.lost.length ? ` | ${this.lost.slice(0, 6).join(', ')} ${this.lost.length > 1 ? 'are' : 'is'} gone, the others do it` : ''
    const names = this.called(units)
    const { to: _, when, each, ...rest } = s
    const add = (parcel: Parcel, now = false) => loads.push({ units: ids, parcel, x, y, n, now })
    if (s.do === undefined && (s.rules !== undefined || s.add !== undefined)) {
      const more = s.add !== undefined, rules = this.rules(more ? s.add : s.rules)
      add({ kind: 'rules', rules, more, text: 'standing orders' })
      const lost = more ? [] : [...new Set(units.flatMap(u => u.rules.map(r => r.name)))].filter(r => !rules.some(n => n.name === r))
      return `${names}: ${rules.length} standing order${rules.length === 1 ? '' : 's'} ${more ? 'added in front of what they have' : ''}(${rules.map(r => r.name).join(', ')})${lost.length ? `. This replaces: ${lost.slice(0, 5).join(', ')}. Use "add" to keep them` : ''}${others(units, rules)}`
    }
    if (s.do === undefined && s.cancel !== undefined) {
      const gone = war.plans.filter(p => p.team === this.by.team && p.units.some(id => ids.includes(id))).length
      if (!dry) war.plans = war.plans.filter(p => p.team !== this.by.team || !p.units.some(id => ids.includes(id)))
      return `${names}: ${gone} waiting plans cancelled`
    }
    const order = this.order(rest, units)
    if (when !== undefined) {
      add({ kind: 'plan', order, when: this.when(when), each: !!each, text: this.words(order, String(when)) }, order.do === 'signal')
      return `${names}: when ${String(when).slice(0, 120)} → ${this.words(order)}${missing}`
    }
    if (order.do === 'corps') {
      // Paperwork is done at once, so the next order in the same batch can already speak to the new corps.
      if (dry) {
        for (const u of units) {
          moved.push([u, u.corps])
          u.corps = order.name!
        }
      } else war.apply(ids, order)
      return `${names}: now in corps ${order.name}`
    }
    add({ kind: 'order', order, text: this.words(order) }, order.do === 'signal')
    return `${names}: ${this.words(order)}${this.forecast(units, order)}${others(units, order.rules)}${missing}`
  }

  /** "Corps I" when everybody of it goes, names when they are few */
  private called(units: Unit[]) {
    if (units.length <= 4) return units.map(u => u.name).join(', ')
    const corps = [...new Set(units.map(u => u.corps))], whole = corps.every(c => c !== 'R' && this.war.of(this.by.team).filter(u => u.corps === c).length === units.filter(u => u.corps === c).length)
    return `${whole ? `Corps ${corps.join(', ')}` : `From ${corps.join(', ')}`}, ${units.length} units`
  }

  /** How far, how long, and what could go wrong on the way; only from what this side knows. */
  private forecast(units: Unit[], order: Order): string {
    const { war } = this, notes: string[] = [], lead = units[0]!
    const foe = order.target === undefined ? undefined : war.unit(order.target), goal: Point | undefined = order.at ? war.where(order.at) : foe ? this.seenAt(foe) : undefined
    const running = units.filter(u => u.routing)
    if (running.length) notes.push(`${running.length > 3 ? `${running.length} of them` : running.map(u => u.name).join(', ')} ${running.length > 1 ? 'are' : 'is'} running and won't listen until rallied`)
    if (!goal || ['form', 'halt', 'corps', 'signal', 'merge', 'follow'].includes(order.do)) return notes.length ? ` | ${notes.join('; ')}` : ''
    const slow = [...units].sort((a, b) => KINDS[a.kind]!.speed - KINDS[b.kind]!.speed)[0]!, shells = (order.do === 'bombard' || order.do === 'breach') && KINDS[slow.kind]!.arm === 'guns', reach = (u: Unit) => KINDS[u.kind]!.range * (order.do === 'breach' ? BREACH : 0.85), end = shells ? war.battery(slow, goal, reach(slow), curved(slow)) : goal, path = war.route([slow.x, slow.y], end, order.stops?.map(v => war.where(v.at)) ?? [], order.road)
    let far = 0, at: Point = [slow.x, slow.y]
    const risks = new Set<string>()
    const enemies = war.units.filter(u => !u.gone && !u.routing && war.side(u) !== this.side && war.visible(u, this.side))
    for (const p of path) {
      const d = Math.hypot(p[0] - at[0], p[1] - at[1])
      for (let m = 0; m < d; m += 100) {
        const x = at[0] + (p[0] - at[0]) * m / d, y = at[1] + (p[1] - at[1]) * m / d
        for (const e of enemies) if (KINDS[e.kind]!.arm === 'guns' && Math.hypot(e.x - x, e.y - y) < KINDS[e.kind]!.range * 0.9) risks.add(`${war.code(e)} (guns) can fire on ${squareOf(x, y)}`)
      }
      far += d
      at = p
    }
    const speed = KINDS[slow.kind]!.speed * (KINDS[slow.kind]!.arm === 'foot' ? (far > 500 ? 1.5 : 1.1) : 1) * (order.road ? 1.2 : 1) * (order.pace === 'quick' ? 1.3 : order.pace === 'slow' ? 0.6 : 1) * (war.has(this.by.team, 'logistics') ? 1.15 : 1)
    const straight = Math.hypot(end[0] - slow.x, end[1] - slow.y), crosses = war.land.bank(slow.x, slow.y) !== war.land.bank(...end)
    notes.unshift(`${shells ? (far < 20 ? 'in range already, ' : `fires from ${squareOf(...end)}, `) : ''}${Math.round(far)} m, about ${Math.ceil(far / speed / 10) * 10} s${units.length > 1 && KINDS[slow.kind]!.speed < KINDS[lead.kind]!.speed ? ` (${slow.name} is the slowest)` : ''}`)
    if (crosses) {
      const over = war.bridges().map(c => ({ c, d: Math.min(...path.map(p => Math.hypot(p[0] - c.x, p[1] - c.y))) })).sort((a, b) => a.d - b.d)[0]
      notes.push(`crosses the river${over && over.d < 200 ? ` at ${'name' in over.c ? over.c.name : 'your bridge'}` : ''}`)
    }
    if (order.road || (far > straight * 1.3 && far > 800)) {
      const by: string[] = []
      for (const [x, y] of path.slice(0, -1)) {
        const near = war.towns.find(t => Math.hypot(t.x - x, t.y - y) < 220), name = near?.name ?? squareOf(x, y)
        if (!by.includes(name)) by.push(name)
      }
      if (by.length) notes.push(`way: ${(by.length > 9 ? by.filter((n, i) => i % Math.ceil(by.length / 9) === 0 || n.length > 3) : by).join(', ')}${far > straight * 1.3 ? ` (${Math.round(straight)} m as the crow flies)` : ''}`)
      else if (order.road) notes.push('no road is quicker, so straight on')
    }
    if (order.do === 'bombard' || order.do === 'breach') {
      // What will be in the way of each battery, as everybody stands now
      const friends = new Set<string>(), hidden: string[] = []
      for (const u of units) {
        if (KINDS[u.kind]!.arm !== 'guns' || curved(u)) continue
        const [x, y] = war.battery(u, goal, reach(u)), wall = war.masked({ id: u.id, team: u.team, x, y }, { x: goal[0], y: goal[1] })
        if (wall === 'a hill') hidden.push(u.name)
        else if (wall) friends.add(wall)
      }
      if (friends.size) notes.push(`IN THE LINE OF FIRE: ${[...friends].slice(0, 5).join(', ')}. Guns don't shoot through friends: put them in a gap, on a wing or in front`)
      if (hidden.length) notes.push(`a hill hides it from ${hidden.slice(0, 5).join(', ')}: choose another place, or use howitzers`)
    }
    const climb = war.land.high(...end) - war.land.high(slow.x, slow.y)
    if (climb > 15) notes.push(`${Math.round(climb)} m uphill`)
    const there = enemies.filter(e => Math.hypot(e.x - goal[0], e.y - goal[1]) < 450)
    if (there.length) notes.push(`${there.length} known ${there.length > 1 ? 'enemies' : 'enemy'} there: ${there.slice(0, 5).map(e => war.code(e)).join(', ')}`)
    const town = war.towns.find(t => Math.hypot(t.x - goal[0], t.y - goal[1]) < 200)
    if (town && town.walls > 0 && war.side(town) !== this.side && order.do !== 'breach') notes.push(`${town.name} has walls${war.sees(this.side, town.x, town.y) ? ` (${Math.round(town.walls)} points left)` : ''}: nobody gets in before they are breached ("do": "breach" with guns)`)
    if (order.do === 'breach' && town && town.walls > 0 && war.sees(this.side, town.x, town.y)) notes.push(`its walls have ${Math.round(town.walls)} points left`)
    notes.push(...[...risks].slice(0, 3))
    if (order.do === 'build') {
      const { gold } = WORKS[order.what!], { store } = this.team
      notes.push(`costs ${gold} gold when they begin${store.gold < gold ? `; you have ${Math.floor(store.gold)}, so they may have to wait there for the money` : ''}`)
    }
    const square = order.do === 'charge' || order.do === 'attack' ? (foe?.square && war.visible(foe, this.side) ? foe : there.find(e => e.square)) : undefined
    if (square && units.some(u => KINDS[u.kind]!.arm === 'horse')) notes.push(`${war.code(square)} stands in square: horse breaks itself on it. Shoot at it first, or "threaten" it`)
    const weak = units.filter(u => war.resolve(u) < 40 && !u.routing)
    if (weak.length && ['attack', 'assault', 'charge', 'occupy'].includes(order.do)) notes.push(`low resolve: ${weak.slice(0, 4).map(u => `${u.name} ${war.resolve(u)}`).join(', ')}`)
    return ` | ${notes.join('; ')}`
  }

  private townwork(s: Said, dry: boolean): string {
    const { war } = this, town = this.town(s.town) ?? wrong(`There is no town "${s.town}".${like(clean(s.town), war.towns.map(t => t.name))}`)
    if (this.by.corps) wrong('Only the chief of staff gives orders to towns')
    if (town.team !== this.by.team) wrong(`${town.name} is not yours`)
    const corps = typeof s.corps === 'string' ? (/^[A-Za-z0-9 -]{1,12}$/.test(s.corps.trim()) ? s.corps.trim() : wrong('"corps": 1 to 12 letters or digits')) : 'R'
    const rally = s.rally === undefined ? undefined : this.spot(s.rally, 'rally')
    // What the units need is built first.
    const jobs: Chore[] = s.grow ? [{ grow: true }] : []
    for (const b of list(s.build)) jobs.push({ building: (Object.keys(BUILDINGS) as BuildingKey[]).find(k => k === clean(b)) ?? wrong(`"build": ${Object.keys(BUILDINGS).join(', ')} (redoubts and bridges are built by engineers: {"to": "Eng1/I", "do": "build", "what": "redoubt", "at": …})`) })
    for (const r of list(s.research)) jobs.push({ tech: (Object.keys(TECHS) as TechKey[]).find(t => t === clean(r)) ?? wrong(`"research": ${Object.keys(TECHS).join(', ')}`) })
    if (s.train !== undefined) {
      // "line", ["line", "line", "guard"] and {"line": 2, "guard": 1} all work.
      const asked: [unknown, unknown][] = typeof s.train === 'object' && s.train !== null && !Array.isArray(s.train) ? Object.entries(s.train) : list(s.train).map(k => [k, s.count])
      for (const [name, n] of asked) {
        const word = clean(name), kind = KINDS.findIndex(k => [k.key, k.name.toLowerCase(), k.key + 's', k.key.replace(/s$/, ''), k.name.toLowerCase().replace(/s$/, ''), k.key.replace(' battery', '')].includes(word)), count = number(n, 'count', 1, 8) ?? 1
        if (kind < 0) wrong(`"train": I don't know "${name}".${like(word, KINDS.map(k => k.key))} Choose: ${KINDS.map(k => k.key).join(', ')}`)
        for (let i = 0; i < count; i++) jobs.push({ kind })
      }
      if (jobs.length > 16) wrong('At most 16 units in one order')
    }
    if (s.cancel !== undefined) {
      const word = typeof s.cancel === 'string' ? clean(s.cancel) : '', gone = town.jobs.filter(j => !word || [j.what.toLowerCase(), j.building, j.tech, j.grow ? 'grow' : '', j.kind === undefined ? '' : KINDS[j.kind]!.key].includes(word))
      if (!gone.length) return wrong(word ? `${town.name} has no job "${word}". Its jobs: ${town.jobs.map(j => j.what).join(', ') || 'none'}` : `${town.name} has no jobs`)
      if (!dry) {
        for (const j of gone) this.refund(j)
        town.jobs = town.jobs.filter(j => !gone.includes(j))
      }
      return `${town.name}: stopped ${gone.map(j => j.what).join(', ')}, and what wasn't used comes back`
    }
    const deals: string[] = []
    for (const way of ['sell', 'buy'] as const) {
      if (s[way] === undefined) continue
      if (town.trade !== 'market') wrong(`${town.name} has no market. Markets: ${war.towns.filter(t => t.trade === 'market').map(t => t.name).join(', ')}`)
      const goods = s[way] && typeof s[way] === 'object' ? Object.entries(s[way] as Said) : wrong(`"${way}": {"horses": 300, "powder": 100}`), { store } = this.team
      for (const [what, n] of goods) {
        if (what !== 'horses' && what !== 'powder') wrong(`"${way}": horses and powder, nothing else`)
        const key = what as 'horses' | 'powder', many = number(n, way, 1, 20000)!, gold = Math.round(many * (way === 'sell' ? SELL : BUY))
        if (way === 'buy' && store[key] + many > 20000) wrong(`The store has room for ${Math.floor(20000 - store[key])} more ${key}`)
        if (way === 'sell' ? store[key] < many : store.gold < gold) wrong(way === 'sell' ? `You have ${Math.floor(store[key])} ${key}` : `${many} ${key} cost ${gold} gold; you have ${Math.floor(store.gold)}`)
        if (!dry) {
          store[key] += way === 'sell' ? -many : many
          store.gold += way === 'sell' ? gold : -gold
        }
        deals.push(`${way === 'sell' ? 'sold' : 'bought'} ${many} ${key} for ${gold} gold`)
      }
    }
    if (deals.length && !jobs.length) return `${town.name}: ${deals.join(', ')}`
    if (!jobs.length) wrong('A town order needs "train" (with "count", "corps", "rally"), "build", "research", "grow": true or "cancel": true')
    if (dry) {
      const levels = war.levels(this.by.team), grown = jobs.filter(j => j.grow).length, more = limit(levels + grown, war.teams.length, war.size) - limit(levels, war.teams.length, war.size)
      return `${town.name}: would start ${jobs.length} job${jobs.length > 1 ? 's' : ''}${grown ? `, room for ${more} more unit${more === 1 ? '' : 's'} after growing` : ''}`
    }
    let done = 0
    for (const job of jobs) {
      const no = war.work(this.by.team, town, job, corps, rally, true, !!s.repeat && job.kind !== undefined)
      if (no) return done ? `${town.name}: ONLY ${done} of ${jobs.length} taken on. Not the rest: ${no}` : wrong(no)
      done++
    }
    return `${town.name}: ${town.jobs.slice(-done).map(j => jobLine(war, town, j)).join(', ')}${s.repeat ? '. Repeats until you cancel it' : ''}`
  }
  private refund(j: Job) {
    const { store } = this.team
    for (const [k, n] of Object.entries(j.paid ?? {}) as [keyof Cost, number][]) store[k] += n * j.left / j.time
  }

  /** Numbers on both sides of a place, from what this side knows */
  estimate(at: unknown, radius: unknown = 900): Answer {
    try {
      if (typeof radius === 'string' && !/^\d+ ?m?$/.test(radius.trim())) return { ok: true, text: this.duel(at, radius) }
      const { war } = this, spot = this.spot(at), [x, y] = war.where(spot), m = number(radius, 'radius', 100, 3000) ?? 900
      const close = (u: { x: number; y: number }) => Math.hypot(u.x - x, u.y - y) < m
      const ours = war.units.filter(u => !u.gone && war.side(u) === this.side && close(u)), seen = war.units.filter(u => !u.gone && war.side(u) !== this.side && war.visible(u, this.side) && close(u))
      const ghosts = Object.entries(war.ghosts[this.side as 0 | 1]).filter(([id, g]) => close(g) && war.unit(Number(id)) && !war.visible(war.unit(Number(id))!, this.side))
      // Whoever was there a moment ago still counts: a wood or a hill hides them, it doesn't make them go away.
      const late = ghosts.filter(([, g]) => war.tick - g.tick < 180 * RATE).map(([id, g]) => ({ ...war.unit(Number(id))!, men: g.men, nerve: 90, square: false, routing: false }))
      const a = this.worth(ours), b = this.worth([...seen, ...late])
      const ground = war.land.ground(x, y), high = war.land.high(x, y), around = Math.max(...[0, 45, 90, 135, 180, 225, 270, 315].map((d) => {
        const [fx, fy] = facing(d)
        return war.land.high(x + fx * 250, y + fy * 250)
      }))
      return { ok: true, text: [`Within ${m} m of ${squareOf(x, y)} [${Math.round(x)}, ${Math.round(y)}]:`, `Ours:  ${this.count(ours, true)}`, `Theirs, seen now: ${this.count(seen, false)}`, ghosts.length ? `Theirs, seen earlier: ${ghosts.length} units, about ${ghosts.reduce((s, [, g]) => s + g.men, 0)} men; last ${Math.round((war.tick - Math.max(...ghosts.map(([, g]) => g.tick))) / RATE)} s ago` : '',
        `Odds in an open fight: ${!b ? (seen.length ? 'none needed, all of them are running' : 'nobody in sight to fight') : `${(a / b).toFixed(1)} to 1 for us`}${late.length ? `, counting the ${late.length} seen in the last 3 minutes` : ''}${b ? ' (the one who attacks needs about 1.5; a square, a redoubt, a town or a hill makes the defender stronger)' : ''}`,
        `Ground: ${['open', 'wood: slow, hides, no horse', 'river', 'town: cover'][ground]}, height ${Math.round(high)} m${high > around + 4 ? ', higher than everything around it' : high < around - 8 ? `, there is higher ground nearby (${Math.round(around)} m)` : ''}`].filter(Boolean).join('\n') }
    } catch (e) {
      if (e instanceof Wrong) return { ok: false, text: e.message }
      throw e
    }
  }
  /** These of ours against those of theirs, or whoever of them is at a place */
  private duel(who: unknown, against: string): string {
    const { war } = this, ours = this.who(who), named = against.split(/\s*[,;]\s*/).map(w => this.known(w)), enemies = war.units.filter(u => !u.gone && war.side(u) !== this.side && (war.visible(u, this.side) || !!war.ghosts[this.side as 0 | 1][u.id]))
    const lost = against.split(/\s*[,;]\s*/).find((w, i) => !named[i] && /^[a-z]{2}\d+$/i.test(w))
    if (lost) wrong(`I know of no enemy "${lost}". Codes are in the report "enemy"`)
    const spot = named.every(u => u) ? undefined : war.where(this.spot(against, 'against')), theirs = (spot ? enemies.filter(u => Math.hypot(this.seenAt(u)[0] - spot[0], this.seenAt(u)[1] - spot[1]) < 450) : named as Unit[]).filter(u => war.side(u) !== this.side)
    if (!theirs.length) return wrong(`I know of no enemy at "${against}"`)
    const old = theirs.filter(u => !war.visible(u, this.side)), ghosts = war.ghosts[this.side as 0 | 1], there = theirs.map(u => this.seenAt(u)), tx = there.reduce((s, p) => s + p[0], 0) / there.length, ty = there.reduce((s, p) => s + p[1], 0) / there.length
    const x = ours.reduce((s, u) => s + u.x, 0) / ours.length, y = ours.reduce((s, u) => s + u.y, 0) / ours.length, climb = Math.round(war.land.high(tx, ty) - war.land.high(x, y)), a = this.worth(ours), known = theirs.map(u => war.visible(u, this.side) ? u : { ...u, men: ghosts[u.id]!.men, nerve: 90, square: false, routing: false }), b = this.worth(known)
    return [`Ours:   ${this.count(ours, true)}`, `Theirs: ${this.count(known, false)}${old.length ? ` (${old.length} out of sight now)` : ''}: ${theirs.slice(0, 10).map(u => `${war.code(u)} ${KINDS[u.kind]!.key}`).join(', ')}`, `Odds in an open fight: ${b ? (a / b).toFixed(1) : 'many'} to 1 for us. ${Math.round(Math.hypot(tx - x, ty - y))} m apart${Math.abs(climb) > 8 ? `, they stand ${Math.abs(climb)} m ${climb > 0 ? 'higher' : 'lower'}` : ''}${war.land.bank(x, y) !== war.land.bank(tx, ty) ? ', over the river' : ''}`, known.some(u => u.square) && ours.some(u => KINDS[u.kind]!.arm === 'horse') ? 'They have squares: horse can\'t break those, guns can' : ''].filter(Boolean).join('\n')
  }
  private count(us: Unit[], mine: boolean) {
    const arms = (['foot', 'horse', 'guns'] as const).map(a => us.filter(u => KINDS[u.kind]!.arm === a || (a === 'foot' && KINDS[u.kind]!.arm === 'work'))), men = us.reduce((s, u) => s + u.men, 0)
    return `${us.length} unit${us.length === 1 ? '' : 's'}, ${mine ? Math.round(men) : 'about ' + Math.round(men / 100) * 100} men (${arms.map((a, i) => a.length ? `${a.length} ${['foot', 'horse', 'guns'][i]}` : '').filter(Boolean).join(', ') || 'nobody'})${us.length ? `, resolve ${Math.round(us.reduce((s, u) => s + this.war.resolve(u), 0) / us.length)}` : ''}`
  }
  private worth(us: Unit[]) {
    return us.filter(u => !u.routing).reduce((s, u) => s + u.men / KINDS[u.kind]!.men * (KINDS[u.kind]!.cost.gold + 120) * (0.3 + 0.7 * this.war.resolve(u) / 100) * (1 - u.tired / 300), 0)
  }
  /** Try something that may be wrong, and get the words of the mistake. */
  try<T>(get: () => T): T | string {
    try {
      return get()
    } catch (e) {
      if (e instanceof Wrong) return e.message
      throw e
    }
  }
}
/** A word about those who don't get a standing order that is only for infantry */
function others(units: Unit[], rules: Rule[] = []) {
  const out = units.filter(u => rules.some(r => !fits(u, r)))
  return out.length ? `. Only foot forms square, so ${out.length > 4 ? `${out.length} units of horse, guns or engineers` : out.map(u => u.name).join(', ')} ${out.length > 1 ? 'leave' : 'leaves'} that one out` : ''
}
const KEYS = ['do', 'at', 'target', 'face', 'shape', 'group', 'spacing', 'pace', 'road', 'path', 'loop', 'via', 'keep', 'fire', 'what', 'name', 'then', 'rules', 'add', 'when', 'each', 'to']
