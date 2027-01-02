/** The computer's company. It knows what its player would know, and pulls the same levers. */
import { freshFeatures, hasPlace, places, planOf, versionOf } from './floor'
import { Burglar, type Heist } from './heist'
import { APPEAL, CRIMES, ENOUGH, FEATURES, HOODS, LEANS, OPENS, PATENT, PRICES, ROBOTS, wants, type Crime, type Feature } from './rules'
import { dreamPairs, other, type Startups, type Who } from './engine'

/** How often each level does the clever thing, how long it thinks, and how much it dares */
const SKILL = [{ wise: 0.35, slow: 9000, nerve: 0, dirty: 0.25 }, { wise: 0.75, slow: 5000, nerve: 0.4, dirty: 0.5 }, { wise: 1, slow: 2800, nerve: 0.8, dirty: 0.7 }] as const

export class Brain {
  private month_ = 0
  /** What it already thought about this month */
  private done = new Set<string>()
  constructor(private game: Startups, private who: Who, private level: number, private random: () => number) {}

  private get skill() {
    return SKILL[this.level]!
  }
  /** What the city would bring in with a different price or something new, once everybody has looked */
  private hope(price: number, extra?: Feature) {
    const { game, who } = this, side = game.view.sides[who]!, more = extra && side.features[extra] ? APPEAL.better : APPEAL.feature
    let customers = 0
    HOODS.forEach((hood, i) => {
      const mine = game.liking(i, who) + (extra && wants(i, extra) ? more : 0) - hood.price * (price - side.price), theirs = game.liking(i, other(who))
      for (const lean of LEANS) if (mine + (who ? -lean : lean) > Math.max(ENOUGH, theirs + (who ? lean : -lean))) customers++
    })
    return customers * PRICES[price]!.times
  }
  private once(name: string, chance: number) {
    if (this.done.has(name)) return false
    this.done.add(name)
    return this.random() < chance
  }

  /** Do one thing, and say how long until the next. */
  month(): number {
    const { game, who, skill } = this, { view } = game, firm = game.firms[who], side = view.sides[who]!, rival = view.sides[other(who)]!
    const act = (data: Record<string, unknown>) => game.act(who, data), pause = skill.slow * (0.6 + this.random() * 0.8)
    if (this.month_ !== view.month) {
      this.month_ = view.month
      this.done.clear()
    }
    if (firm.heist) return 3000
    if (firm.hand) {
      const all = places(firm.floor, firm.hand.feature, dreamPairs, this.random), spot = all[Math.floor(this.random() * Math.min(all.length, this.random() < skill.wise ? 1 : 12))]
      if (spot) act({ place: true, x: spot.x, y: spot.y, turns: spot.turns })
      return pause
    }
    if (firm.tracks && this.once(`print${firm.tracks.until}`, skill.wise * 0.85)) {
      act({ print: 0 })
      return pause
    }
    const cash = game.cashNow(who), keep = game.wages(who), { price: dear } = game
    if (view.robots.some(({ by, state }) => by !== who && state === 'coming') && cash > dear(ROBOTS.bouncer + 2000) && this.once('bouncer', skill.wise)) {
      act({ bouncer: true })
      return pause
    }
    const choices = freshFeatures(firm.floor).filter(feature => game.cost(who, feature) <= cash && hasPlace(firm.floor, feature))
    if (firm.built < 2 && choices.length) {
      const now = this.hope(side.price), promised = side.contracts.flatMap(({ promised }) => promised)
      const worth = (feature: Feature) => this.hope(side.price, feature) - now + (promised.includes(feature) ? 8 : 0) + (firm.copies.includes(feature) ? 4 : 0) + this.random() * (1.5 + (1 - skill.wise) * 10)
      const best = choices.map(feature => ({ feature, worth: worth(feature) })).sort((a, b) => b.worth - a.worth)[0]!
      // A second one in a month costs double and brings bugs, so it has to be worth it.
      if (!firm.built || (cash - game.cost(who, best.feature) > keep * 0.5 && best.worth > 3 && (view.month > 1 || this.level === 2) && this.once('rush', skill.wise * 0.6))) {
        act({ build: best.feature })
        return 1500 + pause * 0.5
      }
    }
    if (firm.floor.bugs.length && firm.cleared < 2 && this.once(`bug${firm.cleared}`, skill.wise)) {
      act({ squash: firm.floor.bugs[0] })
      return pause
    }
    if (this.once('guards', skill.wise) && firm.floor.rooms.length) {
      // One guard by the best room, the other in the hallway
      const { far } = planOf(firm.floor), rooms = [...firm.floor.rooms].sort((a, b) => b.version - a.version || far[b.cells[0]!]! - far[a.cells[0]!]!)
      act({ post: [0, 0, rooms[0]!.cells[0]] })
      if (rooms[1]) act({ post: [0, 1, rooms[1].cells[0]] })
      return pause
    }
    if (game.city >= side.locked) {
      const income = this.hope(side.price), best = [0, 1, 2].map(price => ({ price, income: this.hope(price) })).sort((a, b) => b.income - a.income)[0]!
      if (best.price !== side.price && best.income > income * 1.08 + 0.5 && this.once(`price${Math.floor(game.city / 30000)}`, skill.wise)) {
        act({ price: best.price })
        return pause
      }
    }
    if (!side.patent && view.month >= OPENS.patent && cash > dear(PATENT.cost + 2000)) {
      const ideas = FEATURES.filter(feature => side.features[feature] && !rival.features[feature])
      if (ideas.length && this.once('patent', skill.dirty)) {
        act({ patent: ideas[Math.floor(this.random() * ideas.length)] })
        return pause
      }
    }
    if (!game.blocked(who) && cash > dear(3000 + (firm.built ? 0 : 6000)) && this.once('heist', skill.dirty)) {
      act({ heist: game.firms[other(who)].floor.bugs.length && this.random() < 0.6 ? 'hole' : 'front' })
      if (!firm.heist) act({ heist: 'front' })
      return pause
    }
    if (view.month >= OPENS.robots && view.month >= firm.robotsAt + ROBOTS.every && cash > dear(ROBOTS.cost) + keep * 0.5 && this.once('robots', skill.dirty * 0.8)) {
      act({ robots: true })
      return pause
    }
    return Math.max(2500, pause)
  }
  /** Send somebody in, to the room worth the most */
  burglar(run: Heist) {
    const own = this.game.firms[this.who].floor, worth = run.floor.rooms.map(({ feature, version, cells }, i) => ({ i, good: (version > versionOf(own, feature) ? 10 : 0) - run.office.plan.far[cells[0]!]! * 0.5 + this.random() })).sort((a, b) => b.good - a.good)
    return new Burglar(run, worth[0]!.i, this.skill.nerve, this.random)
  }

