import { think, type Mind } from './bot'
import { FULL, gap, Ground, near, OPEN, unit, type Rock } from './ground'
import { TURN, type Order, type Setup } from './room'
import { BEETLE, BEETLES, CHOICE, CROWD, GATES, GOLD, HERO, HOLD, JACKET, KINDS, KNOTS, LANDMARKS, LONG, PUDDLE, RATE, RED, ROTTER, ROUND, SEAM, SPROUT, SPUDLING, TALKER, TRUCE, WALK, WATER, WIDE, ZONE, ZONES, type Team } from './rules'
import { aftermath, SCENES, type SceneId } from './script'

// Every browser runs this from the same seed and orders, so there is no Math.random in here and no maths
// that browsers round differently: only + - * / and square roots.

export type HeroState = 'under' | 'rise' | 'up' | 'dive' | 'dizzy'
export interface Clan {
  team: Team
  computer: boolean
  /** The player is there; a computer never votes to skip a scene */
  water: number
  /** Troops that still grow double size, from compost */
  big: number
  drip: number
  x: number; y: number; px: number; py: number
  /** Where the hero looks */
  dx: number; dy: number
  digging: boolean
  state: HeroState
  /** Time in the sun, 0 to 1: at 1 a potato is green and dizzy */
  sun: number
  /** Ticks left that the hero can't do anything */
  stun: number
  cool: number
  slam: number
  hitAt: number
  /** Place in CHOICE of this act */
  kind: number
  order: Order
  /** Counters of the last order that was carried out */
  done: [number, number, number, number]
  meter: number
  wins: number
  lesson: number
  skip: boolean
  pushed: number
  lead: boolean
  fakeAt: number
  /** A root needs a while before it can flood again */
  floodAt: number
  bump: number
  mind: Mind
}
export const TUNNEL = 0, WAIT = 1, HILL = 2, DUCK = 3, SAP = 4
export interface Unit {
  id: number; team: number; kind: number; big: boolean
  x: number; y: number; px: number; py: number
  hp: number; state: number; exit: number
  /** Facing, -1 or 1 */
  dir: number
  stun: number; cool: number; hurt: number; born: number; fights: number
  goal: [number, number]
}
export interface Exit { id: number; team: number; x: number; y: number; map: Int16Array; version: number; /** Somebody burst out here, so the hill has a hole */ used: boolean; shut: number }
export interface Sprout { id: number; team: number; x: number; fake: boolean; exit: number; born: number; until: number; lesson?: boolean }
export interface Cloud { x: number; team: number; until: number }
export interface Flood { team: number; x: number; y: number; map: Int16Array; reach: number; until: number }
export interface Knot { x: number; y: number; owner: number; tap: number; by: number; map: Int16Array; version: number }
export interface Gate { x: number; hp: number }
export interface Heap { x: number; place: number; ripe: number; hold: number }
export interface Machine {
  x: number; from: number; to: number; moved: number
  /** 0 on the grass, 1 up to its axles */
  sink: number; support: number
  spikes: { x: number; at: number; done: boolean }[]
  next: number; radiator: number; openAgain: number; stalled: number
}
export type NewsType = 'sprout' | 'burst' | 'ambush' | 'stomp' | 'fooled' | 'fade' | 'hit' | 'fell' | 'slam' | 'heroUp' | 'heroDown' | 'green' | 'grow' | 'dry' | 'noExit' | 'exit' | 'pocket' | 'drained' | 'flood' | 'geyser' | 'washed' | 'bump' | 'thief'
  | 'compost' | 'grabbed' | 'headlights' | 'sweep' | 'clear' | 'caught' | 'beetles' | 'gate' | 'knot' | 'lead' | 'tenLeft' | 'honk' | 'spike' | 'radiator' | 'stalled' | 'joined' | 'crossing' | 'boulder' | 'smash' | 'push' | 'heave' | 'sinking' | 'refill'
  | 'swayed' | 'stink' | 'stage' | 'beat' | 'result' | 'switch'
/** What everybody may know, however deep it happens */
const DEEP_NEWS: NewsType[] = ['knot', 'joined', 'crossing', 'boulder', 'push', 'smash', 'heave', 'spike']
export interface News { type: NewsType; team: number; x: number; y: number; n: number }

export type Mode = 'scene' | 'play' | 'result' | 'end'
export type Step = 'join' | 'under' | 'jam' | 'boulder'
export interface Stage { mode: Mode; act: number; scene?: SceneId; t: number; /** Ticks until this is over by itself, 0 when it waits */ length: number; round: number }

const sceneTicks = (id: SceneId) => SCENES[id].reduce((sum, { time }) => sum + Math.round(time * RATE), 0)
export const WARN = 78, SWEEP = 96
const press = (now: number, before: number) => (now - before + TURN) % TURN

export class Furrow {
  /** Beats played, also while paused */
  beats = 0
  tick = 0
  paused = false
  ground!: Ground
  clans: [Clan, Clan]
  units: Unit[] = []
  exits: Exit[] = []
  sprouts: Sprout[] = []
  clouds: Cloud[] = []
  floods: Flood[] = []
  knots: Knot[] = []
  gates: Gate[] = []
  heap?: Heap
  heaps = 0
  lights?: { at: number; dir: number }
  machine?: Machine
  stage: Stage = { mode: 'scene', act: 0, scene: 'prologue', t: 0, length: 0, round: 1 }
  step5: Step = 'join'
  zone = 0
  joined = false
  /** The trench fell in act 3, so the machine gives less time */
  hurried = false
  /** Who won the last round: a team, or -1 for nobody */
  won = -1
  news: News[] = []
  private ids = 1
  private s: number
  private ahead = -1

  constructor(seed: number, readonly people: number, readonly setup: Setup) {
    this.s = Math.abs(Math.floor(seed)) % 2147483646 + 1
    this.clans = [this.clan(RED), this.clan(GOLD)]
    if (setup.act) this.scene(`act${setup.act}` as SceneId, setup.act)
    else this.scene('prologue', 0)
  }

  rnd = () => {
    this.s = this.s * 16807 % 2147483647
    return this.s / 2147483647
  }
  private clan(team: Team): Clan {
    return {
      team, computer: team >= this.people, water: WATER.start, big: 0, drip: 0, x: 0, y: 0, px: 0, py: 0, dx: 0, dy: 1, digging: false, state: 'under', sun: 0, stun: 0, cool: 0, slam: -99, hitAt: -99,
      kind: 0, order: [0, 0, 0, 0, 0, 0, 0, 0], done: [0, 0, 0, 0], meter: 0, wins: 0, lesson: 0, skip: false, pushed: -99, lead: false, fakeAt: -99, floodAt: -999, bump: 0, mind: {}
    }
  }
  get wide() {
    return this.ground.wide
  }
  get playing() {
    return this.stage.mode === 'play'
  }
  /** Both clans on one side: acts 3 and 5 */
  get truce() {
    return this.stage.act === 3 || this.stage.act === 5
  }
  get choice() {
    return CHOICE[this.stage.act]!
  }
  foes(a: number, b: number) {
    return a !== b && (!this.truce || a === BEETLES || b === BEETLES)
  }
  /** Down there it is a secret: nothing on the hill may show it, and the TV stays silent. */
  buried({ type, x, y }: News) {
    return !DEEP_NEWS.includes(type) && y > this.ground.lid(x) + 1.5
  }
  tell(type: NewsType, team = -1, x = 0, y = 0, n = 0) {
    this.news.push({ type, team, x, y, n })
  }

