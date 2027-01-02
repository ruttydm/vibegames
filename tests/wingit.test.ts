import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { BIRDS, bird, type Bird } from '../app/games/wingit/birds'
import { freshTown, HOMES, readNest, SEATS, tell, Town } from '../app/games/wingit/engine'
import { FASTEST, fly, hatch, roll, sit, type Deed, type Flyer, type Wishes } from '../app/games/wingit/flight'
import { Locals, wingOf } from '../app/games/wingit/flock'
import { carAt, cars, catAt, cats, people, whereIs } from '../app/games/wingit/folk'
import { EDGE, floor, perches, PLACES, solidAt } from '../app/games/wingit/land'
import { dice } from '../app/games/wingit/maths'
import type { FromTown, News, Spot, TownState, Wing } from '../app/games/wingit/room'
import { DEEDS, isKind, JOBS, MEALS, TWIGS, WARES } from '../app/games/wingit/rules'
import { blank, open } from '../app/games/wingit/save'

const STEP = 1 / 60
/** Somewhere high with nothing in the way */
const aloft = (b: Bird, y = 60): Flyer => Object.assign(hatch(60, y, 180, 0), { mode: 'air' as const, v: b.cruise })
function go(f: Flyer, b: Bird, seconds: number, wish: Partial<Wishes> | ((f: Flyer) => Partial<Wishes>), each: (f: Flyer) => void = () => {}) {
  const deeds: Deed[] = []
  for (let s = 0; s < seconds; s += STEP) {
    fly(f, b, { turn: 0, lean: 0, flap: false, ...(typeof wish === 'function' ? wish(f) : wish) }, STEP, 40 + s, deed => void deeds.push(deed))
    each(f)
  }
  return deeds
}

describe('wings', () => {
  for (const b of BIRDS) {
    test(`a ${b.id} climbs when it flaps and glides a long way when it doesn't`, () => {
      const up = aloft(b), down = aloft(b)
      go(up, b, 5, { flap: true })
      go(down, b, 5, {})
      expect(up.y).toBeGreaterThan(65)
      expect(down.mode).toBe('air')
      // Five metres forward for a metre down, at least
      expect(Math.hypot(down.x - 60, down.z - 180)).toBeGreaterThan((60 - down.y) * 5)
    })
    test(`a ${b.id} gets speed from a dive, height back for it, and never hits the ground`, () => {
      // Out over the sea, so there is no house at the end of it
      const f = Object.assign(aloft(b, 110), { h: Math.PI })
      let low = 999, fast = 0
      const deeds: Deed[] = [], look = (f: Flyer) => {
        low = Math.min(low, f.y - floor(f.x, f.z, f.y).y)
        fast = Math.max(fast, f.v)
      }
      for (let s = 0; s < 12 && low > 3; s += STEP) deeds.push(...go(f, b, STEP, { lean: 1 }, look))
      deeds.push(...go(f, b, .6, { lean: 1 }, look))
      expect(deeds).toEqual([])
      expect(fast).toBeGreaterThan(b.cruise * 1.5)
      expect(fast).toBeLessThanOrEqual(FASTEST)
      expect(low).toBeGreaterThan(0)
      const from = f.y
      let top = 0
      go(f, b, 3, { lean: -1 }, f => void (top = Math.max(top, f.y)))
      expect(top).toBeGreaterThan(from + 8)
    })
    test(`a ${b.id} takes off from a wire and lands on one`, () => {
      const wire = perches.find(p => p.kind === 'wire')!, f = hatch()
      sit(f, wire)
      expect(go(f, b, .5, { flap: true })).toContain('leap')
      expect(f.mode).toBe('air')
      // Come in slowly, leaning back
      Object.assign(f, { x: wire.x, y: wire.y + 1.5, z: wire.z + 7, h: 0, v: b.slow, g: 0, w: 0, shy: 0 })
      expect(go(f, b, 3, { lean: -.7 })).toContain('perch')
      expect(f.mode).toBe('perch')
    })
  }
  test('a wall makes you dizzy for a moment and then you fly on', () => {
    const b = bird('swift'), f = aloft(b, 20), tower = { x: -35, z: -32 }
    Object.assign(f, { x: tower.x, z: tower.z + 24, y: 22, v: 20, h: 0 })
    expect(go(f, b, 2, {})).toContain('bonk')
    go(f, b, 3, { flap: true })
    expect(f.mode).toBe('air')
  })
  test('the wind turns you round before the edge of the world', () => {
    const b = bird('swift'), f = aloft(b)
    go(f, b, 90, f => ({ flap: f.y < 60 }), f => expect(Math.hypot(f.x, f.z)).toBeLessThan(EDGE + 61))
  })
  test('a roll is a roll, and only one at a time', () => {
    const f = aloft(bird('pigeon'))
    roll(f, 1)
    const on = f.roll
    roll(f, -1)
    expect(f.roll).toBe(on)
    go(f, bird('pigeon'), 1, {})
    expect(f.roll).toBe(0)
  })
  test('it flies the same at any frame rate, near enough', () => {
    const b = bird('gull'), ends = [1 / 30, 1 / 144].map((dt) => {
      const f = aloft(b)
      for (let s = 0; s < 4; s += dt) fly(f, b, { turn: .6, lean: s < 2 ? .5 : -.4, flap: false }, dt, 40 + s)
      return f
    })
    expect(Math.hypot(ends[0]!.x - ends[1]!.x, ends[0]!.y - ends[1]!.y, ends[0]!.z - ends[1]!.z)).toBeLessThan(3)
  })
})

