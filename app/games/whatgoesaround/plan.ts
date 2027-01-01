import type { Fleet, Goal, OrbitMine, OrbitView } from './engine'
import { CLOCK } from './orbit'
import { BOOST, boostOf, dryOf, heads, HEAVY, nobody, range, SHIPS, SLING, tankOf, type Crew, type Tank } from './rules'
import { along, best, column, detour, strike, trip, type End, type Option, type Place, type Trip, type Trouble } from './trip'
import { BODIES, worldAt } from './worlds'

/** A journey somebody is thinking about. Only this screen knows it. */
export interface Draft {
  from: string | number
  to: Goal
  crew: Crew
  how: 'cheap' | 'fast' | 'hand'
  leave: number
  arrive: number
  /** Brake in the air */
  air: boolean
  /** An extra tank */
  boost: boolean
  /** Go through them instead of along with them */
  cross: boolean
  /** Swing past Bellow at this time */
  via?: number
  /** Let go of the rock on a path to the target */
  tow: boolean
  /** Push the rock aside as soon as you hold it */
  aside: boolean
}
export interface Deal {
  trip?: Trip
  trouble?: Trouble | 'far' | 'empty'
  /** km/s it has */
  range: number
  /** The cheapest it can be in the next minutes */
  least?: number
  bars: { leave: number; total?: number }[]
  /** Arrivals that can be paid when it leaves at the chosen moment */
  open: [number, number][]
}

export const STEP = 5, AHEAD = 48
/** Nobody flies on the last drop. */
const SPARE = 0.985
const SWING = 'bellow'

/** The war as one player knows it: their ships with an order are groups of their own, which the others can't see. */
export function reveal(view: OrbitView, mine: OrbitMine | undefined, you: number): OrbitView {
  if (!mine?.waits.length) return view
  const fleets = view.fleets.flatMap((fleet) => {
    if (fleet.who !== you || !fleet.at || fleet.air || fleet.strike) return [fleet]
    const crew = { ...fleet.crew }
    for (const wait of mine.waits) if (wait.at === fleet.at) for (const ship of SHIPS) crew[ship] -= wait.crew[ship]
    return heads(crew) ? [{ ...fleet, crew }] : []
  })
  return { ...view, fleets: [...fleets, ...mine.waits] }
}
export const poolOf = (view: OrbitView, mine: OrbitMine, you: number, key: string) => view.fleets.find(fleet => fleet.who === you && fleet.at === key && !fleet.strike && !fleet.air && !mine.fleets[fleet.id]?.next)
/** A small system has no giant. */
export const canSwing = ({ from, to }: Draft, { worlds }: OrbitView) => worlds.some(({ key }) => key === SWING) && from !== SWING && to.world !== SWING && to.world !== undefined

/** Works out what a journey costs, now and later. Columns of prices are kept, because worlds run on rails. */
export class Pilot {
  private known = new Map<string, Option[]>()
  private last = ''

  place(view: OrbitView, goal: Goal): Place | undefined {
    if (goal.world !== undefined) {
      const spot = view.worlds.find(({ key }) => key === goal.world)
      return spot && { spot }
    }
    const arc = goal.fleet !== undefined ? view.fleets.find(({ id }) => id === goal.fleet)?.arc : view.rocks.find(({ id }) => id === goal.rock)?.arc
    return arc && { arc }
  }
  end({ to, air, cross, tow }: Draft): End {
    if (tow || cross) return 'cross'
    return to.world === undefined ? 'meet' : air && BODIES[to.world]!.air ? 'air' : 'brake'
  }
  range(draft: Draft, view: OrbitView, mine: OrbitMine, you: number) {
    const level = mine.tech.engines
    if (typeof draft.from === 'number') {
      const fleet = view.fleets.find(({ id }) => id === draft.from), secret = mine.fleets[draft.from]
      return fleet && secret ? range(fleet.crew, secret.tank, level, draft.tow ? HEAVY : 0) : 0
    }
    const pool = poolOf(view, mine, you, draft.from), secret = pool && mine.fleets[pool.id]
    if (!pool || !secret || !heads(draft.crew)) return 0
    const tank: Tank = { fuel: secret.tank.fuel * tankOf(draft.crew) / tankOf(pool.crew) }
    if (draft.boost) Object.assign(tank, { stage: boostOf(draft.crew).fuel, shell: dryOf(draft.crew) * BOOST.shell })
    return range(draft.crew, tank, level)
  }

