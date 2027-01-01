import { carryOut, LEVELS, think, wander, type Plan } from './bot'
import { GARDENS } from './gardens'
import { crawls, current, pass, standings, start, type Happened, type Race } from './race'

export const PLAYERS = 4
export const LENGTHS = [1, 3, 5] as const
/** Three matches burn down, and off they go. Well, off. */
export const LIGHTS = 4200
/** The results stay this long when others are waiting, in seconds */
const READ = 25
const NAMES = ['Nitro', 'Comet', 'Bullet', 'Blitz', 'Zoom', 'Rocket']
/** Computer snails count from here. */
const BOTS = 100

export interface Person { id: number; name: string; online: boolean }
export interface Racer extends Person {
  bot: boolean
  /** Which shell: 0 to 3 */
  ink: number
  points: number
  wins: number
  ready: boolean
}
export interface Place { id: number; togo: number; points: number }
export interface SnailView {
  code: string
  tv: boolean
  solo: boolean
  phase: 'lobby' | 'grid' | 'turn' | 'line' | 'podium'
  serial: number
  end: number
  duration: number
  paused: number | null
  people: Person[]
  /** Computer snails that race along */
  bots: number
  level: number
  /** A place in LENGTHS */
  length: number
  racers: Racer[]
  /** The gardens of this cup, and which one we're in */
  gardens: number[]
  heat: number
  race?: Race
  /** What just happened, and a number that goes up with it */
  news: Happened[]
  beat: number
  /** How this race ended, best first */
  places: Place[]
}

/** A cup of one, three or five races. The server runs it and opens the matchboxes. */
export class Cup {
  view: SnailView
  /** What a person has left of this turn. It waits while the computer drives. */
  private left = 0
  /** For one turn */
  seconds = 45
  /** A person is driving, not the computer */
  private manned = false

  constructor(code: string, tv: boolean, solo: boolean, private random: () => number = Math.random) {
    this.view = {
      code, tv, solo, phase: 'lobby', serial: 0, end: 0, duration: 0, paused: null, people: [], bots: solo ? 2 : 1, level: 1, length: 1,
      racers: [], gardens: [], heat: 0, news: [], beat: 0, places: []
    }
  }

  // ---- The room
  racer(id: number) {
    return this.view.racers.find(racer => racer.id === id)
  }
  has(id: number) {
    return this.view.people.some(person => person.id === id)
  }
  mine() {
    return undefined
  }
  add(name: string) {
    const { view } = this, { people } = view
    if (people.length >= PLAYERS) return 'full' as const
    if (view.phase !== 'lobby') return 'late' as const
    let id = 0
    while (people.some(person => person.id === id)) id++
    people.push({ id, name: this.freeName(name), online: true })
    return id
  }
  private freeName(name: string) {
    const { people, racers } = this.view
    let free = name
    for (let n = 2; [...people, ...racers].some(person => person.name === free); n++) free = `${name} ${n}`
    return free
  }
  /** A computer snail that somebody can still do something with: the best one, until the last race is nearly over */
  get spare() {
    const { phase, heat, gardens, race } = this.view
    if (!race || phase === 'podium' || (heat + 1 >= gardens.length && (phase === 'line' || standings(race)[0]!.togo < 4))) return
    return this.table.find(({ bot }) => bot)
  }
  /** Take over a computer snail, points and all. */
  climbOn(name: string, now: number) {
    const racer = this.spare
    if (!racer) return 'full' as const
    Object.assign(racer, { name: this.freeName(name), bot: false, online: true, ready: false })
    this.view.people.push({ id: racer.id, name: racer.name, online: true })
    this.nudge(racer.id, now)
    return racer.id
  }
  remove(id: number) {
    const { view } = this, racer = this.racer(id)
    view.people = view.people.filter(person => person.id !== id)
    // The snail races on without them.
    if (racer) Object.assign(racer, { bot: true, online: false })
    this.nudge(id, Date.now())
  }
  online(id: number, on: boolean) {
    const person = this.view.people.find(person => person.id === id), racer = this.racer(id)
    if (person) person.online = on
    if (racer && !racer.bot) {
      racer.online = on
      this.nudge(id, Date.now())
    }
  }
  leave(id: number) {
    this.remove(id)
  }
  /** This snail's driver came or went, so the clock changes. */
  private nudge(id: number, now: number) {
    const { view } = this
    if (view.phase !== 'turn' || current(view.race!).id !== id || this.manned === this.mans(id)) return
    if (this.manned && view.end) this.left = view.paused ?? Math.max(0, view.end - now)
    const { paused } = view
    this.drive(now)
    if (paused !== null) view.paused = view.duration
  }
  private mans(id: number) {
    const { bot, online } = this.racer(id)!
    return !bot && online
  }

