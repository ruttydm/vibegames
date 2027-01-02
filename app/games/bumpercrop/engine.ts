import { animal, ANIMALS } from './art'
import { LEVELS, think } from './bot'
import { calm, CALM, copy, launch, RATE, REACH, SHORTEST, sow, step, still, type Field } from './field'

/** Rounds to win */
export const GOAL = 3
export const COMPUTER = -2
/** The second player on one shared laptop */
export const GUEST = -3
/** Milliseconds: meeting each other before the first round, and the result of a round */
export const MEET = 2600
export const RESULT = 3400
/** So long a shot waits before it goes, or every screen would start it late */
const LEAD = 60
/** Somebody who lost their connection keeps this long before the computer shoots for them. */
const PATIENCE = 6000
const NAMES = ['Dozy', 'Nibbles', 'Gobbles']

export type Who = 0 | 1
export interface Aim { dx: number; dy: number; /** Let go: this is the shot */ set: boolean }
export interface Person { id: number; name: string; online: boolean; look: string }
export interface Side { id: number; name: string; look: string }
export interface CropView {
  code: string
  phase: 'lobby' | 'ready' | 'play' | 'round' | 'final'
  serial: number
  end: number
  paused: number | null
  /** The server's clock when it was paused: the field stands still from there */
  frozen: number
  solo: boolean
  tv: boolean
  /** Two people on this one screen */
  shared: boolean
  level: number
  people: Person[]
  /** Whoever plays, the one who starts bottom right first */
  sides: Side[]
  wins: [number, number]
  round: number
  /** The field as it was at `start`, by the server's clock. Every screen rolls on from there by itself. */
  field?: Field
  start: number
  /** Counts the shots, and a new round too */
  run: number
  aims: [Aim | null, Aim | null]
  /** Who set a shot first, and had a point for it when this run began */
  first?: Who
  /** Of the last round; null is a draw */
  winner?: Who | null
}

/** One duel. Both aim, both shoot in the same moment, and whoever has the most when the fruit is gone wins the round. */
export class Duel {
  view: CropView
  private ids = 0
  /** The field as it is by now, and the steps it has done since `start` */
  private live?: Field
  private done = 0
  /** When this run settles enough for the next shot, and when it ends the round */
  private settled = 0
  private over = Infinity
  /** When the computer shoots for a side */
  private turn: [number, number] = [Infinity, Infinity]
  private early?: Who

  constructor(code: string, tv: boolean, solo: boolean, private random: () => number) {
    this.view = { code, phase: 'lobby', serial: 1, end: 0, paused: null, frozen: 0, solo, tv, shared: false, level: 1, people: [], sides: [], wins: [0, 0], round: 0, start: 0, run: 0, aims: [null, null] }
  }

  private person = (id: number) => this.view.people.find(person => person.id === id)
  private other(look?: string) {
    const free = ANIMALS.filter(({ id }) => id !== look && !this.view.people.some(person => person.look === id))
    return free[Math.floor(this.random() * free.length)]!.id
  }
  mine() {}
  /** A shot that comes in just when the clock moves on still counts. */
  wake = () => this.view.end
  has = (id: number) => !!this.person(id)
  add(name: string) {
    const { view } = this, spot = view.sides.findIndex(({ id }) => id === COMPUTER)
    if (view.solo ? view.people.length : view.people.length > 1) return 'full'
    if (view.phase !== 'lobby' && spot < 0) return 'full'
    const person = { id: this.ids++, name, online: true, look: this.other() }
    view.people.push(person)
    // Halfway through a game they take the computer's place.
    if (view.phase !== 'lobby') {
      view.sides[spot] = { id: person.id, name, look: person.look = view.sides[spot]!.look }
      this.turn[spot] = Infinity
      this.next()
    }
    return person.id
  }
  remove(id: number) {
    this.view.people = this.view.people.filter(person => person.id !== id)
  }
  leave(id: number) {
    const { view } = this, side = view.sides.findIndex(side => side.id === id)
    this.remove(id)
    if (view.phase === 'lobby' || side < 0) return
    view.sides[side] = { ...view.sides[side]!, id: COMPUTER, name: NAMES[view.level]! }
    this.ponder(side as Who, Date.now())
    this.next()
  }
  online(id: number, on: boolean) {
    const person = this.person(id), side = this.view.sides.findIndex(side => side.id === id)
    if (!person) return
    person.online = on
    if (side < 0) return
    this.turn[side] = on ? Infinity : Math.max(Date.now(), this.settled) + PATIENCE
    this.next()
  }

