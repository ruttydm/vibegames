/** One screen in Little Crumbing: takes keys, flies the bird, listens to the town and draws it. The page around it only shows words and buttons. */
import type { PerspectiveCamera } from 'three'
import { bird, type BirdId } from './birds'
import { fallen, freshTown, tell, Town } from './engine'
import { fly, hatch, perchAhead, roll, sit, type Flyer, type Wishes } from './flight'
import { Locals, wingOf } from './flock'
import { catAt, cats, people, says, whereIs } from './folk'
import { BANDSTAND, floor, ISLAND, perches, placeName, SEA, WHEEL, type Perch } from './land'
import { clamp, ease, easeAngle, turn } from './maths'
import { CABIN, rideAt, rideNear } from './rides'
import { MODES, type FromTown, type News, type Seat, type Spot, type Thing, type ToTown, type TownState, type Wing } from './room'
import { BEAK, BELLY, CALL_EVERY, CLASSIC, DEEDS, JOBS, MEALS, REFILL, SPARE, TRAITS, TWIGS, WARES, WARM_FOR, type Kind } from './rules'
import { keep, open, type Saved } from './save'
import { Aviary, Puppet } from './view/birds'
import { Chase, lens, type Look } from './view/camera'
import { View } from './view/view'

/** What the page shows. It changes a few times a second at most. */
export interface Hud {
  belly: number
  ink: string
  carries?: Kind
  /** What the do-button does right now */
  act?: string
  /** One quiet line that helps */
  tip?: string
  place: string
  job: { name: string; what: string; n: number; done: number; rest: boolean }
  nest?: string
  speed: number
  high: number
  mode: Flyer['mode']
  warm: boolean
  birds: number
}
export type Shout = { kind: 'deed'; id: string; done: number; bird?: BirdId } | { kind: 'say'; text: string } | { kind: 'news'; text: string } | { kind: 'photo'; url: string } | { kind: 'job'; text: string } | { kind: 'flown' }
export interface Bubble { key: string; text: string; x: number; y: number; loud: boolean; bird?: boolean; name?: boolean; size: number }
export interface Options {
  canvas: HTMLCanvasElement
  saved: Saved
  touch: boolean
  level: number
  calm: boolean
  /** A shared screen: no bird of its own */
  tv?: boolean
  hud: (h: Hud) => void
  shout: (s: Shout) => void
  sound: (name: string, k: number, pan: number) => void
  /** What the air sounds like: speed, lift, how near the sea is, how dark it is */
  air: (wind: number, up: number, sea: number, night: number, t: number) => void
  bubbles: (b: Bubble[]) => void
  /** To the room, when there is one */
  send?: (m: ToTown) => void
}
export interface Keys { left: boolean; right: boolean; up: boolean; down: boolean; flap: boolean; do: boolean; stick?: [x: number, y: number] }

interface Ghost { puppet: Puppet; from?: { w: Wing; at: number }; to?: { w: Wing; at: number }; shown: { x: number; y: number; z: number; h: number }; call?: { text: string; until: number } }
const ME = 1, DELAY = .16
const HOME = perches.find(p => p.name === 'clock tower')!

export class Play {
  readonly view: View
  readonly f: Flyer = hatch()
  b = bird('pigeon')
  t = 96
  me = ME
  town: TownState = freshTown()
  readonly keys: Keys = { left: false, right: false, up: false, down: false, flap: false, do: false }
  paused = false
  /** Nobody flies yet: the camera goes round the town, or round the bird you might pick */
  idle = true
  pick?: BirdId
  belly = BELLY
  ink = CLASSIC
  private solo?: Town
  private locals?: Locals
  private look: Look = { h: 0, g: -.1, held: 0 }
  private looked = 9
  private chase = new Chase()
  private puppet = new Puppet(1)
  private ghosts = new Map<number, Ghost>()
  private falls: { thing?: number; kind?: Kind; ink?: string; from: Spot; v?: Spot; to: Spot; t0: number; t1: number; done: () => void }[] = []
  private extras = new Aviary(24)
  private pigeons = Array.from({ length: 15 }, (_, i) => ({ puppet: new Puppet(i), x: -43 + (i * 7.3) % 13, z: -20 + (i * 4.7) % 11, h: i * 2, up: 0, a: i, next: 0 }))
  private want = 0
  private called = -9
  private pooped = -9
  private refill = 0
  private sitting = 0
  private warmed = 0
  private catNear = 0
  private cat?: { at: number }
  private gone: { f: Flyer; puppet: Puppet; until: number; name: string }[] = []
  private photo = 0
  private sent = 0
  private clock = 0
  private hudAt = 0
  private before = ''
  private counts: Record<string, number> = {}
  private hits = new Set<number>()
  private inks = new Set<string>()
  private rolls: number[] = []
  private tips = { flap: 0, dive: 0, land: 0, poop: 0 }
  private shot = 0
  private tapped = { left: -9, right: -9 }
  private act?: { text: string; go: () => void; at?: Spot }
  private soundAt = 0

  constructor(readonly o: Options) {
    this.view = new View(o.canvas, o.level, o.touch)
    this.view.scene.add(this.extras.group)
    this.chase.calm = o.calm
    this.b = bird(o.saved.bird)
  }
  get saved() {
    return this.o.saved
  }
  get seat() {
    return this.town.seats.find(s => s.id === this.me)
  }

  // ------------------------------------------------------------ into a town

  /** Alone, with the locals */
  alone(kind: BirdId) {
    const town = this.solo = new Town(n => this.hear(n, false))
    this.town = town.state
    this.me = ME
    this.t = 96
    this.start(kind)
    town.enter({ id: ME, name: 'You', bird: kind, wing: wingOf(this.f), at: this.t, nest: this.saved.nest }, this.t)
    this.locals = new Locals(town)
    this.locals.fill(6, this.t)
  }
  /** In a room: the server has the town */
  join(hello: Extract<FromTown, { hello: unknown }>['hello'], kind?: BirdId) {
    this.solo = this.locals = undefined
    this.town = hello.town
    this.t = hello.t
    this.me = hello.you || -1
    this.ghosts.clear()
    this.falls = []
    if (kind && hello.you && this.idle) this.start(kind)
  }
  private start(kind: BirdId) {
    this.b = bird(kind)
    this.saved.bird = kind
    // Not on top of somebody else
    const nest = this.saved.nest, at = nest ? { x: nest.at[0], y: nest.at[1], z: nest.at[2], kind: 'top' as const } : [HOME, ...perches.filter(p => p.y > 24 && p.y < 26)].find(p => !this.town.seats.some(s => s.id !== this.me && Math.hypot(s.wing[0] - p.x, s.wing[2] - p.z) < 1.5)) ?? HOME
    sit(this.f, at, 2.75)
    this.idle = false
    this.chase.reset(this.f)
    this.look = { h: this.f.h, g: -.1, held: 0 }
    keep(this.saved)
  }
  become(kind: BirdId) {
    this.b = bird(kind)
    this.saved.bird = kind
    keep(this.saved)
    this.send({ bird: kind })
    this.view.fx.feathers_(this.f.x, this.f.y + .3, this.f.z, '#fdfaf0', 10)
  }
  private send(m: ToTown) {
    if (this.solo) this.solo.hear(this.me, m, this.t)
    else this.o.send?.(m)
  }
  /** Something from the server */
  receive(m: FromTown) {
    if ('wings' in m) {
      // The clock of the town, without jumps
      const off = m.t - this.t
      this.t += Math.abs(off) > 1 ? off : off * .08
      for (const [id, ...w] of m.wings) {
        const s = this.town.seats.find(x => x.id === id)
        if (!s || id === this.me) continue
        s.wing = w
        s.at = m.t
        const g = this.ghost(id)
        g.from = g.to
        g.to = { w, at: m.t }
      }
    } else if ('news' in m) for (const n of m.news) this.hear(n, true)
  }
  private ghost(id: number) {
    let g = this.ghosts.get(id)
    if (!g) this.ghosts.set(id, g = { puppet: new Puppet(id), shown: { x: 0, y: 0, z: 0, h: 0 } })
    return g
  }

