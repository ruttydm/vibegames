/**
 * One town: who is in it, what lies where and how everybody feels about it. The server runs one for each room, and a browser runs one
 * for whoever plays alone. Everything that happens is a piece of news; `tell` is the only thing that changes a town, here and on every screen.
 * It trusts nobody: a bird can't be faster than a bird, and a beak has to be near what it takes.
 */
import { bird, isBird, type BirdId } from './birds'
import { FASTEST } from './flight'
import { away, CAKE, calm, carAt, cars, catAt, cats, feels, LOOPS, people, upset, whereIs, type Where } from './folk'
import { BANDSTAND, EDGE, floor, ground, props, SEA, trees } from './land'
import { clamp, dice } from './maths'
import { MODES, type Hit, type Nest, type News, type Seat, type Spot, type Thing, type ToTown, type TownState, type Wing } from './room'
import { CALL_EVERY, CHICKS, isKind, JOBS, MEALS, TRAITS, TRUST, TWIGS, WARES, type Kind } from './rules'

export const SEATS = 12
/** A fall, for everything that leaves a beak or a bird */
const PULL = 9.8
export const fallen = (from: Spot, v: Spot, s: number): Spot => [from[0] + v[0] * s, from[1] + v[1] * s - PULL / 2 * s * s, from[2] + v[2] * s]
/** The statue on the square, from its boots to its hat */
export const STATUE = { x: -35, z: -12, r: 1.15, y0: 2.8, y1: 8 }
const HATS: Kind[] = ['tophat', 'cap', 'sunhat', 'helmet', 'wig'], WASH: Kind[] = ['pants', 'sock', 'shirt']

/** Where things lie when nobody has touched them */
function spread(): Thing[] {
  const things: Thing[] = [], roll = dice(99)
  const put = (kind: Kind, x: number, z: number, y?: number, hung?: boolean) => void things.push({ id: things.length + 1, kind, x, y: y ?? floor(x, z, ground(x, z) + 2).y, z, hung })
  // Twigs under the trees of the park, around town and up the hill
  for (const t of trees.filter(({ x, z }) => x < -70 && x > -140 && z > -100 && z < 10)) if (roll() < .75) put('twig', t.x + roll(-2.4, 2.4), t.z + roll(1.2, 2.6))
  for (const [x, z] of [[92, -82], [124, -58], [-48, -66], [150, 276], [184, 292], [-20, -230], [-88, -240], [186, -100], [-160, -20]] as const) put('twig', x, z)
  // Washing
  for (const p of props.filter(p => p.kind === 'line')) for (const k of [-.34, -.02, .3]) put(WASH[things.length % 3]!, p.x + Math.cos(p.a) * p.s! * k, p.z - Math.sin(p.a) * p.s! * k, p.y + 1.62, true)
  for (const p of props.filter(p => p.kind === 'gnome')) put('gnome', p.x, p.z)
  for (const [x, z] of [[78, 30], [78, 40], [79, 58], [133, 30]] as const) put('cone', x, z)
  put('ball', 105, -9.5)
  // What glitters
  for (const [kind, x, z, y] of [['key', -47, -6], ['coin', -52, -12.4, .72], ['coin', -50.6, -15, .72], ['ring', -72, 84.2], ['spoon', -58.6, 2.6, .95], ['key', 40, 84], ['coin', -36, 120, 0], ['spoon', 47, 35], ['ring', 24, 128, 0], ['coin', 121, 48, 14.9]] as const) put(kind, x, z, y)
  for (const [x, z] of [[10, -38.6], [64, 9], [-64, 22]] as const) put('letter', x, z)
  for (let i = 0; i < 6; i++) put('flower', -112 + Math.cos(i) * 7.2, -12 + Math.sin(i) * 7.2)
  // Food: in and next to the bins, on the market, in the park, by the sea
  const bins = props.filter(p => p.kind === 'bin')
  bins.forEach((p, i) => put((['crust', 'apple', 'beans', 'chips'] as Kind[])[i % 4]!, p.x + (i % 2 ? .1 : .9), p.z + .1, i % 2 ? p.y + 1.02 : p.y))
  for (const [i, kind] of (['grapes', 'apple', 'berries', 'grapes', 'croissant', 'fish'] as Kind[]).entries()) put(kind, -24 + (i % 3) * 6.2 + 1, i < 3 ? -6 : 1.5, 1.3)
  for (const [x, z] of [[-90, -74], [-120, -66], [-98, -6], [-118, -30], [-84, -24], [100, -62], [112, -78], [128, -62], [108, -4]] as const) put('worm', x, z)
  for (const [x, z] of [[-127, -72], [-80, -66], [-108, -94], [-90, 35.5], [-120, 44]] as const) put('berries', x, z)
  for (const [x, z] of [[-112, -43.4], [-110.6, -43], [-113.4, -42.8], [-111.4, -42]] as const) put('crust', x, z)
  for (const [x, z, y] of [[62, 98, 0], [58.6, 99, 0], [27.4, 149, 0], [110, 172, 0], [28, 67.5, 0], [44, 67.5, 0]] as const) put('fish', x, z, y)
  for (const [x, z] of [[-90, 98], [-64, 96], [-118, 101], [-24, 97]] as const) put('chips', x, z)
  for (let i = 0; i < 5; i++) put('cake', CAKE.x + Math.cos(i * 1.256) * .42, CAKE.z + Math.sin(i * 1.256) * .42, 1.35 + (i % 2) * .32)
  return things
}
export const HOMES: readonly Thing[] = spread()
export const freshTown = (): TownState => ({
  seats: [], things: HOMES.map(t => ({ ...t })), people: people.map(calm), cats: cats.map(calm), loops: LOOPS.map(calm), brollies: people.map(() => 0),
  hands: people.map(() => 0), heads: people.map(() => 0), splats: [], job: 0, done: 0, rest: 0
})
const MOST_SPLATS = 90

