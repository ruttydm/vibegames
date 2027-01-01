/** Tread Lightly: two tinkers fetch copper pots off the sand, and the Landlady underneath goes for the loudest thing she hears.
 *  Only whole numbers, + - * /, floors and square roots, so every browser plays the same round. */

export const RATE = 20
export const W = 3200, H = 1800
/** Two minutes; level scores go on until the next pot is home, for two minutes at most. */
export const TIME = 120 * RATE, LAST = TIME * 2
/** So many points end it early. */
export const GOAL = 30
/** More than this and you can't see over them. */
export const ARMS = 5
/** What a trip is worth, by the pots you bring home at once. */
export const WORTH = [0, 1, 3, 6, 10, 15]
/** How far around her the Landlady grabs, and how long the sand swells before she does. */
export const GRAB = 205, SWELL = 12
/** How fast you run with so many pots. From three on you can't get out from right over her any more, so you have to see her coming. */
const HURRY = [25, 23, 20, 17, 15, 14]
const UP_TIME = 26, FLIGHT = 12, THROW_FAR = 640, REACH = 78, SHOVE = 84, AWAY = 46
const POTS = 8, POT_EVERY = 34

/** An order is a direction (0 is standing still, then clockwise from up), plus RUN while you hurry, or THROW. */
export const RUN = 9, THROW = 18
const STEP: [number, number][] = [[0, 0], [0, -256], [181, -181], [256, 0], [181, 181], [0, 256], [-181, 181], [-256, 0], [-181, -181]]

export interface Rock { x: number; y: number; r: number }
export interface Tinker {
  x: number; y: number
  /** Where they were a tick ago, for drawing in between */
  fromX: number; fromY: number
  dir: number
  face: number
  run: boolean
  pots: number
  score: number
  /** Ticks until they are back, after a visit to the Landlady */
  away: number
  /** Ticks in which nobody can shove them again */
  dazed: number
  /** How loud they are now */
  noise: number
  computer: boolean
}
export interface Pot { id: number; x: number; y: number }
export interface Flying { id: number; x: number; y: number; toX: number; toY: number; left: number }
export type News =
  | { type: 'pick' | 'throw' | 'caught'; team: number; x: number; y: number }
  | { type: 'home'; team: number; points: number; x: number; y: number }
  | { type: 'shove'; team: number; x: number; y: number }
  | { type: 'land' | 'swell' | 'grab'; x: number; y: number }

const camps: [Rock, Rock] = [{ x: 220, y: H / 2, r: 200 }, { x: W - 220, y: H / 2, r: 200 }]
/** Half of each desert; the other half is the same, turned around. */
const DESERTS: Rock[][] = [
  [{ x: 1600, y: 900, r: 140 }, { x: 930, y: 430, r: 120 }, { x: 1120, y: 1400, r: 110 }],
  [{ x: 1240, y: 900, r: 120 }, { x: 800, y: 320, r: 110 }, { x: 1500, y: 1520, r: 110 }],
  [{ x: 1600, y: 420, r: 130 }, { x: 980, y: 1000, r: 120 }, { x: 700, y: 1500, r: 100 }]
]

const clamp = (n: number, least: number, most: number) => n < least ? least : n > most ? most : n
const far = (ax: number, ay: number, bx: number, by: number) => Math.floor(Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)))
/** The direction, out of eight, that comes closest. */
export function toward(dx: number, dy: number) {
  const ax = Math.abs(dx), ay = Math.abs(dy)
  if (!ax && !ay) return 0
  if (ay * 5 < ax * 2) return dx > 0 ? 3 : 7
  if (ax * 5 < ay * 2) return dy > 0 ? 5 : 1
  return dx > 0 ? (dy > 0 ? 4 : 2) : (dy > 0 ? 6 : 8)
}

export class Desert {
  tick = 0
  /** -1 while it goes on, -2 for a draw, or the team that won */
  won = -1
  readonly rocks: Rock[]
  readonly tinkers: [Tinker, Tinker]
  readonly lady = { x: W / 2, y: 260, fromX: W / 2, fromY: 260, toX: W / 2, toY: 260, heard: 0, phase: 'prowl' as 'prowl' | 'swell' | 'up', left: 0 }
  pots: Pot[] = []
  flying: Flying[] = []
  news: News[] = []
  private next = 1
  private readonly waits = [0, 0]
  /** The pot each computer is after */
  private readonly aims = [0, 0]

