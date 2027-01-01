import { Captain } from './captains'
import { CLOCK, pass, size } from './orbit'
import {
  AIM, BASE, BATTERY, boostOf, BOOST, BUILD, COMPUTERS, DIG, dryOf, heads, HEAVY, HURRY, KINDS, LANDING, LATE, LEVELS, MOST, nobody, PACES, PLAYERS, PUMP, range, ROCKS, SHIP, SHIPS, SHOT, SLING, spend, tankOf, TECH, THROW, TRAINING,
  type Crew, type Kind, type Level, type Pace, type Ship, type Tank, type Tech
} from './rules'
import { along, aside, nextHit, strike, trip, type Arc, type End, type Place, type Trip } from './trip'
import { BODIES, grab, HOMES, WILD, worldAt, type Spot } from './worlds'

export interface Player { id: number; name: string; online: boolean; bot: boolean; /** Who shares a side never shoots each other. */ side: number; /** When the last world was gone */ out?: number; /** Wants the clock to run faster */ hurry: boolean }
export interface Built { kind: Kind; /** Still being built until then */ done?: number; /** A slinger that loads */ ready?: number }
export interface World extends Spot { who: number | null; home?: number; guards: number; places: (Built | null)[] }
export interface Near { t: number; world?: string; fleet?: number; rock?: number }
export interface Fleet {
  id: number
  who: number
  crew: Crew
  /** In orbit here, at this angle at time `since` */
  at?: string
  angle: number
  since: number
  /** Still braking in the air until then */
  air?: number
  /** The pass that brought it in, as speed against the world, for the picture */
  came?: [number, number]
  arc?: Arc
  /** What this path runs into. Anybody can work that out, so everybody may see it. */
  near?: Near
  /** The rock it holds */
  rock?: number
  /** On its way down to a fleet that arrives: burned at `burn`, crosses at `meet`. */
  strike?: Dive
}
export interface Dive { enemy: number; burn: number; meet: number; speed: number }
export interface Rock { id: number; who: number | null; arc: Arc; hit?: { t: number; key: string } }
export type What = 'built' | 'ships' | 'learned' | 'left' | 'arrived' | 'fight' | 'salvo' | 'lost' | 'took' | 'captured' | 'thrown' | 'rock' | 'aside' | 'missed' | 'out' | 'landing' | 'joined'
export interface News { n: number; t: number; what: What; who: number; world?: string; other?: number; count?: number; kind?: Kind | Ship | Tech }
export interface OrbitView {
  code: string
  tv: boolean
  solo: boolean
  phase: 'lobby' | 'play' | 'final'
  serial: number
  end: number
  paused: number | null
  /** At this moment of the server the game was at `t`, and runs on this fast. */
  clock: { at: number; t: number; rate: number }
  pace: Pace
  level: Level
  bots: number
  together: boolean
  people: Player[]
  worlds: World[]
  fleets: Fleet[]
  rocks: Rock[]
  news: News[]
  winner?: number
}
export interface Goal { world?: string; fleet?: number; rock?: number }
export interface Course extends Trip { to: Goal; end: End; /** The leg it is on */ leg: number; /** Push the rock aside as soon as it is there. */ aside?: boolean }
export interface Secret { tank: Tank; range: number; course?: Course; next?: Course; /** The number it had while it waited */ was?: number }
export interface OrbitMine {
  metal: number
  fuel: number
  income: [metal: number, fuel: number]
  tech: Record<Tech, number>
  learning?: { tech: Tech; done: number }
  fleets: Record<number, Secret>
  /** Ships with an order that still wait over a world. The others only see them as part of all your ships there. Their numbers are below zero. */
  waits: Fleet[]
  /** News for nobody else */
  notes: News[]
  yards: Record<string, { ship: Ship; done: number }[]>
}
interface Purse { metal: number; fuel: number; tech: Record<Tech, number>; learning?: { tech: Tech; done: number }; orders: number; /** Counts waiting groups and notes, apart from what everybody can count */ own: number; notes: News[] }
/** Ships with an order that wait for their moment among the other ships of their owner */
interface Group { id: number; crew: Crew; tank: Tank; /** Where it burns */ angle: number; next?: Course; dive?: Dive & { cost: number } }

const FAR = 1e10
const round = (value: number, k = 1e3) => Math.round(value * k) / k
const neat = (arc: Arc): Arc => ({ t: round(arc.t, 1e4), x: round(arc.x), y: round(arc.y), vx: round(arc.vx, 1e7), vy: round(arc.vy, 1e7) })
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/**
 * One war round one sun. The server runs it, because what a fleet is going to do is a secret until it burns.
 * Everybody gets `view`, so a plan must never touch it: ships with an order stay in the fleet over their world, and only
 * `secrets` knows that they are a group. Numbers from `ids` are public too, so a plan takes none.
 */
export class Orrery {
  view: OrbitView
  purses = new Map<number, Purse>()
  secrets = new Map<number, { tank: Tank; course?: Course; next?: Course; was?: number; groups?: Group[] }>()
  yards = new Map<string, { ship: Ship; done: number }[]>()
  /** When the next lander goes down, per world */
  private landing = new Map<string, number>()
  private training = new Map<string, number>()
  private captains = new Map<number, Captain>()
  private ids = 1
  private beat = 0
  private turn = 0
  private looked = new Map<number, number>()
  /** Worlds that nobody lives on, when it isn't the usual lot: fewer of them make a shorter war. */
  wild?: string[]
  private fought = new Map<string, number>()

  constructor(code: string, tv: boolean, solo: boolean, readonly random: () => number = Math.random) {
    this.view = { code, tv, solo, phase: 'lobby', serial: 0, end: 0, paused: null, clock: { at: 0, t: 0, rate: 1 }, pace: 'normal', level: solo ? 'easy' : 'normal', bots: solo ? 1 : 0, together: false, people: [], worlds: [], fleets: [], rocks: [], news: [] }
  }