  // ---------------------------------------------------------------- orders

  lead(team: number, order: Order) {
    const clan = this.clans[team]
    if (clan) clan.order = order
  }
  hand(team: number, computer: boolean) {
    const clan = this.clans[team]
    if (!clan) return
    clan.computer = computer
    clan.mind = {}
    // Somebody new counts from where the last one stopped.
    clan.order = [clan.order[0], clan.order[1], 0, clan.order[3], ...clan.done]
  }

  // ---------------------------------------------------------------- the story

  private scene(scene: SceneId, act: number) {
    const keep = scene === 'sunk1' || scene === 'sunk2' || scene === 'collapse' || scene === 'epilogue'
    if (!keep) this.lay(act)
    this.stage = { mode: 'scene', act, scene, t: 0, length: sceneTicks(scene), round: 1 }
    for (const clan of this.clans) {
      clan.skip = false
      if (!keep) clan.wins = 0
    }
    this.tell('stage')
  }
  private play(act: number, round = 1) {
    // The scene before the first round already has its soil.
    if (round > 1) this.lay(act)
    this.stage = { mode: 'play', act, t: 0, length: act === 3 ? TRUCE : act === 0 || act === 5 ? 0 : ROUND, round }
    this.ahead = -1
    for (const clan of this.clans) if (this.won === clan.team && round > 1) clan.water = WATER.edge
    this.tell('stage')
  }
  /** New soil for a new round. */
  private lay(act: number) {
    this.ground = new Ground(act === 5 ? LONG : WIDE, act, this.rnd)
    this.units = []
    this.exits = []
    this.sprouts = []
    this.clouds = []
    this.floods = []
    this.heap = undefined
    this.heaps = 0
    this.lights = undefined
    this.machine = undefined
    this.gates = act === 3 ? GATES.map(x => ({ x, hp: 140 })) : []
    this.knots = act === 4 ? KNOTS.map(([x, y]) => ({ x, y, owner: -1, tap: 0, by: -1, map: new Int16Array(this.ground.w * this.ground.h), version: 0 })) : []
    // A hollow around each knot, so you see from the start where they are.
    for (const { x, y } of this.knots) this.ground.dig(x, y, 2.7, FULL, -1, true)
    this.joined = act === 3
    for (const clan of this.clans) {
      const [x, y] = this.ground.homes[clan.team]!
      Object.assign(clan, { x, y, px: x, py: y, state: 'under', sun: 0, stun: 0, cool: 0, water: WATER.start + (act === 3 ? 3 : 0), big: 0, meter: 0, kind: 0, digging: false, bump: 0, mind: {} })
    }
    if (act === 5) {
      this.zone = 0
      this.step5 = 'join'
      this.machine = { x: -24, from: -24, to: -24, moved: 0, sink: 0, support: 1, spikes: [], next: 0, radiator: 0, openAgain: 0, stalled: 0 }
    }
    if (act === 0) for (const team of [RED, GOLD]) this.sprouts.push({ id: this.ids++, team: BEETLES + 1 + team, x: WIDE / 2 + (team ? 8 : -8), fake: false, exit: -1, born: 0, until: 1e9, lesson: true })
  }
  /** `won` is a team, -1 for nobody, or 2 for both together. */
  private finish(won: number) {
    const { act, round } = this.stage
    this.won = won
    if (won === RED || won === GOLD) this.clans[won].wins++
    this.stage = { mode: 'result', act, t: 0, length: Math.round(aftermath(act, won).time * RATE), round }
    for (const clan of this.clans) clan.skip = false
    this.tell('result', won)
  }
  private next() {
    const { mode, act, scene, round } = this.stage
    if (mode === 'scene') {
      if (scene === 'sunk1' || scene === 'sunk2') {
        this.stage = { mode: 'play', act, t: 0, length: 0, round: this.zone + 1 }
        this.arrive()
        this.tell('stage')
      } else if (scene === 'collapse') this.scene('epilogue', 5)
      else if (scene === 'epilogue') {
        this.stage = { mode: 'end', act, t: 0, length: 0, round }
        this.tell('stage')
      } else this.play(act)
      return
    }
    if (mode === 'result') {
      if ((act === 1 || act === 2) && round < 3 && this.clans.every(({ wins }) => wins < 2)) return this.play(act, round + 1)
      if (act === 4) for (const clan of this.clans) clan.lead = this.won === clan.team
      return this.scene(`act${act + 1}` as SceneId, act + 1)
    }
    if (act === 0) this.scene('act1', 1)
  }

  // ---------------------------------------------------------------- one tick

  step() {
    this.beats++
    for (const clan of this.clans) {
      if (clan.computer) continue
      const n = press(clan.order[7], clan.done[3])
      clan.done[3] = clan.order[7]
      if (n % 2) this.paused = !this.paused
    }
    if (this.paused) return
    this.tick++
    const { stage } = this
    stage.t++
    for (const clan of this.clans) {
      clan.px = clan.x
      clan.py = clan.y
    }
    for (const unit of this.units) {
      unit.px = unit.x
      unit.py = unit.y
    }
    if (stage.mode === 'end') return this.presses(() => {})
    if (stage.mode !== 'play') {
      this.presses((clan, space) => {
        if (space && stage.t > 12) clan.skip = true
      })
      const there = this.clans.filter(({ computer }) => !computer)
      if (stage.t >= stage.length || (there.length && there.every(({ skip }) => skip))) this.next()
      return
    }
    for (const clan of this.clans) if (clan.computer) clan.order = think(this, clan)
    this.presses((clan, space, fake, pop) => {
      clan.kind = Math.min(clan.order[3], this.choice.length - 1)
      if (clan.stun > 0 || clan.state === 'dizzy') {
        // Roots still listen while the hero sees stars.
        if (space && clan.state !== 'up') this.grow(clan)
        return
      }
      if (pop) this.pop(clan)
      for (let i = 0; i < Math.min(space, 3); i++) this.act(clan)
      if (fake) this.fake(clan)
    })
    this.water()
    for (const clan of this.clans) this.hero(clan)
    this.meet()
    this.routes()
    this.floodOn()
    for (const unit of this.units) if (unit.hp > 0) this.move(unit)
    this.sproutOn()
    this.clouds = this.clouds.filter(({ until }) => until > this.tick)
    for (const unit of this.units) if (unit.hp <= 0) this.tell('fell', unit.team, unit.x, unit.y, unit.kind)
    this.units = this.units.filter(({ hp }) => hp > 0)
    if (this.stage === stage) this.rules()
  }
  private presses(carry: (clan: Clan, space: number, fake: number, pop: number) => void) {
    for (const clan of this.clans) {
      const { order, done } = clan, space = press(order[4], done[0]), fake = press(order[5], done[1]), pop = press(order[6], done[2])
      clan.done = [order[4], order[5], order[6], done[3]]
      carry(clan, space, fake, pop)
    }
  }

  // ---------------------------------------------------------------- the hero