  constructor(private seed: number, people: number, private readonly skill: number) {
    const half = DESERTS[this.rnd(DESERTS.length)]!
    this.rocks = [...camps, ...half, ...half.filter(({ x, y }) => x !== W / 2 || y !== H / 2).map(({ x, y, r }) => ({ x: W - x, y: H - y, r }))]
    const tinker = (team: number): Tinker => ({
      x: camps[team]!.x, y: H / 2, fromX: camps[team]!.x, fromY: H / 2, dir: 0, face: team ? 7 : 3, run: false, pots: 0, score: 0, away: 0, dazed: 0, noise: 0, computer: team >= people
    })
    this.tinkers = [tinker(0), tinker(1)]
    // The first pots lie fair: every one has a twin on the other side.
    for (let i = 0; i < POTS / 2; i++) {
      const { x, y } = this.spot()
      this.drop(x, y)
      this.drop(W - x, H - y)
    }
  }

  private rnd(n: number) {
    this.seed = this.seed * 16807 % 2147483647
    return this.seed % n
  }
  private spot() {
    for (;;) {
      const x = 620 + this.rnd(W - 1240), y = 130 + this.rnd(H - 260)
      if (!this.onRock(x, y, 60) && !this.onRock(W - x, H - y, 60)) return { x, y }
    }
  }
  private drop(x: number, y: number) {
    this.pots.push({ id: this.next++, x: clamp(x, 60, W - 60), y: clamp(y, 60, H - 60) })
  }
  onRock(x: number, y: number, more = 0) {
    return this.rocks.some(rock => (rock.x - x) * (rock.x - x) + (rock.y - y) * (rock.y - y) < (rock.r + more) * (rock.r + more))
  }
  home(team: number) {
    const camp = camps[team]!, { x, y } = this.tinkers[team]!
    return (camp.x - x) * (camp.x - x) + (camp.y - y) * (camp.y - y) < camp.r * camp.r
  }

  /** The computer takes over, or gives back. */
  hand(team: number, computer: boolean) {
    const tinker = this.tinkers[team]
    if (!tinker) return
    tinker.computer = computer
    tinker.dir = 0
    tinker.run = false
  }

  lead(team: number, order: number) {
    const tinker = this.tinkers[team]
    if (!tinker || this.won !== -1) return
    if (order === THROW) return this.toss(team)
    tinker.dir = order % RUN
    tinker.run = order >= RUN
    if (tinker.dir) tinker.face = tinker.dir
  }

  private toss(team: number) {
    const tinker = this.tinkers[team]!
    if (!tinker.pots || tinker.away) return
    tinker.pots--
    const [dx, dy] = STEP[tinker.face]!
    this.flying.push({
      id: this.next++, x: tinker.x, y: tinker.y, left: FLIGHT,
      toX: clamp(tinker.x + Math.floor(dx * THROW_FAR / 256), 60, W - 60), toY: clamp(tinker.y + Math.floor(dy * THROW_FAR / 256), 60, H - 60)
    })
    this.news.push({ type: 'throw', team, x: tinker.x, y: tinker.y })
  }

  /** Running gets slower with every pot; walking doesn't. */
  pace = ({ run, pots }: Tinker) => run ? HURRY[pots]! : 13
  loud = ({ dir, run, pots }: Tinker) => !dir ? 0 : run ? 44 + pots * 16 : 5 + pots * 8

  step() {
    if (this.won !== -1) return
    this.tick++
    this.tinkers.forEach((tinker, team) => {
      if (tinker.computer && !tinker.away) this.think(tinker, team)
      this.move(tinker, team)
    })
    this.shove()
    this.fly()
    this.prowl()
    this.tinkers.forEach((tinker, team) => this.gather(tinker, team))
    if (this.tick % POT_EVERY === 0 && this.pots.length < POTS) {
      const { x, y } = this.spot()
      this.drop(x, y)
    }
    const [a, b] = this.tinkers, late = this.tick >= TIME
    if (a.score !== b.score && (late || a.score >= GOAL || b.score >= GOAL)) this.won = a.score > b.score ? 0 : 1
    else if (this.tick >= LAST) this.won = -2
  }

