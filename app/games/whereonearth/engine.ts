import { pick, shuffle, type Random } from '../gutfeeling/cast'
import { COUNTRIES, COUNTRY, NO_CAPITAL, type Country } from './countries'
import { AREAS, CHOICES, FIRST, KINDS, LENGTHS, ranking, SEATS, SETUP, STAKE, TICKETS, worthAt, type Area, type Card, type EarthMine, type EarthView, type Kind, type Phase, type Setup, type Told, type Traveller } from './kinds'
import { hard, Mind, type Help } from './mind'
import { apart, byNumber, capitalAt, middle, number } from './places'
import { CITIES } from './cities'
import { fits, write, type Answer, type Hide, type Maker, type Question, type Sheet } from './questions'

export const PAUSES = { first: 6, again: 2.8, choose: 25, reveal: 12 }
/** Alone there is time to think. */
const CALM = 1.7
/** A postcard: what it brings the sender when the other one doesn't know it, and the other one when they do. Everybody knows the easy ones, and that is the trick. */
const STAMPS: Record<number, { win: number; lose: number }> = { 1: { win: 150, lose: 50 }, 2: { win: 120, lose: 60 }, 3: { win: 90, lose: 80 }, 4: { win: 60, lose: 100 }, 5: { win: 40, lose: 150 } }
const BOTS: [name: string, level: number][] = [['Compass Rose', 0.9], ['Lost Larry', -1], ['Auntie Meridian', 0.3], ['Captain Detour', -0.3], ['Polly Glot', 0.6], ['Atlas Junior', -0.7], ['Miss Latitude', 0.1]]

interface Secret {
  mind: Mind
  stamps: number
  sheet?: Sheet
  question?: Question
  help: Help
  told?: Told & { off?: number; when: number; worth: number }
  sure?: boolean
  /** When a computer player does something */
  at?: number
  hand?: Country[]
  sent?: number
  /** By name, until they know it */
  missed: Set<string>
  learned: Set<number>
  tally: Partial<Record<Kind, [sum: number, rounds: number]>>
}
const sane = (setup: unknown): Setup => {
  const { length, area, kinds } = (setup && typeof setup === 'object' ? setup : {}) as Partial<Setup>, list = Array.isArray(kinds) ? CHOICES.filter(kind => kinds.includes(kind)) : []
  return { length: LENGTHS.includes(length!) ? length! : SETUP.length, area: typeof area === 'string' && Object.hasOwn(AREAS, area) ? area : SETUP.area, kinds: list.some(kind => kind !== 'post') ? list : [...CHOICES] }
}

/** One game. The server runs it, so the answers stay secret until everybody has said something. */
export class Earth {
  view: EarthView
  private secrets = new Map<number, Secret>()
  private order: Kind[] = []
  private question?: Question
  /** Countries that were asked, and in which round */
  private used = new Map<string, number>()
  private seen = new Set<Kind>()
  private bag: Kind[] = []
  private began = 0
  private home?: Country

  constructor(code: string, tv: boolean, solo: boolean, private random: Random = Math.random, private hide: Hide = what => what) {
    this.view = { code, tv, solo, phase: 'lobby', serial: 0, end: 0, duration: 0, paused: null, setup: { ...SETUP, kinds: [...CHOICES] }, round: -1, rounds: 0, people: [], worth: 100, owned: {} }
  }

