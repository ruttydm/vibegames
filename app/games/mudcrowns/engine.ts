/**
 * Mud & Crowns: towns that grow from mud huts to castles, and fight until one is left. The only maths here is + - * /
 * and square roots, which every browser rounds the same way, so the same seed and orders give the same battle everywhere.
 */
import { GRASS, growLand, random, type Land } from './land'
import { think, type Mind } from './lords'
import { AGE, ARMOUR, ARCHER, BLADES, BUILDINGS, CASTLE, CATAPULT, edge, FARM, FOOD, GOLD, HALL, KNIGHT, LESSONS, MONK, most, RAM, RATE, SPEAR, STORE, TOOLS, UNITS, VILLAGER, WALL, WOOD, type Cost } from './rules'

/** March and fight on the way, go for a target, gather, build, build a wall, train or learn, stop that, set a meeting point, give a villager a job, run home. */
export const MARCH = 0, TARGET = 1, GATHER = 2, BUILD = 3, FENCE = 4, TRAIN = 5, CANCEL = 6, MEET = 7, JOB = 8, HOME = 9
/** An order and its numbers. Places on the map are in tenths of a tile. */
export type Order = number[]
/** What someone is busy with */
export const REST = 0, MARCHING = 1, RUNNING = 2, FIGHTING = 3, GATHERING = 4, HAULING = 5, BUILDING = 6

/** What a villager carries before walking back */
export const CARRY = 10
/** Ticks for one piece */
const PIECE = [13, 13, 14, 16], PIECE_FARM = 16, SCRAPS = 3
const QUEUE = 8, CROWD = 3
/** Ticks a monk needs to talk someone over */
const SERMON = 45
const ARM = 0.5

export interface Unit {
  id: number
  kind: number
  team: number
  hp: number
  x: number
  y: number
  /** A tick ago, to draw in between */
  px: number
  py: number
  fx: number
  fy: number
  task: number
  /** Where it is heading, and the place it goes back to */
  gx: number
  gy: number
  /** Someone or something it fights, builds or farms */
  mark: number
  /** It picked this fight by itself */
  own: boolean
  tile: number
  /** What it gathers, also while it does something else for a moment */
  trade: number
  load: number
  cargo: number
  work: number
  cool: number
  path: number[]
  aim: number
  stuck: number
  /** Drawn: 0 standing, 1 walking, 2 at work */
  pose: number
}
export interface Building {
  id: number
  kind: number
  team: number
  hp: number
  /** First tile, and the middle */
  tx: number
  ty: number
  x: number
  y: number
  size: number
  /** From 0 to 1 */
  built: number
  queue: number[]
  /** Ticks until the first in the queue is ready, or -1 when it hasn't begun */
  left: number
  /** Meeting point, and the resource there */
  mx: number
  my: number
  mt: number
  cool: number
  farmer: number
  burnt: number
}
export interface Town {
  team: number
  side: number
  store: Cost
  age: number
  blades: number
  armour: number
  tools: number
  /** People, and the room there is for them */
  heads: number
  beds: number
  gone: boolean
  computer: boolean
  skill: number
  mind: Mind
  kills: number
  /** Ticks the town was last hurt */
  hurt: number
}
export interface Shot { x: number; y: number; tx: number; ty: number; mark: number; harm: number; team: number; from: number; kind: number; born: number; lands: number }
export type News =
  | { type: 'hit' | 'dead' | 'turned'; x: number; y: number; team: number; kind: number }
  | { type: 'made' | 'built' | 'fell' | 'learned' | 'laid'; x: number; y: number; team: number; kind: number }
  | { type: 'raid'; x: number; y: number; team: number; kind: number }

/** Who stands together: everybody alone (0), the people against the computer (1), or two sides (2). */
export const sides = (towns: number, people: number, pact: number) => Array.from({ length: towns }, (_, i) =>
  pact === 1 && people < towns ? i < people ? 0 : 1 : pact === 2 ? i % 2 : i)

export class Feud {
  tick = 0
  /** The side that won, or -1 */
  won = -1
  news: News[] = []
  readonly land: Land
  readonly size: number
  readonly towns: Town[] = []
  units: Unit[] = []
  buildings: Building[] = []
  shots: Shot[] = []
  /** The building on each tile */
  readonly lot: Int32Array
  /** 0 open, 1 closed, and from 2 on the wall of a side */
  readonly grid: Uint8Array
  readonly rnd: () => number
  readonly limit: number
  private readonly things = new Map<number, Unit | Building>()
  private next = 1
  /** Paths that may still be worked out in this tick */
  private paths = 0
  private readonly crew: Uint8Array
  private readonly cells: Unit[][]
  private readonly across: number
  private readonly cost: Int32Array
  private readonly came: Int32Array
  private readonly mark: Int32Array
  private marks = 0
  private heap = new Float64Array(8192)

  constructor(map: string, towns: number, people: number, seed: number, pact = 0, skill = 1) {
    this.land = growLand(map, towns, seed)
    this.rnd = random(seed ^ 0x5bd1e995)
    const size = this.size = this.land.size, count = size * size
    this.limit = most(towns)
    this.lot = new Int32Array(count)
    this.grid = new Uint8Array(count)
    this.crew = new Uint8Array(count)
    this.cost = new Int32Array(count)
    this.came = new Int32Array(count)
    this.mark = new Int32Array(count)
    this.across = Math.ceil(size / 4)
    this.cells = Array.from({ length: this.across * this.across }, () => [])
    for (let t = 0; t < count; t++) this.grid[t] = this.land.ground[t] !== GRASS || this.land.kind[t]! >= 0 ? 1 : 0

    const side = sides(towns, people, pact)
    // Allies are neighbours on the ring; otherwise the places are drawn.
    const order = side.map((_, i) => i).sort(pact ? (a, b) => side[a]! - side[b]! || a - b : () => 0)
    if (!pact) for (let i = towns - 1; i > 0; i--) {
      const k = Math.floor(this.rnd() * (i + 1)), swap = order[i]!
      order[i] = order[k]!
      order[k] = swap
    }
    for (let team = 0; team < towns; team++) {
      this.towns.push({
        team, side: side[team]!, store: [200, 200, 100, 100], age: 0, blades: 0, armour: 0, tools: 0, heads: 0, beds: 0, gone: false, kills: 0, hurt: -9999,
        computer: team >= people, skill, mind: { wave: 0, since: 0, foe: -1, out: false, taste: this.rnd() }
      })
    }
    order.forEach((team, place) => {
      const [x, y] = this.land.homes[place]!
      this.raise(team, HALL, Math.floor(x) - 1, Math.floor(y) - 1, true)
      for (let i = 0; i < 5; i++) this.employ(this.recruit(team, VILLAGER, x + (i - 2) * 0.8, y + 2.2))
      this.recruit(team, SPEAR, x, y - 2.2)
    })
    this.count()
  }