/** The only way anything changes. The screens do exactly the same with it. */
export function tell(s: TownState, n: News, t: number) {
  const seat = (id: number) => s.seats.find(b => b.id === id), thing = (id: number) => s.things.find(x => x.id === id)
  switch (n.what) {
    case 'in':
      s.seats = [...s.seats.filter(b => b.id !== n.seat.id), { ...n.seat }]
      break
    case 'out':
      s.seats = s.seats.filter(b => b.id !== n.id)
      break
    case 'away':
      seat(n.id)!.away = n.on
      break
    case 'bird': {
      const it = seat(n.id)
      if (it) it.bird = n.bird
      break
    }
    case 'poop': {
      if (n.hit === 'bird') {
        const it = seat(n.id!)
        if (it) it.mess = [n.ink, n.t1 + 40]
      }
      if (n.hit !== 'nothing' && n.hit !== 'water' && n.hit !== 'bird' && n.hit !== 'cat' && n.hit !== 'brolly') s.splats.push({ x: n.to[0], y: n.to[1], z: n.to[2], ink: n.ink, on: n.hit === 'person' || n.hit === 'car' || n.hit === 'statue' ? [n.hit, n.id ?? 0] : undefined, until: n.t1 + (n.hit === 'person' ? 75 : n.hit === 'statue' ? 400 : 200) })
      if (s.splats.length > MOST_SPLATS) s.splats = s.splats.filter(p => p.until > t).slice(-MOST_SPLATS)
      break
    }
    case 'person':
      s.people[n.id] = n.mood
      break
    case 'cat':
      s.cats[n.id] = n.mood
      break
    case 'loop':
      s.loops[n.id] = n.mood
      break
    case 'brolly':
      s.brollies[n.id] = n.until
      break
    case 'take': {
      const it = thing(n.thing), by = seat(n.by)
      if (it) Object.assign(it, { by: n.by, hung: undefined })
      if (by) by.carries = n.thing
      break
    }
    case 'snatch': {
      s.things.push({ ...n.thing, by: n.by })
      const by = seat(n.by)
      if (by) by.carries = n.thing.id;
      (n.worn ? s.heads : s.hands)[n.person] = n.until
      break
    }
    case 'let': {
      const it = thing(n.thing), by = seat(n.by)
      if (it) Object.assign(it, { by: undefined, x: n.to[0], y: n.to[1], z: n.to[2], moved: true, gone: n.sunk ? n.t1 + 12 : undefined })
      if (by?.carries === n.thing) by.carries = undefined
      break
    }
    case 'eat': {
      const it = thing(n.thing), by = seat(n.by)
      if (it) Object.assign(it, { by: undefined, gone: n.until })
      if (by?.carries === n.thing) by.carries = undefined
      break
    }
    case 'back': {
      const i = s.things.findIndex(x => x.id === n.thing.id)
      if (i < 0) s.things.push({ ...n.thing })
      else s.things[i] = { ...n.thing }
      break
    }
    case 'lost':
      for (const b of s.seats) if (b.carries === n.thing) b.carries = undefined
      s.things = s.things.filter(x => x.id !== n.thing)
      break
    case 'nest': {
      const it = seat(n.by)
      if (it) it.nest = n.nest
      break
    }
    case 'job':
      s.job = n.job
      s.done = n.done
      break
    case 'jobdone':
      s.done = JOBS[n.job % JOBS.length]!.n
      s.rest = t + 14
      break
    case 'call':
  }
}

