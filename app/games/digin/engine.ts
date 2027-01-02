import type { Beat } from '../battle'
import { fire, shots, traps, turrets, zones } from './arms'
import { flow, inside, NOWHERE } from './flow'
import { architect, helper, relight } from './helpers'
import { crowd, fell, rise } from './horde'
import { EBB, FLOOD, grow, MIDDLE, type Grave } from './land'
import { clamp, COS, facing, far, floor, pack, SIN, TURNS, unpack } from './math'
import {
  BIG, BOARDS, BOSS_EVERY, BOSSES, C, CARDS, CARDS_FROM, CLIMB, CONCRETE, CREW, DAWN, DEAD, DRY, EARTH, EARTHEN, EAT, FIELDS, FOUND, FUEL, FULL, G, GIFTS, GUNS, H, HABIT_SLOTS, HABITS, HAND, HANDS, HB, HEDGE, isBoss, LAMPS, LEAVES,
  M, MUD, N, need, OIL, OPEN, P, PARTS, PLANK, points, purse, PURSE, RANKS, RATE, REACH, ROCK, SCRAP, SEA, spread, STAKES, STONE, THROWS, tough, TRAPDOOR, TREE, VERSION, W, WALK, WATER, WHO, WOOD, YARD, Z, type Cost
} from './rules'

export interface Setup {
  bots: number
  map: number
  /** 0, 1 or 2 */
  hard: number
  /** Strangers: days end by themselves, and nobody takes down what somebody else built */
  open?: boolean
}

/** What somebody wants. Anything that can't be done is dropped. */
export type Order =
  /** Walk in a direction of 1 to 64, or 0 to stand still. Aim the same way, or 0 for whoever is nearest. The last number comes back in `serial`. */
  | { m: [walk: number, aim: number, serial: number] }
  | { b: [part: number, dir: number, ...cells: number[]] }
  | { x: number[] }
  | { t: [what: number, x: number, y: number] }
  /** Take one of the three cards */
  | { c: number }
  /** Ready for the night, with your choice of its card; -1 takes it back. */
  | { r: number }
  /** Who you are. Only in the first seconds. */
  | { w: number }
  /** Hold your fire */
  | { h: boolean }

export interface Weapon { k: number; rank: number; side: number; gift: number; gold: boolean; ammo: number; cool: number; count: number; felled: number; hot: number }
export interface Crew {
  who: number; bot: boolean; x: number; y: number; hp: number; max: number
  walk: number; aim: number; serial: number
  /** Which way they look, 0 to 63, and where the last shot went */
  look: number
  down: boolean; lift: number
  /** On the way through a tunnel, to this cell. -1 when not. */
  under: number
  guns: Weapon[]; habits: number[]; cards: number[][][]
  ready: number; hold: boolean; cool: number
  /** The cell they work on, and at what: 1 building, 2 mending, 3 burying, 4 gathering, 5 lifting */
  job: number; doing: number; gather: number
  still: number; run: number; grudge: number; bitten: number
  /** What kind got them down, or -1 */
  felled: number
 
  load: number[]
  kills: number; lifted: number; spent: boolean
  /** Shots that the second of the Twins still has to repeat */
  echo: [tick: number, gun: number, dir: number][]
  /** Only for the computer: the cells it still wants to walk, and how long until it thinks again */
  way: number[]; think: number
}
export interface Body {
  id: number; k: number; x: number; y: number; hp: number; max: number
  way: number; cool: number; stuck: number; under: number
  wet: number; cold: number; burn: number; stun: number; glue: number; mark: number; chain: number; rage: number
  /** Whatever this kind has to remember */
  a: number; b: number; c: number
  from: number; asleep: boolean; free: boolean; shock: number
  /** Called up by somebody who can do that for ever, so there is nothing to earn */
  poor?: boolean
}
/** Something on its way through the air */
export interface Shot { k: string; x: number; y: number; dx: number; dy: number; left: number; harm: number; by: number; gun: number; a: number; b: number; hit: number[] }
/** Something that stays for a while: smoke, a flare, an alarm, a swarm */
export interface Zone { k: string; x: number; y: number; r: number; left: number; by: number; a: number }
/** What happened in the last tick, for the picture and the sound. Never part of the game itself. */
export type News = [what: string, ...numbers: number[]]
type Grid = Uint8Array | Int16Array | Uint16Array

/** Plain fields that `save()` writes down as they are. */
const PLAIN = ['tick', 'phase', 'night', 'since', 'dark', 'card', 'offer', 'stock', 'teethSum', 'level', 'graves', 'closed', 'queue', 'owed', 'route', 'bag', 'crew', 'dead', 'shots', 'zones', 'teeth', 'crates', 'serial', 'seed', 'seeds', 'lost', 'won', 'last', 'counts', 'fuelled', 'friends', 'tide', 'dogUsed', 'dogAt', 'late', 'boss', 'gifted', 'streak', 'double', 'power', 'charted', 'goods', 'carry', 'wage'] as const
const GRIDS = ['ground', 'thing', 'left', 'hole', 'bodies', 'kind', 'hp', 'dir', 'load', 'roof', 'paved', 'plan', 'done', 'pdir', 'fire', 'wet', 'ice', 'bridge', 'heat', 'by', 'live', 'trip', 'fear', 'lit'] as const

/** One night shift after the other: the whole game, the same in every browser. Call `rnd()` only inside a tick. */
export class Dig {
  tick = 0
  phase: 'night' | 'day' | 'over' = 'night'
  night = 1
  /** Ticks since this night or day began */
  since = 0
  /** How many ticks over which tonight's dead come up */
  dark = 0
  /** Tonight's card, or -1, and the two to choose from by day */
  card = -1
  offer: number[] = []
  stock: number[] = [...PURSE]
  teethSum = 0
  level = 0
  graves: Grave[] = []
  closed = 0
  /** Who still has to come up: kind and grave, in turns */
  queue: number[] = []
  owed = 0
  /** How much of the coming night walks from each grave, in parts of a hundred */
  route: number[] = []
  bag: number[] = []
  crew: Crew[] = []
  dead: Body[] = []
  shots: Shot[] = []
  zones: Zone[] = []
  /** x, y, worth, age, and 1 when it fell in the dark */
  teeth: number[][] = []
  /** What else they left: x, y, how much, age, 1 when it fell in the dark, and which of the four it is */
  goods: number[][] = []
  /** What is owed of each until it makes a whole one, and what a point of tonight's dead carries */
  carry: number[] = [0, 0, 0, 0]
  wage = 0
  crates: { x: number; y: number; what: number }[] = []
  serial = 1
  seed: number
  seeds = 0
  lost = false
  won = false
  /** The last grave is closed: the Landlord is up. */
  last = false
  counts: Record<string, number> = {}
  fuelled = 0
  /** Who was left lying out there, and comes back tonight: crew, gun, rank, side, gift, gold */
  friends: number[][] = []
  tide = EBB
  dogUsed = false
  dogAt: number[] = []
  late = 0
  /** Which boss comes tonight, or -1 */
  boss = -1
  gifted = 0
  streak = 0
  double = false
  /** Is there any power at all? */
  power = false
  /** Which ways are mapped for the dead who walk now */
  charted: boolean[] = Array(FIELDS).fill(false)

  ground: Grid = new Uint8Array(N); thing: Grid = new Uint8Array(N); left: Grid = new Uint8Array(N)
  hole: Grid = new Uint8Array(N); bodies: Grid = new Uint8Array(N)
  kind: Grid = new Uint8Array(N); hp: Grid = new Int16Array(N); dir: Grid = new Uint8Array(N); load: Grid = new Int16Array(N)
  roof: Grid = new Uint8Array(N); paved: Grid = new Uint8Array(N)
  plan: Grid = new Uint8Array(N); done: Grid = new Uint8Array(N); pdir: Grid = new Uint8Array(N)
  fire: Grid = new Int16Array(N); wet: Grid = new Int16Array(N); ice: Grid = new Int16Array(N); bridge: Grid = new Uint8Array(N)
  heat: Grid = new Uint8Array(N); by: Grid = new Uint8Array(N); live: Grid = new Uint8Array(N); trip: Grid = new Int16Array(N); fear: Grid = new Int16Array(N)
  /** Cells in the light of a lamp */
  lit: Grid = new Uint8Array(N)
  fields = Array.from({ length: FIELDS }, () => new Uint16Array(N).fill(NOWHERE))

  /** Only for this tick */
  news: News[] = []
  /** Who stands where: the first in every cell, and the next one after each */
  first = new Int16Array(N).fill(-1)
  next = new Int16Array(2048)
  /** What stands, in the order of the map. Made again whenever that changes. */
  things: number[] = []
  /** Changes whenever the ground or a building does, so the picture knows what to draw again. */
  fresh = new Set<number>()
  private cost = new Uint16Array(N)

  constructor(readonly setup: Setup, seed: number, readonly people: number, names: number, state?: unknown) {
    this.seed = seed >>> 0 || 1
    if (state) {
      this.restore(state as Record<string, unknown>)
      return
    }
    const land = grow(setup.map, () => this.rnd())
    this.ground = land.ground
    this.thing = land.thing
    this.left = land.left
    this.graves = land.graves
    for (let i = 0; i < names; i++) this.crew.push(this.born(i, i >= people))
    const at = MIDDLE * W + MIDDLE
    this.place(at, P.lamp!, 0, 0)
    this.place(at + 2, P.store!, 0, 0)
    if (setup.map === M.quarry || setup.map === M.fair) this.stock[EARTH]! += 16
    for (let n = 0; n < BOSSES.length; n++) this.bag.push(Z[BOSSES[n]!]!)
    for (let n = this.bag.length - 1; n > 0; n--) {
      const m = this.any(n + 1), other = this.bag[n]!
      this.bag[n] = this.bag[m]!
      this.bag[m] = other
    }
    // The first one is somebody you can already have an answer to: no nets, mines or listening posts in the fifth night.
    const early = this.bag.findIndex(k => k === Z.ploughman || k === Z.organist || k === Z.mayor), first = this.bag[0]!
    this.bag[0] = this.bag[early]!
    this.bag[early] = first
    this.light()
    this.muster()
    this.dusk()
  }
  rnd() {
    let r = this.seed
    r ^= r << 13
    r >>>= 0
    r ^= r >>> 17
    r ^= r << 5
    this.seed = r >>> 0
    return this.seed / 4294967296
  }
  any(n: number) {
    return floor(this.rnd() * n)
  }
  say(...news: News) {
    this.news.push(news)
  }
  count(what: string, n = 1) {
    this.counts[what] = (this.counts[what] ?? 0) + n
  }
  get alive() {
    return this.crew.filter(({ down }) => !down)
  }
  /** How many the night counts with: helpers count for less than people do. */
  get heads() {
    return this.people + (this.crew.length - this.people) * HAND
  }

