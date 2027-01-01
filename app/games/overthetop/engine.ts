import { think } from './generals'
import { BARRAGE, BLAST, CALL_UP, CHRISTMAS, COVER, CURTAIN, DIG_COST, DIG_TIME, DUGOUTS, FIELDGUN, GAP, GASSING, GROUNDS, HEAVY, HELMETS, HORSE, IDEAS, KINDS, LONG, MASKS, MINE, MINE_TIME, MINING, MONTH, MOST, MUD, PAY, PAY_MONTH, PAY_PLACE, PIN, PLANES, POWERS, PURSE, QUEUE, RATE, RIFLES, ROOM, SAPPERS, SLOTS, spot, THIN, TIRED, TIRED_RATE, TRUCE, VILLAGE, WATER, WHIPPET, WILL, WILL_LOST, WILL_MAN, WILL_TOOK, WILL_TRUCE, WIRE, WIRE_COST, WOOD, type Ground } from './rules'

/** What a squad is doing: on its way to its trench, in it, going for theirs, or running back. */
export const MARCHING = 0, HOLDING = 1, CHARGING = 2, RUNNING = 3
export interface Squad {
  id: number
  side: number
  /** The player who trained it */
  owner: number
  kind: number
  x: number
  /** Where it was a tick ago, for drawing */
  was: number
  men: number
  task: number
  /** Its own trench, and its place in it */
  post: number
  seat: number
  /** Ticks with its head down */
  pin: number
  /** Ticks that a tank is stuck */
  stuck: number
  /** The squad it shoots at or fights, and when it last did */
  foe: number
  shot: number
  melee: number
  /** In the wire right now */
  caught: boolean
  hurt: number
  /** In its trench when the shooting started */
  low: boolean
  gone: boolean
}
export interface Trench {
  side: number
  /** 0 while it is only being dug */
  level: number
  /** Ticks of digging left until the next level, or 0 */
  work: number
  /** What the shells left of it, out of 100 */
  whole: number
  /** How far it faces the enemy, out of 100. A captured trench faces the wrong way. */
  turned: number
  wire: number
}
export interface Player {
  side: number
  computer: boolean
  money: number
  queue: { kind: number; left: number }[]
  /** Ticks until each power is ready again */
  wait: number[]
  /** What the computer has in mind */
  plan: number
  at: number
}
export interface Army {
  will: number
  /** Men lost so far */
  fallen: number
  ideas: boolean[]
  /** What they are working on */
  idea: number
  left: number
  /** When a trench was last lost */
  lost: number
  /** Trenches taken so far */
  took: number
  /** Ticks until home sends the next men to a thin line */
  call: number
}
export interface Mission { kind: number; side: number; x: number; way: number; left: number; every: number; wait: number; spread: number; power: number }
export interface Cloud { x: number; left: number; side: number }
export interface Tunnel { side: number; slot: number; left: number; heard: boolean }
export interface Plane { side: number; x: number; was: number; way: number; end: number; down: boolean }

export type News =
  | { type: 'shell'; x: number; big: boolean }
  | { type: 'fell'; x: number; side: number; men: number }
  | { type: 'whistle' | 'left' | 'plane' | 'curtain' | 'guns' | 'gas' | 'shaky' | 'shotdown'; side: number }
  | { type: 'took' | 'dug' | 'digging' | 'found' | 'mine' | 'abandoned'; side: number; slot: number }
  | { type: 'idea'; side: number; id: number }
  | { type: 'gaveup' | 'stuck' | 'wreck'; side: number; x: number }
  | { type: 'truce' | 'peace' }

/** Orders: [TRAIN, kind], [WHISTLE], [DIG, slot], [STRING, slot], [FIRE, power, slot], [INVENT, id] and [LEAVE]. */
export const TRAIN = 0, WHISTLE = 1, DIG = 2, STRING = 3, FIRE = 4, INVENT = 5, LEAVE = 6
export type Order = number[]

const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value))

/** Everybody in turns, or the people against the computer. */
export function sides(teams: number, people: number, together: boolean) {
  const joined = together && people < teams
  return Array.from({ length: teams }, (_, team) => joined ? Number(team >= people) : team % 2)
}