  hand(team: number, computer: boolean) {
    const town = this.towns[team]
    if (town) town.computer = computer
  }
  find(id: number) {
    return this.things.get(id)
  }
  unit(id: number) {
    const thing = this.things.get(id)
    return thing && 'task' in thing ? thing : undefined
  }
  building(id: number) {
    const thing = this.things.get(id)
    return thing && 'built' in thing ? thing : undefined
  }
  sideOf(team: number) {
    return this.towns[team]!.side
  }
  foes(a: number, b: number) {
    return this.towns[a]!.side !== this.towns[b]!.side
  }
  solid(t: number, side: number) {
    const g = this.grid[t]!
    return g === 1 || (g > 1 && g - 2 !== side)
  }
  tileAt(x: number, y: number) {
    return Math.min(this.size - 1, Math.max(0, Math.floor(y))) * this.size + Math.min(this.size - 1, Math.max(0, Math.floor(x)))
  }

  // ---------------------------------------------------------------- orders

  lead(team: number, order: Order) {
    const town = this.towns[team]
    if (!town || town.gone || this.won !== -1) return
    const [type, a = 0, b = 0] = order, mine = (from: number) => {
      const list: Unit[] = []
      for (let i = from; i < order.length; i++) {
        const unit = this.unit(order[i]!)
        if (unit && unit.team === team) list.push(unit)
      }
      return list
    }
    if (type === MARCH) this.march(mine(3), a / 10, b / 10)
    else if (type === TARGET) this.target(mine(2), a)
    else if (type === GATHER) {
      if (this.land.kind[a]! >= 0) for (const unit of mine(2)) {
        if (unit.kind === VILLAGER) this.gather(unit, a)
        else this.march([unit], a % this.size + 0.5, Math.floor(a / this.size) + 0.5)
      }
    } else if (type === BUILD) this.build(town, a, b % this.size, Math.floor(b / this.size), mine(3))
    else if (type === FENCE) this.fence(town, a, b, mine(3))
    else if (type === TRAIN) this.train(town, a, b)
    else if (type === CANCEL) this.cancel(town, a)
    else if (type === MEET) {
      const building = this.building(a)
      if (building?.team === team && b >= 0 && b < this.grid.length) {
        building.mx = b % this.size + 0.5
        building.my = Math.floor(b / this.size) + 0.5
        building.mt = this.lot[b] === building.id ? -1 : this.land.kind[b]! >= 0 ? b : -2
      }
    } else if (type === JOB) this.job(town, a)
    else if (type === HOME) {
      const list = mine(1), hall = this.nearest(team, list[0], b => b.kind === HALL || b.kind === CASTLE)
      if (hall) this.spread(list, hall.x, hall.y + hall.size / 2 + 1, RUNNING)
    }
  }

  private march(list: Unit[], x: number, y: number) {
    this.spread(list, x, y, MARCHING)
  }
  /** Everyone gets a place of their own around the spot. */
  private spread(list: Unit[], x: number, y: number, task: number) {
    const side = Math.ceil(Math.sqrt(list.length))
    list.forEach((unit, i) => {
      let gx = x + (i % side - (side - 1) / 2) * 0.75, gy = y + (Math.floor(i / side) - (side - 1) / 2) * 0.75
      gx = Math.min(this.size - 0.6, Math.max(0.6, gx))
      gy = Math.min(this.size - 0.6, Math.max(0.6, gy))
      if (this.solid(this.tileAt(gx, gy), this.sideOf(unit.team))) {
        const t = this.opening(gx, gy, this.sideOf(unit.team))
        gx = t % this.size + 0.5
        gy = Math.floor(t / this.size) + 0.5
      }
      this.go(unit, task, gx, gy)
    })
  }
  private go(unit: Unit, task: number, gx: number, gy: number) {
    Object.assign(unit, { task, gx, gy, mark: 0, own: false, aim: -1, stuck: 0, work: 0 })
    unit.path.length = 0
  }
  rest(unit: Unit) {
    this.go(unit, REST, unit.x, unit.y)
  }
  private target(list: Unit[], id: number) {
    const thing = this.find(id)
    if (!thing) return
    for (const unit of list) {
      if (this.foes(unit.team, thing.team)) {
        if (unit.kind === MONK && ('built' in thing || thing.kind === RAM || thing.kind === CATAPULT)) this.march([unit], thing.x, thing.y)
        else this.fight(unit, thing, false)
      } else if ('built' in thing) {
        if (unit.kind === VILLAGER && (thing.built < 1 || thing.hp < BUILDINGS[thing.kind]!.hp)) this.construct(unit, thing)
        else if (unit.kind === VILLAGER && thing.kind === FARM && thing.team === unit.team) this.plough(unit, thing)
        else if (unit.kind === VILLAGER && unit.load && (thing.kind === STORE || thing.kind === HALL) && thing.team === unit.team) {
          this.go(unit, HAULING, unit.x, unit.y)
        } else this.march([unit], thing.x, thing.y + thing.size / 2 + 0.6)
      } else this.march([unit], thing.x, thing.y)
    }
  }
  fight(unit: Unit, thing: Unit | Building, own: boolean) {
    const { gx, gy } = unit
    this.go(unit, FIGHTING, gx, gy)
    unit.mark = thing.id
    unit.own = own
    if (!own) Object.assign(unit, { gx: thing.x, gy: thing.y })
  }
  gather(unit: Unit, tile: number) {
    const kind = this.land.kind[tile]!
    this.go(unit, GATHERING, unit.x, unit.y)
    unit.tile = tile
    unit.trade = kind
    if (unit.cargo !== kind) unit.load = 0
    unit.cargo = kind
  }
  private plough(unit: Unit, farm: Building) {
    const other = this.unit(farm.farmer)
    if (other && other !== unit && other.mark === farm.id && other.team === unit.team) {
      const free = this.nearest(unit.team, unit, b => b.kind === FARM && b.built >= 1 && !this.ploughed(b))
      if (!free) return
      farm = free
    }
    this.go(unit, GATHERING, unit.x, unit.y)
    unit.tile = -1
    unit.mark = farm.id
    unit.trade = FOOD
    if (unit.cargo !== FOOD) unit.load = 0
    unit.cargo = FOOD
    farm.farmer = unit.id
  }
  ploughed(farm: Building) {
    const unit = this.unit(farm.farmer)
    return !!unit && unit.mark === farm.id && (unit.task === GATHERING || unit.task === HAULING)
  }
  construct(unit: Unit, building: Building) {
    this.go(unit, BUILDING, unit.x, unit.y)
    unit.mark = building.id
  }

  has({ store }: Town, cost: Cost) {
    return store[0] >= cost[0] && store[1] >= cost[1] && store[2] >= cost[2] && store[3] >= cost[3]
  }
  private pay({ store }: Town, cost: Cost, times = -1) {
    for (let i = 0; i < 4; i++) store[i]! += cost[i]! * times
  }