  // ---- Keeping it

  save() {
    const state: Record<string, unknown> = { version: VERSION }
    for (const name of PLAIN) state[name] = this[name]
    for (const name of GRIDS) state[name] = pack(this[name])
    state.fields = this.fields.map(field => pack(field))
    return JSON.parse(JSON.stringify(state)) as Record<string, unknown>
  }
  private restore(state: Record<string, unknown>) {
    const copy = { goods: [], carry: [0, 0, 0, 0], wage: 0, ...JSON.parse(JSON.stringify(state)) }, kind = (value: unknown) => Array.isArray(value) ? 'list' : typeof value
    // It may come out of a browser's storage, where anything can have happened to it.
    if (copy.version !== VERSION || PLAIN.some(name => kind(copy[name]) !== kind(this[name])) || [...GRIDS.map(name => copy[name]), ...[copy.fields].flat()].some(text => typeof text !== 'string') || copy.fields.length !== this.fields.length) throw new Error('This is not a whole save')
    for (const name of PLAIN) (this as Record<string, unknown>)[name] = copy[name]
    for (const name of GRIDS) unpack(copy[name], this[name])
    for (const [i, text] of (copy.fields as string[]).entries()) unpack(text, this.fields[i]!)
    // A save from before they left anything behind
    if (!this.wage) this.wage = this.wages()
    this.list()
  }

  // ---- People

  private born(i: number, bot: boolean): Crew {
    const c: Crew = {
      who: 0, bot, x: MIDDLE + [1, -1, 1.2, -1.2][i % 4]! * 1.5, y: MIDDLE + [1.6, 1.6, -1, -1][i % 4]!, hp: 100, max: 100, walk: 0, aim: 0, serial: 0, look: 16, down: false, lift: 0, under: -1,
      guns: [this.gun(G.handgun!), this.gun(G.spade!)], habits: HABITS.map(() => 0), cards: [], ready: -1, hold: false, cool: 0, job: -1, doing: 0, gather: 0, still: 0, run: 0, grudge: -1, bitten: 0, felled: -1, load: [0, 0, 0, 0], kills: 0, lifted: 0, spent: false, echo: [], way: [], think: i
    }
    this.outfit(c, bot ? i % 3 : 0)
    return c
  }
  gun = (k: number): Weapon => ({ k, rank: 1, side: -1, gift: -1, gold: false, ammo: GUNS[k]!.ammo, cool: 0, count: 0, felled: 0, hot: -99 })
  private outfit(c: Crew, who: number) {
    const person = CREW[who]!
    c.who = who
    c.max = c.hp = person.hp
    c.guns = [this.gun(G.handgun!), this.gun(G.spade!)]
    if (person.gun) c.guns.push(this.gun(G[person.gun]!))
  }
  /** Somebody becomes who they want to be. */
  become(c: Crew, who: number) {
    this.outfit(c, who)
    this.light()
  }
  is = (c: Crew, who: string) => c.who === WHO[who]
  habit = (c: Crew, id: string) => c.habits[HB[id]!]!
  /** Is there somebody close by with the other half of a pair of habits? */
  pair(c: Crew, mine: string, theirs: string) {
    return !!this.habit(c, mine) && this.crew.some(o => (o !== c || this.crew.length === 1) && !o.down && this.habit(o, theirs) > 0 && far(o.x - c.x, o.y - c.y) < 7)
  }
  near(x: number, y: number, r: number, standing = true) {
    let best: Crew | undefined, close = r
    for (const c of this.crew) {
      if ((standing && c.down) || c.under >= 0) continue
      const d = far(c.x - x, c.y - y)
      if (d < close) [close, best] = [d, c]
    }
    return best
  }
  speed(c: Crew) {
    const i = this.at(c.x, c.y), hole = this.hole[i]!, water = hole === WATER || this.ground[i] === SEA || this.flooded(i)
    let v = CREW[c.who]!.speed
    if (c.down) return 0.9
    if (this.habit(c, 'restless')) v *= 1 + 0.1 * Math.min(2, this.habit(c, 'restless'))
    if (this.habit(c, 'boots') > 2) v *= 1.07
    if (this.habit(c, 'last') > 2 && c.hp < c.max / 3) v *= 1.25
    if (this.pair(c, 'mule', 'restless') || this.pair(c, 'restless', 'mule')) v *= 1.1
    if (water && !this.ice[i]) v *= 0.45
    else if (hole && hole !== BOARDS && hole !== PLANK && hole !== TRAPDOOR && this.bodies[i]! < FULL && !this.bridge[i] && !this.ice[i]) v *= 0.5
    if (this.kind[i] === P.bank) v *= 0.6
    if (this.kind[i] === P.wire) v *= 0.55
    return v
  }
  /** Can one of you stand here? */
  free(i: number) {
    const k = this.kind[i]!
    return !this.thing[i] && !(PARTS[k]!.solid && k !== P.gate)
  }
  /** One tick of walking. The picture uses it too, to show your own steps before the server has them. */
  move(c: Crew, body: { x: number; y: number }, walk: number) {
    if (!walk) return
    const v = this.speed({ ...c, x: body.x, y: body.y }) / RATE, r = 0.27
    const ok = (x: number, y: number) => inside(floor(x), floor(y)) && this.free(this.at(x - r, y - r)) && this.free(this.at(x + r, y - r)) && this.free(this.at(x - r, y + r)) && this.free(this.at(x + r, y + r))
    const stuck = !ok(body.x, body.y), x = body.x + COS[walk - 1]! * v, y = body.y + SIN[walk - 1]! * v
    if (stuck ? inside(floor(x), floor(y)) : ok(x, body.y)) body.x = x
    if (stuck ? inside(floor(x), floor(y)) : ok(body.x, y)) body.y = y
  }
  at = (x: number, y: number) => clamp(floor(y), 0, H - 1) * W + clamp(floor(x), 0, W - 1)
  flooded = (i: number) => this.setup.map === M.beach && floor(i / W) > this.tide

  // ---- One tick

  step(beat: Beat<Order>) {
    this.news = []
    for (const [team, away] of beat.hands ?? []) {
      const c = this.crew[team]
      if (!c) continue
      c.bot = away
      c.walk = c.aim = 0
      c.hold = false
      c.way = []
    }
    for (const [team, order] of beat.orders) if (this.crew[team]) this.take(this.crew[team]!, team, order)
    this.tick++
    if (this.phase === 'over') return
    this.since++
    this.link()
    if (this.tick % 15 === 0) this.currents()
    for (const [i, c] of this.crew.entries()) this.act(c, i)
    if (this.tick % 30 === 0 && this.darkness() && this.crew.some(c => c.bot && !c.down)) relight(this, this.crew.findIndex(c => c.bot && !c.down))
    this.ways()
    if (this.phase === 'night') rise(this)
    crowd(this)
    turrets(this)
    traps(this)
    shots(this)
    zones(this)
    this.pick()
    for (const grave of this.graves) if (grave.charge > 0) this.burnDown(grave)
    this.dead = this.dead.filter(({ hp }) => hp > 0)
    this.dog()
    if (this.phase === 'night') this.watch()
    else this.daytime()
    this.ending()
  }
  private link() {
    this.first.fill(-1)
    for (let n = 0; n < this.dead.length; n++) {
      const z = this.dead[n]!, i = this.at(z.x, z.y)
      this.next[n] = this.first[i]!
      this.first[i] = n
    }
  }

  private take(c: Crew, team: number, order: Order) {
    if ('m' in order) {
      const [walk, aim, serial] = order.m
      c.serial = serial
      if (c.bot) return
      c.walk = walk
      c.aim = aim
    } else if ('b' in order) {
      const [part, dir, ...cells] = order.b
      for (const cell of cells) this.want(cell, part, dir, team)
    } else if ('x' in order) {
      for (const cell of order.x) this.undo(cell, team)
    } else if ('t' in order) this.toss(c, team, ...order.t)
    else if ('c' in order) this.choose(c, order.c)
    else if ('r' in order) {
      if (this.phase === 'day') c.ready = order.r
    } else if ('w' in order) {
      if (this.tick < RATE * 8 && !c.who) this.become(c, order.w)
    } else if ('h' in order) c.hold = order.h
  }