  // ---- Who is here
  person(id: number) {
    return this.view.people.find(person => person.id === id)
  }
  has(id: number) {
    return this.person(id)?.bot === false
  }
  private fresh(mind = new Mind(COUNTRIES.length)): Secret {
    return { mind, stamps: this.view.setup.length > 8 ? 3 : 2, help: 1, missed: new Set(), learned: new Set(), tally: {} }
  }
  add(name: string): number | 'full' {
    const { people, phase } = this.view
    if (people.length >= SEATS) {
      // Somebody real goes before the computer.
      const bot = people.find(({ bot }) => bot)
      return bot ? this.take(name) : 'full' as const
    }
    const id = this.sit(name, false), person = this.person(id)!, rest = people.filter(other => other !== person)
    // Whoever comes late starts level with the last in line.
    if (phase !== 'lobby' && phase !== 'final' && rest.length) person.score = Math.min(...rest.map(({ score }) => score))
    return id
  }
  private sit(name: string, bot: boolean) {
    const { people } = this.view
    let id = 0
    while (this.person(id) || this.view.result?.told.some(told => told.id === id) || Object.values(this.view.owned).includes(id)) id++
    let free = name
    for (let n = 2; people.some(person => person.name === free); n++) free = `${name} ${n}`
    people.push({ id, name: free, bot, online: true, score: 0, gain: 0, ready: false, land: 0 })
    this.secrets.set(id, this.fresh())
    return id
  }
  /** A newcomer takes the place of a computer player, with its points and its land. */
  take(name: string): number | 'full' {
    const bot = ranking(this.view.people).filter(({ bot }) => bot).at(-1)
    if (!bot) return this.add(name)
    let free = name
    for (let n = 2; this.view.people.some(person => person.name === free); n++) free = `${name} ${n}`
    Object.assign(bot, { name: free, bot: false, online: true })
    const old = this.secrets.get(bot.id)!
    this.secrets.set(bot.id, { ...this.fresh(), stamps: old.stamps, sheet: old.sheet, question: old.question, help: old.help, told: old.told, hand: old.hand, sent: old.sent })
    return bot.id
  }
  addBot() {
    const { people } = this.view, free = BOTS.filter(([name]) => !people.some(person => person.name === name))
    if (people.length >= SEATS || !free.length) return false
    const [name, level] = pick(this.random, free), id = this.sit(name, true)
    this.secrets.get(id)!.mind.base = level
    return true
  }
  remove(id: number) {
    this.view.people = this.view.people.filter(person => person.id !== id)
    this.secrets.delete(id)
  }
  online(id: number, on: boolean) {
    const person = this.person(id)
    if (person) person.online = on
  }
  leave(id: number) {
    // The result stays on the wall until the next game, and so does what they coloured in.
    if (this.view.phase === 'final' || (this.view.phase !== 'lobby' && !this.view.solo && this.person(id)!.score > 0)) this.online(id, false)
    else this.remove(id)
    const person = this.person(id)
    if (person && this.view.phase !== 'final') person.bot = undefined
  }
  mine(id: number): EarthMine | undefined {
    const secret = this.secrets.get(id), { phase, kind, people } = this.view
    if (!secret || this.person(id)?.bot) return
    const { sheet, told, mind, stamps, sure, hand, question } = secret, card = this.view.cards?.find(({ from }) => from === id), mail = this.view.cards?.find(({ to }) => to === id)
    return {
      memo: mind.save(), stamps, sure, pick: told?.shape ?? (told ? this.choices.get(id) : undefined),
      input: phase === 'ask' || phase === 'reveal' ? sheet?.input : undefined,
      ask: kind === 'post' && phase === 'ask' ? question?.ask : undefined, sender: kind === 'post' ? mail?.from : undefined,
      hand: phase === 'choose' && hand ? hand.map(({ name, iso, fame }) => ({ name, shape: number(iso), ...STAMPS[fame]! })) : undefined,
      target: phase === 'choose' ? card?.to : undefined, sent: secret.sent,
      again: phase === 'final' ? [...secret.missed].slice(0, 8) : undefined, learned: phase === 'final' && people.length ? secret.learned.size : undefined
    }
  }
  /** Which option somebody tapped */
  private choices = new Map<number, number>()