  // ------------------------------------------------------------ news

  private near(x: number, y: number, z: number) {
    const c = this.view.camera.position, d = Math.hypot(c.x - x, c.y - y, c.z - z)
    return clamp(1 - d / 70)
  }
  private sound(name: string, x?: number, y = 0, z = 0) {
    if (x === undefined) return this.o.sound(name, 1, 0)
    const k = this.near(x, y, z), c = this.view.camera.position
    if (k > .04) this.o.sound(name, k * k, clamp(Math.sin(Math.atan2(x - c.x, c.z - z) - this.chase.h), -1, 1))
  }
  private who(id: number) {
    return id === this.me && !this.o.tv ? 'You' : this.town.seats.find(s => s.id === id)?.name ?? 'Somebody'
  }
  /** A piece of news from the town: remember it, show it, and see whether it was something for the list */
  private hear(n: News, remote: boolean) {
    const mine = 'by' in n && n.by === this.me && !this.o.tv, s = this.town, before = n.what === 'let' || n.what === 'eat' ? s.things.find(x => x.id === n.thing) : undefined
    if (remote) tell(s, n, this.t)
    const { fx } = this.view, soon = (t1: number, go: () => void) => this.later.push({ at: t1, go })
    switch (n.what) {
      case 'in':
        if (n.seat.id !== this.me && !n.seat.bot && this.t > 100) this.o.shout({ kind: 'news', text: `${n.seat.name} flies in.` })
        break
      case 'out':
        this.ghosts.delete(n.id)
        break
      case 'poop':
        this.falls.push({ ink: n.ink, from: n.from, v: n.v, to: n.to, t0: n.t0, t1: n.t1, done: () => {
          const [x, y, z] = n.hit === 'car' ? this.carSpot(n.id!) : n.to
          if (n.hit !== 'nothing') fx.splash(x, y, z, n.hit === 'water' ? '#fdfaf0' : n.ink, n.hit === 'person' ? 1.4 : 1)
          if (n.hit === 'water') fx.wave(x, SEA, z)
          this.sound(n.hit === 'water' ? 'plop' : n.hit === 'car' ? 'clang' : n.hit === 'brolly' ? 'pock' : 'splat', x, y, z)
          if (n.hit === 'car') soon(n.t1 + .4, () => this.sound('honk', x, y, z))
          if (n.hit === 'bird' && n.id === this.me && !mine) this.o.shout({ kind: 'say', text: `${this.who(n.by)} got you. That’s ${n.ink === CLASSIC ? 'good luck' : 'a new look'}.` })
          if (mine) this.landed(n)
          else if (this.o.tv) {
            this.headline(n)
            // Whoever makes the news is on the news
            if (n.hit !== 'nothing' && n.hit !== 'ground' && this.star && this.star.id !== n.by && this.t - this.star.from > 4) this.scoop = n.by
          }
        } })
        if (!mine) this.sound('drop', ...n.from)
        break
      case 'person': {
        const p = people[n.id]!, [, since, , what] = n.mood
        if (what === 'hit' || what === 'rob' || what === 'scare' || what === 'laugh') soon(since + .1, () => {
          const at = whereIs(p, s.people[n.id]!, this.t)
          this.sound(what === 'laugh' ? 'laugh' : what === 'scare' ? 'yelp' : 'grumble', at.x, at.y + 1.6, at.z)
        })
        break
      }
      case 'cat': {
        const at = catAt(cats[n.id]!, n.mood, this.t)
        if (n.mood[3] === 'pounce') {
          this.sound('hiss', at.x, at.y, at.z)
          if (!this.o.tv && Math.hypot(at.x - this.f.x, at.z - this.f.z) < 6 && this.f.y - at.y < 2) this.cat = { at: this.t + .62 }
        } else this.sound('hiss', at.x, at.y, at.z)
        break
      }
      case 'take':
      case 'snatch': {
        const kind = n.what === 'take' ? s.things.find(x => x.id === n.thing)?.kind : n.thing.kind, seat = s.seats.find(x => x.id === n.by)
        if (seat && !mine) this.sound('peck', seat.wing[0], seat.wing[1], seat.wing[2])
        if (!mine || !kind) break
        this.sound(WARES[kind].shiny ? 'ting' : 'peck')
        if (WARES[kind].yes) this.o.shout({ kind: 'say', text: WARES[kind].yes })
        if (kind === 'cake') this.deed('cake')
        if (n.what === 'snatch') {
          if (kind === 'chips') this.deed('chips')
          if (kind === 'icecream') this.deed('ice')
          if (kind === 'wig') this.deed('wig')
          if (n.worn && kind !== 'glasses') this.deed('hat')
          if (kind === 'phone') this.photo = this.t + .9
        }
        // A beak full of food is for a chick, and otherwise for you
        if (WARES[kind].food && !this.saved.nest?.chick) soon(this.t + .35, () => this.eat())
        break
      }
      case 'let':
        this.falls.push({ thing: n.thing, kind: before?.kind, from: n.from, to: n.to, t0: n.t0, t1: n.t1, done: () => {
          const [x, y, z] = n.to
          this.sound(n.sunk ? 'plop' : 'thud', x, y, z)
          if (n.sunk) fx.wave(n.to[0], SEA, n.to[2])
          if (mine && before && !n.sunk) this.dropped(before.kind, x, y, z)
        } })
        break
      case 'eat':
        if (mine && before && WARES[before.kind].food && !this.feeding) {
          const [dots, ink] = WARES[before.kind].food!
          this.belly = Math.min(BELLY, this.belly + dots)
          this.ink = ink
          this.sound('gulp')
        }
        this.feeding = false
        break
      case 'call': {
        const seat = s.seats.find(x => x.id === n.by)
        if (!seat) break
        this.ghost(n.by).call = { text: bird(seat.bird).calls[n.n]!, until: this.t + 2 }
        if (mine) this.sound('call.' + seat.bird)
        else this.sound('call.' + seat.bird, seat.wing[0], seat.wing[1], seat.wing[2])
        if (mine && n.scared >= 5) this.deed('panic', 5)
        break
      }
      case 'nest':
        if (mine) this.nested(n)
        else if (n.why === 'hatch' && this.o.tv) this.o.shout({ kind: 'news', text: `${this.who(n.by)} is a parent now. The egg is not commenting.` })
        break
      case 'jobdone': {
        const job = JOBS[n.job % JOBS.length]!
        this.o.shout({ kind: 'job', text: job.done })
        this.sound('fanfare')
        fx.party(this.view.camera.position.x - Math.sin(-this.chase.h) * 7, this.f.y + 2, this.view.camera.position.z - Math.cos(this.chase.h) * 7)
        if (!this.o.tv && n.by.includes(this.me)) this.deed('job')
        break
      }
      case 'job':
        if (n.done && this.o.tv && n.by !== undefined) this.sound('tick')
        else if (n.done && mine) this.sound('tick')
    }
  }
  private later: { at: number; go: () => void }[] = []
  private feeding = false
  private carSpot(id: number): Spot {
    const r = rideAt(id, this.town, this.t)
    return r ? [r.x, r.y, r.z] : [0, 0, 0]
  }
  private headline(n: Extract<News, { what: 'poop' }>) {
    const who = this.who(n.by)
    if (n.hit === 'person') this.o.shout({ kind: 'news', text: pickOne([`${who} hits ${people[n.id!]!.who}. Doctors say: wash it.`, `Bad day for ${people[n.id!]!.who}. Good day for ${who}.`, `${people[n.id!]!.who.replace(/^./, c => c.toUpperCase())} looked up. That was the mistake.`], n.t0) })
    else if (n.hit === 'bird') this.o.shout({ kind: 'news', text: `${who} gets ${this.who(n.id!)}. Friendship tested.` })
    else if (n.hit === 'car') this.o.shout({ kind: 'news', text: `Traffic stops for ${who}. Nobody knows why.` })
  }