  /** What one of the crew does by themselves: walk, work, shoot. */
  private act(c: Crew, me: number) {
    if (c.cool > 0) c.cool--
    if (c.bot) helper(this, c, me)
    if (c.under >= 0) return this.crawl(c)
    if (c.bitten > 0) c.bitten--
    const before = this.at(c.x, c.y)
    this.move(c, c, c.walk)
    c.still = c.walk ? 0 : c.still + 1
    c.run = c.walk ? c.run + 1 : 0
    const i = this.at(c.x, c.y)
    if (i !== before && this.habit(c, 'boots')) this.wet[i] = Math.max(this.wet[i]!, RATE * (this.habit(c, 'boots') > 1 ? 16 : 8))
    if (this.fire[i]! > 0 && !this.habit(c, 'pyro')) this.harm(c, 0.9, -1)
    if (this.live[i] && !c.down) this.harm(c, 1.2, -1)
    if (c.down) {
      c.job = -1
      c.doing = 0
      // A hand from somebody close by
      const friend = this.crew.find(o => o !== c && !o.down && o.under < 0 && far(o.x - c.x, o.y - c.y) < 1.6)
      if (friend) {
        friend.doing = 5
        c.lift += this.habit(friend, 'warm') ? 2 : 1
        if (c.lift >= RATE * 3) {
          this.raise(c, this.habit(friend, 'warm') > 1 ? c.max : c.max * 0.45)
          friend.lifted++
          this.count('lifted')
          if (!friend.bot) this.count('liftedByYou')
        }
      } else c.lift = Math.max(0, c.lift - 0.5)
    } else {
      this.work(c, me)
      this.comfort(c, i)
      if (this.kind[i] === P.hatch && c.still === 4) this.dive(c, i)
    }
    if (c.load.some(Boolean) && (this.lit[i] || this.darkness())) for (let n = 0; n < 4; n++) {
      this.stock[n]! += c.load[n]!
      c.load[n] = 0
    }
    this.reload(c, i)
    if (!c.hold) fire(this, c, me)
  }
  raise(c: Crew, hp: number) {
    c.down = false
    c.hp = hp
    c.lift = 0
    this.say('up', c.x, c.y, this.crew.indexOf(c))
  }
  private comfort(c: Crew, i: number) {
    if (c.hp >= c.max) return
    const wasHp = c.hp
    if (this.tick % 5 === 0) for (const t of this.things) {
      if (this.kind[t] !== P.kitchen || this.plan[t] === P.kitchen) continue
      if (far(t % W + 0.5 - c.x, floor(t / W) + 0.5 - c.y) < PARTS[P.kitchen!]!.reach! && !this.is(c, 'gerald')) {
        c.hp += 1
        this.count('soup')
        break
      }
    }
    if (this.tick % 10 === 0) for (const o of this.crew) {
      if (o.down || far(o.x - c.x, o.y - c.y) > 5) continue
      if (this.is(o, 'baker')) c.hp += 0.8
      if (o !== c && this.habit(o, 'warm') > 2) c.hp += 0.6
    }
    // By day a scratch heals by itself, in the light.
    if (this.phase === 'day' && this.lit[i] && this.tick % 3 === 0) c.hp += 1
    c.hp = Math.min(c.max, c.hp)
    if (floor(c.hp / 10) > floor(wasHp / 10)) this.say('heal', c.x, c.y)
  }
  /** Guns fill by themselves in the light near a store, and three times slower while they fire. */
  private reload(c: Crew, i: number) {
    if (this.tick % 5 || c.down) return
    const store = this.lit[i] && (this.habit(c, 'arms') > 2 || this.close(P.store!, c.x, c.y, PARTS[P.store!]!.reach!))
    if (!store) return
    for (const gun of c.guns) {
      const most = this.holds(c, gun)
      if (gun.ammo < most) gun.ammo = Math.min(most, gun.ammo + most / (this.tick - gun.hot < RATE ? 100 : 34))
    }
  }
  holds = (c: Crew, gun: Weapon) => GUNS[gun.k]!.ammo * (this.habit(c, 'mule') > 2 ? 1.5 : 1) * (1 + 0.15 * (gun.rank - 1))
  /** Does one of these stand within so many cells? */
  close(part: number, x: number, y: number, r: number) {
    for (const t of this.things) if (this.kind[t] === part && this.hp[t]! > 0 && far(t % W + 0.5 - x, floor(t / W) + 0.5 - y) <= r) return true
    return false
  }

  // ---- Under the ground

  private dive(c: Crew, i: number) {
    let best = -1, close = 26
    // The next hatch in the direction they look, or else simply the nearest
    for (const t of this.things) {
      if (this.kind[t] !== P.hatch || t === i) continue
      const dx = t % W - i % W, dy = floor(t / W) - floor(i / W), d = far(dx, dy), along = (COS[c.look]! * dx + SIN[c.look]! * dy) / d
      if (d <= 26 && d * (along > 0.6 ? 0.5 : 1) < close) [close, best] = [d * (along > 0.6 ? 0.5 : 1), t]
    }
    if (best < 0) return
    c.under = best
    c.job = -1
    this.say('hatch', c.x, c.y)
  }
  private crawl(c: Crew) {
    const x = c.under % W + 0.5, y = floor(c.under / W) + 0.5, dx = x - c.x, dy = y - c.y, d = far(dx, dy), v = 4.6 / RATE
    if (d <= v) {
      c.x = x
      c.y = y
      c.under = -1
      // Not straight back down again
      c.still = 99
      this.say('hatch', x, y)
      return
    }
    c.x += dx / d * v
    c.y += dy / d * v
  }

  // ---- Work, for whoever stands near it

  reach = (c: Crew) => REACH + this.habit(c, 'arms')
  private work(c: Crew, me: number) {
    c.doing = 0
    if (this.tick % 3 === me % 3 || (c.job >= 0 && !this.useful(c, c.job))) c.job = this.look(c)
    const i = c.job
    if (i < 0) return
    let speed = this.habit(c, 'left') > 1 ? 1 + 0.2 * (this.habit(c, 'left') - 1) : 1
    if (this.is(c, 'postwoman')) speed *= 0.5
    if (this.pair(c, 'mole', 'arms') || this.pair(c, 'arms', 'mole')) speed *= 1.5
    if (this.close(P.bench!, c.x, c.y, PARTS[P.bench!]!.reach!)) speed *= 2
    if (this.plan[i] && this.rooted(i, this.plan[i]!)) {
      // First whatever grows there has to go.
      c.doing = 4
      this.chop(c, i, speed * 2)
    } else if (this.plan[i]) {
      if (this.inTheWay(i)) return void (c.job = -1)
      c.doing = 1
      const part = this.plan[i]!
      if (part === P.ditch || part === P.fill) {
        speed *= [1, 1.5, 2, 3][this.habit(c, 'mole')]!
        if (this.wet[i]! > 0 || this.ground[i] === MUD || this.setup.map === M.beach) speed *= 1.6
        if (this.night > 0 && this.card === C.frost && this.phase === 'night') speed *= 0.5
        if (this.is(c, 'gardener')) speed *= 1.9
      }
      this.labour(i, speed * 100 / Math.max(1, PARTS[part]!.work), me)
    } else if (this.kind[i] && this.hp[i]! < PARTS[this.kind[i]!]!.hp) {
      c.doing = 2
      this.hp[i] = Math.min(PARTS[this.kind[i]!]!.hp, this.hp[i]! + Math.ceil(speed * 1.2))
      if (this.load[i]! < 0) {
        this.load[i] = Math.min(0, this.load[i]! + 6)
        if (!this.load[i] && this.kind[i] === P.lamp) this.light()
      }
      this.count('mended')
    } else if (this.load[i]! < 0 && this.kind[i] === P.lamp) {
      // A lamp that somebody blew out
      c.doing = 2
      this.load[i] = Math.min(0, this.load[i]! + 10)
      if (!this.load[i]) this.light()
    } else if (this.bodies[i]) {
      c.doing = 3
      c.gather += speed
      if (c.gather >= 7) {
        c.gather = 0
        this.bury(c, i)
      }
    } else if (this.thing[i]) {
      c.doing = 4
      this.chop(c, i, speed)
    }
  }
  private chop(c: Crew, i: number, speed: number) {
    const found = FOUND[this.thing[i]!]!
    c.gather += speed
    if (c.gather < found.work) return
    c.gather = 0
    this.harvest(c, i, found.gives)
  }
  /** Does something stand where this part should come? */
  private rooted = (i: number, part: number) => this.thing[i]! > 0 && part !== P.roof && part !== P.floor && !(part === P.ditch && this.thing[i] === EARTHEN)
  /** Progress on a plan, in parts of a hundred */
  private labour(i: number, part: number, me: number) {
    const before = this.done[i]!, whole = part >= 1 ? floor(part) : this.tick % Math.max(1, floor(1 / part)) ? 0 : 1
    this.done[i] = Math.min(100, before + whole)
    if (floor(before / 25) !== floor(this.done[i]! / 25)) this.say('work', i % W + 0.5, floor(i / W) + 0.5, this.plan[i]!, me)
    if (this.done[i]! >= 100) this.finish(i)
  }
  private useful(c: Crew, i: number) {
    const k = this.kind[i]!
    return far(i % W + 0.5 - c.x, floor(i / W) + 0.5 - c.y) <= this.reach(c) && (!!this.plan[i] || (!!k && this.hp[i]! < PARTS[k]!.hp) || (k === P.lamp && this.load[i]! < 0) || (this.bodies[i]! > 0 && this.quiet(c)) || (this.thing[i]! > 0 && c.still > 2))
  }
  /** Nobody to shoot at: time to bury and to gather */
  private quiet(c: Crew) {
    return this.phase === 'day' || (c.still > 6 && !this.dead.some(z => !z.asleep && !z.under && far(z.x - c.x, z.y - c.y) < 4))
  }
  private inTheWay(i: number) {
    const x = i % W + 0.5, y = floor(i / W) + 0.5
    return !!PARTS[this.plan[i]!]!.solid && this.crew.some(o => o.under < 0 && Math.abs(o.x - x) < 0.78 && Math.abs(o.y - y) < 0.78)
  }
  private look(c: Crew) {
    const r = this.reach(c), calm = this.quiet(c)
    // Earth is only dug away where a plan says so.
    let best = -1, least = 99
    for (let y = floor(c.y - r); y <= c.y + r; y++) for (let x = floor(c.x - r); x <= c.x + r; x++) {
      if (!inside(x, y)) continue
      const i = y * W + x, d = far(x + 0.5 - c.x, y + 0.5 - c.y), k = this.kind[i]!
      if (d > r) continue
      let want = 99
      if (this.plan[i]) {
        // Nobody builds a wall around a friend's feet.
        if (!this.inTheWay(i)) want = d
      } else if (k && this.hp[i]! < PARTS[k]!.hp) want = 3 + d
      else if (k === P.lamp && this.load[i]! < 0) want = 1 + d
      else if (this.bodies[i]! > 0 && calm) want = 6 + d
      else if (this.thing[i]! > 0 && this.phase === 'day' && this.thing[i] !== ROCK && c.still > 2 && d < 1.9 && this.thing[i] !== EARTHEN) want = 9 + d + (this.thing[i] === HEDGE ? 1 : 0)
      if (want < least) [least, best] = [want, i]
    }
    return best
  }
  private bury(c: Crew, i: number) {
    this.bodies[i]!--
    this.fresh.add(i)
    this.count('buried')
    const tidy = this.habit(c, 'tidy')
    if (tidy && this.counts.buried! % (4 - tidy) === 0) this.tooth(i % W + 0.5, floor(i / W) + 0.5, 1 + (this.pair(c, 'tidy', 'magpie') ? 1 : 0))
    this.say('bury', i % W + 0.5, floor(i / W) + 0.5)
  }
  private harvest(c: Crew, i: number, gives: Cost) {
    const home = this.lit[this.at(c.x, c.y)] ? this.stock : c.load
    for (let n = 0; n < 4; n++) if (gives[n]) home[n]! += gives[n]!
    this.say('chop', i % W + 0.5, floor(i / W) + 0.5, this.thing[i]!)
    this.left[i]!--
    if (this.left[i]) return
    this.thing[i] = 0
    this.fresh.add(i)
    this.count('gathered')
  }