export class War {
  tick = 0
  /** The side that won, or -1 */
  won = -1
  /** How it ended: their headquarters fell, or they had enough */
  end: 'broken' | 'enough' = 'broken'
  readonly ground: Ground
  readonly high: number[]
  readonly kind: number[]
  /** How much the shells turned over, out of 100, and how many men fell, for every place */
  readonly churn = new Array<number>(SLOTS).fill(0)
  readonly graves = new Array<number>(SLOTS).fill(0)
  readonly trenches: (Trench | null)[] = new Array(SLOTS).fill(null)
  readonly players: Player[]
  readonly armies: Army[]
  squads: Squad[] = []
  missions: Mission[] = []
  clouds: Cloud[] = []
  tunnels: Tunnel[] = []
  planes: Plane[] = []
  /** -2 to 2; above 0 it blows to the right */
  wind = 1
  truce = 0
  /** The truce comes once, at the first quiet moment of Christmas Eve. */
  private sang = false
  news: News[] = []
  /** Where the front was every month: the last place of each side */
  readonly story: [number, number][] = []
  private seed: number
  private next = 1

  constructor(ground: string, readonly teams: number, people: number, seed: number, together = false, readonly skill = 1) {
    this.seed = seed % 2147483646 + 1
    this.ground = GROUNDS.find(({ id }) => id === ground)!
    const both = (half: number[]) => [...half, ...half.slice(0, -1).reverse()]
    this.high = both(this.ground.high)
    this.kind = both(this.ground.kind)
    const team = sides(teams, people, together)
    this.players = team.map((side, i) => ({ side, computer: i >= people, money: PURSE / team.filter(other => other === side).length, queue: [], wait: POWERS.map(() => 0), plan: 0, at: 0 }))
    this.armies = [0, 1].map(() => ({ will: WILL, fallen: 0, ideas: IDEAS.map(() => false), idea: -1, left: 0, lost: -1000, took: 0, call: 0 }))
    for (const side of [0, 1]) {
      this.trenches[this.home(side)] = { side, level: 2, work: 0, whole: 100, turned: 100, wire: 0 }
      this.trenches[this.home(side) + this.way(side) * 4] = { side, level: 1, work: 0, whole: 100, turned: 100, wire: 0 }
      const crew = this.players.flatMap((p, i) => p.side === side ? [i] : [])
      for (let i = 0; i < 4; i++) this.muster(crew[i % crew.length]!, i < 3 ? RIFLES : HORSE, spot(this.home(side)) + this.way(side) * (60 + i * 40))
    }
  }

  /** Only inside a tick: every browser must ask for the same numbers. */
  rnd() {
    this.seed = this.seed * 16807 % 2147483647
    return this.seed / 2147483647
  }
  way = (side: number) => side ? -1 : 1
  home = (side: number) => side ? SLOTS - 1 : 0
  month = () => Math.floor(this.tick / MONTH)
  knows = (side: number, idea: number) => this.armies[side]!.ideas[idea]!
  slotAt = (x: number) => clamp(Math.floor(x / GAP), 0, SLOTS - 1)
  crew = (side: number) => this.players.filter(p => p.side === side).length

  /** The trench closest to the enemy; the headquarters when there is no other. */
  front(side: number) {
    const way = this.way(side)
    for (let slot = this.home(1 - side); slot >= 0 && slot < SLOTS; slot -= way) {
      const trench = this.trenches[slot]
      if (trench?.side === side && trench.level) return slot
    }
    return this.home(side)
  }
  /** The next trench behind this one, or -1. */
  behind(side: number, slot: number) {
    for (let at = slot - this.way(side); at >= 0 && at < SLOTS; at -= this.way(side)) if (this.trenches[at]?.side === side && this.trenches[at]!.level) return at
    return -1
  }
  /** Can this side dig here? A new trench, or a deeper one. */
  canDig(side: number, slot: number) {
    const trench = this.trenches[slot], way = this.way(side)
    if (trench) return trench.side === side && !trench.work && trench.level > 0 && trench.level < (this.knows(side, DUGOUTS) && this.kind[slot] !== MUD ? 3 : 2)
    if (this.kind[slot] === WATER) return false
    const front = this.front(side), near = this.knows(side, MINING) ? 2 : 3
    if ((slot - front) * way > 3) return false
    for (let other = 0; other < SLOTS; other++) {
      const t = this.trenches[other]
      if (t && t.side !== side && (other - slot) * way < near) return false
    }
    return !this.squads.some(s => s.side !== side && (s.x - spot(slot)) * way < GAP / 2)
  }
  digCost = (slot: number) => DIG_COST[this.trenches[slot]?.level ?? 0]!
  canWire(side: number, slot: number) {
    const trench = this.trenches[slot]
    return !!trench && trench.side === side && trench.level > 0 && trench.wire < 70 && this.knows(side, WIRE)
  }
  canInvent(side: number, id: number) {
    const { from, after } = IDEAS[id]!, army = this.armies[side]!
    return army.idea < 0 && !army.ideas[id] && this.month() >= from && (after === undefined || army.ideas[after]!)
  }
  canTrain(side: number, kind: number) {
    const idea = KINDS[kind]?.idea
    return idea === undefined || this.knows(side, idea)
  }
  /** Squads of this player, with the ones in training; nobody gets more than their share of the trenches. */
  count = (team: number) => this.squads.filter(s => s.owner === team).length + this.players[team]!.queue.length
  share = (side: number) => Math.floor(MOST / this.crew(side))
  /** Where a power may land. */
  canFire(side: number, power: number, slot: number) {
    const { idea } = POWERS[power]!
    if (idea !== undefined && !this.knows(side, idea)) return false
    if (power === MINE) return slot === this.front(1 - side) && !this.tunnels.some(t => t.side === side) && Math.abs(slot - this.front(side)) < 7
    return power !== BARRAGE || (slot - this.front(side)) * this.way(side) > 0
  }
  /** What a side earns in a second */
  pay(side: number) {
    return PAY + PAY_MONTH * this.tick / MONTH + PAY_PLACE * Math.abs(this.front(side) - this.home(side))
  }
  /** Those who go along when this player whistles */
  ready(team: number) {
    const side = this.players[team]!.side, front = this.front(side)
    return this.squads.filter(s => s.owner === team && s.post === front && KINDS[s.kind]!.goes && (s.task === HOLDING || (s.task === MARCHING && Math.abs(s.x - spot(front)) < 90)))
  }

