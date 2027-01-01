import { along, drift, fall, landsAt, launch, middle, shaft, stroll, toss, type Leg, type Truck } from './air'
import { BIN, KINDS, LIFT, PLAIN, RING, ROUNDS, SKY, SMASH, TRUCK, type Kind } from './junk'
import { Neighbour } from './neighbours'

export const PLAYERS = 8
/** Computer neighbours move in until the street has this many rooms. */
export const LEAST = 3
const SOLO = 4
const SECONDS = { first: 11, ready: 8, play: 60, bell: 2.8, tally: 7 }
/** Junk everybody starts a round with */
const START = 5
/** Gum holds this much. */
const STICKY = 2
/** Both people push the piano this long, in milliseconds. */
export const PUSH = 1000
const PIANO = { falls: 1100, holds: 12000, leaves: 2200 }

export interface Person { id: number; name: string; online: boolean; bot: boolean; /** What is in the room now */ mess: number; /** What is on the bill after the last bell */ total: number; /** Rings, bins and pianos this round */ extra: number; last?: number }
export interface Item { id: number; kind: Kind; /** An alarm clock rings at this time. */ rings?: number; /** Junk on the gum */ stuck?: { id: number; kind: Kind }[] }
export interface Flight extends Item { from: number; to: number; legs: Leg[]; /** Where it enters the room, 0 to 1 */ x: number; spin: number }
/** Hangs over two rooms next to each other. `done` is when it went up, or came down. */
export interface Piano { left: number; right: number; at: number; until: number; pushing: number[]; since?: number; done?: number; saved?: boolean }
export interface Event { n: number; at: number; who: number; what: 'truck' | 'ring' | 'lift' | 'smash'; points: number }
export interface MessView {
  code: string
  tv: boolean
  solo: boolean
  phase: 'lobby' | 'ready' | 'play' | 'bell' | 'tally' | 'final'
  serial: number
  end: number
  duration: number
  paused: number | null
  round: number
  /** In the order they sit, from left to right */
  people: Person[]
  flights: Flight[]
  truck?: Truck
  piano?: Piano
  events: Event[]
}
export interface MessMine { items: Item[] }

type Plan = { at: number; what: 'junk' | 'truck' | 'piano' | 'clock' | 'cat' | 'gum' | 'balloon' }
export const worth = ({ kind, stuck }: Item) => (stuck ?? []).reduce((sum, { kind }) => sum + KINDS[kind].mess, KINDS[kind].mess as number)
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** One evening in the street. The server runs it: it knows where everything lands the moment it is thrown. */
export class Street {
  view: MessView
  rooms = new Map<number, Item[]>()
  private ids = 0
  private news = 0
  private plans: Plan[] = []
  private brains = new Map<number, Neighbour>()
  /** When somebody picked up their cat or balloon: neither leaves at once. */
  private since = new Map<number, number>()
  private bag: number[] = []

  constructor(code: string, tv: boolean, solo: boolean, readonly random: () => number = Math.random) {
    this.view = { code, tv, solo, phase: 'lobby', serial: 0, end: 0, duration: 0, paused: null, round: 0, people: [], flights: [], events: [] }
  }

  // ---- The table
  person(id: number) {
    return this.view.people.find(person => person.id === id)
  }
  has(id: number) {
    return this.person(id)?.bot === false
  }
  seat(id: number) {
    return this.view.people.findIndex(person => person.id === id)
  }
  mine(id: number): MessMine {
    return { items: this.rooms.get(id) ?? [] }
  }
  add(name: string) {
    const { people, phase } = this.view
    if (phase !== 'lobby') return 'late' as const
    if (people.length >= PLAYERS) return 'full' as const
    return this.move(name, false)
  }
  /** In a public match a newcomer moves into the cleanest room of the computer, with everything in it. */
  moveIn(name: string) {
    const [room] = this.view.people.filter(({ bot }) => bot).sort((a, b) => a.total - b.total)
    if (!room) return 'full' as const
    Object.assign(room, { name: this.freeName(name), bot: false, online: true })
    return room.id
  }
  private freeName(name: string) {
    let free = name
    for (let n = 2; this.view.people.some(person => person.name === free); n++) free = `${name} ${n}`
    return free
  }
  private move(name: string, bot: boolean) {
    const { people } = this.view
    let id = 0
    while (this.person(id)) id++
    people.push({ id, name: this.freeName(name), online: true, bot, mess: 0, total: 0, extra: 0 })
    return id
  }
  remove(id: number) {
    this.view.people = this.view.people.filter(person => person.id !== id)
  }
  /** In the lobby a place comes free; later the computer takes the room over. */
  leave(id: number) {
    const person = this.person(id)
    if (this.view.phase === 'lobby') this.remove(id)
    else if (person) Object.assign(person, { bot: true, online: true })
  }
  online(id: number, on: boolean) {
    const person = this.person(id)
    if (!person || person.bot) return
    person.online = on
    if (!on && this.view.piano) this.push(this.view.piano, id, false, Date.now())
  }
  pause(now: number, on: boolean) {
    const { view } = this
    if (!view.end || on === (view.paused !== null)) return
    if (on) {
      view.paused = Math.max(0, view.end - now)
      return
    }
    this.shift(now - (view.end - view.paused!))
    view.paused = null
  }
  /** Everything waits as long as the pause took. */
  private shift(ms: number) {
    const { view } = this
    view.end += ms
    for (const flight of view.flights) for (const leg of flight.legs) leg.at += ms
    for (const item of [...view.flights, ...[...this.rooms.values()].flat()]) if (item.rings) item.rings += ms
    if (view.truck) view.truck.at += ms
    if (view.piano) {
      view.piano.at += ms
      view.piano.until += ms
      if (view.piano.since) view.piano.since += ms
      if (view.piano.done) view.piano.done += ms
    }
    for (const event of view.events) event.at += ms
    for (const plan of this.plans) plan.at += ms
    for (const brain of this.brains.values()) brain.next += ms
    for (const [id, at] of this.since) this.since.set(id, at + ms)
  }