  // ---- The table
  person(id: number) {
    return this.view.people.find(person => person.id === id)
  }
  has(id: number) {
    return this.person(id)?.bot === false
  }
  add(name: string) {
    const { people, phase } = this.view
    if (phase !== 'lobby') return 'late' as const
    if (people.length >= PLAYERS) return 'full' as const
    const id = this.move(name, false)
    this.view.bots = Math.min(this.view.bots, PLAYERS - people.length)
    return id
  }
  private move(name: string, bot: boolean) {
    let id = 0
    while (this.person(id)) id++
    this.view.people.push({ id, name: this.called(name), online: true, bot, side: id, hurry: false })
    return id
  }
  private called(name: string) {
    let free = name
    for (let n = 2; this.view.people.some(person => person.name === free); n++) free = `${name} ${n}`
    return free
  }
  /** The computer whose place is worth taking: it still has its home, and nobody has more worlds. Later on there is no fair start. */
  get spare() {
    const { view } = this
    if (view.phase !== 'play' || this.at > LATE) return undefined
    const worth = (id: number) => view.worlds.filter(({ who }) => who === id).length, most = Math.max(...view.people.map(({ id }) => worth(id)))
    return view.people.filter(({ id, bot, out }) => bot && out === undefined && worth(id) === most && view.worlds.some(({ who, home }) => who === id && home === id)).sort((a, b) => this.ships(b.id) - this.ships(a.id))[0]
  }
  /** Take over from a computer: its worlds, its ships and what they were going to do. */
  relieve(name: string, now: number) {
    const { spare } = this
    if (!spare) return 'full' as const
    Object.assign(spare, { name: this.called(name), bot: false, online: true, hurry: false })
    this.now = now
    this.speed()
    this.tell('joined', spare.id)
    return spare.id
  }
  remove(id: number) {
    this.view.people = this.view.people.filter(person => person.id !== id)
  }
  leave(id: number) {
    const person = this.person(id)
    if (this.view.phase === 'lobby') this.remove(id)
    else if (person) Object.assign(person, { bot: true, online: true })
    if (this.view.phase === 'play') this.speed()
  }
  online(id: number, on: boolean) {
    const person = this.person(id)
    if (person && !person.bot) person.online = on
    if (this.view.phase === 'play') this.speed()
  }
  mine(id: number): OrbitMine | undefined {
    const purse = this.purses.get(id)
    if (!purse) return undefined
    const fleets: OrbitMine['fleets'] = {}, waits: Fleet[] = []
    for (const fleet of this.view.fleets) {
      if (fleet.who !== id) continue
      const { tank, course, next, was, groups = [] } = this.secret(fleet)
      fleets[fleet.id] = { tank: { ...tank, fuel: round(tank.fuel, 10) }, range: round(this.range(fleet)), course, next, was }
      for (const { id: key, crew, tank, angle, next, dive } of groups) {
        fleets[key] = { tank: { ...tank, fuel: round(tank.fuel, 10) }, range: round(range(crew, tank, purse.tech.engines)), next }
        waits.push({ id: key, who: id, crew, at: fleet.at, angle: next ? angle : fleet.angle, since: next ? next.leave : fleet.since, strike: dive && { enemy: dive.enemy, burn: dive.burn, meet: dive.meet, speed: dive.speed } })
      }
    }
    return {
      metal: Math.floor(purse.metal), fuel: Math.floor(purse.fuel), income: this.income(id).map(n => round(n, 100)) as [number, number], tech: purse.tech, learning: purse.learning, fleets, waits, notes: purse.notes,
      yards: Object.fromEntries([...this.yards].filter(([key]) => this.world(key)?.who === id))
    }
  }

  // ---- The clock
  time(now: number) {
    const { clock, paused } = this.view
    return paused !== null ? clock.t : clock.t + Math.max(0, now - clock.at) / 1000 * clock.rate
  }
  private now = 0
  private speed() {
    const { view } = this, here = view.people.filter(({ bot, online, out }) => !bot && online && out === undefined)
    const rate = PACES[view.pace] * (here.length && here.every(({ hurry }) => hurry) ? HURRY : 1)
    if (rate === view.clock.rate) return
    const now = Math.max(this.now, view.clock.at)
    view.clock = { at: now, t: this.time(now), rate }
  }
  pause(now: number, on: boolean) {
    const { view } = this
    if (!view.end || on === (view.paused !== null)) return
    if (on) {
      view.clock = { ...view.clock, t: this.time(now), at: now }
      view.paused = FAR
    } else {
      view.paused = null
      view.clock = { ...view.clock, at: now }
      view.end = now + FAR
    }
  }
  /** When something happens next, for the server's alarm */
  wake() {
    const { clock } = this.view
    return clock.at + (Math.min(this.beat, this.due()?.t ?? Infinity) - clock.t) / clock.rate * 1000
  }
  tick(now: number) {
    const { view } = this
    this.now = now
    if (view.phase !== 'play' || view.paused !== null) return false
    // A server that slept doesn't catch up on everything at once.
    if (this.time(now) > this.beat + 30) view.clock = { ...view.clock, t: this.beat, at: now }
    const t = this.time(now)
    let moved = false
    for (let i = 0; i < 400 && view.phase === 'play'; i++) {
      const due = this.due()
      if (due && due.t <= t && due.t <= this.beat) due.act()
      else if (this.beat <= t) this.pulse(this.beat)
      else break
      moved = true
    }
    return moved
  }
  /** The next thing that flies somewhere */
  private due() {
    let t = Infinity, act: (() => void) | undefined
    const soon = (when: number, what: () => void) => {
      if (when < t) {
        t = when
        act = what
      }
    }
    for (const fleet of this.view.fleets) {
      const { course, next, groups } = this.secret(fleet)
      if (next) soon(next.leave, () => this.depart(fleet, next))
      for (const group of groups ?? []) soon(group.next?.leave ?? group.dive!.burn, () => this.split(fleet, group))
      if (course) {
        const turn = course.turns[course.leg]
        if (turn !== undefined) soon(turn, () => this.swing(fleet, course))
        else soon(course.arrive, () => this.arrive(fleet, course))
      }
      if (fleet.strike) soon(fleet.strike.meet, () => this.cross(fleet))
    }
    for (const rock of this.view.rocks) if (rock.hit) soon(rock.hit.t, () => this.crash(rock))
    return act && { t, act }
  }

