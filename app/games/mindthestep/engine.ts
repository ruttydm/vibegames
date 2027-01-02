import { LEVELS, marksIn, peek, rig, scheme } from './bot'
import { filmOf } from './film'
import { ROOMS, scatter } from './house'
import { raid, readPlan, type Plan, type Result } from './raid'
import { ORDER, PEEKS, readTraps, type Kind, type Trap } from './traps'

export const COMPUTER = -2
/** Once one of the two is done, the other has this long. Until then there is no clock. */
export const NUDGE = 90000
/** Somebody who lost their connection keeps this long before the computer goes on for them. */
const PATIENCE = 20000

export type Side = 0 | 1
export interface Person { id: number; name: string; online: boolean }
/** How a raid went for whoever sent the burglars */
export type Tally = Omit<Result, 'cues'>
export interface StepView {
  code: string
  /** Both rig their own house, both plan a raid on the other one, and then everybody watches both raids */
  phase: 'lobby' | 'rig' | 'plan' | 'show' | 'final'
  serial: number
  end: number
  paused: number | null
  /** The server's clock when it was paused */
  frozen: number
  solo: boolean
  tv: boolean
  level: number
  people: Person[]
  sides: { id: number; name: string }[]
  /** Where the loot stands, the same in both houses */
  loot: number[]
  /** Who is done with this phase; during a raid, who wants to skip it */
  ready: [boolean, boolean]
  /** The raid that is on now, and nothing about the one after it */
  show?: { house: Side; traps: Trap[]; plan: Plan; start: number }
  /** By burglar, as soon as everybody saw it */
  tallies: [Tally | null, Tally | null]
}
/** What only one player knows */
export interface StepMine {
  side: Side
  traps: Trap[]
  plan: Plan
  /** About the other house: what was bought, the rooms you looked into and where something is in them */
  receipt?: Kind[]
  rooms: number[]
  marks: number[]
}
interface Secret { traps: Trap[]; plan: Plan; rooms: number[] }

const nowhere = (): Plan => [{ way: [], looks: [] }, { way: [], looks: [] }]
const secret = (): Secret => ({ traps: [], plan: nowhere(), rooms: [] })
const other = (side: Side) => 1 - side as Side

/** Who got the most, or who took the fewest bumps for it; nobody when that is the same as well */
export function winnerOf([one, two]: StepView['tallies']): Side | null {
  if (!one || !two) return null
  const ahead = one.worth - two.worth || two.bumps[0] + two.bumps[1] - one.bumps[0] - one.bumps[1]
  return ahead ? ahead > 0 ? 0 : 1 : null
}

/** One evening: two houses, two raids. */
export class Evening {
  view: StepView
  private ids = 0
  private secrets: [Secret, Secret] = [secret(), secret()]
  /** When the computer goes on for a side that lost its connection */
  private gone: [number, number] = [Infinity, Infinity]
  /** When the other one has had time enough */
  private due = Infinity

  constructor(code: string, tv: boolean, solo: boolean, private random: () => number) {
    this.view = { code, phase: 'lobby', serial: 1, end: 0, paused: null, frozen: 0, solo, tv, level: 1, people: [], sides: [], loot: [], ready: [false, false], tallies: [null, null] }
  }

  private person = (id: number) => this.view.people.find(person => person.id === id)
  private sideOf = (id: number) => ([0, 1] as const).find(side => this.view.sides[side]?.id === id)
  private busy = () => this.view.phase === 'rig' || this.view.phase === 'plan'
  wake = () => this.view.end
  has = (id: number) => !!this.person(id)
  mine(id: number): StepMine | undefined {
    const { phase } = this.view, side = this.sideOf(id)
    if (side === undefined || phase === 'lobby') return
    const { traps, plan, rooms } = this.secrets[side], house = this.secrets[other(side)].traps
    return {
      side, traps, plan, rooms, marks: rooms.flatMap(room => marksIn(house, room)).filter((at, i, all) => all.indexOf(at) === i).sort((a, b) => a - b),
      // Sorted, or the order would say something about where they are.
      receipt: phase === 'rig' ? undefined : house.map(({ kind }) => kind).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
    }
  }

  add(name: string) {
    const { view } = this, spot = view.sides.findIndex(({ id }) => id === COMPUTER)
    if (view.solo ? view.people.length : view.people.length > 1) return 'full'
    if (view.phase !== 'lobby' && spot < 0) return 'full'
    const person = { id: this.ids++, name, online: true }
    view.people.push(person)
    if (view.phase !== 'lobby') {
      // Halfway through an evening they take over from the computer, and may change what it did.
      view.sides[spot] = { id: person.id, name }
      if (this.busy()) view.ready[spot] = false
      this.next()
    }
    return person.id
  }
  remove(id: number) {
    this.view.people = this.view.people.filter(person => person.id !== id)
  }
  leave(id: number) {
    const { view } = this, side = this.sideOf(id)
    this.remove(id)
    if (view.phase === 'lobby' || side === undefined) return
    view.sides[side] = this.computer()
    this.gone[side] = Infinity
    if (this.busy() && !view.ready[side]) this.finish(side, Date.now())
  }
  online(id: number, on: boolean) {
    const person = this.person(id), side = this.sideOf(id)
    if (!person) return
    person.online = on
    if (side === undefined) return
    this.gone[side] = on ? Infinity : Date.now() + PATIENCE
    this.next()
  }
  private computer = () => ({ id: COMPUTER, name: LEVELS[this.view.level]!.name })