  // ------------------------------------------------------------ the list

  private deed(id: string, count?: number) {
    const d = DEEDS.find(x => x.id === id), { saved } = this
    if (!d || saved.done.includes(id) || this.o.tv) return
    if (d.n) {
      this.counts[id] = count ?? (this.counts[id] ?? 0) + 1
      if (this.counts[id] < d.n) return
    }
    const had = open(saved.done.length).length
    saved.done.push(id)
    keep(saved)
    const now = open(saved.done.length)
    this.o.shout({ kind: 'deed', id, done: saved.done.length, bird: now.length > had ? now.at(-1) : undefined })
    this.sound('deed')
  }
  /** How far along something on the list is */
  progress(id: string) {
    return Math.floor(this.counts[id] ?? 0)
  }
  private landed(n: Extract<News, { what: 'poop' }>) {
    if (n.hit === 'person') {
      this.hits.add(n.id!)
      this.deed('hats', this.hits.size)
      if (people[n.id!]!.who === 'the mayor') this.deed('mayor')
      this.inks.add(n.ink)
      this.deed('inks', this.inks.size)
    } else if (n.hit === 'car') this.deed('car')
    else if (n.hit === 'statue') this.deed('statue')
  }
  private dropped(kind: Kind, x: number, y: number, z: number) {
    if (kind === 'pants' && y > 15) this.deed('pants')
    if (kind === 'gnome' && y > 4) this.deed('gnome')
    if (kind === 'letter' && Math.hypot(x - ISLAND.x, z - ISLAND.z) < 22) this.deed('post')
    if (kind === 'ball' && Math.abs(z + 9.5) < 3.6 && (Math.abs(x - 80.8) < 2 || Math.abs(x - 129.2) < 2)) {
      this.deed('goal')
      this.sound('fanfare')
    }
    if (kind === 'gnome' && Math.hypot(x - BANDSTAND.x, z - BANDSTAND.z) < 6) this.o.shout({ kind: 'say', text: 'He takes the drums.' })
  }
  private nested(n: Extract<News, { what: 'nest' }>) {
    const { saved } = this, was = saved.nest, { fx } = this.view
    saved.nest = n.nest
    keep(saved)
    if (!n.nest) return
    const [x, y, z] = n.nest.at
    this.warmed = n.why === 'hatch' || n.why === 'egg' ? 0 : this.warmed
    if (n.why === 'twig') {
      this.sound('twig')
      this.deed('nest', n.nest.twigs)
      if (n.nest.twigs >= TWIGS) this.o.shout({ kind: 'say', text: 'Home. Sit in it for a moment.' })
      else if (n.nest.twigs === 1) this.o.shout({ kind: 'say', text: 'One twig. It’s a start. Four to go.' })
    } else if (n.why === 'egg') {
      this.sound('deed')
      this.o.shout({ kind: 'say', text: 'An egg. You look as surprised as anybody.' })
    } else if (n.why === 'hatch' && n.nest.chick) {
      this.sound('chick')
      fx.feathers_(x, y + .3, z, '#eef1e4', 10)
      this.deed('egg')
      this.o.shout({ kind: 'say', text: `This is ${n.nest.chick.name}. ${cap(TRAITS[n.nest.chick.trait]!)}, and hungry.` })
    } else if (n.why === 'feed' && n.nest.chick) {
      this.sound('chick')
      this.o.shout({ kind: 'say', text: n.nest.chick.fed >= MEALS ? `${n.nest.chick.name} looks over the edge…` : `${n.nest.chick.name} wants more. ${MEALS - n.nest.chick.fed} to go.` })
      if (n.nest.chick.fed >= MEALS) this.later.push({ at: this.t + 3, go: () => this.send({ nest: 'fly', at: n.nest!.at }) })
    } else if (n.why === 'fly' && was?.chick) {
      // Off it goes, badly
      const f = hatch(x, y + .6, z, this.f.h)
      Object.assign(f, { mode: 'air', v: 7, g: .2 })
      this.gone.push({ f, puppet: new Puppet(3), until: this.t + 40, name: was.chick.name })
      saved.family.push([was.chick.name, was.chick.trait])
      keep(saved)
      this.sound('fanfare')
      fx.party(x, y, z)
      this.deed('fly')
      this.o.shout({ kind: 'flown' })
      this.o.shout({ kind: 'say', text: `${was.chick.name} flies! Not well, but still.` })
    } else if (n.why === 'extra') {
      this.sound('ting')
      this.o.shout({ kind: 'say', text: 'It really ties the nest together.' })
    }
  }

  // ------------------------------------------------------------ what a bird can do

