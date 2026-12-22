/**
 * Waterloo: two armies of regiments. The only maths here is + - * / and square roots, which every browser rounds the
 * same way, so the same seed and orders give the same battle everywhere.
 */

/** Ticks per second */
export const RATE = 20
/** The field. Side 0 starts at the bottom. */
export const W = 1200, H = 800

export const FOOT = 0, GUARD = 1, HORSE = 2, GUNS = 3
export const LINE = 0, COLUMN = 1, SQUARE = 2
export const GRASS = 0, HILL = 1, WOOD = 2, FARM = 3, STREAM = 4

export interface Kind {
  name: string
  men: number
  nerve: number
  /** Distance per second on open ground */
  pace: number
  /** How far it shoots, and the ticks it takes to load */
  range: number
  load: number
  /** Share of the men that hits, up close */
  aim: number
  /** How well it fights hand to hand */
  blade: number
}
export const KINDS: Kind[] = [
  { name: 'Infantry', men: 36, nerve: 100, pace: 24, range: 150, load: 90, aim: 0.042, blade: 1 },
  { name: 'Guards', men: 36, nerve: 150, pace: 25, range: 150, load: 78, aim: 0.05, blade: 1.5 },
  { name: 'Cavalry', men: 18, nerve: 110, pace: 52, range: 0, load: 0, aim: 0, blade: 3 },
  { name: 'Cannon', men: 12, nerve: 90, pace: 20, range: 400, load: 140, aim: 0.11, blade: 0.8 }
]
/** How well a computer general's men are drilled, for each skill */
const DRILL = [0.65, 0.9, 1.1]
const CHARGE = 92, CANISTER = 130
/** An army gives up when this share of its men is left. */
export const BREAKING = 0.22

type Spot = [x: number, y: number, rx: number, ry: number]
export interface Field {
  id: string
  name: string
  hills?: Spot[]
  woods?: Spot[]
  farms?: [x: number, y: number][]
  /** A stream across the middle, with bridges at these places */
  bridges?: number[]
}
/** Everything has a twin on the other side, so no army has the better ground. */
const twin = ({ hills = [], woods = [], farms = [], ...field }: Field): Field => {
  const spots = (list: Spot[]) => list.flatMap(([x, y, rx, ry]): Spot[] => x === W / 2 && y === H / 2 ? [[x, y, rx, ry]] : [[x, y, rx, ry], [W - x, H - y, rx, ry]])
  return { ...field, hills: spots(hills), woods: spots(woods), farms: farms.flatMap(([x, y]): [number, number][] => x === W / 2 && y === H / 2 ? [[x, y]] : [[x, y], [W - x, H - y]]) }
}
export const FIELDS: Field[] = [
  { id: 'ridge', name: 'Mont-Saint-Jean', hills: [[600, 600, 400, 62]], woods: [[110, 330, 84, 62]], farms: [[330, 470], [600, 400]] },
  { id: 'hill', name: 'The hill', hills: [[600, 400, 230, 120]], woods: [[90, 520, 74, 90]], farms: [[250, 400]] },
  { id: 'bridges', name: 'Two bridges', bridges: [340, 860], hills: [[600, 600, 170, 60]], woods: [[600, 470, 70, 34]], farms: [[340, 480]] },
  { id: 'wood', name: 'Bossu Wood', woods: [[600, 400, 180, 84], [210, 500, 104, 60]], hills: [[950, 600, 130, 62]] },
  { id: 'plain', name: 'Open ground', woods: [[70, 400, 60, 90]] }
].map(field => twin(field as Field))

export interface Regiment {
  id: number
  side: number
  /** The general who leads it */
  owner: number
  kind: number
  x: number
  y: number
  /** Which way it faces, one long */
  fx: number
  fy: number
  men: number
  nerve: number
  tired: number
  shape: number
  /** Ticks left of changing shape */
  morph: number
  /** March order */
  goal: { x: number; y: number; fx: number; fy: number } | null
  /** Attack order */
  foe: number
  /** Go in with the bayonet */
  charge: boolean
  /** Ticks until loaded, and since it last moved */
  load: number
  still: number
  routing: boolean
  rallied: number
  gone: boolean
  /** Ticks since it was last hurt, and since hand to hand fighting began */
  calm: number
  melee: number
  /** Speed now, for drawing and for the shock of a charge */
  speed: number
  shot: number
}