  private hero(clan: Clan) {
    const { ground } = this, [ox, oy, hold] = clan.order, tx = ox / 8, ty = oy / 8
    clan.cool--
    clan.bump--
    clan.digging = false
    if (clan.state !== 'up') clan.sun = Math.max(0, clan.sun - 1 / HERO.shade)
    if (clan.stun > 0) {
      clan.stun--
      if (clan.state === 'dizzy' && !clan.stun) {
        const [x, y] = ground.homes[clan.team]!
        Object.assign(clan, { state: 'under', x, y, px: x, py: y, sun: .35 })
      }
      return
    }
    if (clan.state === 'up') {
      const dx = tx - clan.x
      if (Math.abs(dx) > .4) {
        clan.dx = dx > 0 ? 1 : -1
        clan.x += Math.max(-1, Math.min(1, dx)) * HERO.hill / RATE
      }
      clan.x = Math.max(2, Math.min(this.wide - 2, clan.x))
      clan.y = ground.lid(clan.x)
      if (this.stage.act !== 0) clan.sun += 1 / HERO.sun
      if (clan.sun >= 1) return this.dizzy(clan)
      if (clan.cool <= 0) {
        const foe = this.units.find(u => this.foes(u.team, clan.team) && u.state === HILL && Math.abs(u.x - clan.x) < 2.8)
        if (foe) {
          this.hurt(foe, HERO.hit, foe.x > clan.x ? 1 : -1)
          clan.cool = 11
          clan.hitAt = this.tick
        }
      }
      const rival = this.clans[1 - clan.team]!
      if (!this.truce && rival.state === 'up' && Math.abs(rival.x - clan.x) < 2.6 && clan.cool <= 0) {
        rival.sun += .07
        clan.cool = 11
        clan.hitAt = this.tick
        this.tell('hit', rival.team, rival.x, rival.y, 9)
      }
      return
    }
    if (clan.state === 'rise') {
      clan.y -= HERO.rise / RATE
      this.push(clan)
      ground.dig(clan.x, clan.y, HERO.reach, FULL, clan.team)
      clan.dy = -1
      const lid = ground.lid(clan.x)
      if (clan.y > lid + .6) return
      clan.y = lid
      clan.state = 'up'
      clan.cool = 8
      this.exit(clan.team, clan.x, true)
      ground.dig(clan.x, lid + 1, 2, FULL, clan.team)
      this.tell('heroUp', clan.team, clan.x, clan.y)
      this.blow(clan, 3.6, 12)
      return
    }
    if (clan.state === 'dive') {
      clan.y += 22 / RATE
      ground.dig(clan.x, clan.y, HERO.reach, FULL, clan.team)
      this.push(clan)
      if (clan.y > ground.lid(clan.x) + 4) clan.state = 'under'
      return
    }
    // Under the ground: go where the pointer is, through whatever is in the way.
    const far = gap(tx, ty, clan.x, clan.y)
    if (hold && far > .7) {
      const [dx, dy] = unit(tx - clan.x, ty - clan.y), speed = this.pace(clan, dx, dy), go = Math.min(far, speed / RATE)
      clan.dx = dx
      clan.dy = dy
      clan.x += dx * go
      clan.y += dy * go
      this.push(clan)
      const loose = ground.dig(clan.x, clan.y, HERO.reach, 95, clan.team)
      clan.digging = loose > 60
      const lid = ground.lid(clan.x)
      if (clan.y < lid + 2.8) {
        ground.dig(clan.x, lid + .9, 1.7, 120, clan.team)
        this.exit(clan.team, clan.x, false)
      }
    }
    const before = clan.px < SEAM, after = clan.x < SEAM
    if (this.stage.act === 5 && before !== after) this.tell('crossing', clan.team, clan.x, clan.y)
    if (this.tick % 3 === 0) ground.look(clan.team, clan.x, clan.y, 8)
    if (clan.cool <= 0) {
      const foe = this.units.find(u => this.foes(u.team, clan.team) && u.state < HILL && near(u.x, u.y, clan.x, clan.y, 2.9))
      if (foe) {
        this.hurt(foe, HERO.hit, foe.x > clan.x ? 1 : -1)
        clan.cool = 11
        clan.hitAt = this.tick
      }
    }
  }
  /** How fast the hero goes this way, in units a second. The screen asks the same, to dig ahead of the server. */
  pace(clan: Pick<Clan, 'x' | 'y' | 'team' | 'lead'>, dx: number, dy: number, soil = this.ground.density(clan.x, clan.y, dx, dy)) {
    const [dense, hard] = soil, helper = this.stage.act === 5 && !clan.lead
    return (HERO.free * (1 - dense) + (hard > 2 ? HERO.packed : hard > 1 ? HERO.clay : HERO.loam) * dense) * (helper ? 1.25 : 1)
  }
  /** Stones don't give way: slide around them. Stay in the field and under the grass. */
  push(at: { x: number; y: number; state?: HeroState | number }, size = 1.55) {
    const { ground } = this
    for (const rock of ground.rocks) {
      const reach = rock.r + size
      if (!near(rock.x, rock.y, at.x, at.y, reach)) continue
      const [dx, dy] = at.x === rock.x && at.y === rock.y ? [1, 0] : unit(at.x - rock.x, at.y - rock.y)
      at.x = rock.x + dx * reach + (Math.abs(dx) < .1 ? .06 : 0)
      at.y = rock.y + dy * reach
    }
    at.x = Math.max(2, Math.min(ground.wide - 2, at.x))
    at.y = Math.min(40, at.y)
    if (at.state !== 'rise' && at.state !== 'dive') at.y = Math.max(ground.lid(at.x) + 2.2, at.y)
  }
  private dizzy(clan: Clan) {
    clan.sun = 1
    clan.state = 'dizzy'
    clan.stun = HERO.dizzy
    this.tell('green', clan.team, clan.x, clan.y)
  }
  private pop(clan: Clan) {
    if (this.stage.act === 4) return
    if (clan.state === 'under') {
      clan.state = 'rise'
      this.tell('heroDown', clan.team, clan.x, clan.y, 1)
    } else if (clan.state === 'up') {
      clan.state = 'dive'
      this.exit(clan.team, clan.x, true)
      this.tell('heroDown', clan.team, clan.x, clan.y)
    }
  }
  /** Space: it does what makes sense where you are. */
  private act(clan: Clan) {
    if (clan.state === 'up') return this.slam(clan)
    if (clan.state !== 'under') return this.grow(clan)
    const rock = this.rockNear(clan)
    if (rock) return this.smash(clan, rock)
    if (this.canFlood(clan)) return this.flood(clan)
    this.grow(clan)
  }
  rockNear(clan: Clan) {
    return this.stage.act === 5 && clan.state === 'under' ? this.ground.rocks.find(r => r.hp && (r.last ? this.step5 === 'boulder' : r.x > ZONES[this.zone]! - ZONE.half && r.x < ZONES[this.zone]! + ZONE.half) && near(r.x, r.y, clan.x, clan.y, r.r + 3.4)) : undefined
  }
  /** In a tunnel that the other clan dug */
  canFlood(clan: Clan) {
    if (this.truce || this.stage.act === 0 || clan.state !== 'under' || this.tick - clan.floodAt < WATER.floodRest) return false
    let theirs = 0
    const theirBit = 2 - clan.team
    this.ground.each(clan.x, clan.y, 2.6, (i) => {
      if (this.ground.by[i] === theirBit && this.ground.soil[i]! < OPEN) theirs++
    })
    return theirs > 7
  }

