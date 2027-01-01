import { ALL, ANSWER, BENCH, COAL, DECKS, DOWN, FRY, JUMP, LADDER, LEFT, MASH, PAUSE, RACKS, RATE, RIGHT, SHELLS, STARCH, STATIONS, THROW, TOTS, TRAPS, UP, USE, WIDE, deckOf, move, newBody, type Body, type Part, type Shell, type StationId, type Thing } from './plan'
import { think } from './bot'
import { SCENES, sceneTicks, type SceneId } from './script'

// Every browser runs this engine from the same seed and keys. Only + - * / and whole-number chance: no Math.random, no sines.

export interface Setup { bots: number; skill: number; chapter: number }
export const CHAPTERS = ['The whole story', 'The scrap heap', 'The repo drones', 'Grandpa’s crate', 'The last stand', 'The Appraiser'] as const

export type DamageKind = 'fire' | 'leak' | 'goo'
export interface Damage { id: number; kind: DamageKind; deck: number; x: number; age: number; fix: number }
export interface Item { id: number; thing: Thing; x: number; y: number; vx: number; vy: number; fuse: number; /** Came through the hatch just now */ mail: number; still: boolean }
export interface Machine {
  hull: number
  steam: number
  heat: number
  burn: number
  loaded: Thing[]
  /** The second barrel waits for this many ticks */
  second: number
  cool: number
  aim: number
  shield: number
  shielding: boolean
  jump: number
  vent: number
  /** Shell slots that are being filled again */
  rack: [number, number, number]
  damage: Damage[]
  items: Item[]
  parts: Part[]
}
export interface Pilot {
  body: Body
  hands: Thing | null
  /** Fuse of a live shell in your hands; 0 is none */
  fuse: number
  keys: number
  fresh: number
  /** Progress of what you hold E for, 0 to 1 */
  hold: number
  act: '' | 'fire' | 'shield' | 'whistle' | 'fix' | 'winch'
  /** A press that took something doesn't also work a lever. */
  spent: boolean
  human: boolean
  /** The last keys this player sent, and the ticks since then without any */
  said: number
  idle: number
  /** Ticks since anything useful happened */
  stuck: number
  skip: boolean
  /** What the computer feels like shooting next */
  whim: number
  stats: Record<Stat, number>
}
export type Stat = 'fired' | 'blocked' | 'coal' | 'fixed' | 'caught' | 'floored'
/** Where a shot comes from or goes: a machine, or one of these */
export const BOSS = 2, CARRIER = 3, HAY = 4
export interface Shot {
  id: number
  kind: Thing
  from: number
  to: number
  deck: number
  wind: number
  windFor: number
  t: number
  flight: number
  /** Tots that are still on their way */
  left: number
  /** A throw of the dice for the computer, 0 to 99 */
  luck: number
  /** Aimed at the drones on your brother's machine */
  kind2?: 'drones'
}
export interface Drone { id: number; on: number; deck: number; t: number; side: number }
export interface Drawer { deck: number; kind: Shell; open: number; side: number }

export type Phase = 'scene' | 'lesson' | 'duel' | 'ko' | 'pick' | 'raid' | 'stand' | 'boss' | 'down' | 'over'
export interface News {
  type: 'pick' | 'drop' | 'load' | 'swap' | 'feed' | 'fixing' | 'fixed' | 'wind' | 'launch' | 'block' | 'dodge' | 'melt' | 'clash' | 'hit' | 'floored' | 'padjump' | 'landed' | 'vent' | 'hot' | 'nosteam' | 'throw' | 'pass' | 'catch' | 'boom' | 'drone' | 'bite' | 'dronedown' | 'carrierhit' | 'bonk'
    | 'drawer' | 'drawerhit' | 'wrong' | 'hay' | 'beat' | 'crank' | 'part' | 'phase' | 'ko' | 'blown' | 'caughtshell' | 'aim' | 'starch' | 'hop'
  team: number
  kind?: number
  deck?: number
  x?: number
  by?: number
}

type Step = { do: 'scene'; id: SceneId | 'duel1' | 'duel2' } | { do: 'lesson' } | { do: 'duel'; n: 1 | 2 } | { do: 'pick'; n: 1 | 2 } | { do: 'raid' } | { do: 'stand' } | { do: 'boss'; n: number } | { do: 'over' }
const PLOT: Step[] = [
  { do: 'scene', id: 'prologue' }, { do: 'lesson' },
  { do: 'scene', id: 'duel1_intro' }, { do: 'duel', n: 1 }, { do: 'scene', id: 'duel1' }, { do: 'pick', n: 1 },
  { do: 'scene', id: 'raid_intro' }, { do: 'raid' }, { do: 'scene', id: 'raid_win' },
  { do: 'scene', id: 'duel2_intro' }, { do: 'duel', n: 2 }, { do: 'scene', id: 'duel2' }, { do: 'pick', n: 2 },
  { do: 'scene', id: 'stand_intro' }, { do: 'stand' }, { do: 'scene', id: 'clamp' },
  { do: 'scene', id: 'boss_intro' }, { do: 'boss', n: 1 }, { do: 'scene', id: 'boss_phase2' }, { do: 'boss', n: 2 }, { do: 'scene', id: 'boss_phase3' }, { do: 'boss', n: 3 }, { do: 'scene', id: 'boss_final' }, { do: 'boss', n: 4 },
  { do: 'scene', id: 'epilogue' }, { do: 'over' }
]
/** Where each chapter starts in the plot */
const STARTS = [0, 2, 6, 9, 13, 16]

export const HULL = 24, GIANT = 24, CARRIER_HULL = 10, KO = 105
/** Hits each boss phase needs */
export const DRAWERS = [0, 4, 4, 4, 1]
export const JUMP_STEAM = 24
const FIRE_STEAM = 5, VENT_STEAM = 24, SHIELD_STEAM = 11 / RATE
export const HOLDS = { fire: 16, whistle: 10, fix: 26 }
const FUSE = 13 * RATE
/** This long without a key, and the computer takes your machine until you press one */
export const DOZE = 60 * RATE
/** Practice beats: shoot, shield, coal and jump, whistle, first hit wins */
export const BEATS = 5
/** How far one hit rolls the crate, per point of harm */
const ROLL = 5, GOAL = 100
const CRANK = 1 / 400

const near = (b: Body, id: StationId) => {
  const s = STATIONS[id]
  return b.ground && deckOf(b.y) === s.deck && Math.abs(b.x - s.x) <= s.reach
}