  pitch(now: number) {
    const { game, who, skill } = this, pitch = game.view.pitch!, has = game.view.sides[who]!.features
    if (pitch.step !== 'offer' || pitch.sent[who]) return false
    const missing = (three: Feature[]) => three.filter(feature => !has[feature]).length, all = game.possible()
    // Somebody who pays attention only offers what can still be right, and rather what exists.
    const wise = this.random() < skill.wise, ranked = all.map(three => ({ three, bad: missing(three) * (wise ? 0.8 : 2) + this.random() * 2 })).sort((a, b) => a.bad - b.bad)
    const features = wise ? ranked[0]!.three : [pitch.hint, ...FEATURES.filter(feature => feature !== pitch.hint).sort((a, b) => Number(!!has[b]) - Number(!!has[a]) || this.random() - 0.5)].slice(0, 3)
    return game.act(who, { offer: { features, price: pitch.round === 3 || all.length < 4 ? this.random() < 0.6 ? 0 : 1 : this.random() < 0.3 ? 2 : 1 } }, now)
  }

  court(now: number) {
    const { game, who, skill } = this, court = game.view.court!, { evidence, deeds } = game.firms[who]
    if (court.step === 'file') {
      if (court.sent[who]) return false
      // No proof? It may still try, with something that could be true.
      const bluff = this.random() < 0.15 + skill.dirty * 0.3 ? (['burglary', 'robots'] as Crime[])[Math.floor(this.random() * 2)]! : null
      return game.act(who, { sue: evidence.length ? CRIMES.find(crime => evidence.some(one => one.crime === crime))! : bluff }, now)
    }
    if (court.step === 'answer' && court.cases[court.at]!.by !== who) {
      const { crime } = court.cases[court.at]!, done = deeds.filter(deed => deed.crime === crime)
      const sure = !done.length ? 0 : crime === 'robots' ? 0.5 : crime === 'burglary' ? Math.max(...done.map(({ note }) => note.includes('caught') ? 1 : note.includes('nothing') ? 0 : 0.75)) : 1
      return game.act(who, { fight: this.random() < skill.wise ? sure < 0.45 + this.random() * 0.3 : this.random() < 0.5 }, now)
    }
    if (court.step === 'offer' && court.leader === who) return game.act(who, { buy: true }, now)
    if (court.step === 'reply' && court.leader !== who) return game.act(who, { sell: game.value(other(who)) > game.value(who) * 4 }, now)
    return false
  }
}
