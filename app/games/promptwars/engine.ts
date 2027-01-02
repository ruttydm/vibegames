import { arrange, gunsOf, looseness, ranksOf, shapeOf, sizeOf, type GroupName, type Shape, type ShapeName, type Slot, type Spacing } from './formations'
import { dice, Land, STREET, squareOf, WATER, WOOD, type Point } from './land'
import {
  BREACH, BUILDINGS, CANISTER, DEPOT, ENGINEERS, FREE, GUARD, growth, HEAVY_GUNS, HOWITZERS, INCOME, KINDS, LANCERS, LEVELS, LIGHT, limit, RATE, RIDE, RIDERS, ROCKETS, SIDES, SIEGE, SIZES, tallest, TEAMS, TECHS, TOWN, VOICE, WAGE, WORKS,
  type BuildingKey, type Cost, type Size, type TechKey, type Trade, type WorkKey
} from './rules'
import type { Cond, Leaf, Who } from './when'

export type Verb = 'move' | 'attack' | 'assault' | 'charge' | 'occupy' | 'pursue' | 'hold' | 'retreat' | 'threaten' | 'bombard' | 'follow' | 'skirmish' | 'build' | 'breach' | 'raze' | 'rest' | 'halt' | 'form' | 'merge' | 'corps' | 'signal'
/** A place that may move: a fixed point, or metres beside a unit */
export interface Spot { x: number; y: number; unit?: number; /** `x` is right of the unit and `y` ahead of it */ turned?: boolean }
export interface Fire { /** Don't shoot before the enemy is this close */ hold?: number; at?: Who; /** Keep this target while it is in range */ target?: number; how?: 'volley' | 'platoon' | 'never' }
/** A shape by its numbers: the men in front, or the ranks, or the front in metres */
export interface Cut extends Partial<Shape> { ranks?: number; front?: number }
export interface Order {
  do: Verb
  at?: Spot
  target?: number
  /** Degrees, 0 is north, or where to look */
  face?: number | Spot
  shape?: ShapeName | Cut
  group?: GroupName | Slot[]
  spacing?: Spacing
  pace?: 'slow' | 'march' | 'quick'
  road?: boolean
  /** Points on the way, in order */
  stops?: Stop[]
  /** Go round the stops and the goal for ever */
  loop?: boolean
  keep?: number
  fire?: Fire
  what?: WorkKey
  name?: string
  /** What comes next, when this is done or when its own condition is true */
  then?: { when?: Cond; /** Every unit for itself */ each?: boolean; order: Order }[]
  /** Give these standing orders along with it */
  rules?: Rule[]
  /** They come on top of the standing orders a unit has */
  more?: boolean
}
const PACES = { slow: 0.6, march: 1, quick: 1.3 }
/** A point on the way, and what changes there */
export interface Stop { at: Spot; pace?: Order['pace']; shape?: ShapeName | Cut; /** Seconds to stand there */ wait?: number; face?: number | Spot }
export interface Rule { name: string; when: Cond; order: Order; /** Go on with the earlier order when it is over */ resume: boolean; /** Seconds before it may happen again */ wait: number }
export interface Plan { id: number; team: number; units: number[]; when: Cond; order: Order; born: number; /** All of them, or each for itself */ each: boolean; label: string }
/** Orders for some units; one rider can carry several. */
export interface Load { units: number[]; parcel: Parcel }
export interface Rider { id: number; team: number; x: number; y: number; units: number[]; to: Point; loads: Load[]; label: string; back: boolean }
export interface Parcel { kind: 'order' | 'plan' | 'rules'; order?: Order; when?: Cond; each?: boolean; rules?: Rule[]; /** Keep the others too */ more?: boolean; /** What it says, in words that the enemy may read when he catches the rider */ text: string }
export interface Task { do: Verb; x: number; y: number; fx: number; fy: number; path: Point[]; target: number; keep: number; pace: number; work?: number; since: number; near?: boolean; stops?: Halt[]; /** All the stops of a patrol, to begin again */ round?: Halt[]; /** Stands at a stop until this tick */ pause?: number; /** Guns: a place from where no hill is in the way */ spot?: Point; /** The order said in what shape, so officers don't change it */ shaped?: boolean }
interface Halt { x: number; y: number; pace?: number; shape?: ShapeName | Cut; wait?: number; fx?: number; fy?: number }

export interface Unit {
  id: number
  team: number
  name: string
  kind: number
  corps: string
  x: number
  y: number
  fx: number
  fy: number
  men: number
  most: number
  nerve: number
  tired: number
  powder: number
  files: number
  square: boolean
  gap: number
  /** In tents, scattered around a fire */
  camp: boolean
  /** Ticks until it stands in its new shape */
  morph: number
  task: Task | null
  fire: Fire
  rules: Rule[]
  ruled: number[]
  /** Where its officers want it to look, evened out, and whether it is turning there */
  want?: Point
  wheels?: boolean
  /** To the right, and until when it doesn't turn back */
  right?: boolean
  still?: number
  /** On its way to the place beside whom it follows */
  going?: boolean
  /** When it got its standing orders */
  given?: number
  before: { task: Task | null; files: number; square: boolean; gap: number; ranks?: number; rule: number; calm: number } | null
  load: number
  melee: number
  shot: number
  flanked: number
  routing: boolean
  /** Running since this tick */
  ran?: number
  rallied: number
  speed: number
  xp: number
  /** Whom it shot at last, and when */
  aim?: { id: number; tick: number }
  /** Guns: whom they can hit from here, or what is in the way: a hill, nobody in range, or the name of a unit of ours */
  laid?: { id: number; why?: string; tick: number }
  seen: number
  gone: boolean
}
/** A square is only for infantry, so nobody else gets a standing order for it. */
export const fits = (u: Unit, { order }: Rule) => armOf(u) === 'foot' || !(order.do === 'form' && order.shape === 'square')
/** Something a town can do */
export interface Chore { kind?: number; building?: BuildingKey; grow?: boolean; tech?: TechKey }
/** `paid` is there from the moment the work begins; `again` starts it over and over. */
export interface Job extends Chore { what: string; left: number; time: number; corps?: string; rally?: Spot; team: number; n: number; paid?: Partial<Cost>; again?: boolean }
export interface Town {
  name: string
  x: number
  y: number
  trade: Trade
  level: number
  team: number
  was: number
  /** Seconds that somebody else has held it, and who */
  taking: number
  taker: number
  /** True while both sides fight inside the town */
  contested?: boolean
  /** Midpoint flag-lowering alert already sent for this capture */
  halfTold?: boolean
  walls: number
  buildings: Record<BuildingKey, number>
  jobs: Job[]
  alarm: number
  /** Men who can still be called up here; they grow back slowly */
  people: number
}
export interface Work { id: number; team: number; kind: WorkKey; x: number; y: number; fx: number; fy: number; built: number; hp: number; /** Gold to pay before the first spade goes in */ owed?: number }
/** A pencil mark on the map: a pin, a line or an area */
export interface Mark { name: string; kind: 'pin' | 'line' | 'area' | 'route'; x: number; y: number; /** The other end of a line, or a point on the edge of an area */ x2: number; y2: number; /** Every point of a route, first to last */ points?: Point[] }
export interface Mind { next: number; /** The town that all corps go for together */ main?: { goal: number; strike: boolean; since: number }; corps: Record<string, { goal: number; state: 'gather' | 'march' | 'fight' | 'rest'; since: number }> }
export interface Team {
  name: string
  side: number
  computer: boolean
  store: Cost
  techs: TechKey[]
  hq: { x: number; y: number; goal: Point | null; hidden: number; /** Overrun at this tick: the staff gets away and isn't caught again at once */ fled?: number }
  riders: number
  /** When each lost rider is replaced */
  late: number[]
  signals: Record<string, number>
  lost: number
  killed: number
  /** By corps: men lost and killed in about the last minute */
  bled: Record<string, [number, number]>
  /** The war chest is empty and the army isn't paid */
  unpaid: boolean
  /** Its player laid down the arms */
  yielded?: boolean
  raised: number
  out: boolean
  numbers: Record<string, number>
  /** Standing orders for everybody who is raised from now on */
  rules?: Rule[]
  /** Formations the agent made and named */
  saved: Record<string, Slot[]>
  /** What the player drew on the map */
  marks: Mark[]
  /** What a computer general remembers */
  mind?: Mind
}
/** Something that happened, and who may know. `drama` is how good a story it makes. */
export interface News { n: number; tick: number; type: string; text: string; x: number; y: number; /** A bit for each side that knows */ sides: number; team: number; drama: number; loud: boolean }
export interface Flash { type: 'volley' | 'cannon' | 'shell' | 'clash'; x: number; y: number; tx: number; ty: number; wide: number; fx: number; fy: number; team: number; id: number }

const long = (from: Point, way: Point[]) => way.reduce((sum, p, i) => sum + Math.hypot(p[0] - (way[i - 1] ?? from)[0], p[1] - (way[i - 1] ?? from)[1]), 0)
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const turn = (fx: number, fy: number, tx: number, ty: number, most: number): Point => {
  const cross = fx * ty - fy * tx, dot = fx * tx + fy * ty, angle = Math.atan2(cross, dot), a = clamp(angle, -most, most), c = Math.cos(a), s = Math.sin(a)
  return [fx * c - fy * s, fx * s + fy * c]
}
export const facing = (degrees: number): Point => [Math.sin(degrees * Math.PI / 180), -Math.cos(degrees * Math.PI / 180)]
export const bearing = (fx: number, fy: number) => (Math.round(Math.atan2(fx, -fy) * 180 / Math.PI) + 360) % 360
type Spine = [ax: number, ay: number, bx: number, by: number, r: number]
/** From a point to a line, squared */
const toLine = (px: number, py: number, qx: number, qy: number, ex: number, ey: number) => {
  const vx = ex - qx, vy = ey - qy, long = vx * vx + vy * vy, at = long ? ((px - qx) * vx + (py - qy) * vy) / long : 0, t = at < 0 ? 0 : at > 1 ? 1 : at, x = px - qx - vx * t, y = py - qy - vy * t
  return x * x + y * y
}
const hand = (px: number, py: number, qx: number, qy: number, ex: number, ey: number) => (qx - px) * (ey - py) - (qy - py) * (ex - px)
const apart = (a: Spine, b: Spine) => {
  const ax = a[0], ay = a[1], bx = a[2], by = a[3], cx = b[0], cy = b[1], dx = b[2], dy = b[3]
  const cross = hand(ax, ay, bx, by, cx, cy) * hand(ax, ay, bx, by, dx, dy) < 0 && hand(cx, cy, dx, dy, ax, ay) * hand(cx, cy, dx, dy, bx, by) < 0
  return (cross ? 0 : Math.sqrt(Math.min(toLine(ax, ay, cx, cy, dx, dy), toLine(bx, by, cx, cy, dx, dy), toLine(cx, cy, ax, ay, bx, by), toLine(dx, dy, ax, ay, bx, by)))) - a[4] - b[4]
}
/** Stands for somebody who is no longer there */
const GONE = { gone: true, team: 0, seen: 0 } as Unit
const armOf = (u: Unit) => KINDS[u.kind]!.arm
const limbered = (u: Unit) => u.files < 3 && u.files < gunsOf(u)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Shells and rockets go over a hill and over friends. */
export const curved = ({ kind }: { kind: number }) => kind === HOWITZERS || kind === ROCKETS
/** Plans that one army can have waiting */
const PLANS = 300
/** Guns walk this much further for a place without a hill in the way */
const BLIND = 500

/** What officers do when nobody told them anything; an agent can change or remove every line. */
export const DEFAULT_RULES: Rule[] = [
  { name: 'fall back before breaking', when: { k: 'all', of: [{ k: 'stat', what: 'resolve', below: true, n: 22 }, { k: 'within', who: 'enemy', m: 250 }] }, order: { do: 'retreat', keep: 260 }, resume: false, wait: 40 },
  { name: 'square against horse', when: { k: 'all', of: [{ k: 'within', who: 'horse', m: 170 }, { k: 'not', of: { k: 'within', who: 'foot', m: 90 } }] }, order: { do: 'form', shape: 'square' }, resume: true, wait: 6 }
]
/** The camps of an army: the corps, the town it belongs to, and who is in it */
type Camp = [corps: string, site: number, kinds: number[]]
const START: Record<Size, Camp[]> = {
  small: [
    ['Guard', 0, [GUARD, GUARD, HEAVY_GUNS, ENGINEERS]],
    ['I', 2, [0, 0, 0, 0, 0, LIGHT, 6, 3]],
    ['II', 4, [0, 0, 0, 0, 0, LIGHT, 6, 3]],
    ['III', 0, [0, 0, 0, 6]],
    ['Cav', 0, [5, LANCERS, 3]]
  ],
  medium: [
    ['Guard', 0, [GUARD, GUARD, HEAVY_GUNS, ENGINEERS]],
    ['I', 2, [0, 0, 0, 0, 0, 0, LIGHT, LIGHT, 6, 6, 3, ENGINEERS]],
    ['II', 4, [0, 0, 0, 0, 0, 0, LIGHT, 6, 6, 3]],
    ['III', 0, [0, 0, 0, 0, LIGHT, 6]],
    ['Cav', 0, [5, 5, LANCERS, 3, 3]]
  ],
  large: [
    ['Guard', 0, [GUARD, GUARD, GUARD, HEAVY_GUNS, ENGINEERS]],
    ['I', 2, [0, 0, 0, 0, 0, 0, 0, 0, LIGHT, LIGHT, 6, 6, 3, ENGINEERS]],
    ['II', 4, [0, 0, 0, 0, 0, 0, 0, 0, LIGHT, LIGHT, 6, 6, 3]],
    ['III', 0, [0, 0, 0, 0, 0, 0, LIGHT, 6, 6]],
    ['Cav', 0, [5, 5, LANCERS, LANCERS, 3, 3]]
  ]
}
/** So long the staff has before it can be overrun again */
const FLIGHT = 120 * RATE
/** Who runs this long with the enemy on his heels gives up */
const CAUGHT = 120 * RATE
/** What a rider's papers say, and the same order only once */
const letters = (loads: Load[]) => {
  const sum = new Map<string, number>()
  for (const l of loads) sum.set(l.parcel.text, (sum.get(l.parcel.text) ?? 0) + l.units.length)
  return [...sum].map(([text, n]) => `${n > 1 ? n + ' units' : 'one unit'} ${text}`).join('; ')
}
const SHORT = ['', 'L', 'G', 'Hus', 'Lanc', 'Cuir', 'Bty', 'Hvy', 'How', 'Rkt', 'Siege', 'Eng']

export class War {
  tick = 0
  /** The side that holds everything, or -1 */
  won = -1
  readonly land: Land
  units: Unit[] = []
  towns: Town[] = []
  works: Work[] = []
  teams: Team[] = []
  riders: Rider[] = []
  plans: Plan[] = []
  news: News[] = []
  flashes: Flash[] = []
  /** Last place each side saw an enemy unit */
  ghosts: [Record<number, { x: number; y: number; tick: number; men: number }>, Record<number, { x: number; y: number; tick: number; men: number }>] = [{}, {}]
  private next = 1
  private serial = 1
  private byId = new Map<number, Unit>()
  private near: { foe: number; gap: number }[] = []
  private random: () => number
  private rolls = 0