export type News =
  | { type: 'volley'; id: number; at: number; hits: number }
  | { type: 'broke' | 'rallied' | 'gone' | 'clash' | 'square'; id: number }

/** Orders: [MOVE, id, x, y, fx, fy], [ATTACK, id, foe], [CHARGE_AT, id, foe], [FORM, id, shape] or [HALT, id]. */
export const MOVE = 0, ATTACK = 1, CHARGE_AT = 2, FORM = 3, HALT = 4
export type Order = number[]

const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value))
const long = (x: number, y: number) => Math.sqrt(x * x + y * y)

/** Front and depth of a regiment. */
export function size({ kind, men, shape }: Pick<Regiment, 'kind' | 'men' | 'shape'>): [front: number, depth: number] {
  if (kind === HORSE) return [Math.max(20, Math.ceil(men / 2) * 10), 24]
  if (kind === GUNS) return [Math.max(24, Math.ceil(men / 4) * 28), 22]
  if (shape === SQUARE) return [22 + men * 0.6, 22 + men * 0.6]
  if (shape === COLUMN) return [30, Math.max(16, Math.ceil(men / 4) * 7)]
  return [Math.max(16, Math.ceil(men / 3) * 7.5), 20]
}

/** Which side each general is on: against each other in turns, or all people together against the computer. */
export function sides(teams: number, people: number, together: boolean) {
  const joined = together && people < teams
  return Array.from({ length: teams }, (_, team) => joined ? Number(team >= people) : team % 2)
}

/** Four regiments each, left to right. */
const CORPS = [[FOOT, FOOT, HORSE, GUNS], [FOOT, FOOT, GUARD, HORSE], [FOOT, FOOT, HORSE, GUNS], [FOOT, FOOT, GUARD, GUNS]]

export class WaterlooBattle {
  tick = 0
  /** The side that won, or -1 */
  won = -1
  readonly regiments: Regiment[] = []
  readonly side: number[]
  news: News[] = []
  private seed: number
  private readonly start = [0, 0]
  private readonly computer: boolean[]
  /** When each computer general looks up; by chance, so neither side is always first */
  private readonly moments: number[]
  /** Closest enemy and how far, worked out once a tick */
  private near: { foe: number; gap: number }[] = []

  constructor(readonly field: Field, teams: number, people: number, seed: number, together = false, readonly skill = 1) {
    this.seed = seed >>> 0 || 1
    this.side = sides(teams, people, together)
    this.computer = Array.from({ length: teams }, (_, team) => team >= people)
    this.moments = this.side.map(() => Math.floor(this.random() * 40))
    const generals = [0, 1].map(side => this.side.flatMap((s, team) => s === side ? [team] : []))
    const corps = Math.max(generals[0]!.length, generals[1]!.length) > 3 ? 4 : 3
    for (const side of [0, 1]) {
      const own = generals[side]!, wide = 1020 / corps
      for (let c = 0; c < corps; c++) {
        CORPS[c]!.forEach((kind, i) => {
          const middle = 90 + wide * (c + 0.5)
          const back = c === 0 ? -1 : c === corps - 1 ? 1 : 0
          const [dx, y] = i < 2 ? [(i - 0.5) * wide * 0.5, 610] : kind === GUNS ? [0, 655] : kind === HORSE ? [back * wide * 0.3, 732] : [0, 674]
          this.enlist(side, own[Math.floor((c * 4 + i) * own.length / (corps * 4))]!, kind, middle + dx!, y!)
        })
      }
    }
    for (const { side, men } of this.regiments) this.start[side]! += men
  }

  private enlist(side: number, owner: number, kind: number, x: number, y: number) {
    const { men, nerve } = KINDS[kind]!
    this.regiments.push({
      id: this.regiments.length, side, owner, kind, x: side ? W - x : x, y: side ? H - y : y, fx: 0, fy: side ? 1 : -1,
      men, nerve, tired: 0, shape: LINE, morph: 0, goal: null, foe: -1, charge: false, load: 40 + this.regiments.length * 7 % 40, still: 99,
      routing: false, rallied: 0, gone: false, calm: 999, melee: 0, speed: 0, shot: 999
    })
  }

