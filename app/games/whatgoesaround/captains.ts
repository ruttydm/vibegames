import type { Fleet, Goal, Orrery, World } from './engine'
import { boostOf, BUILD, heads, MOST, nobody, range, SHIP, SLING, tankOf, TECH, THROW, type Crew, type Kind, type Ship } from './rules'
import { best, column, type End, type Option, type Place } from './trip'
import { BODIES } from './worlds'

/** Routes one thought may look at. The server has more to do than this war. */
const WORK = 360
/** A gentle captain lets everybody settle in first, and its navy stays small for a long time. */
const PEACE = 900, FEW = 16
const PAUSE = { easy: 8, normal: 3.5, hard: 1.8 }
/** How much stronger it wants to be before it attacks */
const NERVE = { easy: 1.7, normal: 1.3, hard: 1.1 }

/** A computer player. It sees what everybody can see and gives the same orders as a person. */
export class Captain {
  private next = 0
  private settling = 0
  private moving = 0
  private throwing = 0
  private work = 0
  constructor(private war: Orrery, private id: number) {}

  think(t: number) {
    if (t < this.next) return
    const { war } = this, { level } = war.view
    this.next = t + PAUSE[level] * (0.8 + war.random() * 0.5)
    this.work = WORK
    const mine = war.view.worlds.filter(({ who }) => who === this.id)
    this.stray(t)
    if (!mine.length) return
    this.defend(mine, t)
    this.found(mine)
    this.ships(mine)
    this.learn()
    if (!this.settle(mine, t) && !this.attack(mine, t)) this.gather(mine, t)
    this.sling(mine, t)
  }

  private most() {
    return this.war.view.level === 'easy' ? Math.min(MOST, FEW + Math.floor(this.war.at / 90)) : MOST
  }
  private purse() {
    return this.war.purses.get(this.id)!
  }
  /** Ships of mine that wait over a world and have no orders yet */
  private pool(key: string) {
    const { war } = this, fleet = war.pool(this.id, key), crew = fleet && war.free(fleet)
    return crew && heads(crew) ? { crew, fuel: war.secret(fleet).tank.fuel } : undefined
  }
  private foe = (who: number | null) => who !== null && this.war.foes(who, this.id)
  private fleets() {
    return this.war.view.fleets.filter(({ who }) => who === this.id)
  }
  private total(ship: Ship) {
    return this.fleets().reduce((sum, { crew }) => sum + crew[ship], 0) + [...this.war.yards].reduce((sum, [key, list]) => sum + (this.war.world(key)?.who === this.id ? list.filter(item => item.ship === ship).length : 0), 0)
  }
  /** Hostile ships over a world, or on the way to it */
  private danger(key: string, t: number) {
    return this.war.view.fleets.filter(fleet => this.foe(fleet.who) && (fleet.at === key || (fleet.near?.world === key && fleet.near.t - t < 120)))
  }