  constructor(readonly seed: number, teams: { side: number; computer: boolean }[], readonly size: Size = 'large', empty = false) {
    this.land = new Land(seed, size)
    this.random = dice(seed ^ 0x5bd1e995)
    if (empty) return
    const pairs = teams.length > 2, { people } = SIZES[size], start = START[size]
    this.towns = this.land.sites.map(({ name, x, y, trade, level, side }) => ({
      name, x, y, trade, level, team: side < 0 ? -1 : teams.findIndex(t => t.side === side), was: -1, taking: 0, taker: -1, walls: 0, alarm: 0, people: people * level, jobs: [],
      buildings: { barracks: level > 2 ? 1 : 0, stables: level > 2 ? 1 : 0, arsenal: level > 2 ? 1 : 0, academy: level > 2 ? 1 : 0, hospital: 0, walls: 0 }
    }))
    teams.forEach(({ side, computer }, t) => {
      const name = TEAMS[side + (teams.slice(0, t).some(o => o.side === side) ? 2 : 0)]!.name, mate = teams.slice(0, t).filter(o => o.side === side).length
      const home = this.land.sites[side]!
      this.teams.push({
        name, side, computer, store: { gold: 700, men: 2400, horses: 500, powder: 320 }, techs: [], riders: RIDERS, late: [], signals: {}, lost: 0, killed: 0, bled: {}, unpaid: false, raised: 0, out: false, numbers: {}, saved: {}, marks: [],
        hq: { x: home.x + (side ? 90 : -90), y: home.y + (mate ? 130 : -60), goal: null, hidden: 0 }
      })
      // With two on a side each gets half of the camps.
      const camps = pairs ? (mate ? [start[2]!, start[3]!] : [start[1]!, start[0]!, start[4]!]) : start
      if (pairs && mate) this.towns[4 + side]!.team = t
      for (const [corps, site, kinds] of camps) this.pitch(t, corps, this.land.sites[(site ? site : 0) + side]!, pairs && corps === 'Cav' ? kinds.slice(0, Math.ceil(kinds.length / 2)) : kinds)
    })
    this.look(true)
  }