  // ---- Small questions
  world(key: string | undefined) {
    return this.view.worlds.find(world => world.key === key)
  }
  fleet(id: number | undefined) {
    return this.view.fleets.find(fleet => fleet.id === id)
  }
  rock(id: number | undefined) {
    return this.view.rocks.find(rock => rock.id === id)
  }
  secret(fleet: Fleet) {
    let secret = this.secrets.get(fleet.id)
    if (!secret) this.secrets.set(fleet.id, secret = { tank: { fuel: 0 } })
    return secret
  }
  tech(who: number, tech: Tech) {
    return this.purses.get(who)?.tech[tech] ?? 0
  }
  range(fleet: Fleet) {
    return range(this.free(fleet), this.secret(fleet).tank, this.tech(fleet.who, 'engines'), fleet.rock === undefined ? 0 : HEAVY)
  }
  foes(a: number | null, b: number | null) {
    return a !== b && (a === null || b === null || this.person(a)?.side !== this.person(b)?.side)
  }
  count(world: World, kind: Kind) {
    return world.places.filter(place => place?.kind === kind && !place.done).length
  }
  ships(who: number) {
    let n = 0
    for (const fleet of this.view.fleets) if (fleet.who === who) n += heads(fleet.crew)
    for (const [key, list] of this.yards) if (this.world(key)?.who === who) n += list.length
    return n
  }
  /** The ships of one player that wait over a world, with or without orders */
  pool(who: number, key: string) {
    return this.view.fleets.find(fleet => fleet.who === who && fleet.at === key && !fleet.strike && !fleet.air)
  }
  /** Those of them without an order. Only their owner may hear about it. */
  free(fleet: Fleet): Crew {
    const crew = { ...fleet.crew }
    for (const group of this.secret(fleet).groups ?? []) for (const ship of SHIPS) crew[ship] -= group.crew[ship]
    return crew
  }
  income(who: number): [number, number] {
    let metal = 0, fuel = 0
    for (const world of this.view.worlds) {
      if (world.who !== who) continue
      const body = BODIES[world.key]!
      metal += body.metal * (BASE + DIG.metal * this.count(world, 'mine'))
      fuel += body.fuel * (BASE + DIG.fuel * this.count(world, 'still'))
    }
    return [metal, fuel]
  }
  place(goal: Goal): Place | undefined {
    if (goal.world !== undefined) {
      const spot = this.world(goal.world)
      return spot && { spot }
    }
    const arc = goal.fleet !== undefined ? this.fleet(goal.fleet)?.arc : this.rock(goal.rock)?.arc
    return arc && { arc }
  }
  private tell(what: What, who: number, more: Omit<Partial<News>, 'n' | 't' | 'what' | 'who'> = {}) {
    const { news } = this.view
    news.push({ n: this.ids++, t: round(this.at), what, who, ...more })
    if (news.length > 24) news.shift()
  }
  /** News for one player */
  private note(what: What, who: number, more: Omit<Partial<News>, 'n' | 't' | 'what' | 'who'> = {}) {
    const purse = this.purses.get(who)
    if (!purse) return
    purse.notes = [...purse.notes.slice(-7), { n: ++purse.own, t: round(this.at), what, who, ...more }]
  }
  /** The moment that is being played */
  at = 0

  // ---- The evening
  lobby() {
    const { view } = this
    view.people = view.people.filter(({ bot, online }) => !bot && online)
    for (const person of view.people) Object.assign(person, { out: undefined, hurry: false, side: person.id })
    this.clear()
    Object.assign(view, { phase: 'lobby', serial: view.serial + 1, end: 0, paused: null, winner: undefined, bots: Math.min(view.bots, PLAYERS - view.people.length) })
  }
  private clear() {
    Object.assign(this.view, { worlds: [], fleets: [], rocks: [], news: [] })
    for (const map of [this.purses, this.secrets, this.yards, this.landing, this.training, this.captains, this.looked, this.fought]) map.clear()
  }
  start(now: number) {
    const { view, random } = this
    if (view.phase !== 'lobby' || !view.people.length) return
    this.clear()
    const bots = Math.min(PLAYERS - view.people.length, Math.max(view.bots, view.people.length < 2 || view.together ? 1 : 0))
    for (const person of view.people) person.side = view.together ? 0 : person.id
    for (let i = 0; i < bots; i++) {
      const id = this.move(COMPUTERS[i]!, true)
      this.person(id)!.side = view.together ? 10 : id
    }
    const n = view.people.length, homes = [...HOMES[n]!]
    // Who gets which home is luck.
    for (let i = homes.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[homes[i], homes[j]] = [homes[j]!, homes[i]!]
    }
    const turn: Record<number, number> = {}
    for (const key of [...HOMES[n]!, ...this.wild ?? WILD[n]!]) {
      const { far, spots, guards } = BODIES[key]!, first = turn[far]
      turn[far] ??= random() * Math.PI * 2
      const angle = key === 'nib' ? turn[far]! + Math.PI / 3 : key === 'tuck' ? turn[far]! - Math.PI / 3 : first === undefined ? turn[far]! : first + Math.PI
      const owner = homes.indexOf(key)
      const places: (Built | null)[] = Array.from({ length: spots }, () => null)
      if (owner >= 0) {
        places[0] = { kind: 'mine' }
        places[1] = { kind: 'still' }
        places[2] = { kind: 'yard' }
      }
      const who = owner >= 0 ? view.people[owner]!.id : null
      view.worlds.push({ key, angle: round(angle, 1e6), who, home: who ?? undefined, guards: owner >= 0 ? guards : Math.max(0, guards - 1), places })
    }
    for (const { id } of view.people) {
      this.purses.set(id, { metal: 130, fuel: 120, tech: { engines: 0, guns: 0, shields: 0 }, orders: 12, own: 0, notes: [] })
      const home = view.worlds.find(({ who }) => who === id)!
      this.launch(id, home.key, { raider: 1, lander: 1, tug: 0 }, 1)
      this.captains.set(id, new Captain(this, id))
    }
    for (let i = 0; i < 3; i++) this.oldRock()
    view.clock = { at: now, t: 0, rate: PACES[view.pace] }
    this.beat = 1
    this.at = 0
    Object.assign(view, { phase: 'play', serial: view.serial + 1, end: now + FAR, paused: null })
  }
  /** Nobody threw these. They were always there. */
  private oldRock() {
    const { random, view } = this
    for (let i = 0; i < 12; i++) {
      const far = 7e4 + random() * 7e4, angle = random() * Math.PI * 2, v = Math.sqrt(1.83e6 / far) * (1.15 + random() * 0.1)
      const arc = neat({ t: 0, x: far * Math.cos(angle), y: far * Math.sin(angle), vx: -Math.sin(angle) * v, vy: Math.cos(angle) * v })
      if (nextHit(arc, view.worlds, key => grab(BODIES[key]!) * 1.3, 0, 500)) continue
      this.roll(null, arc, 0)
      return
    }
  }
  private roll(who: number | null, arc: Arc, t: number, from?: string) {
    const rock: Rock = { id: this.ids++, who, arc: neat(arc) }
    this.view.rocks.push(rock)
    this.look(rock, t, from)
    return rock
  }
  /** Work out what a rock hits in the next ten minutes. */
  private look(rock: Rock, t: number, from?: string) {
    rock.hit = nextHit(rock.arc, this.view.worlds, key => grab(BODIES[key]!), t, t + 600, from === undefined ? undefined : { key: from, until: t + 20 })
    if (rock.hit) rock.hit.t = round(rock.hit.t)
    this.looked.set(rock.id, t + 580)
  }

