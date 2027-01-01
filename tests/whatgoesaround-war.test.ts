import { describe, expect, test } from 'bun:test'
import { Orrery, type Fleet, type OrbitMine } from '../app/games/whatgoesaround/engine'
import { boostOf, HURRY, MOST, nobody, range, tankOf, type Crew } from '../app/games/whatgoesaround/rules'
import { Pilot, type Draft } from '../app/games/whatgoesaround/plan'
import { best, column } from '../app/games/whatgoesaround/trip'

const dice = (s: number) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
/** A war of people; nobody thinks for them. */
function war(names = ['Ann', 'Bo'], seed = 5) {
  const game = new Orrery('ORB-TEST', false, false, dice(seed))
  for (const name of names) game.add(name)
  game.start(1000)
  let now = 1000
  const run = (seconds: number) => {
    for (const end = now + seconds * 1000; now < end;) {
      now = Math.min(end, Math.max(now + 1, Math.ceil(game.wake())))
      game.tick(now)
    }
  }
  const home = (who: number) => game.view.worlds.find(world => world.who === who)!
  const order = (who: number, data: Record<string, unknown>) => game.command(who, who === 0, data, now)
  /** Ships out of nowhere, with full tanks */
  const gift = (who: number, key: string, crew: Partial<Crew>) => {
    const pool = game.pool(who, key), all = { ...nobody(), ...crew }
    if (pool) {
      pool.crew = { raider: pool.crew.raider + all.raider, lander: pool.crew.lander + all.lander, tug: pool.crew.tug + all.tug }
      game.secret(pool).tank.fuel = tankOf(pool.crew)
      return pool
    }
    const fleet: Fleet = { id: 9000 + game.view.fleets.length, who, crew: all, at: key, angle: 0, since: game.at }
    game.view.fleets.push(fleet)
    game.secrets.set(fleet.id, { tank: { fuel: tankOf(all) } })
    return fleet
  }
  /** The cheapest way there in the next two minutes */
  const way = (from: string, to: string, end: 'brake' | 'cross' = 'brake', quick = false, budget = 99) => best(Array.from({ length: quick ? 1 : 16 }, (_, i) => column({ from: { spot: game.world(from)! }, to: { spot: game.world(to)! }, end }, game.at + 1 + i * 8)).flat(), budget, quick)!
  return { game, run, home, order, gift, way, now: () => now }
}