  private move(tinker: Tinker, team: number) {
    tinker.fromX = tinker.x
    tinker.fromY = tinker.y
    tinker.noise = 0
    if (tinker.dazed) tinker.dazed--
    if (tinker.away) {
      if (--tinker.away) return
      Object.assign(tinker, { x: camps[team]!.x, y: H / 2, fromX: camps[team]!.x, fromY: H / 2 })
      return
    }
    const [dx, dy] = STEP[tinker.dir]!, pace = this.pace(tinker)
    tinker.x = clamp(tinker.x + Math.floor(dx * pace / 256 + 0.5), 50, W - 50)
    tinker.y = clamp(tinker.y + Math.floor(dy * pace / 256 + 0.5), 50, H - 50)
    if (!this.onRock(tinker.x, tinker.y)) tinker.noise = this.loud(tinker)
  }

  /** Run into the other one on the sand and a pot flies out of their arms. */
  private shove() {
    const [a, b] = this.tinkers
    if (a.away || b.away || far(a.x, a.y, b.x, b.y) > SHOVE) return
    const was = [a.run && a.dir > 0, b.run && b.dir > 0]
    this.tinkers.forEach((tinker, team) => {
      if (!was[1 - team] || tinker.dazed || !tinker.pots || this.onRock(tinker.x, tinker.y)) return
      tinker.pots--
      tinker.dazed = RATE
      const [dx, dy] = STEP[this.tinkers[1 - team]!.face]!
      this.flying.push({ id: this.next++, x: tinker.x, y: tinker.y, left: 7, toX: clamp(tinker.x + dx, 60, W - 60), toY: clamp(tinker.y + dy, 60, H - 60) })
      this.news.push({ type: 'shove', team, x: tinker.x, y: tinker.y })
    })
  }

  private fly() {
    for (const pot of this.flying) {
      pot.x += Math.floor((pot.toX - pot.x) / pot.left)
      pot.y += Math.floor((pot.toY - pot.y) / pot.left)
      if (--pot.left) continue
      this.drop(pot.toX, pot.toY)
      this.news.push({ type: 'land', x: pot.toX, y: pot.toY })
      this.hear(230, pot.toX, pot.toY)
    }
    this.flying = this.flying.filter(({ left }) => left > 0)
  }

  /** She goes for what sounds loudest from where she is, until something louder comes along. */
  private hear(noise: number, x: number, y: number) {
    const { lady } = this
    if (!noise || lady.phase !== 'prowl') return
    const heard = Math.floor(noise * 900 / (900 + far(lady.x, lady.y, x, y)))
    if (heard > lady.heard) Object.assign(lady, { heard, toX: x, toY: y })
  }

  private prowl() {
    const { lady } = this
    lady.fromX = lady.x
    lady.fromY = lady.y
    if (lady.phase === 'swell') {
      if (--lady.left) return
      lady.phase = 'up'
      lady.left = UP_TIME
      this.news.push({ type: 'grab', x: lady.x, y: lady.y })
      this.tinkers.forEach((tinker, team) => {
        if (!tinker.away && far(lady.x, lady.y, tinker.x, tinker.y) < GRAB && !this.onRock(tinker.x, tinker.y)) this.grab(tinker, team)
      })
      return
    }
    if (lady.phase === 'up') {
      if (--lady.left) return
      lady.phase = 'prowl'
      lady.heard = 0
      this.wander()
    }
    // Who is asked first changes every tick, so a tie is nobody's advantage.
    for (const i of this.tick % 2 ? [0, 1] : [1, 0]) this.hear(this.tinkers[i]!.noise, this.tinkers[i]!.x, this.tinkers[i]!.y)
    const way = far(lady.x, lady.y, lady.toX, lady.toY), pace = lady.heard > 8 ? 23 + Math.floor(this.tick / 600) : 8
    if (way <= pace) {
      lady.x = lady.toX
      lady.y = lady.toY
      // She can't come up through stone.
      if (lady.heard > 8 && !this.onRock(lady.x, lady.y)) {
        lady.phase = 'swell'
        lady.left = SWELL
        this.news.push({ type: 'swell', x: lady.x, y: lady.y })
      } else {
        lady.heard = 0
        this.wander()
      }
      return
    }
    lady.x += Math.floor((lady.toX - lady.x) * pace / way + 0.5)
    lady.y += Math.floor((lady.toY - lady.y) * pace / way + 0.5)
    lady.heard = Math.max(1, lady.heard - 1)
  }
  private wander() {
    this.lady.toX = 500 + this.rnd(W - 1000)
    this.lady.toY = 200 + this.rnd(H - 400)
  }

