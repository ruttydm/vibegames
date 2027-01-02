/** The whole match. The server runs it, because both companies have secrets: what goes in `view` may be seen by everybody, `mine` only by one. */
import { Brain } from './bot'
import { bare, canScrap, crawlIn, fits, hasPlace, planOf, places, put, roomOf, settled, shapeOf, steps, touches, versionOf, without, WIDE, DEEP, type Floor } from './floor'
import { Burglar, Heist, type Ending, type Pulse } from './heist'
import { APPEAL, BEHIND, BUYOUT, CLEARS, COMPANIES, costOf, COURT, CRIMES, ENOUGH, FEATURES, FRESH, HABIT, HAND, HEIST, HOODS, LEANS, LENGTHS, LOOK_EVERY, MONTH, MULTIPLE, OPENS, PATENT, PAYS, PITCH, PITCH_AT, PRICE_LOCK, PRICES, QUARTER, ROBOTS, RUSH_BUGS, SEARCH, priced, quarterOf, START, WAGES, wants, WORTH, type Crime, type Feature } from './rules'
import { CUSTOMERS, news, type Line, type Why } from './words'

export const COMPUTER = -2
export type Who = 0 | 1
export const other = (who: Who) => (1 - who) as Who
const BOTH = [0, 1] as const
const BEAT = 100
const INTRO = 6000

export interface Person { id: number; name: string; online: boolean }
export interface Money { cash: number; /** A month */ income: number; /** City time when that was the cash */ since: number; /** What a buyer pays for the customers and the contracts */ worth: number; value: number }
export interface Contract { customer: string; pays: number; /** Paydays left */ left: number; /** Sold, but not there yet */ promised: Feature[]; due: number }
export interface Side {
  id: number; name: string; company: string
  features: Partial<Record<Feature, 1 | 2>>
  price: number; locked: number
  /** Nothing in the last month: then only the owner knows */
  money?: Money
  contracts: Contract[]
  patent?: { feature: Feature; until: number }
  /** Every neighbourhood likes them a little more all year */
  help: boolean
  ready: boolean
}
export interface Folk { hood: number; lean: number; at: -1 | Who; since: number; why?: Why }
export interface Offer { features: Feature[]; price: number; right: number }
export interface PitchView { step: 'meet' | 'offer' | 'show' | 'signed'; customer: number; hint: Feature; round: number; rounds: [Offer, Offer][]; sent: [boolean, boolean]; winner?: Who; answer?: Feature[] }
export interface Tape { rooms: number[][]; bugs: number[]; trail: [number, number][]; prints: [number, number][]; caught: boolean }
export interface Case { by: Who; crime: Crime; outcome?: 'settled' | 'real' | 'empty'; paid?: number; tape?: Tape; month?: number }
export interface CourtView { step: 'file' | 'answer' | 'verdict' | 'calm' | 'offer' | 'reply'; cases: Case[]; at: number; sent: [boolean, boolean]; price?: number; leader?: Who }
export interface Score { stolen: number; caught: number; won: number; bluffs: number; robots: number; signed: number }
export interface SueView {
  code: string; phase: 'lobby' | 'month' | 'pitch' | 'court' | 'final'; serial: number; end: number; paused: number | null
  solo: boolean; tv: boolean; level: number; quarters: number
  people: Person[]; sides: Side[]
  month: number
  /** The server's clock when the city's was at 0, and the city's clock while it stands still */
  zero: number; frozen?: number
  folk: Folk[]
  news: (Line & { n: number })[]
  robots: { by: Who; hood: number; left: number; lands: number; until: number; state: 'coming' | 'there' | 'bounced' }[]
  /** Somebody is inside this company, and the alarm went off */
  alarms: [boolean, boolean]
  pitch?: PitchView
  court?: CourtView
  /** Whoever refused to sell has until the next quarter's end */
  warned?: Who
  result?: { winner: Who; why: 'year' | 'sold' | 'refused'; money: [Money, Money]; stats: [Score, Score] }
}
export interface Evidence { crime: Crime; month: number; quarter: number; tape?: Tape }
export interface Deed { crime: Crime; month: number; note: string; quarter: number }
export interface Visit { /** Names are secret until you stood in the room */ known: (Feature | null)[]; rooms: number[][]; bugs: number[]; hole?: number; guards: number; copied: Feature[]; start: number }
export interface Mine {
  money: Money
  floor: Floor
  hand?: { feature: Feature; until: number; rush: boolean; copied: boolean }
  built: number; cleared: number; moved: boolean
  copies: Feature[]
  heistFrom: number; robotsFrom: number
  /** Bugs at the rival's that you could climb through. Their customers complain about them in public. */
  holes: number
  evidence: { crime: Crime; month: number }[]
  deeds: Deed[]
  tracks?: { prints: [number, number][]; until: number }
  /** You are in their office */
  visit?: Visit
  /** Somebody is in yours */
  guest?: Visit
  /** What came of your last visit, until the next one */
  report?: { ending: Ending; got: Feature[]; sold: number; prints: number; n: number }
  offer?: { features: Feature[]; price: number }
  sued?: Crime | null
  /** They settled, and there was nothing in your folder */
  lied?: boolean
}
export interface Pulses { out?: Pulse; home?: Pulse }
interface Firm {
  cash: number; since: number; /** Paid and earned in the dark this month. The city doesn't see that in your bank until payday. */ secret: number; floor: Floor; hand?: NonNullable<Mine['hand']>; built: number; cleared: number; moved: boolean; copies: Feature[]
  heistAt: number; robotsAt: number; evidence: Evidence[]; deeds: Deed[]; tracks?: { prints: [number, number][]; until: number; tape: Tape }; report?: Mine['report']
  heist?: { run: Heist; next: number; heard: number; known: Set<number>; bot?: Burglar; start: number }
  staff?: number
  offer?: { features: Feature[]; price: number }; sued?: Crime | null; lied?: boolean; score: Score; brain?: Brain; think: number
}

const shuffled = <T,>(list: readonly T[], random: () => number) => {
  const all = [...list]
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[all[i], all[j]] = [all[j]!, all[i]!]
  }
  return all
}
const isFeature = (value: unknown): value is Feature => FEATURES.includes(value as Feature)
export const dreamPairs = HOODS.map(({ pair }) => pair)

export class Startups {
  view: SueView
  firms: [Firm, Firm]
  /** The city's clock. It stands still in a pitch and in court. */
  city = 0
  /** When the city stands still the next time: for a pitch, or at the end of the month */
  stop = MONTH
  private ids = 0
  private lines = 0
  private looks: number[] = []
  private answer: Feature[] = []
  private customers: number[] = []
  /** Something changed that isn't a burglar's step */
  private fresh = true
  private stepped = false

