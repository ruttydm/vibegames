import { expect, test } from 'bun:test'
import { along, DEEP, hang, landsAt, launch, middle, shaft, toss, truckX, TRUCK_TOP, WIDE } from '../app/games/notmymess/air'
import { PUSH, ranking, Street, worth, type Item } from '../app/games/notmymess/engine'
import { Den, type DenCalls } from '../app/games/notmymess/den'
import { BIN, LIFT, RING, ROUNDS, SMASH, TRUCK, type Kind } from '../app/games/notmymess/junk'
import { Sky } from '../app/games/notmymess/sky'

function seeded(seed: number) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}
/** A room with real people, already playing. Nobody here is a computer. */
function street(people: number, seed = 7) {
  const game = new Street('MESS-TEST', true, false, seeded(seed))
  for (let i = 0; i < people; i++) game.add(`P${i}`)
  game.start(0)
  game.tick(game.view.end)
  expect(game.view.phase).toBe('play')
  return { game, now: game.view.end - game.view.duration }
}
/** Run the server's own alarm clock. */
function run(game: Street, now: number, until: number) {
  while (now < until && game.view.end) {
    now = Math.min(until, Math.max(now + 1, game.wake()))
    game.tick(now)
  }
  return now
}
function give(game: Street, id: number, kind: Kind, extra: Partial<Item> = {}) {
  const item = { id: 1000 + Math.floor(Math.random() * 1e6), kind, ...extra }
  game.rooms.get(id)!.push(item)
  return item
}
/** The flick that comes down above another room */
function aim(from: number, to: number, rooms: number) {
  const vy = 4, up = launch(0, vy).vy
  return { vx: (middle(to, rooms) - middle(from, rooms)) / hang(up) / up * vy, vy }
}

test('a flight is one unbroken line from shaft to shaft', () => {
  const random = seeded(3)
  for (let n = 0; n < 600; n++) {
    const rooms = 2 + n % 7, seat = Math.floor(random() * rooms), { vx, vy } = launch(random() * 8 - 4, random() * 9)
    const { legs, seat: to, x, binned } = toss(0, middle(seat, rooms), vx, vy, rooms, 'bag', random() * 2 - 1)
    expect(binned).toBe(false)
    for (let i = 1; i < legs.length; i++) {
      const last = legs[i - 1]!, end = along([last], last.at + last.ms), leg = legs[i]!
      expect(leg.at).toBeCloseTo(last.at + last.ms, 5)
      expect(end.x).toBeCloseTo(leg.x, 5)
      expect(end.y).toBeCloseTo(leg.y, 5)
    }
    const end = along(legs, landsAt({ legs }))
    expect(end.y).toBeCloseTo(-DEEP, 5)
    expect(end.x).toBeCloseTo(middle(to, rooms) + (x - 0.5) * shaft(rooms), 5)
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(1)
    for (const { x } of legs) expect(x >= 0 && x <= WIDE).toBe(true)
    // Long enough to hide a slow connection, short enough to keep up with
    expect(landsAt({ legs })).toBeGreaterThan(800)
    expect(landsAt({ legs })).toBeLessThan(2600)
  }
})

test('you hit the room you aim at, from every seat', () => {
  for (const rooms of [3, 4, 8]) for (let from = 0; from < rooms; from++) for (let to = 0; to < rooms; to++) {
    const { game, now } = street(rooms), ids = game.view.people.map(({ id }) => id), { id } = give(game, ids[from]!, 'duck')
    const { vx, vy } = aim(from, to, rooms)
    if (Math.abs(vx / vy) > 1.3) continue
    expect(game.command(ids[from]!, false, { throw: id, x: 0.5, vx, vy, at: now + 200 }, now)).toBe(true)
    expect(game.view.flights.find(flight => flight.id === id)!.to).toBe(ids[to]!)
  }
})

test('junk is always in exactly one place', () => {
  const { game, now } = street(3), id = give(game, 0, 'sock').id, has = () => [0, 1, 2].filter(room => game.mine(room).items.some(item => item.id === id))
  expect(has()).toEqual([0])
  // Somebody else can't throw it, and neither can you twice.
  expect(game.command(1, false, { throw: id, x: 0.5, ...aim(1, 2, 3), at: now }, now)).toBe(false)
  expect(game.command(0, false, { throw: id, x: 0.5, ...aim(0, 2, 3), at: now }, now)).toBe(true)
  expect(game.command(0, false, { throw: id, x: 0.5, ...aim(0, 2, 3), at: now }, now)).toBe(false)
  expect(has()).toEqual([])
  run(game, now, landsAt(game.view.flights.find(flight => flight.id === id)!) + 1)
  expect(has()).toEqual([2])
})