export class HeavyStarch {
  tick = 0
  step = -1
  phase: Phase = 'scene'
  /** Ticks in this phase */
  t = 0
  scene: SceneId = 'prologue'
  paused = false
  machines: [Machine, Machine]
  pilots: [Pilot, Pilot]
  shots: Shot[] = []
  drones: Drone[] = []
  news: News[] = []
  /** Practice: the beat, and who has done it */
  beat = 0
  done: [boolean, boolean] = [false, false]
  fed: [boolean, boolean] = [false, false]
  /** Duel 2: the crate, -100 is home for red (team 0) and 100 for blue */
  crate = 0
  winner = 0
  wins: [number, number] = [0, 0]
  /** The bench: what is left, whose turn, and what they point at */
  bench: Part[] = []
  chooser = 0
  point = 0
  clock = 0
  carrier = 0
  wave = 0
  felled = 0
  winch = 0
  cranking: [boolean, boolean] = [false, false]
  bossPhase = 0
  drawers: Drawer[] = []
  broken = 0
  /** Goes up when the giant is knocked out, and gives you more time. */
  mercy = 0
  /** Hold music plays: nothing comes at you. */
  music = 0
  /** Ticks until the next attack by drones, carrier, scarecrow or boss */
  next = 0
  trigger = 0
  /** When this practice beat began */
  since = 0
  private serial = 1
  private last = -1
  private s: number

  constructor(seed: number, readonly people: number, readonly setup: Setup) {
    this.s = seed % 2147483646 + 1
    this.machines = [this.machine(), this.machine()]
    this.pilots = [this.pilot(people > 0), this.pilot(people > 1)]
    if (setup.chapter) {
      // A later chapter: both machines come with parts, dealt by chance.
      if (setup.chapter >= 2) this.deal(0)
      if (setup.chapter >= 4) this.deal(1)
    }
    this.enter(STARTS[setup.chapter] ?? 0)
  }

  // ------------------------------------------------------------ small helpers
  rnd(n: number) {
    this.s = this.s * 16807 % 2147483647
    return this.s % n
  }
  private chance() {
    return this.rnd(10000) / 10000
  }
  private tell(type: News['type'], team: number, more: Partial<News> = {}) {
    this.news.push({ type, team, ...more })
  }
  private machine(): Machine {
    return { hull: HULL, steam: 60, heat: 20, burn: 0, loaded: [], second: 0, cool: 0, aim: 1, shield: 0, shielding: false, jump: 0, vent: 0, rack: [0, 0, 0], damage: [], items: [], parts: [] }
  }
  private pilot(human: boolean): Pilot {
    return { body: newBody(), hands: null, fuse: 0, keys: 0, fresh: 0, hold: 0, act: '', spent: false, human, said: 0, idle: 0, stuck: 0, skip: false, whim: this.rnd(18), stats: { fired: 0, blocked: 0, coal: 0, fixed: 0, caught: 0, floored: 0 } }
  }
  private deal(n: 0 | 1) {
    const a = this.rnd(3), b = (a + 1 + this.rnd(2)) % 3
    this.machines[0].parts.push(BENCH[n][a]!)
    this.machines[1].parts.push(BENCH[n][b]!)
  }
  /** From the clamp on the two halves share one boiler, one hull and one shield. */
  get giant() {
    return this.phase === 'boss' || this.phase === 'over' || this.phase === 'down' || (this.phase === 'scene' && (this.scene.startsWith('boss') || this.scene === 'clamp' || this.scene === 'epilogue'))
  }
  core(team: number) {
    return this.giant ? this.machines[0] : this.machines[team]!
  }
  has(team: number, part: Part) {
    return this.machines[team]!.parts.includes(part) || (this.giant && this.machines[1 - team]!.parts.includes(part))
  }
  /** The hatch is open and things can fly to the other side. */
  get open() {
    return this.phase === 'boss' || this.phase === 'down'
  }
  /** Is this station there and in use, in this part of the story? */
  working(team: number, id: StationId): boolean {
    const red = team === 0
    if (this.phase === 'lesson') {
      if (id === 'rack0' || id === 'cannon') return true
      if (id === 'shield') return this.beat >= 1
      if (id === 'coal' || id === 'boiler' || id === 'pad') return this.beat >= 2
      if (id === 'whistle') return this.beat >= 3
      return id !== 'hatch' && this.beat >= 4
    }
    if (this.phase === 'stand') return id !== 'pad'
    if (this.open) {
      if (id === 'hatch') return true
      const loads = id.startsWith('rack') || id === 'boiler' || id === 'shield'
      if (this.bossPhase === 1) return loads === red
      if (this.bossPhase === 2) return loads !== red
      if (this.bossPhase === 3) {
        // Both cannons, but each colour you need lies on the other side.
        if (id.startsWith('rack')) return !this.drawers.some(d => d.side === team && RACKS[d.kind] === id)
        return id === 'cannon' || (['boiler', 'shield'].includes(id) ? red : !red)
      }
      return id === 'cannon' || (['boiler', 'shield'].includes(id) ? red : ['coal', 'pad', 'whistle'].includes(id) && !red)
    }
    return id !== 'hatch'
  }
  /** Something burns, leaks or sticks right here. */
  jammed(team: number, id: StationId) {
    const s = STATIONS[id]
    return this.machines[team]!.damage.some(d => d.deck === s.deck && Math.abs(d.x - s.x) < 1.5)
  }
  usable(team: number, id: StationId) {
    return this.working(team, id) && !this.jammed(team, id)
  }
  slow = (team: number) => (x: number, deck: number) => this.machines[team]!.damage.some(d => d.kind === 'goo' && d.deck === deck && Math.abs(d.x - x) < 1.9)

  // ------------------------------------------------------------ the plot
  private enter(step: number) {
    this.step = step
    const now = PLOT[step]!
    this.t = 0
    this.shots = []
    this.drones = []
    this.drawers = []
    this.music = 0
    this.clock = 0
    for (const p of this.pilots) {
      p.stuck = 0
      p.skip = false
      p.hold = 0
      p.act = ''
      p.spent = true
    }
    if (now.do === 'scene') {
      this.phase = 'scene'
      this.scene = now.id === 'duel1' || now.id === 'duel2' ? `${now.id}_${this.winner ? 'russet' : 'kip'}wins` as SceneId : now.id
      if (now.id === 'clamp') {
        // From here one boiler drives both.
        this.fresh(GIANT)
      }
    } else if (now.do === 'lesson') {
      this.phase = 'lesson'
      this.fresh(HULL)
      this.startBeat(0)
    } else if (now.do === 'duel') {
      this.phase = 'duel'
      this.fresh(HULL)
      this.crate = 0
    } else if (now.do === 'pick') {
      this.phase = 'pick'
      this.bench = [...BENCH[now.n - 1]!]
      this.chooser = this.winner
      this.point = 1
    } else if (now.do === 'raid') {
      this.phase = 'raid'
      this.fresh(HULL)
      this.wave = 0
      this.felled = 0
      this.carrier = 0
      this.next = 20
    } else if (now.do === 'stand') {
      this.phase = 'stand'
      this.fresh(HULL)
      this.winch = 0
      this.next = 150
    } else if (now.do === 'boss') {
      this.phase = 'boss'
      this.bossPhase = now.n
      if (now.n === 1) this.fresh(GIANT)
      this.broken = 0
      this.trigger = 0
      this.next = 240
      for (const m of this.machines) {
        m.loaded = []
        m.second = 0
        m.items = []
        m.cool = 0
      }
      for (const p of this.pilots) p.hands = null
      if (now.n === 4) this.dropStarch()
    } else {
      this.phase = 'over'
    }
    this.tell('phase', -1)
  }
  get duelling() {
    const now = PLOT[this.step]!
    return now.do === 'duel' ? now.n : 0
  }
  private fresh(hull: number) {
    for (const team of [0, 1]) {
      const m = this.machines[team]!, p = this.pilots[team]!
      this.machines[team] = { ...this.machine(), hull, parts: m.parts }
      p.body = newBody()
      p.hands = null
      p.fuse = 0
    }
  }
  private ready(team: number) {
    const p = this.pilots[team]!
    return !this.awake(team) || p.skip
  }
  /** Somebody is there and plays. Otherwise the computer does it. */
  awake(team: number) {
    const p = this.pilots[team]!
    return p.human && p.idle < DOZE
  }