  constructor(code: string, tv: boolean, solo: boolean, readonly random: () => number) {
    this.view = { code, phase: 'lobby', serial: 1, end: 0, paused: null, solo, tv, level: 1, quarters: 4, people: [], sides: [], month: 1, zero: 0, folk: [], news: [], robots: [], alarms: [false, false] }
    this.firms = [this.firm(), this.firm()]
  }
  private firm = (): Firm => ({ cash: START, since: 0, secret: 0, floor: bare(), built: 0, cleared: 0, moved: false, copies: [], heistAt: -9, robotsAt: -9, evidence: [], deeds: [], score: { stolen: 0, caught: 0, won: 0, bluffs: 0, robots: 0, signed: 0 }, think: 0 })

  // ---- People
  get months() {
    return this.view.quarters * QUARTER
  }
  get quarter() {
    return quarterOf(this.view.month)
  }
  sideOf(id: number): Who | undefined {
    const side = this.view.sides.findIndex(side => side.id === id)
    return side < 0 ? undefined : side as Who
  }
  has = (id: number) => this.view.people.some(person => person.id === id)
  add(name: string) {
    const { view } = this, spot = view.sides.findIndex(({ id }) => id === COMPUTER)
    this.fresh = true
    if (view.solo ? view.people.length : view.people.length > 1) return 'full'
    if (view.phase !== 'lobby' && spot < 0) return 'full'
    const person = { id: this.ids++, name, online: true }
    view.people.push(person)
    if (view.phase !== 'lobby') {
      Object.assign(view.sides[spot]!, { id: person.id, name })
      this.back(spot as Who)
    }
    return person.id
  }
  remove(id: number) {
    this.fresh = true
    this.view.people = this.view.people.filter(person => person.id !== id)
  }
  leave(id: number, now = Date.now()) {
    const side = this.sideOf(id)
    this.remove(id)
    if (this.view.phase === 'lobby' || side === undefined) return
    Object.assign(this.view.sides[side]!, { id: COMPUTER, name: 'The computer' })
    this.hire(side, now)
  }
  online(id: number, on: boolean, now: number) {
    const person = this.view.people.find(person => person.id === id), side = this.sideOf(id)
    this.fresh = true
    if (!person) return
    person.online = on
    if (side === undefined || this.view.phase === 'final') return
    // Somebody keeps the shop open while they are gone.
    if (on) this.back(side)
    else this.hire(side, now, 8000)
  }
  private back(side: Who) {
    const firm = this.firms[side]
    firm.brain = undefined
    if (firm.heist) firm.heist.bot = undefined
  }
  private hire(side: Who, now: number, wait = 1500) {
    const firm = this.firms[side]
    firm.brain = new Brain(this, side, this.view.level, this.random)
    // The city's clock stands still in a meeting and in court, so there it is the server's.
    firm.think = (this.view.phase === 'month' ? this.city : now) + wait
    if (firm.heist) firm.heist.bot ??= new Burglar(firm.heist.run, 0, 0.6, this.random)
  }
  pause(now: number, on: boolean) {
    const { view } = this
    if (on === (view.paused !== null) || ['lobby', 'final'].includes(view.phase)) return
    this.fresh = true
    if (on) {
      if (view.phase === 'month') this.run(Math.min(now - view.zero, this.stop))
      view.paused = Math.max(0, view.end - now)
      // Before the city opens its clock is below zero.
      if (view.phase === 'month') view.frozen = Math.min(now - view.zero, this.city)
    } else {
      view.end = now + view.paused!
      view.paused = null
      if (view.phase !== 'month') for (const firm of this.firms) firm.think &&= Math.max(firm.think, now + 1500)
      if (view.phase === 'month') {
        view.zero = now - view.frozen!
        view.frozen = undefined
      }
    }
  }

  // ---- What they see
  private moneyOf(who: Who): Money {
    const { cash, since } = this.firms[who], worth = this.worth(who)
    return { cash, income: this.income(who), since, worth, value: worth + cash }
  }
  /** What the company is worth at this very moment */
  value(who: Who) {
    return this.cashNow(who) + this.worth(who)
  }
  cashNow(who: Who) {
    const { cash, since } = this.firms[who]
    return cash + this.income(who) * (this.city - since) / MONTH
  }
  private visit({ run, known, start }: NonNullable<Firm['heist']>, all: boolean): Visit {
    const { rooms, bugs } = run.floor
    return { rooms: rooms.map(({ cells }) => cells), bugs, known: rooms.map(({ feature }, i) => all || known.has(i) ? feature : null), hole: run.hole, guards: run.guards.length, copied: run.copied, start }
  }
  mine(id: number): Mine | undefined {
    const who = this.sideOf(id)
    if (who === undefined) return
    const firm = this.firms[who], rival = this.firms[other(who)], guest = rival.heist?.run.alarm ? rival.heist : undefined
    return {
      money: this.moneyOf(who), floor: firm.floor, hand: firm.hand, built: firm.built, cleared: firm.cleared, moved: firm.moved, copies: firm.copies,
      heistFrom: firm.heistAt + HEIST.every, robotsFrom: firm.robotsAt + ROBOTS.every, holes: this.holes(other(who)).length,
      evidence: firm.evidence.map(({ crime, month }) => ({ crime, month })), deeds: firm.deeds, tracks: firm.tracks && { prints: firm.tracks.prints, until: firm.tracks.until },
      visit: firm.heist && this.visit(firm.heist, false), guest: guest && this.visit(guest, true), report: firm.report, offer: firm.offer, sued: firm.sued, lied: firm.lied
    }
  }
  /** Only a burglar moved since the last time: then a small message will do. */
  small() {
    const small = !this.fresh
    this.fresh = false
    return small
  }
  motion(id: number): Pulses | undefined {
    const who = this.sideOf(id)
    if (who === undefined) return
    const own = this.firms[who].heist?.run, rival = this.firms[other(who)].heist?.run, home = rival?.alarm ? rival : undefined
    if (own || home) return { out: own?.pulse(), home: home?.pulse() }
  }
  private tell(text: string, kind: Line['kind'] = 'city', side?: Who) {
    this.view.news = [...this.view.news.slice(-5), { text, kind, side, n: ++this.lines }]
  }
  private show() {
    for (const who of BOTH) {
      const money = this.moneyOf(who), { secret } = this.firms[who]
      this.view.sides[who]!.money = this.view.month === this.months ? undefined : { ...money, cash: money.cash + secret, value: money.value + secret }
    }
    this.fresh = true
  }