  hand(team: number, computer: boolean) {
    const player = this.players[team]
    if (player) player.computer = computer
  }

  /** An order from a player. Returns whether it could be done. */
  lead(team: number, order: Order): boolean {
    const player = this.players[team]
    if (!player || this.won >= 0) return false
    const { side } = player, army = this.armies[side]!, [what, a = 0, b = 0] = order
    const spend = (cost: number) => player.money >= cost && ((player.money -= cost), true)
    if (what === TRAIN) {
      const kind = KINDS[a]
      if (!kind || !this.canTrain(side, a) || player.queue.length >= QUEUE || this.count(team) >= this.share(side) || !spend(kind.cost)) return false
      player.queue.push({ kind: a, left: kind.time })
      return true
    }
    if (what === WHISTLE) {
      const men = this.ready(team)
      if (!men.length) return false
      this.disturb(side)
      for (const s of men) {
        s.task = CHARGING
        s.pin = 0
      }
      this.news.push({ type: 'whistle', side })
      return true
    }
    if (what === DIG) {
      if (!(a in this.trenches) || !this.canDig(side, a) || !spend(this.digCost(a))) return false
      const trench = this.trenches[a] ??= { side, level: 0, work: 0, whole: 100, turned: 100, wire: 0 }
      trench.work = DIG_TIME[trench.level]!
      return true
    }
    if (what === STRING) {
      if (!this.canWire(side, a) || !spend(WIRE_COST)) return false
      this.trenches[a]!.wire = 100
      return true
    }
    if (what === INVENT) {
      if (!IDEAS[a] || !this.canInvent(side, a) || !spend(IDEAS[a].cost)) return false
      army.idea = a
      army.left = IDEAS[a].time
      return true
    }
    if (what === LEAVE) {
      const front = this.front(side)
      if (front === this.home(side) || this.squads.some(s => s.side !== side && Math.abs(s.x - spot(front)) < 45)) return false
      this.trenches[front] = null
      for (const s of this.squads) if (s.side === side && s.post === front) s.task = MARCHING
      this.news.push({ type: 'abandoned', side, slot: front })
      this.assign()
      return true
    }
    if (what !== FIRE || !POWERS[a] || !(b in this.trenches) || player.wait[a]! > 0 || !this.canFire(side, a, b) || !spend(POWERS[a].cost)) return false
    // A side has the same guns, however many players share them.
    player.wait[a] = POWERS[a].wait * this.crew(side)
    this.disturb(side)
    const way = this.way(side), front = this.front(side), heavy = this.knows(side, HEAVY)
    if (a === BARRAGE) {
      this.missions.push({ kind: a, side, x: spot(b), way: 0, left: heavy ? 20 : 11, every: 3, wait: 12, spread: 55, power: heavy ? 1.35 : 1.1 })
      this.news.push({ type: 'guns', side })
    } else if (a === GASSING) {
      this.clouds.push({ x: spot(front) + way * 50, left: 240, side })
      this.news.push({ type: 'gas', side })
    } else if (a === MINE) this.tunnels.push({ side, slot: b, left: MINE_TIME, heard: false })
    else if (a === CURTAIN) {
      const gap = Math.abs(this.front(1 - side) - front) * GAP
      this.missions.push({ kind: a, side, x: spot(front) + way * 95, way: way * 27, left: Math.floor((gap / 27 * RATE + 20) / 2), every: 2, wait: 0, spread: 38, power: 0.9 })
      this.news.push({ type: 'curtain', side })
      this.lead(team, [WHISTLE])
    } else {
      const from = spot(front) - way * 500
      this.planes.push({ side, x: from, was: from, way, end: spot(this.front(1 - side)) + way * 450, down: this.knows(1 - side, PLANES) && this.rnd() < 0.35 })
      this.news.push({ type: 'plane', side })
    }
    return true
  }
  /** Whoever shoots at Christmas has some explaining to do at home. */
  private disturb(side: number) {
    if (!this.truce) return
    this.truce = 0
    this.armies[side]!.will -= WILL_TRUCE
  }