test('the rubbish truck catches what comes down on it', () => {
  const { game, now } = street(4)
  game.view.truck = { at: now, ms: 7000, right: true }
  const { id } = give(game, 0, 'gum', { stuck: [{ id: 1, kind: 'sock' }, { id: 2, kind: 'duck' }] })
  const up = 18, high = (up + Math.sqrt(up * up - 52 * (TRUCK_TOP + DEEP))) / 26, at = now + 2200
  const vx = (truckX(game.view.truck, at + high * 1000) - middle(0, 4)) / high, vy = (up - 9.5) / 2
  game.throw(0, id, 0.5, vx / up * vy, vy, at, at)
  expect(game.view.flights.find(flight => flight.id === id)!.to).toBe(TRUCK)
  const extra = game.person(0)!.extra
  run(game, at, at + 3000)
  // The gum and everything on it
  expect(game.person(0)!.extra).toBe(extra + 3 * BIN)
})

test('a cat can’t be thrown, and a balloon leaves by itself', () => {
  const { game, now } = street(3), cat = give(game, 1, 'cat').id, balloon = give(game, 1, 'balloon').id
  const later = now + 1500
  game.held(cat, now)
  for (const id of [cat, balloon]) expect(game.command(1, false, { throw: id, x: 0.5, vx: 0, vy: 5, at: later }, later)).toBe(false)
  for (const id of [cat, balloon]) {
    ;(game as unknown as { since: Map<number, number> }).since.set(id, now)
    expect(game.command(1, false, { slip: id }, now + 300)).toBe(false)
    expect(game.command(1, false, { slip: id }, later)).toBe(true)
    expect(game.view.flights.find(flight => flight.id === id)!.to).not.toBe(1)
  }
})

test('an alarm clock rings for whoever has it, or catches it', () => {
  const { game, now } = street(3), { id } = give(game, 0, 'clock', { rings: now + 900 })
  game.throw(0, id, 0.5, aim(0, 1, 3).vx, 4, now, now)
  expect(game.person(0)!.extra).toBe(0)
  run(game, now, now + 2500)
  expect(game.person(1)!.extra).toBe(RING)
  expect(game.mine(1).items.some(item => item.id === id)).toBe(false)
})

test('gum takes two things and then it is full', () => {
  const { game, now } = street(3), gum = give(game, 0, 'gum'), junk = (['sock', 'duck', 'bear'] as const).map(kind => give(game, 0, kind).id), cat = give(game, 0, 'cat').id
  expect(game.command(0, false, { stick: gum.id, to: cat }, now)).toBe(false)
  expect(junk.map(to => game.command(0, false, { stick: gum.id, to }, now))).toEqual([true, true, false])
  expect(worth(game.mine(0).items.find(({ id }) => id === gum.id)!)).toBe(3)
})

test('a piano takes two', () => {
  for (const together of [true, false]) {
    const { game, now } = street(3)
    game.view.piano = { left: 0, right: 1, at: now, until: now + 9000, pushing: [] }
    expect(game.command(0, false, { push: true }, now + 200)).toBe(false)
    game.command(0, false, { push: true }, now + 2000)
    if (together) game.command(1, false, { push: true }, now + 3000)
    run(game, now + 3000, now + 3000 + PUSH + 50)
    expect(!!game.view.piano!.saved).toBe(together)
    run(game, now + 4100, now + 9100)
    expect(game.view.people.map(({ extra }) => extra)).toEqual(together ? [LIFT, LIFT, 0] : [SMASH, SMASH, 0])
  }
})

test('a pause moves everything along', () => {
  const { game, now } = street(3)
  run(game, now, now + 15000)
  const at = now + 15000, truck = game.view.truck!.at, due = game.wake() - at
  game.command(0, true, { pause: true }, at)
  expect(game.tick(at + 50000)).toBe(false)
  game.command(0, true, { pause: false }, at + 60000)
  expect(game.view.truck!.at).toBe(truck + 60000)
  expect(game.wake() - at - 60000).toBeCloseTo(due, 5)
})

test('people sit where they say, and a room without its owner goes on', () => {
  const game = new Street('MESS-TEST', true, false, seeded(5))
  for (const name of ['Ann', 'Bo', 'Cy']) game.add(name)
  game.command(2, false, { shift: -1 }, 0)
  game.command(2, false, { shift: -1 }, 0)
  expect(game.command(2, false, { shift: -1 }, 0)).toBe(false)
  expect(game.view.people.map(({ name }) => name)).toEqual(['Cy', 'Ann', 'Bo'])
  game.start(0)
  game.tick(game.view.end)
  game.leave(1)
  expect(game.person(1)!.bot).toBe(true)
  expect(game.add('Late')).toBe('late')
})

test('whole evenings of computers end, and nobody wins them all', () => {
  const wins = [0, 0, 0, 0], marks: number[] = []
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Street('MESS-TEST', false, true, seeded(seed * 991))
    game.add('You')
    game.start(0)
    for (const person of game.view.people) person.bot = true
    const now = run(game, 0, 400000)
    expect(game.view.phase).toBe('final')
    expect(now).toBeLessThan(ROUNDS * 82000)
    const best = ranking(game.view.people)[0]!
    wins[game.seat(best.id)]!++
    marks.push(...game.view.people.map(({ last }) => last!))
  }
  expect(Math.max(...wins)).toBeLessThan(24)
  const average = marks.reduce((a, b) => a + b) / marks.length
  console.log('wins per seat', wins, 'mess in the last round', average.toFixed(1), Math.min(...marks), Math.max(...marks))
  expect(average).toBeGreaterThan(3)
  expect(average).toBeLessThan(20)
})