  /** Keys from every player, in the order the server dealt them. */
  press(team: number, keys: number) {
    const p = this.pilots[team]
    if (!p?.human) return
    if (keys !== p.said) {
      // Whoever wakes up starts with their own keys, not with those the computer held.
      if (!this.awake(team)) p.keys = p.fresh = 0
      p.said = keys
      p.idle = 0
    }
    if (this.awake(team)) this.steer(team, keys)
  }
  private steer(team: number, keys: number) {
    const p = this.pilots[team]!
    p.fresh |= keys & ~p.keys
    p.keys = keys
  }
  /** The computer takes over while a player is away. */
  hand(team: number, computer: boolean) {
    const p = this.pilots[team]
    if (!p) return
    p.human = !computer
    p.keys = p.fresh = p.said = p.idle = 0
    if (computer) this.paused = false
  }

  play() {
    this.tick++
    if (this.pilots.some(p => p.human && p.fresh & PAUSE)) this.paused = !this.paused
    // Nobody left who plays: wait for them, instead of telling the story to an empty couch.
    else if (this.pilots.some(p => p.human) && ![0, 1].some(team => this.awake(team))) this.paused = true
    if (this.paused) {
      for (const p of this.pilots) p.fresh = 0
      return
    }
    this.t++
    for (const team of [0, 1]) if (!this.awake(team)) this.steer(team, think(this, team))
    if (this.phase === 'scene') this.watch()
    else if (this.phase === 'pick') this.choose()
    else if (this.phase === 'ko') {
      if (this.t >= KO) this.enter(this.step + 1)
    } else if (this.phase === 'down') {
      if (this.t >= 190) this.revive()
    } else if (this.phase !== 'over') {
      for (const team of [0, 1]) this.run(team)
      for (const team of [0, 1]) this.steam(team)
      this.fly()
      if (this.phase === 'lesson') this.teach()
      else if (this.phase === 'duel') this.duel()
      else if (this.phase === 'raid') this.raid()
      else if (this.phase === 'stand') this.stand()
      else if (this.phase === 'boss') this.boss()
    }
    for (const p of this.pilots) p.fresh = 0
  }

  private watch() {
    for (const team of [0, 1]) if (this.awake(team) && this.pilots[team]!.fresh & (JUMP | USE) && this.t > 12) this.pilots[team]!.skip = true
    const all = this.pilots.some(p => p.skip) && [0, 1].every(team => this.ready(team))
    if (all || this.t >= sceneTicks(this.scene)) this.enter(this.step + 1)
  }

  private choose() {
    const p = this.pilots[this.chooser]!
    if (this.clock > 0) {
      // A moment to enjoy it
      if (--this.clock === 0) {
        if (this.bench.length === 2) {
          this.chooser = 1 - this.winner
          this.point = 0
          this.t = 0
        } else this.enter(this.step + 1)
      }
      return
    }
    if (p.fresh & LEFT) this.point = Math.max(0, this.point - 1)
    if (p.fresh & RIGHT) this.point = Math.min(this.bench.length - 1, this.point + 1)
    if (p.fresh & (LEFT | RIGHT)) this.tell('aim', this.chooser)
    if ((p.fresh & (USE | JUMP) && this.t > 20) || this.t > 25 * RATE) {
      const [part] = this.bench.splice(this.point, 1)
      this.machines[this.chooser]!.parts.push(part!)
      this.clock = 75
      this.tell('part', this.chooser, { kind: BENCH.flat().indexOf(part!) })
    }
  }

  // ------------------------------------------------------------ one potato
  private run(team: number) {
    const p = this.pilots[team]!, m = this.machines[team]!, b = p.body
    p.stuck++
    // In practice you may have to wait for your brother; that isn't sleeping.
    if (p.human && !p.said && !(this.phase === 'lesson' && this.done[team])) p.idle++
    if (b.stun > 0) {
      p.hold = 0
      p.act = ''
    } else {
      if (p.fresh & JUMP && near(b, 'pad') && this.usable(team, 'pad')) this.hop(team)
      if (near(b, 'cannon') && this.working(team, 'cannon')) {
        const up = (p.fresh & UP ? 1 : 0) - (p.fresh & DOWN ? 1 : 0)
        if (up) {
          m.aim = Math.max(0, Math.min(2, m.aim + up))
          this.tell('aim', team, { deck: m.aim })
        }
      }
      if (p.fresh & THROW) this.toss(team)
      if (p.fresh & USE) {
        p.spent = false
        this.use(team)
      }
      if (!(p.keys & USE)) p.spent = false
    }
    move(b, p.keys, p.fresh, this.slow(team))
    this.work(team)
    if (p.hands !== null && p.fuse > 0 && --p.fuse === 0) {
      p.hands = null
      this.blowUp(team, b.x, deckOf(b.y))
    }
    this.roll(team)
  }

  private live(thing: Thing) {
    return this.open && thing <= TOTS ? FUSE : 0
  }
  private useful(team: number) {
    this.pilots[team]!.stuck = 0
  }