  private muster(team: number, kind: number, x: number) {
    const { side } = this.players[team]!
    this.squads.push({ id: this.next++, side, owner: team, kind, x, was: x, men: KINDS[kind]!.men, task: MARCHING, post: this.home(side), seat: 0, pin: 0, stuck: 0, foe: 0, shot: -99, melee: 0, caught: false, hurt: 0, low: false, gone: false })
  }

  step() {
    if (this.won >= 0) return
    this.tick++
    const { tick, squads } = this
    if (tick % MONTH === 1) this.story.push([this.front(0), this.front(1)])
    if (!this.sang && tick >= CHRISTMAS && tick < CHRISTMAS + 20 && !squads.some(s => s.task === CHARGING && !this.players[s.owner]!.computer) && !this.missions.length) {
      this.sang = true
      // Computer generals call back whoever is still out there.
      for (const s of squads) if (s.task === CHARGING) s.task = RUNNING
      this.truce = TRUCE
      this.news.push({ type: 'truce' })
    } else if (this.truce) this.truce--
    if (tick % 260 === 0) this.wind = clamp(this.wind + Math.floor(this.rnd() * 5) - 2, -2, 2)
    // Who goes first is a coin toss, every time.
    const turned = this.rnd() < 0.5
    for (let team = 0; team < this.players.length; team++) {
      const i = turned ? this.players.length - 1 - team : team, player = this.players[i]!
      if (player.computer) think(this, i)
      this.train(player, i)
    }
    for (const side of [0, 1]) this.atHome(side)
    if (tick % 3 === 0) this.assign()
    this.dig()
    this.fire()
    for (const s of squads) this.move(s)
    this.shells()
    this.bury()
    for (const side of [0, 1]) this.judge(side)
  }

  private train(player: Player, team: number) {
    player.money += this.pay(player.side) / this.crew(player.side) / RATE * (player.computer ? [0.85, 1, 1.1][this.skill]! : 1)
    for (let i = 0; i < player.wait.length; i++) if (player.wait[i]) player.wait[i]!--
    const [first] = player.queue
    if (!first || --first.left > 0) return
    player.queue.shift()
    this.muster(team, first.kind, spot(this.home(player.side)))
  }
  /** What goes on at home: inventing, and getting tired of it. */
  private atHome(side: number) {
    const army = this.armies[side]!
    if (army.idea >= 0 && --army.left <= 0) {
      army.ideas[army.idea] = true
      this.news.push({ type: 'idea', side, id: army.idea })
      army.idea = -1
    }
    const own = this.squads.filter(s => s.side === side)
    if (own.length >= THIN) army.call = 0
    else if (++army.call > CALL_UP * 10000 / Math.max(400, army.will * army.will)) {
      army.call = 0
      // To whoever in the team has the fewest.
      const crew = this.players.flatMap((p, i) => p.side === side ? [i] : []), squads = (team: number) => own.filter(s => s.owner === team).length
      this.muster(crew.reduce((a, b) => squads(b) < squads(a) ? b : a), RIFLES, spot(this.home(side)))
    }
    const late = this.tick / MONTH - TIRED
    // Whoever holds less ground tires sooner.
    if (late > 0) army.will -= TIRED_RATE * late * (this.held(side) < this.held(1 - side) ? 1.3 : 1)
  }
  held = (side: number) => Math.abs(this.front(side) - this.home(side))