  // ---- At home
  private found(mine: World[]) {
    const { war } = this, purse = this.purse(), count = (kind: Kind) => mine.reduce((sum, world) => sum + world.places.filter(place => place?.kind === kind).length, 0)
    const [metal, fuel] = [count('mine'), count('still')]
    for (const world of mine) {
      const spot = world.places.indexOf(null)
      if (spot < 0) continue
      const body = BODIES[world.key]!, has = (kind: Kind) => world.places.some(place => place?.kind === kind), free = world.places.filter(place => !place).length
      let kind: Kind = purse.fuel > 200 || metal <= fuel * 1.5 ? 'mine' : 'still'
      if (body.metal > 1.4) kind = 'mine'
      else if (body.fuel > 1.4) kind = 'still'
      if (!count('yard')) kind = 'yard'
      else if (metal + fuel >= 4 && free <= 3) {
        if (!count('workshop')) kind = 'workshop'
        else if (!has('battery') && free <= 2) kind = 'battery'
        else if (count('slinger') < Math.ceil(mine.length / 3) && body.spots > 3) kind = 'slinger'
        else if (!has('yard') && body.spots > 3) kind = 'yard'
      }
      if (purse.metal >= BUILD[kind].metal + (metal + fuel < 3 ? 0 : 25)) return war.build(this.id, world.key, spot, kind)
    }
    // Late in a war there is more metal than work: a second yard for the last mine but one.
    const rich = mine.find(world => purse.metal > 500 && world.places.every(place => place) && world.places.filter(place => place?.kind === 'mine').length > 2)
    return rich ? war.scrap(this.id, rich.key, rich.places.findIndex(place => place?.kind === 'mine')) : false
  }
  /** Landers it needs for the easiest world it does not have */
  private need() {
    const guards = this.war.view.worlds.filter(({ who }) => who === null || this.foe(who)).map(({ who, guards }) => guards + (who === null ? 1 : 2))
    return guards.length ? Math.min(...guards) : 0
  }
  private ships(mine: World[]) {
    const { war } = this, purse = this.purse(), landers = this.total('lander'), raiders = this.total('raider')
    const wild = war.view.worlds.filter(({ who }) => who === null).length
    for (const world of mine) {
      if (!war.count(world, 'yard') || (war.yards.get(world.key)?.length ?? 0) > 1) continue
      const rocks = war.view.rocks.some(({ hit }) => hit && war.world(hit.key)?.who === this.id)
      const ship: Ship = rocks && !this.total('tug') ? 'tug' : landers < Math.max(this.need(), wild ? 2 : 4, raiders * 0.55) && raiders >= landers * 0.5 ? 'lander' : 'raider'
      // Save a little for the first mines.
      const open = mine.some(({ places }) => places.includes(null)), spare = open && mine.length < 3 ? 40 : 0
      if (purse.metal >= SHIP[ship].metal + spare && raiders + landers < this.most() - 2) war.make(this.id, world.key, ship)
    }
  }
  private learn() {
    const { tech, metal } = this.purse(), { war } = this
    const order = tech.engines <= tech.guns ? ['engines', 'guns', 'shields'] as const : ['guns', 'engines', 'shields'] as const
    for (const what of order) {
      const cost = TECH[what].cost[tech[what]]
      if (cost && metal > cost[0]) {
        war.learn(this.id, what)
        return
      }
    }
  }