  /** Can this go here? `margin` keeps streets open around it. */
  fits(kind: number, tx: number, ty: number, margin = 0) {
    const { size } = BUILDINGS[kind]!
    if (tx < 1 || ty < 1 || tx + size > this.size - 1 || ty + size > this.size - 1) return false
    for (let y = ty - margin; y < ty + size + margin; y++) {
      for (let x = tx - margin; x < tx + size + margin; x++) {
        if (x < 0 || y < 0 || x >= this.size || y >= this.size) return false
        const t = y * this.size + x, edge = x < tx || y < ty || x >= tx + size || y >= ty + size
        if (edge ? this.lot[t] : this.lot[t] || this.grid[t]) return false
      }
    }
    return true
  }
  private build(town: Town, kind: number, tx: number, ty: number, crew: Unit[]) {
    const what = BUILDINGS[kind]
    if (!what || what.age > town.age || !this.has(town, what.cost) || !this.fits(kind, tx, ty)) return
    this.pay(town, what.cost)
    const building = this.raise(town.team, kind, tx, ty, false)
    this.news.push({ type: 'laid', x: building.x, y: building.y, team: town.team, kind })
    crew = crew.filter(unit => unit.kind === VILLAGER)
    for (const unit of crew.length ? crew : this.hands(town.team, building, what.time > 30 ? 3 : what.time > 15 ? 2 : 1)) this.construct(unit, building)
  }
  /** A line of wall, as far as the stone goes. */
  private fence(town: Town, from: number, to: number, crew: Unit[]) {
    const { size } = this, { cost } = BUILDINGS[WALL]!
    if (from < 0 || to < 0 || from >= this.grid.length || to >= this.grid.length) return
    let first: Building | undefined
    for (const t of line(size, from, to)) {
      if (!this.has(town, cost)) break
      if (!this.fits(WALL, t % size, Math.floor(t / size))) continue
      this.pay(town, cost)
      const wall = this.raise(town.team, WALL, t % size, Math.floor(t / size), false)
      first ??= wall
    }
    if (!first) return
    this.news.push({ type: 'laid', x: first.x, y: first.y, team: town.team, kind: WALL })
    crew = crew.filter(unit => unit.kind === VILLAGER)
    for (const unit of crew.length ? crew : this.hands(town.team, first, 2)) this.construct(unit, first)
  }
  /** Who should build this: whoever has nothing to do, or else whoever is close. */
  private hands(team: number, { x, y }: Building, count: number) {
    return this.units.filter(u => u.team === team && u.kind === VILLAGER && u.task !== BUILDING)
      .map(unit => ({ unit, far: gap(unit.x, unit.y, x, y) + (unit.task === REST ? -20 : unit.task === FIGHTING ? 20 : unit.trade === FOOD && unit.tile < 0 ? 4 : 0) }))
      .sort((a, b) => a.far - b.far || a.unit.id - b.unit.id).slice(0, count).map(({ unit }) => unit)
  }

  /** The cost of a unit or a lesson for this town, or nothing when it can't have it (yet). */
  price(town: Town, item: number): { cost: Cost; time: number; at: number } | undefined {
    const unit = UNITS[item]
    if (unit) return unit.age <= town.age ? unit : undefined
    const lesson = LESSONS[item], level = lesson?.levels[this.level(town, item)]
    return lesson && level && level.age <= town.age ? { ...level, at: lesson.at } : undefined
  }
  level(town: Town, lesson: number) {
    return lesson === AGE ? town.age : lesson === BLADES ? town.blades : lesson === ARMOUR ? town.armour : town.tools
  }
  learning(team: number, lesson: number) {
    return this.buildings.some(b => b.team === team && b.queue.includes(lesson))
  }
  private train(town: Town, item: number, id: number) {
    const price = this.price(town, item)
    if (!price || !this.has(town, price.cost) || (item >= AGE && this.learning(town.team, item))) return
    let best: Building | undefined
    for (const b of this.buildings) {
      if (b.team !== town.team || b.kind !== price.at || b.built < 1 || b.queue.length >= QUEUE || (id > 0 && b.id !== id)) continue
      if (!best || b.queue.length < best.queue.length) best = b
    }
    if (!best) return
    this.pay(town, price.cost)
    best.queue.push(item)
  }
  /** Stop the last thing in the queue, or take down what isn't finished. */
  private cancel(town: Town, id: number) {
    const building = this.building(id)
    if (building?.team !== town.team) return
    const item = building.queue.pop()
    if (item !== undefined) {
      if (!building.queue.length) building.left = -1
      const price = this.price(town, item)
      if (price) this.pay(town, price.cost, 1)
    } else if (building.built < 1) {
      this.pay(town, BUILDINGS[building.kind]!.cost, 1)
      building.hp = 0
    } else if (building.kind !== HALL) building.hp = 0
  }

  /** Send a villager to gather this: one without work, or else one from the biggest other group. */
  private job(town: Town, kind: number) {
    const crews: Unit[][] = [[], [], [], []]
    let free: Unit | undefined
    for (const unit of this.units) {
      if (unit.team !== town.team || unit.kind !== VILLAGER) continue
      if (unit.task === REST) free ??= unit
      else if (unit.task === GATHERING || unit.task === HAULING) crews[unit.trade]?.push(unit)
    }
    if (!free) {
      let most: Unit[] = []
      crews.forEach((crew, i) => {
        if (i !== kind && crew.length > most.length) most = crew
      })
      free = most.find(unit => !unit.load) ?? most[0]
    }
    if (free) this.employ(free, kind)
  }