  // ---- The evening
  private phase(phase: MessView['phase'], seconds: number, now: number) {
    const { view } = this
    Object.assign(view, { phase, serial: view.serial + 1, duration: seconds * 1000, end: seconds ? now + seconds * 1000 : 0, paused: null })
  }
  private sweep() {
    this.plans = []
    this.since.clear()
    for (const { id } of this.view.people) this.rooms.set(id, [])
    Object.assign(this.view, { flights: [], events: [], truck: undefined, piano: undefined })
  }
  lobby(now: number) {
    const { view } = this
    view.people = view.people.filter(({ bot, online }) => !bot && online)
    for (const person of view.people) Object.assign(person, { mess: 0, total: 0, extra: 0, last: undefined })
    this.rooms.clear()
    this.sweep()
    view.round = 0
    this.phase('lobby', 0, now)
  }
  start(now: number, least = this.view.solo ? SOLO : LEAST) {
    const { view } = this
    if (view.phase !== 'lobby' || !view.people.length) return
    const names = ['Mrs Crumb', 'Old Bert', 'The twins']
    while (view.people.length < least) {
      const id = this.move(names.shift()!, true)
      // You live in the middle of the street, not at the end.
      if (view.people.length === 2) view.people.unshift(view.people.pop()!)
      this.rooms.set(id, [])
    }
    this.brains = new Map(view.people.map(({ id }) => [id, new Neighbour(this, id)]))
    this.ready(now)
  }
  private ready(now: number) {
    this.sweep()
    this.view.round++
    for (const person of this.view.people) Object.assign(person, { mess: 0, extra: 0, last: undefined })
    this.phase('ready', this.view.round === 1 ? SECONDS.first : SECONDS.ready, now)
  }
  private play(now: number) {
    const { view } = this, { round } = view, rooms = view.people.length
    this.phase('play', SECONDS.play, now)
    const at = (seconds: number) => now + seconds * 1000
    const plan = (what: Plan['what'], ...seconds: number[]) => {
      for (const s of seconds) this.plans.push({ at: at(s + this.random() * 1.5), what })
    }
    for (let i = 0; i < START; i++) for (let seat = 0; seat < rooms; seat++) this.rain(seat, now + i * 420 + this.random() * 300)
    // A little more for every room, and quicker on moving day
    const gap = (round === 3 ? 5 : 6.5) / rooms
    for (let s = 5; s < 55; s += gap) this.plans.push({ at: at(s), what: 'junk' })
    plan('truck', 9, 27, 45)
    plan('clock', ...round === 1 ? [20, 36] : round === 2 ? [32] : [12, 30, 44])
    if (round > 1) {
      plan('gum', 7, 24, ...rooms > 4 ? [15, 40] : [])
      plan('cat', 12, 36, ...rooms > 4 ? [22] : [])
      plan('balloon', 18, 42)
    }
    if (round === 3) plan('piano', 16, 38)
    this.plans.sort((a, b) => a.at - b.at)
    for (const brain of this.brains.values()) brain.next = at(2.5 + this.random() * 2)
  }
  private ring(now: number) {
    this.phase('bell', SECONDS.bell, now)
    this.plans = []
    if (this.view.piano && !this.view.piano.done) this.finish(this.view.piano, false, now)
  }
  private tally(now: number) {
    const { view } = this
    // A cat that is still out for a walk goes where it was going.
    for (const flight of view.flights) this.land(flight, now)
    view.flights = []
    for (const person of view.people) {
      person.last = person.mess + person.extra
      person.total += person.last
    }
    this.phase('tally', SECONDS.tally, now)
  }