  private eat() {
    const it = this.carried()
    if (it && WARES[it.kind].food) this.send({ eat: true })
  }
  private carried(): Thing | undefined {
    const id = this.seat?.carries
    return id === undefined ? undefined : this.town.things.find(x => x.id === id)
  }
  /** Drop what it carries, or the other thing */
  poop() {
    if (this.paused || this.idle || this.o.tv) return
    const { f, t } = this
    if (this.carried()) {
      if (t - this.pooped < .25) return
      this.pooped = t
      this.sound('drop')
      return this.send({ let: true })
    }
    if (t - this.pooped < .28) return
    this.pooped = t
    if (this.belly < 1) {
      this.sound('squeak')
      return this.o.shout({ kind: 'say', text: pickOne(['Nothing there. Eat something.', 'A small squeak. That’s all.', 'You need lunch first.'], t) })
    }
    this.belly--
    this.tips.poop = 99
    this.sound('poop')
    this.send({ poop: [f.x, f.y - .25, f.z], v: this.throwing(), t, ink: this.ink })
  }
  /** How a drop leaves the bird: it keeps about half of its speed */
  private throwing(): Spot {
    const { f } = this, fast = f.mode === 'air' ? f.v * .55 : 0
    return [Math.sin(f.h) * Math.cos(f.g) * fast, Math.min(0, Math.sin(f.g) * fast), -Math.cos(f.h) * Math.cos(f.g) * fast]
  }
  call() {
    if (this.paused || this.idle || this.o.tv || this.t - this.called < CALL_EVERY) return
    this.called = this.t
    this.send({ call: Math.floor(Math.random() * 3) })
  }
  tap(side: 'left' | 'right') {
    const now = performance.now() / 1000
    if (now - this.tapped[side] < .28) this.roll(side === 'left' ? -1 : 1)
    this.tapped[side] = now
  }
  roll(way = Math.sign(this.f.bank) || 1) {
    roll(this.f, way, () => {
      this.sound('whoosh')
      this.rolls = [...this.rolls.filter(r => this.t - r < 10), this.t]
      this.deed('rolls', this.rolls.length)
    })
  }
  /** The mouse or a finger looks somewhere */
  turnHead(dx: number, dy: number) {
    const { look } = this
    if (!look.held) Object.assign(look, { h: this.chase.h, g: this.f.mode === 'air' ? this.f.g : this.chase.g })
    look.h = turn(look.h + dx)
    look.g = clamp(look.g - dy * (this.saved.flip ? -1 : 1), -1.25, 1.05)
    look.held = 1
    this.looked = 0
  }
  /** The button that does whatever makes sense here */
  press() {
    if (this.paused || this.idle) return
    this.want = .75
  }
  /** What the button would do right now */
  private choose(): typeof this.act {
    const { f, town, t, b } = this, it = this.carried(), nest = this.saved.nest, home = nest && Math.hypot(nest.at[0] - f.x, nest.at[1] - f.y, nest.at[2] - f.z) < 2.6, sits = f.mode === 'perch' || f.mode === 'ground'
    if (it) {
      const w = WARES[it.kind], at = (nest && home ? nest.at : [f.x, f.y - .12, f.z]) as Spot
      if (it.kind === 'twig' && sits) {
        if (nest && home && nest.twigs < TWIGS) return { text: 'Add the twig', go: () => this.send({ nest: 'twig', at }) }
        if (!home && f.mode === 'perch' && f.on && f.on.kind !== 'wire' && (!nest || (nest.egg === undefined && !nest.chick))) return { text: nest ? 'Move your nest here' : 'Start a nest here', go: () => this.send({ nest: 'twig', at: [f.on!.x, f.on!.y, f.on!.z] }) }
      }
      if (home && nest.twigs >= TWIGS) {
        if (w.food && nest.chick && nest.chick.fed < MEALS) return { text: `Feed ${nest.chick.name}`, go: () => {
          this.feeding = true
          this.send({ nest: 'feed', at })
        } }
        if (!w.food && it.kind !== 'twig' && nest.extra.length < 5) return { text: 'Put it in the nest', go: () => this.send({ nest: 'extra', at }) }
      }
      if (w.food) return { text: `Eat ${w.name.replace(/^an? /, 'the ')}`, go: () => this.eat() }
      return
    }
    let best: typeof this.act, least = BEAK + Math.min(1.6, f.v * .07)
    const reach = (x: number, y: number, z: number, text: string, go: () => void) => {
      const d = Math.hypot(x - f.x, (y - f.y) * .8, z - f.z)
      if (d >= least) return
      least = d
      best = { text, go, at: [x, y, z] }
    }
    for (const x of town.things) if (x.by === undefined && !x.gone && Math.abs(x.x - f.x) < 4 && Math.abs(x.z - f.z) < 4) {
      const w = WARES[x.kind]
      if (w.weight > b.strong * 1.6) {
        if (Math.hypot(x.x - f.x, x.y - f.y, x.z - f.z) < 2) this.heavy = this.t
        continue
      }
      reach(x.x, x.y + .2, x.z, `Take ${w.name}`, () => this.send({ take: x.id }))
    }
    for (const p of people) {
      const holds = p.holds && town.hands[p.id]! <= t && p.holds, wears = p.hat && town.heads[p.id]! <= t && p.hat
      if (!holds && !wears) continue
      const at = this.view.crowd.seen[p.id]
      if (!at || Math.abs(at.at.x - f.x) > 5 || Math.abs(at.at.z - f.z) > 5) continue
      if (holds && WARES[holds].weight <= b.strong * 1.6) reach(...at.hand, `Take ${WARES[holds].name}`, () => this.send({ snatch: p.id, worn: false }))
      if (wears && WARES[wears].weight <= b.strong * 1.6) reach(...at.head, `Take ${WARES[wears].name}`, () => this.send({ snatch: p.id, worn: true }))
    }
    return best
  }
  private heavy = -9
  private soft: [number, number] = [0, 0]

  // ------------------------------------------------------------ one frame