  /** Everybody who isn't charging gets a place, the front trench first. */
  private assign() {
    for (const side of [0, 1]) {
      const way = this.way(side), own = this.squads.filter(s => s.side === side && !s.gone && s.task !== CHARGING)
      // Whoever is closest to the enemy goes first, so nobody swaps places without need.
      own.sort((a, b) => (b.x - a.x) * way || a.id - b.id)
      let slot = this.front(side)
      // A trench that was just taken is on its own until it faces the other way. That is the moment to hit back.
      const fresh = this.trenches[slot]!.turned < 50 ? slot : -1, rear = fresh < 0 ? slot : Math.max(0, this.behind(side, slot))
      const room = new Map<number, number>(), seats = new Map<number, number>()
      for (const s of own) {
        const waits = KINDS[s.kind]!.machine || s.kind === HORSE
        if (waits) {
          const to = s.post === fresh ? fresh : rear
          if (s.post !== to) s.task = MARCHING
          s.post = to
          s.seat = seats.get(-1) ?? 0
          seats.set(-1, s.seat + 1)
          continue
        }
        if (slot === fresh && s.post !== fresh) slot = rear
        while (slot !== this.home(side) && (room.get(slot) ?? 0) >= ROOM[this.trenches[slot]!.level]!) slot = this.behind(side, slot)
        room.set(slot, (room.get(slot) ?? 0) + 1)
        if (s.post !== slot && s.task === HOLDING) s.task = MARCHING
        s.post = slot
        s.seat = (seats.get(slot) ?? 0)
        seats.set(slot, s.seat + 1)
      }
      this.merge(own)
    }
  }
  /** What is left of two squads becomes one. */
  private merge(own: Squad[]) {
    for (const a of own) {
      const { men, machine } = KINDS[a.kind]!
      if (machine || a.gone || a.task !== HOLDING || a.men >= men) continue
      const b = own.find(s => s !== a && !s.gone && s.owner === a.owner && s.kind === a.kind && s.post === a.post && s.task === HOLDING && s.men + a.men <= men + 0.5)
      if (!b) continue
      a.men = Math.min(men, a.men + b.men)
      b.gone = true
    }
  }
  /** Where a squad stands in its trench. Tanks and horses wait behind it. */
  place(s: Squad) {
    const x = spot(s.post), way = this.way(s.side)
    return KINDS[s.kind]!.machine || s.kind === HORSE ? x - way * (62 + s.seat % 4 * 26) : x + way * (s.seat % 2 ? 1 : -1) * Math.ceil(s.seat % 8 / 2) * 10
  }
  inTrench = (s: Squad) => s.task === HOLDING && !KINDS[s.kind]!.machine && s.kind !== HORSE && this.trenches[s.post]?.side === s.side

  private dig() {
    for (let slot = 0; slot < SLOTS; slot++) {
      const trench = this.trenches[slot]
      if (!trench) continue
      const inside = this.squads.filter(s => s.side === trench.side && !s.gone && s.post === slot && s.task === HOLDING), sappers = inside.some(s => s.kind === SAPPERS)
        || (!trench.level && this.squads.some(s => s.side === trench.side && s.kind === SAPPERS && s.task === HOLDING && Math.abs(s.post - slot) < 4))
      if (trench.work && (trench.work -= sappers ? 2 : 1) <= 0) {
        trench.work = 0
        trench.level++
        trench.whole = 100
        this.news.push({ type: 'dug', side: trench.side, slot })
      }
      if (!inside.length) continue
      trench.turned = Math.min(100, trench.turned + (sappers ? 1 : 0.4))
      if (trench.level && !inside.some(s => s.pin)) trench.whole = Math.min(100, trench.whole + (sappers ? 0.5 : 0.2))
    }
  }