  // ---- From one moment to the next
  private phase(phase: Phase, seconds: number, now: number) {
    const { view } = this
    Object.assign(view, { phase, serial: view.serial + 1, duration: seconds * 1000, end: seconds ? now + seconds * 1000 : 0, paused: null })
    for (const person of view.people) person.ready = false
  }
  private clear() {
    Object.assign(this.view, { ask: undefined, picture: undefined, result: undefined, cards: undefined })
    this.choices.clear()
    for (const secret of this.secrets.values()) Object.assign(secret, { sheet: undefined, question: undefined, told: undefined, sure: undefined, at: undefined, hand: undefined, sent: undefined })
    for (const person of this.view.people) person.gain = 0
  }
  lobby(now: number) {
    const { view } = this
    view.people = view.people.filter(({ id, online, bot }) => {
      if (online && bot !== undefined) return true
      this.secrets.delete(id)
      return false
    })
    for (const person of view.people) Object.assign(person, { score: 0, gain: 0, land: 0, award: undefined })
    this.clear()
    Object.assign(view, { round: -1, kind: undefined, worth: 100, owned: {}, trip: undefined })
    this.phase('lobby', 0, now)
  }
  start(now: number) {
    const { view } = this
    if (view.phase !== 'lobby' || !view.people.some(({ bot }) => !bot)) return
    for (const [id, { mind }] of this.secrets) this.secrets.set(id, this.fresh(mind))
    this.used.clear()
    this.seen.clear()
    this.bag = []
    view.owned = {}
    view.rounds = view.setup.length
    if (view.solo) {
      const { mind } = this.secrets.get(view.people[0]!.id)!, area = COUNTRIES.filter(({ part }) => view.setup.area === 'world' || part === view.setup.area)
      const known = area.filter(({ iso, fame }) => fame < 3 || mind.box(number(iso)) > 2)
      this.home = pick(this.random, known)
      this.used.set(this.home.iso, -9)
      view.trip = { stops: [{ at: middle(this.home.iso), shape: number(this.home.iso) }], km: 0, tickets: TICKETS, lap: 1, done: 0, home: this.home.name }
    } else this.order = programme(this.random, view.setup, view.people.length > 1)
    this.next(now)
  }
  /** Alone: once more around, from where you are. */
  private goOn(now: number) {
    const { view } = this, { trip } = view
    if (view.phase !== 'final' || !trip?.round) return false
    Object.assign(trip, { lap: trip.lap + 1, done: 0, tickets: Math.min(TICKETS, trip.tickets + 1), round: false, stops: trip.stops.slice(-1) })
    for (const secret of this.secrets.values()) Object.assign(secret, { missed: new Set(), learned: new Set() })
    this.next(now)
    return true
  }

  private get real() {
    return [...this.secrets].filter(([id]) => this.has(id) && this.person(id)!.online).map(([, secret]) => secret.mind)
  }
  private maker(kind: Kind): Maker {
    const minds = this.real, level = minds.length ? minds.reduce((sum, mind) => sum + mind.level(kind), 0) / minds.length : 0
    return { random: this.random, area: this.view.setup.area, hide: this.hide, level }
  }
  /**
   * Which country comes now: one that the people here know about half of the time, rather one that somebody missed before, and never one that was
   * here just now. Alone it also has to lie further to the east.
   */
  private choose(kind: Kind, minds: Mind[]): Country | undefined {
    const { view } = this, { area } = view.setup, { trip } = view, here = trip?.stops.at(-1), rest = view.solo ? view.setup.length - trip!.done : 0
    const pool = COUNTRIES.filter(country => (area === 'world' || country.part === area) && fits(kind, country) && !this.recent(country.iso, minds))
    if (!pool.length) return
    const weights = pool.map((country) => {
      const shape = number(country.iso), fame = kind === 'plan' ? Math.min(...CITIES.filter(({ iso }) => iso === country.iso).map(({ fame }) => fame)) : country.fame
      let weight = 0.02
      for (const mind of minds) weight += (Math.exp(-(((mind.knows(kind, country.part, fame) - 0.55) / 0.27) ** 2)) + (mind.due(shape) ? 1.6 : 0)) * (mind.box(shape) > 2 ? 0.5 : 1) / minds.length
      if (trip && area === 'world') {
        // The same number of steps east every time, so that a lap ends where it began.
        const last = this.home && rest === 1, way = ((middle(country.iso)[0] - here!.at[0]) % 360 + 360) % 360, left = ((middle(this.home!.iso)[0] - here!.at[0]) % 360 + 360) % 360 || 360, step = left / rest
        if (last) return country.iso === this.home!.iso ? 1 : 0
        // Nothing there that fits, like in the Pacific? Then the next one to the east, and never past home: the stops after this one need room too.
        const fit = Math.exp(-(((way - step) / Math.max(13, step * 0.45)) ** 2)) + 1e-6 * Math.exp(-way / 12)
        weight *= way < left - (rest - 1) * 4 ? fit : way < left ? fit * 1e-4 : 1e-20 * Math.exp(-Math.min(way, 360 - way) / 6)
      }
      return weight
    })
    let at = this.random() * weights.reduce((sum, weight) => sum + weight, 0)
    return pool.find((_, i) => (at -= weights[i]!) <= 0) ?? pool.at(-1)
  }
  /** Not again, unless somebody missed it a few rounds ago. */
  private recent(iso: string, minds: Mind[]) {
    const round = this.used.get(iso)
    if (this.view.solo && this.view.trip!.done === this.view.setup.length - 1 && iso === this.home?.iso) return false
    return round !== undefined && (this.view.round - round < 4 || !minds.some(mind => mind.due(number(iso))))
  }