  /** One press of E: take, load, feed or put down. Levers and repairs need a hold. */
  private use(team: number) {
    const p = this.pilots[team]!, m = this.machines[team]!, b = p.body, deck = deckOf(b.y)
    if (!b.ground) return
    const hurt = m.damage.some(d => d.deck === deck && Math.abs(d.x - b.x) < 1.5)
    if (p.hands === null) {
      if (hurt) return
      const near1 = m.items.filter(i => Math.abs(i.x - b.x) < 1.1 && i.y - b.y < 1.9 && i.y > b.y - .2).sort((i, j) => Math.abs(i.x - b.x) - Math.abs(j.x - b.x) || i.id - j.id)[0]
      if (near1) {
        m.items = m.items.filter(i => i !== near1)
        return this.take(team, near1.thing, near1.fuse)
      }
      const kind = RACKS.findIndex(id => near(b, id) && this.usable(team, id))
      if (kind >= 0) {
        if (m.rack[kind as Shell] > 0) return
        m.rack[kind as Shell] = this.open ? 60 : 210
        return this.take(team, kind as Thing, this.live(kind as Thing))
      }
      if (near(b, 'coal') && this.usable(team, 'coal')) return this.take(team, COAL, 0)
      return
    }
    if (p.hands === COAL && near(b, 'boiler') && this.usable(team, 'boiler')) {
      p.hands = null
      p.spent = true
      return this.feed(team)
    }
    if (p.hands !== COAL && near(b, 'cannon') && this.usable(team, 'cannon')) return this.load(team, p.hands, true)
    // At anything else that wants E, keep hold of it.
    if (hurt || (near(b, 'shield') && this.working(team, 'shield')) || (near(b, 'whistle') && this.working(team, 'whistle')) || (near(b, 'hatch') && this.phase === 'stand') || (near(b, 'cannon') && m.loaded.length)) return
    const kind = RACKS.findIndex(id => near(b, id) && this.usable(team, id))
    if (kind >= 0 && p.hands <= TOTS) {
      if (m.rack[kind as Shell] > 0 || p.hands === kind) {
        if (p.hands === kind) m.rack[kind as Shell] = 0
        p.hands = null
        p.spent = true
        return this.tell('drop', team)
      }
      m.rack[kind as Shell] = this.open ? 60 : 210
      return this.take(team, kind as Thing, this.live(kind as Thing))
    }
    this.put(team, p.hands, b.x + b.face * .7, b.y + .5, b.face * 2, 2, p.fuse)
    p.hands = null
    p.spent = true
    this.tell('drop', team)
  }
  private take(team: number, thing: Thing, fuse: number) {
    const p = this.pilots[team]!
    p.hands = thing
    p.fuse = fuse
    p.spent = true
    this.useful(team)
    this.tell('pick', team, { kind: thing })
  }
  private put(team: number, thing: Thing, x: number, y: number, vx: number, vy: number, fuse = 0, mail = 0) {
    const m = this.machines[team]!
    m.items.push({ id: this.serial++, thing, x: Math.max(.6, Math.min(WIDE - .6, x)), y, vx, vy, fuse, mail, still: false })
    if (m.items.length > 7) m.items.splice(m.items.findIndex(i => i.thing !== STARCH), 1)
  }
  private feed(team: number) {
    const m = this.core(team)
    m.burn = Math.min(900, m.burn + 300)
    m.heat += 24
    this.pilots[team]!.stats.coal++
    this.fed[team] = true
    this.useful(team)
    this.tell('feed', team)
  }
  private load(team: number, thing: Thing, byHand: boolean) {
    const p = this.pilots[team]!, m = this.machines[team]!, room = this.has(team, 'double') && thing !== STARCH ? 2 : 1
    if (m.loaded.includes(STARCH)) return
    if (byHand) {
      p.hands = null
      p.fuse = 0
    }
    if (thing === STARCH) {
      // It needs the whole cannon, also the second barrel.
      if (m.loaded.length) this.tell('swap', team, { kind: thing })
      m.loaded = []
      m.second = 0
    } else if (m.loaded.length >= room) {
      // Swap: a bluff, or a change of mind
      const old = m.loaded.shift()
      if (old !== undefined) {
        if (byHand) {
          p.hands = old
          p.fuse = this.live(old)
          p.spent = true
        } else this.put(team, old, STATIONS.cannon.x - 1.6, DECKS[1] + 1, -3, 3, this.live(old))
        this.tell('swap', team, { kind: thing })
      }
    }
    m.loaded.push(thing)
    this.useful(team)
    this.tell('load', team, { kind: thing })
  }
  private toss(team: number) {
    const p = this.pilots[team]!, b = p.body
    if (p.hands === null) return
    const far = p.hands === STARCH ? .8 : 1
    this.put(team, p.hands, b.x + b.face * .5, b.y + 1.5, (b.face * 11.5 + b.vx * .25) * far, 5.4 * far, p.fuse)
    p.hands = null
    this.useful(team)
    this.tell('throw', team)
  }
  private hop(team: number) {
    const m = this.core(team)
    if (m.jump > 0) return
    if (!this.has(team, 'springs')) {
      if (m.steam < JUMP_STEAM) return this.tell('nosteam', team)
      m.steam -= JUMP_STEAM
    }
    m.jump = 36
    this.useful(team)
    this.tell('padjump', team)
  }

  /** What you hold E for */
  private work(team: number) {
    const p = this.pilots[team]!, m = this.machines[team]!, c = this.core(team), b = p.body, before = p.act
    p.act = ''
    this.cranking[team] = false
    if (!(p.keys & USE) || p.spent || b.stun > 0 || !b.ground || Math.abs(b.vx) > 2.5) {
      p.hold = 0
      return
    }
    const deck = deckOf(b.y), hurt = m.damage.filter(d => d.deck === deck && Math.abs(d.x - b.x) < 1.6).sort((d, e) => Math.abs(d.x - b.x) - Math.abs(e.x - b.x) || d.id - e.id)[0]
    const turn = (act: Pilot['act']) => {
      p.act = act
      if (before !== act) p.hold = 0
    }
    if (hurt) {
      turn('fix')
      hurt.fix++
      p.hold = hurt.fix / HOLDS.fix
      if (hurt.fix % 9 === 1) this.tell('fixing', team, { kind: ['fire', 'leak', 'goo'].indexOf(hurt.kind) })
      if (hurt.fix >= HOLDS.fix) {
        m.damage = m.damage.filter(d => d !== hurt)
        p.stats.fixed++
        p.hold = 0
        this.useful(team)
        this.tell('fixed', team, { x: hurt.x, deck })
      }
    } else if (near(b, 'shield') && this.usable(team, 'shield')) {
      turn('shield')
      if (c.steam < 1) {
        if (this.t % 20 === 0) this.tell('nosteam', team)
        return
      }
      c.shielding = true
      p.hold = c.shield
    } else if (near(b, 'whistle') && this.usable(team, 'whistle')) {
      turn('whistle')
      if (c.vent > 0) return
      if (c.steam < VENT_STEAM) {
        p.hold = 0
        if (this.t % 20 === 0) this.tell('nosteam', team)
        return
      }
      p.hold += 1 / HOLDS.whistle
      if (p.hold >= 1) {
        p.hold = 0
        p.spent = true
        c.steam -= VENT_STEAM
        c.heat = Math.max(0, c.heat - 45)
        c.vent = 48
        this.useful(team)
        this.tell('vent', team)
      }
    } else if (near(b, 'cannon') && this.usable(team, 'cannon') && m.loaded.length) {
      turn('fire')
      if (m.loaded[0] === STARCH) {
        // Both hold, or nothing happens.
        p.hold = this.trigger
        return
      }
      if (m.cool > 0 || this.shots.some(s => s.from === team && s.wind > 0)) return
      p.hold += 1 / HOLDS.fire
      if (p.hold >= 1) {
        p.hold = 0
        p.spent = true
        this.fire(team)
      }
    } else if (near(b, 'cannon') && this.phase === 'boss' && this.bossPhase === 4 && this.machines[1 - team]!.loaded[0] === STARCH) {
      turn('fire')
      p.hold = this.trigger
    } else if (near(b, 'hatch') && this.phase === 'stand') {
      turn('winch')
      this.cranking[team] = true
      p.hold = this.winch
    }
  }