  private phase(phase: CropView['phase'], end: number) {
    Object.assign(this.view, { phase, end, serial: this.view.serial + 1 })
  }
  start(now: number) {
    const { view } = this, [one, two] = view.people
    if (!one) return
    const look = two?.look ?? this.other(one.look)
    view.sides = [
      // Side by side they go by their animals: one name and a "player two" says less.
      { id: one.id, name: view.shared ? animal(one.look).name : one.name, look: one.look },
      two ? { id: two.id, name: two.name, look } : view.shared ? { id: GUEST, name: animal(look).name, look } : { id: COMPUTER, name: NAMES[view.level]!, look }
    ]
    Object.assign(view, { wins: [0, 0], round: 0, field: undefined, winner: undefined })
    this.phase('ready', now + MEET)
  }
  private sow(now: number) {
    const { view } = this
    view.round++
    view.winner = undefined
    this.phase('play', 0)
    this.run(sow(Math.floor(this.random() * 2147483647)), undefined, now)
  }
  /** Begin from this field, and look ahead to what comes of it. */
  private run(field: Field, first: Who | undefined, start: number) {
    const { view } = this, ahead = copy(field)
    Object.assign(view, { field, first, start, run: view.run + 1, aims: [null, null] })
    this.live = copy(field)
    this.done = 0
    this.early = undefined
    this.over = Infinity
    let busy = 0
    for (let n = 1; n < 60 * RATE; n++) {
      step(ahead)
      if (ahead.last !== undefined) {
        this.over = start + n * 1000 / RATE
        break
      }
      const [one, two] = ahead.balls
      if (!calm(one) || !calm(two)) busy = n
      else if (still(ahead)) break
    }
    this.settled = start + (busy + 1) * 1000 / RATE
    for (const who of [0, 1] as const) this.ponder(who, start)
    this.next()
  }
  /** Decide when the computer shoots for a side, if it does. */
  private ponder(who: Who, now: number) {
    const { view } = this, side = view.sides[who]!, [least, most] = LEVELS[view.level]!.dawdle
    if (side.id === COMPUTER) this.turn[who] = Math.max(now, this.settled) + least + this.random() * (most - least)
    else this.turn[who] = this.person(side.id)?.online === false ? Math.max(now, this.settled) + PATIENCE : Infinity
  }
  /** What the clock has to wait for while a round is on */
  private next() {
    const { view } = this
    if (view.phase !== 'play') return
    const both = view.aims[0]?.set && view.aims[1]?.set, [one, two] = view.aims.map((aim, who) => aim?.set ? Infinity : this.turn[who]!)
    const soonest = Math.min(this.over, both ? this.settled : Infinity, one!, two!)
    view.end = soonest === Infinity ? 0 : soonest
  }

  private advance(now: number) {
    const goal = Math.floor((now - this.view.start) * RATE / 1000 + 0.001)
    for (; this.done < goal && this.live!.last === undefined; this.done++) step(this.live!)
  }
  private set(who: Who, [dx, dy]: readonly [number, number]) {
    this.view.aims[who] = { dx, dy, set: true }
    this.early ??= who
  }
  /** True when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null || now < view.end) return false
    if (view.phase === 'ready') return this.sow(now), true
    if (view.phase === 'round') {
      if (Math.max(...view.wins) < GOAL) this.sow(now)
      else this.phase('final', 0)
      return true
    }
    if (view.phase !== 'play') return false
    this.advance(now)
    const live = this.live!
    if (live.last !== undefined) {
      const [one, two] = live.balls.map(({ pile }) => pile.length) as [number, number]
      view.winner = one === two ? null : one > two ? 0 : 1
      if (view.winner !== null) view.wins[view.winner]++
      this.phase('round', now + RESULT)
      return true
    }
    for (const who of [0, 1] as const) {
      if (view.aims[who]?.set || now < this.turn[who]) continue
      const rival = view.aims[1 - who]
      this.set(who, think(live, who, rival?.set ? [rival.dx, rival.dy] : undefined, view.sides[who]!.id === COMPUTER ? view.level : 0, this.random))
    }
    this.shoot(now)
    this.next()
    return true
  }
  /** Both are set and slow enough: off they go. */
  private shoot(now: number) {
    const { view } = this, [one, two] = view.aims
    if (!one?.set || !two?.set || now < this.settled) return
    this.advance(now)
    const field = copy(this.live!)
    launch(field.balls[0], [one.dx, one.dy])
    launch(field.balls[1], [two.dx, two.dy])
    field.balls[this.early!]!.pile.push('grapes')
    this.run(field, this.early, now + LEAD)
  }

  pause(now: number, on: boolean) {
    const { view } = this
    if (on === (view.paused !== null)) return
    if (on) {
      view.paused = Math.max(0, view.end - now)
      view.frozen = now
      return
    }
    const gone = now - view.frozen
    view.paused = null
    view.start += gone
    if (view.end) view.end += gone
    this.settled += gone
    this.over += gone
    this.turn = this.turn.map(at => at + gone) as [number, number]
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, person = this.person(id)
    if (view.phase === 'lobby') {
      if (person && ANIMALS.some(({ id }) => id === data.look) && !view.people.some(({ look }) => look === data.look)) return person.look = data.look as string, true
      if (!leads) return false
      if (typeof data.level === 'number' && LEVELS[data.level]) return view.level = data.level, true
      if (typeof data.shared === 'boolean' && view.solo) return view.shared = data.shared, true
      if (data.start === true) return this.start(now), true
      return false
    }
    if (typeof data.pause === 'boolean' && (leads || person)) return this.pause(now, data.pause), true
    if (view.phase === 'final') {
      // Anybody may ask for a rematch, and one tap is enough.
      if (data.again === true) return this.start(now), true
      if (data.lobby === true && leads) return this.phase('lobby', 0), true
      return false
    }
    if (view.phase !== 'play' || view.paused !== null) return false
    const own = view.sides.findIndex(side => side.id === id)
    if (own < 0) return false
    const who = (view.shared && (data.who === 0 || data.who === 1) ? data.who : own) as Who
    if (view.aims[who]?.set) return false
    if (data.aim === null) return view.aims[who] = null, true
    const aim = data.aim ?? data.shoot
    if (!Array.isArray(aim) || aim.length !== 2 || !aim.every(n => Number.isInteger(n) && Math.abs(n) <= REACH)) return false
    const [dx, dy] = aim as [number, number]
    if (dx * dx + dy * dy < SHORTEST * SHORTEST) return false
    this.advance(now)
    const ball = this.live!.balls[who]
    // A little room, because a screen can be a few steps ahead
    if (!calm(ball) && ball.vx * ball.vx + ball.vy * ball.vy > CALM * CALM * 1.2) return false
    if (!data.shoot) return view.aims[who] = { dx, dy, set: false }, true
    this.set(who, [dx, dy])
    this.shoot(now)
    this.next()
    return true
  }
}
