import { describe, expect, test } from 'bun:test'
import { Orrery, type Fleet } from '../app/games/whatgoesaround/engine'
import { boostOf, HURRY, LATE, MOST, nobody, range, tankOf, type Crew } from '../app/games/whatgoesaround/rules'
import { Pilot, reveal, type Draft } from '../app/games/whatgoesaround/plan'
import { best, column } from '../app/games/whatgoesaround/trip'
import { SMALL } from '../app/games/whatgoesaround/worlds'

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

  test('the same seed runs the same war every time', () => {
    const play = () => {
      const game = new Orrery('T', false, false, dice(46))
      game.add('x')
      game.view.people[0]!.bot = true
      game.view.bots = 5
      game.start(1)
      let now = 1
      for (let i = 0; i < 200 && game.view.phase === 'play'; i++) {
        now = Math.max(now + 20, Math.ceil(game.wake()) + 1)
        game.tick(now)
      }
      return JSON.stringify([game.at, game.view.worlds, game.view.fleets, game.view.news])
    }
    expect(play()).toBe(play())
  })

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

  // What everybody else hears: the public view, and what the other player gets for themselves
  const heard = (game: Orrery) => JSON.stringify([game.view, game.mine(1)])
  const late = (found: { leave: number; fly: number }, wait: number) => ({ leave: found.leave + wait, arrive: found.leave + wait + found.fly })

  test('an order changes nothing for the others, and neither does calling it off', () => {
    const { game, home, order, gift } = war(), from = home(0).key
    gift(0, from, { raider: 3, lander: 2, tug: 1 })
    const before = heard(game), all = game.pool(0, from)!.crew
    for (const [crew, boost] of [[{ raider: 1, lander: 0, tug: 0 }, false], [{ raider: 1, lander: 1, tug: 0 }, true], [{ raider: 2, lander: 2, tug: 1 }, false]] as const) {
      // Whatever can be paid and leaves in half a minute
      const found = game.view.worlds.filter(({ key }) => key !== from).flatMap(({ key }) => column({ from: { spot: home(0) }, to: { spot: game.world(key)! }, end: 'brake' }, game.at + 30, 40).map(option => ({ ...option, key }))).sort((a, b) => a.total - b.total)[0]!
      expect(order(0, { send: { from, crew, to: { world: found.key }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake', boost } })).toBe(true)
      expect(heard(game)).toBe(before)
    }
    const mine = game.mine(0)!
    expect(mine.waits.map(({ crew }) => crew.raider)).toEqual([1, 1, 2])
    expect(game.free(game.pool(0, from)!)).toEqual({ raider: all.raider - 4, lander: all.lander - 3, tug: 0 })
    // Their owner sees the same ships in groups.
    const own = reveal(game.view, mine, 0).fleets.filter(({ who }) => who === 0)
    expect(own.reduce((sum, { crew }) => sum + crew.raider, 0)).toBe(all.raider)
    expect(reveal(game.view, game.mine(1), 1)).toBe(game.view)
    // Ships with an order can't get another one, and nobody else can call it off.
    expect(order(0, { send: { from, crew: { raider: 1, lander: 0, tug: 0 }, to: { world: 'cinder' }, leave: 30, arrive: 90, end: 'brake' } })).toBe(false)
    expect(order(1, { cancel: mine.waits[0]!.id })).toBe(false)
    for (const { id } of mine.waits) {
      expect(order(0, { cancel: id })).toBe(true)
      expect(heard(game)).toBe(before)
    }
    expect(game.mine(0)!.waits).toEqual([])
    expect(game.free(game.pool(0, from)!)).toEqual(all)
  })

  /** Two wars with the same luck. In one of them player 0 gives secret orders. */
  function twins(seed: number, setup: (one: ReturnType<typeof war>) => void) {
    const pair = [war(['Ann', 'Bo'], seed), war(['Ann', 'Bo'], seed)] as const
    for (const one of pair) setup(one)
    expect(heard(pair[0].game)).toBe(heard(pair[1].game))
    const same = (seconds: number) => {
      for (let i = 0; i < seconds * 2; i++) {
        for (const one of pair) one.run(0.5)
        expect(heard(pair[0].game)).toBe(heard(pair[1].game))
      }
    }
    return { plans: pair[0], plain: pair[1], same }
  }

  test('until the burn the war looks the same as one without a plan: through a yard, a fight, losses and a plan called off', () => {
    for (let seed = 1; seed < 7; seed++) {
      const { plans, plain, same } = twins(seed, ({ game, home, order, gift }) => {
        gift(0, home(0).key, { raider: 7, lander: 5, tug: 1 })
        gift(1, home(0).key, { raider: 5, lander: 1 })
        game.purses.get(0)!.metal = 900
        for (let i = 0; i < 3; i++) order(0, { make: 'raider', world: home(0).key })
      })
      const { game, home, order, way } = plans, from = home(0).key, found = way(from, home(1).key)
      const send = (crew: Partial<Crew>, wait: number) => order(0, { send: { from, crew: { ...nobody(), ...crew }, to: { world: home(1).key }, ...late(found, wait), end: 'brake', boost: true } })
      if (!send({ raider: 4, lander: 2 }, 30) && !send({ raider: 4, lander: 2 }, 0)) throw new Error('no way')
      send({ raider: 3, lander: 3 }, 0)
      const first = Math.min(...game.mine(0)!.waits.map(({ since }) => since))
      same(Math.max(0, Math.min(12, Math.floor(first - game.at - 2))))
      const [wait] = game.mine(0)!.waits
      if (wait) order(0, { cancel: wait.id })
      same(Math.max(0, Math.min(30, Math.floor(first - game.at - 2))))
      // No ship got lost in the books.
      const mine = game.mine(0)!, pool = game.pool(0, from)
      for (const ship of ['raider', 'lander', 'tug'] as const) {
        expect(mine.waits.reduce((sum, { crew }) => sum + crew[ship], 0)).toBeLessThanOrEqual(pool?.crew[ship] ?? 0)
      }
      expect(plain.game.mine(0)!.waits).toEqual([])
    }
  })

  test('all your ships may wait to leave, and new ones from the yard still look the same', () => {
    const { plans, same } = twins(4, ({ game, home, order }) => {
      game.purses.get(0)!.metal = 900
      order(0, { make: 'raider', world: home(0).key })
    })
    const { game, run, home, order } = plans, from = home(0).key, id = game.pool(0, from)!.id
    const found = game.view.worlds.filter(({ key }) => key !== from).flatMap(({ key }) => column({ from: { spot: home(0) }, to: { spot: game.world(key)! }, end: 'brake' }, game.at + 45, 40).map(option => ({ ...option, key }))).sort((a, b) => a.total - b.total)[0]!
    expect(order(0, { send: { from, crew: game.pool(0, from)!.crew, to: { world: found.key }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake' } })).toBe(true)
    same(43)
    expect(game.pool(0, from)).toMatchObject({ id, crew: { raider: 2, lander: 1 } })
    run(4)
    expect(game.pool(0, from)).toMatchObject({ id, crew: { raider: 1, lander: 0 } })
    const gone = game.view.fleets.find(({ who, arc }) => who === 0 && arc)!
    expect(gone).toMatchObject({ crew: { raider: 1, lander: 1 }, near: { world: found.key } })
    expect(game.mine(0)!.fleets[gone.id]!.was).toBeLessThan(0)
  })

  test('a plan that fails is only news for its owner', () => {
    const { plans, same } = twins(2, ({ gift, home }) => void gift(0, home(0).key, { raider: 2 }))
    const { game, home, order, way } = plans, found = way(home(0).key, 'cinder')
    expect(order(0, { send: { from: home(0).key, crew: { raider: 2, lander: 0, tug: 0 }, to: { world: 'cinder' }, leave: Math.max(found.leave, game.at + 2), arrive: found.leave + found.fly, end: 'brake' } })).toBe(true)
    const [group] = game.secrets.get(game.pool(0, home(0).key)!.id)!.groups!
    group!.next!.total = 99
    same(Math.ceil(found.leave - game.at) + 3)
    expect(game.mine(0)!.waits).toEqual([])
    expect(game.mine(0)!.notes.at(-1)).toMatchObject({ what: 'missed', who: 0 })
  })

  test('a new course for a fleet that flies, and what somebody learned, are secrets too', () => {
    const { plans, same } = twins(3, ({ game, run, home, order, gift, way }) => {
      home(1).who = 1
      gift(1, home(1).key, {})
      gift(0, home(0).key, { raider: 2 })
      const found = way(home(0).key, 'cinder')
      order(0, { send: { from: home(0).key, crew: { raider: 2, lander: 0, tug: 0 }, to: { world: 'cinder' }, leave: Math.max(found.leave, game.at + 1), arrive: found.leave + found.fly, end: 'brake' } })
      run(found.leave - game.at + 5)
    })
    const { game, order } = plans, fleet = game.view.fleets.find(({ who, arc }) => who === 0 && arc)!
    game.secret(fleet).tank.fuel = 1e3
    const purse = game.purses.get(0)!
    purse.learning = { tech: 'guns', done: game.at + 3 }
    const ways = game.view.worlds.flatMap(({ key }) => column({ from: { arc: fleet.arc! }, to: { spot: game.world(key)! }, end: 'brake' }, game.at + 12, 20).map(option => ({ ...option, key })))
    expect(ways.some(({ key, leave, fly }) => order(0, { send: { from: fleet.id, to: { world: key }, leave, arrive: leave + fly, end: 'brake' } }))).toBe(true)
    expect(game.mine(0)!.fleets[fleet.id]!.next).toBeDefined()
    same(10)
    expect(purse.tech.guns).toBe(1)
    expect(game.mine(0)!.notes.at(-1)).toMatchObject({ what: 'learned', kind: 'guns' })
  })

  test('nobody sees a dive coming before it burns', () => {
    let dived = 0
    for (let seed = 1; seed < 9; seed++) {
      const { plans, same } = twins(seed, ({ game, run, home, order, gift, way }) => {
        gift(0, home(0).key, { raider: 4, lander: 1 })
        gift(1, home(1).key, { raider: 3, lander: 1 })
        const found = way(home(1).key, home(0).key), crew = { raider: 3, lander: 1, tug: 0 }
        order(1, { send: { from: home(1).key, crew, to: { world: home(0).key }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake' } })
        run(found.leave + found.fly - 35 - game.at)
      })
      const { game, run, home, order } = plans, enemy = game.view.fleets.find(({ who, near }) => who === 1 && near?.world === home(0).key)
      const before = heard(game)
      if (!enemy || !order(0, { strike: enemy.id, world: home(0).key })) continue
      dived++
      expect(heard(game)).toBe(before)
      const [wait] = game.mine(0)!.waits, { burn, meet } = wait!.strike!
      // It can be called off, and ordered again.
      expect(order(0, { cancel: wait!.id })).toBe(true)
      expect(order(0, { strike: enemy.id, world: home(0).key })).toBe(true)
      same(Math.floor((burn - game.at) * 2) / 2 - 0.5)
      expect(JSON.stringify(game.view)).not.toContain('"strike"')
      run(burn - game.at + 0.1)
      expect(game.view.fleets.find(({ strike }) => strike)).toMatchObject({ who: 0, strike: { enemy: enemy.id } })
      run(meet - game.at + 0.5)
      expect(game.view.news.some(({ what, who }) => what === 'salvo' && who === 0)).toBe(true)
    }
    expect(dived).toBeGreaterThan(1)
  })

  test('the plan of a fleet stays a secret until it burns', () => {
    const { game, run, home, order, gift, way } = war()
    const from = home(0).key, to = home(1).key
    gift(0, from, { raider: 3 })
    const found = way(from, to)
    expect(order(0, { send: { from, crew: { raider: 3, lander: 0, tug: 0 }, to: { world: to }, leave: game.at + 30, arrive: game.at + 30 + found.fly * 1.2, end: 'brake' } }) || order(0, { send: { from, crew: { raider: 3, lander: 0, tug: 0 }, to: { world: to }, leave: found.leave, arrive: found.leave + found.fly, end: 'brake' } })).toBe(true)
    const [wait] = game.mine(0)!.waits
    expect(JSON.stringify(game.view)).not.toContain('"next"')
    expect(game.fleet(wait!.id)).toBeUndefined()
    expect(game.mine(1)!.fleets[wait!.id]).toBeUndefined()
    run((game.mine(0)!.fleets[wait!.id]!.next!.leave - game.at) + 1)
    // Once it coasts, everybody can see where it goes.
    expect(game.view.fleets.find(({ who, arc }) => who === 0 && arc)!.near?.world).toBe(to)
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
    expect(order(0, { cancel: game.mine(0)!.waits[0]!.id })).toBe(true)
    expect(purse.metal).toBeCloseTo(had[0]!, 5)
    expect(purse.fuel).toBeCloseTo(had[1]!, 5)
  })
})

describe('a war between strangers', () => {
  /** As the public matches start it: one person, and computers in the other places */
  function small(seed = 5, others = 2) {
    const game = new Orrery('ORB-TEST', false, false, dice(seed))
    game.add('Ann')
    game.wild = SMALL
    Object.assign(game.view, { level: 'easy', bots: others })
    game.start(1000)
    let now = 1000
    const run = (until: () => boolean) => {
      while (!until() && game.view.phase === 'play') game.tick(now = Math.max(now + 1, Math.ceil(game.wake())))
      return now
    }
    return { game, run, to: (seconds: number) => run(() => game.at >= seconds) }
  }
  const worth = (game: Orrery, id: number) => game.view.worlds.filter(({ who }) => who === id).length

  test('a small system has five worlds', () => {
    const { worlds } = small().game.view
    expect(worlds.map(({ key }) => key).sort()).toEqual(['brine', 'cinder', 'mere', 'ochre', 'tarn'])
    expect(worlds.filter(({ who }) => who !== null)).toHaveLength(3)
  })

  test('a newcomer gets a computer’s place that nobody is ahead of, with everything in it', () => {
    let seats = 0
    for (let seed = 1; seed < 30; seed++) {
      const { game, to } = small(seed), now = to(60 + seed * 15), { spare } = game
      if (!spare) continue
      seats++
      const { id } = spare, before = JSON.stringify([game.view.worlds, game.view.fleets, game.mine(id)])
      expect(game.view.people.every(other => worth(game, other.id) <= worth(game, id))).toBe(true)
      expect(game.view.worlds.find(({ home }) => home === id)!.who).toBe(id)
      expect(game.relieve('Ann', now)).toBe(id)
      expect(JSON.stringify([game.view.worlds, game.view.fleets, game.mine(id)])).toBe(before)
      expect(game.person(id)).toMatchObject({ name: 'Ann 2', bot: false, online: true })
      expect(game.has(id)).toBe(true)
      expect(game.view.news.at(-1)).toMatchObject({ what: 'joined', who: id })
    }
    expect(seats).toBeGreaterThan(10)
  })

  test('from then on the computer keeps its hands off', () => {
    const { game, to } = small(), now = to(120), id = game.relieve('Bo', now) as number, places = () => JSON.stringify(game.view.worlds.filter(({ home }) => home === id).map(({ places }) => places.map(place => place?.kind)))
    const was = places()
    game.purses.get(id)!.metal = 2000
    to(200)
    expect(places()).toBe(was)
  })

  test('nobody takes the place of a person, or one without a future', () => {
    const { game, to } = small(5, 1), now = to(30)
    expect(game.relieve('Bo', now)).toBe(1)
    expect(game.spare).toBeUndefined()
    expect(game.relieve('Cy', now)).toBe('full')
    // Whoever leaves makes room again.
    game.leave(1)
    expect(game.spare?.id).toBe(1)
    const { who } = game.view.worlds.find(({ home }) => home === 1)!
    game.view.worlds.find(({ home }) => home === 1)!.who = 0
    expect(who).toBe(1)
    expect(game.spare).toBeUndefined()
  })

  test('after ten minutes it is too late to come in, and computers leave your home alone for longer than that', () => {
    for (let seed = 1; seed < 9; seed++) {
      const { game, run, to } = small(seed)
      to(LATE + 2)
      expect(game.spare).toBeUndefined()
      // Ann never touches anything. Her home stays hers for at least five more minutes.
      run(() => game.view.worlds.find(({ home }) => home === 0)!.who !== 0)
      expect(game.at).toBeGreaterThan(LATE + 300)
    }
  })

  test('somebody who comes in is not in a hurry yet', () => {
    const { game, to } = small(), now = to(60)
    game.command(0, false, { hurry: true }, now)
    expect(game.view.clock.rate).toBe(HURRY)
    game.relieve('Bo', now)
    expect(game.view.clock.rate).toBe(1)
  })

  test('the war is over when the last person is out', () => {
    const { game, run } = small(3)
    run(() => false)
    expect(game.view.phase).toBe('final')
    expect(game.person(0)!.out).toBeDefined()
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
        const mine = game.mine(0)!, view = reveal(game.view, mine, 0), deal = pilot.deal(draft, view, mine, 0, game.at)!
        expect(deal.trouble).toBeUndefined()
        expect(deal.trip!.total).toBeLessThan(deal.range)
        expect(deal.open.some(([a, b]) => a - 3 <= draft.arrive && b + 3 >= draft.arrive)).toBe(true)
        // A second later it is still the same plan.
        const was = { ...draft }
        if (draft.leave > game.at + 3) {
          pilot.deal(draft, view, mine, 0, game.at + 1)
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