  private next(now: number) {
    const { view } = this, { trip } = view
    this.clear()
    if (trip ? trip.round || !trip.tickets : view.round + 1 >= view.rounds) return this.finish(now)
    view.round++
    if (trip) trip.lost = undefined
    let kind = trip ? this.draw() : this.order[view.round]!
    if (kind === 'post' && view.people.filter(({ online }) => online).length < 2) kind = this.draw()
    let target = kind === 'post' ? undefined : this.choose(kind, this.real)
    // Everything of this kind has been here, or there is no such thing on this part of the map.
    for (const other of shuffle(this.random, view.setup.kinds.filter(kind => kind !== 'post'))) if (!target && kind !== 'post') target = this.choose(kind = other, this.real)
    if (!target && kind !== 'post') target = this.choose(kind = 'find', this.real) ?? pick(this.random, COUNTRIES.filter(country => fits('find', country)))
    this.question = target && write(kind, target, this.maker(kind))
    if (this.question) this.used.set(this.question.iso, view.round)
    Object.assign(view, { kind, fresh: !this.seen.has(kind), worth: !trip && view.round === view.rounds - 1 ? 200 : 100 })
    this.seen.add(kind)
    if (kind === 'post') this.deal()
    this.phase('card', view.fresh ? PAUSES.first : PAUSES.again, now)
  }
  /** Alone every kind comes by before one comes back. */
  private draw() {
    const kinds = this.view.setup.kinds.filter(kind => kind !== 'post' && (kind !== 'route' || this.view.setup.area !== 'world' || this.view.solo))
    if (!this.bag.length) {
      this.bag = shuffle(this.random, kinds.length ? kinds : ['find'])
      if (this.bag.length > 1 && this.bag.at(-1) === this.view.kind) this.bag.unshift(this.bag.pop()!)
    }
    // A trip home ends in a country that you can recognise. The long way is for the middle of it.
    const last = this.view.trip?.done === this.view.setup.length - 1, i = this.bag.findLastIndex(kind => !last || (this.home && kind !== 'route' && fits(kind, this.home)))
    return i < 0 ? 'find' as const : this.bag.splice(i, 1)[0]!
  }

  // ---- Postcards
  private deal() {
    const { view } = this, line = ranking(view.people).filter(({ online, bot }) => online && bot !== undefined)
    // Everybody writes to whoever is just ahead of them, and the one in front to the last in line.
    view.cards = line.map(({ id }, i) => ({ from: id, to: line.at(i - 1)!.id }))
    const free = shuffle(this.random, COUNTRIES.filter(({ iso, part }) => (view.setup.area === 'world' || part === view.setup.area) && !this.used.has(iso)))
    for (const { from } of view.cards) {
      const hand = [[1, 2], [3], [4], [4, 5]].flatMap((fames) => {
        const i = free.findIndex(({ fame }) => fames.includes(fame))
        return i < 0 ? free.splice(0, 1) : free.splice(i, 1)
      })
      this.secrets.get(from)!.hand = hand
    }
  }
  private mail(now: number) {
    const { view } = this
    for (const card of view.cards!) {
      const secret = this.secrets.get(card.from), to = this.secrets.get(card.to)
      if (!secret?.hand || !to) continue
      const country = secret.hand[secret.sent ??= Math.floor(this.random() * secret.hand.length)]!
      this.used.set(country.iso, view.round)
      card.name = country.name
      to.question = write('post', country, this.maker('post'))
      // Help goes by who you are and not by which country it is, or the easy ones would never be a trap.
      const level = to.mind.level('post', country.part)
      to.help = level > 1 ? 3 : level > 0 ? 2 : level > -1.2 ? 1 : 0
      to.sheet = to.question.sheet(to.help)
    }
    Object.assign(view, { ask: 'Find the country on your postcard', picture: { t: 'map' } })
    this.ask(30, now)
  }