  /**
   * A corps in its camp behind the town, far from anybody: tents in rows, sorted by name from A to Z. That is handy for a
   * clerk and useless in a battle, so the first thing to do is to form up.
   */
  private pitch(team: number, corps: string, site: { x: number; y: number }, kinds: number[]) {
    const { side } = this.teams[team]!, away = side ? 1 : -1, wide = corps === 'I' || corps === 'II' ? 5 : 3, down = corps === 'III' ? 430 : corps === 'Cav' ? -430 : 0
    const units = kinds.map(kind => this.raise(team, kind, corps, site.x, site.y)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
    let cell = 0
    for (const u of units) {
      // Rows run from north to south, and skip woods and water.
      for (let i = 0; i < 80; i++) {
        const row = Math.floor(cell / wide), x = site.x + away * (230 + row * 92), y = site.y + down + (cell % wide - (wide - 1) / 2) * 104
        cell++
        u.x = clamp(x, 60, this.land.w - 60)
        u.y = clamp(y, 60, this.land.h - 60)
        if (x > 50 && x < this.land.w - 50 && y > 50 && y < this.land.h - 50 && this.land.ground(x, y) === 0) break
      }
      u.camp = true
    }
  }
  private roll() {
    this.rolls++
    return this.random()
  }
  /** Whether a unit with this name was ours once. Names are never used twice, so it is gone now. */
  was(team: number, name: string) {
    const [, arm, n, corps] = name.toLowerCase().match(/^([a-z]*)(\d+)\/(.+)$/) ?? []
    return n !== undefined && Number(n) > 0 && Object.entries(this.teams[team]!.numbers).some(([label, most]) => label.toLowerCase() === `${arm}/${corps}` && Number(n) <= most)
  }
  raise(team: number, kind: number, corps: string, x: number, y: number): Unit {
    const k = KINDS[kind]!, t = this.teams[team]!, label = (kind === GUARD && corps === 'Guard' ? '' : SHORT[kind]!) + '/' + corps, n = t.numbers[label] = (t.numbers[label] ?? 0) + 1
    const name = label.replace('/', `${n}/`)
    const u: Unit = {
      id: this.next++, team, name, kind, corps, x, y, fx: t.side ? -1 : 1, fy: 0, men: k.men, most: k.men, nerve: this.nerveOf(team, kind), tired: 0, powder: 100, ...shapeOf(k.arm === 'foot' ? 'column' : 'line', kind, k.men),
      camp: false, morph: 0, task: null, fire: {}, rules: structuredClone(t.rules ?? DEFAULT_RULES), ruled: [], given: this.tick, before: null, load: Math.floor(this.roll() * k.load * RATE), melee: 0, shot: 0, flanked: 0, routing: false, rallied: 0, speed: 0, xp: 0, seen: 1 << t.side, gone: false
    }
    u.rules = u.rules.filter(r => fits(u, r))
    this.units.push(u)
    this.byId.set(u.id, u)
    t.raised += k.men
    return u
  }
  unit(id: number) {
    return this.byId.get(id)
  }
  side(u: { team: number }) {
    return u.team < 0 ? -1 : this.teams[u.team]!.side
  }
  has(team: number, tech: TechKey) {
    return this.teams[team]!.techs.includes(tech)
  }
  nerveOf(team: number, kind: number) {
    return KINDS[kind]!.nerve * (this.has(team, 'steady') ? 1.15 : 1)
  }
  of(team: number) {
    return this.units.filter(u => u.team === team && !u.gone)
  }
  /** Gold a minute for the units that don't live off the land */
  wages(team: number) {
    return Math.max(0, this.of(team).length - FREE(this.teams.length, this.size)) * WAGE
  }
  levels(team: number) {
    return this.towns.reduce((sum, t) => sum + (t.team === team ? t.level : 0), 0)
  }
  room(team: number) {
    const coming = this.towns.reduce((sum, t) => sum + t.jobs.filter(j => j.team === team && j.kind !== undefined && j.paid).length, 0)
    return limit(this.levels(team), this.teams.length, this.size) - this.of(team).length - coming
  }
  tell(type: string, text: string, x: number, y: number, sides: number, team: number, drama: number, loud = false) {
    this.news.push({ n: this.serial++, tick: this.tick, type, text, x: Math.round(x), y: Math.round(y), sides, team, drama, loud })
    if (this.news.length > 400) this.news.splice(0, 100)
  }
  get seconds() {
    return this.tick / RATE
  }
  /** An enemy is known by its letter and number, never by its own name, so nobody reads the other side's order of battle. */
  label(u: Unit, side: number) {
    return this.side(u) === side ? (this.teams.filter(t => t.side === side).length > 1 ? `${u.name} (${this.teams[u.team]!.name})` : u.name) : this.code(u)
  }
  code(u: Unit) {
    return this.teams[u.team]!.name.slice(0, 2) + u.id
  }
  visible(u: Unit, side: number) {
    return this.won >= 0 || !!(u.seen & 1 << side)
  }

  // ——— Orders ———

  /** Send an order: by voice when they stand next to headquarters, or with a rider. Says how long it takes. */
  send(team: number, loads: Load[], now = false): { seconds: number; rider: boolean } | 'no riders' {
    const t = this.teams[team]!, units = [...new Set(loads.flatMap(l => l.units))], list = units.flatMap(id => this.byId.get(id) ?? []).filter(u => !u.gone)
    if (!list.length) return { seconds: 0, rider: false }
    const x = list.reduce((s, u) => s + u.x, 0) / list.length, y = list.reduce((s, u) => s + u.y, 0) / list.length, far = Math.hypot(x - t.hq.x, y - t.hq.y)
    if (now || far < VOICE) {
      for (const load of loads) this.deliver(team, load)
      return { seconds: 0, rider: false }
    }
    if (t.riders < 1) return 'no riders'
    t.riders--
    this.riders.push({ id: this.next++, team, x: t.hq.x, y: t.hq.y, units, to: [x, y], loads, label: list.length > 1 ? `${list.length} units` : list[0]!.name, back: false })
    return { seconds: Math.ceil(far / this.ride(team)), rider: true }
  }
  ride(team: number) {
    return RIDE * (this.has(team, 'semaphore') ? 2 : 1)
  }
  private deliver(team: number, { units, parcel: { kind, order, when, each, rules, more, text } }: Load) {
    // Who died while the rider was on the way isn't in the list of units any more.
    const list = units.filter((id) => {
      const u = this.byId.get(id)
      return !!u && !u.gone
    })
    if (!list.length) return
    if (kind === 'rules') {
      for (const id of list) this.standing(this.byId.get(id)!, rules!, more)
    } else if (kind === 'plan') this.plans.push({ id: this.next++, team, units: list, when: when!, order: order!, born: this.tick, each: !!each, label: text })
    else this.apply(list, order!)
    // The oldest plans go first, and never those of somebody else.
    const own = this.plans.filter(p => p.team === team)
    if (own.length > PLANS) this.plans = this.plans.filter(p => p.team !== team || !own.slice(0, own.length - PLANS).includes(p))
  }
  standing(u: Unit, rules: Rule[], more = false) {
    // Added ones are looked at first, and replace those with the same name.
    const now = u.before && u.rules[u.before.rule]?.name
    u.rules = structuredClone((more ? [...rules, ...u.rules.filter(r => !rules.some(n => n.name === r.name))] : rules).filter(r => fits(u, r)).slice(0, 12))
    u.ruled = []
    u.given = this.tick
    if (!u.before) return
    // What it was doing by an old one either goes on under the same name, or is over.
    u.before.rule = u.rules.findIndex(r => r.name === now)
    if (u.before.rule >= 0) return
    u.task = u.before.task
    u.before = null
  }

  /** Where a spot is right now */
  where({ x, y, unit, turned }: Spot): Point {
    if (unit === undefined) return [clamp(x, 20, this.land.w - 20), clamp(y, 20, this.land.h - 20)]
    const u = this.byId.get(unit), ghost = !u || u.gone ? undefined : u
    if (!ghost) return [clamp(x, 20, this.land.w - 20), clamp(y, 20, this.land.h - 20)]
    return turned ? [clamp(ghost.x - ghost.fy * x + ghost.fx * y, 20, this.land.w - 20), clamp(ghost.y + ghost.fx * x + ghost.fy * y, 20, this.land.h - 20)] : [clamp(ghost.x + x, 20, this.land.w - 20), clamp(ghost.y + y, 20, this.land.h - 20)]
  }

  /** Give a group its order, each unit its own place. */
  apply(ids: number[], order: Order, rule = -1) {
    const list = ids.flatMap(id => this.byId.get(id) ?? []).filter(u => !u.gone && !u.routing)
    if (!list.length) return
    const { team } = list[0]!
    if (order.do === 'signal') {
      this.teams[team]!.signals[order.name ?? 'gun'] = this.tick
      return this.after(ids, order)
    }
    if (order.do === 'corps') {
      for (const u of list) u.corps = order.name!
      return this.after(ids, order)
    }
    if (order.do === 'merge') {
      this.merge(list)
      return this.after(ids, order)
    }
    const cx = list.reduce((s, u) => s + u.x, 0) / list.length, cy = list.reduce((s, u) => s + u.y, 0) / list.length
    const foe = order.target === undefined ? undefined : this.byId.get(order.target)
    let goal: Point = order.at ? this.where(order.at) : foe ? [foe.x, foe.y] : [cx, cy]
    if (order.do === 'retreat' && !order.at) {
      const u = list[0]!, threat = this.closest(u), t = this.teams[team]!.hq, from = threat ?? { x: cx * 2 - t.x, y: cy * 2 - t.y }, dx = cx - from.x, dy = cy - from.y, far = Math.hypot(dx, dy) || 1, keep = order.keep ?? 300
      goal = [cx + dx / far * keep, cy + dy / far * keep]
    }
    const dx = goal[0] - cx, dy = goal[1] - cy, far = Math.hypot(dx, dy)
    let look: Point
    if (typeof order.face === 'number') look = facing(order.face)
    else if (order.face) {
      const [fx, fy] = this.where(order.face), d = Math.hypot(fx - goal[0], fy - goal[1]) || 1
      look = [(fx - goal[0]) / d, (fy - goal[1]) / d]
    } else if (far > 60 && order.do !== 'retreat') look = [dx / far, dy / far]
    else {
      const sx = list.reduce((s, u) => s + u.fx, 0), sy = list.reduce((s, u) => s + u.fy, 0), d = Math.hypot(sx, sy)
      look = d > 0.3 ? [sx / d, sy / d] : [this.teams[team]!.side ? -1 : 1, 0]
    }
    // Everybody its own slot. Without a formation a group keeps the way it stands, and a crowd from a camp goes in columns.
    let slots: Slot[] | undefined
    if (order.group) {
      const members = list.map(u => ({ kind: u.kind, men: u.men }))
      slots = typeof order.group === 'string' ? arrange(order.group, members, order.spacing) : list.map((u, i) => order.group![ids.indexOf(u.id)] as Slot ?? { x: 0, y: -80 * i, face: 0 })
      if (typeof order.group === 'string') this.fewestCrossings(list, slots, look, goal)
    } else if (list.length > 1 && far > 40 && ['move', 'retreat', 'attack', 'assault', 'occupy', 'hold'].includes(order.do)) {
      const spread = Math.max(...list.map(u => Math.hypot(u.x - cx, u.y - cy)))
      if (list.some(u => u.camp) || spread > 700) {
        slots = arrange('columns', list.map(u => ({ kind: u.kind, men: u.men })), { gap: 30 })
        this.fewestCrossings(list, slots, look, goal)
      } else {
        // The same picture, turned to the new front
        const sx = list.reduce((s, u) => s + u.fx, 0), sy = list.reduce((s, u) => s + u.fy, 0), d = Math.hypot(sx, sy) || 1, ox = sx / d, oy = sy / d
        slots = list.map(u => ({ x: -(u.x - cx) * oy + (u.y - cy) * ox, y: (u.x - cx) * ox + (u.y - cy) * oy, face: 0 }))
      }
    }
    const places = list.map((_, i): Point => {
      const slot = slots?.[i]
      return slot ? [goal[0] - look[1] * slot.x + look[0] * slot.y, goal[1] + look[0] * slot.x + look[1] * slot.y] : goal
    })
    // A formation that would stick out of the land moves over as a whole, as far as it fits.
    const [right, down] = [this.land.w, this.land.h].map((most, k) => {
      const edge = slots ? 90 : 20, low = Math.min(...places.map(p => p[k]!)), high = Math.max(...places.map(p => p[k]!))
      return high - low > most - edge * 2 ? most / 2 - (low + high) / 2 : Math.max(0, edge - low) - Math.max(0, high - most + edge)
    }) as [number, number]
    list.forEach((u, i) => {
      const slot = slots?.[i], [x, y] = places[i]!
      const turned = slot?.face ? facing(bearing(...look) + slot.face) : look
      this.give(u, order, [clamp(x + right, 20, this.land.w - 20), clamp(y + down, 20, this.land.h - 20)], turned, slot?.shape, rule, this.halts(order, [cx, cy], goal, slot, slots ? Math.max(...slots.map(s => Math.hypot(s.x, s.y))) : 0))
    })
    this.after(ids, order)
  }
  /** The stops of one unit. It keeps its place beside the others while they go from point to point. */
  private halts(order: Order, from: Point, goal: Point, slot: Slot | undefined, spread: number): Halt[] | undefined {
    if (!order.stops?.length) return
    const places = order.stops.map(s => this.where(s.at)), scale = Math.min(1, 260 / Math.max(1, spread))
    return order.stops.map((s, i) => {
      const [x, y] = places[i]!, before = places[i - 1] ?? from, next = places[i + 1] ?? goal, far = Math.hypot(next[0] - before[0], next[1] - before[1]) || 1, dx = (next[0] - before[0]) / far, dy = (next[1] - before[1]) / far
      const side = (slot?.x ?? 0) * scale, ahead = (slot?.y ?? 0) * scale * (order.loop ? 1 : 0.5), px = clamp(x - dy * side + dx * ahead, 20, this.land.w - 20), py = clamp(y + dx * side + dy * ahead, 20, this.land.h - 20)
      const dry = this.land.bank(px, py) === this.land.bank(x, y) && this.land.ground(px, py) !== WATER, look = s.face === undefined ? undefined : typeof s.face === 'number' ? facing(s.face) : this.towards([x, y], this.where(s.face))
      return { x: dry ? px : x, y: dry ? py : y, shape: s.shape, wait: s.wait, pace: s.pace && PACES[s.pace], ...(look ? { fx: look[0], fy: look[1] } : {}) }
    })
  }
  private towards(a: Point, b: Point): Point {
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[0] - a[0]) / far, (b[1] - a[1]) / far]
  }
  private after(ids: number[], order: Order) {
    const team = this.byId.get(ids[0]!)?.team ?? 0
    order.then?.forEach(({ when, each, order: next }) => {
      // Whoever is there can change its shape or dig its heels in without the slow ones. What needs everybody waits for everybody.
      const alone = !when && !next.group && !next.at && !next.then?.length && ['form', 'hold', 'rest', 'halt'].includes(next.do)
      this.plans.push({ id: this.next++, team, units: ids, when: when ?? { k: 'state', what: 'arrives' }, order: next, born: this.tick, each: each ?? alone, label: 'then ' + next.do })
    })
  }
  /** Let units take the free slot that keeps them from walking through each other. */
  private fewestCrossings(list: Unit[], slots: Slot[], look: Point, goal: Point) {
    const groups = new Map<string, number[]>()
    list.forEach((u, i) => {
      const key = armOf(u) + (u.kind === LIGHT || u.kind === GUARD ? u.kind : '')
      groups.set(key, [...groups.get(key) ?? [], i])
    })
    for (const at of groups.values()) {
      const places = at.map(i => slots[i]!), side = (u: Unit) => -(u.x - goal[0]) * look[1] + (u.y - goal[1]) * look[0]
      const order = [...at].sort((a, b) => side(list[a]!) - side(list[b]!))
      places.sort((a, b) => a.x - b.x || b.y - a.y)
      order.forEach((i, n) => {
        slots[i] = places[n]!
      })
    }
  }
  private give(u: Unit, order: Order, [x, y]: Point, [fx, fy]: Point, slotShape?: ShapeName | Shape, rule = -1, stops?: Halt[]) {
    if (rule >= 0 && u.rules[rule]?.resume) u.before ??= { task: u.task, files: u.files, square: u.square, gap: u.gap, ranks: u.men / Math.max(1, u.files), rule, calm: 0 }
    else if (rule < 0) u.before = null
    const breaking = u.camp
    u.camp = false
    if (order.rules) this.standing(u, order.rules, order.more)
    if (order.fire) u.fire = { ...order.fire }
    const shape = order.shape ?? slotShape, far = Math.hypot(x - u.x, y - u.y)
    if (shape) this.reshape(u, shape)
    else if (armOf(u) === 'foot' && ['move', 'retreat'].includes(order.do) && far > 500 && ranksOf(u) < 6 && !u.square) this.reshape(u, 'column')
    else if (armOf(u) === 'guns' && far > 300 && !['form', 'hold', 'rest', 'halt'].includes(order.do)) this.reshape(u, 'column')
    // A square steps back as a square while there is horse around it.
    else if (u.square && !['form', 'hold', 'halt'].includes(order.do) && !(order.do === 'retreat' && this.test({ k: 'within', who: 'horse', m: 300 }, [u], u.team, this.tick))) this.reshape(u, 'line')
    if (breaking) u.morph = Math.max(u.morph, 15 * RATE)
    if (order.do === 'form') {
      if (order.face !== undefined || slotShape) u.task = { do: 'hold', x: slotShape ? x : u.x, y: slotShape ? y : u.y, fx, fy, path: [], target: -1, keep: 0, pace: 1, since: this.tick }
      return
    }
    if (order.do === 'halt') {
      u.task = null
      return
    }
    const target = order.target ?? -1
    let px = x, py = y
    if (order.do === 'bombard' && KINDS[u.kind]!.range) [px, py] = this.battery(u, [x, y], KINDS[u.kind]!.range * 0.85, curved(u))
    const path: Point[] = ['hold', 'rest'].includes(order.do) && !order.at ? [] : this.route([u.x, u.y], [px, py], stops?.map((s): Point => [s.x, s.y]), order.road)
    u.task = {
      do: order.do, x: path.length ? x : u.x, y: path.length ? y : u.y, fx, fy, path, target, since: this.tick, pace: PACES[order.pace ?? 'march'], stops: stops?.slice(), round: order.loop && stops ? [...stops, { x, y }] : undefined,
      ...(order.shape ? { shaped: true } : {}),
      keep: order.keep ?? (order.do === 'threaten' ? 260 : order.do === 'skirmish' ? 150 : order.do === 'pursue' ? 900 : 0)
    }
    // What it goes back to after a standing order is now this.
    if (rule >= 0 && u.before && u.before.rule !== rule) u.before.task = u.task
    if (order.do === 'build' && u.kind === ENGINEERS) this.dig(u, order.what ?? 'redoubt', x, y, fx, fy)
  }
  reshape(u: Unit, shape: ShapeName | Cut) {
    const next = typeof shape === 'string' ? shapeOf(shape, u.kind, u.men) : { files: shape.ranks ? u.men / shape.ranks : u.files, square: false, gap: u.gap, ...shape }
    if (typeof shape !== 'string' && shape.front) next.files = shape.front / (sizeOf({ ...u, square: false, files: 100, gap: next.gap })[0] / 100)
    const files = clamp(Math.round(next.files), armOf(u) === 'guns' ? 1 : 4, armOf(u) === 'guns' ? gunsOf(u) : u.men), gap = clamp(next.gap, 0.8, 4), square = next.square && armOf(u) === 'foot'
    if (Math.abs(files - u.files) < (armOf(u) === 'guns' ? 1 : 3) && square === u.square && Math.abs(gap - u.gap) < 0.15) return
    const veteran = u.kind === GUARD ? 0.7 : 1, change = square !== u.square ? 6 : 3 + Math.min(5, Math.abs(files - u.files) / 30)
    u.morph = Math.round(change * veteran * RATE)
    Object.assign(u, { files, square, gap })
  }

  /** The way over the land: straight, by road, and always over a bridge. */
  route(from: Point, to: Point, via: Point[] = [], road = false): Point[] {
    const out: Point[] = []
    let at = from
    for (const stop of [...via, to]) {
      if (road) {
        const near = (p: Point) => this.land.sites.reduce((best, s, i, all) => Math.hypot(s.x - p[0], s.y - p[1]) < Math.hypot(all[best]!.x - p[0], all[best]!.y - p[1]) ? i : best, 0)
        const a = near(at), b = near(stop), from2 = at
        if (a !== b) {
          const way = this.land.roadway(a, b), first = way.reduce((best, p, i) => Math.hypot(p[0] - at[0], p[1] - at[1]) < Math.hypot(way[best]![0] - at[0], way[best]![1] - at[1]) ? i : best, 0)
          const last = way.reduce((best, p, i) => i >= first && Math.hypot(p[0] - stop[0], p[1] - stop[1]) < Math.hypot(way[best]![0] - stop[0], way[best]![1] - stop[1]) ? i : best, first)
          const road = way.slice(first, last + 1).flatMap((p) => {
            const part = this.leg(at, p)
            at = p
            return part
          })
          // A road that goes far around is no help.
          if (long(from2, [...road, stop]) < long(from2, this.leg(from2, stop)) * 1.4) out.push(...road)
          else at = from2
        }
      }
      out.push(...this.leg(at, stop))
      at = stop
    }
    return out
  }
  bridges(): { x: number; y: number }[] {
    return [...this.land.crossings, ...this.works.filter(w => w.kind === 'bridge' && w.built >= 1)]
  }
  private leg(from: Point, to: Point): Point[] {
    const { land } = this, a = land.bank(...from), b = land.bank(...to)
    if (a === b) {
      // The river may bend into the way.
      for (let t = 0.2; t < 1; t += 0.2) {
        const y = from[1] + (to[1] - from[1]) * t, x = from[0] + (to[0] - from[0]) * t
        if (land.bank(x, y) !== a || Math.abs(land.river(y) - x) < 50) return [[land.river(y) + a * 90, y], to]
      }
      return [to]
    }
    let best: { x: number; y: number } | undefined, least = Infinity
    for (const c of this.bridges()) {
      const d = Math.hypot(c.x - from[0], c.y - from[1]) + Math.hypot(c.x - to[0], c.y - to[1])
      if (d < least) [best, least] = [c, d]
    }
    if (!best) return []
    const first: Point = [land.river(best.y) + a * 70, best.y], second: Point = [land.river(best.y) + b * 70, best.y]
    // Whoever is on the bridge already goes on, and not back to its beginning.
    if (Math.abs(from[1] - best.y) < 32 && Math.abs(from[0] - first[0]) <= 72) return [second, to]
    return [...this.leg(from, first), second, to]
  }
  private bridged(x: number, y: number) {
    return this.bridges().some(c => Math.abs(c.y - y) < 32 && Math.abs(c.x - x) < 90)
  }
  private merge(list: Unit[]) {
    const left = new Set(list)
    for (const u of list) {
      for (const o of list) {
        const full = KINDS[u.kind]!.men, men = u.men + o.men
        if (u === o || u.gone || o.gone || u.kind !== o.kind || men > full * 1.15 || Math.hypot(u.x - o.x, u.y - o.y) > 300) continue
        for (const key of ['nerve', 'powder', 'tired', 'xp'] as const) u[key] = (u[key] * u.men + o[key] * o.men) / men
        u.rallied = Math.max(u.rallied, o.rallied)
        // Who doesn't fit in the ranks goes back to the depot.
        u.men = Math.min(full, men)
        u.most = full
        this.teams[u.team]!.store.men += men - u.men
        o.gone = true
        left.delete(u)
        left.delete(o)
        this.tell('merge', `${o.name} joined ${u.name}`, u.x, u.y, 1 << this.side(u), u.team, 0)
      }
    }
    if (left.size) this.tell('fail', `${[...left].slice(0, 4).map(u => u.name).join(', ')} found nobody to merge with: the same kind, within 300 m, and together no more than one full unit`, list[0]!.x, list[0]!.y, 1 << this.side(list[0]!), list[0]!.team, 0)
  }
  private dig(u: Unit, kind: WorkKey, x: number, y: number, fx: number, fy: number) {
    const { gold } = WORKS[kind]
    if (kind === 'bridge') {
      const near = this.land.river(y)
      if (Math.abs(near - x) > 260) return this.fail(u, 'a bridge must be at the river')
      x = near
    }
    if (kind === 'balloon' && !this.has(u.team, 'balloons')) return this.fail(u, 'balloons must be researched first')
    if (this.works.filter(w => w.team === u.team).length >= 40) return this.fail(u, 'there are 40 works of ours already. Engineers can "raze" an old one')
    const work: Work = { id: this.next++, team: u.team, kind, x, y, fx, fy, built: 0, hp: WORKS[kind].hp, owed: gold }
    this.works.push(work)
    u.task!.work = work.id
    const stand: Point = kind === 'bridge' ? [x + this.land.bank(u.x, u.y) * 60, y] : [x - fx * 20, y - fy * 20]
    u.task!.path = this.route([u.x, u.y], stand);
    [u.task!.x, u.task!.y] = stand
  }
  private fail(u: Unit, why: string) {
    u.task = null
    this.tell('fail', `${u.name} can't build: ${why}`, u.x, u.y, 1 << this.side(u), u.team, 0)
  }

  // ——— Towns ———

  pay(team: number, price: Partial<Cost>) {
    const { store } = this.teams[team]!, keys = Object.keys(price) as (keyof Cost)[]
    if (keys.some(k => store[k] < price[k]!)) return false
    for (const k of keys) store[k] -= price[k]!
    return true
  }
  /** The building that does a job. Each works by itself. */
  shop(job: Chore): BuildingKey | 'masons' {
    return job.kind !== undefined ? KINDS[job.kind]!.from[0] : job.tech ? 'academy' : 'masons'
  }
  /** What a job costs; `no` when it can never begin here, `yet` when something else must come first. */
  private needs(team: number, town: Town, job: Chore & { n?: number }, before: Job[]): { name: string; cost: Partial<Cost>; time: number; no?: string; yet?: string } {
    const coming = (b: BuildingKey) => town.buildings[b] + before.filter(j => j.building === b).length
    if (job.kind !== undefined) {
      const kind = KINDS[job.kind]!, [building, level] = kind.from, now = town.buildings[building]
      const out = { name: kind.name, cost: kind.cost, time: Math.round(kind.time / (1 + Math.max(0, now - level) * 0.3)) }
      if (coming(building) < level) return { ...out, no: `${kind.name} need ${building} level ${level} in ${town.name} (now ${now})` }
      if (kind.tech && !this.has(team, kind.tech)) return this.learning(team, kind.tech) ? { ...out, yet: `${TECHS[kind.tech].name} is known` } : { ...out, no: `${kind.name} need research: ${kind.tech}` }
      return now < level ? { ...out, yet: `${BUILDINGS[building].name} ${level} is finished` } : out
    }
    if (job.building) {
      const b = BUILDINGS[job.building], level = coming(job.building) + 1, grown = town.level + before.filter(j => j.grow).length, out = { name: `${b.name} ${level}`, cost: { gold: b.gold * level }, time: b.time * level }
      if (!tallest(job.building, this.size)) return { ...out, no: `Nobody builds ${job.building} in a war this small` }
      if (level > tallest(job.building, this.size)) return { ...out, no: `${b.name} in ${town.name} is at its highest level` }
      if (level > grown) return { ...out, no: `${town.name} is a ${LEVELS[town.level]} (level ${town.level}); let it grow before ${job.building} level ${level}` }
      return level > town.level ? { ...out, yet: `${town.name} has grown` } : out
    }
    if (job.grow) {
      const level = town.level + before.filter(j => j.grow).length, { gold, time } = growth(Math.min(4, level)), out = { name: `Grow to ${LEVELS[Math.min(5, level + 1)]}`, cost: { gold }, time }
      return level >= SIZES[this.size].top ? { ...out, no: `${town.name} can't grow any more` } : out
    }
    const tech = TECHS[job.tech!], out = { name: tech.name, cost: { gold: tech.gold }, time: tech.time }
    if (this.has(team, job.tech!) || this.towns.some(t => t.jobs.some(j => j.n < (job.n ?? Infinity) && j.team === team && j.tech === job.tech))) return { ...out, no: `${tech.name} is known or on its way` }
    if (coming('academy') < tech.level) return { ...out, no: `${tech.name} needs academy level ${tech.level} in ${town.name} (now ${town.buildings.academy})` }
    return town.buildings.academy < tech.level ? { ...out, yet: `Academy ${tech.level} is finished` } : out
  }
  private learning(team: number, tech: TechKey) {
    return this.towns.some(t => t.jobs.some(j => j.team === team && j.tech === tech))
  }
  /**
   * Start something in a town; text says why not. Without `patient` it must be possible and paid right now.
   * A patient job waits in the town for its turn, its building and its money.
   */
  work(team: number, town: Town, what: Chore, corps?: string, rally?: Spot, patient = false, again = false): string | undefined {
    if (town.team !== team) return `${town.name} is not yours`
    if (town.jobs.length >= 12) return `${town.name} already has 12 jobs`
    const { name, cost, time, no, yet } = this.needs(team, town, what, town.jobs)
    if (no || (yet && !patient)) return no ?? `${name}: not before ${yet}`
    if (what.kind !== undefined && !again && this.room(team) - this.towns.reduce((sum, t) => sum + t.jobs.filter(j => j.team === team && j.kind !== undefined && !j.paid && !j.again).length, 0) < 1) return `You have the most units your towns can feed (${limit(this.levels(team), this.teams.length, this.size)}: ${this.of(team).length} in the field, the rest on order). Grow or take towns, merge weak units, or cancel an order`
    const job: Job = { ...what, what: name, left: time, time, corps, rally, team, n: this.serial++, ...(again ? { again } : {}) }
    if (!patient) {
      if (!this.pay(team, cost)) return `${name}: costs ${price(cost)}; you have ${price(this.teams[team]!.store)}`
      job.paid = cost
    }
    town.jobs.push(job)
    if (patient) this.begin(team)
  }
  /** What a job still waits for; empty while it is being done */
  waits(town: Town, job: Job): string {
    const shop = this.shop(job), busy = town.jobs.find(j => j !== job && j.paid && this.shop(j) === shop)
    if (job.paid && (!busy || town.jobs.indexOf(busy) > town.jobs.indexOf(job))) return ''
    if (busy) return `after ${busy.what}, which is being done`
    const { yet, cost } = this.needs(job.team, town, job, town.jobs.slice(0, town.jobs.indexOf(job)).filter(j => !j.paid || j.building || j.grow))
    if (yet) return `when ${yet}`
    const first = town.jobs.find(j => this.shop(j) === shop)!, { store } = this.teams[job.team]!
    if (first !== job) return `after ${first.what}, which is ahead of it and waits itself. "cancel": "${first.what.toLowerCase()}" lets this one go first`
    if (job.kind !== undefined && this.room(job.team) < 1) return 'when the army has room'
    const short = (Object.keys(cost) as (keyof Cost)[]).filter(k => store[k] < cost[k]!).map(k => `${Math.ceil(cost[k]! - store[k])} more ${k}`)
    return short.length ? `needs ${short.join(', ')}` : 'next in line for the money'
  }
  /** Who asked first is paid first: what an older job still saves for, a younger one can't take. */
  private begin(team: number) {
    const heads: { t: Town; job: Job; cost: Partial<Cost>; time: number }[] = []
    for (const t of this.towns) {
      if (t.team !== team || !t.jobs.length) continue
      const shops = new Set(t.jobs.filter(j => j.paid).map(j => this.shop(j)))
      for (const job of [...t.jobs]) {
        if (job.paid || shops.has(this.shop(job))) continue
        const at = t.jobs.indexOf(job), { no, yet, cost, time, name } = this.needs(team, t, job, t.jobs.slice(0, at))
        if (no) {
          t.jobs.splice(at, 1)
          this.tell('fail', `${name} in ${t.name} is off: ${no}`, t.x, t.y, 1 << this.side(t), team, 0)
        } else if (!yet) {
          shops.add(this.shop(job))
          heads.push({ t, job, cost, time })
        }
      }
    }
    const { store } = this.teams[team]!, purse = { ...store }
    for (const { job, cost, time } of heads.sort((a, b) => a.job.n - b.job.n)) {
      if (job.kind !== undefined && this.room(team) < 1) continue
      const keys = Object.keys(cost) as (keyof Cost)[], rich = keys.every(k => purse[k] >= cost[k]!)
      for (const k of keys) purse[k] -= cost[k]!
      if (!rich || !this.pay(team, cost)) continue
      Object.assign(job, { paid: cost, left: time, time })
    }
  }
  private live(t: Town) {
    const dt = 1 / RATE
    if (t.team >= 0) {
      const income = INCOME[t.trade], { store } = this.teams[t.team]!, share = t.taking > 0 ? 0.3 : 1
      for (const key of ['gold', 'horses', 'powder'] as const) store[key] = Math.min(20000, store[key] + income[key] * t.level * share * dt / 60)
      // Every town has only so many sons. That ends wars, not a clock.
      const call = Math.min(t.people, Math.max(0, 8000 - store.men), income.men * t.level * share * dt / 60)
      t.people += SIZES[this.size].births * t.level * dt / 60 - call
      store.men += call
      // Each building works by itself, so a barracks doesn't wait for the academy.
      const busy = new Set<string>()
      for (const job of [...t.jobs]) {
        const where = this.shop(job)
        if (!job.paid || busy.has(where)) continue
        busy.add(where)
        job.left -= dt
        if (job.left > 0) continue
        // Nobody closes the gap in a wall while the enemy is at it.
        if (job.building === 'walls' && (t.alarm > 0 || t.taking > 0)) {
          job.left = 1
          continue
        }
        this.finish(t, job)
        if (job.again && job.kind !== undefined) t.jobs.push({ ...job, paid: undefined, left: job.time, n: this.serial++ })
      }
      t.jobs = t.jobs.filter(j => j.left > 0)
      if (t.buildings.walls && t.alarm <= 0) t.walls = Math.min(this.wallsOf(t), t.walls + dt * 4)
    }
    t.alarm = Math.max(0, t.alarm - dt)
    // Whoever holds the village takes it; larger forces push faster and overwhelming numbers can grind through a token garrison.
    const inside = [0, 0], power = [0, 0], who = [-1, -1]
    for (const u of this.units) {
      if (u.gone || u.routing || armOf(u) === 'guns' || Math.abs(u.x - t.x) > TOWN || Math.hypot(u.x - t.x, u.y - t.y) > TOWN) continue
      const side = this.side(u), weight = armOf(u) === 'horse' ? 0.75 : 1
      inside[side]! += u.men
      power[side]! += u.men * weight
      who[side] = u.team
    }
    const own = this.side(t), both = inside[0]! > 0 && inside[1]! > 0
    const foe = own < 0 ? (inside[0]! && !inside[1]! ? 0 : inside[1]! && !inside[0]! ? 1 : -1) : 1 - own
    const undefended = own >= 0 && t.walls > 0 && t.buildings.walls
    const overwhelm = foe >= 0 && both && power[foe]! >= 100 && power[foe]! >= power[own]! * 3
    if (own >= 0 && inside[foe]! && t.alarm <= 0) this.tell('threat', `${t.name} is under attack`, t.x, t.y, 1 << own, t.team, 4, true)
    if (own >= 0 && inside[foe]!) t.alarm = 30
    t.contested = both && (own < 0 || !overwhelm)
    const need = this.captureTime(t)
    const canPush = foe >= 0 && !undefended && (own < 0 ? !both && power[foe]! >= 60 : (!both && power[foe]! >= 60) || overwhelm)
    if (canPush) {
      const team = who[foe]!
      if (t.taking > 0 && t.taker >= 0 && this.teams[t.taker]!.side !== foe) {
        // Lower the other side's flag before raising this one.
        t.taking = Math.max(0, t.taking - dt * 2.5)
        if (t.taking === 0) {
          t.taker = team
          t.halfTold = false
        }
      } else {
        const pace = clamp(0.65 + (power[foe]! - 60) / 700, 0.65, 1.85) * (overwhelm ? 0.38 : 1)
        const was = t.taking
        t.taking += dt * pace
        t.taker = team
        if (was < need / 2 && t.taking >= need / 2 && !t.halfTold) {
          t.halfTold = true
          this.tell('town', `The flag is coming down in ${t.name}`, t.x, t.y, 3, t.taker, 7, true)
        }
        if (t.taking >= need) {
          const old = t.team, plunder = 40 * t.level
          const store = this.teams[t.taker]!.store
          store.gold = Math.min(20000, store.gold + plunder)
          Object.assign(t, { was: old, team: t.taker, taking: 0, taker: -1, contested: false, halfTold: false, jobs: [], walls: 0, alarm: 0 })
          t.buildings.walls = Math.max(0, t.buildings.walls - 1)
          this.tell('town', old < 0 ? `${this.teams[t.team]!.name} took ${t.name}` : `${this.teams[t.team]!.name} took ${t.name} from ${this.teams[old]!.name}`, t.x, t.y, 3, t.team, 9, true)
        }
      }
    } else {
      t.taking = Math.max(0, t.taking - dt * (t.contested ? 0.5 : 2))
      if (t.taking === 0) {
        t.taker = -1
        t.halfTold = false
      }
    }
  }
  captureTime(t: Town) {
    return 12 + t.level * 6
  }
  wallsOf(t: Town) {
    return t.buildings.walls * 700
  }
  private finish(t: Town, job: Town['jobs'][number]) {
    const mine = 1 << this.side(t)
    if (job.kind !== undefined) {
      const away = this.side(t) ? 1 : -1, x = clamp(t.x + away * (60 + this.roll() * 90), 30, this.land.w - 30), y = clamp(t.y + (this.roll() - 0.5) * 260, 30, this.land.h - 30)
      const u = this.raise(t.team, job.kind, job.corps ?? 'R', x, y)
      this.tell('raised', `${u.name} (${KINDS[u.kind]!.name}) is ready in ${t.name}`, x, y, mine, t.team, 1, true)
      if (job.rally) this.apply([u.id], { do: 'move', at: job.rally })
    } else if (job.building) {
      t.buildings[job.building]++
      if (job.building === 'walls') t.walls = this.wallsOf(t)
      this.tell('built', `${job.what} in ${t.name} is finished`, t.x, t.y, mine, t.team, 1, true)
    } else if (job.grow) {
      t.level++
      t.people += SIZES[this.size].people
      this.tell('grown', `${t.name} is now a ${LEVELS[t.level]}`, t.x, t.y, 3, t.team, 3, true)
    } else {
      // Who was full of courage before still is.
      if (job.tech === 'steady') for (const u of this.of(t.team)) u.nerve *= 1.15
      this.teams[t.team]!.techs.push(job.tech!)
      if (job.tech === 'staff') this.teams[t.team]!.riders += 4
      this.tell('tech', `${TECHS[job.tech!].name} is known: ${TECHS[job.tech!].about}`, t.x, t.y, mine, t.team, 1, true)
    }
  }

  // ——— Looking ———

  private sightOf(u: Unit) {
    return KINDS[u.kind]!.sight * (1 + clamp((this.land.high(u.x, u.y) - 12) / 90, 0, 0.5)) * (this.land.ground(u.x, u.y) === WOOD ? 0.5 : 1)
  }
  /** Look around: who sees whom. Every other second is enough. */
  private look(all = false) {
    const towers = this.works.filter(w => w.kind === 'balloon' && w.built >= 1), eyes: Unit[][] = [[], []], homeless = [0, 1].map(side => !this.towns.some(t => this.side(t) === side))
    for (const u of this.units) if (!u.gone) eyes[this.side(u)]!.push(u)
    const sights = new Map(this.units.filter(u => !u.gone).map(u => [u.id, this.sightOf(u)]))
    for (const u of this.units) {
      if (u.gone || (!all && (u.id + this.tick) % 10 >= 5)) continue
      const side = this.side(u), other = 1 - side
      // Woods hide people until you nearly step on them, and guns that fire are never hidden.
      const hide = this.land.ground(u.x, u.y) === WOOD ? 0.3 : u.camp ? 0.8 : 1
      let seen = homeless[side]! || (u.shot < 0 && u.shot > -20)
      for (const e of eyes[other]!) {
        if (seen) break
        const dx = e.x - u.x, dy = e.y - u.y, reach = sights.get(e.id)! * hide
        if (dx * dx + dy * dy < reach * reach && this.land.clear(e.x, e.y, u.x, u.y)) seen = true
      }
      if (!seen) seen = this.towns.some(t => this.side(t) === other && Math.hypot(t.x - u.x, t.y - u.y) < (420 + t.level * 60) * hide) || towers.some(w => this.side(w) === other && Math.hypot(w.x - u.x, w.y - u.y) < 2500)
      const was = u.seen & 1 << other
      u.seen = 1 << side | (seen ? 1 << other : 0)
      if (seen) {
        const old = this.ghosts[other]![u.id]
        if (!was && this.tick && (!old || this.tick - old.tick > 90 * RATE)) this.tell('seen', `Spotted ${this.code(u)}: ${this.guess(u)} at ${squareOf(u.x, u.y)}`, u.x, u.y, 1 << other, u.team, 1)
        this.ghosts[other]![u.id] = { x: Math.round(u.x), y: Math.round(u.y), tick: this.tick, men: Math.round(u.men / 50) * 50 }
      }
    }
  }
  guess(u: Unit) {
    return `${KINDS[u.kind]!.name.toLowerCase()}, about ${Math.max(20, Math.round(u.men / 50) * 50)} men`
  }
  sees(side: number, x: number, y: number) {
    return this.units.some(u => !u.gone && this.side(u) === side && Math.hypot(u.x - x, u.y - y) < this.sightOf(u)) || this.towns.some(t => this.side(t) === side && Math.hypot(t.x - x, t.y - y) < 420 + t.level * 60)
      || this.works.some(w => w.kind === 'balloon' && w.built >= 1 && this.side(w) === side && Math.hypot(w.x - x, w.y - y) < 2500)
  }
  closest(u: Unit, who: Who = 'enemy'): Unit | undefined {
    let best: Unit | undefined, least = Infinity
    const side = this.side(u)
    for (const o of this.units) {
      if (o.gone || o.routing || this.side(o) === side || !(o.seen & 1 << side) || !this.is(o, who)) continue
      const d = Math.hypot(o.x - u.x, o.y - u.y)
      if (d < least) [best, least] = [o, d]
    }
    return best
  }
  is(u: Unit, who: Who) {
    return who === 'enemy' || armOf(u) === who || (who === 'foot' && armOf(u) === 'work')
  }

  // ——— Conditions ———

  /** Names in a condition are looked up when the order is read; here they are ids or places already. */
  test(cond: Cond, units: Unit[], team: number, born: number): boolean {
    switch (cond.k) {
      case 'all': return cond.of.every(c => this.test(c, units, team, born))
      case 'any': return cond.of.some(c => this.test(c, units, team, born))
      case 'not': return !this.test(cond.of, units, team, born)
      default: return this.leaf(cond, units, team, born)
    }
  }
  private subject(of: string | undefined, units: Unit[]) {
    if (of === undefined || !of.startsWith('#')) return units
    return of.slice(1).split(',').map(id => this.byId.get(Number(id)) ?? GONE)
  }
  private leaf(c: Leaf, units: Unit[], team: number, born: number): boolean {
    const side = this.teams[team]!.side
    switch (c.k) {
      case 'always': return true
      case 'after': return this.tick - born >= c.seconds * RATE
      case 'signal': return (this.teams.some(t => t.side === side && (t.signals[c.name] ?? -1) >= born))
      case 'town': {
        const t = this.towns.find(t => t.name === c.town)!
        return c.what === 'attacked' ? t.alarm > 0 : c.what === 'taken' ? this.side(t) === side : this.side(t) !== side
      }
      case 'reaches': {
        const [x, y] = c.place.split(',').map(Number) as [number, number]
        return this.subject(c.of, units).some(u => !u.gone && Math.hypot(u.x - x, u.y - y) < 130)
      }
      case 'within':
      case 'beyond': {
        const from = c.of?.startsWith('@') ? [c.of.slice(1).split(',').map(Number)].map(([x, y]) => ({ x: x!, y: y! })) : this.subject(c.of, units).filter(u => !u.gone)
        const near = from.some(p => this.units.some((o) => {
          if (o.gone || o.routing || this.side(o) === side || !(o.seen & 1 << side) || !this.is(o, c.who)) return false
          // To the nearest edge of its front, because lines are long
          return Math.hypot(o.x - p.x, o.y - p.y) - sizeOf(o)[0] * 0.3 < c.m
        }))
        return c.k === 'within' ? near : !near
      }
      case 'stat': {
        return this.subject(c.of, units).some((u) => {
          if (u.gone) return c.below
          if (this.side(u) !== side && !(u.seen & 1 << side)) return false
          const n = c.what === 'resolve' ? this.resolve(u) : c.what === 'men' ? u.men / u.most * 100 : c.what === 'powder' ? u.powder : u.tired
          return c.below ? n < c.n : n > c.n
        })
      }
      case 'state': {
        const list = this.subject(c.of, units), known = (u: Unit) => this.side(u) === side || !!(u.seen & 1 << side)
        if (c.what === 'dies') return list.some(u => u.gone)
        if (c.what === 'breaks') return list.some(u => u.gone || (u.routing && known(u)))
        if (c.what === 'seen') return list.some(u => !u.gone && !!(u.seen & 1 << side))
        const here = list.filter(u => !u.gone)
        if (c.what === 'arrives' || c.what === 'idle') return here.length > 0 && here.every(u => this.side(u) === side && this.arrived(u)) && this.tick - born > RATE
        return here.some(u => known(u) && (c.what === 'fights' ? u.melee > 0 : c.what === 'flanked' ? u.flanked > 0 : u.shot > 0))
      }
    }
  }
  arrived(u: Unit) {
    return !u.task || (!u.task.path.length && !['attack', 'assault', 'charge', 'occupy', 'pursue', 'build', 'breach', 'raze'].includes(u.task.do)) || !!u.task.near
  }
  resolve(u: Unit) {
    return Math.round(clamp(u.nerve / this.nerveOf(u.team, u.kind) * 100, 0, 100))
  }

  // ——— One tick ———

  step() {
    if (this.won >= 0) return
    this.tick++
    this.flashes = []
    this.units = this.units.filter((u) => {
      if (u.gone) this.byId.delete(u.id)
      return !u.gone
    })
    if (this.tick % 5 === 0) this.look()
    this.measure()
    this.post()
    for (const u of this.units) if (!u.gone && !u.routing && (u.id + this.tick) % 2 === 0) this.officer(u)
    if (this.tick % 2 === 0) this.planned()
    for (const u of this.units) if (!u.gone) this.act(u)
    for (const u of this.units) if (!u.gone) this.settle(u)
    for (const w of this.works) if (w.hp <= 0) this.tell('ruined', `A ${WORKS[w.kind].name.toLowerCase()} of ${this.teams[w.team]!.name} was destroyed at ${squareOf(w.x, w.y)}`, w.x, w.y, 3, w.team, 2)
    this.works = this.works.filter(w => w.hp > 0)
    if (this.tick % RATE === 0) {
      for (const [team, t] of this.teams.entries()) {
        const owed = this.wages(team) / 60
        if (owed > t.store.gold && !t.unpaid && !t.out) this.tell('unpaid', `The chest of ${t.name} is empty: the army isn't paid and loses heart`, t.hq.x, t.hq.y, 1 << t.side, team, 5, true)
        t.unpaid = owed > t.store.gold
        t.store.gold = Math.max(0, t.store.gold - owed)
        this.begin(team)
        for (const row of Object.values(t.bled)) for (const k of [0, 1] as const) row[k] *= 59 / 60
      }
    }
    for (const t of this.towns) this.live(t)
    this.quarters()
    this.judge()
  }
  /** The closest enemy of each unit, edge to edge. This is the heaviest sum of a tick, so it works on plain numbers and skips everybody who can't be closer. */
  private measure() {
    const list = this.units, n = list.length, sides = list.map(u => this.side(u)), spines = list.map(u => this.spine(u)), half = spines.map(s => Math.hypot(s[2] - s[0], s[3] - s[1]) / 2 + s[4])
    const least = new Float64Array(n).fill(9999), foe = new Int32Array(n).fill(-1)
    for (let a = 0; a < n; a++) {
      const u = list[a]!
      if (u.gone) continue
      for (let b = a + 1; b < n; b++) {
        const o = list[b]!
        if (sides[a] === sides[b] || o.gone) continue
        const dx = o.x - u.x, dy = o.y - u.y, far = dx * dx + dy * dy, worst = Math.max(o.routing ? -99 : least[a]!, u.routing ? -99 : least[b]!) + half[a]! + half[b]!
        if (far > 1.7e6 || (worst > 0 ? far > worst * worst : true)) continue
        const gap = apart(spines[a]!, spines[b]!)
        if (!o.routing && gap < least[a]!) {
          least[a] = gap
          foe[a] = b
        }
        if (!u.routing && gap < least[b]!) {
          least[b] = gap
          foe[b] = a
        }
      }
    }
    this.near = list.map((_, i) => ({ foe: foe[i]! < 0 ? -1 : list[foe[i]!]!.id, gap: least[i]! }))
    this.index.clear()
    list.forEach((u, i) => this.index.set(u.id, i))
  }
  private index = new Map<number, number>()
  nearest(u: Unit) {
    return this.near[this.index.get(u.id) ?? -1] ?? { foe: -1, gap: 9999 }
  }
  private spine(u: Unit): Spine {
    const [front, depth] = sizeOf(u), half = Math.abs(front - depth) / 2, [ax, ay] = front >= depth ? [-u.fy, u.fx] : [u.fx, u.fy]
    return [u.x - ax * half, u.y - ay * half, u.x + ax * half, u.y + ay * half, Math.min(front, depth) / 2]
  }
  /** Open ground between two units, below zero when they touch */
  gap(a: Unit, b: Unit) {
    return apart(this.spine(a), this.spine(b))
  }

  private post() {
    for (const r of this.riders) {
      const t = this.teams[r.team]!, alive = r.units.flatMap(id => this.byId.get(id) ?? []).filter(u => !u.gone)
      const to: Point = r.back || !alive.length ? [t.hq.x, t.hq.y] : [alive.reduce((s, u) => s + u.x, 0) / alive.length, alive.reduce((s, u) => s + u.y, 0) / alive.length]
      r.to = to
      const dx = to[0] - r.x, dy = to[1] - r.y, far = Math.hypot(dx, dy), pace = this.ride(r.team) / RATE
      if (far > pace) {
        r.x += dx / far * pace
        r.y += dy / far * pace
      } else if (r.back || !alive.length) {
        t.riders++
        r.to = [-1, -1]
        continue
      } else {
        for (const load of r.loads) this.deliver(r.team, load)
        r.loads = []
        r.back = true
      }
      const side = t.side
      for (const u of this.units) {
        if (u.gone || u.routing || this.side(u) === side) continue
        const reach = armOf(u) === 'horse' ? 110 : 55
        if (Math.abs(u.x - r.x) > reach || Math.hypot(u.x - r.x, u.y - r.y) > reach || this.roll() > 0.06) continue
        const said = letters(r.loads)
        this.tell('rider', r.loads.length ? `A rider for ${r.label} was caught at ${squareOf(r.x, r.y)}. Lost orders: ${said}` : `A rider was caught at ${squareOf(r.x, r.y)}`, r.x, r.y, 1 << side, r.team, 5, true)
        this.tell('caught', r.loads.length ? `${this.label(u, 1 - side)} caught a rider. His papers said: ${said}` : `${this.label(u, 1 - side)} caught a rider on his way back`, r.x, r.y, 1 << (1 - side), u.team, 5, true)
        r.to = [-1, -1]
        t.late.push(this.tick + 60 * RATE)
        break
      }
    }
    this.riders = this.riders.filter(r => r.to[0] >= 0)
    // A lost rider is replaced after a minute.
    for (const t of this.teams) {
      t.riders += t.late.filter(at => at <= this.tick).length
      t.late = t.late.filter(at => at > this.tick)
    }
  }
  private quarters() {
    for (const [i, t] of this.teams.entries()) {
      const { hq } = t
      if (hq.goal) {
        const [gx, gy] = hq.goal, far = Math.hypot(gx - hq.x, gy - hq.y), pace = 14 / RATE
        if (far < pace) hq.goal = null
        else {
          hq.x += (gx - hq.x) / far * pace
          hq.y += (gy - hq.y) / far * pace
        }
      }
      const raider = this.units.find(u => !u.gone && !u.routing && this.side(u) !== t.side && Math.hypot(u.x - hq.x, u.y - hq.y) < 90)
      if (!raider || t.out || this.tick - (hq.fled ?? -FLIGHT) < FLIGHT) continue
      // To the nearest place without enemies: a town, our own people, or the edge of the land behind it.
      const calm = (p: { x: number; y: number }) => Math.hypot(p.x - hq.x, p.y - hq.y) > 500 && !this.units.some(u => !u.gone && !u.routing && this.side(u) !== t.side && Math.hypot(u.x - p.x, u.y - p.y) < 400)
      const near = (list: { x: number; y: number }[]) => list.filter(calm).sort((a, b) => Math.hypot(a.x - hq.x, a.y - hq.y) - Math.hypot(b.x - hq.x, b.y - hq.y))[0], edge = t.side ? this.land.w - 200 : 200
      const safe = near(this.towns.filter(o => this.side(o) === t.side)) ?? near(this.of(i).filter(u => !u.routing)) ?? near([0.1, 0.3, 0.5, 0.7, 0.9].map(part => ({ x: edge, y: this.land.h * part }))) ?? { x: edge, y: this.land.h / 2 }
      this.tell('hq', `The headquarters of ${t.name} was overrun`, hq.x, hq.y, 3, i, 10, true)
      for (const u of this.units) if (this.side(u) === t.side) u.nerve = Math.max(5, u.nerve - 12)
      const lost = Math.ceil(t.store.gold * 0.3)
      t.store.gold = Math.max(0, Math.floor(t.store.gold) - lost)
      this.tell('fled', `Our staff got away to ${squareOf(safe.x, safe.y)} and lost ${lost} gold${hq.goal ? `. Its ride to ${squareOf(...hq.goal)} is off: order it again when it is safe` : ''}`, safe.x, safe.y, 1 << t.side, i, 0)
      Object.assign(hq, { x: safe.x, y: safe.y, goal: null, fled: this.tick })
    }
  }
  private judge() {
    for (const [i, t] of this.teams.entries()) {
      const out = !this.towns.some(o => o.team === i) && !this.units.some(u => u.team === i && !u.gone)
      if (out && !t.out) this.tell('out', `${t.name} has nothing left`, t.hq.x, t.hq.y, 3, i, 10, true)
      t.out = out
    }
    for (const side of [0, 1]) {
      if (!this.teams.filter(t => t.side !== side).every(t => t.out)) continue
      if (!this.teams.some(t => t.side === side && !t.out)) continue
      // Everything is everything: a town that nobody holds still has to be taken, unless the others gave up.
      if (!this.towns.every(t => this.side(t) === side) && !this.teams.some(t => t.side !== side && t.yielded)) continue
      this.won = side
      this.tell('won', `${SIDES[side]} holds everything. The war is over.`, this.land.w / 2, this.land.h / 2, 3, -1, 10, true)
    }
  }
  surrender(team: number) {
    this.teams[team]!.yielded = true
    for (const u of this.of(team)) u.gone = true
    const heir = this.teams.findIndex((t, i) => i !== team && t.side === this.teams[team]!.side && !t.out), winner = this.teams.findIndex((t, i) => i !== team && t.side !== this.teams[team]!.side && !t.out)
    for (const t of this.towns) if (t.team === team) Object.assign(t, { team: heir >= 0 ? heir : winner, jobs: [], taking: 0 })
    this.tell('surrender', `${this.teams[team]!.name} laid down its arms`, this.teams[team]!.hq.x, this.teams[team]!.hq.y, 3, team, 10, true)
    this.judge()
  }

  private officer(u: Unit) {
    // In camp nobody jumps at shadows, but what was ordered there counts.
    if (u.camp && !u.given && !this.close(u, 400)) return
    for (const [i, rule] of u.rules.entries()) {
      if (!fits(u, rule) && u.before?.rule !== i) continue
      const again = (u.ruled[i] ?? -99999) + rule.wait * RATE
      if (u.before?.rule === i) {
        if (this.test(rule.when, [u], u.team, this.tick)) {
          u.before.calm = 0
          return
        }
        // Wait until it has been quiet for a while.
        if (++u.before.calm < 8) return
        const { task, files, square, gap, ranks = 2 } = u.before
        u.before = null
        this.reshape(u, { files: Math.min(files, Math.ceil(u.men / ranks)), square, gap })
        u.task = task
        u.ruled[i] = this.tick
        return
      }
      if (this.tick < again || (u.before && u.before.rule < i) || !this.test(rule.when, [u], u.team, u.ruled[i] ?? u.given ?? -1)) continue
      u.ruled[i] = this.tick
      this.apply([u.id], rule.order, i)
      return
    }
  }
  private close(u: Unit, m: number) {
    return this.nearest(u).gap < m
  }
  private planned() {
    const due: Plan[] = []
    this.plans = this.plans.filter((p) => {
      const units = p.units.flatMap(id => this.byId.get(id) ?? []).filter(u => !u.gone)
      if (!units.length) return false
      if (p.each) {
        for (const u of units) {
          if (!this.test(p.when, [u], p.team, p.born)) continue
          due.push({ ...p, units: [u.id] })
          p.units = p.units.filter(id => id !== u.id)
        }
        return p.units.length > 0
      }
      if (!this.test(p.when, units, p.team, p.born)) return true
      due.push(p)
      return false
    })
    for (const p of due) {
      if (p.label && !p.label.startsWith('then')) this.tell('plan', `Now it happens: ${p.label}`, this.byId.get(p.units[0]!)?.x ?? 0, this.byId.get(p.units[0]!)?.y ?? 0, 1 << this.teams[p.team]!.side, p.team, 0)
      this.apply(p.units, p.order)
    }
  }

  private pace(u: Unit, charging: boolean) {
    const kind = KINDS[u.kind]!, { arm } = kind, ground = this.land.ground(u.x, u.y), front = sizeOf(u)[0]
    let v = charging ? kind.charge : kind.speed
    if (u.square) v *= 0.3
    else if (arm === 'foot' && !charging) v *= 1 + (front < 12 ? 0.75 : front < 45 ? 0.5 : 0) * (1 - looseness(u) * 0.6)
    // Guns go by limber, or the crews push them.
    else if (arm === 'guns') v *= limbered(u) ? 1.1 : 0.7
    else if (arm === 'horse' && !charging && front < 60) v *= 1.15
    if (ground === WOOD) v *= { foot: u.kind === LIGHT ? 0.85 : 0.6, horse: 0.35, guns: 0.25, work: 0.8 }[arm]
    else if (this.land.onRoad(u.x, u.y)) v *= (arm === 'guns' ? limbered(u) : front < 45) ? 1.3 : 1.05
    const up = this.land.high(u.x + u.fx * 30, u.y + u.fy * 30) - this.land.high(u.x, u.y)
    v *= clamp(1 - up / 16, 0.55, 1.1)
    if (ground === WATER && this.land.crossings.some(c => c.ford && Math.abs(c.y - u.y) < 60)) v *= 0.5
    if (this.works.some(w => w.kind === 'abatis' && w.built >= 1 && Math.hypot(w.x - u.x, w.y - u.y) < 70)) v *= arm === 'horse' ? 0.1 : 0.5
    if (u.morph) v *= u.camp ? 0 : 0.35
    return v * (1 - u.tired * 0.004) * (this.has(u.team, 'logistics') ? 1.15 : 1)
  }
  /**
   * Turns a unit, and the only place that does. Who it looks at can change every tick, so it goes by the average of the last second, and a front that is nearly right stays:
   * nobody dances on the spot.
   */
  private wheel(u: Unit, to: Point, most: number) {
    const long = Math.hypot(...to)
    if (!long) return
    const [x, y] = u.want ?? [u.fx, u.fy], want: Point = u.want = [x * 0.76 + to[0] / long * 0.24, y * 0.76 + to[1] / long * 0.24], sure = Math.hypot(...want), off = Math.atan2(u.fx * want[1] - u.fy * want[0], u.fx * want[0] + u.fy * want[1])
    // As long as they can't agree, or would turn back from a turn they just made, they stand.
    if (sure > 0.4 && Math.abs(off) > (u.wheels ? 0.03 : 0.16) && (this.tick >= (u.still ?? 0) || off > 0 === u.right)) {
      if (!u.wheels || off > 0 !== u.right) u.still = this.tick + 2 * RATE
      u.wheels = true
      u.right = off > 0;
      [u.fx, u.fy] = turn(u.fx, u.fy, want[0] / sure, want[1] / sure, most)
    } else u.wheels = false
  }
  private walk(u: Unit, [x, y]: Point, pace: number, face?: Point) {
    const dx = x - u.x, dy = y - u.y, far = Math.hypot(dx, dy)
    if (far < 0.5) return true
    const step = Math.min(far, pace / RATE), backwards = !!face, look: Point = face ?? [dx / far, dy / far]
    // A wide front wheels slowly.
    const most = (armOf(u) === 'guns' ? 0.5 : clamp(26 / sizeOf(u)[0], 0.12, 1)) * 1.6 / RATE;
    // A square has a front on every side.
    if (!u.square) this.wheel(u, look, most)
    // Back where they came from: nobody wheels a whole line around for that, everybody turns where he stands.
    if (armOf(u) === 'foot' && !u.square && !u.melee && u.want && u.fx * look[0] + u.fy * look[1] < -0.8 && u.want[0] * look[0] + u.want[1] * look[1] > 0.35) {
      u.fx = -u.fx
      u.fy = -u.fy
      u.wheels = false
      u.still = this.tick + 3 * RATE
    }
    const ahead = u.square ? 1 : u.fx * dx / far + u.fy * dy / far, slow = backwards ? 0.6 : far < 50 ? Math.max(0.5, ahead) : clamp(ahead * 1.3, 0.12, 1)
    const nx = u.x + dx / far * step * slow, ny = u.y + dy / far * step * slow
    if (this.land.ground(nx, ny) === WATER && !this.bridged(nx, ny)) {
      // Off the bridge: find the way again.
      if (u.task?.do === 'bombard') u.task.path = []
      else if (u.task) u.task.path = this.route([u.x, u.y], [u.task.x, u.task.y], u.task.stops?.map((s): Point => [s.x, s.y]))
      const bank = this.land.bank(u.x, u.y)
      u.x += bank * pace / RATE
      return false
    }
    const walled = this.towns.find(t => t.walls > 0 && t.buildings.walls && this.side(t) !== this.side(u) && Math.hypot(t.x - nx, t.y - ny) < 150)
    if (walled && Math.hypot(walled.x - u.x, walled.y - u.y) >= 149) return true
    u.speed = Math.hypot(nx - u.x, ny - u.y) * RATE
    u.x = clamp(nx, 10, this.land.w - 10)
    u.y = clamp(ny, 10, this.land.h - 10)
    return far <= step
  }

  /** Walk to a place that may lie over the river or behind a bend of it. */
  private toward(u: Unit, to: Point, pace: number, face?: Point) {
    const way = this.route([u.x, u.y], to), next = way.find(p => Math.hypot(p[0] - u.x, p[1] - u.y) > 20) ?? to
    return this.walk(u, next, pace, next === to ? face : undefined)
  }
  /** Where guns can hit a place from: without a hill in between, without going further than they must and, if they can, on this side of the river */
  battery(u: { x: number; y: number }, aim: Point, reach: number, over = false): Point {
    const dx = u.x - aim[0], dy = u.y - aim[1], far = Math.hypot(dx, dy), blind = (p: Point) => !over && !this.land.clear(...p, ...aim)
    if (far <= reach && !blind([u.x, u.y])) return [u.x, u.y]
    const from = bearing(dx, dy)
    let best: Point = far <= reach ? [u.x, u.y] : aim, least = far <= reach ? BLIND : Infinity
    for (const turned of [0, 12, -12, 25, -25, 40, -40, 60, -60, 90, -90, 130, -130, 180]) {
      for (const part of [1, 0.75, 0.5]) {
        const [fx, fy] = facing(from + turned), p: Point = [aim[0] + fx * reach * part, aim[1] + fy * reach * part]
        if (p[0] < 30 || p[1] < 30 || p[0] > this.land.w - 30 || p[1] > this.land.h - 30) continue
        const ground = this.land.ground(...p)
        if (ground === WATER) continue
        let at: Point = [u.x, u.y], long = (ground === WOOD ? 300 : 0) + (blind(p) ? BLIND : 0)
        for (const q of this.route(at, p)) {
          long += Math.hypot(q[0] - at[0], q[1] - at[1])
          at = q
        }
        if (long < least - 1) [best, least] = [p, long]
      }
      if (least < (far - reach) * 1.15) break
    }
    return best
  }

  private act(u: Unit) {
    const kind = KINDS[u.kind]!, { arm } = kind
    u.speed = 0
    u.shot += u.shot > 0 ? -1 : u.shot < 0 ? 1 : 0
    u.flanked = Math.max(0, u.flanked - 1)
    u.melee = Math.max(0, u.melee - 1)
    if (u.load > 0) u.load--
    if (u.morph && !--u.morph) u.camp = false
    if (u.routing) return this.run(u)
    const { foe: foeId, gap } = this.nearest(u), foe = this.byId.get(foeId)
    // Enemies who touch each other fight.
    if (foe && gap < 3) {
      this.fight(u, foe)
      if (armOf(foe) !== 'guns' || arm !== 'horse') return
    }
    const { task } = u
    if (!task) return this.stand(u, foe, gap)
    const target = task.target >= 0 ? this.byId.get(task.target) : undefined, known = target && !target.gone && target.seen & 1 << this.side(u) ? target : undefined
    switch (task.do) {
      case 'move':
      case 'retreat':
      case 'hold':
      case 'rest':
        if (task.path.length) this.along(u, task, task.do === 'retreat' && gap < 400 && arm !== 'horse' && Math.hypot(task.x - u.x, task.y - u.y) < 300 && foe ? [foe.x - u.x, foe.y - u.y] : undefined)
        else this.stand(u, foe, gap, [task.fx, task.fy])
        break
      case 'pursue': {
        const prey = this.runner(u, task)
        if (prey) {
          task.near = false
          const run = Math.hypot(prey.x - u.x, prey.y - u.y) < 260 && u.tired < 92
          if (run) u.tired = Math.min(100, u.tired + 0.4)
          this.toward(u, [prey.x, prey.y], this.pace(u, run))
        } else if (task.path.length) this.along(u, task)
        else {
          task.near = true
          this.stand(u, foe, gap, [task.fx, task.fy])
        }
        break
      }
      case 'attack':
      case 'assault':
      case 'occupy':
      case 'charge': {
        // First the way there; then the target, or whoever is closest to the place.
        const prey = known ?? (Math.hypot(task.x - u.x, task.y - u.y) < 450 || gap < 200 ? this.prey(u, task) : undefined)
        if (!prey) {
          if (task.target >= 0 && !known) {
            const ghost = this.ghosts[this.side(u) as 0 | 1][task.target]
            if (target?.routing || !target || target.gone || (ghost && Math.hypot(ghost.x - u.x, ghost.y - u.y) < 120)) task.target = -1
          }
          if (task.path.length) this.along(u, task)
          else {
            // A town only falls to people who stand in it, so nobody stays outside in a neat line.
            const town = task.do === 'occupy' ? this.towns.find(t => this.side(t) !== this.side(u) && t.walls <= 0 && Math.hypot(t.x - task.x, t.y - task.y) < 600) : undefined
            if (town && Math.hypot(town.x - u.x, town.y - u.y) > TOWN * 0.6) {
              this.toward(u, [town.x, town.y], this.pace(u, false))
              break
            }
            task.near = !town
            this.stand(u, foe, gap, [task.fx, task.fy])
          }
          break
        }
        task.near = false
        this.close_in(u, task, prey)
        break
      }
      case 'threaten': {
        const prey = known ?? this.prey(u, task)
        if (!prey) {
          if (task.path.length) this.along(u, task)
          break
        }
        const dx = u.x - prey.x, dy = u.y - prey.y, far = Math.hypot(dx, dy) || 1
        u.going = Math.abs(far - task.keep) > (u.going ? 8 : 30)
        if (u.going) this.toward(u, [prey.x + dx / far * task.keep, prey.y + dy / far * task.keep], this.pace(u, false), [-dx / far, -dy / far])
        else this.stand(u, foe, gap, [-dx / far, -dy / far])
        break
      }
      case 'skirmish': {
        const prey = known ?? foe
        if (!prey || gap > 900) {
          if (task.path.length) this.along(u, task)
          break
        }
        const dx = u.x - prey.x, dy = u.y - prey.y, far = Math.hypot(dx, dy) || 1, open = this.gap(u, prey)
        if (open < task.keep * 0.7) {
          this.walk(u, [u.x + dx / far * 60, u.y + dy / far * 60], this.pace(u, false) * 1.2, [-dx / far, -dy / far])
          if (arm !== 'guns') this.shoot(u, prey, open, 0.6)
        }
        else if (open > task.keep * 1.15) this.toward(u, [prey.x, prey.y], this.pace(u, false))
        else this.stand(u, prey, open)
        break
      }
      case 'bombard': {
        const aim: Point = known ? [known.x, known.y] : [task.x, task.y], far = Math.hypot(aim[0] - u.x, aim[1] - u.y)
        const near = far <= kind.range * 0.92
        if (near && (curved(u) || this.land.clear(u.x, u.y, ...aim))) task.path = []
        else if (!task.path.length && (this.tick + u.id) % (near ? 10 * RATE : RATE) === 0) {
          const spot = this.battery(u, aim, kind.range * 0.85, curved(u))
          if (Math.hypot(spot[0] - u.x, spot[1] - u.y) > 25) task.path = this.route([u.x, u.y], spot)
        }
        if (task.path.length) this.along(u, task)
        else if (near) {
          // Nobody left to shoot at: then what they built there
          const work = (u.laid?.id ?? -1) < 0 && this.works.find(w => w.built > 0 && this.side(w) !== this.side(u) && Math.hypot(w.x - aim[0], w.y - aim[1]) < 90 && this.sees(this.side(u), w.x, w.y))
          if (work && u.fire.how !== 'never') this.pound(u, work)
          else this.stand(u, foe, gap, [(aim[0] - u.x) / (far || 1), (aim[1] - u.y) / (far || 1)])
        }
        break
      }
      case 'follow': {
        const lead = target
        if (!lead || lead.gone) {
          u.task = null
          break
        }
        const x = lead.x - lead.fx * (task.keep || 120), y = lead.y - lead.fy * (task.keep || 120)
        const behind = Math.hypot(x - u.x, y - u.y)
        if (behind > 60) u.tired = Math.min(100, u.tired + 0.02)
        u.going = behind > (u.going ? 8 : 35)
        if (u.going) this.toward(u, [x, y], this.pace(u, false) * (behind > 60 ? 1.1 : 1), behind < 110 ? [lead.fx, lead.fy] : undefined)
        else this.stand(u, foe, gap, [lead.fx, lead.fy])
        break
      }
      case 'build': {
        const work = this.works.find(w => w.id === task.work)
        if (!work) {
          u.task = null
          break
        }
        if (task.path.length) {
          this.along(u, task)
          break
        }
        if (work.owed) {
          // It is paid when the work begins. Without money the engineers wait beside it.
          const { store } = this.teams[u.team]!
          if (store.gold < work.owed) break
          store.gold -= work.owed
          work.owed = 0
        }
        work.built = Math.min(1, work.built + 1 / (WORKS[work.kind].time * RATE) * u.men / u.most)
        if (work.built >= 1) {
          this.tell('work', `${WORKS[work.kind].name} finished at ${squareOf(work.x, work.y)}`, work.x, work.y, 1 << this.side(u), u.team, 2, true)
          u.task = null
        }
        break
      }
      case 'breach': {
        const town = this.towns.filter(t => this.side(t) !== this.side(u) && t.walls > 0).sort((a, b) => Math.hypot(a.x - task.x, a.y - task.y) - Math.hypot(b.x - task.x, b.y - task.y))[0]
        if (!town || Math.hypot(town.x - task.x, town.y - task.y) > 400) {
          u.task = null
          break
        }
        const reach = arm === 'guns' ? kind.range * 0.8 : 165, far = Math.hypot(town.x - u.x, town.y - u.y)
        if (arm === 'guns') {
          // Ball needs a clear line to a wall too.
          const near = far <= reach && (curved(u) || this.land.clear(u.x, u.y, town.x, town.y))
          if (!near && (!task.spot || (this.tick + u.id) % (10 * RATE) === 0)) task.spot = this.battery(u, [town.x, town.y], kind.range * BREACH, curved(u))
          if (!near && task.spot && Math.hypot(task.spot[0] - u.x, task.spot[1] - u.y) > 20) {
            this.toward(u, task.spot, this.pace(u, false))
            break
          }
        } else if (far > reach) {
          this.toward(u, [town.x, town.y], this.pace(u, false))
          break
        }
        this.wheel(u, [(town.x - u.x) / far, (town.y - u.y) / far], 0.2)
        if (arm === 'guns') {
          if (limbered(u)) this.reshape(u, 'line')
          if (u.load > 0 || u.morph || u.powder < 1) break
          const wall = curved(u) ? undefined : this.masked(u, town)
          u.laid = { id: -1, why: wall, tick: this.tick }
          if (wall) break
          this.boom(u, town.x, town.y, curved(u))
          this.batter(town, ({ [SIEGE]: 62, [HEAVY_GUNS]: 12, [HOWITZERS]: 14, [ROCKETS]: 8 }[u.kind] ?? 7) * this.manned(u))
        } else if (u.kind === ENGINEERS && this.tick % RATE === 0) this.batter(town, 2.4 * u.men / u.most)
        break
      }
      case 'raze': {
        const work = this.works.filter(w => w.built > 0 && Math.hypot(w.x - task.x, w.y - task.y) < 150 && (this.side(w) === this.side(u) ? w.team === u.team : this.sees(this.side(u), w.x, w.y))).sort((a, b) => Math.hypot(a.x - task.x, a.y - task.y) - Math.hypot(b.x - task.x, b.y - task.y))[0]
        if (task.path.length && !(work && Math.hypot(work.x - u.x, work.y - u.y) < 45)) this.along(u, task)
        else if (!work) u.task = null
        else if (Math.hypot(work.x - u.x, work.y - u.y) > 45) this.toward(u, [work.x, work.y], this.pace(u, false))
        else if (this.tick % RATE === 0) work.hp -= (u.kind === ENGINEERS ? 20 : 8) * u.men / u.most
        break
      }
    }
  }
  /** The share of its guns that can fire: only those that stand in front */
  private manned(u: Unit) {
    return Math.min(gunsOf(u), u.files) / (u.kind === HEAVY_GUNS ? 10 : 8)
  }
  /** Guns at something that was built */
  private pound(u: Unit, work: Work) {
    const far = Math.hypot(work.x - u.x, work.y - u.y) || 1;
    this.wheel(u, [(work.x - u.x) / far, (work.y - u.y) / far], 0.1)
    if (limbered(u)) this.reshape(u, 'line')
    if (u.load > 0 || u.morph || u.powder < 1 || (!curved(u) && this.masked(u, work))) return
    this.boom(u, work.x, work.y, curved(u))
    work.hp -= 8 * this.manned(u) * (u.kind === SIEGE ? 6 : 3)
  }
  private batter(town: Town, hits: number) {
    town.walls -= hits * (0.7 + this.roll() * 0.6)
    town.alarm = 30
    if (town.walls > 0) return
    town.walls = 0
    town.buildings.walls = 0
    this.tell('breach', `The walls of ${town.name} are breached`, town.x, town.y, 3, town.team, 9, true)
  }
  private along(u: Unit, task: Task, face?: Point) {
    if (task.pause) {
      if (this.tick < task.pause) {
        const { foe, gap } = this.nearest(u)
        return this.stand(u, this.byId.get(foe), gap, [task.stops?.[0]?.fx ?? task.fx, task.stops?.[0]?.fy ?? task.fy])
      }
      task.pause = undefined
      task.stops?.shift()
    }
    const next = task.path[0]!, last = task.path.length === 1, far = Math.hypot(next[0] - u.x, next[1] - u.y)
    const look = face && Math.hypot(...face) > 0 ? [face[0] / Math.hypot(...face), face[1] / Math.hypot(...face)] as Point : undefined
    if (this.walk(u, next, this.pace(u, false) * task.pace, look) || (!last && far < 45)) {
      task.path.shift()
      this.reached(u, task, next)
    }
    if (task.pace > 1) u.tired = Math.min(100, u.tired + 0.05)
    const { foe, gap } = this.nearest(u), other = this.byId.get(foe)
    // Light infantry in a loose screen and everybody who steps back can shoot on the move.
    if (other && (look || (u.gap > 1.8 && u.kind === LIGHT))) this.shoot(u, other, gap, 0.6)
  }
  /** What was asked at this point of the way */
  private reached(u: Unit, task: Task, [x, y]: Point) {
    const stop = task.stops?.[0]
    if (stop && stop.x === x && stop.y === y) {
      if (stop.shape) this.reshape(u, stop.shape)
      if (stop.pace) task.pace = stop.pace
      if (stop.wait && task.path.length) task.pause = this.tick + stop.wait * RATE
      else task.stops!.shift()
    }
    if (task.path.length || !task.round) return
    // A patrol begins again.
    task.stops = task.round.slice(0, -1)
    task.path = this.route([u.x, u.y], [task.x, task.y], task.stops.map((s): Point => [s.x, s.y]))
  }
  private prey(u: Unit, task: Task): Unit | undefined {
    let best: Unit | undefined, least = Infinity
    const side = this.side(u), mine = armOf(u)
    // Blown horses don't look for somebody else to charge.
    if (task.do === 'charge' && u.tired > 88 && !u.melee && task.target < 0) {
      u.task = null
      return
    }
    for (const o of this.units) {
      if (o.gone || o.routing || this.side(o) === side || !(o.seen & 1 << side)) continue
      const d = Math.hypot(o.x - u.x, o.y - u.y), place = Math.hypot(o.x - task.x, o.y - task.y)
      if (place > (task.do === 'occupy' ? 400 : 600) && d > (task.do === 'occupy' ? 200 : 260)) continue
      const worth = d + place * 0.3 + (mine === 'horse' ? (o.square ? 900 : armOf(o) === 'guns' ? -150 : 0) : 0) + (mine === 'guns' && (o.square || ranksOf(o) > 6) ? -150 : 0)
      if (worth < least) [best, least] = [o, worth]
    }
    return best
  }
  /** Somebody who runs away, near the place where the hunt is */
  private runner(u: Unit, task: Task): Unit | undefined {
    let best: Unit | undefined, least = Infinity
    const side = this.side(u)
    for (const o of this.units) {
      if (o.gone || !o.routing || this.side(o) === side || !(o.seen & 1 << side) || Math.hypot(o.x - task.x, o.y - task.y) > task.keep) continue
      const d = Math.hypot(o.x - u.x, o.y - u.y)
      if (d < least) [best, least] = [o, d]
    }
    return best
  }
  private close_in(u: Unit, task: Task, prey: Unit) {
    const kind = KINDS[u.kind]!, gap = this.gap(u, prey), dx = prey.x - u.x, dy = prey.y - u.y, far = Math.hypot(dx, dy) || 1, look: Point = [dx / far, dy / far]
    const behind = this.land.bank(u.x, u.y) !== this.land.bank(prey.x, prey.y)
    // Over the river: shoot across it when that is enough, or else go around by the bridge.
    if (behind && gap > 5) {
      if (!this.bridged(u.x, u.y) && task.do === 'attack' && kind.range && gap < kind.range * (armOf(u) === 'guns' ? 0.9 : 0.8)) this.stand(u, prey, gap, look)
      else this.toward(u, [prey.x, prey.y], this.pace(u, false))
      return
    }
    if (armOf(u) === 'guns') {
      if (gap > kind.range * 0.7) {
        task.spot = undefined
        return void this.walk(u, [prey.x, prey.y], this.pace(u, false))
      }
      // With a hill in between they look for a better place, and go closer when there is none.
      const blind = !curved(u) && u.laid?.why === 'a hill' && gap > 90
      if (!blind && !task.spot) return this.stand(u, prey, gap, look)
      if (!task.spot) {
        const spot = this.battery(u, [prey.x, prey.y], kind.range * 0.65)
        task.spot = Math.hypot(spot[0] - u.x, spot[1] - u.y) > 25 ? spot : [prey.x - look[0] * Math.max(80, far * 0.6), prey.y - look[1] * Math.max(80, far * 0.6)]
      }
      if (Math.hypot(task.spot[0] - u.x, task.spot[1] - u.y) > 15 && !this.land.clear(u.x, u.y, prey.x, prey.y)) return void this.toward(u, task.spot, this.pace(u, false))
      task.spot = undefined
      u.laid = undefined
      this.stand(u, prey, gap, look)
      return
    }
    const charge = task.do === 'charge' || armOf(u) === 'horse', shock = task.do === 'assault' && (gap < 70 || (gap < 110 && u.load > RATE * 2))
    if (charge || shock) {
      const run = gap < (armOf(u) === 'horse' ? 260 : 90) && u.tired < 92
      if (run) u.tired = Math.min(100, u.tired + (armOf(u) === 'horse' ? 0.9 : 0.6))
      this.walk(u, [prey.x, prey.y], this.pace(u, run) * (run ? 1 : task.pace))
      return
    }
    // Come into good range and stand there. An assault shoots once on the way in.
    const want = task.keep || (task.do === 'assault' ? 75 : kind.range * 0.62)
    if (ranksOf(u) > 4 && gap < kind.range * 2.2 && task.do === 'attack' && !task.shaped && !u.morph) this.reshape(u, u.kind === LIGHT ? 'loose' : 'line')
    if (gap > want) {
      this.walk(u, [prey.x, prey.y], this.pace(u, false) * task.pace)
      if (u.gap > 1.8 && u.kind === LIGHT) this.shoot(u, prey, gap, 0.6)
    } else this.stand(u, prey, gap, look)
  }
  /** Stand, turn to whoever is close, and shoot. */
  private stand(u: Unit, foe: Unit | undefined, gap: number, face?: Point) {
    const kind = KINDS[u.kind]!
    // Who rests leaves the muskets in the racks until somebody comes close or shoots.
    if (u.task?.do === 'rest' && gap > (kind.arm === 'guns' ? CANISTER : 90) && u.shot <= 0) foe = undefined
    else if (kind.arm === 'guns' && this.serve(u, foe, gap, face)) return
    const aim = foe && u.fire.target !== undefined ? this.byId.get(u.fire.target) : undefined
    const at = aim && !aim.gone && !aim.routing && this.gap(u, aim) < kind.range ? aim : foe, open = at === foe ? gap : at ? this.gap(u, at) : gap
    if (at && open < Math.max(kind.range, 140) && at.seen & 1 << this.side(u)) {
      const far = Math.hypot(at.x - u.x, at.y - u.y) || 1, look: Point = [(at.x - u.x) / far, (at.y - u.y) / far], ahead = u.fx * look[0] + u.fy * look[1]
      if (!u.square && ahead < 0.94) this.wheel(u, look, clamp(18 / sizeOf(u)[0], 0.06, 0.5) / RATE * 1.4)
      if (kind.range) this.shoot(u, at, open)
      return
    }
    if (face && !u.square) this.wheel(u, face, clamp(26 / sizeOf(u)[0], 0.1, 1) * 1.2 / RATE)
  }

  /** Guns get off their limbers when there is something to shoot at, and aim at somebody they can really hit. False when nobody is. */
  private serve(u: Unit, foe: Unit | undefined, gap: number, face?: Point) {
    const { range } = KINDS[u.kind]!, side = this.side(u), ordered = u.task?.do === 'bombard'
    if (u.files < gunsOf(u) && u.files < 3 && u.fire.how !== 'never' && (ordered || (foe && gap < range && foe.seen & 1 << side))) this.reshape(u, 'line')
    const fine = (o?: Unit) => !!o && !o.gone && !o.routing && !!(o.seen & 1 << side) && this.gap(u, o) < range
    let at = this.byId.get(u.laid?.id ?? -1)
    if (!u.laid || (this.tick + u.id) % RATE === 0 || this.tick - u.laid.tick > RATE || (u.laid.id >= 0 && !fine(at))) {
      u.laid = { ...this.lay(u, ordered ? [u.task!.x, u.task!.y] : undefined), tick: this.tick }
      at = this.byId.get(u.laid.id)
    }
    if (!at) {
      if (!face) return false;
      this.wheel(u, face, clamp(26 / sizeOf(u)[0], 0.1, 1) * 1.2 / RATE)
      return true
    }
    const far = Math.hypot(at.x - u.x, at.y - u.y) || 1, look: Point = [(at.x - u.x) / far, (at.y - u.y) / far]
    const ahead = u.fx * look[0] + u.fy * look[1]
    if (ahead < 0.94) this.wheel(u, look, clamp(18 / sizeOf(u)[0], 0.06, 0.5) / RATE * 1.4)
    this.shoot(u, at, this.gap(u, at))
    return true
  }
  /** Whoever is nearly upon them first, then the target they were given, then who is in reach of canister, then who is at the place they fire at, then the nearest. */
  private lay(u: Unit, place?: Point): { id: number; why?: string } {
    const { range } = KINDS[u.kind]!, { fire } = u, side = this.side(u), told = u.task?.do === 'bombard' ? u.task.target : -1, list: { o: Unit; rank: number }[] = []
    for (const o of this.units) {
      if (o.gone || o.routing || this.side(o) === side || !(o.seen & 1 << side) || Math.hypot(o.x - u.x, o.y - u.y) > range + 300) continue
      const gap = this.gap(u, o)
      if (gap >= range || (fire.hold && gap > fire.hold) || (fire.at && gap > 60 && !this.is(o, fire.at))) continue
      // Who they shoot at already stays the target until somebody is clearly closer.
      list.push({ o, rank: gap - (o.id === u.laid?.id ? 60 : 0) + (gap < CANISTER / 2 ? -4e4 : o.id === fire.target || o.id === told ? -3e4 : gap < CANISTER ? -2e4 : place && Math.hypot(o.x - place[0], o.y - place[1]) < 300 ? -1e4 : 0) })
    }
    list.sort((a, b) => a.rank - b.rank)
    let why: string | undefined
    for (const { o } of list.slice(0, 12)) {
      const wall = curved(u) ? undefined : this.masked(u, o)
      if (!wall) return { id: o.id }
      why ??= wall
    }
    return { id: -1, why: why ?? 'nobody' }
  }
  /** What keeps guns from hitting that spot: ball can't go through a hill, and nobody fires over his own men close by. */
  masked(u: { id: number; x: number; y: number; team: number }, to: { x: number; y: number }, muskets = false): string | undefined {
    if (!muskets && !this.land.clear(u.x, u.y, to.x, to.y)) return 'a hill'
    const dx = to.x - u.x, dy = to.y - u.y, d = Math.hypot(dx, dy) || 1, side = this.side(u)
    return this.units.find((o) => {
      if (o.id === u.id || o.gone || this.side(o) !== side) return false
      const ox = o.x - u.x, oy = o.y - u.y, t = (ox * dx + oy * dy) / (d * d)
      return t >= 0.06 && t <= 0.95 && Math.abs(ox * dy - oy * dx) / d < sizeOf(o)[0] * 0.25 && Math.hypot(ox, oy) < 420
    })?.name
  }

  private cover(u: Unit, curved = false) {
    const ground = this.land.ground(u.x, u.y)
    let c = ground === WOOD ? 0.6 : ground === STREET ? 0.5 : 1
    const town = ground === STREET ? this.towns.find(t => t.walls > 0 && this.side(t) === this.side(u) && Math.hypot(t.x - u.x, t.y - u.y) < 150) : undefined
    if (town) c = 0.3
    if (this.works.some(w => w.kind === 'redoubt' && w.built >= 1 && Math.hypot(w.x - u.x, w.y - u.y) < 55)) c = Math.min(c, 0.34)
    return curved ? 0.5 + c * 0.5 : c
  }
  /** Shot or struck from the side or from behind: how much worse */
  private flank(u: Unit, from: { x: number; y: number }) {
    if (u.square) return 1
    const dx = from.x - u.x, dy = from.y - u.y, far = Math.hypot(dx, dy) || 1, ahead = (u.fx * dx + u.fy * dy) / far
    return ahead > 0.42 ? 1 : ahead > -0.3 ? 1.7 : 2.1
  }
  private drill(u: Unit) {
    return (1 + Math.min(0.3, u.xp / 1200)) * (0.55 + 0.45 * clamp(u.nerve / KINDS[u.kind]!.nerve, 0, 1)) * (this.teams[u.team]!.computer ? this.skill : 1)
  }
  /** How good the computer's men are */
  skill = 1

  private shoot(u: Unit, foe: Unit, gap: number, share = 1) {
    const kind = KINDS[u.kind]!, { fire } = u
    if (u.load > 0 || u.morph || gap > kind.range || fire.how === 'never' || (fire.hold && gap > fire.hold) || (fire.at && !this.is(foe, fire.at) && gap > 60) || foe.gone || foe.routing) return
    if (u.powder < 1) return
    const far = Math.hypot(foe.x - u.x, foe.y - u.y) || 1, ahead = (u.fx * (foe.x - u.x) + u.fy * (foe.y - u.y)) / far
    if (!u.square && ahead < 0.5) return
    const flank = this.flank(foe, u), deep = ranksOf(foe), spread = 0.7 + this.roll() * 0.6, { arm } = kind, apart = looseness(foe)
    if (arm === 'guns') {
      const high = curved(u)
      if (!high && this.masked(u, foe)) return
      u.aim = { id: foe.id, tick: this.tick }
      const close = gap < CANISTER, dense = foe.square ? 1.9 : armOf(foe) === 'guns' ? 0.5 : clamp(0.6 + deep * 0.13, 0.7, 2.2) / mix(1, 2.2, apart)
      const hits = Math.min(gunsOf(u), u.files) * kind.aim * spread * (close ? 4.2 * (1.4 - gap / CANISTER * 0.7) * mix(1, 0.5, apart) : dense * (1.25 - gap / kind.range * 0.6) * (high ? 1 : flank > 1 ? 1.5 : 1)) * this.cover(foe, high) * this.drill(u)
      this.boom(u, foe.x + (this.roll() - 0.5) * 30, foe.y + (this.roll() - 0.5) * 30, high)
      this.hurt(foe, hits, (u.kind === ROCKETS ? 3.2 : 1.7) * (close ? 0.8 : 1), u)
      for (const w of this.works) if (this.side(w) !== this.side(u) && Math.hypot(w.x - foe.x, w.y - foe.y) < 60) w.hp -= gunsOf(u) * (u.kind === SIEGE ? 6 : 2)
      return
    }
    u.aim = { id: foe.id, tick: this.tick }
    // Only so many ranks can shoot, and a line that is longer than its target wastes shots at the ends.
    const ring = u.square ? u.men / 4 : Math.min(u.men, u.files * Math.min(3 - looseness(u), ranksOf(u))), wide = sizeOf(foe)[0] * (flank > 1 ? 0.5 : 1), front = sizeOf(u)[0]
    const shots = ring * clamp((wide + gap * 0.9 + 20) / front, 0.35, 1) * share
    const near = clamp(1.9 - gap / kind.range * 1.45, 0.4, 1.9), dense = foe.square ? 1.15 : mix(clamp(0.85 + deep * 0.03, 0.9, 1.25), 0.45, apart)
    const hits = shots * kind.aim * near * spread * dense * this.cover(foe) * this.drill(u) * (fire.how === 'platoon' ? 0.5 : 1) * (this.masked(u, foe, true) ? 0.3 : 1)
    u.load = Math.round(kind.load * RATE * (this.has(u.team, 'drill') ? 0.85 : 1) * (0.92 + this.roll() * 0.16) * (fire.how === 'platoon' ? 0.5 : 1) * (1 + u.tired / 250))
    u.powder = Math.max(0, u.powder - (this.has(u.team, 'logistics') ? 1.3 : 2) * (fire.how === 'platoon' ? 0.5 : 1))
    u.shot = Math.min(u.shot, 0) - 12
    if (u.shot < -20) u.shot = -19
    this.flashes.push({ type: 'volley', x: u.x, y: u.y, tx: foe.x, ty: foe.y, wide: Math.min(front, 260), fx: u.square ? (foe.x - u.x) / far : u.fx, fy: u.square ? (foe.y - u.y) / far : u.fy, team: u.team, id: u.id })
    this.hurt(foe, hits, (fire.how === 'platoon' ? 0.9 : 1) * flank, u, flank > 1)
    u.xp += fire.how === 'platoon' ? 0.3 : 0.6
  }
  private boom(u: Unit, x: number, y: number, curved: boolean) {
    u.load = Math.round(KINDS[u.kind]!.load * RATE * (this.has(u.team, 'drill') ? 0.85 : 1) * (0.92 + this.roll() * 0.16))
    u.powder = Math.max(0, u.powder - (this.has(u.team, 'logistics') ? 0.9 : 1.4))
    u.shot = -19
    this.flashes.push({ type: curved ? 'shell' : 'cannon', x: u.x, y: u.y, tx: x, ty: y, wide: sizeOf(u)[0], fx: u.fx, fy: u.fy, team: u.team, id: u.id })
  }

  private fight(u: Unit, foe: Unit) {
    const kind = KINDS[u.kind]!, other = KINDS[foe.kind]!, horse = kind.arm === 'horse', fresh = u.melee === 0
    const charged = fresh && u.task && (u.task.do === 'charge' || u.task.do === 'assault' || horse)
    if (fresh && foe.melee === 0 && charged) {
      this.tell('charge', `${kind.name} of ${this.teams[u.team]!.name} charged ${other.name.toLowerCase()}${foe.square ? ' in square' : ''} at ${squareOf(u.x, u.y)}`, u.x, u.y, 3, u.team, horse ? 7 : 6)
      // The moment before steel: many never wait for it.
      if (!foe.square) foe.nerve -= (horse ? 20 : 13) * this.flank(foe, u) * (foe.morph ? 1.5 : 1)
      else u.nerve -= 20
    }
    u.melee = 6
    u.tired = Math.min(100, u.tired + 0.22)
    const redoubt = this.works.some(w => w.kind === 'redoubt' && w.built >= 1 && this.side(w) === this.side(foe) && Math.hypot(w.x - foe.x, w.y - foe.y) < 55)
    let match = 1
    if (horse && foe.square) match = (u.kind === LANCERS ? 0.3 : 0.13) * (this.resolve(foe) < 35 ? 3 : 1)
    else if (horse && redoubt) match = 0.2
    else if (horse && other.arm === 'foot') match = mix(1.15, 1.7, looseness(foe))
    else if (!horse && other.arm === 'horse') match = u.square ? 2.2 : 0.55
    if (kind.arm === 'foot' && this.has(u.team, 'bayonet')) match *= 1.25
    // Depth gives weight for a while, width lets more men fight.
    const width = Math.min(1, sizeOf(foe)[0] / sizeOf(u)[0] + 0.35), weight = kind.arm === 'foot' ? clamp(0.85 + ranksOf(u) * 0.05, 0.9, 1.35) * mix(1, 0.75, looseness(u)) : 1, shock = charged ? 2.6 : 1
    const flank = this.flank(foe, u), high = clamp(1 + (this.land.high(u.x, u.y) - this.land.high(foe.x, foe.y)) / 30, 0.8, 1.25)
    const hits = u.men * kind.blade * 0.0052 / RATE * match * width * weight * shock * flank * high * Math.sqrt(this.cover(foe)) * (1 - u.tired * 0.004) * this.drill(u) * (0.7 + this.roll() * 0.6)
    this.hurt(foe, hits, 1.05 * flank * (shock > 1 ? 1.3 : 1), u, flank > 1)
    if (this.tick % 4 === 0) this.flashes.push({ type: 'clash', x: (u.x + foe.x) / 2, y: (u.y + foe.y) / 2, tx: foe.x, ty: foe.y, wide: 40, fx: u.fx, fy: u.fy, team: u.team, id: u.id })
    const dx = foe.x - u.x, dy = foe.y - u.y, far = Math.hypot(dx, dy) || 1
    if (!u.square) this.wheel(u, [dx / far, dy / far], 0.5 / RATE)
  }
  private hurt(u: Unit, men: number, shock: number, by: Unit, flank = false) {
    const loss = Math.min(u.men, men)
    u.men -= loss
    this.teams[u.team]!.lost += loss
    this.teams[by.team]!.killed += loss;
    (this.teams[u.team]!.bled[u.corps] ??= [0, 0])[0] += loss;
    (this.teams[by.team]!.bled[by.corps] ??= [0, 0])[1] += loss
    by.xp += loss * 0.25
    u.nerve -= loss / u.most * 185 * shock
    u.shot = 15
    if (flank) u.flanked = 15
    if (u.men >= 25) return
    u.gone = true
    this.tell('gone', `${KINDS[u.kind]!.name} of ${this.teams[u.team]!.name} ${u.kind === GUARD ? 'died where it stood' : 'is no more'} at ${squareOf(u.x, u.y)}`, u.x, u.y, 3, u.team, u.kind === GUARD ? 9 : 4, u.kind === GUARD)
  }

  private run(u: Unit) {
    // Who runs and has no town left to run to lays down his arms.
    if (!this.towns.some(t => this.side(t) === this.side(u))) {
      u.gone = true
      this.tell('gone', `${KINDS[u.kind]!.name} of ${this.teams[u.team]!.name} laid down ${u.men > 40 ? 'their' : 'its'} arms at ${squareOf(u.x, u.y)}`, u.x, u.y, 3, u.team, 4)
      return
    }
    const { foe, gap } = this.nearest(u), other = this.byId.get(foe)
    if (other && gap < 4 && armOf(other) === 'horse') this.hurt(u, other.men * 0.006, 0, other)
    const home = this.towns.filter(t => this.side(t) === this.side(u)).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0] ?? { x: this.side(u) ? this.land.w - 60 : 60, y: u.y }
    const way = this.route([u.x, u.y], [home.x, home.y])[0] ?? [home.x, home.y]
    // Nobody runs forever: who can't shake off the enemy is taken prisoner.
    if (gap > 320) u.ran = this.tick
    else if (other && this.tick - (u.ran ?? this.tick) > CAUGHT) {
      u.gone = true
      this.teams[other.team]!.killed += u.men
      this.teams[u.team]!.lost += u.men
      this.tell('gone', `${KINDS[u.kind]!.name} of ${this.teams[u.team]!.name} couldn't get away and laid down ${u.men > 40 ? 'their' : 'its'} arms at ${squareOf(u.x, u.y)}`, u.x, u.y, 3, u.team, 4)
      return
    }
    // Away from the enemy and home, and around him when he stands in between
    let goal: Point = way
    if (other && gap < 420) {
      const far = Math.hypot(u.x - other.x, u.y - other.y) || 1, ax = (u.x - other.x) / far, ay = (u.y - other.y) / far, long = Math.hypot(way[0] - u.x, way[1] - u.y) || 1
      let hx = (way[0] - u.x) / long, hy = (way[1] - u.y) / long
      const into = hx * ax + hy * ay, fear = clamp((420 - gap) / 160, 0, 1)
      if (into < 0) {
        // The part of the way that leads to the enemy goes, and what is left is the way around. Straight ahead there is none, so they pick a side.
        hx -= into * ax
        hy -= into * ay
        const side = Math.hypot(hx, hy)
        ;[hx, hy] = side > 0.15 ? [hx / side, hy / side] : u.id % 2 ? [-ay, ax] : [ay, -ax]
      }
      goal = [clamp(u.x + (ax * fear + hx * (1 - fear * 0.6)) * 120, 15, this.land.w - 15), clamp(u.y + (ay * fear + hy * (1 - fear * 0.6)) * 120, 15, this.land.h - 15)]
    }
    if (this.land.bank(...goal) !== this.land.bank(u.x, u.y) && !this.bridged(u.x, u.y)) goal = way
    // With the river behind them the only way out is the bridge.
    const d = Math.hypot(goal[0] - u.x, goal[1] - u.y) || 1, px = u.x + (goal[0] - u.x) / d * 30, py = u.y + (goal[1] - u.y) / d * 30
    if (goal !== way && this.land.ground(px, py) === WATER && !this.bridged(px, py)) goal = way
    u.tired = Math.min(70, u.tired)
    this.walk(u, goal, this.pace(u, false) * 1.5)
    if (gap > 320) u.nerve += 0.34
    const most = this.nerveOf(u.team, u.kind)
    if (u.nerve > most * 0.42) {
      u.routing = false
      u.rallied++
      u.task = null
      this.tell('rally', `${u.name} has rallied at ${squareOf(u.x, u.y)}`, u.x, u.y, 1 << this.side(u), u.team, 2)
    } else if (Math.hypot(home.x - u.x, home.y - u.y) < 60 && u.men < u.most * 0.16) u.gone = true
  }
  /** Friends don't stand on top of each other: whoever came later steps aside, along the front. */
  private elbow(u: Unit, side: number) {
    for (const o of this.units) {
      if (o.id === u.id || o.gone || o.routing || o.camp || Math.abs(o.x - u.x) > 130 || Math.abs(o.y - u.y) > 130 || this.side(o) !== side) continue
      // Who fights or stands in line stays; who moves goes around.
      if ((!u.speed && (o.speed || o.id > u.id)) || this.gap(u, o) > -3) continue
      const dx = u.x - o.x, dy = u.y - o.y, across = -dx * u.fy + dy * u.fx, ahead = dx * u.fx + dy * u.fy, way = Math.abs(across) < 2 ? (u.id > o.id ? 1 : -1) : Math.sign(across), m = u.speed ? 3.2 : 4.5
      const back = !u.speed && ahead < 0 ? -2.5 : 0, nx = u.x - u.fy * way * m + u.fx * back, ny = u.y + u.fx * way * m + u.fy * back
      if (this.land.ground(nx, ny) !== WATER) [u.x, u.y] = [clamp(nx, 15, this.land.w - 15), clamp(ny, 15, this.land.h - 15)]
      return
    }
  }
  private settle(u: Unit) {
    const most = this.nerveOf(u.team, u.kind), quiet = u.shot <= 0 && !u.melee, { gap } = this.nearest(u), side = this.side(u)
    if (u.speed > 0) u.tired = Math.min(100, u.tired + (u.square ? 0.02 : 0.006) * (KINDS[u.kind]!.arm === 'horse' ? 1.5 : 1))
    else if (!u.melee) u.tired = Math.max(0, u.tired - ((u.task?.do === 'rest' || !u.task) && !u.shot ? 0.13 : 0.08))
    if (u.routing) return
    if (quiet) u.nerve = Math.min(Math.max(u.nerve, most * (0.5 + 0.5 * u.men / u.most) * (this.teams[u.team]!.unpaid ? 0.75 : 1)), u.nerve + (gap > 400 ? 0.16 : 0.06) * (u.task?.do === 'rest' && !u.shot ? 1.6 : 1))
    if ((u.id + this.tick) % RATE === 0) {
      // Powder, and men for those who rest near a hospital
      const town = this.towns.find(t => this.side(t) === side && Math.hypot(t.x - u.x, t.y - u.y) < DEPOT), depot = this.works.some(w => w.kind === 'depot' && w.built >= 1 && this.side(w) === side && Math.hypot(w.x - u.x, w.y - u.y) < DEPOT)
      const { store } = this.teams[u.team]!
      if ((town || depot) && u.powder < 100 && quiet && store.powder >= 0.3) {
        const each = armOf(u) === 'guns' ? 0.35 : 0.14, add = Math.min(4, 100 - u.powder, store.powder / each)
        u.powder += add
        store.powder = Math.max(0, store.powder - add * each)
      }
      if (town?.buildings.hospital && quiet && u.speed === 0 && (!u.task || u.task.do === 'rest') && u.men < u.most && store.men >= 4) {
        const add = Math.min(u.most - u.men, 2.5 * town.buildings.hospital, store.men)
        u.men += add
        store.men = Math.max(0, store.men - add)
      }
    }
    if ((u.id + this.tick) % 2 === 0 && !u.camp && !u.morph && this.land.ground(u.x, u.y) !== WATER && !this.bridged(u.x, u.y)) this.elbow(u, side)
    if (u.nerve > 0) return
    // They run, and the sight of it spreads.
    u.nerve = 0
    u.routing = true
    u.ran = this.tick
    u.camp = false
    u.task = null
    u.before = null
    if (u.square) this.reshape(u, 'loose')
    if (u.rallied > 2) u.men *= 0.6
    this.tell('rout', u.kind === GUARD ? `The Guard of ${this.teams[u.team]!.name} gives way at ${squareOf(u.x, u.y)}!` : `${KINDS[u.kind]!.name} of ${this.teams[u.team]!.name} broke and ran at ${squareOf(u.x, u.y)}`, u.x, u.y, 3, u.team, u.kind === GUARD ? 10 : 6)
    for (const o of this.units) {
      if (o.gone || o.routing || Math.hypot(o.x - u.x, o.y - u.y) > 240) continue
      if (this.side(o) === side) o.nerve = Math.max(Math.min(o.nerve, 14), o.nerve - (u.kind === GUARD ? 18 : o.kind === GUARD ? 3 : 6))
      else o.nerve = Math.min(this.nerveOf(o.team, o.kind), o.nerve + 7)
    }
  }

  // ——— Save and load ———

  save(): object {
    const { seed, size, tick, won, units, towns, works, teams, riders, plans, news, ghosts, next, serial, rolls, skill } = this
    return { seed, size, tick, won, units, towns, works, teams, riders, plans, news: news.slice(-150), ghosts, next, serial, rolls, skill }
  }
  static load(data: ReturnType<War['save']>): War {
    const d = data as Record<string, unknown> & { seed: number; size?: Size; rolls: number; units: Unit[] }, war = new War(d.seed, [], d.size, true)
    Object.assign(war, d)
    war.byId = new Map(d.units.map(u => [u.id, u]))
    // The dice needn't fall the same way again, as long as they aren't the same dice from the start.
    war.random = dice(d.seed ^ (d.rolls * 2654435761 >>> 0))
    return war
  }
}
export const price = (c: Partial<Cost>) => (['gold', 'men', 'horses', 'powder'] as const).filter(k => c[k]).map(k => `${Math.floor(c[k]!)} ${k}`).join(', ') || 'nothing'