  // ---- The city
  isDown(who: Who, hood: number) {
    return this.view.robots.some(robots => robots.state === 'there' && robots.by !== who && robots.hood === hood)
  }
  private appeal(hood: number, who: Who) {
    const { features, price, help } = this.view.sides[who]!, { floor } = this.firms[who], { pair: [a, b], price: cares } = HOODS[hood]!
    const has = FEATURES.filter(feature => features[feature] && wants(hood, feature))
    return {
      has, better: has.filter(feature => features[feature] === 2), pair: touches(floor, a, b),
      price: cares * (1 - price), bugs: floor.bugs.length >= APPEAL.buggy ? APPEAL.bugs : 0, down: this.isDown(who, hood) ? APPEAL.down : 0,
      help: help || this.value(who) < BEHIND * this.value(other(who)) ? APPEAL.underdog : 0
    }
  }
  /** How much a neighbourhood likes a company, before anybody's own taste */
  liking(hood: number, who: Who) {
    const { has, better, pair, price, bugs, down, help } = this.appeal(hood, who)
    // Nobody pays for an empty office, however cheap it is.
    return !has.length ? -9 : has.length * APPEAL.feature + better.length * APPEAL.better + (pair ? APPEAL.pair : 0) + price + bugs + down + help
  }
  private look(i: number) {
    const one = this.view.folk[i]!, score = BOTH.map(who => this.liking(one.hood, who) + (who ? -one.lean : one.lean) + (one.at === who ? HABIT : 0))
    const best = score[0] === score[1] ? one.at === -1 ? (i % 2) as Who : one.at : score[0]! > score[1]! ? 0 : 1, to = score[best]! >= ENOUGH ? best : -1
    this.looks[i] = this.city + LOOK_EVERY * (0.85 + this.random() * 0.3)
    if (to === one.at) return
    this.settleCash()
    one.why = this.reason(one.hood, one.at, to)
    one.at = to
    one.since = this.city
    this.show()
  }
  private reason(hood: number, from: -1 | Who, to: -1 | Who): Why {
    if (to === -1) {
      const old = this.appeal(hood, from as Who)
      return { kind: old.down ? 'down' : old.price < 0 ? 'dear' : old.bugs ? 'bugs' : 'nothing' }
    }
    const now = this.appeal(hood, to), old = from === -1 ? undefined : this.appeal(hood, from), { pair: [a, b] } = HOODS[hood]!
    if (old?.down) return { kind: 'down' }
    const fresh = now.has.find(feature => !old?.has.includes(feature)), better = now.better.find(feature => !old?.better.includes(feature))
    if (old && now.price - old.price >= 2) return { kind: 'cheaper' }
    if (now.pair && !old?.pair && this.random() < 0.5) return { kind: 'pair', feature: a, other: b }
    if (better && (!fresh || this.random() < 0.5)) return { kind: 'better', feature: better }
    if (fresh) return { kind: 'has', feature: fresh }
    return { kind: old && now.price > old.price ? 'cheaper' : old?.bugs ? 'bugs' : 'nicer' }
  }
  /** Something changed: let these neighbourhoods look again soon, one after the other. */
  private stir(hoods: readonly number[], within: number) {
    this.view.folk.forEach(({ hood }, i) => {
      if (hoods.includes(hood)) this.looks[i] = Math.min(this.looks[i]!, this.city + 400 + this.random() * within)
    })
  }

  // ---- Money
  income(who: Who) {
    const side = this.view.sides[who]!, rival = this.view.sides[other(who)]!
    return this.fans(who) + side.contracts.reduce((sum, { pays }) => sum + pays * WORTH[this.quarter - 1]!, 0) + this.royalty(side, rival) - this.royalty(rival, side)
  }
  /** What the customers in the city pay together */
  private fans(who: Who) {
    return this.view.folk.filter(({ at }) => at === who).length * PAYS * WORTH[this.quarter - 1]! * PRICES[this.view.sides[who]!.price]!.times
  }
  private royalty = ({ patent }: Side, { features }: Side) => patent && patent.until >= this.view.month && features[patent.feature] ? PATENT.fee : 0
  /** Customers count for half a year. A contract counts for the months it has left, and for nothing while something in it is only a promise. */
  private worth(who: Who) {
    const side = this.view.sides[who]!, rival = this.view.sides[other(who)]!, left = ({ patent }: Side) => patent ? patent.until - this.view.month + 1 : 0
    return this.fans(who) * MULTIPLE + side.contracts.reduce((sum, { pays, left, promised }) => sum + (promised.length ? 0 : pays * WORTH[this.quarter - 1]! * left), 0) + this.royalty(side, rival) * left(side) - this.royalty(rival, side) * left(rival)
  }
  /** Put what came in until now in the bank, before the income changes. */
  private settleCash() {
    for (const who of BOTH) {
      const firm = this.firms[who]
      firm.cash = Math.max(0, this.cashNow(who))
      firm.since = this.city
    }
  }
  private pay(who: Who, amount: number, secret = false) {
    this.settleCash()
    const firm = this.firms[who], paid = Math.min(firm.cash, amount)
    firm.cash -= paid
    if (secret) firm.secret += paid
    this.show()
    return paid
  }