  // ---- A question
  private show(now: number) {
    const { view } = this
    if (view.kind === 'post') {
      this.phase('choose', PAUSES.choose, now)
      for (const [id, secret] of this.secrets) if (this.person(id)?.bot) secret.at = now + 1500 + this.random() * 5000
      return
    }
    const question = this.question!, { kind, part, fame } = question
    for (const secret of this.secrets.values()) {
      secret.help = secret.mind.help(kind, part, fame, view.solo ? 0.76 : 0.62)
      secret.sheet = question.sheet(secret.help)
      secret.question = question
    }
    Object.assign(view, { ask: question.ask, picture: question.picture })
    this.ask(question.seconds * (view.solo ? CALM : 1), now)
  }
  private ask(seconds: number, now: number) {
    this.phase('ask', seconds, now)
    this.began = now
    for (const [id, secret] of this.secrets) {
      if (!this.person(id)?.bot) continue
      secret.at = now + (0.16 + this.random() * 0.5) * seconds * 1000
      secret.sure = secret.stamps > 0 && this.view.kind !== 'post' && this.random() < 0.2
    }
  }
  /** When a computer player wants to do something */
  wake() {
    const { view } = this, times = [view.end]
    for (const [id, { at }] of this.secrets) if (at && this.person(id)?.bot && !this.person(id)!.ready) times.push(at)
    return Math.min(...times)
  }
  private robots(now: number) {
    const { view } = this
    let moved = false
    for (const [id, secret] of this.secrets) {
      const person = this.person(id)
      if (!person?.bot || person.ready || !secret.at || secret.at > now) continue
      if (view.phase === 'choose' && secret.hand) secret.sent = Math.floor(this.random() * secret.hand.length)
      else if (view.phase === 'ask' && secret.question && secret.sheet) {
        const { kind, part, fame } = secret.question
        this.say(id, secret, secret.question.play(secret.sheet, this.random() < secret.mind.chance(kind, part, fame, secret.help) * 0.88), now)
      }
      person.ready = moved = true
    }
    return moved
  }
  /** When all the real people are done, the computer doesn't keep them waiting. */
  private hurry(now: number) {
    const { people } = this.view
    if (people.some(({ bot, online, ready }) => bot === false && online && !ready)) return
    for (const [id, secret] of this.secrets) if (secret.at && this.person(id)?.bot) secret.at = Math.min(secret.at, now + 300 + this.random() * 1400)
  }
  private say(id: number, secret: Secret, data: Answer, now: number) {
    const { sheet, question } = secret, judged = question!.judge(sheet!, data)
    if (!judged) return false
    secret.told = { id, gain: 0, ...judged, when: now, worth: worthAt(question!.kind, (now - this.began) / 1000) }
    if (sheet!.input.t === 'choice') this.choices.set(id, data.pick as number)
    return true
  }