  private fire(team: number) {
    const m = this.machines[team]!, kind = m.loaded.shift() as Shell
    if (kind === undefined) return
    const c = this.core(team)
    c.steam = Math.max(0, c.steam - FIRE_STEAM)
    m.cool = m.loaded.length ? 0 : this.duelling ? 100 : 60
    if (m.loaded.length) m.second = 20
    const { wind, flight } = SHELLS[kind], base = { id: this.serial++, kind, from: team, deck: m.aim, t: 0, left: kind === TOTS ? 3 : 1, luck: this.rnd(100) }
    const quick = { wind: 30, windFor: 30, flight: kind === MASH ? 64 : 34 }
    if (this.phase === 'lesson' && this.beat < 4) this.shots.push({ ...base, ...quick, to: HAY })
    else if (this.phase === 'boss') this.shots.push({ ...base, ...quick, to: BOSS })
    else if (this.phase === 'raid' || this.phase === 'stand') {
      const helps = this.drones.some(d => d.on === 1 - team && d.t >= 0 && (kind === TOTS || d.deck === m.aim))
      this.shots.push({ ...base, ...quick, to: helps || this.carrier <= 0 ? 1 - team : CARRIER, kind2: 'drones' })
    } else this.shots.push({ ...base, wind, windFor: wind, flight, to: 1 - team })
    this.pilots[team]!.stats.fired++
    this.pilots[team]!.whim = this.rnd(18)
    this.useful(team)
    this.tell('wind', team, { kind, deck: m.aim })
  }

  // ------------------------------------------------------------ one machine
  private steam(team: number) {
    const m = this.machines[team]!, c = this.core(team), own = c === m
    m.cool = Math.max(0, m.cool - 1)
    for (const i of [0, 1, 2] as const) m.rack[i] = Math.max(0, m.rack[i] - 1)
    if (m.second > 0 && --m.second === 0 && m.loaded.length) this.fire(team)
    for (const d of [...m.damage]) {
      d.age++
      if (d.kind === 'leak') c.steam = Math.max(0, c.steam - 2.6 / RATE)
      if (d.kind === 'fire') {
        if (this.has(team, 'sprinkler') && d.age >= 75 && c.steam > 8) {
          c.steam -= 5
          m.damage = m.damage.filter(other => other !== d)
          this.tell('fixed', team, { x: d.x, deck: d.deck })
        } else if (d.age % 420 === 0 && this.phase !== 'lesson') this.harm(team, 1)
      }
    }
    if (!own) return
    if (m.burn > 0) {
      m.burn--
      m.steam += 4.6 / RATE
    } else if (m.steam < 30) m.steam += 1.5 / RATE
    m.steam = Math.min(100, m.steam)
    m.heat = Math.max(0, m.heat - 1.7 / RATE)
    if (m.heat >= 85 && this.tick % 45 === 0) this.tell('hot', team)
    if (m.heat >= 100) {
      m.heat = 62
      const side = this.giant && !this.working(0, 'boiler') ? 1 : team
      this.hurt(side, 'fire', 0, STATIONS.boiler.x + .9)
      this.tell('blown', side)
    }
    if (m.shielding) m.steam = Math.max(0, m.steam - SHIELD_STEAM)
    m.shield = Math.max(0, Math.min(1, m.shield + (m.shielding ? .2 : -.12)))
    m.shielding = false
    if (m.vent > 0) m.vent--
    if (m.jump > 0 && --m.jump === 0) this.land(team)
  }
  private land(team: number) {
    this.tell('landed', team)
    if (!this.has(team, 'springs')) return
    if (this.phase === 'duel') {
      const other = this.pilots[1 - team]!
      if (other.body.ground || other.body.ladder) this.knock(1 - team, 34)
    } else if (this.phase === 'raid') for (const d of this.drones.filter(d => d.on === team && d.t >= 0 && d.deck === 0)) this.fell(d, team)
    else if (this.phase === 'boss') this.next += 60
  }
  private hurt(team: number, kind: DamageKind, deck: number, x: number) {
    const m = this.machines[team]!
    const same = m.damage.find(d => d.deck === deck && Math.abs(d.x - x) < 1.2)
    if (same) {
      same.fix = 0
      if (kind === 'fire') same.kind = 'fire'
      return
    }
    if (m.damage.length < (this.duelling ? 5 : 3)) m.damage.push({ id: this.serial++, kind, deck, x, age: 0, fix: 0 })
  }
  private harm(team: number, points: number) {
    const c = this.core(team)
    c.hull = Math.max(0, c.hull - points)
    if (c.hull > 0) return
    if (this.phase === 'duel') {
      if (this.duelling === 1) this.finish(1 - team)
      else c.hull = 1
    } else if (this.phase === 'raid' || this.phase === 'stand') {
      // Not the end: the boiler coughs, and you lose some time.
      c.hull = HULL / 2
      c.steam = 0
      this.knock(team, 60)
      this.tell('blown', team)
    } else if (this.phase === 'boss') {
      this.phase = 'down'
      this.t = 0
      this.shots = []
      this.mercy++
      this.tell('phase', -1)
    }
  }
  private revive() {
    this.phase = 'boss'
    this.t = 0
    this.next = 200
    for (const m of this.machines) m.damage = []
    const c = this.machines[0]
    c.hull = GIANT
    c.steam = Math.max(c.steam, 70)
    c.heat = 20
    this.tell('phase', -1)
  }
  private knock(team: number, ticks: number) {
    const p = this.pilots[team]!, b = p.body
    if (b.stun > 0) return
    b.stun = ticks
    b.ladder = false
    b.ground = false
    b.vy = 5
    b.vx = 0
    if (p.hands !== null) {
      this.put(team, p.hands, b.x, b.y + 1, b.face * -2.5, 5, p.fuse)
      p.hands = null
    }
    p.stats.floored++
    this.tell('floored', team)
  }
  private blowUp(team: number, x: number, deck: number) {
    this.hurt(team, 'fire', deck, Math.max(1, Math.min(WIDE - 1.5, x)))
    const b = this.pilots[team]!.body
    if (deckOf(b.y) === deck && Math.abs(b.x - x) < 3) this.knock(team, 32)
    this.harm(team, 1)
    this.tell('boom', team, { x, deck })
  }