describe('the town', () => {
  test('everybody walks on something, and nobody through a wall', () => {
    for (const p of people) for (let t = 0; t < 900; t += 7.3) {
      const at = whereIs(p, freshTown().people[p.id]!, t), on = floor(at.x, at.z, at.y + .6)
      expect([p.who, t, on.wet ?? false, Math.abs(on.y - at.y) < .6]).toEqual([p.who, t, false, true])
      expect([p.who, t, !!solidAt(at.x, at.y + 1, at.z, 0)]).toEqual([p.who, t, false])
    }
  })
  test('cars stay on the road and out of each other', () => {
    const calm = freshTown().loops
    for (let t = 0; t < 300; t += 1.7) for (const a of cars) {
      const at = carAt(a, calm[a.loop]!, t)
      expect([a.id, t, !!solidAt(at.x, .8, at.z, .2)]).toEqual([a.id, t, false])
      for (const c of cars) if (c.id > a.id && c.loop === a.loop) {
        const other = carAt(c, calm[c.loop]!, t)
        expect(Math.hypot(other.x - at.x, other.z - at.z)).toBeGreaterThan((a.long + c.long) / 2)
      }
    }
  })
  test('everything lies where a bird can get at it', () => {
    for (const it of HOMES) expect([it.id, it.kind, !!solidAt(it.x, it.y + .5, it.z, 0)]).toEqual([it.id, it.kind, false])
    for (const c of cats) expect(Number.isFinite(catAt(c, freshTown().cats[c.id]!, 12).x)).toBe(true)
  })
  test('the list and the jobs say what they mean', () => {
    expect(new Set(DEEDS.map(({ id }) => id)).size).toBe(DEEDS.length)
    for (const { name, what } of [...DEEDS, ...JOBS]) expect(name && what).toBeTruthy()
    for (const p of people) for (const kind of [p.hat, p.holds]) if (kind) expect(isKind(kind)).toBe(true)
    expect(PLACES.length).toBeGreaterThanOrEqual(DEEDS.find(({ id }) => id === 'tour')!.n!)
    // Every bird comes along before the list is full
    for (const b of BIRDS) expect(b.from).toBeLessThan(DEEDS.length)
    expect(open(0)).toContain(blank().bird)
    expect(open(DEEDS.length)).toHaveLength(BIRDS.length)
  })
})

/** A town with a second one that only hears the news, as a screen does */
function pair() {
  const screen = freshTown(), news: News[] = []
  const town = new Town((item, t) => {
    news.push(structuredClone(item))
    tell(screen, structuredClone(item), t)
  }, dice(5))
  const land = (x: number, y: number, z: number): Wing => wingOf(Object.assign(hatch(x, y, z), { mode: 'ground' as const }))
  const put = (id: number, x: number, y: number, z: number) => {
    town.seat(id)!.wing = land(x, y, z)
    const mine = screen.seats.find(s => s.id === id)
    if (mine) mine.wing = land(x, y, z)
  }
  town.enter({ id: 1, name: 'Ann', bird: 'goose', wing: land(0, 0, 0), at: 0 }, 0)
  return { town, screen, news, land, put, me: () => town.seat(1)! }
}