  private reveal(now: number) {
    const { view } = this, { kind, trip } = view, question = this.question, cards: Card[] = []
    const told = [...this.secrets].flatMap(([id, secret]) => secret.told ? [{ id, secret, its: secret.told }] : [])
    /** What counts as right: a pin only has to be close. */
    const good = (its: Told) => its.part >= (kind === 'drop' ? 0.7 : 1)
    for (const [id, secret] of this.secrets) {
      const { question, help, mind } = secret, person = this.person(id)
      if (!question || !person || person.bot) continue
      const part = secret.told?.part ?? 0, shape = number(question.iso), box = mind.box(shape), right = !!secret.told && good(secret.told)
      // Nobody answered for somebody who was away.
      if (!secret.told && !person.online) continue
      mind.learn(question.kind, question.part, question.fame, help, right ? 1 : part, ['plan', 'route', 'bigger'].includes(question.kind) ? undefined : shape)
      if (mind.box(shape) > box && box < 3) secret.learned.add(shape)
      secret.missed[right ? 'delete' : 'add'](question.kind === 'plan' ? question.truth! : COUNTRY[question.iso]!.name)
      const tally = secret.tally[question.kind] ??= [0, 0]
      tally[0] += part
      tally[1]++
    }
    if (kind === 'post') {
      for (const { from, to } of view.cards!) {
        const a = this.person(from), b = this.person(to), its = this.secrets.get(to)?.told, country = this.secrets.get(to)?.question && COUNTRY[this.secrets.get(to)!.question!.iso]
        if (!a || !b || !country) continue
        const knew = its?.part === 1, { win, lose } = STAMPS[country.fame]!, winner = knew ? b : a, gain = (knew ? lose : win) * view.worth / 100
        winner.gain += gain
        this.own(number(country.iso), winner)
        cards.push({ from, to, shape: number(country.iso), name: country.name, knew, gain, at: its?.at })
      }
    } else if (!trip) {
      // The country goes to who was closest, and after that to who was first.
      const best = told.filter(({ its }) => good(its)).sort((a, b) => b.its.part - a.its.part || (a.its.off ?? 0) - (b.its.off ?? 0) || a.its.when - b.its.when)[0]
      for (const { id, secret, its } of told) {
        const person = this.person(id)
        if (!person) continue
        its.gain = Math.round(its.part * its.worth * view.worth / 500) * 5
        if (secret.sure && secret.stamps > 0) {
          secret.stamps--
          its.sure = true
          its.gain = good(its) ? its.gain * 2 : -STAKE
        }
        if (id === best?.id && view.people.length > 1) its.gain += FIRST
        person.gain = its.gain
      }
      const owner = best && this.person(best.id)
      if (owner && view.people.length > 1) this.own(number(question!.iso), owner)
      view.result = { ...this.truth(question!), told: told.map(({ its: { when: _, worth: __, off: ___, ...rest } }) => rest), owner: view.people.length > 1 ? owner?.id : undefined }
    } else {
      const its = told[0]?.its, right = !!its && good(its), country = COUNTRY[question!.iso]!
      if (right) {
        trip.km += apart(byNumber(trip.stops.at(-1)!.shape)!.iso, country.iso)
        trip.stops.push({ at: middle(country.iso), shape: number(country.iso) })
        trip.done++
        trip.round = trip.done >= view.setup.length
        its.gain = 1
        view.people[0]!.score++
      } else {
        // Next door is no stop, and it doesn't cost you a ticket either.
        if (!its || its.part < 0.4) trip.tickets--
        trip.lost = true
      }
      view.result = { ...this.truth(question!), told: its ? [{ id: its.id, part: its.part, gain: its.gain, said: its.said, at: its.at, shape: its.shape, path: its.path }] : [] }
    }
    if (kind === 'post') {
      const first = cards[0] ? COUNTRY[byNumber(cards[0].shape)!.iso]! : COUNTRIES[0]!
      view.result = { shape: number(first.iso), name: first.name, fact: first.fact, cards, told: told.map(({ id, its }) => ({ id, part: its.part, gain: 0, said: its.said, at: its.at, shape: its.shape })) }
    } else if (question!.after) view.picture = question!.after()
    for (const person of view.people) person.score = Math.max(0, person.score + (trip ? 0 : person.gain))
    this.phase('reveal', view.solo ? 0 : PAUSES.reveal + (kind === 'post' ? 4 : 0), now)
  }
  private own(shape: number, { id }: Traveller) {
    this.view.owned[shape] = id
    for (const person of this.view.people) person.land = Object.values(this.view.owned).filter(owner => owner === person.id).length
  }
  private truth({ iso, truth, fact, kind }: Question) {
    const { name, capital } = COUNTRY[iso]!, at = capitalAt(iso)
    return { shape: number(iso), name, truth, fact, capital: at && !NO_CAPITAL.has(iso) ? { name: capital, at } : undefined, flag: kind === 'pieces' || iso === 'AF' ? undefined : this.hide(`flag:${iso}`) }
  }

  private finish(now: number) {
    const { view } = this, taken = new Set<Kind>()
    if (!view.solo) {
      const average = (id: number, kind: Kind) => {
        const [sum, rounds] = this.secrets.get(id)?.tally[kind] ?? [0, 0]
        return rounds ? sum / rounds : 0
      }
      for (const person of ranking(view.people)) {
        const best = [...this.seen].filter(kind => kind !== 'post' && !taken.has(kind) && average(person.id, kind) >= 0.5).sort((a, b) => average(person.id, b) - average(person.id, a))[0]
        if (best) taken.add(best)
        person.award = best ? KINDS[best].award : undefined
      }
    }
    this.phase('final', 0, now)
  }