  /** Bring the draft up to date and say what it costs. */
  deal(draft: Draft, view: OrbitView, mine: OrbitMine, you: number, t: number): Deal | undefined {
    const from = typeof draft.from === 'string' ? this.place(view, { world: draft.from }) : this.place(view, { fleet: draft.from }), to = this.place(view, draft.to)
    if (!from || !to) return undefined
    const end = this.end(draft), shield = mine.tech.shields > 0, wish = { from, to, end, shield }, purse = this.range(draft, view, mine, you), budget = purse * SPARE
    const sort = [draft.from, 'arc' in from ? from.arc.t : '', JSON.stringify(draft.to), 'arc' in to ? to.arc.t : '', end, shield].join('/')
    if (sort !== this.last) this.known.clear()
    const first = Math.ceil((t + 1) / STEP) * STEP, bars: Deal['bars'] = [], all: Option[] = []
    for (let i = 0; i < AHEAD; i++) {
      const leave = first + i * STEP, id = String(leave)
      let list = this.known.get(id)
      if (!list) this.known.set(id, list = column(wish, leave, 22))
      bars.push({ leave, total: list.length ? Math.min(...list.map(({ total }) => total)) : undefined })
      all.push(...list)
    }
    for (const id of this.known.keys()) if (Number(id) < first) this.known.delete(id)
    const least = all.length ? Math.min(...all.map(({ total }) => total)) : undefined, gone = draft.leave < t + 0.6, key = `${sort}/${draft.how}/${budget > 0 ? Math.floor(budget * 20) : 0}`
    if (draft.how !== 'hand') {
      draft.via = undefined
      // A plan stays as it is, until its moment has gone or something else can be paid.
      if (gone || key !== this.last + this.mode) {
        const now = column(wish, t + 1.2, 22), pick = this.choose([...now, ...all], budget, draft.how === 'fast', t) ?? best(all, Infinity)
        if (pick) Object.assign(draft, this.polish(wish, pick, budget, draft.how === 'fast'))
      }
    } else if (gone) {
      draft.leave = t + 1.2
      if (draft.via !== undefined && draft.via < draft.leave + 5) draft.via = undefined
      draft.arrive = Math.max(draft.arrive, draft.leave + 5)
    }
    this.last = sort
    this.mode = key.slice(sort.length)
    const plan = trip({ ...wish, leave: draft.leave, fly: draft.arrive - draft.leave, via: this.swing(draft, view) }), open: [number, number][] = []
    if (draft.via === undefined) {
      let run: [number, number] | undefined
      for (const { leave, fly, total } of column(wish, draft.leave, 50)) {
        if (total > budget) {
          run = undefined
          continue
        }
        if (run && leave + fly - run[1] < 12) run[1] = leave + fly
        else open.push(run = [leave + fly, leave + fly])
      }
    }
    const trouble = typeof plan !== 'object' ? plan : !heads(draft.crew) && typeof draft.from === 'string' ? 'empty' : plan.total > budget ? 'far' : undefined
    return { trip: typeof plan === 'object' ? plan : undefined, trouble, range: purse, least, bars, open }
  }
  private mode = ''
  private choose(all: Option[], budget: number, quick: boolean, t: number) {
    if (quick) return best(all, budget, true)
    // Cheap is good, but not ten minutes of waiting for a drop of fuel.
    let pick: Option | undefined, least = Infinity
    for (const option of all) {
      const worth = option.total + 0.005 * (option.leave - t) + 0.002 * option.fly
      if (option.total <= budget && worth < least) {
        least = worth
        pick = option
      }
    }
    return pick
  }
  /** The table has gaps. Look around the best place in it. */
  private polish(wish: Parameters<typeof column>[0], { leave, fly, total }: Option, budget: number, quick: boolean) {
    let found = { leave, arrive: leave + fly }, least = quick ? fly : total
    for (let k = -8; k <= 8; k++) {
      const more = fly * (1 + k * 0.012), way = trip({ ...wish, leave, fly: more })
      if (typeof way !== 'object' || (quick && way.total > budget)) continue
      const worth = quick ? more : way.total
      if (worth < least) {
        least = worth
        found = { leave, arrive: leave + more }
      }
    }
    return found
  }
  private swing({ via, leave }: Draft, view: OrbitView) {
    const spot = via === undefined ? undefined : view.worlds.find(({ key }) => key === SWING)
    return spot && { spot, fly: via! - leave }
  }
  /** The cheapest way past Bellow in the next minutes, whether it pays or not */
  past(draft: Draft, view: OrbitView, mine: OrbitMine, t: number) {
    const from = typeof draft.from === 'string' ? this.place(view, { world: draft.from }) : this.place(view, { fleet: draft.from }), to = this.place(view, draft.to), spot = view.worlds.find(({ key }) => key === SWING)
    if (!from || !to || !spot) return false
    const way = detour({ from, to, end: this.end(draft), shield: mine.tech.shields > 0 }, spot, Array.from({ length: 20 }, (_, i) => t + 3 + i * 12))
    if (!way) return false
    Object.assign(draft, { how: 'hand', leave: way.leave, arrive: way.leave + way.fly, via: way.leave + way.via.fly })
    return true
  }
  /** The cheapest arrival for somebody who leaves at this moment */
  meets(draft: Draft, view: OrbitView, mine: OrbitMine, leave: number) {
    const from = typeof draft.from === 'string' ? this.place(view, { world: draft.from }) : this.place(view, { fleet: draft.from }), to = this.place(view, draft.to)
    const pick = from && to && best(column({ from, to, end: this.end(draft), shield: mine.tech.shields > 0 }, leave, 60), Infinity)
    return pick ? leave + pick.fly : leave + draft.arrive - draft.leave
  }
  /** What the server wants to hear */
  order(draft: Draft) {
    const { from, crew, to, leave, arrive, boost, aside, via } = draft
    return { send: { from, crew: typeof from === 'string' ? crew : undefined, to, leave, arrive, end: this.end(draft), via: via === undefined ? undefined : { key: SWING, at: via }, boost, aside } }
  }
}