  /** How much of the fire reaches this squad. */
  exposed(s: Squad, shells = false) {
    const kind = KINDS[s.kind]!, slot = this.slotAt(s.x)
    if (this.inTrench(s)) {
      const trench = this.trenches[s.post]!, cover = (shells ? BLAST : COVER)[trench.level]!
      const worn = (100 - trench.whole) / 100 * (trench.level > 2 ? 0.12 : 0.2), wrong = shells ? 1 : 2 - trench.turned / 100
      return (cover + worn) * wrong * (this.kind[s.post] === VILLAGE ? 0.75 : 1)
    }
    if (kind.machine) return shells ? 1.6 : 0.02
    let seen = kind.seen * (this.kind[slot] === WOOD ? 0.65 : 1)
    if (s.caught) seen *= 1.5
    else if (s.task === HOLDING) seen *= 0.6
    // Behind their own front men walk through communication trenches.
    else if (s.task === MARCHING && (s.x - spot(this.front(s.side))) * this.way(s.side) < 20) seen *= 0.3
    if (!shells && s.task === CHARGING) {
      // Holes to hide in, and a tank to walk behind.
      seen *= 1 - this.churn[slot]! / 400
      const way = this.way(s.side)
      if (this.squads.some(t => t.side === s.side && KINDS[t.kind]!.machine && !t.gone && (t.x - s.x) * way > -15 && (t.x - s.x) * way < 75)) seen *= 0.45
    }
    return seen
  }
  /** Men fight worse when nobody at home believes in it any more. */
  spirit = (side: number) => Math.min(1, 0.4 + this.armies[side]!.will / 100)

  private fire() {
    const { squads, tick } = this
    const foes: [Squad[], Squad[]] = [[], []]
    for (const s of squads) {
      s.hurt = 0
      s.low = this.inTrench(s)
      foes[1 - s.side]!.push(s)
    }
    if (this.truce) return
    for (const s of squads) {
      s.melee = Math.max(0, s.melee - 1)
      if (s.pin && --s.pin && s.low) continue
      if (s.stuck > 0 && s.task !== CHARGING) s.stuck = 0
      const kind = KINDS[s.kind]!, trench = s.low
      let foe: Squad | undefined, least = Infinity
      for (const other of foes[s.side]!) {
        if (other.gone) continue
        let gap = Math.abs(other.x - s.x)
        if (gap > kind.range) continue
        // First whoever is in the open, and a gun first looks for a tank.
        if (other.low) gap += 500
        if (s.kind === FIELDGUN && !KINDS[other.kind]!.machine) gap += 900
        else if (s.kind !== FIELDGUN && KINDS[other.kind]!.machine) gap += 700
        if (gap < least) [foe, least] = [other, gap]
      }
      if (!foe) continue
      const near = Math.abs(foe.x - s.x), target = KINDS[foe.kind]!, close = near < 46 && (s.task === CHARGING || foe.task === CHARGING)
      let dealt
      if (close) {
        // Hand to hand.
        const strength = kind.machine ? kind.melee : s.men * kind.melee
        dealt = strength * (trench && this.trenches[s.post]!.turned > 60 ? 1.25 : 1) * (s.kind === HORSE && foe.low ? 0.2 : 1) * (target.machine ? 0.22 : 1)
        s.melee = foe.melee = 5
        // A few against many put their hands up.
        if (trench && tick % 10 === 0 && !target.machine && s.men < 3.5 && this.rnd() < 0.4 - this.armies[s.side]!.will / 300) {
          s.gone = true
          this.armies[s.side]!.will -= s.men * WILL_MAN
          this.news.push({ type: 'gaveup', side: s.side, x: s.x })
          continue
        }
      } else {
        const rate = kind.machine ? kind.fire : s.men * kind.fire, slope = this.high[this.slotAt(s.x)]! - this.high[this.slotAt(foe.x)]!
        let hit = this.exposed(foe)
        if (s.kind === FIELDGUN && target.machine) hit = 9
        // At a trench far away they mostly waste bullets; a tank on the parapet doesn't.
        else if (foe.low) hit *= kind.machine && near < 110 ? 5 : 0.45
        dealt = rate * hit * (1 + clamp(slope, -2, 2) * 0.12) * (s.task === HOLDING ? 1 : 0.35)
        if (kind.machine && near < 110 && foe.low) foe.pin = Math.max(foe.pin, 12)
      }
      foe.hurt += dealt * this.spirit(s.side) * (0.5 + this.rnd()) / RATE
      s.foe = foe.id
      s.shot = tick
    }
    for (const s of squads) if (s.hurt) this.wound(s, s.hurt)
  }
  private wound(s: Squad, men: number) {
    const before = s.men, { machine } = KINDS[s.kind]!
    s.men = Math.max(0, before - men)
    const lost = machine ? s.men <= 0 ? 4 : 0 : before - s.men
    const army = this.armies[s.side]!, slot = this.slotAt(s.x)
    army.fallen += lost
    army.will -= lost * WILL_MAN
    this.graves[slot]! += lost
    const seen = machine ? 0 : Math.ceil(before) - Math.ceil(s.men)
    if (seen > 0) this.news.push({ type: 'fell', x: s.x, side: s.side, men: seen })
    if (s.men > 0.25) return
    s.gone = true
    if (machine) this.news.push({ type: 'wreck', side: s.side, x: s.x })
  }