/** A phone, without the glass */
function phone(items: Item[]) {
  const calls: [string, ...unknown[]][] = [], note = (name: string) => (...args: unknown[]) => void calls.push([name, ...args])
  const den = new Den({ throw: note('throw'), slip: note('slip'), stick: note('stick'), push: note('push'), land: note('land'), purr: note('purr') } satisfies DenCalls), sky = new Sky()
  let now = 0
  const wait = (ms: number) => {
    for (const end = now + ms; now < end; now += 16) den.step(0.016, now)
  }
  den.sync(items, 0, sky, now)
  return { den, sky, calls, wait, time: () => now, named: (name: string) => calls.filter(([what]) => what === name) }
}

test('a full phone comes to rest inside its walls', () => {
  const kinds = ['bag', 'bear', 'duck', 'sock', 'cat', 'clock'] as const
  const { den, wait } = phone(Array.from({ length: 34 }, (_, id) => ({ id, kind: kinds[id % 6]! })))
  wait(6000)
  expect(den.bodies.length).toBe(34)
  const before = den.bodies.map(({ x, y }) => [x, y])
  for (const { x, y, r } of den.bodies) {
    expect(x > r * 0.9 && x < 1 - r * 0.9).toBe(true)
    expect(y > 0 && y < den.high).toBe(true)
  }
  wait(1000)
  den.bodies.forEach(({ x, y }, i) => expect(Math.hypot(x - before[i]![0]!, y - before[i]![1]!)).toBeLessThan(0.06))
})

test('a flick leaves through the top, and a throw nobody heard of falls back', () => {
  const { den, sky, calls, wait, time, named } = phone([{ id: 1, kind: 'duck' }])
  wait(2500)
  const { x, y } = den.bodies[0]!
  // Picking it up and putting it down is not a throw.
  den.down(1, x, y, time())
  wait(200)
  den.up(1, time())
  expect(named('throw')).toEqual([])
  wait(600)
  const duck = den.bodies[0]!
  den.down(1, duck.x, duck.y, time())
  for (let i = 1; i <= 5; i++) {
    wait(16)
    den.drag(1, x + i * 0.01, duck.y - i * 0.07, time())
  }
  den.up(1, time())
  const [, id, , vx, vy, after] = calls.at(-1)! as [string, number, number, number, number, number]
  expect(id).toBe(1)
  expect(vy).toBeGreaterThan(2)
  expect(vx / vy).toBeLessThan(0.5)
  wait(after + 200)
  expect(den.bodies[0]!.y).toBeLessThan(0)
  wait(2000)
  den.sync([{ id: 1, kind: 'duck' }], 0, sky, time())
  wait(1500)
  expect(den.bodies[0]!.y).toBeGreaterThan(1)
})

test('a cat leaves after a good stroke, and a balloon when you let go', () => {
  const { den, wait, time, named } = phone([{ id: 1, kind: 'cat' }, { id: 2, kind: 'balloon' }])
  den.bodies[0]!.x = 0.25
  den.bodies[1]!.x = 0.75
  wait(300)
  den.down(2, den.bodies[1]!.x, den.bodies[1]!.y, time())
  den.drag(2, 0.75, 0.6, time())
  wait(2000)
  den.down(1, den.bodies[0]!.x, den.bodies[0]!.y, time())
  for (let i = 0; i < 60 && !named('slip').length; i++) {
    den.drag(1, den.bodies[0]!.x + (i % 2 ? 0.07 : -0.07), den.bodies[0]!.y, time())
    wait(30)
  }
  expect(named('slip')).toEqual([['slip', 1, 'cat']])
  den.up(2, time())
  wait(5000)
  expect(named('slip')).toEqual([['slip', 1, 'cat'], ['slip', 2, 'balloon']])
})

test('a TV that hears of a throw late still shows all of it, and lands it on time', () => {
  const { legs, x } = toss(1000, 2, 4, 18, 4, 'sock', 0), sky = new Sky(), end = landsAt({ legs })
  sky.learn([{ id: 1, kind: 'sock', from: 0, to: 1, legs, x, spin: 1 }], 1250)
  const known = sky.known.get(1)!
  expect(sky.at(known, 1250).y).toBeCloseTo(-DEEP, 5)
  let last = -Infinity
  for (let now = 1250; now < end - 5; now += 16) {
    const spot = sky.at(known, now)
    expect(spot.x).toBeGreaterThanOrEqual(last)
    last = spot.x
  }
  expect(sky.at(known, end - 1).y).toBeCloseTo(along(legs, end - 1).y, 5)
})