  // ---- The year
  private phase(phase: SueView['phase'], end: number) {
    Object.assign(this.view, { phase, end, serial: this.view.serial + 1 })
    this.fresh = true
  }
  start(now: number) {
    const { view } = this, [one, two] = view.people
    if (!one) return
    const helped = view.sides.map(({ help }) => help), names = shuffled(COMPANIES, this.random), known = view.sides.map(({ company }) => company).filter(Boolean)
    const side = (id: number, name: string, i: number): Side => ({ id, name, company: view.sides[i]?.company || names.find(name => !known.includes(name) && name !== names[1 - i])!, features: {}, price: 1, locked: 0, contracts: [], help: helped[i] ?? false, ready: false })
    view.sides = [side(one.id, one.name, 0), two ? side(two.id, two.name, 1) : side(COMPUTER, 'The computer', 1)]
    this.firms = [this.firm(), this.firm()]
    this.city = 0
    this.stop = MONTH
    Object.assign(view, { month: 1, news: [], robots: [], alarms: [false, false], pitch: undefined, court: undefined, warned: undefined, result: undefined, zero: now + INTRO, frozen: undefined })
    view.folk = HOODS.flatMap((_, hood) => LEANS.map(lean => ({ hood, lean, at: -1 as const, since: -1 })))
    this.looks = view.folk.map(() => this.random() * LOOK_EVERY)
    this.customers = shuffled(CUSTOMERS.map((_, i) => i), this.random)
    this.tell(news.opening(view.sides[0]!.company, view.sides[1]!.company))
    this.show()
    this.phase('month', view.zero + MONTH)
    // The computer plays for an empty chair, and for somebody who isn't back yet.
    for (const i of BOTH) if (!view.people[i]?.online) this.hire(i, now)
  }
  private freeze() {
    this.view.frozen = this.city
  }
  private thaw(now: number) {
    this.view.frozen = undefined
    this.view.zero = now - this.city
    this.phase('month', this.view.zero + this.view.month * MONTH)
  }
  /** The next thing that happens by itself */
  private next() {
    let at = this.stop
    for (const firm of this.firms) at = Math.min(at, firm.hand?.until ?? Infinity, firm.tracks?.until ?? Infinity, firm.heist?.next ?? Infinity, firm.staff ?? Infinity, firm.brain ? firm.think : Infinity)
    for (const look of this.looks) at = Math.min(at, look)
    for (const { state, lands, until } of this.view.robots) at = Math.min(at, state === 'coming' ? lands : until)
    return at
  }
  /** Nobody has anything left to do, and nothing is on its way: on to the next thing. */
  private skip(now: number) {
    const { view } = this
    if (!view.sides.some(({ ready }) => ready) || !BOTH.every(who => view.sides[who]!.ready || this.firms[who].brain)) return
    if (view.robots.length || this.firms.some(({ heist, staff, hand }) => heist || hand || staff !== undefined)) return
    this.run(this.stop - 1, true)
    view.zero = now - this.city
    view.end = view.zero + view.month * MONTH
    this.fresh = true
  }
  /** Let the city live until this moment. In a hurry it waits as soon as somebody is up to something. */
  private run(to: number, hurry = false) {
    for (let guard = 0; guard < 5000; guard++) {
      const at = this.next()
      if (at > to) break
      this.city = Math.max(this.city, at)
      if (this.city >= this.stop) return
      this.looks.forEach((look, i) => look <= this.city && this.look(i))
      for (const who of BOTH) {
        const firm = this.firms[who]
        if (firm.hand && firm.hand.until <= this.city) this.staffPlaces(who)
        if (firm.tracks && firm.tracks.until <= this.city) this.staffSearches(who)
        if (firm.staff !== undefined && firm.staff <= this.city) this.staffSteals(who)
        if (firm.heist && firm.heist.next <= this.city) this.sneak(who)
        if (firm.brain && firm.think <= this.city) firm.think = this.city + firm.brain.month()
      }
      if (hurry && (this.view.robots.length || this.firms.some(({ heist, staff }) => heist || staff !== undefined))) return
      for (const robots of [...this.view.robots]) if ((robots.state === 'coming' ? robots.lands : robots.until) <= this.city) this.march(robots)
    }
    this.city = Math.max(this.city, to)
  }

  tick(now: number) {
    const { view } = this
    if (view.paused !== null || view.phase === 'lobby' || view.phase === 'final') return false
    if (view.phase === 'month') {
      this.stepped = false
      this.run(Math.min(now - view.zero, this.stop))
      if (this.fresh && this.city < this.stop - 1) this.skip(now)
      if (this.city >= this.stop) {
        // Nobody is dragged out of an office: a visit ends before the city stops.
        for (const who of BOTH) this.flush(who)
        if (this.stop < view.month * MONTH) this.meet(now)
        else this.payday(now)
      }
      return this.fresh || this.stepped
    }
    let changed = false
    const { serial } = view
    for (const who of BOTH) {
      const firm = this.firms[who]
      if (!firm.brain || !firm.think || firm.think > now) continue
      firm.think = 0
      if (view.phase === 'pitch' ? firm.brain.pitch(now) : firm.brain.court(now)) changed = true
      // That may have moved everybody on already.
      if (view.serial !== serial) return true
    }
    if (view.phase === 'pitch' && view.pitch!.step === 'offer' && view.pitch!.sent.every(Boolean)) view.end = Math.min(view.end, now)
    if (now < view.end) return changed
    if (view.phase === 'pitch') this.pitchOn(now)
    else this.courtOn(now)
    return true
  }
  wake() {
    const { view } = this
    if (view.phase === 'month') return Math.min(view.end, view.zero + this.next())
    return Math.min(view.end, ...this.firms.map(({ brain, think }) => brain && think > 0 ? think : Infinity))
  }

  private payday(now: number) {
    const { view } = this
    // Before the books close, everybody makes up their mind: a price from the last minute counts like any other.
    if (view.month >= this.months) view.folk.forEach((_, i) => this.look(i))
    this.settleCash()
    for (const who of BOTH) {
      const firm = this.firms[who], side = view.sides[who]!, due = this.wages(who)
      if (firm.cash < due) {
        this.bugs(who, 1)
        this.tell(news.broke(side.company), 'bad', who)
      }
      firm.cash = Math.max(0, firm.cash - due)
      for (const contract of side.contracts) {
        contract.left--
        if (contract.promised.length && view.month >= contract.due) {
          contract.left = 0
          this.tell(news.broken(side.company, contract.customer), 'dirty', who)
          this.found(other(who), 'promise')
          firm.deeds.push({ crime: 'promise', month: view.month, quarter: this.quarter, note: `${contract.customer} told everybody` })
        }
      }
      side.contracts = side.contracts.filter(({ left }) => left > 0)
      Object.assign(firm, { built: 0, cleared: 0, moved: false, secret: 0 })
      side.ready = false
    }
    if (view.month % QUARTER === 0) return this.session(now)
    this.turn(now)
  }
  private turn(now: number) {
    const { view } = this
    view.month++
    this.stop = view.month % 2 ? view.month * MONTH : (view.month - 1) * MONTH + PITCH_AT
    for (const firm of this.firms) {
      firm.evidence = firm.evidence.filter(({ quarter }) => quarter >= this.quarter - FRESH)
      firm.deeds = firm.deeds.filter(({ quarter }) => quarter >= this.quarter - FRESH)
      if (firm.brain) firm.think = this.city + 800
    }
    for (const side of view.sides) if (side.patent && side.patent.until < view.month) side.patent = undefined
    this.tell(news.month(view.month))
    this.show()
    this.thaw(now)
  }