  private drill(r: Regiment) {
    return this.computer[r.owner] ? DRILL[this.skill]! : 1
  }

  private random() {
    let s = this.seed
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    this.seed = s >>> 0
    return this.seed / 4294967296
  }

  /** Men still in the fight, from 0 to 1. */
  strength(side: number) {
    let men = 0
    for (const r of this.regiments) if (r.side === side && !r.gone && !r.routing) men += r.men
    return men / this.start[side]!
  }

  ground(x: number, y: number) {
    const { farms = [], woods = [], hills = [], bridges } = this.field
    const inside = ([cx, cy, rx, ry]: Spot) => ((x - cx) / rx) * ((x - cx) / rx) + ((y - cy) / ry) * ((y - cy) / ry) < 1
    if (farms.some(([cx, cy]) => long(x - cx, y - cy) < 36)) return FARM
    if (bridges && Math.abs(y - H / 2) < 15 && !bridges.some(at => Math.abs(x - at) < 34)) return STREAM
    if (woods.some(inside)) return WOOD
    return hills.some(inside) ? HILL : GRASS
  }

  hand(team: number, computer: boolean) {
    this.computer[team] = computer
  }

  /** Orders for your own regiments; anything else is dropped. */
  lead(team: number, orders: Order[]) {
    for (const [what, id, a = 0, b = 0, c = 0, d = 0] of orders) {
      const r = this.regiments[id!]
      if (!r || r.owner !== team || r.gone || r.routing) continue
      if (what === MOVE) this.march(r, a, b, c, d)
      else if (what === ATTACK || what === CHARGE_AT) this.attack(r, a, what === CHARGE_AT)
      else if (what === FORM) this.form(r, a)
      else this.halt(r)
    }
  }

  private halt(r: Regiment) {
    r.goal = null
    r.foe = -1
    r.charge = false
  }
  private march(r: Regiment, x: number, y: number, fx: number, fy: number) {
    const far = long(fx, fy) || 1
    this.halt(r)
    r.goal = { x: clamp(x, 24, W - 24), y: clamp(y, 24, H - 24), fx: far === 1 && !fx && !fy ? r.fx : fx / far, fy: far === 1 && !fx && !fy ? r.fy : fy / far }
    // A long way goes faster in column, and nobody marches in square.
    if (r.kind <= GUARD) {
      const column = long(x - r.x, y - r.y) > 150 && (this.near[r.id]?.gap ?? 999) > 220
      if (column) this.form(r, COLUMN)
      else if (r.shape === SQUARE) this.form(r, LINE)
    }
  }
  private attack(r: Regiment, foe: number, charge: boolean) {
    const other = this.regiments[foe]
    if (!other || other.side === r.side || other.gone) return
    r.goal = null
    r.foe = foe
    r.charge = charge || r.kind === HORSE
    if (r.shape === SQUARE) this.form(r, LINE)
  }
  private form(r: Regiment, shape: number) {
    if (r.kind > GUARD || shape === r.shape) return
    r.shape = shape
    r.morph = 30
    if (shape === SQUARE) {
      this.halt(r)
      this.news.push({ type: 'square', id: r.id })
    }
  }

  /** The line a regiment stands on: its two ends and half its thickness. */
  private spine(r: Regiment): [number, number, number, number, number] {
    const [front, depth] = size(r), half = Math.abs(front - depth) / 2
    const [ax, ay] = front >= depth ? [-r.fy, r.fx] : [r.fx, r.fy]
    return [r.x - ax * half, r.y - ay * half, r.x + ax * half, r.y + ay * half, Math.min(front, depth) / 2]
  }
  /** Open ground between two regiments, below zero when they overlap. */
  gap(a: Regiment, b: Regiment) {
    const [ax, ay, bx, by, r] = this.spine(a), [cx, cy, dx, dy, s] = this.spine(b)
    const to = (px: number, py: number, qx: number, qy: number, ex: number, ey: number) => {
      const vx = ex - qx, vy = ey - qy, len = vx * vx + vy * vy
      const t = len ? clamp(((px - qx) * vx + (py - qy) * vy) / len, 0, 1) : 0
      return long(px - qx - vx * t, py - qy - vy * t)
    }
    return Math.min(to(a.x, a.y, cx, cy, dx, dy), to(ax, ay, cx, cy, dx, dy), to(bx, by, cx, cy, dx, dy), to(b.x, b.y, ax, ay, bx, by), to(cx, cy, ax, ay, bx, by), to(dx, dy, ax, ay, bx, by)) - r - s
  }