interface Keep { bucket: number; last: number; called: number; helped: boolean; nestAt: number }
const finite = (list: unknown, n: number): list is number[] => Array.isArray(list) && list.length === n && list.every(v => typeof v === 'number' && Number.isFinite(v))
const near = (a: Spot | Wing, x: number, y: number, z: number, far = TRUST) => Math.hypot(a[0] - x, a[1] - y, a[2] - z) < far
/** A nest from somebody's own browser. Only what a nest can hold. */
export function readNest(n: unknown): Nest | undefined {
  const it = n as Nest | undefined
  if (!it || !finite(it.at, 3) || Math.hypot(it.at[0], it.at[2]) > EDGE + 40) return
  const whole = (v: unknown, most: number) => typeof v === 'number' && Number.isFinite(v) ? Math.floor(clamp(v, 0, most)) : 0
  const chick = it.chick && (CHICKS as readonly string[]).includes(it.chick.name) ? { name: it.chick.name, trait: whole(it.chick.trait, TRAITS.length - 1), fed: whole(it.chick.fed, MEALS) } : undefined
  return { at: [it.at[0], it.at[1], it.at[2]], twigs: whole(it.twigs, TWIGS), egg: !chick && typeof it.egg === 'number' ? clamp(it.egg, 0, 1) : undefined, chick, extra: Array.isArray(it.extra) ? it.extra.filter(isKind).slice(0, 5) : [], flown: whole(it.flown, 999) }
}

export class Town {
  readonly state: TownState = freshTown()
  private keep = new Map<number, Keep>()
  private ids = 1000
  private later: { at: number; go: () => void }[] = []
  private hits = people.map(() => 0)
  private looked = 0
  constructor(private spread: (news: News, t: number) => void = () => {}, private chance: () => number = Math.random) {}

  private say(n: News, t: number) {
    tell(this.state, n, t)
    this.spread(n, t)
  }
  seat(id: number) {
    return this.state.seats.find(s => s.id === id)
  }
  enter(seat: Seat, t: number) {
    // A newcomer starts wherever their nest is, which may be far away
    this.keep.set(seat.id, { bucket: 8, last: t - 15, called: -9, helped: false, nestAt: -9 })
    this.say({ what: 'in', seat }, t)
  }
  leave(id: number, t: number) {
    const it = this.seat(id)
    if (!it) return
    if (it.carries !== undefined) this.let(it, t)
    this.keep.delete(id)
    this.say({ what: 'out', id }, t)
  }
  away(id: number, on: boolean, t: number) {
    const it = this.seat(id)
    if (!it || !!it.away === on) return
    if (on && it.carries !== undefined) this.let(it, t)
    this.say({ what: 'away', id, on }, t)
  }

  /** Something a bird wants. Nonsense is ignored. */
  hear(id: number, m: ToTown, t: number) {
    const b = this.seat(id), k = this.keep.get(id)
    if (!b || !k || !m || typeof m !== 'object') return
    if ('at' in m && !('nest' in m)) return this.move(b, k, m.at, t)
    if ('poop' in m) return this.poop(b, k, m, t)
    if ('take' in m) return this.take(b, m.take, t)
    if ('snatch' in m) return this.snatch(b, m.snatch, m.worn === true, t)
    if ('let' in m) return b.carries !== undefined ? this.let(b, t) : undefined
    if ('eat' in m) return this.eat(b, t)
    if ('call' in m) return this.call(b, k, m.call, t)
    if ('bird' in m) return isBird(m.bird) && m.bird !== b.bird ? this.turn(b, m.bird, t) : undefined
    if ('nest' in m) return this.nest(b, k, m.nest, m.at, t)
    if ('cat' in m) return this.cat(b, m.cat, t)
  }