  private slam(clan: Clan) {
    if (this.tick - clan.slam < HERO.slam) return
    clan.slam = this.tick
    this.tell('slam', clan.team, clan.x, clan.y)
    this.blow(clan, HERO.slamReach * (clan.lead ? 1.3 : 1), HERO.slamHit * (clan.lead ? 1.5 : 1))
    for (const sprout of this.sprouts) {
      if (Math.abs(sprout.x - clan.x) > HERO.slamReach || sprout.until <= this.tick) continue
      if (sprout.lesson) {
        if (sprout.team !== BEETLES + 1 + clan.team) continue
        sprout.until = this.tick
        this.tell('stomp', clan.team, sprout.x, clan.y)
        continue
      }
      if (!this.foes(sprout.team, clan.team)) continue
      sprout.until = this.tick
      if (sprout.fake) {
        clan.stun = 72
        const other = this.clans[sprout.team]!
        other.water = Math.min(WATER.most, other.water + 3)
        for (const unit of this.units) if (unit.team === clan.team && unit.state === HILL && Math.abs(unit.x - sprout.x) < 8) unit.stun = 66
        this.tell('fooled', clan.team, sprout.x, clan.y)
      } else {
        let lost = 0
        for (const unit of this.units) if (unit.exit === sprout.exit && unit.state === WAIT && unit.team === sprout.team) {
          unit.hp = 0
          lost++
        }
        const exit = this.exits.find(({ id }) => id === sprout.exit)
        if (exit) exit.shut = this.tick + 4 * RATE
        this.tell('stomp', clan.team, sprout.x, clan.y, lost)
      }
    }
    const { machine } = this
    if (machine && machine.radiator > this.tick && Math.abs(clan.x - machine.x) < 12) {
      machine.radiator = 0
      machine.stalled = this.tick + (clan.lead ? 11 : 8) * RATE
      machine.spikes = []
      machine.next = machine.stalled + 60
      this.tell('stalled', clan.team, machine.x, clan.y)
    }
  }
  private blow(clan: Clan, reach: number, hit: number) {
    for (const unit of this.units) {
      if (!this.foes(unit.team, clan.team) || unit.state !== HILL || Math.abs(unit.x - clan.x) > reach) continue
      this.hurt(unit, hit, unit.x > clan.x ? 1 : -1)
      unit.x = Math.max(1, Math.min(this.wide - 1, unit.x + (unit.x > clan.x ? 2.6 : -2.6)))
      unit.stun = Math.max(unit.stun, 18)
    }
    const rival = this.clans[1 - clan.team]!
    if (!this.truce && rival.state === 'up' && Math.abs(rival.x - clan.x) < reach) {
      rival.sun += .16
      rival.stun = 12
      rival.x = Math.max(2, Math.min(this.wide - 2, rival.x + (rival.x > clan.x ? 3 : -3)))
    }
  }
  private smash(clan: Clan, rock: Rock) {
    if (this.tick - clan.slam < 14) return
    clan.slam = this.tick
    if (!rock.last) {
      rock.hp! -= clan.lead ? 2 : 1
      this.tell(rock.hp! > 0 ? 'push' : 'smash', clan.team, rock.x, rock.y, Math.max(0, rock.hp!))
      if (rock.hp! <= 0) this.crumble(rock)
      return
    }
    clan.pushed = this.tick
    if (this.tick - this.clans[1 - clan.team]!.pushed > 16) return this.tell('push', clan.team, rock.x, rock.y, rock.hp)
    for (const one of this.clans) one.pushed = -99
    rock.hp!--
    this.tell('heave', -1, rock.x, rock.y, rock.hp)
  }
  private crumble(rock: Rock) {
    const { ground } = this
    ground.rocks = ground.rocks.filter(one => one !== rock)
    ground.each(rock.x, rock.y, rock.r + .6, (i) => {
      ground.soil[i] = 0
      ground.by[i]! |= 3
    })
    ground.version++
  }
  /** Two heroes in one tunnel: the one on the wrong side gets thrown out. */
  private meet() {
    const [a, b] = this.clans, { x: ax, y: ay } = a
    if (this.truce || this.stage.act === 0 || a.state !== 'under' || b.state !== 'under' || a.bump > 0 || !near(ax, ay, b.x, b.y, 3)) return
    a.bump = b.bump = 50
    const middle = this.wide / 2, loser = ax > middle && b.x > middle ? a : ax < middle && b.x < middle ? b : undefined
    for (const clan of this.clans) {
      const other = clan === a ? b : a, [dx, dy] = unit(clan.px - other.px || (clan === a ? -1 : 1), clan.py - other.py)
      clan.stun = clan === loser ? 45 : 14
      const jump = clan === loser ? 4 : 1.5
      for (let i = 0; i < jump * 2; i++) {
        if (!this.ground.open(clan.x + dx * .5, clan.y + dy * .5)) break
        clan.x += dx * .5
        clan.y += dy * .5
      }
    }
    if (loser) {
      const take = Math.min(2, loser.water), winner = this.clans[1 - loser.team]!
      loser.water -= take
      winner.water = Math.min(WATER.most, winner.water + take)
    }
    this.tell('bump', loser ? loser.team : -1, (ax + b.x) / 2, (ay + b.y) / 2)
  }

  // ---------------------------------------------------------------- water, roots and leaves