  // ---- Flying
  private search(from: Place, to: Place, end: End, budget: number, quick: boolean, t: number, until = Infinity): Option | undefined {
    const shield = this.purse().tech.shields > 0, all: Option[] = []
    if (this.work <= 0) return undefined
    const waits = quick ? [0.5, 8, 18, 30] : [1, 14, 28, 45, 65, 90]
    this.work -= waits.length * 12
    for (const wait of waits) all.push(...column({ from, to, end, shield }, t + wait, 12).filter(({ leave, fly }) => leave + fly < until))
    return best(all, budget, quick)
  }
  private go(world: World, crew: Crew, to: Goal, t: number, quick: boolean, until = Infinity, aside = false) {
    const { war, id } = this, pool = this.pool(world.key), target = war.place(to), purse = this.purse()
    if (!pool || !target || !heads(crew)) return false
    const fuel = pool.fuel * tankOf(crew) / tankOf(pool.crew), level = purse.tech.engines, plain = range(crew, { fuel }, level), extra = boostOf(crew)
    const full = range(crew, { fuel, stage: extra.fuel, shell: extra.fuel * 0.12 }, level) * 0.98, rich = quick && purse.fuel > extra.fuel + 300 && purse.metal > extra.metal + 200
    const end: End = to.world === undefined ? 'meet' : BODIES[to.world]!.air && level + (war.view.level === 'easy' ? 0 : 1) ? 'air' : 'brake'
    let way = rich ? undefined : this.search({ spot: world }, target, end, plain * 0.98, quick, t, until), boost = false
    if (!way && purse.metal > extra.metal + 60 && purse.fuel > extra.fuel + 40) {
      boost = true
      way = this.search({ spot: world }, target, end, full, quick, t, until)
    }
    return !!way && war.send(id, { from: world.key, crew, to, leave: way.leave, arrive: way.leave + way.fly, end, boost, aside }) !== false
  }
  /** Worlds that own ships are on their way to */
  private aims() {
    const aims = new Map<string, Crew>()
    for (const { crew, to } of this.trips()) {
      if (!to?.world) continue
      const sum = aims.get(to.world) ?? nobody()
      aims.set(to.world, { raider: sum.raider + crew.raider, lander: sum.lander + crew.lander, tug: sum.tug + crew.tug })
    }
    return aims
  }
  /** Everybody of mine with an order, also those who still wait for their moment */
  private trips(): { crew: Crew; to?: Goal; rock?: number }[] {
    return this.fleets().flatMap((fleet) => {
      const { course, next, groups = [] } = this.war.secret(fleet)
      return [{ crew: fleet.crew, to: (next ?? course)?.to, rock: fleet.rock }, ...groups.map(({ crew, next }) => ({ crew, to: next?.to }))]
    })
  }
  private settle(mine: World[], t: number) {
    if (t < this.settling) return false
    const { war } = this, aims = this.aims()
    const bases = mine.map(world => ({ world, pool: this.pool(world.key) })).filter(({ pool }) => pool?.crew.lander).sort((a, b) => b.pool!.crew.lander - a.pool!.crew.lander)
    if (!bases.length) return false
    this.settling = t + 6
    // Bellow pays best, but it is far.
    const wild = war.view.worlds.filter(({ who, key }) => who === null && !aims.has(key) && !this.danger(key, t).some(({ crew }) => crew.raider > 1))
      .map(world => ({ world, score: world.guards + (war.random() - 0.5) }))
      .sort((a, b) => a.score - b.score)
      .map(({ world }) => world)
    for (const { world, pool } of bases) {
      for (const aim of wild.slice(0, 3)) {
        if (pool!.crew.lander <= aim.guards) continue
        if (this.go(world, { raider: 0, lander: aim.guards + 1, tug: 0 }, { world: aim.key }, t, false)) return true
      }
    }
    return false
  }
  private attack(mine: World[], t: number) {
    if (t < this.moving) return false
    const { war, id } = this, aims = this.aims(), full = war.ships(id) >= this.most() - 6, calm = war.view.level === 'easy' && t < PEACE
    // With all the ships it can have, waiting brings nothing.
    const nerve = NERVE[war.view.level] * (full ? 0.7 : 1)
    for (const world of mine) {
      const pool = this.pool(world.key)
      if (!pool?.crew.raider || !pool.crew.lander) continue
      const stay = this.danger(world.key, t).reduce((sum, { crew }) => sum + crew.raider, 0) + (mine.length > 1 || pool.crew.raider > 6 ? 0 : 1)
      const guns = pool.crew.raider - stay
      const marks = war.view.worlds.filter(({ who }) => this.foe(who)).map((mark) => {
        const there = war.view.fleets.filter(fleet => fleet.at === mark.key && !war.foes(fleet.who, mark.who)).reduce((sum, { crew }) => sum + crew.raider, 0)
        const help = aims.get(mark.key) ?? nobody()
        // Ships that leave the yard before you get there count as well.
        const power = there + war.count(mark, 'battery') * 2.5 + war.count(mark, 'yard') * 1.5 - help.raider * 0.8
        return { mark, power, landers: Math.max(1, mark.guards + 2 - help.lander) }
      }).filter(({ mark, power, landers }) => !(calm && mark.home !== undefined) && guns > power * nerve && pool.crew.lander >= landers)
        .map(item => ({ ...item, score: item.power + (item.mark.home === undefined ? -1 : 0) + (war.random() - 0.5) * 3 }))
      marks.sort((a, b) => a.score - b.score)
      for (const { mark, landers } of marks.slice(0, 2)) {
        if (this.go(world, { raider: guns, lander: Math.min(pool.crew.lander, landers + 2), tug: 0 }, { world: mark.key }, t, true)) {
          this.moving = t + 10
          return true
        }
      }
    }
    this.moving = t + 5
    return false
  }
  /** Bring what is left all over the place to where most of the ships are. */
  private gather(mine: World[], t: number) {
    if (t < this.throwing || mine.length < 2) return
    this.throwing = t + 30
    const pools = mine.map(world => ({ world, pool: this.pool(world.key) })).filter(({ pool }) => pool).sort((a, b) => heads(b.pool!.crew) - heads(a.pool!.crew))
    const main = pools[0], from = pools.slice(1).find(({ world, pool }) => heads(pool!.crew) > 1 && heads(pool!.crew) < heads(main!.pool!.crew) * 0.7 && !this.danger(world.key, t).length)
    if (main && from) this.go(from.world, { ...from.pool!.crew, tug: 0 }, { world: main.world.key }, t, false)
  }
  private defend(mine: World[], t: number) {
    const { war, id } = this
    for (const world of mine) {
      for (const fleet of this.danger(world.key, t)) {
        const left = (fleet.near?.t ?? t) - t, pool = this.pool(world.key)
        if (fleet.arc && left < 25 && left > 5 && war.view.level !== 'easy' && pool?.crew.raider && (fleet.crew.lander > 0 || fleet.crew.raider > pool.crew.raider)) war.strike(id, world.key, fleet.id)
        else if (left > 20 && fleet.crew.raider > (pool?.crew.raider ?? 0)) {
          const helper = mine.map(other => ({ other, pool: this.pool(other.key) })).filter(({ other, pool }) => other !== world && (pool?.crew.raider ?? 0) > 1).sort((a, b) => b.pool!.crew.raider - a.pool!.crew.raider)[0]
          if (helper && war.random() < 0.5) this.go(helper.other, { raider: helper.pool!.crew.raider, lander: 0, tug: 0 }, { world: world.key }, t, true, fleet.near!.t + 15)
        }
      }
    }
    if (war.view.level === 'easy') return
    for (const rock of war.view.rocks) {
      if (!rock.hit || war.world(rock.hit.key)?.who !== id || rock.hit.t - t < 25 || this.trips().some(({ to, rock: held }) => held === rock.id || to?.rock === rock.id)) continue
      const base = mine.find(world => this.pool(world.key)?.crew.tug)
      if (base) this.go(base, { raider: 0, lander: 0, tug: 1 }, { rock: rock.id }, t, true, rock.hit.t - 10, true)
    }
  }
  /** Ships without an order, somewhere between the worlds */
  private stray(t: number) {
    const { war, id } = this
    for (const fleet of this.fleets()) {
      if (!fleet.arc || war.secret(fleet).course || war.secret(fleet).next || war.random() > 0.4) continue
      if (fleet.rock !== undefined && war.rock(fleet.rock)?.hit && war.aside(fleet)) continue
      this.home(fleet, t, id)
      return
    }
  }
  private home(fleet: Fleet, t: number, id: number) {
    const { war } = this, { worlds } = war.view
    const ends = worlds.filter(({ who, guards }) => who === id || (fleet.crew.lander > guards && (who === null || this.foe(who))))
    const world = ends[Math.floor(war.random() * ends.length)]
    if (!world) return
    const end: End = BODIES[world.key]!.air ? 'air' : 'brake', budget = range(fleet.crew, war.secret(fleet).tank, this.purse().tech.engines)
    const way = this.search({ arc: fleet.arc! }, { spot: world }, end, budget * 0.98, false, t)
    if (way) war.send(id, { from: fleet.id, to: { world: world.key }, leave: way.leave, arrive: way.leave + way.fly, end })
  }
  private sling(mine: World[], t: number) {
    const { war, id } = this, purse = this.purse()
    if (purse.metal < THROW.metal + 60 || purse.fuel < THROW.fuel + 30) return
    const from = mine.find(({ places }) => places.some(place => place?.kind === 'slinger' && !place.done && !place.ready))
    if (!from) return
    const marks = war.view.worlds.filter(({ who, places }) => this.foe(who) && places.some(Boolean)).sort((a, b) => b.places.filter(Boolean).length - a.places.filter(Boolean).length)
    const mark = marks[Math.floor(war.random() ** 2 * marks.length)]
    if (!mark) return
    const way = best(column({ from: { spot: from }, to: { spot: mark }, end: 'cross' }, t + 0.01, 20).filter(({ trip }) => trip.out < SLING[purse.tech.engines]! * 0.98), 99, true)
    if (way) war.throw(id, from.key, mark.key, way.leave + way.fly)
  }
}