  private wishes(dt: number): Wishes {
    const { keys, look, f, soft } = this
    // A key is all or nothing and a wing isn't: a tap is a nudge, and holding it builds up
    soft[0] = ease(soft[0], (keys.right ? 1 : 0) - (keys.left ? 1 : 0), 10, dt)
    soft[1] = ease(soft[1], (keys.up ? 1 : 0) - (keys.down ? 1 : 0), keys.up || keys.down ? 3.2 : 12, dt)
    const clean = (v: number) => Math.abs(v) < .03 ? 0 : v, x = keys.stick?.[0] ?? clean(soft[0]), up = keys.stick?.[1] ?? clean(soft[1]), y = this.saved.flip && f.mode === 'air' ? -up : up
    this.looked += dt
    const air = f.mode === 'air'
    if (this.looked > (air ? .9 : 4)) look.held = ease(look.held, 0, 4, dt)
    if (look.held < .03) look.held = 0
    if (air) {
      // Keys win from the mouse, at once
      if (x && this.looked > .05) look.held = 0
      if (look.held > .3) return y ? { turn: clamp(turn(look.h - f.h) * 2.2, -1, 1), lean: y, flap: keys.flap } : { turn: 0, lean: 0, flap: keys.flap, aim: { h: look.h, g: look.g } }
      return { turn: x, lean: y, flap: keys.flap }
    }
    const h = this.chase.h, s = Math.sin(h), c = Math.cos(h)
    return { turn: 0, lean: 0, flap: keys.flap, walk: [s * y + c * x, -c * y + s * x] }
  }
  frame(ms: number) {
    const dt = Math.min(.05, ms / 1000), { o } = this
    this.clock += dt
    if (!this.paused || !this.solo) this.t += dt
    const { t } = this
    if (this.solo && !this.paused) {
      this.locals!.live(dt, t)
      this.solo.tick(t, dt)
      for (const s of this.town.seats) if (s.bot) {
        const g = this.ghost(s.id)
        g.from = undefined
        g.to = { w: s.wing, at: t }
      }
    }
    for (const one of this.later.filter(l => l.at <= t)) one.go()
    this.later = this.later.filter(l => l.at > t)
    if (!this.idle && !o.tv && (!this.paused || !this.solo)) this.live(dt, t)
    this.draw(dt, t, ms)
  }
  /** The bird of this screen, for one moment */
  private live(dt: number, t: number) {
    const { f, b, o, keys } = this, it = this.carried(), wish = this.wishes(dt), { fx } = this.view
    f.load = it ? WARES[it.kind].weight : 0
    const was = { mode: f.mode, v: f.v }
    if (f.mode === 'ride' && this.riding !== undefined) {
      const r = rideAt(this.riding, this.town, t)
      if (!r || wish.flap) {
        Object.assign(f, { mode: 'perch', on: { x: f.x, y: f.y - .12, z: f.z, kind: 'top' } })
        this.riding = undefined
      } else {
        Object.assign(f, { x: r.x, y: ease(f.y, r.y + .12, 20, dt), z: r.z, v: 0, pace: 0 })
        if (!this.look.held) f.h = this.riding < 300 ? f.h + turn(r.h - f.h) * Math.min(1, dt * 3) : r.h
      }
    }
    const steps = dt > .03 ? 2 : 1
    for (let i = 0; i < steps; i++) fly(f, b, wish, dt / steps, t, (what, hard = 0) => {
      if (what === 'flap') {
        this.sound('flap')
        this.tips.flap++
      } else if (what === 'leap') {
        this.deed('off')
        if (was.mode === 'water') fx.wave(f.x, f.y - .1, f.z)
      } else if (what === 'perch' || what === 'land') {
        this.sound(what === 'perch' ? 'perch' : 'land')
        this.tips.land++
        if (hard > 8) fx.feathers_(f.x, f.y, f.z, '#fdfaf0', 4)
      } else if (what === 'splash') {
        this.sound('splash')
        fx.splash(f.x, f.y, f.z, '#fdfaf0', 2)
        fx.wave(f.x, f.y - .1, f.z, 2.4)
        if (!b.swims) o.shout({ kind: 'say', text: pickOne(['Wet. All of it is wet.', 'You are not that kind of bird.', 'Cold! Cold cold cold.'], t) })
      } else if (what === 'bonk') {
        this.sound('bonk')
        fx.feathers_(f.x, f.y, f.z, '#dfe3ee', 14)
        this.chase.shake(1)
        o.shout({ kind: 'say', text: pickOne(['That was a wall.', 'The wall was there first.', 'Nobody saw that.', 'Very clean window.'], t) })
      } else if (what === 'brush' && t > this.soundAt) {
        this.soundAt = t + .25
        this.sound('brush')
      }
    })
    // Something that moves to sit on?
    if (f.mode === 'air' && !f.shy && !wish.flap && f.v < b.cruise * 1.2 && (wish.lean < -.35 || f.v < b.slow * 1.3)) {
      const ride = rideNear(f.x, f.y, f.z, this.town, t)
      if (ride !== undefined) {
        this.riding = ride
        Object.assign(f, { mode: 'ride', v: 0, g: 0, bank: 0, w: 0, to: undefined, solid: undefined, on: undefined })
        this.sound('perch')
      }
    }
    if (f.mode !== 'ride') this.riding = undefined
    // The stomach works on, slowly
    this.refill = this.belly < SPARE ? this.refill + dt : 0
    if (this.refill > REFILL) {
      this.refill = 0
      this.belly++
    }
    // The button, also when you hold it while you dive at somebody
    this.act = this.choose()
    if (keys.do) this.want = Math.max(this.want, .1)
    if (this.want > 0) {
      this.want -= dt
      if (this.act) {
        this.want = 0
        keys.do = false
        this.act.go()
        this.act = undefined
      }
    }
    this.home(dt)
    this.cats(dt, t)
    this.watch(dt, t)
    if (t - this.sent > .08) {
      this.sent = t
      const wing = wingOf(f, this.riding)
      if (this.solo) {
        const s = this.seat
        if (s) Object.assign(s, { wing, at: t })
      }
      this.send({ at: wing })
    }
  }
  private riding?: number
  /** Sitting in your own nest */
  private home(dt: number) {
    const nest = this.saved.nest, { f } = this, home = nest && f.mode === 'perch' && Math.hypot(nest.at[0] - f.x, nest.at[1] - f.y, nest.at[2] - f.z) < 1
    this.sitting = home ? this.sitting + dt : 0
    if (!home || nest.twigs < TWIGS) return
    if (nest.egg === undefined && !nest.chick && this.sitting > 1.6) {
      this.sitting = 0
      this.send({ nest: 'egg', at: nest.at })
    } else if (nest.egg !== undefined) {
      this.warmed += dt
      if (this.warmed > WARM_FOR) {
        this.warmed = WARM_FOR - 2
        this.send({ nest: 'hatch', at: nest.at })
      }
    }
  }
  private cats(dt: number, t: number) {
    const { f } = this
    if (this.cat && t > this.cat.at) {
      this.cat = undefined
      if (f.mode === 'air' || f.mode === 'perch') this.deed('cat')
      else {
        Object.assign(f, { mode: 'tumble', dizzy: .5, w: 5.5, v: 4, g: 0, on: undefined, shy: .5 })
        this.view.fx.feathers_(f.x, f.y, f.z, '#dfe3ee', 16)
        this.chase.shake(.7)
        this.sound('bonk')
        this.o.shout({ kind: 'say', text: 'The cat keeps one feather. You keep the rest.' })
      }
    }
    if (f.mode !== 'ground') return void (this.catNear = 0)
    const near = cats.findIndex(c => Math.hypot(catAt(c, this.town.cats[c.id]!, t).x - f.x, catAt(c, this.town.cats[c.id]!, t).z - f.z) < 5.5)
    this.catNear = near < 0 ? 0 : this.catNear + dt
    if (this.catNear > 1.4) {
      this.catNear = -4
      this.send({ cat: near })
    }
  }
  /** Things on the list that are about where you are and how you fly */
  private watch(dt: number, t: number) {
    const { f, counts } = this, hold = (id: string, on: boolean) => on ? this.deed(id, (counts[id] ?? 0) + dt) : void (this.saved.done.includes(id) || (counts[id] = 0))
    hold('wire', f.mode === 'perch' && f.on?.kind === 'wire')
    hold('bus', this.riding === 0)
    hold('skim', f.mode === 'air' && f.y < SEA + 1.5 && f.v > 5 && floor(f.x, f.z, f.y).wet === true && f.z > 60)
    if (f.mode === 'air') {
      if (f.v > 30.6) this.deed('dive')
      if (f.y > 90 && f.warm > .25) this.deed('warm')
      if (f.y < -.55 && f.y > SEA && f.z > 102 && f.z < 196 && Math.abs(f.x - WHEEL.x) < (f.z > 177 ? 13 : 4.5)) this.deed('pier')
      if (f.x > 105 && f.x < 123 && f.z > 37.5 && f.z < 50.5 && f.y < 14.2 && f.y > .8) this.deed('site')
    } else if (f.mode === 'perch') {
      if (f.on?.name === 'weathercock') this.deed('cock')
      if (f.on?.name === 'hilltop') this.deed('top')
      if (f.on?.kind === 'lamp' && this.view.sky.night > .6) this.deed('lamp')
      if (this.town.seats.filter(s => s.id !== this.me && s.wing[7] === 2 && Math.hypot(s.wing[0] - f.x, s.wing[1] - f.y, s.wing[2] - f.z) < 7).length > 1) this.deed('three')
    } else if (f.mode === 'ride' && this.riding !== undefined && this.riding >= CABIN && this.riding < 200 && f.y > WHEEL.y + WHEEL.r * .93) this.deed('wheel')
    if (t - this.shot > 1) {
      this.shot = t
      const place = placeName(f.x, f.z), { saved } = this
      if (!saved.places.includes(place)) {
        saved.places.push(place)
        keep(saved)
      }
      counts.tour = saved.places.length
      this.deed('tour', saved.places.length)
    }
  }

  // ------------------------------------------------------------ the picture