describe('a town trusts nobody', () => {
  test('nobody is faster than a bird, or anywhere that isn\'t there', () => {
    const { town, land, me } = pair()
    town.hear(1, { at: land(3, 0, 0) }, 0)
    expect(me().wing[0]).toBe(3)
    town.hear(1, { at: land(200, 0, 0) }, .1)
    town.hear(1, { at: land(3, 400, 0) }, 90)
    town.hear(1, { at: land(9999, 0, 0) }, 90)
    for (const bad of [[1, 2], 'north', null, Array(13).fill(NaN), Array(13).fill('1'), land(4, 0, 0).map((v, i) => i === 7 ? 99 : v)]) town.hear(1, { at: bad as never }, 90)
    expect(me().wing[0]).toBe(3)
    town.hear(1, { at: land(40, 0, 0) }, 91)
    expect(me().wing[0]).toBe(40)
  })
  test('nonsense changes nothing', () => {
    const { town, news } = pair(), before = JSON.stringify(town.state), n = news.length
    for (const bad of [{}, { take: 'all' }, { take: 1e9 }, { snatch: -1, worn: true }, { snatch: {} }, { let: true }, { eat: true }, { bird: 'dragon' }, { nest: 'palace', at: [0, 0, 0] }, { nest: 'egg', at: 'here' }, { cat: 77 }, { poop: [0, 0], v: [0, 0, 0] }, { poop: [300, 5, 0], v: [0, 0, 0] }, { poop: [0, 5, 0], v: [900, 0, 0] }, { __proto__: null, at: 5 }, [], null, 7]) town.hear(1, bad as never, 1)
    town.hear(99, { call: 1 }, 1)
    expect(news).toHaveLength(n)
    expect(JSON.stringify(town.state)).toBe(before)
  })
  test('a beak has to be near, empty and strong enough', () => {
    const { town, put, me } = pair(), [twig, gnome] = (['twig', 'gnome'] as const).map(kind => HOMES.find(it => it.kind === kind)!)
    put(1, twig!.x + 30, twig!.y, twig!.z)
    town.hear(1, { take: twig!.id }, 1)
    expect(me().carries).toBeUndefined()
    put(1, twig!.x, twig!.y, twig!.z)
    town.hear(1, { take: twig!.id }, 1)
    expect(me().carries).toBe(twig!.id)
    put(1, gnome!.x, gnome!.y, gnome!.z)
    town.hear(1, { take: gnome!.id }, 2)
    expect(me().carries).toBe(twig!.id)
    town.hear(1, { let: true }, 2)
    town.hear(1, { bird: 'sparrow' }, 3)
    town.hear(1, { take: gnome!.id }, 3)
    expect(me().carries).toBeUndefined()
  })
  test('there is an end to what one belly holds', () => {
    const { town, news, put } = pair()
    put(1, 60, 20, 180)
    for (let i = 0; i < 40; i++) town.hear(1, { poop: [60, 20, 180], v: [0, 0, 0], t: 1, ink: '<script>' }, 1)
    const all = news.filter(n => n.what === 'poop')
    expect(all).toHaveLength(8)
    for (const one of all) expect(one.ink).toMatch(/^#[0-9a-f]{6}$/)
  })
  test('a nest from somebody\'s browser is a nest or nothing', () => {
    for (const bad of [undefined, null, 5, {}, { at: [1, 2] }, { at: [9999, 0, 0] }, { at: [NaN, 0, 0] }]) expect(readNest(bad)).toBeUndefined()
    const it = readNest({ at: [1, 2, 3], twigs: 1e9, egg: 7, chick: { name: 'Something rude', trait: 4, fed: 0 }, extra: ['gnome', 'tank', 4], flown: -5, more: 'text' })!
    expect(it).toMatchObject({ twigs: TWIGS, egg: 1, extra: ['gnome'], flown: 0 })
    expect(it.chick).toBeUndefined()
    expect(JSON.stringify(it)).not.toMatch(/rude|text/)
  })
})

describe('what birds do', () => {
  test('what falls on somebody, hits them, and they mind for a while', () => {
    const { town, news, put } = pair(), p = people.find(p => !p.way && p.y === undefined) ?? people[0]!, t = 50, at = whereIs(p, town.state.people[p.id]!, t), from: Spot = [at.x, at.y + 9, at.z]
    put(1, ...from)
    town.hear(1, { poop: from, v: [0, 0, 0], t, ink: '#fdfaf0' }, t)
    const poop = news.find(n => n.what === 'poop')
    expect(poop).toMatchObject({ hit: 'person', id: p.id })
    expect(town.state.people[p.id]![3]).toBe('hit')
    expect(town.state.splats).toHaveLength(1)
  })
  test('twigs make a nest, a nest an egg, an egg a chick, and the chick flies off', () => {
    const { town, put, me } = pair(), home: Spot = [0, 12, 0]
    let t = 10
    const fetch = (kind: (typeof HOMES)[number]['kind'] | 'food') => {
      const it = town.state.things.find(it => !it.gone && it.by === undefined && (kind === 'food' ? WARES[it.kind].food : it.kind === kind))!
      put(1, it.x, it.y, it.z)
      town.hear(1, { take: it.id }, t += 2)
      put(1, ...home)
    }
    const nest = (what: 'twig' | 'egg' | 'hatch' | 'feed' | 'fly') => town.hear(1, { nest: what, at: home }, t += 2)
    nest('egg')
    expect(me().nest).toBeUndefined()
    for (let i = 0; i < TWIGS; i++) {
      fetch('twig')
      nest('twig')
    }
    expect(me().nest!.twigs).toBe(TWIGS)
    nest('hatch')
    nest('egg')
    expect(me().nest!.egg).toBe(0)
    nest('hatch')
    expect(me().nest!.chick).toBeUndefined()
    t += 10
    nest('hatch')
    nest('fly')
    for (let i = 0; i < MEALS; i++) {
      expect(me().nest).toMatchObject({ flown: 0, chick: { fed: i } })
      fetch('food')
      nest('feed')
    }
    nest('fly')
    expect(me().nest).toMatchObject({ flown: 1, twigs: TWIGS })
    expect(me().nest!.chick).toBeUndefined()
  })
  test('a screen that only hears the news ends up with the same town', () => {
    const { town, screen } = pair(), roll = dice(11), locals = new Locals(town, dice(3))
    locals.fill(6, 0)
    const quiet = (s: TownState) => ({ ...s, seats: s.seats.map(({ wing, at, ...rest }) => rest) })
    for (let i = 0, t = 0; i < 24000; i++) {
      t += .05
      locals.live(.05, t)
      if (i % 5 === 0) town.tick(t, .25)
      if (i % 40 === 0) {
        const me = town.seat(1)!, it = town.state.things[Math.floor(roll() * town.state.things.length)]!, p = people[Math.floor(roll() * people.length)]!, at = whereIs(p, town.state.people[p.id]!, t)
        const spot: Spot = roll() < .5 ? [it.x, it.y, it.z] : [at.x, at.y + 2, at.z]
        me.wing = wingOf(Object.assign(hatch(...spot), { mode: 'air' as const, v: 8 }))
        for (const m of [{ take: it.id }, { snatch: p.id, worn: roll() < .5 }, { poop: [spot[0], spot[1] + 4, spot[2]] as Spot, v: [0, 0, 0] as Spot, t, ink: '#fdfaf0' }, { call: 1 }, { let: true as const }]) if (roll() < .5) town.hear(1, m, t)
      }
    }
    expect(JSON.parse(JSON.stringify(quiet(screen)))).toEqual(JSON.parse(JSON.stringify(quiet(town.state))))
    // And the town didn't fill up with lost hats
    expect(town.state.things.length).toBeLessThan(HOMES.length + 20)
  })
  test('the locals fly for half an hour without getting stuck', () => {
    const town = new Town(() => {}, dice(8)), locals = new Locals(town, dice(21)), seen = new Map<number, Set<string>>()
    locals.fill(6, 0)
    for (let t = 0; t < 1800; t += .05) {
      locals.live(.05, t)
      if (Math.round(t * 20) % 1200 === 0) for (const { id, wing } of town.state.seats) {
        expect(wing.every(Number.isFinite)).toBe(true)
        seen.set(id, (seen.get(id) ?? new Set()).add(wing.slice(0, 3).map(Math.round).join()))
      }
    }
    for (const spots of seen.values()) expect(spots.size).toBeGreaterThan(12)
    locals.fill(2, 1800)
    expect(town.state.seats).toHaveLength(2)
  })
})

describe('the room', () => {
  let route: { message: (peer: unknown, message: { text: () => string }) => void; close: (peer: unknown) => void }
  beforeAll(async () => {
    Object.assign(globalThis, { defineWebSocketHandler: (handler: unknown) => handler })
    Object.assign(globalThis, await import('../server/utils/roomCode'))
    route = (await import('../server/routes/wing')).default as never
  })
  const everybody: Somebody[] = []
  afterAll(() => everybody.forEach(one => one.say({ bye: true }).go()))
  type Heard = Partial<Extract<FromTown, { hello: unknown }> & { error: string; news: News[] }>
  class Somebody {
    heard: Heard[] = []
    private peer = { send: (text: string) => void this.heard.push(JSON.parse(text)) }
    constructor() {
      everybody.push(this)
    }
    say(message: object) {
      route.message(this.peer, { text: () => JSON.stringify(message) })
      return this
    }
    go() {
      route.close(this.peer)
    }
    get hello() {
      return this.heard.findLast(({ hello }) => hello)!.hello!
    }
  }
  const real = (one: Somebody) => one.hello.town.seats.filter(({ bot }) => !bot)

  test('somebody looks first, then flies, and a friend with the code does too', () => {
    const ann = new Somebody().say({ create: true })
    expect(ann.hello).toMatchObject({ you: 0, key: '', open: false })
    expect(real(ann)).toHaveLength(0)
    expect(ann.hello.town.seats.length).toBeGreaterThan(2)
    ann.say({ fly: 'gull', name: 'Ann' })
    const bob = new Somebody().say({ join: ann.hello.code, fly: 'dragon', name: 'Bob' })
    expect(real(bob)).toMatchObject([{ name: 'Ann', bird: 'gull' }, { name: 'Bob', bird: 'pigeon' }])
    expect(new Somebody().say({ join: 'WING-0000' }).heard).toEqual([{ error: 'missing' }])
  })
  test('whoever drops out gets their own bird back, and nobody else does', () => {
    const ann = new Somebody().say({ create: true, fly: 'goose', name: 'Ann' }), { code, key, you } = ann.hello
    const bob = new Somebody().say({ join: code, fly: 'gull', name: 'Bob' })
    expect(JSON.stringify(bob.heard)).not.toContain(key)
    ann.go()
    expect(real(new Somebody().say({ join: code }))[0]).toMatchObject({ name: 'Ann', away: true })
    expect(new Somebody().say({ join: code, fly: 'gull', name: 'Ann', key: 'guess' }).hello.you).not.toBe(you)
    const back = new Somebody().say({ join: code, fly: 'sparrow', key })
    expect(back.hello.you).toBe(you)
    expect(real(back)[0]).toMatchObject({ name: 'Ann', bird: 'goose', away: false })
  })
  test('a full town has room to look but not to fly', () => {
    const first = new Somebody().say({ create: true, fly: 'gull', name: 'A' }), { code } = first.hello
    for (let i = 1; i < SEATS; i++) expect(new Somebody().say({ join: code, fly: 'gull', name: `B${i}` }).hello.you).toBeGreaterThan(0)
    const late = new Somebody().say({ join: code })
    expect(late.hello.you).toBe(0)
    late.say({ fly: 'gull', name: 'Late' })
    expect(late.heard.at(-1)).toEqual({ error: 'full' })
  })
  test('strangers never see the worst names', () => {
    const one = new Somebody().say({ join: 'PUBLIC', fly: 'gull', name: 'Hitler' })
    expect(one.hello.open).toBe(true)
    expect(real(one).at(-1)!.name).toBe('Player')
    // And a town where strangers are is never somebody's private one
    const two = new Somebody().say({ create: true })
    expect(two.hello.code).not.toBe(one.hello.code)
    expect(two.hello.open).toBe(false)
  })
})