/** The quickest throw from a slinger that reaches, or how long to wait for one */
export function aim(view: OrbitView, mine: OrbitMine, key: string, to: string, t: number): { trip: Trip } | { wait?: number } {
  const spot = view.worlds.find(world => world.key === key)!, target = view.worlds.find(world => world.key === to)!, most = SLING[mine.tech.engines]! * SPARE
  const now = (leave: number) => best(column({ from: { spot }, to: { spot: target }, end: 'cross' }, leave, 26).filter(({ trip }) => trip.out < most), Infinity, true)
  const found = now(t + 0.3)
  if (found) return { trip: found.trip }
  for (let wait = 6; wait < 400; wait += 6) if (now(t + wait)) return { wait }
  return {}
}

/** What your guns over a world can do to a fleet on its way there */
export function crossing(view: OrbitView, mine: OrbitMine, you: number, enemy: Fleet, t: number) {
  const { near, arc } = enemy
  if (!near?.world || !arc) return undefined
  const pool = poolOf(view, mine, you, near.world), secret = pool && mine.fleets[pool.id]
  if (!pool?.crew.raider || !secret) return undefined
  const s = along(arc, near.t), w = worldAt(view.worlds.find(({ key }) => key === near.world)!, near.t), { mu, park } = BODIES[near.world]!
  const found = strike(near.world, s.vx - w.vx, s.vy - w.vy, pool.angle + Math.sqrt(mu / park ** 3) * CLOCK * (near.t - pool.since), t + 0.6 - near.t)
  const guns: Crew = { ...nobody(), raider: pool.crew.raider }, reach = range(guns, { fuel: secret.tank.fuel * tankOf(guns) / tankOf(pool.crew) }, mine.tech.engines)
  return found && found.cost < reach * SPARE ? { ...found, guns: pool.crew.raider } : undefined
}

/** Who should go, when somebody asks for a journey there */
export function crewFor(view: OrbitView, you: number, pool: Crew, to: Goal): Crew {
  if (to.rock !== undefined) return { ...nobody(), tug: Math.min(1, pool.tug) }
  if (to.fleet !== undefined) return { ...nobody(), raider: pool.raider }
  const world = view.worlds.find(({ key }) => key === to.world)
  if (!world || world.who === you) return { ...pool }
  return { raider: world.who === null ? 0 : pool.raider, lander: Math.min(pool.lander, world.guards + (world.who === null ? 1 : 2)), tug: 0 }
}