  /** What the town is short of, going by its age. `but` leaves one out. */
  need(team: number, but = -1) {
    const { age, mind, computer, store } = this.towns[team]!, want = [[11, 9, 2, 0], [9, 7, 5, 2], [9, 6, 6, 3]][age]!, have = [0, 0, 0, 0]
    if (computer && mind.want) return this.shortest(team, mind.want.map((n, i) => i === but ? 0 : n))
    for (let i = 0; i < 4; i++) if (store[i]! > 800 || i === but) want[i] = 0
    return this.shortest(team, want, have)
  }
  private shortest(team: number, want: number[], have = [0, 0, 0, 0]) {
    for (const u of this.units) if (u.team === team && u.kind === VILLAGER && (u.task === GATHERING || u.task === HAULING || u.task === BUILDING) && u.trade >= 0) have[u.trade]!++
    let best = WOOD, least = Infinity
    for (let i = 0; i < 4; i++) {
      const score = want[i] ? (have[i]! + 1) / want[i]! : Infinity
      if (score < least) [best, least] = [i, score]
    }
    return best
  }
  /** Find a villager something to gather. */
  employ(unit: Unit, kind = this.need(unit.team)) {
    // Without berries or a free farm there is no food to get.
    for (const what of [kind, this.need(unit.team, FOOD), WOOD, FOOD, GOLD]) {
      if (what === FOOD) {
        const near = this.seek(unit, FOOD, 9), farm = near < 0 && this.nearest(unit.team, unit, b => b.kind === FARM && b.built >= 1 && !this.ploughed(b))
        if (farm) return this.plough(unit, farm)
        if (near >= 0) return this.gather(unit, near)
      } else {
        const tile = this.seek(unit, what, this.size)
        if (tile >= 0) return this.gather(unit, tile)
      }
    }
    this.rest(unit)
  }
  /** The best tile of a kind: close to a place to bring it, and not crowded. */
  private seek(unit: Unit, kind: number, far: number) {
    let best = -1, least = Infinity
    for (const b of this.buildings) {
      if (b.team !== unit.team || b.built < 1 || (b.kind !== HALL && b.kind !== STORE)) continue
      const [tile, gone] = this.closest(b.x, b.y, kind, Math.min(far, 9))
      const score = gone * 2 + gap(unit.x, unit.y, b.x, b.y) * 0.5
      if (tile >= 0 && score < least) [best, least] = [tile, score]
    }
    return best >= 0 || far <= 9 ? best : this.closest(unit.x, unit.y, kind, far)[0]
  }
  /** The nearest tile of a kind that someone can stand next to. */
  closest(x: number, y: number, kind: number, far: number): [tile: number, far: number] {
    const { size } = this, { kind: kinds } = this.land, cx = Math.floor(x), cy = Math.floor(y)
    let best = -1, least = Infinity
    for (let r = 0; r <= far && r - 1 < least; r++) {
      for (let ty = Math.max(0, cy - r); ty <= Math.min(size - 1, cy + r); ty++) {
        const rim = ty === cy - r || ty === cy + r
        for (let tx = cx - r; tx <= cx + r; tx += rim || !r ? 1 : 2 * r) {
          if (tx < 0 || tx >= size) continue
          const t = ty * size + tx
          if (kinds[t] !== kind || !this.reachable(t)) continue
          const away = gap(x, y, tx + 0.5, ty + 0.5) + (this.crew[t]! >= CROWD ? 4 : this.crew[t]! * 0.4) + (this.land.left[t]! > 0 ? 0 : 12)
          if (away < least) [best, least] = [t, away]
        }
      }
    }
    return [best, least]
  }
  private reachable(t: number) {
    const { size, grid } = this, x = t % size
    return (x > 0 && !grid[t - 1]) || (x < size - 1 && !grid[t + 1]) || (t >= size && !grid[t - size]) || (t < grid.length - size && !grid[t + size])
  }
  nearest(team: number, from: { x: number; y: number } | undefined, fine: (b: Building) => boolean) {
    let best: Building | undefined, least = Infinity
    for (const b of this.buildings) {
      if (b.team !== team || !fine(b)) continue
      const far = from ? gap(from.x, from.y, b.x, b.y) : 0
      if (far < least) [best, least] = [b, far]
    }
    return best
  }

  // ---------------------------------------------------------------- making and losing

  private recruit(team: number, kind: number, x: number, y: number): Unit {
    const unit: Unit = {
      id: this.next++, kind, team, hp: UNITS[kind]!.hp, x, y, px: x, py: y, fx: 0, fy: 1, task: REST, gx: x, gy: y, mark: 0, own: false, tile: -1,
      trade: -1, load: 0, cargo: -1, work: 0, cool: 0, path: [], aim: -1, stuck: 0, pose: 0
    }
    this.units.push(unit)
    this.things.set(unit.id, unit)
    return unit
  }
  private raise(team: number, kind: number, tx: number, ty: number, built: boolean) {
    const { size, hp } = BUILDINGS[kind]!, x = tx + size / 2, y = ty + size / 2
    const mid = this.size / 2, ahead = gap(x, y, mid, mid) || 1
    const building: Building = {
      id: this.next++, kind, team, hp: built ? hp : hp * 0.1, tx, ty, x, y, size, built: built ? 1 : 0, queue: [], left: -1,
      mx: x + (mid - x) / ahead * (size / 2 + 1.8), my: y + (mid - y) / ahead * (size / 2 + 1.8), mt: -1, cool: 0, farmer: 0, burnt: -9999
    }
    this.buildings.push(building)
    this.things.set(building.id, building)
    this.claim(building, building.id, kind === FARM ? 0 : kind === WALL ? 2 + this.sideOf(team) : 1)
    return building
  }
  private claim({ tx, ty, size }: Building, id: number, grid: number) {
    for (let y = ty; y < ty + size; y++) {
      for (let x = tx; x < tx + size; x++) {
        this.lot[y * this.size + x] = id
        this.grid[y * this.size + x] = grid
      }
    }
  }
  private count() {
    for (const town of this.towns) town.heads = town.beds = 0
    for (const unit of this.units) this.towns[unit.team]!.heads++
    for (const { team, kind, built, queue, left } of this.buildings) {
      const town = this.towns[team]!
      if (built >= 1) town.beds += BUILDINGS[kind]!.beds ?? 0
      // Whoever is in training has a bed already.
      if (left >= 0 && queue[0]! < AGE) town.heads++
    }
    for (const town of this.towns) town.beds = Math.min(this.limit, town.beds)
  }

  hurt(thing: Unit | Building, harm: number, team: number, from: number) {
    if (thing.hp <= 0) return
    const town = this.towns[thing.team]!
    thing.hp -= harm
    if ('built' in thing) thing.burnt = this.tick
    if (thing.hp <= 0) this.towns[team]!.kills++
    if (this.tick - town.hurt > 80) this.news.push({ type: 'raid', x: thing.x, y: thing.y, team: thing.team, kind: thing.kind })
    town.hurt = this.tick
    if ('task' in thing && thing.hp > 0 && thing.kind !== MONK) {
      // Hit back when there is nothing better to do.
      const foe = this.unit(from)
      if (foe && (thing.task === REST || (thing.task === FIGHTING && thing.own && this.building(thing.mark)))) this.fight(thing, foe, true)
    }
  }
  private bury() {
    if (this.units.some(u => u.hp <= 0)) {
      this.units = this.units.filter((unit) => {
        if (unit.hp > 0) return true
        this.things.delete(unit.id)
        this.news.push({ type: 'dead', x: unit.x, y: unit.y, team: unit.team, kind: unit.kind })
        return false
      })
    }
    if (!this.buildings.some(b => b.hp <= 0)) return
    const halls = this.buildings.filter(b => b.hp <= 0 && b.kind === HALL).map(b => b.team)
    const raze = () => {
      this.buildings = this.buildings.filter((b) => {
        if (b.hp > 0) return true
        this.things.delete(b.id)
        this.claim(b, 0, 0)
        this.news.push({ type: 'fell', x: b.x, y: b.y, team: b.team, kind: b.kind })
        return false
      })
    }
    raze()
    for (const team of halls) {
      const town = this.towns[team]!
      if (town.gone || this.buildings.some(b => b.team === team && b.kind === HALL && b.built >= 1)) continue
      // The last hall is gone, and the town with it.
      town.gone = true
      for (const b of this.buildings) if (b.team === team) b.hp = 0
      for (const u of this.units) if (u.team === team) u.hp = 0
    }
    if (halls.length) {
      raze()
      this.units = this.units.filter((unit) => {
        if (unit.hp > 0) return true
        this.things.delete(unit.id)
        return false
      })
      const left = new Set(this.towns.filter(town => !town.gone).map(({ side }) => side))
      if (left.size < 2) this.won = [...left][0] ?? 0
    }
  }