describe('a war', () => {
  for (const n of [2, 3, 6]) {
    test(`${n} computers fight until one holds the system`, () => {
      const game = new Orrery('T', false, false, dice(40 + n))
      game.add('x')
      game.view.people[0]!.bot = true
      game.view.bots = n - 1
      game.start(1)
      let now = 1, most = 0
      while (game.view.phase === 'play' && game.at < 5 * 3600) {
        now = Math.max(now + 20, Math.ceil(game.wake()) + 1)
        game.tick(now)
        for (const { id } of game.view.people) most = Math.max(most, game.view.fleets.filter(({ who }) => who === id).length)
      }
      expect(game.view.phase).toBe('final')
      expect(game.view.worlds.every(({ who }) => who === null || who === game.view.winner)).toBe(true)
      expect(game.at).toBeGreaterThan(8 * 60)
      expect(most).toBeLessThanOrEqual(MOST)
      for (const { crew } of game.view.fleets) expect(Math.min(crew.raider, crew.lander, crew.tug)).toBeGreaterThanOrEqual(0)
    }, 60000)
  }

  test('a gentle captain lets a beginner settle in first', () => {
    const game = new Orrery('T', false, true, dice(3))
    game.add('Ann')
    expect(game.view.level).toBe('easy')
    game.start(1)
    const home = game.view.worlds.find(({ home }) => home === 0)!
    let now = 1
    while (game.at < 14 * 60) {
      now = Math.max(now + 20, Math.ceil(game.wake()) + 1)
      game.tick(now)
      expect(game.view.fleets.some(({ who, near }) => who !== 0 && near?.world === home.key)).toBe(false)
    }
    expect(home.who).toBe(0)
  })

  test('everybody gets a home of their own, and nobody has more than another', () => {
    const { game } = war(['A', 'B', 'C', 'D', 'E', 'F'])
    const homes = game.view.worlds.filter(({ who }) => who !== null)
    expect(new Set(homes.map(({ who }) => who)).size).toBe(6)
    expect(new Set(homes.map(({ places }) => JSON.stringify(places))).size).toBe(1)
  })

  test('the plan of a fleet stays a secret until it burns', () => {
    const { game, run, home, order, gift, way } = war()
    const from = home(0).key, to = home(1).key
    gift(0, from, { raider: 3 })
    const found = way(from, to)
    expect(order(0, { send: { from, crew: { raider: 3, lander: 0, tug: 0 }, to: { world: to }, leave: game.at + 30, arrive: game.at + 30 + found.fly * 1.2, end: 'brake' } }) || order(0, { send: { from, crew: { raider: 3, lander: 0, tug: 0 }, to: { world: to }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake' } })).toBe(true)
    const fleet = game.view.fleets.find(({ id }) => (game.mine(0) as OrbitMine).fleets[id]?.next)!
    expect(JSON.stringify(game.view)).not.toContain('"next"')
    expect(fleet.near).toBeUndefined()
    expect(game.mine(1)!.fleets[fleet.id]).toBeUndefined()
    run((game.mine(0)!.fleets[fleet.id]!.next!.leave - game.at) + 1)
    // Once it coasts, everybody can see where it goes.
    expect(game.fleet(fleet.id)!.near?.world).toBe(to)
    expect(JSON.stringify(game.view)).not.toMatch(/"(tank|course|range)"/)
  })

  test('a fleet arrives when it said, with the fuel it said', () => {
    const { game, run, home, order, gift, way } = war()
    const from = home(0).key, crew = { raider: 2, lander: 0, tug: 0 }
    gift(0, from, crew)
    const found = way(from, 'cinder'), full = range(crew, { fuel: tankOf(crew) }, 0)
    expect(order(0, { send: { from, crew, to: { world: 'cinder' }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake' } })).toBe(true)
    run(found.leave + found.fly - game.at + 2)
    const there = game.pool(0, 'cinder')!
    expect(there.crew.raider).toBe(2)
    expect(game.range(there)).toBeCloseTo(full - found.total, 1)
    // Too far for what is left
    const next = way('cinder', 'bellow')
    expect(next.total).toBeGreaterThan(game.range(there))
    expect(order(0, { send: { from: 'cinder', crew, to: { world: 'bellow' }, leave: next.leave, arrive: next.leave + next.fly, end: 'brake' } })).toBe(false)
  })

  test('orders that cannot be are refused', () => {
    const { game, home, order, way } = war()
    const from = home(0).key, other = home(1).key, found = way(from, other), send = { from, crew: { raider: 1, lander: 0, tug: 0 }, to: { world: other }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake' }
    for (const bad of [
      { send: { ...send, crew: { raider: 9, lander: 0, tug: 0 } } }, { send: { ...send, crew: { raider: -1, lander: 1, tug: 0 } } }, { send: { ...send, crew: { raider: 0.5, lander: 0, tug: 0 } } },
      { send: { ...send, from: other } }, { send: { ...send, arrive: send.leave + 5 } }, { send: { ...send, leave: NaN } }, { send: { ...send, to: { world: 'earth' } } }, { send: { ...send, to: null } }, { send: { ...send, crew: null } }
    ]) expect(order(0, bad)).toBe(false)
    game.purses.get(0)!.orders = 12
    for (const bad of [{ build: 'mine', world: other, spot: 3 }, { build: 'mine', world: from, spot: 0 }, { build: 'mine', world: from, spot: 99 }, { build: 'palace', world: from, spot: 3 }, { make: 'raider', world: other }, { learn: 'guns' }, { learn: 'toString' }, { throw: other, world: from, arrive: 200 }, { strike: 1, world: from }, {}]) expect(order(0, bad)).toBe(false)
  })

  test('nobody can flood the server with orders', () => {
    const { order, home } = war()
    const from = home(0).key
    let done = 0
    for (let i = 0; i < 40; i++) if (order(0, { hurry: i % 2 === 0 })) done++
    expect(done).toBe(12)
    expect(order(0, { build: 'mine', world: from, spot: 3 })).toBe(false)
  })

  test('a lander for every guard, and one more to raise the flag', () => {
    const { game, run, gift } = war()
    const world = game.world('cinder')!
    world.guards = 2
    gift(0, 'cinder', { lander: 2 })
    run(12)
    expect(world.who).toBeNull()
    expect(world.guards).toBe(0)
    gift(0, 'cinder', { lander: 1 })
    run(6)
    expect(world.who).toBe(0)
  })

  test('landers wait while there are guns overhead', () => {
    const { game, run, home, gift } = war()
    const world = home(1)
    game.view.fleets = []
    gift(1, world.key, { raider: 12 })
    gift(0, world.key, { lander: 3, raider: 1 })
    run(25)
    expect(world.who).toBe(1)
  })

  test('without a world or a lander you are out, and the last one left wins', () => {
    const { game, run, home } = war()
    game.view.fleets = game.view.fleets.filter(({ who }) => who === 0)
    home(1).who = 0
    run(3)
    expect(game.person(1)!.out).toBeDefined()
    expect(game.view).toMatchObject({ phase: 'final', winner: 0 })
  })

  test('a slinger throws a rock, and it breaks what stands there', () => {
    const { game, run, home, order, way } = war()
    const from = home(0), to = home(1)
    from.places[3] = { kind: 'slinger' }
    let found = way(from.key, to.key, 'cross', true, 2.39)
    for (let i = 0; i < 40 && !found; i++) {
      run(5)
      found = way(from.key, to.key, 'cross', true, 2.39)
    }
    const before = to.places.filter(Boolean).length
    expect(order(0, { throw: to.key, world: from.key, arrive: found.leave + found.fly })).toBe(true)
    const rock = game.view.rocks.find(({ who }) => who === 0)!
    expect(rock.hit?.key).toBe(to.key)
    expect(order(0, { throw: to.key, world: from.key, arrive: found.leave + found.fly })).toBe(false)
    run(rock.hit!.t - game.at + 1)
    expect(to.places.filter(Boolean).length).toBeLessThan(before)
    expect(game.rock(rock.id)).toBeUndefined()
  })

  test('hurry needs everybody, and stops when somebody is after you', () => {
    const { game, run, home, order, gift, way } = war()
    order(0, { hurry: true })
    expect(game.view.clock.rate).toBe(1)
    order(1, { hurry: true })
    expect(game.view.clock.rate).toBe(HURRY)
    const from = home(0).key, to = home(1).key
    gift(0, from, { raider: 2 })
    const found = way(from, to)
    expect(order(0, { send: { from, crew: { raider: 2, lander: 0, tug: 0 }, to: { world: to }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake', boost: false } })).toBe(true)
    run((found.leave - game.at) / HURRY + 2)
    expect(game.view.clock.rate).toBe(1)
  })

  test('pause stops everything, and nothing is skipped after it', () => {
    const { game, run, order, now } = war()
    run(20)
    order(0, { pause: true })
    const t = game.time(now())
    run(1000)
    expect(game.time(now())).toBeCloseTo(t, 6)
    order(0, { pause: false })
    run(5)
    expect(game.time(now())).toBeCloseTo(t + 5, 1)
  })

  test('who leaves is played by the computer, and a team never shoots itself', () => {
    const { game, run } = war(['A', 'B', 'C'])
    expect(game.has(2)).toBe(true)
    game.leave(2)
    expect(game.has(2)).toBe(false)
    run(60)
    expect(game.person(2)).toMatchObject({ bot: true, online: true })
    const team = new Orrery('T', false, false, dice(2))
    team.add('A')
    team.add('B')
    team.view.together = true
    team.view.bots = 2
    team.start(1)
    expect(team.foes(0, 1)).toBe(false)
    expect(team.foes(2, 3)).toBe(false)
    expect(team.foes(0, 2)).toBe(true)
  })

  test('an extra tank costs metal and fuel, and you get them back when you call it off', () => {
    const { game, run, home, order, gift, way } = war()
    const from = home(0).key, crew = { raider: 1, lander: 0, tug: 0 }, purse = game.purses.get(0)!
    gift(0, from, {})
    run(3)
    const found = way(from, 'cinder'), had = [purse.metal, purse.fuel]
    expect(order(0, { send: { from, crew, to: { world: 'cinder' }, leave: found.leave + 40, arrive: found.leave + 40 + found.fly, end: 'brake', boost: true } }) || order(0, { send: { from, crew, to: { world: 'cinder' }, leave: Math.max(game.at + 1, found.leave), arrive: found.leave + found.fly, end: 'brake', boost: true } })).toBe(true)
    expect(purse.metal).toBe(had[0]! - boostOf(crew).metal)
    const fleet = game.view.fleets.find(({ id }) => game.mine(0)!.fleets[id]?.next)!
    expect(order(0, { cancel: fleet.id })).toBe(true)
    expect(purse.metal).toBeCloseTo(had[0]!, 5)
    expect(purse.fuel).toBeCloseTo(had[1]!, 5)
  })
})

describe('a plan', () => {
  test('what the phone works out is what the server believes', () => {
    for (let seed = 1; seed < 9; seed++) {
      const { game, run, home, order, gift } = war(['Ann', 'Bo'], seed), pilot = new Pilot(), crew = { raider: 2, lander: 1, tug: 0 }, from = home(0).key
      run(4)
      gift(0, from, crew)
      for (const how of ['cheap', 'fast'] as const) {
        const draft: Draft = { from, to: { world: 'cinder' }, crew: { ...nobody(), raider: 1 }, how, leave: 0, arrive: 0, air: false, boost: false, cross: false, tow: false, aside: false }
        const deal = pilot.deal(draft, game.view, game.mine(0)!, 0, game.at)!
        expect(deal.trouble).toBeUndefined()
        expect(deal.trip!.total).toBeLessThan(deal.range)
        expect(deal.open.some(([a, b]) => a - 3 <= draft.arrive && b + 3 >= draft.arrive)).toBe(true)
        // A second later it is still the same plan.
        const was = { ...draft }
        if (draft.leave > game.at + 3) {
          pilot.deal(draft, game.view, game.mine(0)!, 0, game.at + 1)
          expect(draft).toEqual(was)
        }
        expect(order(0, pilot.order(draft))).toBe(true)
      }
    }
  })
  test('swinging past the giant bends the path and never costs the earth', () => {
    const { game, home } = war(), pilot = new Pilot(), draft: Draft = { from: home(0).key, to: { world: home(1).key }, crew: { raider: 1, lander: 0, tug: 0 }, how: 'cheap', leave: 0, arrive: 0, air: false, boost: false, cross: false, tow: false, aside: false }
    expect(pilot.past(draft, game.view, game.mine(0)!, 1)).toBe(true)
    const deal = pilot.deal(draft, game.view, game.mine(0)!, 0, 1)!
    expect(deal.trip!.legs.length).toBe(2)
    expect(draft.via).toBeGreaterThan(draft.leave)
  })
})