  // ---- Every second
  private pulse(t: number) {
    const { view } = this, dt = view.clock.rate
    this.at = t
    this.beat = t + dt
    for (const [id, purse] of this.purses) {
      if (this.person(id)?.out !== undefined) continue
      const [metal, fuel] = this.income(id)
      purse.metal = Math.min(3000, purse.metal + metal * dt)
      purse.fuel = Math.min(3000, purse.fuel + fuel * dt)
      purse.orders = Math.min(12, purse.orders + 4)
      if (purse.learning && purse.learning.done <= t) {
        purse.tech[purse.learning.tech]++
        this.note('learned', id, { kind: purse.learning.tech })
        purse.learning = undefined
      }
    }
    for (const world of view.worlds) {
      for (const place of world.places) {
        if (place?.done && place.done <= t) {
          place.done = undefined
          this.tell('built', world.who ?? -1, { world: world.key, kind: place.kind })
        }
        if (place?.ready && place.ready <= t) place.ready = undefined
      }
      const list = this.yards.get(world.key)
      while (list?.[0] && list[0].done <= t) {
        const { ship } = list.shift()!
        if (world.who === null) continue
        this.launch(world.who, world.key, { ...nobody(), [ship]: 1 }, 0)
        this.tell('ships', world.who, { world: world.key, kind: ship })
      }
      this.fill(world, dt)
      this.siege(world, t, dt)
    }
    this.skirmish(t, dt)
    for (const rock of [...view.rocks]) {
      if ((this.looked.get(rock.id) ?? 0) > t || rock.hit) continue
      const { x, y } = along(rock.arc, t)
      if (size(x, y) > 9e5) this.drop(rock)
      else this.look(rock, t)
    }
    this.judge(t)
    if (view.phase !== 'play') return
    // Two computers think at a time.
    const minds = view.people.filter(({ bot, online, out }) => (bot || !online) && out === undefined)
    for (let i = 0; i < Math.min(2, minds.length); i++) this.captains.get(minds[this.turn++ % minds.length]!.id)?.think(t)
  }
  private drop(rock: Rock) {
    this.view.rocks = this.view.rocks.filter(other => other !== rock)
    this.looked.delete(rock.id)
    for (const fleet of this.view.fleets) if (fleet.rock === rock.id) fleet.rock = undefined
  }
  /** Fuel goes up to the ships over your own worlds. */
  private fill(world: World, dt: number) {
    for (const fleet of this.view.fleets) {
      if (fleet.at !== world.key || this.foes(fleet.who, world.who) || fleet.air) continue
      const { tank, groups = [] } = this.secret(fleet), purse = this.purses.get(fleet.who)!
      for (const part of [{ crew: this.free(fleet), tank }, ...groups]) {
        const more = Math.min(tankOf(part.crew) - part.tank.fuel, purse.fuel, PUMP * dt)
        if (more <= 0) continue
        part.tank.fuel += more
        purse.fuel -= more
      }
    }
  }
  /** Who is above this world and in the mood for a fight */
  private sky(key: string, t: number) {
    return this.view.fleets.filter(fleet => fleet.at === key && (!fleet.air || fleet.air <= t))
  }
  private siege(world: World, t: number, dt: number) {
    for (const fleet of this.view.fleets) if (fleet.at === world.key && fleet.air && fleet.air <= t) {
      fleet.air = undefined
      this.join(fleet)
    }
    const sky = this.sky(world.key, t)
    const hostile = sky.filter(fleet => this.foes(fleet.who, world.who))
    const clash = sky.some(a => sky.some(b => this.foes(a.who, b.who) && (a.crew.raider > 0 || b.crew.raider > 0)))
    if (clash || (hostile.length && this.count(world, 'battery'))) this.fight(sky, dt, world)
    if (hostile.length && world.who !== null) this.training.set(world.key, t + TRAINING)

    const lander = this.sky(world.key, t).find(fleet => fleet.crew.lander > 0 && this.foes(fleet.who, world.who))
    const held = lander && this.sky(world.key, t).some(other => other.crew.raider > 0 && this.foes(other.who, lander.who))
    if (lander && !held) {
      const next = this.landing.get(world.key)
      if (next === undefined) {
        this.landing.set(world.key, t + LANDING)
        if (world.who !== null) this.tell('landing', lander.who, { world: world.key, other: world.who })
      } else if (next <= t) {
        this.landing.set(world.key, t + LANDING)
        this.lose(lander, 'lander')
        if (world.guards > 0) world.guards--
        else this.take(world, lander.who)
      }
    } else this.landing.delete(world.key)
    const most = BODIES[world.key]!.guards + this.count(world, 'battery')
    if (world.who === null || world.guards >= most) this.training.set(world.key, t + TRAINING)
    else if ((this.training.get(world.key) ?? 0) <= t) {
      world.guards++
      this.training.set(world.key, t + TRAINING)
    }
  }
  private take(world: World, who: number) {
    const was = world.who
    world.who = who
    world.guards = 1
    world.places = world.places.map(place => place && !place.done && (was === null || this.random() > 0.3) ? { kind: place.kind } : null)
    this.yards.delete(world.key)
    this.landing.delete(world.key)
    this.tell('took', who, { world: world.key, other: was ?? undefined })
  }
  /** Fleets far from any world that fly along the same path */
  private skirmish(t: number, dt: number) {
    const flying = this.view.fleets.filter(({ arc }) => arc), done = new Set<Fleet>()
    for (const fleet of flying) {
      if (done.has(fleet)) continue
      const near = flying.filter(({ arc }) => arc!.t === fleet.arc!.t && arc!.x === fleet.arc!.x && arc!.vx === fleet.arc!.vx)
      for (const other of near) done.add(other)
      if (near.some(a => near.some(b => this.foes(a.who, b.who)))) this.fight(near, dt)
    }
  }
  /** Everybody shoots at the same time, and then the hits count. Ships without guns are for whoever has the last ones. */
  private fight(fleets: Fleet[], dt: number, world?: World) {
    const hits: [Fleet | World, Ship | 'battery'][] = [], batteries = world && world.who !== null ? this.count(world, 'battery') : 0
    const shoot = (who: number | null, guns: number, power: number) => {
      const foes = fleets.filter(fleet => this.foes(fleet.who, who))
      const armed = foes.some(({ crew }) => crew.raider > 0), ground = world && !armed && batteries > 0 && who !== null && this.foes(who, world.who)
      for (let i = 0; i < guns; i++) {
        if (this.random() > SHOT * power * dt * Math.min(1, guns - i)) continue
        const aims = foes.flatMap(fleet => SHIPS.filter(ship => fleet.crew[ship] > 0).map(ship => ({ fleet, ship, weight: fleet.crew[ship] * SHIP[ship].soft * (ship === 'raider' ? 2 : 1) })))
        let pick = this.random() * (aims.reduce((sum, { weight }) => sum + weight, 0) + (ground ? batteries * 3 : 0))
        const aim = aims.find(({ weight }) => (pick -= weight) < 0)
        if (aim) hits.push([aim.fleet, aim.ship])
        else if (ground && this.random() < BATTERY.tough) hits.push([world, 'battery'])
      }
    }
    for (const fleet of fleets) shoot(fleet.who, fleet.crew.raider, AIM[this.tech(fleet.who, 'guns')]!)
    if (batteries) shoot(world!.who, batteries * BATTERY.guns, AIM[this.tech(world!.who!, 'guns')]!)
    const where = world?.key ?? `f${fleets[0]?.arc?.t}`
    if ((this.fought.get(where) ?? -99) < this.at - 20) this.tell('fight', fleets.find(fleet => this.foes(fleet.who, world?.who ?? fleets[0]!.who))?.who ?? fleets[0]!.who, { world: world?.key, other: world?.who ?? fleets.find(fleet => this.foes(fleet.who, fleets[0]!.who))?.who })
    this.fought.set(where, this.at)
    for (const [target, ship] of hits) {
      if (ship === 'battery') {
        const i = world!.places.findIndex(place => place?.kind === 'battery' && !place.done)
        if (i >= 0) world!.places[i] = null
      } else this.lose(target as Fleet, ship)
    }
    const left = fleets.filter(fleet => heads(fleet.crew) > 0)
    for (const fleet of left) {
      if (left.some(({ who, crew }) => crew.raider > 0 && !this.foes(who, fleet.who)) || (batteries && !this.foes(world!.who, fleet.who))) continue
      // Landers still go down when only their guns are gone but nobody is there to stop them.
      const captor = left.filter(({ who, crew }) => crew.raider > 0 && this.foes(who, fleet.who)).sort((a, b) => b.crew.raider - a.crew.raider)[0]
      if (!captor) continue
      this.tell('captured', captor.who, { other: fleet.who, count: heads(fleet.crew), world: world?.key })
      const { tank, groups = [] } = this.secret(fleet), fuel = groups.reduce((sum, { tank }) => sum + tank.fuel + (tank.stage ?? 0), tank.fuel)
      for (const ship of SHIPS) captor.crew[ship] += fleet.crew[ship]
      this.secret(captor).tank.fuel += fuel
      fleet.crew = nobody()
      this.forget(fleet)
    }
  }
  private lose(fleet: Fleet, ship: Ship) {
    if (!fleet.crew[ship]) return
    // Ships without an order go first, so a plan holds as long as it can.
    const secret = this.secret(fleet), free = this.free(fleet), group = free[ship] ? undefined : secret.groups?.findLast(({ crew }) => crew[ship] > 0)
    const was = group?.crew ?? free, { tank } = group ?? secret, left = { ...was, [ship]: was[ship] - 1 }, share = tankOf(left) / tankOf(was)
    tank.fuel *= share
    if (tank.stage) tank.stage *= share
    if (group) {
      group.crew = left
      if (!heads(left)) this.ungroup(fleet, group)
    }
    fleet.crew = { ...fleet.crew, [ship]: fleet.crew[ship] - 1 }
    if (!heads(fleet.crew)) this.forget(fleet)
  }
  private ungroup(fleet: Fleet, group: Group) {
    const secret = this.secret(fleet)
    secret.groups = secret.groups?.filter(other => other !== group)
  }
  private forget(fleet: Fleet) {
    this.view.fleets = this.view.fleets.filter(other => other !== fleet)
    this.secrets.delete(fleet.id)
  }
  private judge(t: number) {
    const { view } = this
    for (const person of view.people) {
      if (person.out !== undefined || view.worlds.some(({ who }) => who === person.id) || view.fleets.some(({ who, crew }) => who === person.id && crew.lander > 0)) continue
      person.out = t
      this.tell('out', person.id)
      for (const fleet of view.fleets.filter(({ who }) => who === person.id)) this.forget(fleet)
      this.speed()
    }
    const left = view.people.filter(({ out }) => out === undefined), sides = new Set(left.map(({ side }) => side))
    const human = view.people.some(({ bot, out }) => !bot && out === undefined) || view.people.every(({ bot }) => bot)
    if (sides.size > 1 && human) return
    const worth = (id: number) => view.worlds.filter(({ who }) => who === id).length
    view.winner = [...left].sort((a, b) => worth(b.id) - worth(a.id))[0]?.id
    Object.assign(view, { phase: 'final', serial: view.serial + 1, end: 0, paused: null, clock: { ...view.clock, t, rate: 0 } })
  }