  // ---- Building
  price = (amount: number) => priced(amount, this.quarter)
  wages(who: Who) {
    return this.price(WAGES.office + WAGES.room * this.firms[who].floor.rooms.reduce((sum, { version }) => sum + version, 0))
  }
  cost(who: Who, feature: Feature) {
    const { built, copies } = this.firms[who]
    return costOf(this.view.month, built, copies.includes(feature))
  }
  private ship(who: Who, cells: number[], feature: Feature, copied: boolean) {
    const firm = this.firms[who], { view } = this, side = view.sides[who]!, rival = view.sides[other(who)]!
    this.settleCash()
    const had = versionOf(firm.floor, feature)
    firm.floor = put(firm.floor, feature, cells, copied)
    side.features = { ...side.features, [feature]: had ? 2 : 1 }
    firm.hand = undefined
    this.tell(had ? news.better(side.company, feature) : news.ships(side.company, feature), 'good', who)
    for (const contract of side.contracts) if (contract.promised.includes(feature)) {
      contract.promised = contract.promised.filter(name => name !== feature)
      if (!contract.promised.length) this.tell(news.kept(side.company), 'good', who)
    }
    if (copied && rival.patent?.feature === feature) {
      this.found(other(who), 'patent')
      firm.deeds.push({ crime: 'patent', month: view.month, quarter: this.quarter, note: 'Your copy has their name in it' })
    }
    this.stir(HOODS.flatMap((_, i) => wants(i, feature) ? [i] : []), 9000)
    this.show()
  }
  private bugs(who: Who, count: number) {
    const firm = this.firms[who]
    for (let i = 0; i < count; i++) {
      const cell = crawlIn(firm.floor, this.random)
      if (cell !== undefined) firm.floor = settled({ ...firm.floor, bugs: [...firm.floor.bugs, cell] })
    }
    this.fresh = true
  }
  private staffPlaces(who: Who) {
    const firm = this.firms[who], { feature, copied } = firm.hand!, all = places(firm.floor, feature, dreamPairs, this.random), spot = all[Math.floor(this.random() * Math.min(all.length, 8))]
    if (!spot) {
      firm.hand = undefined
      this.fresh = true
      return
    }
    this.ship(who, spot.cells, feature, copied)
    this.bugs(who, 1)
  }

  // ---- Breaking in
  /** Why you can't go now, or nothing */
  blocked(who: Who): string | undefined {
    const { view } = this, firm = this.firms[who]
    if (view.month < OPENS.heist) return 'Opens in March'
    if (firm.heist || firm.staff !== undefined) return 'Somebody is on the way'
    if (view.month < firm.heistAt + HEIST.every) return 'Lie low for a month'
    if (!this.firms[other(who)].floor.rooms.length) return 'They have nothing worth taking'
    if (this.stop - this.city < 40000) return 'Not enough time now'
    if (this.cashNow(who) < this.price(HEIST.cost)) return 'You can’t afford it'
  }
  private holes(who: Who) {
    const { floor } = this.firms[who], { far } = planOf(floor)
    return floor.bugs.filter(bug => far[bug]! < Infinity)
  }
  private flush(who: Who) {
    const { heist, staff } = this.firms[who]
    if (heist) {
      heist.run.ending ??= heist.run.alarm ? 'caught' : 'late'
      this.over(who)
    }
    if (staff !== undefined) this.staffSteals(who)
  }
  private sneak(who: Who) {
    const firm = this.firms[who], heist = firm.heist!, { run } = heist, before = run.alarm, copied = run.copied.length, victim = other(who)
    if (heist.bot) {
      heist.bot.step(BEAT / 1000)
      heist.heard = this.city
    } else if (this.city - heist.heard > 250) run.thief.run = false
    run.step(BEAT / 1000)
    heist.next += BEAT
    this.stepped = true
    const { thief, office } = run, room = office.plan.owner[Math.min(DEEP - 1, Math.max(0, Math.floor(thief.y / 3))) * WIDE + Math.min(WIDE - 1, Math.max(0, Math.floor(thief.x / 3)))]!
    if (room >= 0 && !heist.known.has(room)) {
      heist.known.add(room)
      this.fresh = true
    }
    if (run.copied.length !== copied) this.fresh = true
    if (run.alarm && !before) {
      this.view.alarms[victim] = true
      this.tell(news.alarm(this.view.sides[victim]!.company), 'dirty', victim)
      this.fresh = true
    }
    if (run.ending) this.over(who)
  }
  /** Back outside, one way or the other */
  private over(who: Who) {
    const firm = this.firms[who], { run } = firm.heist!, ending = run.ending!, got = ending === 'out' ? run.copied : []
    firm.heist = undefined
    this.view.alarms[other(who)] = false
    this.loot(who, got, ending, run.prints, { rooms: run.floor.rooms.map(({ cells }) => cells), bugs: run.floor.bugs, trail: run.trail, prints: run.prints, caught: ending !== 'out' }, run.alarm)
  }
  private loot(who: Who, got: Feature[], ending: Ending, prints: [number, number][], tape: Tape, alarm: boolean) {
    const { view } = this, firm = this.firms[who], victim = other(who), rival = this.firms[victim], company = view.sides[victim]!.company
    let sold = 0
    for (const feature of got) {
      if (versionOf(firm.floor, feature) < versionOf(rival.floor, feature) && !firm.copies.includes(feature)) firm.copies.push(feature)
      else sold += this.price(HEIST.sell)
    }
    if (got.length) firm.score.stolen++
    if (sold) {
      this.settleCash()
      firm.cash += sold
      firm.secret -= sold
    }
    firm.report = { ending, got, sold, prints: prints.length, n: (firm.report?.n ?? 0) + 1 }
    const note = ending !== 'out' ? 'They caught you inside' : prints.length ? `You left ${prints.length} ${prints.length > 1 ? 'footprints' : 'footprint'}` : 'You left nothing behind'
    firm.deeds.push({ crime: 'burglary', month: view.month, quarter: this.quarter, note })
    if (ending !== 'out') {
      firm.score.caught++
      this.found(victim, 'burglary', tape)
      this.tell(news.caught(view.sides[who]!.company, company), 'dirty', who)
    } else {
      if (prints.length) rival.tracks = { prints, until: Math.min(this.city + SEARCH, view.month * MONTH - 1), tape }
      if (alarm) this.tell(news.escaped(company), 'dirty', victim)
    }
    this.show()
  }
  private staffSteals(who: Who) {
    const firm = this.firms[who], rival = this.firms[other(who)], rooms = rival.floor.rooms.filter(({ feature }) => versionOf(firm.floor, feature) < versionOf(rival.floor, feature)), luck = this.random() < HEIST.staff
    firm.staff = undefined
    const room = luck && rival.floor.rooms.length ? (rooms.length ? rooms : rival.floor.rooms)[Math.floor(this.random() * (rooms.length || rival.floor.rooms.length))] : undefined
    const print = this.random() < HEIST.print && room ? [[(room.cells[0]! % WIDE + 0.5) * 3, (Math.floor(room.cells[0]! / WIDE) + 0.5) * 3] as [number, number]] : []
    this.loot(who, room ? [room.feature] : [], 'out', print, { rooms: rival.floor.rooms.map(({ cells }) => cells), bugs: rival.floor.bugs, trail: [], prints: print, caught: false }, false)
  }
  private found(who: Who, crime: Crime, tape?: Tape) {
    this.firms[who].evidence.push({ crime, month: this.view.month, quarter: this.quarter, tape })
    this.fresh = true
  }
  private staffSearches(who: Who) {
    const firm = this.firms[who], { prints, tape } = firm.tracks!
    firm.tracks = undefined
    this.fresh = true
    if (prints.some(() => this.random() < 0.5)) this.found(who, 'burglary', tape)
  }