  // ---------------------------------------------------------------- a tick

  step() {
    if (this.won !== -1) return
    this.tick++
    this.paths = 14
    for (const town of this.towns) if (town.computer && !town.gone && (this.tick + town.team) % 10 === 0) think(this, town)
    for (const cell of this.cells) cell.length = 0
    this.crew.fill(0)
    for (const unit of this.units) {
      this.cells[this.cell(unit.x, unit.y)]!.push(unit)
      if ((unit.task === GATHERING || unit.task === HAULING) && unit.tile >= 0) this.crew[unit.tile]!++
    }
    for (const b of this.buildings) this.keep(b)
    for (const unit of this.units) this.live(unit)
    this.jostle()
    this.impact()
    this.bury()
    if (this.tick % 5 === 0) this.count()
  }
  private cell(x: number, y: number) {
    return Math.min(this.across - 1, Math.max(0, Math.floor(y / 4))) * this.across + Math.min(this.across - 1, Math.max(0, Math.floor(x / 4)))
  }
  /** Everyone within reach of a place */
  near(x: number, y: number, far: number, visit: (unit: Unit, far: number) => void) {
    const { across } = this, x1 = Math.max(0, Math.floor((x - far) / 4)), x2 = Math.min(across - 1, Math.floor((x + far) / 4))
    const y2 = Math.min(across - 1, Math.floor((y + far) / 4))
    for (let cy = Math.max(0, Math.floor((y - far) / 4)); cy <= y2; cy++) {
      for (let cx = x1; cx <= x2; cx++) {
        for (const unit of this.cells[cy * across + cx]!) {
          const away = gap(x, y, unit.x, unit.y)
          if (away <= far && unit.hp > 0) visit(unit, away)
        }
      }
    }
  }

  /** What a building does by itself: train, learn and shoot. */
  private keep(b: Building) {
    if (b.built < 1) return
    const town = this.towns[b.team]!, [item] = b.queue
    if (item !== undefined) {
      if (b.left < 0) {
        if (item >= AGE || town.heads < town.beds) {
          b.left = Math.round((item >= AGE ? LESSONS[item]!.levels[this.level(town, item)]!.time : UNITS[item]!.time) * RATE)
          if (item < AGE) town.heads++
        }
      } else if (--b.left <= 0) {
        b.queue.shift()
        b.left = -1
        if (item >= AGE) this.learn(town, item, b)
        else this.release(b, item)
      }
    }
    const { bows } = BUILDINGS[b.kind]!
    if (!bows || --b.cool > 0) return
    const [count, attack, range] = bows, foes: [Unit, number][] = []
    this.near(b.x, b.y, range + b.size / 2, (unit, far) => {
      if (this.foes(unit.team, b.team)) foes.push([unit, far + (unit.kind === RAM ? 20 : 0)])
    })
    b.cool = foes.length ? 15 : 4
    foes.sort((p, q) => p[1] - q[1] || p[0].id - q[0].id)
    for (let i = 0; i < count && foes.length; i++) {
      const [foe] = foes[i % foes.length]!
      this.shoot(b.x, b.y, foe, Math.max(1, attack * (foe.kind === RAM ? 0.1 : 1) + town.blades - this.towns[foe.team]!.armour), b.team, b.id, ARCHER)
    }
  }
  private learn(town: Town, item: number, b: Building) {
    if (item === AGE) town.age++
    else if (item === BLADES) town.blades++
    else if (item === ARMOUR) town.armour++
    else if (item === TOOLS) town.tools++
    this.news.push({ type: 'learned', x: b.x, y: b.y, team: town.team, kind: item })
  }
  private release(b: Building, kind: number) {
    const t = this.opening(b.x + (b.mx - b.x) * 0.9, b.y + (b.my - b.y) * 0.9, this.sideOf(b.team), b)
    const unit = this.recruit(b.team, kind, t % this.size + 0.5, Math.floor(t / this.size) + 0.5)
    this.news.push({ type: 'made', x: unit.x, y: unit.y, team: b.team, kind })
    if (kind === VILLAGER && b.mt >= 0 && this.land.kind[b.mt]! >= 0) this.gather(unit, b.mt)
    else if (kind === VILLAGER && b.mt === -1) this.employ(unit)
    else this.march([unit], b.mx + (this.rnd() - 0.5) * 1.6, b.my + (this.rnd() - 0.5) * 1.6)
  }
  /** The closest open tile, at the edge of a building when that is given. */
  private opening(x: number, y: number, side: number, beside?: Building) {
    const { size } = this, cx = Math.floor(x), cy = Math.floor(y)
    let best = -1, least = Infinity
    for (let r = 0; r < size && best < 0; r++) {
      for (let ty = Math.max(0, cy - r); ty <= Math.min(size - 1, cy + r); ty++) {
        for (let tx = Math.max(0, cx - r); tx <= Math.min(size - 1, cx + r); tx++) {
          const t = ty * size + tx
          if (this.solid(t, side)) continue
          const far = gap(x, y, tx + 0.5, ty + 0.5) + (beside ? outside(beside, tx + 0.5, ty + 0.5) * 2 : 0)
          if (far < least) [best, least] = [t, far]
        }
      }
    }
    return Math.max(0, best)
  }

  private live(u: Unit) {
    u.px = u.x
    u.py = u.y
    u.pose = 0
    if (u.hp <= 0) return
    if (u.cool > 0) u.cool--
    const side = this.sideOf(u.team), here = this.tileAt(u.x, u.y)
    if (this.solid(here, side)) {
      // Something was built on top of us: step aside.
      const t = this.opening(u.x, u.y, side)
      this.shift(u, t % this.size + 0.5, Math.floor(t / this.size) + 0.5)
      return
    }
    if (u.kind === MONK) this.heal(u)
    if (u.task === REST) {
      if (u.kind !== VILLAGER) this.watch(u)
    } else if (u.task === MARCHING || u.task === RUNNING) {
      if (u.task === MARCHING && u.kind !== VILLAGER && this.watch(u)) return
      if (this.walk(u, u.gx, u.gy, 0, 0.15) || u.stuck > 12) this.settle(u)
    } else if (u.task === FIGHTING) this.battle(u)
    else if (u.task === GATHERING) this.toil(u)
    else if (u.task === HAULING) this.haul(u)
    else if (u.task === BUILDING) this.erect(u)
  }
  private settle(u: Unit) {
    const { gx, gy, stuck } = u
    this.rest(u)
    if (stuck <= 12) Object.assign(u, { gx, gy })
  }