  // ---- Flying
  /** New ships over a world. `full` is how full their tanks are. */
  private launch(who: number, key: string, crew: Crew, full: number) {
    const fleet: Fleet = { id: this.ids++, who, crew, at: key, angle: round(this.random() * 6.28), since: round(this.at) }
    this.view.fleets.push(fleet)
    this.secrets.set(fleet.id, { tank: { fuel: tankOf(crew) * full } })
    this.join(fleet)
    return fleet
  }
  /** Ships that wait over the same world fly as one fleet. */
  private join(fleet: Fleet) {
    const other = this.view.fleets.find(other => other !== fleet && other.who === fleet.who && other.at !== undefined && other.at === fleet.at && !other.air && !other.strike)
    if (!other || fleet.air || fleet.strike) return
    for (const ship of SHIPS) other.crew = { ...other.crew, [ship]: other.crew[ship] + fleet.crew[ship] }
    const mine = this.secret(fleet).tank, theirs = this.secret(other).tank
    theirs.fuel = Math.min(tankOf(this.free(other)), theirs.fuel + mine.fuel + (mine.stage ?? 0))
    this.forget(fleet)
  }
  /** The moment of a waiting group: from here on everybody can see it. */
  private split(pool: Fleet, group: Group) {
    const { crew, tank, next, dive, angle, id } = group, secret = this.secret(pool)
    this.at = Math.max(this.at, next?.leave ?? dive!.burn)
    this.ungroup(pool, group)
    // It may have lost ships or fuel since the order, and whoever it waits for may have gone elsewhere.
    const foe = this.fleet(dive?.enemy), comes = !dive || foe?.near?.world === pool.at || foe?.at === pool.at
    if (!comes || range(crew, tank, this.tech(pool.who, 'engines')) < (next?.total ?? dive!.cost) - 0.002) {
      secret.tank.fuel = Math.min(tankOf(this.free(pool)), secret.tank.fuel + tank.fuel + (tank.stage ?? 0))
      this.note('missed', pool.who, { world: comes ? pool.at : undefined })
      return
    }
    const fleet: Fleet = { id: this.ids++, who: pool.who, crew, at: pool.at, angle: next ? angle : pool.angle, since: next?.leave ?? pool.since }
    this.view.fleets.push(fleet)
    this.secrets.set(fleet.id, { tank, was: id })
    pool.crew = { ...pool.crew }
    for (const ship of SHIPS) pool.crew[ship] -= crew[ship]
    if (!heads(pool.crew)) this.forget(pool)
    if (next) return this.depart(fleet, next)
    const { cost, ...rest } = dive!
    fleet.strike = rest
    this.burn(fleet, cost)
  }
  private depart(fleet: Fleet, next: Course) {
    const secret = this.secret(fleet)
    this.at = Math.max(this.at, next.leave)
    secret.next = undefined
    const rock = this.rock(fleet.rock), towing = rock && next.to.world !== undefined && next.end === 'cross'
    // It may have lost ships or fuel since the order. That it stays is no news for the others.
    if (range(fleet.crew, secret.tank, this.tech(fleet.who, 'engines'), towing ? HEAVY : 0) < next.total - 0.002) return this.note('missed', fleet.who, { count: 1 })
    if (!towing) fleet.rock = undefined
    this.burn(fleet, next.out)
    if (fleet.at !== undefined) this.tell('left', fleet.who, { world: fleet.at, count: heads(fleet.crew) })
    if (towing) return this.tow(fleet, rock, next)
    secret.course = next
    Object.assign(fleet, { at: undefined, air: undefined, came: undefined, arc: next.legs[0], near: this.near(next) })
    this.warn(fleet.near!.world, fleet.who)
  }
  /** Somebody is after you: the clock runs at its own speed again, until you ask for more. */
  private warn(key: string | undefined, from: number | null) {
    const owner = this.world(key)?.who, person = owner === null || owner === undefined || !this.foes(owner, from) ? undefined : this.person(owner)
    if (!person?.hurry) return
    person.hurry = false
    this.speed()
  }
  private near(course: Course): Near {
    const t = course.turns[course.leg]
    if (t === undefined) return { t: round(course.arrive), ...course.to }
    // A swing goes past a world, and that can be seen; what comes after can't.
    const s = along(course.legs[course.leg]!, t), key = this.view.worlds.find((world) => {
      const w = worldAt(world, t)
      return size(w.x - s.x, w.y - s.y) < 500
    })?.key
    return { t: round(t), world: key }
  }
  private burn(fleet: Fleet, speed: number) {
    const secret = this.secret(fleet)
    secret.tank = spend(fleet.crew, secret.tank, this.tech(fleet.who, 'engines'), speed, fleet.rock === undefined ? 0 : HEAVY)
  }
  private swing(fleet: Fleet, course: Course) {
    this.at = Math.max(this.at, course.turns[course.leg]!)
    this.burn(fleet, course.turn)
    course.leg++
    fleet.arc = course.legs[course.leg]
    fleet.near = this.near(course)
  }
  private arrive(fleet: Fleet, course: Course) {
    const secret = this.secret(fleet), { to, end, arrive } = course, here = along(fleet.arc!, arrive)
    this.at = Math.max(this.at, arrive)
    secret.course = undefined
    fleet.near = undefined
    if (to.world !== undefined) {
      const world = this.world(to.world)!, w = worldAt(world, arrive), came: [number, number] = [round(here.vx - w.vx, 1e5), round(here.vy - w.vy, 1e5)]
      if (end === 'cross') {
        const foe = this.sky(world.key, arrive).filter(other => this.foes(other.who, fleet.who)).sort((a, b) => heads(b.crew) - heads(a.crew))[0]
        if (foe) this.salvo(fleet, foe, course.closing, world.key)
        return
      }
      this.burn(fleet, course.stop)
      secret.tank = { fuel: secret.tank.fuel + (secret.tank.stage ?? 0) }
      const body = BODIES[world.key]!, low = pass(body.mu, body.park, came[0], came[1], false), dipped = end === 'air'
      // After the air it comes up on the other side.
      const angle = Math.atan2(low.y, low.x) + (dipped ? Math.PI : 0)
      Object.assign(fleet, { arc: undefined, at: world.key, came, angle: round(angle, 1e5), since: round(course.settled), air: dipped ? round(course.settled) : undefined })
      this.tell('arrived', fleet.who, { world: world.key, count: heads(fleet.crew), other: world.who ?? undefined })
      if (!dipped) this.join(fleet)
      return
    }
    const target = to.fleet !== undefined ? this.fleet(to.fleet) : this.rock(to.rock), there = target?.arc && along(target.arc, arrive)
    if (!target?.arc || !there || size(there.x - here.x, there.y - here.y) > 2500) {
      this.tell('missed', fleet.who, { other: 'who' in (target ?? {}) ? target!.who ?? undefined : undefined })
      return
    }
    if (end === 'cross') {
      if ('crew' in target && this.foes(target.who, fleet.who)) this.salvo(fleet, target, course.closing)
      return
    }
    this.burn(fleet, course.stop)
    fleet.arc = target.arc
    if ('crew' in target) {
      if (target.who !== fleet.who) return
      // Your own ships: share the fuel and fly on as one.
      for (const ship of SHIPS) target.crew = { ...target.crew, [ship]: target.crew[ship] + fleet.crew[ship] }
      this.secret(target).tank.fuel += secret.tank.fuel
      this.forget(fleet)
      return
    }
    fleet.rock = target.id
    if (course.aside) this.aside(fleet)
  }
  /** Two fleets go through each other. The faster, the more every shot does. */
  private salvo(one: Fleet, two: Fleet, closing: number, world?: string) {
    const kills: [Fleet, Ship][] = []
    for (const [from, to, ready] of [[one, two, 1], [two, one, 0.7]] as const) {
      const chance = Math.min(0.75, 0.2 + closing * 0.18) * AIM[this.tech(from.who, 'guns')]! * ready, left = { ...to.crew }
      for (let i = 0; i < from.crew.raider; i++) {
        if (this.random() > chance) continue
        // Whoever planned it goes for the landers. The others shoot at what shoots.
        const ship = (ready === 1 ? ['lander', 'raider', 'tug'] as const : ['raider', 'lander', 'tug'] as const).find(ship => left[ship] > 0)
        if (!ship) break
        left[ship]--
        kills.push([to, ship])
      }
    }
    this.tell('salvo', one.who, { other: two.who, count: kills.filter(([fleet]) => fleet === two).length, world })
    for (const [fleet, ship] of kills) this.lose(fleet, ship)
  }
  private cross(fleet: Fleet) {
    const { enemy, meet, speed } = fleet.strike!, foe = this.fleet(enemy)
    this.at = Math.max(this.at, meet)
    fleet.strike = undefined
    if (foe && (foe.near?.world === fleet.at || foe.at === fleet.at)) this.salvo(fleet, foe, speed, fleet.at)
    if (this.fleet(fleet.id)) this.join(fleet)
  }