  private water() {
    const { ground } = this, behind = this.stage.act === 1 || this.stage.act === 2 ? this.clans[0].meter < this.clans[1].meter ? RED : this.clans[0].meter > this.clans[1].meter ? GOLD : -1 : -1
    for (const clan of this.clans) {
      const pace = this.stage.act === 0 ? 60 : WATER.drip * (clan.team === behind ? .8 : 1) * (this.stage.act === 1 ? .9 : 1)
      if (++clan.drip >= pace) {
        clan.drip = 0
        if (clan.water < WATER.most) clan.water++
      }
      const rival = this.clans[1 - clan.team]!, [hx, hy] = ground.homes[clan.team]!
      if (this.foes(0, 1) && this.stage.act && rival.state === 'under' && !rival.stun && near(rival.x, rival.y, hx, hy, 4.6)) {
        if (this.tick % 90 === 0) this.tell('thief', clan.team, hx, hy)
        if (this.tick % 15 === 0 && clan.water > 0 && rival.water < WATER.most) {
          clan.water--
          rival.water++
        }
      }
    }
    for (const pocket of ground.pockets) {
      if (pocket.left <= 0) continue
      const close = this.clans.filter(c => c.state === 'under' && near(c.x, c.y, pocket.x, pocket.y, pocket.r + 2.3))
      if (close.length === 1 && close[0]!.team !== pocket.owner) {
        pocket.owner = close[0]!.team
        pocket.tapped = this.tick
        this.tell('pocket', pocket.owner, pocket.x, pocket.y, pocket.compost ? 1 : 0)
        ground.dig(pocket.x, pocket.y, pocket.r + .4, FULL, pocket.owner, true)
      }
      if (pocket.owner < 0 || (this.tick - pocket.tapped) % 12) continue
      const clan = this.clans[pocket.owner]!
      if (!pocket.compost && clan.water >= WATER.most) continue
      pocket.left--
      if (!pocket.compost) clan.water++
      else if (!pocket.left) clan.big = 5
      if (!pocket.left) this.tell('drained', pocket.owner, pocket.x, pocket.y, pocket.compost ? 1 : 0)
    }
  }
  exit(team: number, x: number, used: boolean) {
    const { ground } = this, mine = this.exits.filter(e => e.team === team), old = mine.find(e => Math.abs(e.x - x) < 4)
    if (old) {
      old.used ||= used
      return old
    }
    if (mine.length >= 5) this.exits.splice(this.exits.indexOf(mine[0]!), 1)
    const exit: Exit = { id: this.ids++, team, x, y: ground.lid(x) + 2.2, map: new Int16Array(ground.w * ground.h), version: 0, used, shut: 0 }
    this.exits.push(exit)
    ground.routes(exit.x, exit.y, exit.map)
    exit.version = ground.version
    this.tell('exit', team, x, exit.y)
    return exit
  }
  /** The exit that a new troop would take: the one nearest to where you point. */
  route(team: number) {
    const clan = this.clans[team]!, { ground } = this, [hx, hy] = ground.homes[team]!, at = ground.at(hx, hy), x = clan.order[0] / 8
    let best: Exit | undefined
    for (const exit of this.exits) {
      if (exit.team !== team && !this.truce) continue
      if (exit.map[at]! < 0) continue
      if (!best || Math.abs(exit.x - x) < Math.abs(best.x - x)) best = exit
    }
    return best
  }
  private grow(clan: Clan) {
    const { act } = this.stage, kind = this.choice[clan.kind] ?? SPUDLING, { cost, hp } = KINDS[kind]!
    if (this.units.filter(u => u.team === clan.team).length >= CROWD) return
    const sap = act === 5 && kind !== JACKET, exit = act === 4 || sap ? undefined : this.route(clan.team)
    if (act !== 4 && !sap && !exit) return this.tell('noExit', clan.team)
    if (clan.water < cost) return this.tell('dry', clan.team)
    clan.water -= cost
    const big = clan.big > 0, [x, y] = this.ground.homes[clan.team]!
    if (big) clan.big--
    this.units.push({
      id: this.ids++, team: clan.team, kind, big, x: x + this.rnd() * 3 - 1.5, y: y + 1, px: x, py: y + 1, hp: hp * (big ? 2 : 1), state: sap ? SAP : TUNNEL, exit: exit?.id ?? -1, dir: clan.team ? -1 : 1,
      stun: 8, cool: 0, hurt: -99, born: this.tick, fights: 0, goal: [0, 0]
    })
    this.tell('grow', clan.team, x, y, kind)
  }
  private fake(clan: Clan) {
    if (this.tick - clan.fakeAt < 18 || this.truce || this.stage.act === 4) return
    const x = Math.max(4, Math.min(this.wide - 4, clan.order[0] / 8))
    if (this.sprouts.some(s => Math.abs(s.x - x) < 3) || this.sprouts.filter(s => s.fake && s.team === clan.team).length > 2) return
    if (clan.water < WATER.fake) return this.tell('dry', clan.team)
    clan.water -= WATER.fake
    clan.fakeAt = this.tick
    this.sprouts.push({ id: this.ids++, team: clan.team, x, fake: true, exit: -1, born: this.tick, until: this.tick + SPROUT })
    this.tell('sprout', clan.team, x, this.ground.lid(x))
  }
  private sproutOn() {
    for (const sprout of this.sprouts) {
      if (sprout.until !== this.tick || sprout.lesson) continue
      const { team, x } = sprout, y = this.ground.lid(x)
      if (sprout.fake) {
        this.tell('fade', team, x, y)
        continue
      }
      const exit = this.exits.find(e => e.id === sprout.exit)
      if (!exit || exit.shut > this.tick) continue
      exit.used = true
      const close = this.units.filter(u => u.state === HILL && this.foes(u.team, team) && Math.abs(u.x - x) < 6)
      let out = 0
      for (const unit of this.units) {
        if (unit.state !== WAIT || unit.exit !== exit.id) continue
        unit.state = HILL
        unit.x = Math.max(1, Math.min(this.wide - 1, x + (this.rnd() - .5) * 3))
        unit.y = y
        unit.stun = 6 + out * 3
        out++
      }
      if (!out) continue
      // Coming up right next to them is worth the trouble.
      if (close.length) for (const foe of close) {
        foe.stun = 30
        this.hurt(foe, 9, foe.x > x ? 1 : -1)
      }
      this.tell(close.length > 1 ? 'ambush' : 'burst', team, x, y, out)
    }
    this.sprouts = this.sprouts.filter(s => s.until > this.tick)
  }
  private flood(clan: Clan) {
    if (clan.water < WATER.flood) return this.tell('dry', clan.team)
    clan.water -= WATER.flood
    clan.floodAt = this.tick
    const rival = this.clans[1 - clan.team]!
    rival.water = Math.max(0, rival.water - 2)
    this.floods.push({ team: clan.team, x: clan.x, y: clan.y, map: this.ground.routes(clan.x, clan.y), reach: 0, until: this.tick + 95 })
    this.tell('flood', clan.team, clan.x, clan.y)
  }
  private floodOn() {
    const { ground } = this
    for (const flood of this.floods) {
      flood.reach += 1.6
      const wet = (x: number, y: number) => {
        const i = ground.at(x, y), d = flood.map[i]!
        return d >= 0 && d <= flood.reach && (ground.by[i]! & (2 - flood.team)) > 0
      }
      for (const unit of this.units) if (unit.state < HILL && unit.team !== flood.team && wet(unit.x, unit.y)) {
        unit.hp = 0
        this.tell('washed', unit.team, unit.x, unit.y)
      }
      const rival = this.clans[1 - flood.team]!
      if (rival.state === 'under' && !rival.stun && wet(rival.x, rival.y)) rival.stun = 50
      for (const exit of this.exits) {
        if (exit.team === flood.team || exit.shut > this.tick || !wet(exit.x, exit.y)) continue
        exit.shut = this.tick + 3 * RATE
        exit.used = true
        for (const sprout of this.sprouts) if (sprout.exit === exit.id) sprout.until = this.tick
        this.tell('geyser', exit.team, exit.x, ground.lid(exit.x))
      }
    }
    this.floods = this.floods.filter(({ until }) => until > this.tick)
  }
  private routes() {
    const { ground } = this
    for (const [n, place] of [...this.exits, ...this.knots].entries()) {
      if (place.version === ground.version || (this.tick + n) % 6) continue
      ground.routes(place.x, place.y, place.map)
      place.version = ground.version
    }
    if (this.stage.act === 5 && this.step5 !== 'join' && this.tick % 12 === 0) this.pit = ground.routes(ZONES[this.zone]!, ground.lid(ZONES[this.zone]!) + 9, this.pit, 12)
  }
  /** The way to the ground under the machine */
  pit?: Int16Array

  // ---------------------------------------------------------------- troops