  private phase(phase: StepView['phase']) {
    Object.assign(this.view, { phase, end: 0, serial: this.view.serial + 1, ready: [false, false] })
    this.due = Infinity
  }
  private start(now: number) {
    const { view } = this, [one, two] = view.people
    if (!one) return
    view.sides = [{ id: one.id, name: one.name }, two ? { id: two.id, name: two.name } : this.computer()]
    Object.assign(view, { loot: scatter(this.random), show: undefined, tallies: [null, null] })
    this.secrets = [secret(), secret()]
    this.begin('rig', now)
  }
  /** Both get to work. The computer is done at once. */
  private begin(phase: 'rig' | 'plan', now: number) {
    this.phase(phase)
    for (const side of [0, 1] as const) if (this.view.sides[side]!.id === COMPUTER) this.finish(side, now)
  }
  /** Done, and whoever has nothing yet gets help from the computer. */
  private finish(side: Side, now: number) {
    const { view, random } = this, mine = this.secrets[side], { rigs, raids } = LEVELS[view.level]!
    if (view.phase === 'rig' && !mine.traps.length) mine.traps = rig(view.loot, rigs, random)
    if (view.phase === 'plan' && !mine.plan.some(({ way }) => way.length)) {
      if (!mine.rooms.length) mine.rooms = peek(view.loot, random)
      const house = this.secrets[other(side)].traps
      mine.plan = scheme({ receipt: house.map(({ kind }) => kind), rooms: mine.rooms, marks: mine.rooms.flatMap(room => marksIn(house, room)) }, view.loot, raids, random)
    }
    view.ready[side] = true
    if (view.ready.every(Boolean)) {
      if (view.phase === 'rig') this.begin('plan', now)
      else this.roll(0, now)
    } else {
      // Nobody has to hurry because the computer is quick.
      if (view.sides[side]!.id !== COMPUTER) this.due = now + NUDGE
      this.next()
    }
  }
  /** The film of one house */
  private roll(house: Side, now: number) {
    const { view } = this, { traps } = this.secrets[house], { plan } = this.secrets[other(house)], { cues } = raid(traps, plan, view.loot)
    this.phase('show')
    view.show = { house, traps, plan, start: now }
    view.end = now + filmOf(cues)
  }
  private next() {
    const { view } = this
    if (!this.busy()) return
    const soonest = Math.min(...([0, 1] as const).map(side => view.ready[side] ? Infinity : Math.min(this.gone[side], this.due)))
    view.end = soonest === Infinity ? 0 : soonest
  }
  private after(now: number) {
    const { view } = this, { house, traps, plan } = view.show!, { cues: _, ...tally } = raid(traps, plan, view.loot)
    view.tallies[other(house)] = tally
    if (house === 0) return this.roll(1, now)
    this.phase('final')
  }

  /** True when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null || now < view.end) return false
    if (view.phase === 'show') this.after(now)
    else if (this.busy()) {
      const late = ([0, 1] as const).filter(side => !view.ready[side] && now >= Math.min(this.gone[side], this.due))
      const { serial } = view
      // The first one may already move everybody on.
      for (const side of late) if (view.serial === serial && !view.ready[side]) this.finish(side, now)
    }
    return true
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
    if (view.end) view.end += gone
    if (view.show) view.show = { ...view.show, start: view.show.start + gone }
    this.due += gone
    this.gone = this.gone.map(at => at + gone) as [number, number]
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, person = this.person(id)
    if (view.phase === 'lobby') {
      if (!leads) return false
      if (typeof data.level === 'number' && LEVELS[data.level]) return view.level = data.level, true
      if (data.start === true) return this.start(now), true
      return false
    }
    if (typeof data.pause === 'boolean' && (leads || person)) return this.pause(now, data.pause), true
    if (view.phase === 'final') {
      if (data.again === true) return this.start(now), true
      if (data.lobby === true && leads) return this.phase('lobby'), true
      return false
    }
    const side = this.sideOf(id)
    if (side === undefined || view.paused !== null) return false
    if (view.phase === 'show') {
      if (data.skip !== true) return false
      view.ready[side] = true
      if (view.people.every(({ id, online }) => !online || view.ready[this.sideOf(id) ?? side])) this.after(now)
      return true
    }
    const mine = this.secrets[side]
    if (data.done === false && view.ready[side]) {
      view.ready[side] = false
      this.due = Infinity
      this.next()
      return true
    }
    if (view.ready[side]) return false
    if (view.phase === 'rig') {
      if (data.traps !== undefined) {
        const traps = readTraps(data.traps, view.loot)
        if (!traps) return false
        mine.traps = traps
      }
    } else {
      const { peek: room } = data
      if (typeof room === 'number') {
        if (!ROOMS[room] || mine.rooms.length >= PEEKS || mine.rooms.includes(room)) return false
        mine.rooms = [...mine.rooms, room]
        return true
      }
      if (data.plan !== undefined) {
        const plan = readPlan(data.plan)
        if (!plan) return false
        mine.plan = plan
      }
    }
    if (data.done === true && (view.phase === 'rig' ? mine.traps.length : mine.plan.some(({ way }) => way.length))) return this.finish(side, now), true
    // Only for whoever did it: a change of the traps is nobody else's business.
    return false
  }
}