  // ---- Plans

  afford = (cost: Cost) => cost.every((n, i) => this.stock[i]! >= n)
  pay(cost: Cost, part = 1) {
    cost.forEach((n, i) => void (this.stock[i]! -= floor(n * part)))
  }
  price(part: number): Cost {
    const { cost, id } = PARTS[part]!
    return id === 'kitchen' && this.crew.some(c => this.is(c, 'baker')) ? [0, 0, 0, 0] : cost
  }
  known = (part: number) => PARTS[part]!.night <= this.night
  /** Why not? Or nothing when it can be built here. */
  refusal(i: number, part: number): string | undefined {
    const it = PARTS[part]
    if (!it || part < 1 || !inside(i % W, floor(i / W)) || i % W < 2 || i % W > W - 3) return 'Not here.'
    if (!this.known(part)) return `From night ${it.night}.`
    if (!this.lit[i] && !(part === P.lamp && (this.glow(i) || (this.darkness() && this.near(i % W + 0.5, floor(i / W) + 0.5, 6))))) return this.darkness() ? 'No lamp left. Put a new one close to you first.' : 'Too dark. Put a lamp closer.'
    const k = this.kind[i]!, hole = this.hole[i]!, x = i % W, y = floor(i / W)
    if (this.plan[i]) return 'Somebody is already busy here.'
    if (this.graves.some(grave => grave.open && far(grave.x - x, grave.y - y) < 5)) return 'Too close to a grave.'
    if (it.needs && !this.things.some(t => this.kind[t] === P[it.needs!])) return `You need a ${PARTS[P[it.needs]!]!.name.toLowerCase()} first.`
    if (part === P.roof) return this.roof[i] ? 'There is a roof already.' : undefined
    if (part === P.floor) return this.paved[i] || hole ? 'Only on flat ground.' : undefined
    if (this.ground[i] === SEA || this.flooded(i)) return 'Too wet.'
    if (this.thing[i] === ROCK) return 'A rock. It was here first.'
    if (this.thing[i] === EARTHEN && part !== P.ditch) return 'Dig this away first.'
    if (it.hole) {
      if (!hole) return 'This goes into a ditch.'
      if (this.bodies[i]! > 0 && part !== P.fill) return 'Bury who lies in it first.'
      const now = [0, 0, P.boards, 0, P.stakes, P.oil, P.plank, P.trapdoor][hole]
      return now === part ? 'It is there already.' : undefined
    }
    if (part === P.ditch) {
      if (hole) return 'There is a ditch already.'
      if (this.ground[i] === STONE) return 'Stone. Only dynamite digs here.'
      if (this.ground[i] === CONCRETE) return 'Concrete. No digging here.'
      return k ? 'Something stands here.' : undefined
    }
    if (hole) return 'Fill the ditch in first.'
    // A better wall can take the place of a worse one.
    if (k) return it.solid && it.tab === 'wall' && PARTS[k]!.solid && PARTS[k]!.tab === 'wall' && k !== part ? undefined : 'Something stands here.'
    if (it.wide && (PARTS[this.kind[i - 1]!]!.wide || PARTS[this.kind[i + 1]!]!.wide || PARTS[this.plan[i - 1]!]!.wide || PARTS[this.plan[i + 1]!]!.wide)) return 'These two need a cell between them.'
    return undefined
  }
  /** Not one lamp stands. Then the first new one may come anywhere near you, or nobody could ever build again. */
  darkness() {
    return !this.things.some(t => this.kind[t] === P.lamp)
  }
  /** In the light, or just outside it: a new lamp may stand there, and what falls there comes to you. */
  glow(i: number) {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (inside(i % W + x, floor(i / W) + y) && this.lit[i + y * W + x]) return true
    return false
  }
  want(i: number, part: number, dir: number, team: number) {
    if (this.phase === 'over' || this.refusal(i, part) || !this.afford(this.price(part))) return
    this.pay(this.price(part))
    this.plan[i] = part
    this.done[i] = 0
    this.pdir[i] = dir
    this.by[i] = team + 1
    this.fresh.add(i)
    this.say('plan', i % W + 0.5, floor(i / W) + 0.5, part)
  }
  private undo(i: number, team: number) {
    if (!(i >= 0 && i < N)) return
    // In a public match you can't take down what a stranger built.
    if (this.setup.open && this.by[i] && this.by[i] !== team + 1 && !this.crew[this.by[i]! - 1]?.bot) return
    const give = (part: number, share: number) => this.price(part).forEach((n, s) => void (this.stock[s]! += floor(n * share)))
    if (this.plan[i]) {
      give(this.plan[i]!, 1)
      this.plan[i] = this.done[i] = 0
      this.fresh.add(i)
      return
    }
    const k = this.kind[i]!
    if (!k || !this.lit[i] || (k === P.lamp && this.things.filter(t => this.kind[t] === P.lamp).length < 2)) return
    give(k, 0.5)
    this.say('down', i % W + 0.5, floor(i / W) + 0.5, k)
    this.remove(i)
  }
  private finish(i: number) {
    const part = this.plan[i]!, x = i % W + 0.5, y = floor(i / W) + 0.5
    this.plan[i] = this.done[i] = 0
    this.fresh.add(i)
    this.say('built', x, y, part)
    this.count('built')
    if (part === P.ditch) return this.dig(i, true)
    if (part === P.fill) {
      this.hole[i] = this.bodies[i] = this.fire[i] = this.bridge[i] = this.ice[i] = 0
      return
    }
    if (part === P.roof) return void (this.roof[i] = 1)
    if (part === P.floor) return void (this.paved[i] = 1)
    const into = [0, 0, P.boards, 0, P.stakes, P.oil, P.plank, P.trapdoor].indexOf(part)
    if (into > 1) {
      this.hole[i] = into
      this.load[i] = into === TRAPDOOR ? 3 : 0
      if (into === OIL) this.count('oil')
      return
    }
    this.place(i, part, this.pdir[i]!, this.by[i]! - 1)
  }
  /** Opens the ground. Only what you dig by hand gives earth. */
  dig(i: number, by = false) {
    if (this.thing[i] === EARTHEN) {
      this.thing[i] = this.left[i] = 0
      this.ground[i] = MUD
      if (by) this.stock[EARTH]!++
      this.fresh.add(i)
      return
    }
    if (this.hole[i] || this.kind[i] || this.thing[i] || this.ground[i] === SEA) return
    this.hole[i] = this.setup.map === M.bog ? WATER : DRY
    this.paved[i] = this.load[i] = 0
    if (by) this.stock[EARTH]! += 2
    this.count('dug')
    for (const d of [0, 1, -1, W, -W]) this.fresh.add(i + d)
  }
  place(i: number, part: number, dir: number, team: number) {
    this.kind[i] = part
    this.hp[i] = Math.max(1, PARTS[part]!.hp)
    this.dir[i] = dir
    this.load[i] = 0
    this.by[i] = team + 1
    this.thing[i] = this.left[i] = 0
    this.list()
    this.fresh.add(i)
    if (part === P.lamp) this.light()
  }
  remove(i: number) {
    const k = this.kind[i]!
    this.kind[i] = this.hp[i] = this.load[i] = 0
    this.list()
    this.fresh.add(i)
    if (k === P.lamp) this.light()
  }
  private list() {
    this.things = []
    for (let i = 0; i < N; i++) if (this.kind[i]) this.things.push(i)
  }
  /** Something you built takes a blow. */
  batter(i: number, harm: number) {
    const k = this.kind[i]!
    if (!k || !PARTS[k]!.hp) return
    const keeper = this.crew.reduce((most, c) => far(c.x - i % W, c.y - floor(i / W)) < 5 && !c.down ? Math.max(most, this.habit(c, 'hinges')) : most, 0)
    if (keeper > 2) harm *= 0.5
    else if (keeper > 1) harm *= 0.67
    else if (keeper && (k === P.gate || k === P.lamp)) harm *= 0.5
    // Whole numbers in the grid: the rest is a matter of chance.
    const whole = floor(harm), rest = harm - whole
    this.hp[i]! -= whole + (rest > 0 && this.rnd() < rest ? 1 : 0)
    if (this.hp[i]! > 0) return
    const x = i % W + 0.5, y = floor(i / W) + 0.5, saver = this.crew.reduce((most, c) => Math.max(most, this.habit(c, 'recycler')), 0)
    if (saver) this.price(k).forEach((n, s) => void (this.stock[s]! += floor(n * (saver > 1 ? 1 : 0.5)) + (saver > 2 && s === SCRAP ? 1 : 0)))
    this.say('broke', x, y, k)
    this.count('broke')
    if (k === P.store) for (let s = 0; s < 4; s++) this.stock[s] = floor(this.stock[s]! * 0.6)
    this.remove(i)
    if (k === P.still) this.blast(x, y, 2.2, 60, -1, 90)
  }