  private draw(dt: number, t: number, ms: number) {
    const { view, f, b, o } = this, { fx, things, birds, crowd } = view, flying = !this.idle && !o.tv
    birds.begin()
    this.extras.begin()
    things.begin()
    fx.begin()
    crowd.update(this.town, t, dt, view.sky.rain, things)
    const camera = o.tv || this.idle ? this.director(t, dt) : this.chase.follow(f, b, this.look, view.aspect, dt, t)
    const beaks = new Map<number, [number, number, number, number]>()
    for (const s of this.town.seats) {
      if (s.id === this.me && flying || (s.away && !s.bot)) continue
      const at = this.ghostAt(s, t, dt)
      if (at) beaks.set(s.id, at)
    }
    if (flying) {
      const pose = this.puppet.move({ id: b.id, x: f.x, y: f.y, z: f.z, h: f.h, g: f.g, bank: f.bank, v: f.v, mode: f.mode, beat: f.beat, tuck: f.tuck, pace: f.pace, roll: f.roll * f.rolls, up: f.up, brake: this.keys.down || (this.keys.stick?.[1] ?? 0) < -.4 || !!f.to, mess: this.messOf(this.seat, t) }, dt, t)
      birds.put(b.id, pose)
      beaks.set(this.me, [f.x, f.y, f.z, f.h])
      this.around(pose, dt, t)
    } else fx.lines(camera, undefined, undefined, 0)
    this.flock(dt, t)
    for (const g of this.gone) {
      // A chick on its first day
      if (!this.paused) fly(g.f, bird('sparrow'), { turn: Math.sin(t * .7) * .5, lean: 0, flap: g.f.mode !== 'air' || Math.sin(t * 2.3) > 0 || g.f.y < 22 }, dt, t)
      this.extras.put('sparrow', g.puppet.move({ id: 'sparrow', ...g.f, size: .75, mess: ['#ffcf21', 1.6] }, dt, t))
    }
    this.gone = this.gone.filter(g => g.until > t)
    // What lies, hangs and is carried
    const falling = new Map(this.falls.filter(x => x.thing !== undefined).map(x => [x.thing!, x]))
    for (const x of this.town.things) {
      if (x.by !== undefined) {
        const at = beaks.get(x.by)
        if (at) things.put(x.kind, at[0] + Math.sin(at[3]) * .12, at[1] - .42 - (WARES[x.kind].weight > 1 ? .25 : 0), at[2] - Math.cos(at[3]) * .12, at[3], 1, WARES[x.kind].weight > 1 ? 0 : .15)
      } else if (!x.gone && !falling.has(x.id)) things.put(x.kind, x.x, x.y + .02, x.z, x.id * 1.7, 1, 0, x.hung ? Math.sin(t * 2 + x.x) * .12 : 0)
    }
    for (const s of this.town.seats) {
      const n = s.nest
      if (!n?.twigs || s.away) continue
      const [x, y, z] = n.at
      things.put(`nest${n.twigs as 1}`, x, y - .06, z)
      if (n.egg !== undefined) things.put('egg', x, y, z, 0, 1, 0, s.id === this.me && this.warmed > WARM_FOR - 5 ? Math.sin(t * 22) * .14 : 0)
      if (n.chick) things.put('chick', x + .14, y + .02 + Math.abs(Math.sin(t * 6)) * .06, z - .1, Math.sin(t * .7) * 2, .8 + n.chick.fed * .14)
      n.extra.forEach((kind, i) => things.put(kind, x + Math.cos(i * 1.3 + .5) * .46, y + .02, z + Math.sin(i * 1.3 + .5) * .46, i, .8, 0, .2))
    }
    // What is on its way down
    for (const x of this.falls) {
      if (t >= x.t1) {
        x.done()
        continue
      }
      const s = t - x.t0
      if (s < 0) continue
      const at = x.v ? fallen(x.from, x.v, s) : [x.from[0] + (x.to[0] - x.from[0]) * s / (x.t1 - x.t0), fallen(x.from, [0, 0, 0], s)[1], x.from[2] + (x.to[2] - x.from[2]) * s / (x.t1 - x.t0)] as Spot
      if (x.ink) fx.dot(...at, x.ink, .075)
      else if (x.kind) things.put(x.kind, at[0], Math.max(at[1], x.to[1]), at[2], s * 4, 1, s * 3)
    }
    this.falls = this.falls.filter(x => t < x.t1)
    for (const s of this.town.splats) {
      if (s.until < t || this.falls.some(x => x.ink && x.to[0] === s.x && x.to[2] === s.z)) continue
      if (!s.on) fx.blot(s)
      else if (s.on[0] === 'person') {
        const p = crowd.seen[s.on[1]]
        if (p) fx.cap(p.head[0], p.head[1] + (people[s.on[1]]!.hat && this.town.heads[s.on[1]]! < t ? .16 : .02), p.head[2], p.at.h + s.y, s.ink)
      } else if (s.on[0] === 'statue') {
        const a = Math.atan2(s.x + 35, s.z + 12)
        fx.cap(-35 + Math.sin(a) * .5, Math.min(7.9, s.y), -12 + Math.cos(a) * .5, a, s.ink, 1.5)
      } else {
        const r = rideAt(s.on[1], this.town, t)
        if (r) fx.cap(r.x + s.x * Math.cos(r.h) - s.z * Math.sin(r.h), r.y - .02, r.z + s.x * Math.sin(r.h) + s.z * Math.cos(r.h), r.h, s.ink, 2)
      }
    }
    fx.end(this.paused && this.solo ? 0 : dt, t)
    o.air(flying && f.mode === 'air' && !this.paused ? clamp((f.v - 6) / 26) : 0, flying ? clamp(f.warm + Math.max(0, f.up) / 12) : 0, clamp((camera.position.z - 70) / 50) * clamp(1.3 - camera.position.y / 60), view.sky.night, t)
    things.end()
    birds.end()
    this.extras.end()
    if (this.photo && t > this.photo && flying) this.snap(t)
    view.draw(camera, flying ? f : this.focus, t, ms)
    this.talk(t)
    if (this.clock - this.hudAt > .12) {
      this.hudAt = this.clock
      this.tellHud(t)
    }
  }
  private messOf(s: Seat | undefined, t: number): [string, number] | undefined {
    return s?.mess && s.mess[1] > t ? [s.mess[0], clamp((s.mess[1] - t) / 20)] : undefined
  }
  /** Another bird, a moment late, so it moves without jumps */
  private ghostAt(s: Seat, t: number, dt: number): [number, number, number, number] | undefined {
    const g = this.ghost(s.id), to = g.to ?? { w: s.wing, at: s.at }, { from } = g
    let [x, y, z, h, slope, bank, v] = to.w
    if (from && to.at > from.at) {
      const k = clamp((t - DELAY - from.at) / (to.at - from.at), 0, 1.6)
      x = from.w[0] + (x - from.w[0]) * k
      y = from.w[1] + (y - from.w[1]) * k
      z = from.w[2] + (z - from.w[2]) * k
      h = from.w[3] + turn(h - from.w[3]) * k
      slope = from.w[4] + (slope - from.w[4]) * k
      bank = from.w[5] + (bank - from.w[5]) * k
      v = from.w[6] + (v - from.w[6]) * k
    }
    const ride = to.w[11] >= 0 ? rideAt(to.w[11], this.town, t) : undefined
    if (ride) ({ x, y, z } = { x: ride.x, y: ride.y + .12, z: ride.z })
    g.shown = { x, y, z, h }
    this.view.birds.put(s.bird, g.puppet.move({ id: s.bird, x, y, z, h, g: slope, bank, v, mode: MODES[to.w[7]] ?? 'air', beat: to.w[8] + Math.max(0, t - to.at), tuck: to.w[9], pace: to.w[10], roll: to.w[12], mess: this.messOf(s, t) }, dt, t))
    return [x, y, z, h]
  }
  /** Rings, lines and the spot below */
  private around(pose: { arm: number; bank: number; h: number }, dt: number, t: number) {
    const { f, b, view } = this, { fx } = this.view, land = floor(f.x, f.z, f.y), air = f.mode === 'air'
    if (air) fx.below(f.x, land.y, f.z, f.y - land.y, b.span * .3)
    const k = air ? clamp(Math.max((f.v - 17) / 9, Math.abs(f.bank) > .95 ? .55 : 0)) : 0, w = b.span * .48, cos = Math.cos(f.h), sin = Math.sin(f.h), tip = (g: number): [number, number, number] => {
      const out = w * Math.cos(pose.arm) * (1 - f.tuck * .5), up = Math.sin(pose.arm) * w, c = Math.cos(pose.bank), s = Math.sin(pose.bank), x = g * out * c + up * s, y = up * c - g * out * s
      return [f.x + cos * x, f.y + y + .1, f.z + sin * x]
    }
    fx.lines(view.camera, air ? tip(-1) : undefined, tip(1), k)
    if (this.act?.at) fx.target(...this.act.at, view.camera, t, .42)
    else if (air && !this.keys.flap && f.v < b.cruise * 1.35) {
      const p: Perch | undefined = f.to ?? perchAhead(f)
      if (p && Math.hypot(p.x - f.x, p.y - f.y, p.z - f.z) < 15) fx.target(p.x, p.y + .15, p.z, view.camera, t)
    }
    // Where it would land, when that is worth knowing
    if (air && this.belly >= 1 && !this.carried() && f.y - land.y < 32 && f.y - land.y > 2.5) {
      const v = this.throwing(), from: Spot = [f.x, f.y - .25, f.z]
      for (let s = .1; s < 4; s += .1) {
        const at = fallen(from, v, s), ground = floor(at[0], at[2], at[1] + 1)
        if (at[1] > ground.y) continue
        fx.aim(at[0], ground.y, at[2], .38)
        break
      }
    }
  }
  /** The pigeons of the square. They were here first, and they leave first. */
  private flock(dt: number, t: number) {
    const near = (x: number, z: number) => !this.idle && !this.o.tv && Math.hypot(this.f.x - x, this.f.z - z) < 7 && this.f.y < 6 && this.f.mode === 'air' && this.f.v > 6
    for (const [i, p] of this.pigeons.entries()) {
      if (!p.up && (near(p.x, p.z) || this.pigeons.some(q => q.up && t - q.up < .4 && t - q.up > .1 && Math.hypot(q.x - p.x, q.z - p.z) < 6))) {
        p.up = t
        this.sound('flap', p.x, 1, p.z)
      }
      const s = p.up ? t - p.up : 0, long = 13 + i * .35
      if (s > long) p.up = 0
      const k = p.up ? Math.sin(clamp(s / long) * Math.PI) ** .7 : 0, a = p.a + s * .75, r = k * (13 + i % 4 * 2)
      if (!p.up && t > p.next) {
        p.next = t + 1 + Math.random() * 3
        p.h += (Math.random() - .5) * 2
      }
      const pace = !p.up && p.next - t < .7 ? 1 : 0, x = p.x + (Math.cos(a) - Math.cos(p.a)) * r, z = p.z + (Math.sin(a) - Math.sin(p.a)) * r
      if (pace && Math.abs(p.x + 37) < 9 && Math.abs(p.z + 15) < 8) {
        p.x += Math.sin(p.h) * dt * .9
        p.z -= Math.cos(p.h) * dt * .9
      } else if (pace) p.h = Math.atan2(-37 - p.x, p.z + 15)
      const climb = clamp(s / 2) * clamp((long - s) / 2.5)
      this.extras.put('pigeon', p.puppet.move({ id: 'pigeon', x, y: .12 + k * 13, z, h: p.up ? a + Math.PI : p.h, g: p.up ? (s < 2 ? .5 : s > long - 2.5 ? -.3 : 0) : 0, bank: k * .4, v: 11, mode: p.up ? 'air' : 'ground', beat: p.up && (s < 3.5 || s > long - 2 || Math.sin(t * 1.3 + i) > .2) ? (t * 3.4 + i * .3) % 1 * .3 : 9, tuck: 0, pace: pace * .9, up: climb, size: .8 }, dt, t))
    }
  }