  hurt(unit: Unit, hit: number, from: number) {
    unit.hp -= hit
    unit.hurt = this.tick
    unit.fights = this.tick
    this.tell('hit', unit.team, unit.x, unit.y, unit.kind)
    if (unit.kind !== JACKET) unit.x = Math.max(1, Math.min(this.wide - 1, unit.x + from * .5))
  }
  private move(unit: Unit) {
    unit.cool--
    if (unit.stun > 0) {
      unit.stun--
      return
    }
    if (unit.state === HILL) return this.fight(unit)
    if (unit.state === DUCK) {
      if (!this.lights || this.tick > this.lights.at + SWEEP) {
        unit.state = HILL
        unit.y = this.ground.lid(unit.x)
      }
      return
    }
    if (unit.state === SAP) return this.sap(unit)
    // In a tunnel. Whoever meets an enemy there fights first.
    const foe = this.units.find(u => u !== unit && u.state < HILL && u.hp > 0 && this.foes(u.team, unit.team) && near(u.x, u.y, unit.x, unit.y, 2.2))
    if (foe) {
      if (unit.cool <= 0) this.strike(unit, foe)
      return
    }
    const place = this.stage.act === 4 ? this.knotFor(unit) : this.exits.find(({ id }) => id === unit.exit)
    if (!place) {
      // That exit is gone: take another one.
      const other = this.exits.find(e => e.team === unit.team && e.map[this.ground.at(unit.x, unit.y)]! >= 0)
      if (other) unit.exit = other.id
      return
    }
    if (unit.state === WAIT) {
      if ('used' in place && place.shut <= this.tick && !this.sprouts.some(s => s.exit === place.id)) this.leaves(place)
      return
    }
    const way = this.ground.way(place.map, unit.x, unit.y)
    if (!way) {
      if (near(unit.x, unit.y, place.x, place.y, 3.5) && 'used' in place) unit.state = WAIT
      return
    }
    this.walk(unit, way, WALK)
  }
  private walk(unit: Unit, [dx, dy]: [number, number], speed: number) {
    unit.x += dx * speed / RATE
    unit.y += dy * speed / RATE
    if (Math.abs(dx) > .2) unit.dir = dx > 0 ? 1 : -1
  }
  private leaves(exit: Exit) {
    this.sprouts.push({ id: this.ids++, team: exit.team, x: exit.x, fake: false, exit: exit.id, born: this.tick, until: this.tick + SPROUT })
    this.tell('sprout', exit.team, exit.x, this.ground.lid(exit.x))
  }
  private strike(unit: Unit, foe: Unit) {
    const { hit } = KINDS[unit.kind]!
    unit.fights = this.tick
    if (unit.kind === ROTTER) return this.stink(unit)
    if (unit.kind === TALKER) {
      unit.cool = 105
      if (this.units.filter(u => u.team === unit.team).length >= CROWD || foe.team === BEETLES) return
      foe.team = unit.team
      foe.stun = 20
      foe.exit = unit.exit
      this.tell('swayed', unit.team, foe.x, foe.y)
      return
    }
    unit.cool = 14
    const near = this.rally(unit)
    this.hurt(foe, hit * (unit.big ? 1.6 : 1) * (near ? 1.4 : 1), foe.x > unit.x ? 1 : -1)
  }
  private stink(unit: Unit) {
    unit.hp = 0
    if (unit.state !== HILL) for (const foe of this.units) if (foe.state < HILL && this.foes(foe.team, unit.team) && near(foe.x, foe.y, unit.x, unit.y, 5)) this.hurt(foe, 16, foe.x > unit.x ? 1 : -1)
    if (unit.state === HILL) this.clouds.push({ x: unit.x, team: unit.team, until: this.tick + 4 * RATE })
    this.tell('stink', unit.team, unit.x, unit.y)
  }
  /** A hero on the hill makes everybody around braver. */
  rally(unit: Unit) {
    return this.clans.some(c => c.state === 'up' && !this.foes(c.team, unit.team) && Math.abs(c.x - unit.x) < 11)
  }
  private fight(unit: Unit) {
    const { act } = this.stage, kind = KINDS[unit.kind]!, { ground } = this
    let pace = kind.pace * (this.rally(unit) ? 1.35 : 1)
    const walk = (to: number, near = .5) => {
      const dx = to - unit.x
      if (Math.abs(dx) < near) return
      unit.dir = dx > 0 ? 1 : -1
      unit.x += unit.dir * Math.min(Math.abs(dx), pace / RATE)
      unit.y = ground.lid(unit.x)
    }
    if (unit.team === BEETLES && this.lights && this.beam() !== undefined && Math.abs(unit.x - this.beam()!) < 6) return
    if (unit.team !== BEETLES && act === 3 && this.lights && this.tick < this.lights.at + SWEEP) {
      // Everybody runs for a hole, whoever dug it.
      let hole: Exit | undefined
      for (const exit of this.exits) if (!hole || Math.abs(exit.x - unit.x) < Math.abs(hole.x - unit.x)) hole = exit
      if (hole) {
        pace *= 1.7
        walk(hole.x, .6)
        if (Math.abs(hole.x - unit.x) < .8) unit.state = DUCK
      }
      return
    }
    const cloud = this.clouds.find(c => this.foes(c.team, unit.team) && Math.abs(c.x - unit.x) < 5)
    if (cloud) {
      walk(unit.x > cloud.x ? unit.x + 9 : unit.x - 9)
      if (this.tick % 15 === unit.id % 15) this.hurt(unit, 4, 0)
      return
    }
    let foe: Unit | undefined, best = act === 3 ? 30 : 7
    for (const other of this.units) {
      if (other.state !== HILL || other.hp <= 0 || !this.foes(other.team, unit.team)) continue
      // A Jacket stands in front: it draws the blows.
      const d = Math.abs(other.x - unit.x) - (other.kind === JACKET ? 1.5 : 0)
      if (d < best) {
        best = d
        foe = other
      }
    }
    if (foe && Math.abs(foe.x - unit.x) < (unit.kind === TALKER ? 4 : 1.9)) {
      unit.dir = foe.x > unit.x ? 1 : -1
      if (unit.cool <= 0) this.strike(unit, foe)
      return
    }
    const rival = this.clans.find(c => c.state === 'up' && this.foes(c.team, unit.team) && Math.abs(c.x - unit.x) < 2)
    if (rival && unit.cool <= 0 && kind.hit) {
      unit.cool = 16
      unit.fights = this.tick
      rival.sun += unit.team === BEETLES ? .015 : .03
      this.tell('hit', rival.team, rival.x, rival.y, 9)
      return
    }
    if (unit.team === BEETLES) {
      const gate = this.gates.filter(g => g.hp > 0).sort((a, b) => Math.abs(a.x - unit.x) - Math.abs(b.x - unit.x))[0]
      if (!gate) return
      if (Math.abs(gate.x - unit.x) < 2) {
        if (unit.cool > 0) return
        unit.cool = 22
        unit.fights = this.tick
        gate.hp -= kind.hit
        this.tell('gate', -1, gate.x, 0, Math.max(0, gate.hp))
      } else walk(gate.x)
      return
    }
    if (foe) return walk(foe.x)
    walk(this.goal(unit), .8)
  }
  /** Where a troop goes when nobody is in the way; everybody has their own spot. */
  private goal(unit: Unit) {
    const spread = ((unit.id * 7) % 11 - 5) / 5, { act } = this.stage
    if (act === 2 && this.heap) return this.heap.x + spread * 3.4
    if (act === 3) return GATES[unit.id % 3]! + spread * 4
    if (act === 5 && this.machine) return this.machine.x + (unit.id % 2 ? 12 : -12) + spread * 3
    return this.wide / 2 + spread * (PUDDLE - 2)
  }
  private knotFor(unit: Unit) {
    let best: Knot | undefined, least = 1e9
    const at = this.ground.at(unit.x, unit.y)
    for (const knot of this.knots) {
      const d = knot.map[at]! + (knot.owner === unit.team ? 400 + (unit.id % 5) * 9 : 0)
      if (knot.map[at]! >= 0 && d < least) {
        least = d
        best = knot
      }
    }
    return best
  }
  /** Act 5: troops eat away the ground under the machine, and dig their own way there if they have to. */
  private sap(unit: Unit) {
    const { ground } = this, zone = ZONES[this.zone]!
    if (this.step5 === 'join') {
      const [hx, hy] = ground.homes[unit.team]!
      if (gap(unit.x, unit.y, unit.goal[0], unit.goal[1]) < 1 || !unit.goal[0]) unit.goal = [hx + this.rnd() * 5 - 2.5, hy + 1]
      return this.walk(unit, unitTo(unit, unit.goal), 4)
    }
    const way = this.pit && ground.way(this.pit, unit.x, unit.y), inside = Math.abs(unit.x - zone) < ZONE.half + 1 && unit.y < ground.lid(unit.x) + ZONE.deep + 2
    if (!inside && way) return this.walk(unit, way, WALK)
    if (!unit.goal[0] || Math.abs(unit.goal[0] - zone) > ZONE.half || near(unit.x, unit.y, unit.goal[0], unit.goal[1], 1.2) || (unit.id + this.tick) % 90 === 0) {
      // The most solid of a few places
      let most = -1
      for (let i = 0; i < 4; i++) {
        const x = zone + (this.rnd() * 2 - 1) * (ZONE.half - 1), y = ground.lid(x) + ZONE.top + 1 + this.rnd() * (ZONE.deep - ZONE.top - 2), left = ground.soil[ground.at(x, y)]!
        if (left > most) {
          most = left
          unit.goal = [x, y]
        }
      }
    }
    this.walk(unit, unitTo(unit, unit.goal), 4.6)
    this.push(unit, 1)
    ground.dig(unit.x, unit.y, 1.5, 6, unit.team)
    unit.fights = this.tick
  }