  /** Loose things: they fly, roll, drop into a station that wants them, and go through the hatch. */
  private roll(team: number) {
    const m = this.machines[team]!, p = this.pilots[team]!, belt = this.has(team, 'belt')
    for (const i of [...m.items]) {
      const gone = () => {
        m.items = m.items.filter(other => other !== i)
      }
      if (i.fuse > 0 && --i.fuse === 0) {
        gone()
        this.blowUp(team, i.x, deckOf(i.y))
        continue
      }
      if (i.mail > 0) i.mail--
      const deck = deckOf(i.y), before = i.y
      i.vy -= 24 / RATE
      i.x += i.vx / RATE
      i.y += i.vy / RATE
      const floor = before >= DECKS[2] ? DECKS[2] : before >= DECKS[1] ? DECKS[1] : 0
      i.still = false
      if (i.y <= floor) {
        i.y = floor
        i.vy = i.vy < -5 ? -i.vy * .35 : 0
        i.vx *= .82
        i.still = i.vy === 0 && Math.abs(i.vx) < .3
        if (belt && deck === 1 && i.thing !== COAL && !this.pilots.some(q => q.act === 'fire' && q === p)) {
          const aim = this.working(team, 'cannon') ? STATIONS.cannon.x : WIDE + 1
          i.vx = aim > i.x ? 4 : -4
        }
      }
      const cannon = STATIONS.cannon, boiler = STATIONS.boiler, fast = Math.abs(i.vx) > 2
      // Thrown well: it loads itself. In the boss fight only if this cannon can use it, or you could never throw past it.
      const fits = !this.open || i.thing === STARCH || this.drawers.some(d => d.kind === i.thing && (this.bossPhase < 3 || d.side === team))
      if (fits && i.thing !== COAL && fast && deck === 1 && Math.abs(i.x - cannon.x) < .6 && i.y < DECKS[1] + 2.4 && this.usable(team, 'cannon') && !m.loaded.length) {
        gone()
        this.load(team, i.thing, false)
        continue
      }
      if (i.thing === COAL && deck === 0 && Math.abs(i.x - boiler.x) < .7 && i.y < 2.4 && fast && this.usable(team, 'boiler')) {
        gone()
        this.feed(team)
        continue
      }
      // Caught with empty hands
      if (i.mail > 0 && p.hands === null && p.body.stun <= 0 && Math.abs(i.x - p.body.x) < 1.2 && Math.abs(i.y - p.body.y - 1) < 1.9) {
        gone()
        this.take(team, i.thing, i.fuse)
        p.spent = false
        p.stats.caught++
        this.tell('catch', team, { kind: i.thing })
        continue
      }
      if (i.x < .6) {
        i.x = .6
        i.vx = Math.abs(i.vx) * .4
      }
      if (i.x > WIDE - .5) {
        if (this.open && deck === 1 && i.vx > 0 && i.y < DECKS[1] + 3.2) {
          gone()
          // Out of one screen, into the other
          const fuse = i.fuse > 0 ? Math.max(i.fuse, 6 * RATE) : 0
          this.put(1 - team, i.thing, WIDE - .7, i.y, -Math.max(6, i.vx * .8), Math.max(i.vy, 2.5), fuse, 50)
          this.tell('pass', team, { kind: i.thing })
          continue
        }
        i.x = WIDE - .5
        i.vx = -Math.abs(i.vx) * .4
      }
    }
  }