  // ---- Rocks
  private crash(rock: Rock) {
    const { key, t } = rock.hit!, world = this.world(key)!, a = along(rock.arc, t), w = worldAt(world, t), speed = size(a.vx - w.vx, a.vy - w.vy)
    this.at = Math.max(this.at, t)
    this.drop(rock)
    if (world.who === null) return
    let count = Math.min(4, 1 + Math.floor(speed * 0.9))
    const standing = world.places.map((place, i) => place ? i : -1).filter(i => i >= 0)
    const gone = Math.min(count, standing.length)
    while (count-- > 0 && standing.length) world.places[standing.splice(Math.floor(this.random() * standing.length), 1)[0]!] = null
    world.guards = Math.max(0, world.guards - 1)
    if (!this.count(world, 'yard')) this.yards.delete(key)
    this.tell('rock', rock.who ?? -1, { world: key, other: world.who, count: gone })
  }
  aside(fleet: Fleet) {
    const rock = this.rock(fleet.rock)
    if (!rock?.hit) return false
    const t = this.at, world = this.world(rock.hit.key)!, way = aside(rock.arc, world, rock.hit.t, t, grab(BODIES[world.key]!))
    if (!way || way.push > this.range(fleet)) return false
    this.burn(fleet, way.push)
    this.shift(fleet, rock, way.arc, t)
    this.tell('aside', fleet.who, { world: world.key, other: rock.who ?? undefined })
    return true
  }
  private tow(fleet: Fleet, rock: Rock, next: Course) {
    this.shift(fleet, rock, next.legs[0]!, next.leave)
    rock.who = fleet.who
    this.warn(rock.hit?.key, fleet.who)
    if (rock.hit) this.tell('thrown', fleet.who, { world: rock.hit.key, other: this.world(rock.hit.key)?.who ?? undefined })
  }
  private shift(fleet: Fleet, rock: Rock, arc: Arc, t: number) {
    rock.arc = neat(arc)
    this.look(rock, t)
    for (const other of this.view.fleets) if (other.rock === rock.id) other.arc = rock.arc
    fleet.arc = rock.arc
  }