  pause(now: number, on: boolean) {
    const { view } = this
    if (!view.end || on === (view.paused !== null)) return
    if (on) view.paused = Math.max(0, view.end - now)
    else {
      const late = now + view.paused! - view.end
      view.end += late
      this.began += late
      for (const secret of this.secrets.values()) if (secret.at) secret.at += late
      view.paused = null
    }
  }
  private waiting() {
    const { phase, people } = this.view
    return (phase !== 'ask' && phase !== 'choose') || people.some(({ online, ready, bot }) => online && bot !== undefined && !ready) || !people.some(({ ready }) => ready)
  }
  /** True when something changed. */
  tick(now: number) {
    const { view } = this
    if (!view.end || view.paused !== null) return false
    const moved = this.robots(now)
    if (now < view.end && this.waiting()) return moved
    this.advance(now)
    return true
  }
  advance(now: number) {
    const { phase } = this.view
    if (phase === 'card') this.show(now)
    else if (phase === 'choose') this.mail(now)
    else if (phase === 'ask') this.reveal(now)
    else if (phase === 'reveal') this.next(now)
  }

  command(id: number, leads: boolean, data: Record<string, unknown>, now: number) {
    const { view } = this, secret = this.secrets.get(id), person = this.person(id)
    // What a browser remembers about its player. Somebody who comes in halfway has it with them too.
    if (typeof data.memo === 'string') {
      const mind = Mind.load(data.memo, COUNTRIES.length)
      if (!secret || person?.bot !== false || mind.seen <= secret.mind.seen) return false
      secret.mind = mind
      return true
    }
    if (view.phase === 'lobby') {
      if (leads && data.setup) return view.setup = sane(data.setup), true
      if (leads && data.bot === true && !view.solo) return this.addBot()
      if (leads && data.start === true) return this.start(now), true
      return false
    }
    if (leads) {
      if (data.again === true && view.phase === 'final') return this.lobby(now), true
      if (data.on === true) return this.goOn(now)
      if (typeof data.pause === 'boolean') return this.pause(now, data.pause), true
      if (data.skip === true && view.paused === null && (view.phase === 'reveal' || view.phase === 'card')) return this.advance(now), true
    }
    if (!secret || !person || person.ready || view.paused !== null) return false
    if (view.phase === 'choose') {
      if (!Number.isInteger(data.send) || !secret.hand?.[data.send as number]) return false
      secret.sent = data.send as number
      person.ready = true
      this.hurry(now)
      return true
    }
    if (view.phase !== 'ask' || !secret.sheet || !secret.question) return false
    if (typeof data.sure === 'boolean' && data.pick === undefined && data.at === undefined && data.path === undefined) return false
    if (!this.say(id, secret, data, now)) return false
    secret.sure = data.sure === true && secret.stamps > 0 && view.kind !== 'post' && !view.solo
    person.ready = true
    this.hurry(now)
    return true
  }
}

/** The order of the rounds: a bit of everything, postcards in between, and the long way as the last one. */
export function programme(random: Random, { length, kinds }: Setup, rivals: boolean): Kind[] {
  const plain = kinds.filter(kind => kind !== 'post' && kind !== 'route'), post = rivals && kinds.includes('post'), last = kinds.includes('route')
  const out: Kind[] = [], rest = length - (last ? 1 : 0)
  if (!plain.length && !post) return Array.from({ length }, () => 'route' as const)
  let bag: Kind[] = []
  for (let i = 0; i < rest; i++) {
    // The first one comes when everybody has seen a few rounds.
    if (post && (!plain.length || i % 5 === 3)) {
      out.push('post')
      continue
    }
    if (!bag.length) bag = shuffle(random, plain)
    const easy = i === 0 ? bag.findIndex(kind => ['lit', 'find', 'pieces', 'flags'].includes(kind)) : bag.findIndex(kind => kind !== out.at(-1))
    out.push(...bag.splice(Math.max(0, easy), 1))
  }
  if (last) out.push('route')
  return out
}
export { hard, ranking }
export type { Area }