  // ---- Light, power and water

  /** Which cells lie in the light of a lamp */
  light() {
    this.lit.fill(0)
    const more = this.crew.some(c => this.is(c, 'watchman')) ? 2 : 0
    for (const t of this.things) {
      if (this.kind[t] !== P.lamp || this.load[t]! < 0) continue
      const r = PARTS[P.lamp!]!.reach! + more, x = t % W, y = floor(t / W)
      for (let j = Math.max(1, y - r); j <= Math.min(H - 2, y + r); j++) for (let i = Math.max(1, x - r); i <= Math.min(W - 2, x + r); i++) if (far(i - x, j - y) <= r + 0.3) this.lit[j * W + i] = 1
    }
  }
  /** Is there power for what stands here? */
  powered(i: number) {
    const x = i % W + 0.5, y = floor(i / W) + 0.5
    if (this.dead.some(z => z.k === Z.electrician && far(z.x - x, z.y - y) < 4.5)) return false
    if (this.setup.map === M.fair && this.lit[i]) return true
    if (this.crew.some(c => this.is(c, 'electrician') && !c.down && far(c.x - x, c.y - y) < 2.4)) return true
    return this.stock[FUEL]! > 0 && this.close(P.power!, x, y, PARTS[P.power!]!.reach!)
  }
  /** Once a second: water runs along ditches, and current along water. */
  private currents() {
    this.live.fill(0)
    const spill = (start: number, most: number, ok: (i: number) => boolean, act: (i: number) => void) => {
      const seen = new Set<number>(), line = [1, -1, W, -W].map(d => start + d).filter(ok)
      line.forEach(i => seen.add(i))
      for (let n = 0; n < line.length && n < most; n++) {
        act(line[n]!)
        for (const d of [1, -1, W, -W]) {
          const j = line[n]! + d
          if (!seen.has(j) && ok(j)) {
            seen.add(j)
            line.push(j)
          }
        }
      }
      return line.length
    }
    let running = 0
    const pour = (i: number) => {
      if (this.hole[i] !== DRY) return
      this.hole[i] = WATER
      this.fresh.add(i)
      this.count('water')
    }
    for (const t of this.things) {
      if (this.kind[t] === P.pump) {
        // One cell at a time, so you see it run
        let poured = 0
        spill(t, 90, i => this.hole[i] === DRY || this.hole[i] === WATER, (i) => {
          if (this.hole[i] === DRY && poured < 3) {
            poured++
            pour(i)
          }
        })
      } else if (this.kind[t] === P.power && (this.stock[FUEL]! > 0 || this.setup.map === M.fair)) {
        running += 1
        if (this.phase === 'night') spill(t, 120, i => this.hole[i] === WATER && !this.ice[i], i => void (this.live[i] = 1))
      }
    }
    for (const c of this.crew) if (this.habit(c, 'plumber') && !c.down) {
      const r = this.habit(c, 'plumber') > 1 ? 4 : 2
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) pour(this.at(c.x + x, c.y + y))
    }
    if (this.card === C.rain && this.phase === 'night') for (let n = 0; n < 60; n++) pour(this.any(N))
    this.power = running > 0 || this.setup.map === M.fair
    if (running && this.phase === 'night' && this.setup.map !== M.fair) {
      // One fuel for every 22 seconds of a generator
      this.fuelled += running
      if (this.fuelled >= 22) {
        this.fuelled -= 22
        this.stock[FUEL] = Math.max(0, this.stock[FUEL]! - 1)
      }
    }
  }

  // ---- The ways in

  /** What it costs to step into a cell, for each way of walking */
  private prices(way: number) {
    const { cost } = this
    for (let i = 0; i < N; i++) {
      const thing = this.thing[i]!
      if (thing === ROCK || thing === TREE) {
        cost[i] = 0
        continue
      }
      const k = this.kind[i]!, hole = this.hole[i]!, hp = this.hp[i]!
      let v = 11
      if (thing) v += way === BIG ? 20 : way === CLIMB ? 15 : way === OPEN ? 800 : 70
      if (k) {
        if (k === P.bank) v += way === CLIMB ? 8 : 34
        else if (PARTS[k]!.solid) v += way === CLIMB ? 22 : way === BIG ? 12 : way === OPEN ? 860 : way === EAT || way === YARD || way === LAMPS ? 8 + Math.min(300, hp >> 2) : 60 + Math.min(620, hp)
        else if (k === P.wire || k === P.hot) v += way === BIG ? 0 : 36
      }
      if (hole && hole !== TRAPDOOR && !this.ice[i] && !this.bridge[i] && this.bodies[i]! < FULL) {
        const deep = hole === STAKES ? 78 : hole === WATER ? 72 : hole === BOARDS ? 24 : 46
        v += way === CLIMB ? 10 : way === BIG ? 18 : floor(deep * (FULL - this.bodies[i]! + 2) / (FULL + 2)) + (this.live[i] ? 130 : 0)
      }
      if (this.fire[i]! > 0) v += 60
      if (this.fear[i]! > 0) v += 120
      if (this.ground[i] === SEA || this.flooded(i)) v += 26
      // They remember where many of them fell.
      v += this.heat[i]! >> 1
      if (v > 1000) v = 1000
      cost[i] = v
    }
    // A crowd is slow, so the next one looks for another way.
    for (const z of this.dead) if (!z.under && !z.asleep) {
      const i = this.at(z.x, z.y)
      if (cost[i] && cost[i]! < 960) cost[i]! += 5
    }
  }
  /** Only the ways that somebody walks: at once when it is new, and then again every second or so. */
  private ways() {
    if (!this.dead.length) {
      if (this.charted.some(Boolean)) {
        this.charted.fill(false)
        for (const field of this.fields) field.fill(NOWHERE)
      }
      return
    }
    let used = 0
    for (const z of this.dead) used |= 1 << DEAD[z.k]!.way
    const every = this.phase === 'day' ? 20 : 3
    for (let way = 0; way < FIELDS; way++) if (used & 1 << way && (!this.charted[way] || this.tick % (every * FIELDS) === way * every)) {
      this.chart(way)
      this.charted[way] = true
    }
  }
  chart(way: number) {
    this.prices(way)
    const goals: [number, number][] = []
    if (way === YARD || way === LAMPS) {
      for (const t of this.things) if (this.kind[t] === (way === YARD ? P.store : P.lamp) && this.load[t]! >= 0) goals.push([t, 0])
    } else if (way === EAT) {
      for (const t of this.things) if (PARTS[this.kind[t]!]!.solid) goals.push([t, 0])
    }
    if (!goals.length) {
      for (const c of this.crew) if (!c.down && c.under < 0) goals.push([this.at(c.x, c.y), this.is(c, 'widow') ? 70 : this.habit(c, 'loud') ? 0 : 30])
      for (const t of this.things) {
        const k = this.kind[t]!
        if (k === P.bell) goals.push([t, 0])
        else if (k === P.lamp || k === P.store) goals.push([t, goals.length ? 130 : 0])
      }
    }
    // Only somebody far down a tunnel is left.
    if (!goals.length) for (const c of this.crew) goals.push([this.at(c.x, c.y), 0])
    flow(this.fields[way]!, this.cost, goals)
  }
  /** From a grave to the lamp, for the footprints by day. Changes nothing. */
  trail(grave: Grave) {
    const keep = this.fields[WALK]!, field = this.fields[WALK] = new Uint16Array(N), path: number[] = []
    this.chart(WALK)
    this.fields[WALK] = keep
    let i = grave.y * W + grave.x
    for (let n = 0; n < 260 && field[i]! > 0 && field[i] !== NOWHERE; n++) {
      let best = i
      for (const d of [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]) if (i + d >= 0 && i + d < N && field[i + d]! < field[best]!) best = i + d
      if (best === i) break
      path.push(i = best)
    }
    return path
  }

  // ---- Hurting and healing

  harm(c: Crew, much: number, by: number) {
    if (c.down || c.under >= 0 || this.phase === 'over') return
    const loud = this.habit(c, 'loud')
    if (loud) much *= [1, 0.9, 0.8, 0.67][loud]!
    c.hp -= much
    c.bitten = 8
    if (by >= 0) c.grudge = by
    if (c.hp > 0) return
    const handgun = c.guns[0]!
    if (handgun.gold && !c.spent) {
      // Last Word
      c.spent = true
      c.hp = c.max * 0.35
      for (const z of this.dead) if (!z.under && far(z.x - c.x, z.y - c.y) < 5.5) this.hurt(z, 90, this.crew.indexOf(c), 1, G.handgun!)
      this.say('word', c.x, c.y)
      return
    }
    c.hp = 0
    c.felled = by
    c.down = true
    c.lift = 0
    c.load = [0, 0, 0, 0]
    this.say('fall', c.x, c.y, this.crew.indexOf(c))
    this.count('downs')
  }
  /** Hurts one of the dead. `how` is BULLET, BLADE and so on; `by` is one of the crew, or -1 for a trap or a turret. */
  hurt(z: Body, much: number, by: number, how: number, gun = -1): boolean {
    return fell(this, z, much, by, how, gun)
  }
  /** An explosion. It hurts the dead, and what you built a little. */
  blast(x: number, y: number, r: number, harm: number, by: number, walls: number, gun = -1) {
    this.say('boom', x, y, r)
    for (const z of this.dead) {
      if (z.hp <= 0 || (z.under && z.k !== Z.mole)) continue
      const d = far(z.x - x, z.y - y)
      if (d > r + 0.3) continue
      if (!DEAD[z.k]!.heavy && d > 0.1) {
        z.x += (z.x - x) / d * 0.5
        z.y += (z.y - y) / d * 0.5
      }
      this.hurt(z, harm * (1 - 0.5 * d / r), by, 5, gun)
    }
    const reach = Math.ceil(r)
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      const cell = this.at(x + i, y + j), d = far(cell % W + 0.5 - x, floor(cell / W) + 0.5 - y)
      if (d > r) continue
      if (this.hole[cell] === OIL) this.ignite(cell, 110)
      if (walls && this.kind[cell]) this.batter(cell, walls * (1 - 0.5 * d / r))
      if (walls && this.thing[cell] && this.thing[cell] !== ROCK && by >= -1) {
        this.thing[cell] = this.left[cell] = 0
        this.fresh.add(cell)
      }
    }
    if (by < 0 && walls) for (const c of this.crew) if (!c.down && c.under < 0 && far(c.x - x, c.y - y) < r) this.harm(c, 22, -1)
  }
  ignite(i: number, ticks: number, by = 0) {
    if (!inside(i % W, floor(i / W)) || this.ground[i] === SEA) return
    if (this.hole[i] === WATER || this.wet[i]! > 20 || (this.card === C.rain && this.phase === 'night' && this.hole[i] !== OIL)) {
      if (this.rnd() < 0.3) this.say('steam', i % W + 0.5, floor(i / W) + 0.5)
      return
    }
    if (!this.fire[i]) this.say('fire', i % W + 0.5, floor(i / W) + 0.5)
    this.fire[i] = Math.max(this.fire[i]!, ticks * (by > 2 ? 2 : 1))
  }

  // ---- Teeth and cards

  tooth(x: number, y: number, worth: number) {
    if (this.card === C.gold && this.phase === 'night') worth *= 2
    if (this.card === C.moon && this.phase === 'night' && this.rnd() < 0.5) worth++
    // Never more than the picture can show: then they pile up.
    if (this.teeth.length >= 160) this.teeth[this.any(160)]![2]! += worth
    else this.teeth.push([x, y, worth, 0, this.glow(this.at(x, y)) ? 0 : 1])
  }
  /** Wood, scrap and so on, out of somebody's pockets */
  good(x: number, y: number, what: number, much: number) {
    const pile = this.goods.length >= 120 && this.goods.find(good => good[5] === what)
    if (pile) pile[2]! += much
    else this.goods.push([x, y, much, 0, this.glow(this.at(x, y)) ? 0 : 1, what])
  }
  /** What one of them leaves behind for what you build. The night pays for the day, so nobody has to go out and look for it. */
  leave(z: Body) {
    const kind = DEAD[z.k]!, boss = isBoss(z.k), much = boss ? 0.6 + 0.4 * this.heads : this.wage * kind.points
    if (!z.poor) LEAVES[kind.id]?.forEach((part, what) => {
      this.carry[what]! += part * much
      while (this.carry[what]! >= 1) {
        const n = Math.min(4, floor(this.carry[what]!))
        this.carry[what]! -= n
        this.good(z.x + (this.rnd() - 0.5) * (boss ? 3 : 1), z.y + (this.rnd() - 0.5) * (boss ? 3 : 1), what, n)
      }
    })
  }
  /** How far somebody can call things out of the dark */
  private calls = (c: Crew) => Math.max([2, 7, 12, 12][this.habit(c, 'magpie')]!, this.is(c, 'postwoman') ? 12 : 0)
  /** By night everything that fell in or near the light comes to you, and by day all the rest. Returns who has it now. */
  private fly(thing: number[]) {
    const [x, y, , age, dark] = thing as [number, number, number, number, number], all = this.phase === 'day' || (!dark && age > 7)
    thing[3]!++
    let close: Crew | undefined, real = 999
    for (const c of this.crew) {
      if (c.down || c.under >= 0) continue
      const d = far(c.x - x, c.y - y)
      if (d < real && (all || d < this.calls(c))) [real, close] = [d, c]
    }
    if (!close) return
    const v = Math.min(real, this.phase === 'day' ? 1.3 : 0.55)
    if (real > 0) {
      thing[0] = x + (close.x - x) / real * v
      thing[1] = y + (close.y - y) / real * v
    }
    return real < 0.7 ? close : undefined
  }
  private got(tooth: number[], double = 1) {
    this.teethSum += tooth[2]! * double
    this.count('teeth', tooth[2]! * double)
    if (tooth[4]) this.count('teethOut', tooth[2])
    this.say('tooth', tooth[0]!, tooth[1]!, tooth[2]!)
    tooth[2] = 0
  }
  private store(good: number[], double = 1) {
    this.stock[good[5]!]! += good[2]! * double
    this.say('goods', good[0]!, good[1]!, good[5]!, good[2]! * double)
    good[2] = 0
  }
  private pick() {
    const gold = this.card === C.gold && this.phase === 'night'
    for (const tooth of this.teeth) {
      const c = this.fly(tooth)
      if (c) this.got(tooth, this.habit(c, 'magpie') > 2 && this.rnd() < 0.25 ? 2 : 1)
      else if (gold && tooth[4] && tooth[3]! > RATE * 14) {
        this.say('crow', tooth[0]!, tooth[1]!)
        tooth[2] = 0
      }
    }
    for (const good of this.goods) {
      const c = this.fly(good)
      if (c) this.store(good, this.habit(c, 'mule') && this.rnd() < (this.habit(c, 'mule') > 1 ? 0.34 : 0.2) ? 2 : 1)
    }
    this.swept()
    while (this.teethSum >= need(this.level, this.heads)) {
      this.teethSum -= need(this.level, this.heads)
      this.level++
      this.say('level')
      for (const c of this.crew) this.deal(c)
    }
    for (const crate of this.crates) {
      // One that somebody built over is opened by whoever is nearest.
      const c = this.near(crate.x, crate.y, this.kind[this.at(crate.x, crate.y)] ? 99 : 1.6)
      if (!c) continue
      if (crate.what === 1) this.deal(c)
      else {
        this.stock[WOOD]! += 4
        this.stock[SCRAP]! += 7
        this.stock[FUEL]! += 3
      }
      this.count('crates')
      this.say('crate', crate.x, crate.y, crate.what)
      crate.what = -1
    }
    this.crates = this.crates.filter(({ what }) => what >= 0)
  }
  /** Away with what somebody took */
  private swept() {
    if (this.teeth.some(tooth => !tooth[2])) this.teeth = this.teeth.filter(tooth => tooth[2])
    if (this.goods.some(good => !good[2])) this.goods = this.goods.filter(good => good[2])
  }
  /** A card for one of the crew. What is on it is only drawn when its turn comes, or two could offer the same. */
  deal(c: Crew) {
    c.cards.push([])
    this.tidy(c)
  }
  /** The first hand has to fit what they carry now. */
  tidy(c: Crew) {
    while (c.cards.length) {
      const hand = c.cards[0]!
      if (hand.length && hand.every(card => this.fits(c, card))) return
      if (hand[0]?.[0] !== 5) return void (c.cards[0] = this.hand(c))
      const again = this.bounty(c, hand[0][2]!)
      if (again.length) return void (c.cards[0] = again)
      c.cards.shift()
    }
  }
  private fits(c: Crew, [what, which, extra]: number[]) {
    const gun = c.guns.find(({ k }) => k === which)
    if (what === 1) return !gun && c.guns.length < HANDS
    if (what === 2) return !!gun && !gun.gold && gun.rank < RANKS && (gun.rank === 2) === !!extra
    if (what === 3) return c.habits[which!] === extra! - 1 && (extra! > 1 || c.habits.filter(Boolean).length < HABIT_SLOTS)
    if (what === 4) return !!gun && !gun.gold && gun.rank === RANKS && gun.gift >= 0
    if (what === 5) return !!gun && !gun.gold && gun.gift < 0
    return true
  }
  /** Three cards. A card is [what, which, extra]: 1 new gun, 2 a gun goes up, 3 a habit, 4 a gun turns into gold, 5 a gift, 6 a meal, 7 a load of stuff. */
  private hand(c: Crew) {
    const pool: [number[], number][] = [], own = c.guns.map(({ k }) => k)
    for (const gun of c.guns) {
      if (gun.gold) continue
      if (gun.rank === RANKS && gun.gift >= 0 && this.golden(gun.k)) pool.push([[4, gun.k, 0], 99])
      else if (gun.rank === 2) pool.push([[2, gun.k, 1], 5], [[2, gun.k, 2], 5])
      else if (gun.rank < RANKS) pool.push([[2, gun.k, 0], gun.k === G.handgun || gun.k === G.spade ? 4 : 7])
    }
    if (own.length < HANDS) for (let k = 2; k < GUNS.length; k++) if (!own.includes(k)) pool.push([[1, k, 0], own.length < 3 ? 2.2 : 1.1])
    const taken = c.habits.filter(Boolean).length
    c.habits.forEach((rank, h) => {
      if (rank ? rank < 3 : taken < HABIT_SLOTS) pool.push([[3, h, rank + 1], rank ? 2.6 : 1])
    })
    const hand: number[][] = []
    while (hand.length < 3 && pool.length) {
      const sum = pool.reduce((all, [, weight]) => all + weight, 0)
      let at = this.rnd() * sum, n = 0
      while (n < pool.length - 1 && (at -= pool[n]![1]) >= 0) n++
      hand.push(pool[n]![0])
      pool.splice(n, 1)
    }
    while (hand.length < 3) hand.push(hand.some(([what]) => what === 6) ? [7, 0, 0] : [6, 0, 0])
    return hand
  }
  /** Does the building stand that this gun wants to turn into gold? */
  golden(k: number) {
    const part = P[GUNS[k]!.built]!
    return this.things.some(t => this.kind[t] === part && this.lit[t]) && (part !== P.lamp || this.things.filter(t => this.kind[t] === part).length > 1)
  }
  choose(c: Crew, n: number) {
    const card = c.cards[0]?.[n]
    if (!card || !this.fits(c, card)) return
    c.cards.shift()
    const [what, which, extra] = card as [number, number, number], gun = c.guns.find(({ k }) => k === which)
    if (what === 1 && !gun && c.guns.length < HANDS) c.guns.push(this.gun(which))
    else if (what === 2 && gun) {
      gun.rank++
      if (extra) gun.side = extra - 1
      gun.ammo = this.holds(c, gun)
    } else if (what === 3) {
      c.habits[which] = extra
      this.count('habits')
      if (extra === 3) this.count('habit3')
    } else if (what === 4 && gun) {
      gun.gold = true
      gun.ammo = this.holds(c, gun)
      this.count(`gold:${GUNS[which]!.id}`)
      this.count('gold')
    } else if (what === 5 && gun) gun.gift = extra
    else if (what === 6) c.hp = c.max
    else if (what === 7) {
      this.stock[WOOD]! += 6
      this.stock[SCRAP]! += 6
      this.stock[FUEL]! += 2
    }
    this.say('chose', c.x, c.y, what, which)
    this.tidy(c)
  }
  /** A boss fell: everybody hangs what it carried on one of their guns. */
  gifts(boss: number) {
    const id = DEAD[boss]!.id, gift = GIFTS.findIndex(({ boss }) => boss === id)
    if (gift < 0) return
    for (const c of this.crew) {
      const hand = this.bounty(c, gift)
      if (hand.length) c.cards.unshift(hand)
    }
  }
  private bounty(c: Crew, gift: number) {
    return c.guns.filter(({ gift, gold }) => gift < 0 && !gold).sort((a, b) => b.rank - a.rank || a.k - b.k).slice(0, 3).map(({ k }) => [5, k, gift])
  }

  // ---- What you throw

  private toss(c: Crew, me: number, what: number, x: number, y: number) {
    const it = THROWS[what]
    if (!it || it.night > this.night || c.down || c.under >= 0 || c.cool > 0 || !this.afford(it.cost)) return
    this.pay(it.cost)
    c.cool = RATE
    let dx = x - c.x, dy = y - c.y
    const d = far(dx, dy), most = Math.min(d, it.reach)
    if (d > 0) {
      dx *= most / d
      dy *= most / d
      c.look = facing(dx, dy)
    }
    const ticks = Math.max(4, floor(most * 1.5))
    this.shots.push({ k: it.id, x: c.x, y: c.y, dx: dx / ticks, dy: dy / ticks, left: ticks, harm: 0, by: me, gun: -1, a: ticks, b: 0, hit: [] })
    this.say('toss', c.x, c.y, what)
    this.count(`threw:${it.id}`)
  }
  /** Dynamite on a grave: somebody has to stay and keep the fuse dry. */
  lightFuse(x: number, y: number) {
    const grave = this.graves.find(grave => grave.open && !grave.charge && far(grave.x + 0.5 - x, grave.y + 0.5 - y) < 2.6)
    if (!grave) return false
    grave.charge = RATE * FUSE
    grave.owed = 0
    this.say('fuse', grave.x, grave.y)
    return true
  }
  private burnDown(grave: Grave) {
    const held = this.crew.some(c => !c.down && far(c.x - grave.x, c.y - grave.y) < 9)
    if (!held) {
      // Nobody there: they pinch out the fuse, slowly.
      if (this.tick % 4 === 0 && ++grave.charge > RATE * (FUSE + 3)) {
        grave.charge = 0
        this.say('pinched', grave.x, grave.y)
      }
      return
    }
    grave.charge--
    const all = points(this.night, this.heads, this.setup.hard) * 0.42
    grave.owed += all / (RATE * FUSE)
    while (grave.owed >= 1 && this.dead.length < 250) {
      const k = this.night > 3 && grave.owed >= 2 && this.rnd() < 0.3 ? Z.paperboy! : Z.villager!
      grave.owed -= 1
      this.spawn(k, grave.x + this.rnd() * 2 - 0.5, grave.y + this.rnd() * 2, this.graves.indexOf(grave))
    }
    if (grave.charge > 0) return
    grave.open = false
    this.closed++
    this.count('closed')
    this.blast(grave.x + 0.5, grave.y + 0.5, 3, 120, 0, 0)
    this.say('closed', grave.x, grave.y)
    this.drop(1)
    this.drop(0)
    for (const c of this.crew) this.deal(c)
    // Whoever still waited down there goes to another one.
    if (this.graves.some(({ open }) => open)) {
      this.share()
      return
    }
    this.wake()
  }
  private wake() {
    this.last = true
    // He comes alone: whoever else would lead this night stays in bed.
    if (this.phase === 'day') {
      this.boss = -1
      this.dusk()
    }
    this.queue = []
    const { x, y } = this.graves[this.any(this.graves.length)]!
    this.spawn(Z.landlord!, x, y, 0)
    this.say('landlord', x, y)
  }
  /** One more of them, called up by a boss */
  call(k: number, x: number, y: number) {
    const z = this.spawn(k, x, y, 0)
    z.poor = true
    return z
  }
  spawn(k: number, x: number, y: number, from: number): Body {
    const kind = DEAD[k]!
    let hp = kind.hp * tough(this.night, this.closed, isBoss(k) ? 1 : this.heads, this.setup.hard)
    if (isBoss(k)) hp *= (0.5 + 0.5 * this.heads) * (this.night > BOSS_EVERY ? 1 : 0.85) * (k === Z.landlord ? 1 : 1 + 0.5 * floor(this.night / (BOSS_EVERY * BOSSES.length)))
    const z: Body = { id: this.serial++, k, x, y, hp, max: hp, way: 1, cool: this.any(12), stuck: 0, under: k === Z.gravedigger || k === Z.mole ? 1 : 0, wet: 0, cold: 0, burn: 0, stun: 0, glue: 0, mark: 0, chain: 0, rage: 0, a: 0, b: 0, c: 0, from, asleep: false, free: false, shock: 0 }
    this.dead.push(z)
    if (this.next.length <= this.dead.length) this.next = new Int16Array(this.next.length * 2)
    this.say('rise', x, y, k)
    return z
  }

  // ---- Nights and days

  /** Who comes tonight, and from where. Known by day, so you can read the ground. */
  muster() {
    this.queue = []
    this.boss = this.night % BOSS_EVERY === 0 ? this.bag[floor(this.night / BOSS_EVERY - 1) % this.bag.length]! : -1
    this.share()
    let left = points(this.night, this.heads, this.setup.hard) * (this.card === C.market ? 0.5 : 1) * (this.boss >= 0 ? 0.75 : 1)
    const kinds = DEAD.map((kind, k) => ({ ...kind, k })).filter(({ from, id }) => from <= Math.min(98, this.night) && !(this.card === C.market && id === 'villager'))
    // Whoever is new comes for certain.
    for (const { k, points, from } of kinds) if (k !== Z.villager && from === this.night) {
      this.queue.push(k)
      left -= points
    }
    const crowdy = Math.max(0.3, 0.72 - this.night * 0.025)
    for (let n = 0; left > 0 && n < 900; n++) {
      const rest = kinds.filter(({ points, id }) => points <= left + 1 && id !== 'villager')
      const one = !rest.length || (this.card !== C.market && this.rnd() < crowdy) ? kinds.find(({ id }) => id === 'villager') : rest[this.any(rest.length)]
      if (!one) break
      this.queue.push(one.k)
      left -= one.points
    }
    for (let n = this.queue.length - 1; n > 0; n--) {
      const m = this.any(n + 1), other = this.queue[n]!
      this.queue[n] = this.queue[m]!
      this.queue[m] = other
    }
    // In the first night they come a few at a time and nobody special is first.
    this.offer = this.night >= CARDS_FROM ? this.two() : []
    this.wage = this.wages()
    for (const grave of this.graves) grave.owed = 0
  }
  /** What they carry, for each point: the same purse, whether few come or many */
  private wages() {
    return purse(this.night, this.heads) / Math.max(6, this.queue.reduce((sum, k) => sum + DEAD[k]!.points, 0), this.phase === 'night' && this.since ? points(this.night, this.heads, this.setup.hard) : 0)
  }
  private two() {
    const a = this.any(CARDS.length), b = (a + 1 + this.any(CARDS.length - 1)) % CARDS.length
    return [a, b]
  }
  /** One grave gives about half, the others share the rest. */
  private share() {
    const open = this.graves.map((grave, i) => grave.open ? i : -1).filter(i => i >= 0), main = open[this.any(open.length)]
    this.route = this.graves.map((grave, i) => !grave.open ? 0 : open.length === 1 ? 100 : i === main ? 50 : floor(50 / (open.length - 1)))
  }
  grave() {
    let at = this.any(100)
    for (let i = 0; i < this.route.length; i++) if (this.route[i] && (at -= this.route[i]!) < 0) return i
    return Math.max(0, this.graves.findIndex(({ open }) => open))
  }
  private dusk() {
    this.phase = 'night'
    this.since = this.late = 0
    this.dark = spread(this.night) * RATE
    this.owed = 0
    this.dogUsed = false
    for (const c of this.crew) {
      c.ready = -1
      c.spent = false
    }
    if (this.card === C.market || this.card === C.double) {
      const { offer } = this
      if (this.card === C.market) this.muster()
      this.offer = offer
      this.double = this.card === C.double
    }
    if (this.card === C.rain) for (let i = 0; i < N; i++) if (this.hole[i] === DRY && this.rnd() < 0.5) {
      this.hole[i] = WATER
      this.fresh.add(i)
    }
    if (this.card === C.frost) for (let i = 0; i < N; i++) if (this.hole[i] === WATER) this.freeze(i)
    for (const t of this.things) if (this.kind[t] === P.log) this.load[t] = 0
    for (const z of this.dead) z.asleep = false
    if (this.boss >= 0) {
      const grave = this.graves[this.grave()]!, z = this.spawn(this.boss, grave.x, grave.y, 0)
      this.say('boss', z.x, z.y, z.k)
    }
    for (const [who, ...gun] of this.friends) {
      const grave = this.graves[this.grave()]!, z = this.spawn(Z.friend!, grave.x + 1, grave.y + 1, 0)
      z.a = who!
      z.b = gun[0]!
      z.c = gun[1]! + gun[2]! * 10 + 10 + (gun[3]! + 1) * 1000
    }
    this.friends = []
    this.say('dusk', this.night)
  }
  freeze(i: number) {
    this.ice[i] = RATE * 25
    this.fresh.add(i)
  }
  /** Is the night over? */
  private watch() {
    const awake = this.dead.filter(z => z.hp > 0 && !z.asleep)
    if (this.setup.map === M.beach) {
      // Two high tides in a night
      const t = this.since / Math.max(1, this.dark), wave = t < 0.2 || t > 1.05 ? 0 : t < 0.35 ? (t - 0.2) / 0.15 : t < 0.5 ? (0.5 - t) / 0.15 : t < 0.7 ? 0 : t < 0.85 ? (t - 0.7) / 0.15 : Math.max(0, (1.05 - t) / 0.2)
      const tide = floor(EBB - (EBB - FLOOD) * wave)
      if (tide !== this.tide) {
        this.tide = tide
        for (let i = 0; i < N; i++) if (this.flooded(i) && this.hole[i] === DRY) this.hole[i] = WATER
      }
    }
    if (this.queue.length || this.since < RATE * 6) return
    if (!awake.length) return this.dawn()
    if (awake.length <= 6 && !awake.some(z => isBoss(z.k) || z.k === Z.friend)) {
      // The sun is nearly up: it burns the last few.
      if (++this.late > RATE * 16) for (const z of awake) {
        z.under = 0
        this.hurt(z, z.max / 40, -1, 3)
      }
    } else this.late = 0
  }
  dawn() {
    const { last, double } = this, before = this.night
    this.count('nights')
    this.say('dawn', before)
    for (const c of this.crew) {
      if (c.under >= 0) c.under = -1
      if (!c.down) continue
      if (!c.bot) this.count('dawnDown')
      // Whoever still lies there wakes up at the lamp. What they carried did not.
      const best = c.guns.filter(({ k, gold }) => k > 1 && !gold).sort((a, b) => b.rank - a.rank)[0]
      const lamp = this.things.find(t => this.kind[t] === P.lamp) ?? MIDDLE * W + MIDDLE
      if (best && !this.lit[this.at(c.x, c.y)]) {
        c.guns.splice(c.guns.indexOf(best), 1)
        this.friends.push([this.crew.indexOf(c), best.k, best.rank, best.side, best.gift])
        this.tidy(c)
      }
      c.x = lamp % W + 0.5
      c.y = floor(lamp / W) + 1.6
      this.raise(c, c.max * 0.5)
    }
    for (const c of this.crew) c.hp = Math.min(c.max, c.hp + c.max * 0.4)
    DAWN.forEach((n, i) => void (this.stock[i]! += floor(n * (0.6 + 0.4 * this.heads))))
    for (const t of this.things) {
      if (this.kind[t] === P.sawmill) this.stock[WOOD]! += 10
      if (this.kind[t] === P.still) this.stock[FUEL]! += 5
    }
    if (this.setup.map === M.quarry || this.setup.map === M.fair) this.stock[EARTH]! += 8
    if (this.card === C.wind) this.stock[WOOD]! += 14
    if (this.card === C.dark || this.card === C.double) this.drop(0)
    if (this.card === C.market) for (const c of this.crew) this.deal(c)
    if (this.card === C.double) this.gifts(this.bag[this.any(this.bag.length)]!)
    this.drop(this.night % 3 ? 0 : 1)
    for (let i = 0; i < N; i++) {
      this.heat[i]! >>= 1
      if (this.ice[i]) this.fresh.add(i)
      this.ice[i] = this.fear[i] = 0
      // Nobody has to go out there to bury them: who lies outside your light is fetched by the foxes.
      if (this.bodies[i] && !this.hole[i] && !this.lit[i]) this.bodies[i] = 0
      // The fire goes out, and what it burned is gone.
      this.fire[i] = 0
    }
    for (const z of this.dead) if (z.k !== Z.scarecrow || z.hp <= 0) z.hp = 0
    else z.asleep = true
    this.tide = EBB
    this.card = -1
    this.zones = this.zones.filter(({ k }) => k === 'queen')
    this.shots = []
    this.night++
    this.since = 0
    this.phase = 'day'
    this.boss = -1
    if (last) {
      // The Landlord is gone. New graves, for whoever likes it here.
      this.last = false
      for (const grave of this.graves) grave.open = this.graves.indexOf(grave) % 2 === 0
    }
    this.muster()
    if (double) {
      this.double = false
      this.card = -1
      this.dusk()
    }
  }
  /** A crate comes down in your light, a few steps from a lamp. */
  private drop(what: number) {
    const lamps = this.things.filter(t => this.kind[t] === P.lamp && !(this.load[t]! < 0)), home = lamps[0] ?? MIDDLE * W + MIDDLE
    let x = home % W + 0.5, y = floor(home / W) + 1.6
    for (let n = 0; n < 60; n++) {
      const a = this.any(TURNS), r = 2 + this.any(n < 30 ? 3 : 6), i = this.at(home % W + 0.5 + COS[a]! * r, floor(home / W) + 0.5 + SIN[a]! * r)
      if (!this.free(i) || this.plan[i] || this.hole[i] || this.bodies[i] || this.ground[i] === SEA || this.crates.some(box => this.at(box.x, box.y) === i)) continue
      x = i % W + 0.5
      y = floor(i / W) + 0.5
      break
    }
    // More than four, and the oldest has been carried off.
    if (this.crates.length > 3) this.crates.shift()
    this.crates.push({ x, y, what })
  }
  private daytime() {
    // Among strangers the computer also makes plans. Alone with friends it waits for yours.
    if ((this.setup.open || !this.crew.some(c => !c.bot)) && this.tick % 30 === 0 && this.crew.some(c => c.bot)) architect(this, this.crew.findIndex(c => c.bot))
    // Strangers don't wait for each other for ever.
    const people = this.crew.filter(c => !c.bot), ready = people.filter(c => c.ready >= 0)
    const now = this.setup.open && this.since > RATE * DAY_OPEN
    if (!now && (!people.length || ready.length < people.length)) {
      // With nobody but the computer around, the day is as long as their work.
      if (people.length || this.since < RATE * 45) return
    }
    if (this.offer.length) {
      const votes = [0, 1].map(n => ready.filter(c => c.ready === n).length)
      this.card = this.offer[votes[1]! > votes[0]! ? 1 : 0]!
      this.count(`card:${CARDS[this.card]!.id}`)
    }
    this.dusk()
  }
  /** Alone you have a dog. It fetches what fell in the dark, and once a night it pulls you up. */
  private dog() {
    if (this.crew.length > 1) return
    const c = this.crew[0]!
    if (!this.dogAt.length) this.dogAt = [c.x - 1, c.y + 0.4, 0]
    const d = this.dogAt
    let x = c.x - COS[c.look]! * 1.3, y = c.y + 0.5, v = 0.3
    if (!c.down) {
      let near = 20
      for (const list of [this.teeth, this.goods]) for (const it of list) {
        const e = far(it[0]! - d[0]!, it[1]! - d[1]!)
        if (it[4] && e < near && far(it[0]! - c.x, it[1]! - c.y) < 15) [near, x, y, v] = [e, it[0]!, it[1]!, 0.42]
      }
      d[2] = 0
    } else {
      x = c.x + 0.6
      y = c.y
    }
    const real = far(x - d[0]!, y - d[1]!)
    if (real > 0.25) {
      v = Math.min(real, real > 6 ? 0.8 : v)
      d[0]! += (x - d[0]!) / real * v
      d[1]! += (y - d[1]!) / real * v
    } else if (c.down && !this.dogUsed && ++d[2]! > RATE * 2.5) {
      this.dogUsed = true
      this.raise(c, c.max * 0.5)
      this.count('dogLift')
      // Room to get away
      for (const z of this.dead) if (far(z.x - c.x, z.y - c.y) < 3) z.stun = Math.max(z.stun, 30)
      this.say('bark', c.x, c.y)
    }
    if (!c.down) {
      for (const tooth of this.teeth) if (far(tooth[0]! - d[0]!, tooth[1]! - d[1]!) < 0.8) this.got(tooth)
      for (const good of this.goods) if (far(good[0]! - d[0]!, good[1]! - d[1]!) < 0.8) this.store(good)
    }
    this.swept()
  }
  private ending() {
    if (this.crew.some(c => !c.down) || (this.crew.length === 1 && !this.dogUsed)) return
    this.phase = 'over'
    this.lost = true
    this.say('lost')
  }
  /** The Landlord fell. */
  victory() {
    this.won = true
    this.count('won')
    this.say('won')
    // Nobody survives him, not even those who sleep, dig or don't mind fire.
    for (const z of this.dead) if (z.hp > 0) {
      z.under = 0
      z.asleep = false
      this.hurt(z, 99999, -1, 3)
      z.hp = 0
    }
    this.queue = []
    this.shots = []
  }
  /** Runs its course by itself: helpers for the picture and the tests */
  play = (beat: Beat<Order>) => this.step(beat)
}
/** Seconds that somebody has to stay near a fuse */
export const FUSE = 12
/** Seconds of day in a public match */
export const DAY_OPEN = 75