  private move(s: Squad) {
    s.was = s.x
    if (s.gone) return
    const kind = KINDS[s.kind]!, way = this.way(s.side), slot = this.slotAt(s.x)
    s.caught = false
    if (s.task === HOLDING) {
      // Shuffle along to your own place.
      const to = this.place(s), step = clamp(to - s.x, -1.5, 1.5)
      s.x += step
      return
    }
    let speed = kind.speed / RATE * (1 - this.churn[slot]! / 100 * (kind.machine ? 0.35 : 0.45))
    if (this.kind[slot] === MUD) speed *= 0.65
    if (this.kind[slot] === WATER) speed *= 0.5
    if (this.kind[slot] === WOOD && (kind.machine || s.kind === HORSE)) speed *= 0.6
    if (s.task !== CHARGING) {
      const to = this.place(s), gap = to - s.x
      if (Math.abs(gap) <= speed + 1) {
        s.x = to
        s.task = HOLDING
      } else s.x += Math.sign(gap) * speed * (s.task === RUNNING ? 1.25 : 1)
      return
    }
    // Over the top.
    const goal = this.front(1 - s.side), to = spot(goal), left = (to - s.x) * way, trench = this.trenches[goal]!
    const climb = this.high[this.slotAt(s.x + way * 50)]! - this.high[slot]!
    if (climb > 0) speed *= 1 - climb * 0.12
    if (s.stuck > 0) {
      s.stuck--
      return
    }
    if (kind.machine) {
      const mud = this.churn[slot]! / 60 + (this.kind[slot] === MUD ? 1.5 : 0)
      if (this.rnd() < (s.kind === WHIPPET ? 0.0007 : 0.0027) * (1 + mud)) {
        s.stuck = 50 + Math.floor(this.rnd() * 130)
        this.news.push({ type: 'stuck', side: s.side, x: s.x })
        return
      }
    } else if (!s.melee && left > 60 && s.men < KINDS[s.kind]!.men * (this.armies[s.side]!.will < 35 ? 0.5 : 0.3)) {
      // Too few left: back to the trench.
      s.task = RUNNING
      return
    }
    if (trench.wire > 8 && left < 92 && left > 48) {
      trench.wire = Math.max(0, trench.wire - kind.cut / RATE)
      if (!kind.machine) {
        s.caught = true
        return
      }
    }
    const inside = this.squads.some(o => o.side !== s.side && !o.gone && o.task !== CHARGING && Math.abs(o.x - to) < 46)
    if (s.melee && !kind.machine && this.squads.some(o => o.side !== s.side && !o.gone && Math.abs(o.x - s.x) < 46)) return
    // A tank stops on the edge and lets the others clear the trench.
    if (left <= (kind.machine && inside ? 50 : 30)) {
      if (!inside) this.take(s, goal)
      return
    }
    s.x += way * Math.min(speed, left)
  }

  private take(s: Squad, slot: number) {
    const trench = this.trenches[slot]!, side = s.side, army = this.armies[side]!, other = this.armies[1 - side]!
    if (slot === this.home(1 - side)) return this.finish(side, 'broken')
    Object.assign(trench, { side, work: 0, turned: 0, wire: 0, whole: Math.max(25, trench.whole - 15) })
    // Whatever they were still digging in front of it is ours to fill in.
    for (let i = 0; i < SLOTS; i++) if (this.trenches[i]?.side === 1 - side && (i - slot) * this.way(side) < 0) this.trenches[i] = null
    army.will = Math.min(WILL, army.will + WILL_TOOK)
    army.took++
    other.will -= WILL_LOST
    other.lost = this.tick
    this.news.push({ type: 'took', side, slot })
    for (const mate of this.squads) if (mate.side === side && mate.task === CHARGING && Math.abs(mate.x - spot(slot)) < 130) {
      mate.task = MARCHING
      mate.post = slot
    }
    this.assign()
  }