  // ------------------------------------------------------------ shots
  /** Something outside shoots at a machine. */
  private attack(from: number, to: number, kind: Shell, deck: number, patience = 1) {
    const { wind, flight } = SHELLS[kind], w = Math.floor((wind + 14) * patience)
    this.shots.push({ id: this.serial++, kind, from, to, deck, wind: w, windFor: w, t: 0, flight: Math.floor(flight * (patience > 1 ? 1.1 : 1)), left: kind === TOTS ? 3 : 1, luck: this.rnd(100) })
    this.tell('wind', from, { kind, deck, by: to })
  }
  private fly() {
    for (const s of [...this.shots]) {
      if (!this.shots.includes(s)) continue
      if (s.wind > 0) {
        if (--s.wind === 0) {
          this.tell('launch', s.from, { kind: s.kind, deck: s.deck, by: s.to })
          // Anything you launch bursts the tots that come at you.
          const swarm = this.shots.find(o => o.kind === TOTS && o.to === s.from && o.wind === 0 && o.t > 6 && o.from !== s.from)
          if (swarm && s.from <= 1) {
            this.shots = this.shots.filter(o => o !== swarm)
            this.pilots[s.from]!.stats.blocked++
            this.tell('clash', s.from, { kind: TOTS })
          }
        }
        continue
      }
      s.t++
      if (s.to > 1) {
        if (s.t >= s.flight) this.strike(s)
      } else if (s.kind2) {
        if (s.t >= s.flight) this.help(s)
      } else if (s.kind === TOTS) {
        const due = s.flight - (s.left - 1) * 9
        if (s.t >= due) {
          const deck = (s.deck + 3 - s.left) % 3
          s.left--
          this.resolve(s, deck)
        }
        if (s.left > 0) continue
      } else if (s.t >= s.flight) this.resolve(s, s.deck)
      if (s.t >= s.flight) this.shots = this.shots.filter(o => o !== s)
    }
  }
  /** A shell reaches a machine: is the right answer up? */
  private resolve(s: Shot, deck: number) {
    const team = s.to, c = this.core(team), m = this.machines[team]!, by = s.from
    const credit = () => {
      const held = this.giant && this.pilots[1 - team]!.act === 'shield' ? 1 - team : team
      this.pilots[held]!.stats.blocked++
      this.useful(team)
    }
    if (c.vent > 0 && (s.kind === TOTS || this.has(team, 'pressure'))) {
      if (s.kind !== TOTS || s.left === 2) credit()
      this.tell('melt', team, { kind: s.kind, deck, by })
      if (this.phase === 'lesson' && s.kind === TOTS) this.done[team] = true
      return
    }
    if (s.kind === FRY && c.shield >= .7) {
      credit()
      this.tell('block', team, { deck, by })
      if (this.phase === 'lesson' && this.beat === 1) this.done[team] = true
      const keeper = this.giant && !this.working(team, 'rack0') && this.bossPhase < 3 ? 1 - team : team
      if (this.has(team, 'magnet') && this.phase !== 'lesson' && this.machines[keeper]!.items.length < 5) {
        this.put(keeper, [FRY, MASH, TOTS][this.rnd(3)] as Shell, 5.5, DECKS[2] + 2.2, 1, 0, 0)
        this.tell('caughtshell', keeper)
      }
      return
    }
    if (s.kind === MASH && c.jump > 0) {
      credit()
      this.tell('dodge', team, { deck, by })
      if (this.phase === 'lesson' && this.beat === 2 && this.fed[team]) this.done[team] = true
      return
    }
    const x = 1.5 + this.chance() * (WIDE - 3.5)
    this.tell('hit', team, { kind: s.kind, deck, x, by })
    const b = this.pilots[team]!.body
    if (this.phase === 'lesson') {
      if (this.beat === 4 && by <= 1) this.done = [true, true]
      if (s.kind !== TOTS && deckOf(b.y) === deck && Math.abs(b.x - x) < 3.2) this.knock(team, 24)
      return
    }
    if (!(s.kind === TOTS && by > 1 && s.left !== 2)) this.hurt(team, s.kind === FRY ? 'leak' : s.kind === MASH ? 'goo' : 'fire', deck, x)
    if (deckOf(b.y) === deck && Math.abs(b.x - x) < (s.kind === TOTS ? 2 : 3.4)) this.knock(team, 32)
    if (m.loaded.length && Math.abs(STATIONS.cannon.x - x) < 1.4 && deck === 1) m.loaded = m.loaded.filter(t => t === STARCH)
    const harm = SHELLS[s.kind as Shell].harm
    if (this.duelling === 2) this.pull(by, harm * ROLL)
    this.harm(team, harm)
  }
  /** A shell for your brother's drones. They burst; the paint gets a scratch. */
  private help(s: Shot) {
    const team = s.to, all = this.drones.filter(d => d.on === team && d.t >= 0)
    const hit = s.kind === FRY ? all.filter(d => d.deck === s.deck).slice(0, 1) : s.kind === MASH ? all.filter(d => d.deck === s.deck) : [0, 1, 2].flatMap(deck => all.filter(d => d.deck === deck).slice(0, 1))
    if (!hit.length) return this.tell('bonk', team, { by: s.from, deck: s.deck, kind: s.kind })
    for (const d of hit) this.fell(d, s.from)
  }
  private fell(d: Drone, by: number) {
    this.drones = this.drones.filter(o => o !== d)
    this.felled++
    this.tell('dronedown', d.on, { deck: d.deck, by, x: d.side })
  }
  /** A shell reaches something that isn't a machine. */
  private strike(s: Shot) {
    if (s.to === HAY) {
      this.tell('hay', s.from, { kind: s.kind, deck: s.deck })
      if (this.beat === 0) this.done[s.from] = true
      return
    }
    if (s.to === CARRIER) {
      if (this.carrier <= 0) return
      this.carrier = Math.max(0, this.carrier - (s.kind === MASH ? 2 : 1))
      return this.tell('carrierhit', s.from, { kind: s.kind })
    }
    if (s.kind === STARCH) {
      this.broken = 1
      return this.tell('starch', s.from)
    }
    const d = this.drawers.find(o => o.open > 0 && o.kind === s.kind && (s.kind === TOTS || o.deck === s.deck) && (this.bossPhase < 3 || o.side === s.from))
    if (!d) return this.tell('wrong', s.from, { kind: s.kind, deck: s.deck })
    this.drawers = this.drawers.filter(o => o !== d)
    this.broken++
    this.next = Math.max(this.next, 130)
    this.music = 110
    this.tell('drawerhit', s.from, { kind: s.kind, deck: d.deck, by: d.side })
  }

  // ------------------------------------------------------------ practice
  private startBeat(beat: number) {
    this.beat = beat
    this.since = this.t
    this.done = [false, false]
    this.fed = [false, false]
    this.shots = []
    this.next = 75
    for (const m of this.machines) {
      m.damage = []
      m.steam = beat === 2 ? 18 : Math.max(m.steam, 60)
      if (beat === 4) m.loaded = []
    }
    for (const p of this.pilots) p.stuck = 0
    this.tell('beat', -1, { kind: beat })
  }
  private teach() {
    if (this.done[0] && this.done[1]) {
      // A breath to enjoy it
      if (++this.clock > 50) {
        this.clock = 0
        if (this.beat + 1 >= BEATS) this.enter(this.step + 1)
        else this.startBeat(this.beat + 1)
      }
      return
    }
    for (const m of this.machines) m.steam = Math.max(m.steam, this.beat === 2 ? 0 : 50)
    if (this.beat === 4 && this.t - this.since > 50 * RATE) this.done = [true, true]
    const kind = [undefined, FRY, MASH, TOTS, undefined][this.beat]
    if (kind === undefined) return
    // The log waits for somebody with steam, and then comes at once.
    const ready = [0, 1].filter(team => !this.done[team] && (this.beat !== 2 || this.fed[team]))
    if (!ready.length) this.next = Math.max(this.next, 45)
    if (--this.next > 0) return
    this.next = 250
    for (const team of ready) this.attack(BOSS, team, kind as Shell, [0, 1, 0, 1][this.beat]!, 1.7)
  }