  // ---------------------------------------------------------------- what each act is about

  private rules() {
    const { stage } = this, { act } = stage
    if (act === 0) return this.lesson()
    if (act === 1) this.puddle()
    else if (act === 2) this.compost()
    else if (act === 3) this.trench()
    else if (act === 4) this.taproot()
    else return this.boss()
    if (this.stage !== stage || !stage.length) return
    const left = stage.length - stage.t
    if (left === 10 * RATE) this.tell('tenLeft')
    if (act !== 3) {
      const [a, b] = this.clans, now = a.meter > b.meter + 2 ? RED : b.meter > a.meter + 2 ? GOLD : this.ahead
      if (now !== this.ahead && this.ahead >= 0) this.tell('lead', now)
      this.ahead = now
      if (left <= 0) this.finish(a.meter > b.meter ? RED : b.meter > a.meter ? GOLD : -1)
    } else if (left <= 0) this.finish(2)
  }
  /** Weight of a clan's troops around x */
  strength(team: number, x: number, reach: number) {
    let sum = 0
    for (const u of this.units) if (u.team === team && u.state === HILL && Math.abs(u.x - x) < reach) sum += KINDS[u.kind]!.weight * (u.big ? 1.7 : 1)
    const clan = this.clans[team]!
    return sum + (clan.state === 'up' && Math.abs(clan.x - x) < reach ? 1.5 : 0)
  }
  private puddle() {
    const middle = this.wide / 2, diff = this.strength(RED, middle, PUDDLE) - this.strength(GOLD, middle, PUDDLE)
    if (diff) {
      const clan = this.clans[diff > 0 ? RED : GOLD]
      clan.meter = Math.min(100, clan.meter + (1.3 + Math.min(5, Math.abs(diff)) * .3) / RATE)
      if (clan.meter >= 100) this.finish(clan.team)
    }
  }
  private compost() {
    if (!this.heap) {
      // Left and right by turns, so nobody has the longer way twice.
      const side = (this.heaps + (this.stage.round + (this.s > 1e9 ? 1 : 0)) % 2) % 2, first = this.heaps < 1 ? 2 : Math.floor(this.rnd() * 3), place = side ? 5 - first : first
      this.heap = { x: LANDMARKS[place]!.x, place, ripe: this.tick + (this.heaps ? 7 : 10) * RATE, hold: 0 }
      this.heaps++
      this.tell('compost', -1, this.heap.x, 0, place)
      return
    }
    const { heap } = this
    if (this.tick < heap.ripe) return
    const diff = this.strength(RED, heap.x, 6) - this.strength(GOLD, heap.x, 6)
    if (diff) heap.hold += diff > 0 ? 1 : -1
    else if (heap.hold) heap.hold -= heap.hold > 0 ? .5 : -.5
    if (Math.abs(heap.hold) < HOLD) return
    const clan = this.clans[heap.hold > 0 ? RED : GOLD]
    clan.meter += 100 / 3
    clan.water = Math.min(WATER.most, clan.water + 2)
    this.tell('grabbed', clan.team, heap.x, 0, heap.place)
    this.heap = undefined
    if (clan.meter > 99) this.finish(clan.team)
  }
  beam() {
    if (!this.lights || this.tick < this.lights.at) return
    const k = (this.tick - this.lights.at) / SWEEP
    return this.lights.dir > 0 ? -6 + k * (this.wide + 12) : this.wide + 6 - k * (this.wide + 12)
  }
  private trench() {
    const { t } = this.stage, wave = 190
    if (t > 60 && t % wave === 70 && t < TRUCE - 150) {
      const n = 3 + Math.floor(t / wave * .8)
      for (let i = 0; i < n; i++) {
        const right = i % 2 === 0
        this.units.push({ id: this.ids++, team: BEETLES, kind: BEETLE, big: false, x: right ? this.wide - 1 - this.rnd() * 3 : 1 + this.rnd() * 3, y: 0, px: 0, py: 0, hp: KINDS[BEETLE]!.hp, state: HILL, exit: -1, dir: right ? -1 : 1, stun: i * 4, cool: 0, hurt: -99, born: this.tick, fights: 0, goal: [0, 0] })
        const beetle = this.units.at(-1)!
        beetle.px = beetle.x
        beetle.y = beetle.py = this.ground.lid(beetle.x)
      }
      this.tell('beetles', BEETLES, 0, 0, n)
    }
    if (!this.lights && t > 13 * RATE && (t - 13 * RATE) % (19 * RATE) === 1 && t < TRUCE - 6 * RATE) {
      this.lights = { at: this.tick + WARN, dir: this.rnd() < .5 ? 1 : -1 }
      this.tell('headlights')
    }
    if (this.lights) {
      if (this.tick === this.lights.at) this.tell('sweep')
      const beam = this.beam()
      if (beam !== undefined) {
        for (const unit of this.units) if (unit.team !== BEETLES && unit.state === HILL && Math.abs(unit.x - beam) < 3) {
          unit.hp = 0
          this.tell('caught', unit.team, unit.x, unit.y)
        }
        for (const clan of this.clans) if (clan.state === 'up' && Math.abs(clan.x - beam) < 3) {
          this.tell('caught', clan.team, clan.x, clan.y)
          this.dizzy(clan)
        }
      }
      if (this.tick > this.lights.at + SWEEP) {
        this.lights = undefined
        this.tell('clear')
      }
    }
    if (this.gates.every(({ hp }) => hp <= 0)) {
      this.hurried = true
      this.finish(-1)
    }
  }
  private taproot() {
    for (const knot of this.knots) {
      let red = 0, gold = 0
      for (const clan of this.clans) if (clan.state === 'under' && !clan.stun && near(clan.x, clan.y, knot.x, knot.y, 3.4)) {
        if (clan.team) gold += 2
        else red += 2
      }
      for (const u of this.units) if (u.state < HILL && near(u.x, u.y, knot.x, knot.y, 3.6)) {
        if (u.team) gold += .5
        else red += .5
      }
      const by = red > gold ? RED : gold > red ? GOLD : -1
      if (by < 0 || by === knot.owner) knot.tap = Math.max(0, knot.tap - 1)
      else {
        if (knot.by !== by) knot.tap = 0
        knot.by = by
        knot.tap += Math.abs(red - gold)
        if (knot.tap >= 40) {
          knot.owner = by
          knot.tap = 0
          this.tell('knot', by, knot.x, knot.y)
        }
      }
      if (knot.owner >= 0) this.clans[knot.owner]!.meter += .75 / RATE
    }
    const first = this.clans.find(({ meter }) => meter >= 100)
    if (first) this.finish(first.team)
  }
  private lesson() {
    const beat = Math.min(...this.clans.map(({ lesson }) => lesson))
    for (const clan of this.clans) {
      const { team } = clan
      if (clan.lesson > beat) continue
      const ok = [
        () => this.exits.some(e => e.team === team),
        () => this.units.some(u => u.team === team && u.state === HILL),
        () => !this.sprouts.some(s => s.lesson && s.team === BEETLES + 1 + team),
        () => this.sprouts.some(s => s.fake && s.team === team)
      ][beat]
      if (ok?.()) {
        clan.lesson++
        this.tell('beat', team, clan.x, clan.y, beat)
      }
    }
    if (beat >= 4) {
      this.stage.length ||= this.stage.t + 3 * RATE
      if (this.stage.t >= this.stage.length) this.next()
    }
  }