  /** Where it says it is. It may be late, but it can't have been faster than a bird. */
  move(b: Seat, k: Keep, w: unknown, t: number) {
    if (!finite(w, 13) || !MODES[w[7]!]) return
    const far = Math.hypot(w[0]! - b.wing[0], w[1]! - b.wing[1], w[2]! - b.wing[2])
    if (far > (t - k.last) * (FASTEST + 12) + 9 || Math.hypot(w[0]!, w[2]!) > EDGE + 90 || w[1]! < SEA - 2 || w[1]! > 275) return
    k.last = t
    b.wing = w.map(v => Math.round(v * 1000) / 1000) as unknown as Wing
    b.at = t
  }
  private turn(b: Seat, to: BirdId, t: number) {
    const it = b.carries === undefined ? undefined : this.thing(b.carries)
    if (it && WARES[it.kind].weight > bird(to).strong * 1.6) this.let(b, t)
    this.say({ what: 'bird', id: b.id, bird: to }, t)
  }
  private thing(id: number) {
    return this.state.things.find(x => x.id === id)
  }

  /** What falls where, and on whom. All of it is known the moment it leaves the bird, since everybody's way is. */
  private poop(b: Seat, k: Keep, m: { poop: unknown; v: unknown; t: unknown; ink: unknown }, t: number) {
    const { poop: from, v } = m
    if (!finite(from, 3) || !finite(v, 3) || Math.hypot(...v) > FASTEST + 20 || !near(b.wing, from[0]!, from[1]!, from[2]!, TRUST + 4)) return
    k.bucket = Math.min(8, k.bucket)
    if (k.bucket < 1) return
    k.bucket--
    const ink = typeof m.ink === 'string' && /^#[0-9a-f]{6}$/.test(m.ink) ? m.ink : '#fdfaf0', t0 = t
    const at = from as unknown as Spot, hit = this.fall(b, at, v as unknown as Spot, t0)
    this.say({ what: 'poop', by: b.id, from: at, v: hit.v, t0, t1: hit.t1, to: hit.to, hit: hit.hit, id: hit.id, ink }, t)
    const { t1, id } = hit
    if (hit.hit === 'person') {
      const p = people[id!]!, w = whereIs(p, this.state.people[id!]!, t1)
      this.mood(id!, 'hit', t1, 4.2, 1)
      this.hits[id!]!++
      if (this.hits[id!]! % 3 === 0) this.later.push({ at: t1 + 5, go: () => this.say({ what: 'brolly', id: id!, until: t1 + 95 }, t1 + 5) })
      // Whoever stands near finds it very funny
      this.crowd(w.x, w.z, 9, t1 + .5, (q, at) => q.id !== id && this.chance() < .6 && this.mood(q.id, 'laugh', t1 + .5 + at.step % .3, 2.6, 1))
    } else if (hit.hit === 'brolly') this.mood(id!, 'smug', t1, 2.6, 1)
    else if (hit.hit === 'car') this.say({ what: 'loop', id: cars[id!]!.loop, mood: upset(this.state.loops[cars[id!]!.loop]!, 'stop', t1, 3.4) }, t)
    else if (hit.hit === 'cat') this.say({ what: 'cat', id: id!, mood: upset(this.state.cats[id!]!, 'hiss', t1, 2.5) }, t)
    else if (hit.hit === 'statue') this.help('statue', b, t)
    else if (hit.hit === 'ground') this.crowd(hit.to[0], hit.to[2], 3, t1, (q, at) => !at.mind && this.chance() < .5 && this.mood(q.id, 'look', t1, 2, 1))
  }
  /** Follow it down. When it lands right beside somebody, it lands on somebody: that is what everybody came for. */
  private fall(b: Seat, from: Spot, v: Spot, t0: number, kind = true): { hit: Hit; id?: number; t1: number; to: Spot; v: Spot } {
    for (const again of [false, true]) {
      let last = from, close: { p: number; far: number; dx: number; dz: number; s: number } | undefined
      for (let s = .05; s < 9; s += .05) {
        const at = fallen(from, v, s), [x, y, z] = at, t1 = t0 + s, done = (hit: Hit, id?: number, to = at) => ({ hit, id, t1, to, v })
        if (kind) {
          if (Math.hypot(x - STATUE.x, z - STATUE.z) < STATUE.r && y > STATUE.y0 && y < STATUE.y1) return done('statue', 0)
          if (y < 4 || from[1] < 40) for (const p of people) {
            if (Math.abs((p.y ?? 0) - y) > 3 && p.y !== undefined) continue
            const w = whereIs(p, this.state.people[p.id]!, t1), d = Math.hypot(w.x - x, w.z - z), head = w.y + (w.stance === 'lie' ? .5 : w.stance === 'sit' ? 1.35 : 1.8) * p.size
            if (y > head + .1 || y < w.y) continue
            if (d < .75) return done(this.state.brollies[p.id]! > t1 ? 'brolly' : 'person', p.id)
            if (d < 1.9 && !again && (!close || d < close.far)) close = { p: p.id, far: d, dx: w.x - x, dz: w.z - z, s }
          }
          if (y < 4) for (const c of cars) {
            const w = carAt(c, this.state.loops[c.loop]!, t1), dx = x - w.x, dz = z - w.z, on = dx * Math.sin(w.h) - dz * Math.cos(w.h), side = dx * Math.cos(w.h) + dz * Math.sin(w.h)
            if (y < c.tall + .1 && Math.abs(on) < c.long / 2 + .25 && Math.abs(side) < 1.2) return done('car', c.id, [side, c.tall, -on])
          }
          for (const c of cats) {
            const w = catAt(c, this.state.cats[c.id]!, t1)
            if (y < w.y + .6 && y > w.y - .2 && Math.hypot(w.x - x, w.z - z) < .5) return done('cat', c.id)
          }
          for (const o of this.state.seats) if (o !== b && !o.away && s > .1) {
            const ahead = t1 - o.at, ox = o.wing[0] + Math.sin(o.wing[3]) * o.wing[6] * ahead, oz = o.wing[2] - Math.cos(o.wing[3]) * o.wing[6] * ahead
            if (Math.abs(y - o.wing[1]) < .7 && ahead < 1.5 && Math.hypot(x - ox, z - oz) < .9) return done('bird', o.id)
          }
        }
        const land = floor(x, z, Math.max(last[1], y))
        if (y <= land.y) {
          if (close && !again) break
          return { hit: land.wet ? 'water' : land.on ? 'roof' : 'ground', t1, to: [x, land.y, z], v }
        }
        last = at
      }
      if (!close) return { hit: 'nothing', t1: t0 + 9, to: last, v }
      v = [v[0] + close.dx / close.s, v[1], v[2] + close.dz / close.s]
    }
    return { hit: 'nothing', t1: t0 + 9, to: from, v }
  }
  private mood(id: number, what: Parameters<typeof upset>[1], t: number, long: number, side: number) {
    this.say({ what: 'person', id, mood: upset(this.state.people[id]!, what, t, long, side) }, t)
  }
  private crowd(x: number, z: number, far: number, t: number, go: (p: typeof people[number], at: Where) => unknown) {
    let n = 0
    for (const p of people) {
      const at = whereIs(p, this.state.people[p.id]!, t)
      if (Math.hypot(at.x - x, at.z - z) < far && go(p, at)) n++
    }
    return n
  }