  step() {
    if (this.won !== -1) return
    this.tick++
    const active = this.regiments.filter(r => !r.gone)
    this.look(active)
    this.computer.forEach((computer, team) => {
      if (computer && (this.tick + this.moments[team]!) % [40, 24, 12][this.skill]! === 0) this.think(team)
    })
    for (const r of active) {
      r.calm++
      r.shot++
      if (r.morph) r.morph--
      if (r.load) r.load--
      if (r.routing) this.flee(r)
      else this.move(r)
    }
    this.part(active)
    this.look(active)
    for (const r of active) if (!r.routing) this.fight(r)
    this.land()
    for (const r of active) this.steady(r)
    this.judge()
  }

  private look(active: Regiment[]) {
    for (const r of active) {
      let foe = -1, gap = 9999
      for (const other of active) {
        if (other.side === r.side || other.routing) continue
        // Half a field away is far enough to skip the exact sum.
        if (long(other.x - r.x, other.y - r.y) - 110 > gap) continue
        const far = this.gap(r, other)
        if (far < gap) [foe, gap] = [other.id, far]
      }
      this.near[r.id] = { foe, gap }
    }
  }

  private turn(r: Regiment, dx: number, dy: number, rate: number) {
    const far = long(dx, dy)
    if (!far) return
    let nx = r.fx + dx / far * rate, ny = r.fy + dy / far * rate
    // Exactly the other way round: pick a side.
    if (long(nx, ny) < 0.05) [nx, ny] = [-r.fy, r.fx]
    const len = long(nx, ny)
    // Close enough snaps, so a standing line stands still.
    if (r.fx * dx / far + r.fy * dy / far > 0.9995) [r.fx, r.fy] = [dx / far, dy / far]
    else [r.fx, r.fy] = [nx / len, ny / len]
  }

  /** How fast it can go from here. */
  private pace(r: Regiment, pace: number) {
    const ground = this.ground(r.x, r.y)
    const footing = ground === WOOD ? (r.kind === HORSE ? 0.4 : r.kind === GUNS ? 0.35 : 0.7) : ground === STREAM ? 0.3 : ground === HILL ? 0.88 : 1
    const shape = r.shape === COLUMN ? 1.45 : r.shape === SQUARE ? 0.35 : 1
    return pace * footing * shape * (r.morph ? 0.4 : 1) * (1 - r.tired * 0.0035)
  }