  // ------------------------------------------------------------ acts 1 to 4
  private finish(winner: number) {
    this.winner = winner
    this.wins[winner]!++
    this.phase = 'ko'
    this.t = 0
    this.shots = []
    this.tell('ko', winner)
  }
  private pull(by: number, far: number) {
    if (by > 1) return
    this.crate = Math.max(-GOAL, Math.min(GOAL, this.crate + (by ? far : -far)))
    if (Math.abs(this.crate) >= GOAL) this.finish(by)
  }
  private duel() {
    if (this.duelling === 1 && this.t > 200 * RATE) {
      // Long enough: the one with more armour takes it.
      const [a, b] = this.machines
      if (a.hull !== b.hull) this.finish(a.hull > b.hull ? 0 : 1)
    }
    if (this.duelling === 2 && this.t > 200 * RATE && this.crate) this.finish(this.crate < 0 ? 0 : 1)
  }
  private sendDrone(on: number, late = 0) {
    const taken = this.drones.filter(d => d.on === on).map(d => d.deck)
    let deck = this.rnd(3)
    if (taken.includes(deck)) deck = (deck + 1) % 3
    this.drones.push({ id: this.serial++, on, deck, t: -100 - late, side: this.rnd(1000) / 1000 })
    this.tell('drone', on, { deck })
  }
  private bite() {
    for (const d of [...this.drones]) {
      d.t++
      if (d.t <= 0 || d.t % 270) continue
      this.tell('bite', d.on, { deck: d.deck })
      const x = 2 + this.chance() * (WIDE - 4)
      this.hurt(d.on, ['fire', 'leak', 'fire'][this.rnd(3)] as DamageKind, d.deck, x)
      this.harm(d.on, 1)
    }
  }
  private raid() {
    this.bite()
    if (this.wave < 3) {
      if (!this.drones.length && --this.next <= 0) {
        // One each, then two, then two and a bit of everything
        const each = [1, 2, 3][this.wave]!
        for (let i = 0; i < each; i++) for (const team of [0, 1]) this.sendDrone(team, i * 70 + team * 25)
        this.wave++
        this.next = 45
      }
      return
    }
    if (this.wave === 3) {
      if (this.drones.length) return
      this.wave = 4
      this.carrier = CARRIER_HULL
      this.next = 130
      this.tell('phase', -1)
      return
    }
    if (this.carrier <= 0) {
      if (++this.clock > 90) this.enter(this.step + 1)
      return
    }
    // It gives up on you in the end.
    if (this.t > 300 * RATE) this.carrier = 0
    if (--this.next > 0) return
    this.next = 290
    const kind = this.pick3(), both = this.rnd(3) === 0
    if (this.drones.length < 3) this.sendDrone(this.rnd(2))
    for (const team of both ? [0, 1] : [this.rnd(2)]) this.attack(CARRIER, team, kind, this.rnd(3), 1.15)
  }
  private pick3() {
    let kind = this.rnd(3)
    if (kind === this.last) kind = (kind + 1 + this.rnd(2)) % 3
    this.last = kind
    return kind as Shell
  }
  private stand() {
    this.bite()
    if (this.cranking[0] && this.cranking[1]) {
      this.winch = Math.min(1, this.winch + CRANK)
      for (const team of [0, 1]) this.useful(team)
      if (this.t % 15 === 0) this.tell('crank', -1)
    }
    if (this.winch >= 1) {
      this.shots = []
      this.drones = []
      if (++this.clock > 40) this.enter(this.step + 1)
      return
    }
    if (--this.next > 0) return
    this.next = 270
    const roll = this.rnd(5)
    if (roll < 2 && this.drones.length < 2) {
      for (const team of [0, 1]) if (!this.drones.some(d => d.on === team)) this.sendDrone(team, team * 30)
    } else {
      const kind = roll % 2 ? FRY : TOTS, team = this.rnd(2)
      this.attack(BOSS, team, kind, this.rnd(3), 1.3)
      if (this.rnd(3) === 0) this.attack(BOSS, 1 - team, kind, this.rnd(3), 1.3)
    }
  }

  // ------------------------------------------------------------ act 5
  private dropStarch() {
    this.put(0, STARCH, 9, DECKS[2] + 2.6, 0, 0)
    this.put(1, COAL, 9, 1, 0, 0)
  }
  private boss() {
    const need = DRAWERS[this.bossPhase]!
    if (this.broken >= need) {
      this.shots = this.shots.filter(s => s.to === BOSS)
      if (++this.clock > (this.bossPhase === 4 ? 100 : 75)) this.enter(this.step + 1)
      return
    }
    if (this.music > 0) this.music--
    if (this.bossPhase === 4) {
      const loaded = this.machines.some(m => m.loaded[0] === STARCH), both = this.pilots.every(p => p.act === 'fire')
      if (!loaded && !this.pilots.some(p => p.hands === STARCH) && !this.machines.some(m => m.items.some(i => i.thing === STARCH)) && !this.shots.some(s => s.kind === STARCH)) this.dropStarch()
      this.trigger = loaded && both ? this.trigger + 1 / 45 : Math.max(0, this.trigger - 1 / 20)
      if (this.trigger >= 1) {
        const from = this.machines[0].loaded[0] === STARCH ? 0 : 1
        this.machines[from].loaded = []
        this.trigger = 0
        this.shots = [{ id: this.serial++, kind: STARCH, from, to: BOSS, deck: 1, wind: 55, windFor: 55, t: 0, flight: 40, left: 1, luck: 0 }]
        this.next = 9999
        this.tell('wind', from, { kind: STARCH, deck: 1 })
      }
    } else {
      for (const d of this.drawers) d.open--
      this.drawers = this.drawers.filter(d => d.open > 0)
      const sides = this.bossPhase === 3 ? [0, 1] : [this.bossPhase === 1 ? 1 : 0]
      for (const side of sides) if (!this.drawers.some(d => d.side === side) && this.t > 40 && this.music < 50) {
        const other = this.drawers[0], deck = other ? (other.deck + 1 + this.rnd(2)) % 3 : this.rnd(3)
        const kind = (other ? (other.kind + 1 + this.rnd(2)) % 3 : this.rnd(3)) as Shell
        this.drawers.push({ deck, kind, side, open: (this.bossPhase === 3 ? 42 : 24) * RATE })
        this.tell('drawer', side, { deck, kind })
      }
    }
    if (--this.next > 0) return
    const ease = 1 + Math.min(.6, this.mercy * .2), side = this.rnd(2)
    this.next = Math.floor([0, 330, 300, 285, 330][this.bossPhase]! * ease)
    this.attack(BOSS, side, this.pick3(), this.rnd(3), 1.25 * ease)
  }

  // ------------------------------------------------------------ for the pictures and the bots
  /** The shot this team should worry about first */
  danger(team: number) {
    return this.shots.filter(s => s.to === team && !s.kind2).sort((a, b) => a.wind + a.flight - a.t - (b.wind + b.flight - b.t))[0]
  }
  /** In the boss fight a shot at one half hurts both. */
  threat(team: number) {
    return this.danger(team) ?? (this.giant ? this.danger(1 - team) : undefined)
  }
  /** Where you should go, when the game can tell: for the floor trail and the badge over your head */
  goal(team: number): { station: StationId; why: string } | undefined {
    const p = this.pilots[team]!, m = this.machines[team]!, go = (station: StationId, why: string) => ({ station, why })
    const arm = () => m.loaded.length ? go('cannon', 'fire') : p.hands !== null && p.hands <= TOTS ? go('cannon', 'load') : go('rack0', 'shell')
    if (this.phase === 'lesson') {
      if (this.done[team]) return
      if (this.beat === 0 || this.beat === 4) return arm()
      if (this.beat === 1) return go('shield', 'block')
      if (this.beat === 3) return go('whistle', 'vent')
      if (!this.fed[team]) return p.hands === COAL ? go('boiler', 'feed') : go('coal', 'coal')
      return go('pad', 'jump')
    }
    if (this.phase === 'stand' && !this.danger(team)) return go('hatch', 'winch')
    return undefined
  }
  over() {
    return this.phase === 'over'
  }
  /** Chapter on show: 0 practice, then the five acts */
  get act() {
    const s = this.step
    return s < 2 ? 0 : s < 6 ? 1 : s < 9 ? 2 : s < 13 ? 3 : s < 16 ? 4 : 5
  }
  lines() {
    return SCENES[this.scene]
  }
}
export { ALL, ANSWER, LADDER, TRAPS }