  // ------------------------------------------------------------ the shared screen

  private focus = { x: -30, y: 12, z: 0 }
  private scoop?: number
  private star?: { id: number; from: number; until: number; side: number; g: number; h?: number }
  /** Follows whoever is up to something, as the local news would */
  private director(t: number, dt: number) {
    const { chase, view } = this, birds = this.town.seats.filter(s => !s.away && (!s.bot || !this.town.seats.some(x => !x.bot && !x.away)))
    if (!this.o.tv && this.pick) return this.show(this.pick, t, dt)
    if (!this.o.tv || !birds.length) {
      this.focus = { x: -30, y: 12, z: 0 }
      return chase.wander(this.clock, view.aspect, this.o.calm)
    }
    if (!this.star || this.star.until < t || this.scoop !== undefined || !birds.some(b => b.id === this.star!.id)) {
      const next = birds.find(b => b.id === this.scoop) ?? birds[(birds.findIndex(b => b.id === this.star?.id) + 1) % birds.length]!
      this.star = { id: next.id, from: t, until: t + 11, side: ((this.star?.side ?? 0) + 2.1) % 6, g: -.28 }
      this.at = this.scoop = undefined
    }
    const { star } = this, at = this.ghosts.get(star.id)?.shown ?? { x: 0, y: 20, z: 0, h: 0 }, { camera } = chase, soft = this.at ? 5 : 1e9
    this.focus = { x: ease(this.focus.x, at.x, soft, dt), y: ease(this.focus.y, at.y, soft, dt), z: ease(this.focus.z, at.z, soft, dt) }
    // The news never films a wall: when something is in the way it walks round until it sees the bird
    const { x: fx, y: fy, z: fz } = this.focus, way = star.h === undefined ? at.h : easeAngle(star.h, at.h, .9, dt), sees = (side: number, g: number) => chase.free(fx, fy + .2, fz, way + side, g, 7, 0) > .97
    star.h = way
    star.side += dt * .07
    if (!sees(star.side, star.g)) search: for (const g of [-.28, -.6, -1, -1.35]) for (const turn of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) if (sees(star.side + turn, g)) {
      star.side += turn
      star.g = g
      break search
    }
    const h = way + star.side, r = 7, x = fx - Math.sin(h) * Math.cos(star.g) * r, y = fy + .2 - Math.sin(star.g) * r, z = fz + Math.cos(h) * Math.cos(star.g) * r
    const now = this.at && { x: ease(this.at.x, x, 2.6, dt), y: ease(this.at.y, y, 3, dt), z: ease(this.at.z, z, 2.6, dt) }, off = now && Math.hypot(now.x - fx, now.y - fy, now.z - fz)
    this.at = !now || off! > 24 || chase.free(fx, fy + .2, fz, Math.atan2(fx - now.x, now.z - fz), Math.asin(clamp((fy - now.y) / off!, -1, 1)), off!, 0) < .9 ? { x, y, z } : now
    camera.position.set(this.at.x, this.at.y, this.at.z)
    camera.lookAt(fx, fy + .3, fz)
    lens(camera, 52, view.aspect)
    return camera
  }
  /** A bird on the clock tower, for whoever can't choose */
  private show(id: BirdId, t: number, dt: number) {
    const { camera } = this.chase, { aspect } = this.view, b = bird(id), a = 2.5 + Math.sin(this.clock * .24) * .5, far = (1.15 + b.span * .62) * (aspect < 1 ? 1.35 : 1), tall = aspect < 1, x = HOME.x, y = HOME.y + .12, z = HOME.z
    this.view.birds.put(id, this.puppet.move({ id, x, y, z, h: 2.75, g: 0, bank: 0, v: 0, mode: 'perch', beat: 9, tuck: 0, pace: 0 }, dt, t))
    this.focus = { x, y, z }
    camera.position.set(x + Math.sin(a) * far, y + .55, z - Math.cos(a) * far)
    // The words stand on the left, or below on a phone
    const side = tall ? 0 : far * .36, down = tall ? far * .34 : 0
    camera.lookAt(x + Math.cos(a) * side, y + .16 - down, z + Math.sin(a) * side)
    lens(camera, 46, aspect)
    return camera
  }
  private at?: { x: number; y: number; z: number }
  /** Whoever the camera follows now */
  get starring() {
    return this.star && this.town.seats.find(s => s.id === this.star!.id)?.name
  }