  // ---- Orders. A captain uses the same ones as a person.
  build(who: number, key: string, spot: number, kind: Kind) {
    const world = this.world(key), purse = this.purses.get(who)
    if (!world || world.who !== who || !purse || world.places[spot] !== null || purse.metal < BUILD[kind].metal) return false
    purse.metal -= BUILD[kind].metal
    world.places[spot] = { kind, done: round(this.at + BUILD[kind].seconds) }
    return true
  }
  /** Take a building down, for half of what it cost. */
  scrap(who: number, key: string, spot: number) {
    const world = this.world(key), place = world?.places[spot]
    if (!world || world.who !== who || !place) return false
    this.purses.get(who)!.metal += Math.floor(BUILD[place.kind].metal / 2)
    world.places[spot] = null
    if (!this.count(world, 'yard')) this.yards.delete(key)
    return true
  }
  make(who: number, key: string, ship: Ship) {
    const world = this.world(key), purse = this.purses.get(who), yards = world ? this.count(world, 'yard') : 0
    if (!world || world.who !== who || !purse || !yards || purse.metal < SHIP[ship].metal || this.ships(who) >= MOST) return false
    const list = this.yards.get(key) ?? []
    if (list.length >= 8) return false
    purse.metal -= SHIP[ship].metal
    list.push({ ship, done: round(Math.max(this.at, list.at(-1)?.done ?? 0) + SHIP[ship].seconds / yards) })
    this.yards.set(key, list)
    return true
  }
  learn(who: number, tech: Tech) {
    const purse = this.purses.get(who), cost = purse && TECH[tech].cost[purse.tech[tech]]
    if (!purse || !cost || purse.learning || purse.metal < cost[0] || purse.fuel < cost[1] || !this.view.worlds.some(world => world.who === who && this.count(world, 'workshop'))) return false
    purse.metal -= cost[0]
    purse.fuel -= cost[1]
    purse.learning = { tech, done: round(this.at + TECH[tech].seconds) }
    return true
  }
  /** Send ships: from a world (with a crew) or a fleet that already flies. */
  send(who: number, order: { from: string | number; crew?: Crew; to: Goal; leave: number; arrive: number; end: End; via?: { key: string; at: number }; boost?: boolean; aside?: boolean }) {
    const { to, end } = order, t = this.at, leave = Math.max(t + 0.05, order.leave), target = this.place(to), purse = this.purses.get(who)
    if (!target || !purse || leave > t + 400 || order.arrive > leave + 700 || order.arrive < leave + 4) return false
    if (end !== 'cross' && end !== (to.world === undefined ? 'meet' : 'brake') && end !== 'air') return false
    const via = order.via && this.world(order.via.key), level = purse.tech.engines
    const plan = (from: Place) => trip({ from, to: target, leave, fly: order.arrive - leave, end, shield: purse.tech.shields > 0, via: via && { spot: via, fly: order.via!.at - leave } })
    const settle = (way: Trip): Course => ({ ...way, legs: way.legs.map(neat), to, end, leg: 0, aside: order.aside })
    if (typeof order.from === 'number') {
      const fleet = this.fleet(order.from)
      if (!fleet?.arc || fleet.who !== who || to.fleet === fleet.id) return false
      const secret = this.secret(fleet), way = plan({ arc: fleet.arc }), cargo = fleet.rock !== undefined && end === 'cross' ? HEAVY : 0
      if (typeof way !== 'object' || way.total > range(fleet.crew, secret.tank, level, cargo) || (secret.course && leave > (secret.course.turns[secret.course.leg] ?? secret.course.arrive) - 1)) return false
      if (fleet.rock !== undefined && end === 'cross' && to.world === undefined) return false
      secret.next = settle(way)
      return true
    }
    const pool = this.pool(who, order.from), { crew } = order, world = this.world(order.from), free = pool && this.free(pool)
    if (!pool || !free || !world || !crew || !SHIPS.every(ship => Number.isInteger(crew[ship]) && crew[ship] >= 0 && crew[ship] <= free[ship]) || !heads(crew) || to.world === order.from) return false
    const way = plan({ spot: world }), secret = this.secret(pool), share = tankOf(crew) / tankOf(free)
    if (typeof way !== 'object') return false
    let tank: Tank = { fuel: secret.tank.fuel * share }
    const boost = order.boost ? boostOf(crew) : undefined
    if (boost) {
      if (this.foes(who, world.who) || purse.metal < boost.metal || purse.fuel < boost.fuel) return false
      tank = { ...tank, stage: boost.fuel, shell: dryOf(crew) * BOOST.shell }
    }
    if (way.total > range(crew, tank, level)) return false
    if (boost) {
      purse.metal -= boost.metal
      purse.fuel -= boost.fuel
    }
    const course = settle(way), body = BODIES[world.key]!, w = worldAt(world, leave), low = pass(body.mu, body.park, course.legs[0]!.vx - w.vx, course.legs[0]!.vy - w.vy, true)
    secret.tank.fuel -= tank.fuel
    // For its owner it waits where it has to burn: the angle is right at the moment it leaves.
    return this.group(pool, { crew: { raider: crew.raider, lander: crew.lander, tug: crew.tug }, tank, angle: round(Math.atan2(low.y, low.x), 1e5), next: course })
  }
  private group(pool: Fleet, group: Omit<Group, 'id'>) {
    const secret = this.secret(pool), id = -++this.purses.get(pool.who)!.own
    secret.groups = [...secret.groups ?? [], { ...group, id }]
    return id
  }
  cancel(who: number, id: number) {
    const fleet = this.fleet(id)
    if (fleet) {
      const secret = this.secret(fleet)
      if (fleet.who !== who || !secret.next) return false
      secret.next = undefined
      return true
    }
    for (const pool of this.view.fleets) {
      const secret = this.secret(pool), group = pool.who === who ? secret.groups?.find(group => group.id === id) : undefined
      if (!group) continue
      const { fuel, stage = 0 } = group.tank, purse = this.purses.get(who)!
      if (stage) {
        purse.fuel += stage
        purse.metal += boostOf(group.crew).metal
      }
      this.ungroup(pool, group)
      secret.tank.fuel = Math.min(tankOf(this.free(pool)), secret.tank.fuel + fuel)
      return true
    }
    return false
  }
  /** What the ships over a world can do to a fleet that arrives there */
  strikeAt(who: number, key: string, enemy: number) {
    const pool = this.pool(who, key), foe = this.fleet(enemy), course = foe?.arc && foe.near?.world === key ? foe : undefined
    if (!pool || !this.free(pool).raider || !course || !this.foes(who, foe!.who)) return undefined
    const t = course.near!.t, s = along(course.arc!, t), w = worldAt(this.world(key)!, t), { mu, park } = BODIES[key]!
    const found = strike(key, s.vx - w.vx, s.vy - w.vy, pool.angle + Math.sqrt(mu / park ** 3) * CLOCK * (t - pool.since), this.at + 0.1 - t)
    return found && { ...found, t, pool }
  }
  strike(who: number, key: string, enemy: number) {
    const found = this.strikeAt(who, key, enemy)
    if (!found) return false
    const { pool, t } = found
    // Only the guns go; the others keep their place. Nobody sees it coming before they burn.
    const free = this.free(pool), guns: Crew = { ...nobody(), raider: free.raider }, { tank } = this.secret(pool), fuel = tank.fuel * tankOf(guns) / tankOf(free)
    if (found.cost > range(guns, { fuel }, this.tech(who, 'engines'))) return false
    tank.fuel -= fuel
    this.group(pool, { crew: guns, tank: { fuel }, angle: pool.angle, dive: { enemy, burn: round(t + found.burn), meet: round(t + found.meet), speed: round(found.closing), cost: found.cost } })
    return true
  }
  throw(who: number, key: string, to: string, arrive: number) {
    const world = this.world(key), target = this.world(to), purse = this.purses.get(who), t = this.at
    const place = world?.places.find(place => place?.kind === 'slinger' && !place.done && !place.ready)
    if (!world || world.who !== who || !target || target === world || !place || !purse || purse.metal < THROW.metal || purse.fuel < THROW.fuel || this.view.rocks.length >= ROCKS || arrive > t + 500) return false
    const way = trip({ from: { spot: world }, to: { spot: target }, leave: t, fly: arrive - t, end: 'cross' })
    if (typeof way !== 'object' || way.out > SLING[purse.tech.engines]!) return false
    purse.metal -= THROW.metal
    purse.fuel -= THROW.fuel
    place.ready = round(t + THROW.reload)
    this.roll(who, way.legs[0]!, t, key)
    this.warn(to, who)
    this.tell('thrown', who, { world: to, other: target.who ?? undefined })
    return true
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this
    this.now = now
    if (view.phase === 'lobby') {
      if (!leads) return false
      if (data.start === true) this.start(now)
      else if (Number.isInteger(data.bots) && (data.bots as number) >= 0 && (data.bots as number) <= PLAYERS - view.people.length) view.bots = data.bots as number
      else if (typeof data.pace === 'string' && Object.hasOwn(PACES, data.pace)) view.pace = data.pace as Pace
      else if (LEVELS.includes(data.level as Level)) view.level = data.level as Level
      else if (typeof data.together === 'boolean') view.together = data.together
      else return false
      return true
    }
    if (view.phase === 'final') {
      if (!leads || data.again !== true) return false
      this.lobby()
      return true
    }
    if (typeof data.pause === 'boolean' && leads) {
      this.pause(now, data.pause)
      return true
    }
    const person = this.person(id), purse = this.purses.get(id)
    if (!person || person.out !== undefined || !purse || purse.orders < 1) return false
    purse.orders--
    if (typeof data.hurry === 'boolean') {
      person.hurry = data.hurry
      this.speed()
      return true
    }
    if (view.paused !== null) return false
    this.at = Math.max(this.at, this.time(now))
    const key = typeof data.world === 'string' ? data.world : ''
    if (KINDS.includes(data.build as Kind)) return this.build(id, key, Number(data.spot), data.build as Kind)
    if (Number.isInteger(data.scrap)) return this.scrap(id, key, data.scrap as number)
    if (SHIPS.includes(data.make as Ship)) return this.make(id, key, data.make as Ship)
    if (typeof data.learn === 'string' && Object.hasOwn(TECH, data.learn)) return this.learn(id, data.learn as Tech)
    if (Number.isInteger(data.cancel)) return this.cancel(id, data.cancel as number)
    if (Number.isInteger(data.strike)) return this.strike(id, key, data.strike as number)
    if (typeof data.throw === 'string' && finite(data.arrive)) return this.throw(id, key, data.throw, data.arrive)
    if (Number.isInteger(data.aside)) {
      const fleet = this.fleet(data.aside as number)
      return !!fleet && fleet.who === id && this.aside(fleet)
    }
    if (data.send && typeof data.send === 'object') {
      const { from, crew, to, leave, arrive, end, via, boost, aside } = data.send as Record<string, unknown>
      if ((typeof from !== 'string' && typeof from !== 'number') || !to || typeof to !== 'object' || !finite(leave) || !finite(arrive) || !['brake', 'air', 'meet', 'cross'].includes(end as string)) return false
      const goal = to as Goal, past = via as { key: string; at: number } | undefined
      if (past && (typeof past !== 'object' || typeof past.key !== 'string' || !finite(past.at))) return false
      return this.send(id, { from, crew: crew as Crew, to: { world: goal.world, fleet: goal.fleet, rock: goal.rock }, leave, arrive, end: end as End, via: past, boost: boost === true, aside: aside === true }) !== false
    }
    return false
  }
}

/** Where a fleet is against the world it circles, for the picture: in kilometres. */
export function overWorld(fleet: Pick<Fleet, 'at' | 'angle' | 'since'>, t: number) {
  const { mu, park } = BODIES[fleet.at!]!, a = fleet.angle + Math.sqrt(mu / park ** 3) * CLOCK * (t - fleet.since)
  return { x: park * Math.cos(a), y: park * Math.sin(a), angle: a }
}