  /** She doesn't like the taste: you fly home, and your pots stay. */
  private grab(tinker: Tinker, team: number) {
    for (; tinker.pots; tinker.pots--) this.drop(tinker.x - 170 + this.rnd(340), tinker.y - 170 + this.rnd(340))
    tinker.away = AWAY
    tinker.noise = 0
    this.news.push({ type: 'caught', team, x: tinker.x, y: tinker.y })
  }

  private gather(tinker: Tinker, team: number) {
    if (tinker.away) return
    const at = tinker.pots >= ARMS || tinker.dazed ? -1 : this.pots.findIndex(pot => far(pot.x, pot.y, tinker.x, tinker.y) < REACH)
    if (at >= 0) {
      this.pots.splice(at, 1)
      tinker.pots++
      this.news.push({ type: 'pick', team, x: tinker.x, y: tinker.y })
    }
    // A pot you pick up at home counts at once, also in the very last tick.
    if (!tinker.pots || !this.home(team)) return
    const points = WORTH[tinker.pots]!
    tinker.score += points
    tinker.pots = 0
    this.news.push({ type: 'home', team, points, x: tinker.x, y: tinker.y })
  }

  // ---------------------------------------------------------------- the computer

  private think(me: Tinker, team: number) {
    const sly = this.skill > 0
    const { lady } = this
    // The sly one jumps as soon as the sand moves, after a human sort of pause.
    if (this.tick % (sly ? 4 : 11) !== team && !(sly && lady.phase === 'swell' && lady.left === SWELL - 3)) return
    const rival = this.tinkers[1 - team]!, camp = camps[team]!
    const near = far(me.x, me.y, lady.x, lady.y), safe = this.onRock(me.x, me.y)
    const go = (x: number, y: number, run: boolean) => this.lead(team, toward(x - me.x, y - me.y) + (run ? RUN : 0))
    // The sand swells: get out from over her.
    if (lady.phase === 'swell' && near < GRAB + 60 && !safe) {
      // Not always the same way, or the two of them can dance on one spot for the whole round.
      const out = toward(me.x - lady.x, me.y - lady.y) || toward(camp.x - me.x, camp.y - me.y) || 1
      return this.lead(team, (out + 6 + this.rnd(3)) % 8 + 1 + RUN)
    }
    const hunted = lady.phase === 'prowl' && lady.heard > 8 && near < (sly ? 620 : 380) && far(me.x, me.y, lady.toX, lady.toY) < 260
    const late = TIME - this.tick < 14 * RATE, full = me.pots >= (sly ? 3 + (this.tick >> 8) % 2 : 2) || (me.pots > 0 && late)
    // With empty hands you outrun her. With pots you need stone under your feet, or something else for her to listen to.
    if (hunted && !safe && me.pots) {
      if (sly && me.pots > 1 && near < 420 && this.rnd(4) === 0) {
        me.face = toward(rival.x - me.x, rival.y - me.y) || me.face
        this.toss(team)
      }
      const rock = this.rocks.reduce((best, rock) => far(rock.x, rock.y, me.x, me.y) - rock.r < far(best.x, best.y, me.x, me.y) - best.r ? rock : best)
      return go(rock.x, rock.y, true)
    }
    // On stone she can't hear you, so let her pass. Not for ever.
    if (safe && me.pots && near < 560 && lady.phase === 'prowl' && this.waits[team]! < 18) {
      this.waits[team]!++
      return this.lead(team, 0)
    }
    if (!safe) this.waits[team] = 0
    if (full) return go(camp.x, camp.y, near > 1300 && me.pots < 3)
    let best: Pot | undefined, least = Infinity
    for (const pot of this.pots) {
      const way = far(pot.x, pot.y, me.x, me.y), theirs = far(pot.x, pot.y, rival.x, rival.y)
      const cost = way + (theirs < way ? 300 : 0) + (far(pot.x, pot.y, lady.x, lady.y) < 400 ? 500 : 0) - (pot.id === this.aims[team] ? 650 : 0) + Math.floor(far(pot.x, pot.y, camp.x, camp.y) / 4)
      if (cost < least) [best, least] = [pot, cost]
    }
    // Stick to it, or she chases you back and forth between two pots.
    this.aims[team] = best?.id ?? 0
    if (best) go(best.x, best.y, !me.pots && (hunted || near > (sly ? 800 : 1100)))
    else if (me.pots) go(camp.x, camp.y, false)
    else this.lead(team, 0)
  }

  checksum() {
    return JSON.stringify([this.tick, this.seed, this.won, this.tinkers, this.lady, this.pots, this.flying])
  }
}