  // ---- Robots
  /** Where the rival has the most customers */
  busiest(who: Who) {
    const count = HOODS.map((_, hood) => this.view.folk.filter(one => one.hood === hood && one.at === who).length)
    return count.indexOf(Math.max(...count))
  }
  private march(robots: SueView['robots'][number]) {
    const { view } = this, victim = other(robots.by)
    this.fresh = true
    if (robots.state !== 'coming') {
      view.robots = view.robots.filter(other => other !== robots)
      this.stir([robots.hood], 8000)
      return
    }
    // They wait until you are out of somebody else's office.
    if (this.firms[victim].heist) {
      robots.lands = this.city + 400
      return
    }
    Object.assign(robots, { state: 'there', until: this.city + ROBOTS.lasts })
    this.tell(news.down(view.sides[victim]!.company, robots.hood), 'bad', victim)
    this.stir([robots.hood], 12000)
  }

  // ---- The pitch
  private meet(now: number) {
    const { view } = this
    this.settleCash()
    this.freeze()
    this.answer = shuffled(FEATURES, this.random).slice(0, 3)
    view.pitch = { step: 'meet', customer: this.customers[(view.month / 2 - 1) % this.customers.length]!, hint: this.answer[0]!, round: 1, rounds: [], sent: [false, false] }
    this.stop = view.month * MONTH
    for (const who of BOTH) {
      this.firms[who].offer = undefined
      view.sides[who]!.ready = false
    }
    this.show()
    this.phase('pitch', now + PITCH.meet)
  }
  private ask(now: number) {
    const { view } = this
    view.pitch!.step = 'offer'
    view.pitch!.sent = [false, false]
    for (const firm of this.firms) {
      firm.offer = undefined
      if (firm.brain) firm.think = now + 2500 + this.random() * 7000
    }
    this.phase('pitch', now + PITCH.offer)
  }
  /** What is still possible after everything that was on the table */
  possible() {
    const all: Feature[][] = [], { rounds, hint } = this.view.pitch!
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) all.push([FEATURES[a]!, FEATURES[b]!, FEATURES[c]!])
    return all.filter(three => three.includes(hint) && rounds.flat().every(({ features, right }) => features.filter(feature => three.includes(feature)).length === right))
  }
  private pitchOn(now: number) {
    const { view } = this, pitch = view.pitch!
    if (pitch.step === 'meet') return this.ask(now)
    if (pitch.step === 'offer') {
      const offers = BOTH.map((who) => {
        // Nobody said anything? Then the staff do: only what you have, at a normal price.
        const firm = this.firms[who], own = FEATURES.filter(feature => view.sides[who]!.features[feature] && feature !== pitch.hint), { features, price } = firm.offer ?? { features: [pitch.hint, ...own, ...FEATURES.filter(feature => feature !== pitch.hint && !own.includes(feature))].slice(0, 3), price: 1 }
        return { features, price, right: features.filter(feature => this.answer.includes(feature)).length }
      }) as [Offer, Offer]
      pitch.rounds.push(offers)
      const [one, two] = offers, last = pitch.round === PITCH.rounds, done = one.right === 3 || two.right === 3 || last
      if (done) {
        pitch.winner = one.right !== two.right ? one.right > two.right ? 0 : 1 : one.price !== two.price ? one.price < two.price ? 0 : 1 : this.value(0) <= this.value(1) ? 0 : 1
        pitch.answer = this.answer
      }
      pitch.step = 'show'
      return this.phase('pitch', now + PITCH.show)
    }
    if (pitch.step === 'show' && pitch.winner === undefined) {
      pitch.round++
      return this.ask(now)
    }
    if (pitch.step === 'show') {
      const who = pitch.winner!, side = view.sides[who]!, { features, price, right } = pitch.rounds.at(-1)![who], promised = features.filter(feature => !side.features[feature]), { name } = CUSTOMERS[pitch.customer]!
      // They pay for what they wanted, and only that.
      side.contracts.push({ customer: name, pays: Math.round(PITCH.pays[price]! * right / 3), left: PITCH.months, promised, due: view.month + promised.length })
      this.firms[who].score.signed++
      this.tell(news.signed(side.company, name), 'good', who)
      pitch.step = 'signed'
      this.show()
      return this.phase('pitch', now + PITCH.signed)
    }
    view.pitch = undefined
    for (const firm of this.firms) {
      firm.offer = undefined
      firm.think = this.city + 1200
    }
    this.thaw(now)
  }

  // ---- Court
  private session(now: number) {
    const { view } = this
    this.freeze()
    for (const firm of this.firms) {
      firm.sued = undefined
      // What nobody looked for in time is gone.
      if (firm.tracks) this.staffSearches(firm === this.firms[0] ? 0 : 1)
    }
    view.court = { step: 'file', cases: [], at: 0, sent: [false, false] }
    this.show()
    this.courtStep('file', now, COURT.file)
  }
  private courtStep(step: CourtView['step'], now: number, long: number) {
    this.view.court!.step = step
    for (const firm of this.firms) firm.think = firm.brain ? now + 2500 + this.random() * 4000 : 0
    this.phase('court', now + long)
  }
  private real = (by: Who, crime: Crime) => this.firms[by].evidence.find(evidence => evidence.crime === crime)
  private hear(now: number) {
    const { court } = this.view
    if (court!.at < court!.cases.length) return this.courtStep('answer', now, COURT.answer)
    this.afterCourt(now)
  }
  private judge(now: number, fight: boolean) {
    const { view } = this, court = view.court!, trial = court.cases[court.at]!, { by, crime } = trial, accused = other(by), proof = this.real(by, crime), q = this.quarter
    this.settleCash()
    const from = fight && !proof ? by : accused, paid = this.pay(from, (fight ? proof ? COURT.guilty : COURT.empty : COURT.settle) * q)
    this.firms[other(from)].cash += paid
    trial.paid = paid
    trial.outcome = fight ? proof ? 'real' : 'empty' : 'settled'
    if (fight && proof) {
      trial.tape = proof.tape
      trial.month = proof.month
    }
    // A folder is good for one case, also when nobody looked inside.
    this.firms[by].evidence = this.firms[by].evidence.filter(evidence => evidence !== proof)
    this.firms[by].lied = !fight && !proof
    if (from === accused) this.firms[by].score.won++
    // Nobody gets to know that the folder was empty. Only the one who filled it.
    if (!fight && !proof) this.firms[by].score.bluffs++
    this.show()
    this.courtStep('verdict', now, trial.tape ? COURT.verdict + 2500 : COURT.verdict - 3000)
  }
  private courtOn(now: number) {
    const { view } = this, court = view.court!
    if (court.step === 'file') {
      court.cases = BOTH.flatMap(by => this.firms[by].sued ? [{ by, crime: this.firms[by].sued! }] : [])
      if (!court.cases.length) return this.courtStep('calm', now, COURT.calm)
      return this.hear(now)
    }
    if (court.step === 'answer') return this.judge(now, false)
    if (court.step === 'verdict') {
      court.at++
      return this.hear(now)
    }
    if (court.step === 'calm') return this.afterCourt(now)
    if (court.step === 'offer') return this.onward(now)
    // No answer is a no.
    if (court.step === 'reply') return this.refuse(now)
  }
  private afterCourt(now: number) {
    const { view } = this, leader = this.value(0) >= this.value(1) ? 0 : 1, hopeless = this.value(leader) >= BUYOUT.times * Math.max(1, this.value(other(leader)))
    if (view.month >= this.months) return this.finish(leader, 'year')
    if (view.warned !== undefined) {
      if (hopeless && view.warned !== leader) return this.finish(leader, 'refused')
      view.warned = undefined
    }
    if (hopeless && this.quarter >= BUYOUT.from) {
      Object.assign(view.court!, { leader, price: Math.round(this.value(other(leader)) * 1.2 / 1000) * 1000 })
      return this.courtStep('offer', now, BUYOUT.offer)
    }
    this.onward(now)
  }
  private refuse(now: number) {
    const who = other(this.view.court!.leader!)
    this.view.warned = who
    this.tell(news.refused(this.view.sides[who]!.company), 'bad', who)
    this.onward(now)
  }
  private onward(now: number) {
    this.view.court = undefined
    this.turn(now)
  }
  private finish(winner: Who, why: NonNullable<SueView['result']>['why']) {
    const { view } = this
    view.result = { winner, why, money: [this.moneyOf(0), this.moneyOf(1)], stats: [this.firms[0].score, this.firms[1].score] }
    view.court = undefined
    this.phase('final', 0)
  }

  // ---- What somebody does
  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, who = this.sideOf(id)
    if (typeof data.pause === 'boolean' && (leads || who !== undefined)) {
      this.pause(now, data.pause)
      return true
    }
    if (view.phase === 'lobby') return this.lobby(id, leads, data, now)
    if (view.phase === 'final') {
      if (data.again === true && (leads || who !== undefined)) this.start(now)
      else if (data.lobby === true && leads) this.phase('lobby', 0)
      else return false
      return true
    }
    if (who === undefined || view.paused !== null) return false
    const done = this.act(who, data, now)
    if (done) this.fresh = true
    return done
  }
  private lobby(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, place = view.people.findIndex(person => person.id === id)
    this.fresh = true
    const side = (i: number) => view.sides[i] ??= { id: -9, name: '', company: '', features: {}, price: 1, locked: 0, contracts: [], help: false, ready: false }
    if (data.name === true && place >= 0) {
      side(0)
      side(1)
      side(place).company = shuffled(COMPANIES.filter(name => !view.sides.some(({ company }) => company === name)), this.random)[0]!
    } else if (!leads) return false
    else if ([0, 1, 2].includes(data.level as number)) view.level = data.level as number
    else if (LENGTHS.some(({ quarters }) => quarters === data.quarters)) view.quarters = data.quarters as number
    else if (data.help === 0 || data.help === 1) {
      side(0)
      side(1)
      view.sides[data.help]!.help = !view.sides[data.help]!.help
    } else if (data.start === true) this.start(now)
    else return false
    return true
  }

  /** A person or the computer does something. True when it happened. */
  act(who: Who, data: Record<string, unknown>, now = 0): boolean {
    const { view } = this, firm = this.firms[who], rival = this.firms[other(who)], side = view.sides[who]!
    if (view.phase === 'pitch') {
      const { offer } = data as { offer?: { features?: unknown; price?: unknown } }, pitch = view.pitch!
      if (pitch.step !== 'offer' || pitch.sent[who] || !offer || !Array.isArray(offer.features) || ![0, 1, 2].includes(offer.price as number)) return false
      const features = [...new Set(offer.features)].filter(isFeature)
      if (features.length !== 3) return false
      firm.offer = { features, price: offer.price as number }
      pitch.sent[who] = true
      return true
    }
    if (view.phase === 'court') {
      const court = view.court!
      if (court.step === 'file' && !court.sent[who] && (data.sue === null || CRIMES.includes(data.sue as Crime))) {
        firm.sued = data.sue as Crime | null
        court.sent[who] = true
        if (court.sent.every(Boolean)) view.end = Math.min(view.end, now + 900)
        return true
      }
      if (court.step === 'answer' && typeof data.fight === 'boolean' && court.cases[court.at]!.by !== who) {
        this.judge(now, data.fight)
        return true
      }
      if (court.step === 'offer' && court.leader === who && typeof data.buy === 'boolean') {
        if (data.buy) this.courtStep('reply', now, BUYOUT.answer)
        else this.onward(now)
        return true
      }
      if (court.step === 'reply' && court.leader !== who && typeof data.sell === 'boolean') {
        if (data.sell) this.finish(court.leader!, 'sold')
        else this.refuse(now)
        return true
      }
      return false
    }
    if (view.phase !== 'month' || this.city < 0) return false
    const { x, y, turns } = data as { x?: number; y?: number; turns?: number }, here = [x, y, turns].every(Number.isInteger)
    if (firm.heist) {
      if (!Array.isArray(data.at)) return false
      const { run } = firm.heist, [ax, ay] = data.at as [number, number]
      run.moved(ax, ay, data.run === true, (this.city - firm.heist.heard) / 1000)
      firm.heist.heard = Math.max(firm.heist.heard, this.city)
      if (run.ending) {
        this.over(who)
        return true
      }
      return false
    }
    if (Array.isArray(data.guard) && rival.heist?.run.alarm) {
      const [gx, gy] = data.guard as [number, number], came = !rival.heist.run.owner
      if (![gx, gy].every(Number.isFinite)) return false
      if (came) {
        // You start as the guard who is nearest to them.
        const { guards, thief } = rival.heist.run
        guards.sort((a, b) => Math.hypot(a.x - thief.x, a.y - thief.y) - Math.hypot(b.x - thief.x, b.y - thief.y))
        rival.heist.run.owner = true
      }
      rival.heist.run.steer(gx, gy)
      return came
    }
    if ([0, 1, 2].includes(data.price as number)) {
      if (data.price === side.price || this.city < side.locked) return false
      this.settleCash()
      const cheaper = (data.price as number) < side.price
      side.price = data.price as number
      side.locked = this.city + PRICE_LOCK
      this.tell(news.price(side.company, side.price), cheaper ? 'good' : 'city', who)
      this.stir([0, 2, 3], 14000)
      this.show()
      return true
    }
    if (isFeature(data.build)) {
      const feature = data.build, cost = this.cost(who, feature)
      if (firm.hand || firm.built > 1 || versionOf(firm.floor, feature) > 1 || this.cashNow(who) < cost || !hasPlace(firm.floor, feature)) return false
      const copied = firm.copies.includes(feature)
      this.pay(who, cost)
      firm.hand = { feature, until: Math.min(this.city + HAND, view.month * MONTH - 200), rush: firm.built > 0, copied }
      if (firm.built++) this.bugs(who, RUSH_BUGS)
      firm.copies = firm.copies.filter(copy => copy !== feature)
      return true
    }
    if (data.place === true && here && firm.hand) {
      const cells = fits(firm.floor, firm.hand.feature, x!, y!, turns!)
      if (typeof cells === 'string') return false
      this.ship(who, cells, firm.hand.feature, firm.hand.copied)
      return true
    }
    if (isFeature(data.move) && here && !firm.moved) {
      const room = roomOf(firm.floor, data.move)
      if (!room) return false
      const rest = without(firm.floor, data.move), cells = fits(rest, data.move, x!, y!, turns!, shapeOf(room), false)
      if (typeof cells === 'string' || rest.rooms.length + 1 !== firm.floor.rooms.length) return false
      this.settleCash()
      firm.floor = settled({ ...rest, rooms: [...rest.rooms, { ...room, cells }] })
      firm.moved = true
      this.stir([0, 1, 2, 3], 14000)
      this.show()
      return true
    }
    if (isFeature(data.scrap)) {
      if (!canScrap(firm.floor, data.scrap)) return false
      this.settleCash()
      firm.floor = settled(without(firm.floor, data.scrap))
      side.features = Object.fromEntries(Object.entries(side.features).filter(([name]) => name !== data.scrap))
      this.stir([0, 1, 2, 3], 14000)
      this.show()
      return true
    }
    if (Number.isInteger(data.squash) && firm.cleared < CLEARS && firm.floor.bugs.includes(data.squash as number)) {
      firm.floor = settled({ ...firm.floor, bugs: firm.floor.bugs.filter(bug => bug !== data.squash) })
      firm.cleared++
      return true
    }
    if (Array.isArray(data.post)) {
      const [guard, end, cell] = data.post as number[], { owner, open } = planOf(firm.floor)
      if (![0, 1].includes(guard!) || ![0, 1].includes(end!) || !Number.isInteger(cell) || owner[cell!] === undefined || steps(open, 31)[cell!] === Infinity) return false
      const guards = firm.floor.guards.map(ends => [...ends]) as Floor['guards']
      guards[guard!]![end!] = cell!
      firm.floor = { ...firm.floor, guards }
      return true
    }
    if (data.heist === 'front' || data.heist === 'hole' || data.heist === 'staff') {
      if (this.blocked(who)) return false
      const open = this.holes(other(who))
      if (data.heist === 'hole' && !open.length) return false
      this.pay(who, this.price(HEIST.cost), true)
      firm.heistAt = view.month
      if (data.heist === 'staff') firm.staff = this.city + HEIST.staffTakes
      else {
        // The first time anybody goes in, one guard is on a break.
        const run = new Heist(structuredClone(rival.floor), data.heist === 'hole' ? open[Math.floor(this.random() * open.length)] : undefined, this.firms.every(({ score, report }) => !report && !score.stolen && !score.caught))
        // It begins a moment later, so you can see where you are.
        firm.heist = { run, next: this.city + 1500, heard: this.city + 1500, known: new Set(), start: this.city + 1500 }
        if (firm.brain) firm.heist.bot = firm.brain.burglar(run)
      }
      return true
    }
    if (Number.isInteger(data.print) && firm.tracks) {
      if (!firm.tracks.prints[data.print as number]) return false
      const { tape } = firm.tracks
      firm.tracks = undefined
      this.found(who, 'burglary', tape)
      return true
    }
    if (data.robots === true) {
      const hood = this.busiest(other(who))
      if (view.month < OPENS.robots || view.month < firm.robotsAt + ROBOTS.every || this.cashNow(who) < this.price(ROBOTS.cost) || this.stop - this.city < 30000 || !view.folk.some(({ at }) => at === other(who))) return false
      this.pay(who, this.price(ROBOTS.cost))
      firm.robotsAt = view.month
      firm.score.robots++
      const traced = this.random() < ROBOTS.traced
      if (traced) this.found(other(who), 'robots')
      firm.deeds.push({ crime: 'robots', month: view.month, quarter: this.quarter, note: 'You paid in cash. Mostly' })
      view.robots.push({ by: who, hood, left: this.city, lands: this.city + ROBOTS.travel, until: 0, state: 'coming' })
      this.tell(news.robots(view.sides[other(who)]!.company, hood), 'bad', other(who))
      return true
    }
    if (data.bouncer === true) {
      const robots = view.robots.find(({ by, state }) => by !== who && state === 'coming')
      if (!robots || this.cashNow(who) < this.price(ROBOTS.bouncer)) return false
      this.pay(who, this.price(ROBOTS.bouncer))
      Object.assign(robots, { state: 'bounced', until: this.city + 5000 })
      this.tell(news.bounced(side.company), 'good', who)
      return true
    }
    if (isFeature(data.patent)) {
      if (view.month < OPENS.patent || side.patent || !side.features[data.patent] || view.sides[other(who)]!.features[data.patent] || this.cashNow(who) < this.price(PATENT.cost)) return false
      this.pay(who, this.price(PATENT.cost))
      side.patent = { feature: data.patent, until: view.month + PATENT.months - 1 }
      this.tell(news.patent(side.company, data.patent), 'dirty', who)
      return true
    }
    if (data.ready === true && !firm.heist && !firm.hand) {
      side.ready = !side.ready
      this.skip(now)
      return true
    }
    return false
  }
}