  private move(r: Regiment) {
    const kind = KINDS[r.kind]!, near = this.near[r.id]!, before = r.speed
    r.speed = 0
    r.still++
    let tx: number, ty: number, pace = kind.pace, stop = 1.5
    if (r.foe >= 0) {
      const foe = this.regiments[r.foe]!
      if (foe.gone || (foe.routing && r.kind !== HORSE)) {
        this.halt(r)
        return
      }
      const gap = this.gap(r, foe)
      stop = r.charge ? 1 : kind.range * 0.8
      if (gap <= stop) {
        this.turn(r, foe.x - r.x, foe.y - r.y, 0.06)
        return
      }
      tx = foe.x
      ty = foe.y
      if (r.shape === COLUMN && gap < kind.range + 60) this.form(r, LINE)
      if (r.charge && gap < 230 && r.tired < 90) {
        pace = r.kind === HORSE ? CHARGE : kind.pace * 1.6
        r.tired += r.kind === HORSE ? 0.42 : 0.3
      }
    } else if (r.goal) {
      tx = r.goal.x
      ty = r.goal.y
    } else {
      // Nothing to do: look at whoever is closest.
      if (near.gap < Math.max(kind.range, 170) && r.shape !== SQUARE) {
        const foe = this.regiments[near.foe]!
        this.turn(r, foe.x - r.x, foe.y - r.y, 0.05)
      }
      return
    }
    const dx = tx - r.x, dy = ty - r.y, far = long(dx, dy)
    if (r.goal) {
      if (r.shape === COLUMN && (far < 70 || near.gap < 180)) this.form(r, LINE)
      if (far < stop) {
        this.turn(r, r.goal.fx, r.goal.fy, 0.07)
        if (r.fx * r.goal.fx + r.fy * r.goal.fy > 0.999) r.goal = null
        return
      }
    }
    if (near.gap < 3) {
      // Hand to hand: only the way back is open, unless it goes for someone else.
      const foe = this.regiments[near.foe]!
      if ((foe.x - r.x) * dx + (foe.y - r.y) * dy > 0) {
        this.turn(r, foe.x - r.x, foe.y - r.y, 0.05)
        return
      }
      pace *= 0.8
    }
    // A short way it steps sideways or back, and keeps its face to the enemy.
    const shuffle = !!r.goal && far < 80 && near.gap < 400
    if (shuffle) this.turn(r, r.goal!.fx, r.goal!.fy, 0.05)
    else this.turn(r, dx, dy, r.kind === HORSE ? 0.12 : 0.08)
    const facing = (r.fx * dx + r.fy * dy) / far
    const target = this.pace(r, pace) * (shuffle ? 0.7 : 0.25 + 0.75 * Math.max(0, facing))
    r.speed = r.kind === HORSE ? Math.min(target, before + 3.2) : target
    const step = Math.min(far, r.speed / RATE)
    r.x += dx / far * step
    r.y += dy / far * step
    r.still = 0
    r.tired = Math.min(100, r.tired + 0.03)
  }