  /** A phone takes a picture of whoever holds it */
  private snap(_t: number) {
    this.photo = 0
    const { f, view } = this, { camera } = new Chase()
    camera.position.set(f.x + Math.sin(f.h + .35) * 1.5, f.y + .5, f.z - Math.cos(f.h + .35) * 1.5)
    camera.lookAt(f.x, f.y + .25, f.z)
    lens(camera, 58, view.aspect)
    camera.updateMatrixWorld()
    view.renderer.render(view.scene, camera)
    this.sound('click')
    const small = document.createElement('canvas'), from = this.o.canvas, side = Math.min(from.width, from.height)
    small.width = small.height = 320
    small.getContext('2d')?.drawImage(from, (from.width - side) / 2, (from.height - side) / 2, side, side, 0, 0, 320, 320)
    this.o.shout({ kind: 'photo', url: small.toDataURL('image/jpeg', .85) })
    this.deed('selfie')
  }

  // ------------------------------------------------------------ words

  private talk(t: number) {
    const list: Bubble[] = [], { camera } = this.view, w = this.o.canvas.clientWidth, h = this.o.canvas.clientHeight, put = (key: string, text: string, x: number, y: number, z: number, more: Partial<Bubble> = {}) => {
      const d = Math.hypot(camera.position.x - x, camera.position.y - y, camera.position.z - z), far = more.name ? 90 : this.o.tv ? 60 : 42
      if (d > far) return
      const v = project(camera, x, y, z)
      if (v[2] > 1 || Math.abs(v[0]) > 1.05 || Math.abs(v[1]) > 1.05) return
      list.push({ key, text, x: (v[0] * .5 + .5) * w, y: (-v[1] * .5 + .5) * h, loud: false, size: clamp(1.25 - d / far, .62, 1), ...more })
    }
    for (const p of people) {
      const mood = this.town.people[p.id]!
      if (t < mood[1] + .15 || t > mood[2]) continue
      const text = says(p, mood), seen = this.view.crowd.seen[p.id]
      if (text && seen) put('p' + p.id, text, seen.head[0], seen.head[1] + .5, seen.head[2], { loud: mood[3] === 'hit' || mood[3] === 'rob' || mood[3] === 'scare' })
    }
    for (const s of this.town.seats) {
      const mine = s.id === this.me && !this.o.tv, g = this.ghosts.get(s.id), at = mine ? this.f : g?.shown
      if (!at || s.away) continue
      if (g?.call && g.call.until > t) put('c' + s.id, g.call.text, at.x, at.y + .75, at.z, { bird: true, loud: true })
      else if (!mine) put('n' + s.id, s.name, at.x, at.y + .7, at.z, { name: true })
    }
    // The nearest ones, and never a wall of text
    this.o.bubbles(list.sort((a, b) => b.size - a.size).slice(0, 9))
  }
  private tellHud(t: number) {
    const { f, town, saved } = this, it = this.carried(), nest = saved.nest, job = JOBS[town.job % JOBS.length]!, belly = Math.floor(this.belly)
    const hud: Hud = {
      belly, ink: this.ink, carries: it?.kind, act: this.act?.text, tip: this.brief(this.tip(t), t), place: placeName(f.x, f.z), speed: Math.round(f.v * 3.6), high: Math.max(0, Math.round(f.y)), mode: f.mode, warm: f.warm > .3,
      job: { name: job.name, what: job.what, n: job.n, done: town.done, rest: town.rest > t },
      nest: !nest ? undefined : nest.twigs < TWIGS ? `Nest: ${nest.twigs} of ${TWIGS} twigs` : nest.egg !== undefined ? `Keep the egg warm: ${Math.min(99, Math.round(this.warmed / WARM_FOR * 100))}%` : nest.chick ? nest.chick.fed < MEALS ? `${nest.chick.name} is hungry: ${nest.chick.fed} of ${MEALS}` : `${nest.chick.name} is about to jump` : undefined,
      birds: town.seats.filter(s => !s.bot && !s.away).length
    }
    const now = JSON.stringify(hud)
    if (now === this.before) return
    this.before = now
    this.o.hud(hud)
  }
  /** Said for a while, and then it leaves you alone */
  private brief(tip: string | undefined, t: number) {
    if (tip !== this.told.tip) this.told = { tip, at: t }
    return this.f.mode === 'air' && t - this.told.at > 11 ? undefined : tip
  }
  private told: { tip?: string; at: number } = { at: 0 }
  /** One thing at a time, and only while you need it */
  private tip(t: number): string | undefined {
    const { f, o, tips, saved } = this, say = (keys: string, touch: string) => o.touch ? touch : keys
    if (this.heavy > t - .4) return 'Too heavy for you. Somebody bigger could carry it.'
    if (saved.knows) return f.wet > .5 && f.mode === 'water' ? say('Space, and keep going', 'Flap, and keep going') : undefined
    if (f.mode !== 'air' && tips.flap < 2) return say('Press Space to jump', 'Tap Flap to jump')
    if (f.mode === 'air') {
      if (tips.dive < 1.4) {
        if (this.keys.up || this.keys.down || this.keys.left || this.keys.right || this.keys.stick || this.look.held) tips.dive += .16
        return say('W dives, S climbs, A and D turn. Or click and use the mouse.', `Left thumb steers: ${saved.flip ? 'down dives, up climbs' : 'up dives, down climbs'}.`)
      }
      if (tips.flap < 14) return say('Hold Space to flap. Let go to glide.', 'Hold Flap to climb. Let go to glide.')
      if (tips.poop < 99) return say('The white ring shows where it lands. Press F over somebody’s head.', 'The white ring shows where it lands. Tap Drop over somebody’s head.')
      if (tips.land < 2) return say('Hold S near a yellow ring to land on it.', saved.flip ? 'Near a yellow ring? Push up to land.' : 'Near a yellow ring? Pull down to land.')
    }
    if (tips.poop >= 99 && tips.land > 1) {
      saved.knows = true
      keep(saved)
    }
    return tips.poop < 99 || f.mode === 'air' ? undefined : say('Your list is under Tab.', 'Your list is at the top.')
  }

  size(w: number, h: number, ratio: number) {
    this.view.size(w, h, ratio)
  }
  dispose() {
    keep(this.saved)
    this.view.dispose()
  }
}
const pickOne = (list: string[], t: number) => list[Math.floor(Math.abs(Math.sin(t * 77.7)) * 9973) % list.length]!
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
function project(camera: PerspectiveCamera, x: number, y: number, z: number): [number, number, number] {
  const e = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements, X = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, Y = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, Z = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!
  if (Z > -.1) return [0, 0, 9]
  return [p[0]! * X / -Z, p[5]! * Y / -Z, .5]
}