  private shells() {
    for (const m of this.missions) {
      if (m.wait-- > 0) continue
      m.wait = m.every - 1
      m.left--
      m.x += m.way / RATE * m.every
      this.burst(m.x + (this.rnd() - this.rnd()) * m.spread, m.kind === CURTAIN ? 42 : 52, m.power, m.side)
    }
    this.missions = this.missions.filter(m => m.left > 0)
    for (const c of this.clouds) {
      c.left--
      c.x += this.wind * 11 / RATE
      for (const s of this.squads) {
        if (Math.abs(s.x - c.x) > 62) continue
        const masks = this.knows(s.side, MASKS), much = Math.min(1, c.left / 80)
        if (!KINDS[s.kind]!.machine) this.wound(s, (masks ? 0.03 : 0.32) * much / RATE)
        if (!masks && !KINDS[s.kind]!.machine) s.pin = Math.max(s.pin, 15)
      }
    }
    this.clouds = this.clouds.filter(c => c.left > 0 && c.x > -50 && c.x < LONG + 50)
    for (const t of this.tunnels) {
      t.left--
      if (!t.heard && t.left < MINE_TIME * 0.55) {
        t.heard = true
        this.news.push({ type: 'digging', side: t.side, slot: t.slot })
      }
      if (this.squads.some(s => s.side !== t.side && s.kind === SAPPERS && s.post === t.slot && s.task === HOLDING) && this.rnd() < 0.0035) {
        t.left = -1
        this.news.push({ type: 'found', side: 1 - t.side, slot: t.slot })
      } else if (!t.left) {
        this.blow(t)
        t.left = -1
      }
    }
    this.tunnels = this.tunnels.filter(t => t.left > 0)
    for (const p of this.planes) {
      p.was = p.x
      p.x += p.way * 17
      const near = Math.abs(p.x - spot(this.front(1 - p.side)))
      if (p.down && near < 20) {
        this.news.push({ type: 'shotdown', side: p.side })
        p.end = p.x
        continue
      }
      for (const s of this.squads) {
        if (s.side === p.side || Math.abs(s.x - p.x) > 45) continue
        if (KINDS[s.kind]!.machine) this.wound(s, 1.2)
        else if (this.inTrench(s)) s.pin = Math.max(s.pin, 22)
        else this.wound(s, 0.5 * this.exposed(s))
      }
    }
    this.planes = this.planes.filter(p => (p.end - p.x) * p.way > 0)
  }
  private burst(x: number, reach: number, power: number, side: number) {
    const slot = this.slotAt(x)
    this.news.push({ type: 'shell', x, big: power > 1.2 })
    this.churn[slot] = Math.min(100, this.churn[slot]! + power * 0.9)
    for (let i = slot - 1; i <= slot + 1; i++) {
      const trench = this.trenches[i]
      if (!trench) continue
      const gap = Math.abs(x - spot(i))
      if (gap < 40) trench.whole = Math.max(0, trench.whole - power * (trench.level > 2 ? 2 : 3.5))
      if (gap < 75 && trench.side !== side) trench.wire = Math.max(0, trench.wire - power * 5)
      if (!trench.level && gap < 50) trench.work += 6
    }
    for (const s of this.squads) {
      const gap = Math.abs(s.x - x)
      if (gap > reach + 25 || s.gone) continue
      const level = this.inTrench(s) ? this.trenches[s.post]!.level : 0
      if (level) s.pin = Math.max(s.pin, PIN[level]!)
      if (gap < reach) this.wound(s, power * (1 - gap / reach) * this.exposed(s, true) * (0.5 + this.rnd()) * (this.knows(s.side, HELMETS) ? 0.75 : 1) * (s.side === side ? 0.3 : 1))
    }
  }
  private blow({ slot, side }: Tunnel) {
    const x = spot(slot), trench = this.trenches[slot]
    this.news.push({ type: 'mine', side, slot })
    this.churn[slot] = 100
    for (const s of this.squads) {
      const gap = Math.abs(s.x - x)
      if (gap < 60) this.wound(s, KINDS[s.kind]!.men * (0.6 + this.rnd() * 0.5))
      else if (gap < 260) s.pin = Math.max(s.pin, 70)
    }
    if (trench) Object.assign(trench, { level: slot === this.home(trench.side) ? 2 : Math.min(1, trench.level), work: 0, whole: 20, wire: 0 })
  }

  private bury() {
    if (this.squads.some(s => s.gone)) this.squads = this.squads.filter(s => !s.gone)
  }
  private judge(side: number) {
    const army = this.armies[side]!
    if (army.will < 30 && army.will + 0.2 >= 30 && !this.warned[side]) {
      this.warned[side] = true
      this.news.push({ type: 'shaky', side })
    }
    if (army.will <= 0 && this.won < 0) this.finish(this.armies[1 - side]!.will > army.will ? 1 - side : side, 'enough')
  }
  private readonly warned = [false, false]
  private finish(side: number, how: 'broken' | 'enough') {
    this.won = side
    this.end = how
    this.news.push({ type: 'peace' })
  }
}