  /** Look around for someone to fight. */
  private watch(u: Unit) {
    if ((this.tick + u.id) % 4 || (u.kind === MONK && u.cool)) return false
    const foe = this.prey(u)
    if (!foe) return false
    if (u.task === REST && 'built' in foe && outside(foe, u.x, u.y) > 3) return false
    const back = u.task === MARCHING
    this.fight(u, foe, true)
    // A march goes on after the fight, and a guard goes back to its post.
    u.work = back ? 1 : 0
    return true
  }
  private prey(u: Unit) {
    const { sight } = UNITS[u.kind]!
    let best: Unit | Building | undefined, least = Infinity
    if (u.kind !== RAM) {
      this.near(u.x, u.y, sight, (foe, far) => {
        if (!this.foes(u.team, foe.team) || (u.kind === MONK && (foe.kind === RAM || foe.kind === CATAPULT || foe.kind === VILLAGER))) return
        const score = far + (foe.kind === VILLAGER ? 1.5 : 0) + (u.kind === ARCHER && foe.kind === RAM ? 6 : 0) - (edge(u.kind, foe.kind) > 1.2 ? 1 : 0)
        if (score < least) [best, least] = [foe, score]
      })
      if (best || u.kind === MONK) return best
    }
    for (const b of this.buildings) {
      if (!this.foes(u.team, b.team) || b.hp <= 0) continue
      const far = outside(b, u.x, u.y)
      if (far > sight) continue
      const score = far + (b.kind === WALL || b.kind === FARM ? 5 : BUILDINGS[b.kind]!.bows ? -1 : 0)
      if (score < least) [best, least] = [b, score]
    }
    return best
  }

  private battle(u: Unit) {
    const kind = UNITS[u.kind]!, foe = this.find(u.mark)
    if (!foe || foe.hp <= 0 || !this.foes(u.team, foe.team)) return this.relent(u)
    const wall = 'built' in foe
    if (u.own && (this.tick + u.id) % 10 === 0) {
      // Someone closer may be more urgent, and nobody chases forever.
      const other = this.prey(u), post = gap(u.x, u.y, u.gx, u.gy)
      if (u.work === 0 && u.kind !== MONK && post > 9) return this.go(u, RUNNING, u.gx, u.gy)
      if (other && other.id !== u.mark && (wall || gap(u.x, u.y, other.x, other.y) + 1.5 < gap(u.x, u.y, foe.x, foe.y))) {
        u.mark = other.id
        u.aim = -1
        return
      }
    }
    const far = wall ? outside(foe, u.x, u.y) : gap(u.x, u.y, foe.x, foe.y) - 0.2
    const reach = kind.range || ARM
    if (far > reach) {
      if (wall) this.walk(u, foe.tx, foe.ty, foe.size, reach)
      else this.walk(u, foe.x, foe.y, 0, reach)
      if (u.stuck > 25) this.relent(u)
      return
    }
    u.path.length = 0
    u.aim = -1
    u.stuck = 0
    this.face(u, foe.x, foe.y)
    u.pose = 2
    if (u.kind === MONK) {
      if (wall || u.cool) return
      if (++u.stuck && ++u.load >= SERMON) {
        u.load = 0
        u.cool = kind.load
        foe.team = u.team
        this.rest(foe)
        foe.load = 0
        this.news.push({ type: 'turned', x: foe.x, y: foe.y, team: u.team, kind: foe.kind })
        this.relent(u)
      }
      u.stuck = 0
      return
    }
    if (u.cool) return
    u.cool = kind.load
    const town = this.towns[u.team]!
    const harm = Math.max(1, (kind.attack + town.blades * (u.kind === CATAPULT || u.kind === RAM ? 3 : 1.5)) * edge(u.kind, wall ? -1 : foe.kind) - (wall ? 2 : UNITS[foe.kind]!.armour + this.towns[foe.team]!.armour))
    if (kind.range) this.shoot(u.x, u.y, foe, harm, u.team, u.id, u.kind)
    else {
      this.hurt(foe, harm, u.team, u.id)
      this.news.push({ type: 'hit', x: (u.x + foe.x) / 2, y: (u.y + foe.y) / 2, team: u.team, kind: u.kind })
    }
  }
  /** The fight is over: go on with the march, or back to the post. */
  private relent(u: Unit) {
    if (u.own && u.work) this.go(u, MARCHING, u.gx, u.gy)
    else if (u.own) this.go(u, MARCHING, u.gx, u.gy)
    else {
      this.rest(u)
      if (u.kind === VILLAGER && u.trade >= 0) this.employ(u, u.trade)
    }
  }
  private heal(u: Unit) {
    if (this.tick % 10 || u.task === FIGHTING) return
    let worst: Unit | undefined, least = 1
    this.near(u.x, u.y, 4.5, (ally) => {
      const share = ally.hp / UNITS[ally.kind]!.hp
      if (!this.foes(u.team, ally.team) && ally.kind !== RAM && ally.kind !== CATAPULT && share < least) [worst, least] = [ally, share]
    })
    if (!worst) return
    worst.hp = Math.min(UNITS[worst.kind]!.hp, worst.hp + 5)
    u.pose = 2
  }

  private shoot(x: number, y: number, foe: Unit | Building, harm: number, team: number, from: number, kind: number) {
    const far = gap(x, y, foe.x, foe.y)
    this.shots.push({ x, y, tx: foe.x, ty: foe.y, mark: foe.id, harm, team, from, kind, born: this.tick, lands: this.tick + Math.max(1, Math.round(far * (kind === CATAPULT ? 1.6 : 0.8))) })
  }
  private impact() {
    if (!this.shots.length) return
    const landing = this.shots.filter(shot => shot.lands <= this.tick)
    if (!landing.length) return
    this.shots = this.shots.filter(shot => shot.lands > this.tick)
    for (const shot of landing) {
      if (shot.kind !== CATAPULT) {
        const foe = this.find(shot.mark)
        if (foe && this.foes(shot.team, foe.team)) this.hurt(foe, shot.harm, shot.team, shot.from)
        continue
      }
      // A stone hits whoever stands where it lands.
      const foe = this.building(shot.mark)
      if (foe) this.hurt(foe, shot.harm, shot.team, shot.from)
      const crowd: [Unit, number][] = []
      this.near(shot.tx, shot.ty, 1.3, (unit, far) => {
        if (this.foes(shot.team, unit.team)) crowd.push([unit, far])
      })
      for (const [unit, far] of crowd) this.hurt(unit, Math.max(1, shot.harm * (foe ? 0.3 : 1) * (1 - far / 2.2)), shot.team, shot.from)
      this.news.push({ type: 'hit', x: shot.tx, y: shot.ty, team: shot.team, kind: CATAPULT })
    }
  }