  // ---- Junk
  private item(kind: Kind, now: number): Item {
    return { id: this.ids++, kind, ...kind === 'clock' ? { rings: now + 13000 + this.random() * 5000 } : {} }
  }
  /** Everybody gets their turn under the sky. */
  private next() {
    if (!this.bag.length) this.bag = this.view.people.map((_, seat) => seat).sort(() => this.random() - 0.5)
    return Math.min(this.bag.pop()!, this.view.people.length - 1)
  }
  private rain(seat: number, now: number, kind: Kind = PLAIN[Math.floor(this.random() * PLAIN.length)]!) {
    const { people } = this.view, landing = fall(now, seat, people.length, this.random() * 2 - 1)
    this.fly(this.item(kind, now), SKY, landing.legs, people[seat]!.id, landing.x)
  }
  private fly(item: Item, from: number, legs: Leg[], to: number, x: number) {
    this.view.flights.push({ ...item, from, to, legs, x, spin: (this.random() - 0.5) * 9 })
  }
  private take(id: number, item: number, kinds: (kind: Kind) => boolean) {
    const room = this.rooms.get(id), found = room?.find(other => other.id === item)
    if (!room || !found || !kinds(found.kind)) return undefined
    room.splice(room.indexOf(found), 1)
    this.since.delete(item)
    this.weigh(id)
    return found
  }
  private weigh(id: number) {
    const person = this.person(id)
    if (person) person.mess = (this.rooms.get(id) ?? []).reduce((sum, item) => sum + worth(item), 0)
  }
  private land(flight: Flight, now: number) {
    const { from, to, legs: _, x: __, spin: ___, ...item } = flight
    if (to === TRUCK) return this.event(from, 'truck', BIN * (1 + (item.stuck?.length ?? 0)), now)
    const room = this.rooms.get(to)
    if (!room) return
    room.push(item)
    this.since.set(item.id, now)
    this.weigh(to)
  }
  private event(who: number, what: Event['what'], points: number, at: number) {
    const person = this.person(who)
    if (person) person.extra += points
    this.view.events.push({ n: this.news++, at, who, what, points })
  }

  /** Throw something through the ceiling. `at` is when it leaves the glass, on the thrower's own clock. */
  throw(id: number, item: number, x: number, vx: number, vy: number, at: number, now: number) {
    const { view } = this, seat = this.seat(id)
    if (view.phase !== 'play' || seat < 0) return false
    const thrown = this.take(id, item, kind => kind !== 'cat' && kind !== 'balloon')
    if (!thrown) return false
    const rooms = view.people.length, leaves = Math.min(now + 700, Math.max(now - 250, at))
    const speed = launch(vx, vy), { r } = KINDS[thrown.kind]
    // It comes out of the shaft where it left the glass.
    const start = middle(seat, rooms) + (Math.min(1 - r, Math.max(r, x)) - 0.5) * shaft(rooms)
    const landing = toss(leaves, start, speed.vx, speed.vy, rooms, thrown.kind, this.random() * 2 - 1, view.truck)
    this.fly(thrown, id, landing.legs, landing.binned ? TRUCK : view.people[landing.seat]!.id, landing.x)
    return true
  }
  /** The cat has had enough, or the balloon got away. */
  slip(id: number, item: number, now: number) {
    const { view } = this, seat = this.seat(id), been = now - (this.since.get(item) ?? now)
    if (view.phase !== 'play' || seat < 0 || been < 900) return false
    const gone = this.take(id, item, kind => kind === 'cat' || kind === 'balloon')
    if (!gone) return false
    const rooms = view.people.length
    let to = Math.floor(this.random() * (rooms - 1))
    if (to >= seat) to++
    const landing = gone.kind === 'cat' ? stroll(now, seat, to, rooms) : drift(now, middle(seat, rooms), to, rooms)
    this.fly(gone, id, landing.legs, view.people[to]!.id, landing.x)
    return true
  }
  stick(id: number, gum: number, other: number) {
    const room = this.rooms.get(id), glue = room?.find(item => item.id === gum && item.kind === 'gum')
    if (!glue || gum === other || (glue.stuck?.length ?? 0) >= STICKY || this.view.phase !== 'play') return false
    const item = this.take(id, other, kind => (PLAIN as readonly Kind[]).includes(kind))
    if (!item) return false
    glue.stuck = [...glue.stuck ?? [], { id: item.id, kind: item.kind }]
    this.weigh(id)
    return true
  }