  take(b: Seat, id: unknown, t: number) {
    const it = typeof id === 'number' ? this.thing(id) : undefined
    if (!it || it.by !== undefined || it.gone || b.carries !== undefined || WARES[it.kind].weight > bird(b.bird).strong * 1.6 || !near(b.wing, it.x, it.y, it.z)) return
    this.stales.delete(it.id)
    this.say({ what: 'take', by: b.id, thing: it.id }, t)
    // Somebody is always watching the cake
    if (it.kind === 'cake') {
      this.crowd(CAKE.x, CAKE.z, 6, t, q => this.mood(q.id, 'rob', t, 3.5, 1))
      this.help('cake', b, t)
    }
  }
  snatch(b: Seat, id: unknown, worn: boolean, t: number) {
    const p = typeof id === 'number' ? people[id] : undefined, kind = worn ? p?.hat : p?.holds, list = worn ? this.state.heads : this.state.hands
    if (!p || !kind || b.carries !== undefined || list[p.id]! > t || WARES[kind].weight > bird(b.bird).strong * 1.6) return
    const at = whereIs(p, this.state.people[p.id]!, t)
    if (!near(b.wing, at.x, at.y + 1.5, at.z)) return
    const thing: Thing = { id: ++this.ids, kind, x: at.x, y: at.y + 1.5, z: at.z, moved: true }
    this.say({ what: 'snatch', by: b.id, person: p.id, worn, thing, until: t + WARES[kind].back }, t)
    if (p.who === 'the old lady') return this.mood(p.id, 'wave', t, 3, 1)
    this.mood(p.id, 'rob', t, 4.4, -away(p, at, b.wing[0], b.wing[2]))
  }
  /** Out of the beak. It falls where the bird is. */
  let(b: Seat, t: number) {
    const it = this.thing(b.carries!)
    if (!it) return void (b.carries = undefined)
    const from: Spot = [b.wing[0], b.wing[1] - .2, b.wing[2]], fast = b.wing[7] === 0 ? b.wing[6] * .45 : .3, v: Spot = [Math.sin(b.wing[3]) * fast, 0, -Math.cos(b.wing[3]) * fast], { hit, to, t1 } = this.fall(b, from, v, t, false), sunk = hit === 'water' || hit === 'nothing'
    if (sunk) to[1] = SEA - 1
    this.say({ what: 'let', by: b.id, thing: it.id, from, to, t0: t, t1, sunk }, t)
    if (sunk) return
    if (it.kind === 'gnome' && Math.hypot(to[0] - BANDSTAND.x, to[2] - BANDSTAND.z) < 6) this.help('gnomes', b, t1)
    if (WASH.includes(it.kind) && to[1] > 8 && Math.hypot(to[0] + 35, to[2] + 33) < 18) this.help('laundry', b, t1)
    if (HATS.includes(it.kind) && Math.hypot(to[0] + 52, to[2] + 14) < 4.2) this.help('hats', b, t1)
    this.crowd(to[0], to[2], 2.4, t1, (q, at) => Math.abs(at.y - to[1]) < 2 && !at.mind && this.mood(q.id, 'what', t1, 2.4, 1))
  }
  private eat(b: Seat, t: number) {
    const it = b.carries === undefined ? undefined : this.thing(b.carries)
    if (it && WARES[it.kind].food) this.say({ what: 'eat', by: b.id, thing: it.id, until: t + WARES[it.kind].back }, t)
  }
  private call(b: Seat, k: Keep, n: unknown, t: number) {
    if (t - k.called < CALL_EVERY) return
    k.called = t
    const { noise } = bird(b.bird), [x, y, z] = b.wing, far = b.bird === 'goose' ? 20 : 5.5 * noise
    const scared = this.crowd(x, z, far, t, (p, at) => {
      if (Math.abs(at.y - y) > far * .6 || at.mind) return false
      if (p.who === 'the old lady') return void this.mood(p.id, 'wave', t, 2.4, 1)
      this.mood(p.id, 'scare', t, 3.6, away(p, at, x, z))
      return true
    })
    this.say({ what: 'call', by: b.id, n: typeof n === 'number' && n >= 0 && n < 3 ? Math.floor(n) : 0, scared }, t)
  }
  private cat(b: Seat, id: unknown, t: number) {
    const c = typeof id === 'number' ? cats[id] : undefined
    if (!c || feels(this.state.cats[c.id]!, t)) return
    const at = catAt(c, this.state.cats[c.id]!, t)
    if (near(b.wing, at.x, at.y, at.z, 12)) this.say({ what: 'cat', id: c.id, mood: upset(this.state.cats[c.id]!, 'pounce', t, 3) }, t)
  }
  /** Building, sitting and feeding. How warm an egg is, is between a bird and its own screen: nobody wins anything with it. */
  private nest(b: Seat, k: Keep, why: unknown, at: unknown, t: number) {
    if (!finite(at, 3) || !near(b.wing, at[0]!, at[1]!, at[2]!, TRUST)) return
    const own = b.nest, it = b.carries === undefined ? undefined : this.thing(b.carries), home = own && near(own.at, at[0]!, at[1]!, at[2]!, 3)
    const now = (nest: Nest, how: typeof why) => {
      k.nestAt = t
      this.say({ what: 'nest', by: b.id, nest, why: how as 'twig' }, t)
    }
    const use = () => it && this.say({ what: 'eat', by: b.id, thing: it.id, until: t + WARES[it.kind].back }, t)
    if (why === 'twig' && it?.kind === 'twig') {
      if (own && !home && (own.egg !== undefined || own.chick)) return
      if (own && home && own.twigs >= TWIGS) return
      use()
      now(own && home ? { ...own, twigs: own.twigs + 1 } : { at: [at[0]!, at[1]!, at[2]!], twigs: 1, extra: own?.extra ?? [], flown: own?.flown ?? 0 }, 'twig')
    } else if (!own || !home || own.twigs < TWIGS) return
    else if (why === 'egg' && own.egg === undefined && !own.chick && t - k.nestAt > 1) now({ ...own, egg: 0 }, 'egg')
    else if (why === 'hatch' && own.egg !== undefined && t - k.nestAt > 6) now({ ...own, egg: undefined, chick: { name: CHICKS[Math.floor(this.chance() * CHICKS.length)]!, trait: Math.floor(this.chance() * TRAITS.length), fed: 0 } }, 'hatch')
    else if (why === 'feed' && own.chick && own.chick.fed < MEALS && it && WARES[it.kind].food) {
      use()
      now({ ...own, chick: { ...own.chick, fed: own.chick.fed + 1 } }, 'feed')
    } else if (why === 'fly' && own.chick && own.chick.fed >= MEALS) now({ ...own, chick: undefined, flown: own.flown + 1 }, 'fly')
    else if (why === 'extra' && it && !WARES[it.kind].food && it.kind !== 'twig' && own.extra.length < 5) {
      use()
      now({ ...own, extra: [...own.extra, it.kind] }, 'extra')
    }
  }