  private toil(u: Unit) {
    const { land, size } = this, town = this.towns[u.team]!
    if (u.load >= CARRY) {
      u.task = HAULING
      u.aim = -1
      u.path.length = 0
      return
    }
    let pace: number
    if (u.tile < 0) {
      const farm = this.building(u.mark)
      if (!farm || farm.kind !== FARM || farm.team !== u.team) return this.employ(u, FOOD)
      farm.farmer = u.id
      // Up and down the furrows
      const spot = Math.floor((this.tick + u.id * 7) / 50) % 4
      if (!this.walk(u, farm.x + (spot % 3 ? 0.5 : -0.5), farm.y + (spot > 1 ? 0.5 : -0.5), 0, 0.2) && outside(farm, u.x, u.y) > 0) return
      pace = PIECE_FARM
    } else {
      const kind = land.kind[u.tile]!
      if (kind !== u.trade) {
        const [tile] = this.closest(u.tile % size + 0.5, Math.floor(u.tile / size) + 0.5, u.trade, 7)
        if (tile < 0) return this.employ(u, u.trade)
        u.tile = tile
        u.aim = -1
        return
      }
      if (!this.walk(u, u.tile % size, Math.floor(u.tile / size), 1, 0.45)) {
        if (u.stuck > 20) {
          // Can't get there. Try another, and not the same one again.
          u.stuck = 0
          const ways = this.closest(u.x, u.y, u.trade, 12)[0]
          if (ways < 0 || ways === u.tile) this.rest(u)
          else this.gather(u, ways)
        }
        return
      }
      this.face(u, u.tile % size + 0.5, Math.floor(u.tile / size) + 0.5)
      pace = PIECE[kind]! * (land.left[u.tile]! > 0 ? 1 : SCRAPS)
    }
    u.pose = 2
    u.stuck = 0
    u.work += 1 + town.tools * 0.2
    if (u.work < pace) return
    u.work -= pace
    u.load++
    if (u.tile < 0 || land.left[u.tile]! <= 0) return
    if (--land.left[u.tile]! <= 0 && u.trade <= WOOD) {
      land.kind[u.tile] = -1
      this.grid[u.tile] = 0
    }
  }
  private haul(u: Unit) {
    const store = this.nearest(u.team, u, b => b.built >= 1 && (b.kind === HALL || b.kind === STORE))
    if (!store) return this.rest(u)
    if (!this.walk(u, store.tx, store.ty, store.size, 0.45)) {
      if (u.stuck > 40) this.rest(u)
      return
    }
    if (u.cargo >= 0) this.towns[u.team]!.store[u.cargo]! += u.load
    u.load = 0
    u.work = 0
    u.aim = -1
    u.path.length = 0
    if (u.trade < 0) return this.rest(u)
    u.task = GATHERING
  }
  private erect(u: Unit) {
    const b = this.building(u.mark), kind = b && BUILDINGS[b.kind]!
    if (!b || !kind || b.hp <= 0 || (b.built >= 1 && b.hp >= kind.hp)) return this.onwards(u, b)
    // A farm is open ground, so stand next to it.
    if (!this.walk(u, b.tx, b.ty, b.size, 0.5)) {
      if (u.stuck > 40) this.onwards(u, undefined)
      return
    }
    this.face(u, b.x, b.y)
    u.pose = 2
    u.stuck = 0
    const part = 1 / (kind.time * RATE)
    if (b.built < 1) {
      b.built += part
      b.hp = Math.min(kind.hp, b.hp + kind.hp * 0.9 * part)
      if (b.built > 0.9999) {
        b.built = 1
        this.news.push({ type: 'built', x: b.x, y: b.y, team: b.team, kind: b.kind })
        this.count()
      }
    } else {
      const { store } = this.towns[u.team]!
      if (this.tick % 10 === 0 && store[WOOD] > 0) store[WOOD]--
      if (store[WOOD] > 0) b.hp = Math.min(kind.hp, b.hp + kind.hp * 0.4 * part)
    }
  }
  /** Done building. There is always something else. */
  private onwards(u: Unit, done: Building | undefined) {
    const next = this.nearest(u.team, u, b => b.built < 1 && gap(u.x, u.y, b.x, b.y) < 14)
    if (next) return this.construct(u, next)
    if (done?.kind === FARM && done.built >= 1 && !this.ploughed(done)) return this.plough(u, done)
    if (done?.kind === STORE) {
      let best = -1, least = Infinity
      for (let kind = 0; kind < 4; kind++) {
        const [tile, far] = this.closest(done.x, done.y, kind, 5)
        if (tile >= 0 && far < least) [best, least] = [tile, far]
      }
      if (best >= 0) return this.gather(u, best)
    }
    if (u.trade === FOOD) return this.employ(u, FOOD)
    if (u.trade >= 0) return this.employ(u, u.trade)
    this.employ(u)
  }

  // ---------------------------------------------------------------- walking

  private face(u: Unit, x: number, y: number) {
    const far = gap(u.x, u.y, x, y)
    if (far < 0.001) return
    u.fx = (x - u.x) / far
    u.fy = (y - u.y) / far
  }
  /** One step towards a place, without looking. */
  private shift(u: Unit, x: number, y: number) {
    const far = gap(u.x, u.y, x, y), step = UNITS[u.kind]!.pace / RATE
    this.face(u, x, y)
    u.pose = 1
    if (far <= step) {
      u.x = x
      u.y = y
      return true
    }
    u.x += u.fx * step
    u.y += u.fy * step
    return false
  }
  /** Walk to a square of tiles, or to a spot when `wide` is 0. True once it is within reach. */
  private walk(u: Unit, x: number, y: number, wide: number, reach: number) {
    const cx = Math.min(x + wide, Math.max(x, u.x)), cy = Math.min(y + wide, Math.max(y, u.y))
    if (gap(u.x, u.y, cx, cy) <= reach) return true
    const { size } = this, side = this.sideOf(u.team), key = (Math.floor(y) * size + Math.floor(x)) * 4 + wide
    if (u.aim !== key && (u.aim < 0 || (this.tick + u.id) % 6 === 0)) {
      if (this.clear(u.x, u.y, cx, cy, side, wide > 0)) {
        u.path.length = 0
        u.aim = key
      } else if (this.paths > 0) {
        this.paths--
        u.path = this.route(u, Math.floor(x), Math.floor(y), Math.max(1, wide), side)
        u.aim = key
      } else if (u.aim < 0) return false
    }
    const way = u.path[u.path.length - 1]
    const tx = way === undefined ? cx : way % size + 0.5, ty = way === undefined ? cy : Math.floor(way / size) + 0.5
    const ox = u.x, oy = u.y, here = this.tileAt(ox, oy)
    const there = this.shift(u, tx, ty)
    const now = this.tileAt(u.x, u.y)
    if (now !== here && this.solid(now, side)) {
      u.x = ox
      u.y = oy
      const wall = this.building(this.lot[now]!)
      if (wall?.kind === WALL && u.kind !== VILLAGER && u.kind !== MONK && this.foes(u.team, wall.team)) {
        // The way is through this wall.
        const { gx, gy, task } = u
        if (task === MARCHING || task === FIGHTING) {
          this.fight(u, wall, true)
          Object.assign(u, { gx, gy, work: 1 })
          return false
        }
      }
      u.aim = -1
      u.stuck += 2
      u.pose = 0
      return false
    }
    if (u.stuck > 0 && this.tick % 3 === 0) u.stuck--
    if (there && way !== undefined) u.path.pop()
    if (there && way === undefined) u.stuck += 3
    return false
  }
  /** Can you walk straight there? `last` allows the end itself to be closed. */
  private clear(ax: number, ay: number, bx: number, by: number, side: number, last: boolean) {
    const far = gap(ax, ay, bx, by), steps = Math.ceil(far * 3), { size } = this, end = this.tileAt(bx, by)
    let before = this.tileAt(ax, ay)
    for (let i = 1; i <= steps; i++) {
      const t = this.tileAt(ax + (bx - ax) * i / steps, ay + (by - ay) * i / steps)
      if (t === before) continue
      if (last && t === end) return true
      if (this.solid(t, side)) return false
      // No squeezing between two corners
      const dx = t % size - before % size, dy = Math.floor(t / size) - Math.floor(before / size)
      if (dx && dy && (this.solid(before + dx, side) || this.solid(before + dy * size, side))) return false
      before = t
    }
    return true
  }