  // ---- The piano
  private hoist(now: number) {
    const { people } = this.view, seat = Math.floor(this.random() * (people.length - 1))
    this.view.piano = { left: people[seat]!.id, right: people[seat + 1]!.id, at: now, until: now + PIANO.falls + PIANO.holds, pushing: [] }
  }
  push(piano: Piano, id: number, on: boolean, now: number) {
    if (piano.done || (id !== piano.left && id !== piano.right) || (on && now < piano.at + PIANO.falls) || on === piano.pushing.includes(id)) return false
    piano.pushing = on ? [...piano.pushing, id] : piano.pushing.filter(other => other !== id)
    piano.since = piano.pushing.length === 2 ? now : undefined
    return true
  }
  private finish(piano: Piano, saved: boolean, now: number) {
    Object.assign(piano, { done: now, saved, since: undefined, pushing: [] })
    for (const id of [piano.left, piano.right]) this.event(id, saved ? 'lift' : 'smash', saved ? LIFT : SMASH, now)
  }

  // ---- The clock
  /** When something happens next, for the server's alarm */
  wake() {
    const { view } = this, times = [view.end]
    for (const flight of view.flights) times.push(landsAt(flight))
    if (view.phase === 'play') {
      if (this.plans[0]) times.push(this.plans[0].at)
      for (const room of this.rooms.values()) for (const { rings } of room) if (rings) times.push(rings)
      for (const person of view.people) if (person.bot || !person.online) times.push(this.brains.get(person.id)!.next)
      if (view.piano) {
        const { done, since, until } = view.piano
        times.push(done ? done + PIANO.leaves : since ? since + PUSH : until)
      }
    }
    return Math.min(...times)
  }
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null) return false
    let moved = false
    const landed = view.flights.filter(flight => landsAt(flight) <= now)
    if (landed.length) {
      view.flights = view.flights.filter(flight => !landed.includes(flight))
      for (const flight of landed) this.land(flight, now)
      moved = true
    }
    if (view.phase === 'play' && now < view.end) moved = this.happen(now) || moved
    if (now < view.end) return moved
    view.events = []
    if (view.phase === 'ready') this.play(now)
    else if (view.phase === 'play') this.ring(now)
    else if (view.phase === 'bell') this.tally(now)
    else if (view.round < ROUNDS) this.ready(now)
    else this.phase('final', 0, now)
    return true
  }
  private happen(now: number) {
    const { view } = this
    let moved = false
    while (this.plans[0] && this.plans[0].at <= now) {
      const { what } = this.plans.shift()!
      if (what === 'truck') view.truck = { at: now + 1500, ms: 7000, right: this.random() < 0.5 }
      else if (what === 'piano') this.hoist(now)
      else this.rain(this.next(), now, what === 'junk' ? undefined : what)
      moved = true
    }
    for (const [id, room] of this.rooms) {
      for (const clock of room.filter(({ rings }) => rings && rings <= now)) {
        this.take(id, clock.id, () => true)
        this.event(id, 'ring', RING, now)
        moved = true
      }
    }
    const { piano } = view
    if (piano?.done ? now >= piano.done + PIANO.leaves : false) {
      view.piano = undefined
      moved = true
    } else if (piano && !piano.done && (now >= piano.until || (piano.since && now >= piano.since + PUSH))) {
      this.finish(piano, now < piano.until, now)
      moved = true
    }
    for (const person of view.people) {
      const brain = this.brains.get(person.id)!
      if ((person.bot || !person.online) && brain.next <= now) moved = brain.act(now) || moved
    }
    view.events = view.events.filter(({ at }) => now - at < 3000)
    return moved
  }
  held(item: number, now: number) {
    return now - (this.since.get(item) ?? now)
  }
  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this
    if (leads) {
      if (data.start === true && view.phase === 'lobby') {
        this.start(now)
        return true
      }
      if (data.again === true && view.phase === 'final') {
        this.lobby(now)
        return true
      }
      if (typeof data.pause === 'boolean') {
        this.pause(now, data.pause)
        return true
      }
    }
    const seat = this.seat(id)
    if (seat < 0 || view.paused !== null) return false
    if ((data.shift === -1 || data.shift === 1) && view.phase === 'lobby') {
      const other = view.people[seat + data.shift]
      if (!other) return false
      view.people[seat + data.shift] = view.people[seat]!
      view.people[seat] = other
      return true
    }
    if (finite(data.throw)) return finite(data.x) && finite(data.vx) && finite(data.vy) && finite(data.at) && this.throw(id, data.throw, data.x, data.vx, data.vy, data.at, now)
    if (finite(data.slip)) return this.slip(id, data.slip, now)
    if (finite(data.stick) && finite(data.to)) return this.stick(id, data.stick, data.to)
    if (typeof data.push === 'boolean' && view.piano) return this.push(view.piano, id, data.push, now)
    return false
  }
}

/** The cleanest first */
export const ranking = (people: Person[]) => [...people].sort((a, b) => a.total - b.total)
export const whereIs = (flight: Flight, now: number) => along(flight.legs, now)