  /** Somebody did their bit for the job of the day */
  private help(id: typeof JOBS[number]['id'], b: Seat, t: number) {
    const { state } = this, job = JOBS[state.job % JOBS.length]!
    if (job.id !== id || state.rest > t || state.done >= job.n) return
    const k = this.keep.get(b.id)
    if (k) k.helped = true
    if (state.done + 1 < job.n) return this.say({ what: 'job', job: state.job, done: state.done + 1, by: b.id }, t)
    this.finish(t)
  }
  private finish(t: number) {
    const by = [...this.keep].filter(([, k]) => k.helped).map(([id]) => id)
    this.say({ what: 'jobdone', job: this.state.job, by }, t)
    for (const k of this.keep.values()) k.helped = false
  }

  /** Once or more every second: what grows back, and what people notice by themselves */
  tick(t: number, dt: number) {
    const { state } = this
    for (const k of this.keep.values()) k.bucket = Math.min(8, k.bucket + dt * 1.1)
    for (const one of this.later.filter(l => l.at <= t)) one.go()
    this.later = this.later.filter(l => l.at > t)
    for (const it of state.things) {
      if (it.by !== undefined && !this.seat(it.by)) this.say({ what: 'lost', thing: it.id }, t)
      if (it.gone && it.gone <= t || (it.moved && it.by === undefined && !it.gone && this.stale(it, t))) {
        const home = HOMES.find(h => h.id === it.id)
        if (home) this.say({ what: 'back', thing: { ...home } }, t)
        else this.say({ what: 'lost', thing: it.id }, t)
      }
    }
    if (state.rest && state.rest <= t) {
      state.rest = 0
      this.say({ what: 'job', job: state.job + 1, done: 0 }, t)
    }
    if (t - this.looked < 1) return
    this.looked = t
    // People look up when a bird comes low over them, and sometimes they say hello to one that sits near
    for (const b of state.seats) {
      const [x, y, z] = b.wing, low = y - ground(x, z)
      if (b.away || low > 9 || this.chance() > .35 * bird(b.bird).noise) continue
      this.crowd(x, z, 5, t, (p, at) => !at.mind && this.chance() < .3 && this.mood(p.id, p.who === 'the old lady' || (b.wing[7] === 2 && this.chance() < .5) ? 'wave' : 'look', t, 2.2, 1))
    }
    const wire = JOBS[state.job % JOBS.length]!
    if (wire.id === 'wire' && !state.rest) {
      const sits = state.seats.filter(b => b.wing[7] === 2 && !b.away), most = sits.map(a => sits.filter(c => near(a.wing, c.wing[0], c.wing[1], c.wing[2], 9))).sort((a, c) => c.length - a.length)[0] ?? [], n = Math.min(wire.n, most.length)
      for (const b of most) {
        const k = this.keep.get(b.id)
        if (k) k.helped = true
      }
      if (n >= wire.n) this.finish(t)
      else if (n !== state.done) this.say({ what: 'job', job: state.job, done: n }, t)
    }
  }
  private stales = new Map<number, number>()
  /** Things that lie somewhere else go home after a while */
  private stale(it: Thing, t: number) {
    const key = it.id, since = this.stales.get(key)
    if (since === undefined) {
      this.stales.set(key, t)
      return false
    }
    if (t - since < 100) return false
    this.stales.delete(key)
    return true
  }
}