  /** The tiles to walk over, last one first. The goal may be closed, like a building; when it can't be reached, this ends close by. */
  private route(u: Unit, gx: number, gy: number, wide: number, side: number) {
    const { size, cost, came, mark } = this, start = this.tileAt(u.x, u.y), breaks = u.kind !== VILLAGER && u.kind !== MONK, run = ++this.marks
    const ahead = (x: number, y: number) => {
      const dx = x < gx ? gx - x : x >= gx + wide ? x - gx - wide + 1 : 0, dy = y < gy ? gy - y : y >= gy + wide ? y - gy - wide + 1 : 0
      return dx > dy ? dx * 10 + dy * 4 : dy * 10 + dx * 4
    }
    let filled = 0, near = start, least = ahead(start % size, Math.floor(start / size)), end = -1
    let heap = this.heap
    const push = (value: number) => {
      if (filled === heap.length) {
        const more = new Float64Array(filled * 2)
        more.set(heap)
        this.heap = heap = more
      }
      let i = filled++
      while (i > 0) {
        const up = (i - 1) >> 1
        if (heap[up]! <= value) break
        heap[i] = heap[up]!
        i = up
      }
      heap[i] = value
    }
    const pop = () => {
      const top = heap[0]!, value = heap[--filled]!
      let i = 0
      for (;;) {
        let k = i * 2 + 1
        if (k >= filled) break
        if (k + 1 < filled && heap[k + 1]! < heap[k]!) k++
        if (heap[k]! >= value) break
        heap[i] = heap[k]!
        i = k
      }
      heap[i] = value
      return top
    }
    mark[start] = run
    cost[start] = 0
    came[start] = -1
    push(least * 65536 + start)
    for (let looked = 0; filled && looked < 3200; looked++) {
      const top = pop(), t = top % 65536, x = t % size, y = Math.floor(t / size), so = cost[t]!, rest = ahead(x, y)
      // An old entry for a tile that was reached a shorter way since.
      if (Math.floor(top / 65536) > so + rest * 1.2 + 1) continue
      if (rest === 0) {
        end = t
        break
      }
      if (rest < least) [near, least] = [t, rest]
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy
          if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= size || ny >= size) continue
          const n = ny * size + nx, left = ahead(nx, ny)
          let price = dx && dy ? 14 : 10
          if (dx && dy && (this.solid(t + dx, side) || this.solid(t + dy * size, side))) continue
          if (left > 0 && this.solid(n, side)) {
            if (!breaks || this.grid[n]! < 2) continue
            price += 150
          }
          const total = so + price
          if (mark[n] === run && cost[n]! <= total) continue
          mark[n] = run
          cost[n] = total
          came[n] = t
          push(Math.floor(total + left * 1.2) * 65536 + n)
        }
      }
    }
    if (end < 0) {
      end = near
      u.stuck += 4
    } else end = came[end]!
    const tiles: number[] = []
    for (let t = end; t >= 0 && t !== start; t = came[t]!) tiles.push(t)
    // Cut the corners: keep only the tiles where you have to turn.
    const turns: number[] = []
    let ax = u.x, ay = u.y, i = tiles.length - 1
    while (i >= 0) {
      let k = i
      while (k > 0 && this.clear(ax, ay, tiles[k - 1]! % size + 0.5, Math.floor(tiles[k - 1]! / size) + 0.5, side, false)) k--
      turns.push(tiles[k]!)
      ax = tiles[k]! % size + 0.5
      ay = Math.floor(tiles[k]! / size) + 0.5
      i = k - 1
    }
    return turns.reverse()
  }

  /** Nobody stands on top of someone else, except at work. */
  private jostle() {
    const busy = (u: Unit) => u.task >= GATHERING || u.hp <= 0
    for (const u of this.units) {
      if (busy(u)) continue
      const room = u.kind === RAM || u.kind === CATAPULT ? 0.8 : u.kind === KNIGHT ? 0.62 : 0.5
      let sx = 0, sy = 0
      this.near(u.x, u.y, room, (other, far) => {
        if (other === u || busy(other)) return
        if (far < 0.01) {
          sx += u.id < other.id ? 0.1 : -0.1
          sy += u.id % 2 ? 0.06 : -0.06
          return
        }
        const push = (room - far) * 0.3 / far
        sx += (u.x - other.x) * push
        sy += (u.y - other.y) * push
      })
      if (!sx && !sy) continue
      const long = Math.sqrt(sx * sx + sy * sy), most = long > 0.14 ? 0.14 / long : 1
      const x = u.x + sx * most, y = u.y + sy * most
      if (x < 0.3 || y < 0.3 || x > this.size - 0.3 || y > this.size - 0.3 || this.solid(this.tileAt(x, y), this.sideOf(u.team))) continue
      u.x = x
      u.y = y
      // In a crowd, close to where you were going is good enough.
      if (u.task === MARCHING && gap(x, y, u.gx, u.gy) < 1.3) u.stuck++
    }
  }
}

export const gap = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by))
/** How far a place is from the walls of a building */
export const outside = ({ tx, ty, size }: { tx: number; ty: number; size: number }, x: number, y: number) =>
  gap(x, y, Math.min(tx + size, Math.max(tx, x)), Math.min(ty + size, Math.max(ty, y)))
/** The tiles in a line, without gaps at the corners. */
export function line(size: number, from: number, to: number) {
  let x = from % size, y = Math.floor(from / size)
  const bx = to % size, by = Math.floor(to / size), dx = Math.abs(bx - x), dy = Math.abs(by - y), list = [from]
  for (let i = 0, off = dx - dy; i < dx + dy; i++) {
    if (off > 0) {
      x += bx > x ? 1 : -1
      off -= 2 * dy
    } else {
      y += by > y ? 1 : -1
      off += 2 * dx
    }
    list.push(y * size + x)
  }
  return list
}