  /** Friends make room for each other. */
  private part(active: Regiment[]) {
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i]!, b = active[j]!
        if (a.routing || b.routing || long(a.x - b.x, a.y - b.y) > 120) continue
        const gap = this.gap(a, b), want = a.side === b.side ? 4 : 0
        if (gap >= want) continue
        const dy = b.y - a.y, dx = b.x - a.x || (dy ? 0 : 1)
        const far = long(dx, dy), push = Math.min(a.side === b.side ? 0.8 : 2.5, (want - gap) / 2)
        // Whoever stands lets the others go round, and squares and guns don't budge for friends.
        const give = (r: Regiment, other: Regiment) => a.side === b.side && r.still > 5 && other.still <= 5 ? 0.25 : 1
        const ga = give(a, b), gb = give(b, a)
        a.x = clamp(a.x - dx / far * push * ga, 12, W - 12)
        a.y = clamp(a.y - dy / far * push * ga, 12, H - 12)
        b.x = clamp(b.x + dx / far * push * gb, 12, W - 12)
        b.y = clamp(b.y + dy / far * push * gb, 12, H - 12)
      }
    }
  }

  /** How much of a blow lands, seen from the one that takes it. */
  private cover(r: Regiment) {
    const ground = this.ground(r.x, r.y)
    return ground === FARM && r.kind <= GUARD ? 0.4 : ground === WOOD ? 0.6 : 1
  }
  /** From the front 1, from the side or behind more. A square has no side. */
  private flank(r: Regiment, from: Regiment) {
    if (r.shape === SQUARE) return 1
    const dx = from.x - r.x, dy = from.y - r.y, front = (r.fx * dx + r.fy * dy) / (long(dx, dy) || 1)
    return front < -0.5 ? 2 : front < 0.25 ? 1.5 : 1
  }

  /** Blows of one tick, dealt all at once so it doesn't matter who comes first. */
  private blows: [r: Regiment, men: number, shock: number][] = []
  private hurt(r: Regiment, men: number, shock: number) {
    this.blows.push([r, men, shock])
  }
  private land() {
    for (const [r, men, shock] of this.blows.splice(0)) {
      r.men = Math.max(0, r.men - men)
      r.nerve -= men / KINDS[r.kind]!.men * 270 * shock
      r.calm = 0
    }
  }

  /** The enemy this regiment would shoot at now. */
  target(r: Regiment): Regiment | undefined {
    const { range } = KINDS[r.kind]!
    if (!range || r.routing) return
    const reach = this.ground(r.x, r.y) === HILL ? range * 1.12 : range
    let best: Regiment | undefined, least = 9999
    for (const foe of this.regiments) {
      if (foe.side === r.side || foe.gone || foe.routing) continue
      const dx = foe.x - r.x, dy = foe.y - r.y, far = long(dx, dy)
      if (far - 80 > reach) continue
      const gap = this.gap(r, foe)
      if (gap > reach || (r.shape !== SQUARE && r.fx * dx + r.fy * dy < far * 0.6)) continue
      if (r.kind !== GUNS && this.blocked(r, foe)) continue
      const rank = foe.id === r.foe ? -1 : gap
      if (rank < least) [best, least] = [foe, rank]
    }
    return best
  }
  /** Friends stand in the way of muskets. */
  blocked(r: Regiment, foe: Regiment) {
    const dx = foe.x - r.x, dy = foe.y - r.y, far = long(dx, dy) || 1
    return this.regiments.some((friend) => {
      if (friend.side !== r.side || friend === r || friend.gone || friend.routing) return false
      const px = friend.x - r.x, py = friend.y - r.y, along = (px * dx + py * dy) / far
      return along > 14 && along < far - 10 && Math.abs(px * dy - py * dx) / far < 24
    })
  }

  private fight(r: Regiment) {
    const kind = KINDS[r.kind]!, near = this.near[r.id]!
    if (near.gap < 3) {
      const foe = this.regiments[near.foe]!
      if (!r.melee) this.news.push({ type: 'clash', id: r.id })
      r.melee++
      r.tired = Math.min(100, r.tired + 0.1)
      const square = foe.shape === SQUARE && !foe.morph
      // Horse rides down a line and cannon, and breaks on a square.
      let match = 1
      if (r.kind === HORSE) match = square ? 0.22 : foe.kind === HORSE ? 1 : foe.kind === GUNS ? 2.2 : 1.2
      else if (foe.kind === HORSE) match = r.shape === SQUARE && !r.morph ? 2.4 : 0.8
      else if (square) match = 1.25
      const shock = r.melee < 40 && r.charge ? (r.kind === HORSE ? 2.2 : 1.5) : 1
      const flank = this.flank(foe, r), high = this.ground(r.x, r.y) === HILL && this.ground(foe.x, foe.y) !== HILL ? 1.15 : 1
      const men = r.men * kind.blade * 0.0115 / RATE * match * shock * flank * high * this.cover(foe) * (1 - r.tired * 0.003) * this.drill(r)
      this.hurt(foe, men, flank * (shock > 1 ? 1.2 : 1))
      return
    }
    r.melee = 0
    if (!kind.range || r.load || r.still < 12 || r.morph) return
    const foe = this.target(r)
    if (!foe) return
    const gap = Math.max(0, this.gap(r, foe)), flank = this.flank(foe, r)
    let men = r.men * kind.aim * (0.75 + this.random() * 0.5) * this.cover(foe) * this.drill(r)
    if (r.kind === GUNS) men *= (gap < CANISTER ? 1.7 : 1) * (foe.shape === SQUARE ? 1.7 : foe.shape === COLUMN ? 1.5 : 1)
    else men *= (1 - 0.5 * gap / kind.range) * (r.shape === SQUARE ? 0.45 : r.shape === COLUMN ? 0.35 : 1) * (foe.shape === LINE ? 1 : 1.3)
    if (foe.kind === GUNS) men *= 0.45
    if (foe.kind === HORSE) men *= 0.7
    if (this.ground(r.x, r.y) === HILL && this.ground(foe.x, foe.y) !== HILL) men *= 1.2
    men *= 0.6 + 0.4 * clamp(r.nerve / kind.nerve, 0, 1)
    this.hurt(foe, men, flank === 1 ? 1 : flank * 0.85)
    r.load = Math.round(kind.load * (0.9 + this.random() * 0.2))
    r.shot = 0
    this.news.push({ type: 'volley', id: r.id, at: foe.id, hits: men })
  }

  /** Nerve: it goes with the men and comes back with rest. */
  private steady(r: Regiment) {
    const kind = KINDS[r.kind]!, { gap } = this.near[r.id]!
    if (r.men < 1.5) {
      this.leave(r)
      return
    }
    if (!r.speed && !r.melee) r.tired = Math.max(0, r.tired - 0.12)
    if (r.routing) {
      if (gap > 130) r.nerve += 0.32
      if (r.nerve > kind.nerve * 0.4 && r.rallied < 2 && r.men > kind.men * 0.3) {
        r.routing = false
        r.rallied++
        r.shape = LINE
        this.halt(r)
        r.fx = 0
        r.fy = r.side ? 1 : -1
        this.news.push({ type: 'rallied', id: r.id })
      }
      return
    }
    // The fewer men, the less there is to come back to.
    const most = kind.nerve * (0.45 + 0.55 * r.men / kind.men)
    if (r.calm > 60) r.nerve = Math.min(Math.max(most, r.nerve), r.nerve + (this.ground(r.x, r.y) === FARM ? 0.16 : 0.1))
    if (r.nerve > 0) return
    r.nerve = 0
    r.routing = true
    this.halt(r)
    r.shape = LINE
    r.melee = 0
    this.news.push({ type: 'broke', id: r.id })
    for (const friend of this.regiments) {
      if (friend !== r && friend.side === r.side && !friend.gone && !friend.routing && long(friend.x - r.x, friend.y - r.y) < 160) friend.nerve = Math.max(1, friend.nerve - (r.kind === GUARD ? 14 : 8))
    }
  }

  private flee(r: Regiment) {
    const home = r.side ? -1 : 1, foe = this.regiments[this.near[r.id]!.foe]
    this.turn(r, foe && r.y > 60 && r.y < H - 60 ? (r.x - foe.x) * 0.004 : 0, home, 0.15)
    r.speed = this.pace(r, r.kind === HORSE ? 80 : 44)
    r.still = 0
    r.x = clamp(r.x + r.fx * r.speed / RATE, 12, W - 12)
    r.y += r.fy * r.speed / RATE
    // Horse in among running men is the end of them.
    for (const rider of this.regiments) {
      if (rider.kind === HORSE && rider.side !== r.side && !rider.gone && !rider.routing && this.gap(rider, r) < 4) r.men -= rider.men * 0.06 / RATE * 2
    }
    if (r.y < 4 || r.y > H - 4) this.leave(r)
  }

  private leave(r: Regiment) {
    if (r.gone) return
    r.gone = true
    this.news.push({ type: 'gone', id: r.id })
  }

  private judge() {
    const [a, b] = [this.strength(0), this.strength(1)]
    if (a > BREAKING && b > BREAKING) return
    this.won = a >= b ? 0 : 1
  }

  /** A computer general looks at the field and gives orders to the regiments that need one. */
  private think(team: number) {
    const side = this.side[team]!, on = side ? 1 : -1
    const ours = this.regiments.filter(r => r.side === side && !r.gone && !r.routing)
    const foes = this.regiments.filter(r => r.side !== side && !r.gone && !r.routing)
    if (!foes.length) return
    const foot = ours.filter(r => r.kind === FOOT)
    // How far the line has come, as a distance from our own edge.
    const depth = (r: Regiment) => side ? r.y : H - r.y
    const front = foot.length ? foot.reduce((sum, r) => sum + depth(r), 0) / foot.length : H / 2
    const lost = this.regiments.filter(r => r.side === side && r.kind === FOOT && (r.gone || r.routing)).length
    const ready = this.tick > [240, 100, 60][this.skill]!
    for (const r of ours) {
      if (r.owner !== team) continue
      const { foe: closest, gap } = this.near[r.id]!, kind = KINDS[r.kind]!
      const back = (far: number) => this.march(r, r.x, r.y - on * far, 0, on)
      if (r.kind <= GUARD) {
        const riders = foes.filter(foe => foe.kind === HORSE && this.gap(r, foe) < (this.skill ? 170 : 90) && (foe.foe === r.id || foe.speed > 30 || this.gap(r, foe) < 60))
        if (riders.length) {
          if (r.shape !== SQUARE && gap > 3 && (this.skill > 1 || this.random() < 0.55)) this.form(r, SQUARE)
          continue
        }
        if (r.shape === SQUARE && !foes.some(foe => foe.kind === HORSE && this.gap(r, foe) < 230)) this.form(r, LINE)
        if (gap < 3) continue
        if (r.nerve < kind.nerve * 0.28 && gap < 190) {
          if (!r.goal) back(140)
          continue
        }
        if (r.goal && r.nerve < kind.nerve * 0.5) continue
        if (!ready) continue
        // The Guard waits until the line needs it.
        if (r.kind === GUARD && !lost && this.tick < 75 * RATE && gap > 200) {
          if (front - depth(r) > 130 && !r.goal) this.march(r, r.x, r.y + on * (front - depth(r) - 80), 0, on)
          continue
        }
        if (depth(r) > front + 70 && gap > kind.range) {
          this.halt(r)
          continue
        }
        const prey = this.pick(foes, foe => this.gap(r, foe) + Math.abs(foe.x - r.x) * 0.4 + (foe.kind === HORSE ? 70 : 0)
          + ours.filter(o => o !== r && o.foe === foe.id).length * 35 + (foe.id === r.foe ? -80 : 0))
        const charge = this.skill > 0 && prey.nerve < KINDS[prey.kind]!.nerve * 0.35 && r.nerve > kind.nerve * 0.55 && this.gap(r, prey) < 110 && prey.shape !== SQUARE
        if (r.foe !== prey.id || r.charge !== charge) this.attack(r, prey.id, charge)
      } else if (r.kind === HORSE) {
        if (gap < 3 && this.regiments[closest]!.shape !== SQUARE) continue
        if (r.nerve < kind.nerve * 0.4 || r.tired > 70 || (gap < 40 && this.regiments[closest]!.shape === SQUARE)) {
          if (!r.goal) back(depth(r) > 200 ? 190 : 60)
          continue
        }
        if (r.goal && gap < 300 && r.tired > 25) continue
        const worth = (foe: Regiment) => {
          const far = this.gap(r, foe)
          if (foe.shape === SQUARE || this.ground(foe.x, foe.y) >= WOOD) return far + 900
          const busy = foe.melee > 0 || foe.load > 30 || this.flank(foe, r) > 1
          return far - (foe.kind === GUNS ? 150 : 0) - (busy ? 70 : 0) - (foe.nerve < 50 ? 80 : 0) + (foe.kind <= GUARD && !busy ? 60 : 0)
        }
        const prey = this.pick(foes, worth)
        if (ready && worth(prey) < (this.tick > [90, 45, 25][this.skill]! * RATE ? 330 : 200)) {
          if (r.foe !== prey.id) this.attack(r, prey.id, true)
        } else if (r.foe >= 0) this.halt(r)
        else if (!r.goal && front - depth(r) > 150) this.march(r, r.x, r.y + on * (front - depth(r) - 90), 0, on)
      } else {
        // Cannon keep behind the line and only move up when there is nothing to hit.
        const shot = foes.some(foe => this.gap(r, foe) < kind.range * 0.94)
        if (shot) {
          if (r.goal) this.halt(r)
        } else if (ready && !r.goal) this.march(r, r.x, r.y + on * 90, 0, on)
      }
    }
  }
  private pick(foes: Regiment[], cost: (foe: Regiment) => number) {
    let best = foes[0]!, least = Infinity
    for (const foe of foes) {
      const now = cost(foe)
      if (now < least) [best, least] = [foe, now]
    }
    return best
  }

  /** A number that differs as soon as two battles differ. */
  checksum() {
    let sum = this.seed
    for (const r of this.regiments) for (const n of [r.x, r.y, r.men, r.nerve, r.foe]) sum = (Math.imul(sum, 31) + Math.round(n * 1000)) >>> 0
    return sum
  }
}