  // ---- The cup
  private phase(phase: SnailView['phase'], milliseconds: number, now: number) {
    const { view } = this
    Object.assign(view, { phase, serial: view.serial + 1, duration: milliseconds, end: milliseconds ? now + milliseconds : 0, paused: null })
  }
  lobby(now: number) {
    const { view } = this
    view.people = view.people.filter(({ online }) => online)
    Object.assign(view, { racers: [], gardens: [], heat: 0, race: undefined, news: [], places: [] })
    this.phase('lobby', 0, now)
  }
  /** Computer snails that fit, and at least one when somebody is alone */
  get bots() {
    const { people, bots } = this.view
    return Math.min(PLAYERS - people.length, Math.max(bots, people.length < 2 ? 1 : 0))
  }
  private shuffle<T>(list: T[]) {
    return list.map(item => ({ item, key: this.random() })).sort((a, b) => a.key - b.key).map(({ item }) => item)
  }
  start(now: number) {
    const { view } = this
    if (view.phase !== 'lobby' || !view.people.length) return
    const names = this.shuffle(NAMES.filter(name => !view.people.some(person => person.name === name)))
    const fresh = { points: 0, wins: 0, ready: false }
    view.racers = [
      ...view.people.map(person => ({ ...person, ...fresh, bot: false, ink: 0 })),
      ...Array.from({ length: this.bots }, (_, i) => ({ id: BOTS + i, name: names[i]!, online: true, ...fresh, bot: true, ink: 0 }))
    ]
    view.racers.forEach((racer, ink) => {
      racer.ink = ink
    })
    // Everyone learns to crawl on the lawn.
    const wild = this.shuffle(GARDENS.map((_, i) => i).slice(1))
    view.gardens = [0, ...wild].slice(0, LENGTHS[view.length])
    view.heat = 0
    this.line(this.shuffle(view.racers.map(({ id }) => id)), now)
  }
  /** Everyone to the start. The first one named goes first. */
  private line(ids: number[], now: number) {
    const { view } = this
    Object.assign(view, { race: start(view.gardens[view.heat]!, ids), news: [], places: [] })
    for (const racer of view.racers) racer.ready = false
    this.phase('grid', LIGHTS, now)
  }
  /** Best first */
  get table() {
    const { racers, places } = this.view, last = (id: number) => places.findIndex(place => place.id === id)
    return racers.slice().sort((a, b) => b.points - a.points || b.wins - a.wins || last(a.id) - last(b.id))
  }
  private turn(now: number, show = 0) {
    this.left = this.view.solo ? 0 : this.seconds * 1000 + show
    this.drive(now, show)
  }
  /** Set the clock for whoever drives now. Alone you have no clock. */
  private drive(now: number, show = 0) {
    const { view } = this
    this.manned = this.mans(current(view.race!).id)
    this.phase('turn', !this.manned ? 800 + this.random() * 700 + show : view.solo ? 0 : Math.max(1, this.left), now)
  }
  /** Tell everyone, and go on. */
  private after(news: Happened[], now: number) {
    const { view } = this, race = view.race!
    view.news = news
    view.beat++
    if (race.winner === undefined) return this.turn(now, lasts(news))
    const places = standings(race), { length } = places
    view.places = places.map(({ id, togo }, i) => ({ id, togo, points: i ? length - 1 - i : length }))
    for (const { id, points } of view.places) this.racer(id)!.points += points
    this.racer(race.winner)!.wins++
    this.phase('line', view.solo ? 0 : READ * 1000, now)
  }
  private next(now: number) {
    const { view } = this
    if (view.heat + 1 >= view.gardens.length) return this.phase('podium', 0, now)
    const order = this.table.map(({ id }) => id).reverse()
    view.heat++
    this.line(order, now)
  }
  private act(plan: Plan, now: number) {
    const race = this.view.race!, news = 'pass' in plan ? pass(race) : carryOut(race, plan, this.random)
    if (news) this.after(news, now)
    return !!news
  }

  pause(now: number, on: boolean) {
    const { view } = this
    if (on === (view.paused !== null)) return
    // Without a clock a pause is only a pause.
    if (on) view.paused = view.end ? Math.max(0, view.end - now) : 0
    else {
      if (view.end) view.end = now + view.paused!
      view.paused = null
    }
  }
  /** True when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null || now < view.end) return false
    if (view.phase === 'grid') this.turn(now)
    else if (view.phase === 'line') this.next(now)
    else {
      const race = view.race!
      // Too slow, even for a snail: it crawls on by itself.
      if (!this.act(this.manned ? wander(race) : think(race, view.level, this.random), now)) this.act(wander(race), now)
    }
    return true
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, whole = (value: unknown, below: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < below
    if (view.phase === 'lobby') {
      if (!leads) return false
      if (data.start === true) return this.start(now), true
      if (whole(data.bots, PLAYERS)) return view.bots = data.bots, true
      if (whole(data.level, LEVELS.length)) return view.level = data.level, true
      if (whole(data.length, LENGTHS.length)) return view.length = data.length, true
      return false
    }
    if (leads && data.again === true && view.phase === 'podium') return this.lobby(now), true
    if (leads && typeof data.pause === 'boolean' && view.phase !== 'podium') return this.pause(now, data.pause), true
    if (view.paused !== null) return false
    if (view.phase === 'line' && data.ready === true) {
      const racer = this.racer(id)
      if (racer) racer.ready = true
      // The TV can hurry everyone along.
      if (!racer || view.racers.every(({ bot, online, ready }) => bot || !online || ready)) this.next(now)
      return true
    }
    if (view.phase !== 'turn' || current(view.race!).id !== id) return false
    if (whole(data.to, 81)) return this.act({ to: data.to }, now)
    if (whole(data.slot, 128)) return this.act({ slot: data.slot }, now)
    if (data.use === true) return this.act({ use: true, target: whole(data.target, 128) ? data.target : undefined }, now)
    if (data.pass === true && !crawls(view.race!, current(view.race!)).length) return this.act({ pass: true }, now)
    return false
  }
}

/** One square of crawling, rolling or burning, in milliseconds */
export const PACE = { crawl: 190, shell: 75, burn: 160, thrush: 1300 }
/** How long it takes to show what happened. The next computer snail waits for it. */
export function lasts(news: Happened[]) {
  return Math.max(0, ...news.map((item) => {
    if (item.kind === 'crawl') return item.path.length * PACE.crawl
    if (item.kind === 'box') return 900
    if (item.kind === 'shell') return item.path.length * PACE.shell + 500
    if (item.kind === 'burn') return 900 + Math.max(0, ...item.fences.map(({ after }) => after)) * PACE.burn
    if (item.kind === 'thrush') return PACE.thrush + 500
    if (item.kind === 'use') return 600
    return 350
  }))
}