  // ---------------------------------------------------------------- the machine

  /** It rolls to its next place. */
  private arrive() {
    const machine = this.machine!
    Object.assign(machine, { from: machine.x, to: ZONES[this.zone]!, moved: this.tick, sink: 0, spikes: [], radiator: 0, stalled: 0, next: this.tick + 9 * RATE, openAgain: this.tick + 17 * RATE, support: 1 })
    // Its weight presses old tunnels shut.
    this.ground.fill(machine.to, FULL)
    this.step5 = 'under'
  }
  private sunk() {
    const machine = this.machine!
    this.zone++
    for (const clan of this.clans) {
      clan.stun = 0
      if (clan.state === 'dizzy') clan.state = 'under'
    }
    this.tell('sinking', -1, machine.x, 0, this.zone)
    machine.sink = 1
    this.scene(this.zone === 1 ? 'sunk1' : 'sunk2', 5)
  }
  /** How much soil still holds the machine up. Its own weight cracks the rest, so the last crumbs never take long. */
  get firm() {
    const since = (this.tick - (this.machine?.moved ?? 0)) / RATE
    return ZONE.firm + (this.zone === 2 ? .17 : 0) + Math.max(0, Math.min(.3, (since - 42) * .005))
  }
  private boss() {
    const machine = this.machine!, { ground, stage } = this
    if (this.step5 === 'join') {
      // Somebody broke through: every step from one home to the other is open.
      if (stage.t % 10 === 0) {
        const [home, away] = ground.homes, map = ground.routes(home![0], home![1])
        if (map[ground.at(away![0], away![1])]! >= 0) {
          this.joined = true
          ground.dig(SEAM, this.clans[0].x > SEAM - 12 ? this.clans[0].y : this.clans[1].y, 4, FULL, 0)
          this.tell('joined', -1, SEAM, 0)
          this.arrive()
        }
      }
      return
    }
    const k = Math.min(1, (this.tick - machine.moved) / (5.5 * RATE)), ease = k * k * (3 - 2 * k)
    machine.x = machine.from + (machine.to - machine.from) * ease
    if (k < 1) return
    if (stage.t % 5 === 0) machine.support = ground.support(machine.to)
    const boulders = ground.rocks.filter(r => r.hp && !r.last && Math.abs(r.x - machine.to) < ZONE.half).length
    if (this.step5 === 'under' && machine.support < this.firm && !boulders) {
      if (this.zone === 2) {
        this.step5 = 'boulder'
        this.tell('boulder', -1, SEAM, 0)
      } else if (this.zone === 1) {
        // It hangs on by its engine: somebody has to go up there.
        this.step5 = 'jam'
        machine.stalled = 0
        machine.openAgain = this.tick + 20
      } else return this.sunk()
    }
    if (this.step5 === 'boulder') {
      const last = ground.rocks.find(r => r.last)!
      if (last.hp! <= 0) {
        this.crumble(last)
        machine.sink = 2
        this.tell('sinking', -1, machine.x, 0, 3)
        return this.scene('collapse', 5)
      }
    }
    if (this.step5 === 'jam' && machine.stalled > this.tick) return this.sunk()
    if (machine.stalled > this.tick) return
    if (this.tick >= machine.openAgain) {
      machine.radiator = this.tick + 8 * RATE
      machine.openAgain = this.tick + (this.step5 === 'jam' ? 11 : 24) * RATE
      this.tell('radiator', -1, machine.x, 0)
    }
    if (this.tick >= machine.next) {
      machine.next = this.tick + (this.step5 === 'boulder' ? 7 : 5.5) * RATE
      const at = this.tick + 50, jackets = this.units.filter(u => u.kind === JACKET && u.state === HILL && Math.abs(u.x - machine.x) < 20)
      const spots = this.clans.map(c => Math.abs(c.x - machine.x) < ZONE.half + 2 ? c.x : machine.x + (this.rnd() * 2 - 1) * ZONE.half)
      spots.push(machine.x + (this.rnd() * 2 - 1) * ZONE.half)
      // A Jacket takes the blow for somebody below.
      for (const jacket of jackets.slice(0, 2)) {
        jacket.hp = 0
        spots.pop()
      }
      machine.spikes = spots.map(x => ({ x, at, done: false }))
      this.tell('honk', -1, machine.x, 0, spots.length)
    }
    for (const spike of machine.spikes) {
      if (spike.done || this.tick < spike.at) continue
      spike.done = true
      const deep = ground.lid(spike.x) + 17
      this.tell('spike', -1, spike.x, deep)
      for (const unit of this.units) if (unit.state !== HILL && Math.abs(unit.x - spike.x) < 1.8 && unit.y < deep) unit.hp = 0
      for (const clan of this.clans) if (clan.state === 'under' && Math.abs(clan.x - spike.x) < 2 && clan.y < deep) {
        clan.stun = 48
        clan.y = Math.min(40, clan.y + 2)
        this.push(clan)
        this.tell('bump', clan.team, clan.x, clan.y)
      }
    }
    // It stamps some of the soil shut again. It gets tired, so that everybody sinks it in the end.
    if (this.step5 === 'under' && machine.spikes[0]?.at === this.tick) {
      const tired = Math.max(0, Math.min(1, ((this.tick - machine.moved) / RATE - 35) / 35)), amount = Math.floor((this.hurried ? 32 : 25) * (1 - tired))
      if (amount) {
        ground.fill(machine.to, amount)
        this.tell('refill', -1, machine.x, 0)
      }
    }
    machine.spikes = machine.spikes.filter(({ at }) => at + 24 > this.tick)
  }
}
const unitTo = (from: { x: number; y: number }, to: [number, number]) => unit(to[0] - from.x, to[1] - from.y)
