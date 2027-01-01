import { describe, expect, test } from 'bun:test'
import { between, circle, climb, CLOCK, coast, pass, shape, size, SUN, TAU } from '../app/games/whatgoesaround/orbit'
import { along, aside, best, column, detour, nextHit, strike, swing, trip, type Option, type Trip } from '../app/games/whatgoesaround/trip'
import { BODIES, grab, HOMES, lap, WILD, worldAt, year, type Spot } from '../app/games/whatgoesaround/worlds'

const tarn: Spot = { key: 'tarn', angle: 0.4 }, brine: Spot = { key: 'brine', angle: 1.3 }, bellow: Spot = { key: 'bellow', angle: 2.2 }
const sure = (found: Trip | string) => {
  expect(typeof found).toBe('object')
  return found as Trip
}

describe('orbits', () => {
  test('a coasting ship follows a conic with the sun in a focus, and comes back where it was', () => {
    const s = { ...circle(1e5, 1), vx: -3, vy: 2.4 }, { e, p, turn, low, high } = shape(s), a = (low + high) / 2, round = TAU * Math.sqrt(a ** 3 / SUN)
    for (let i = 0; i <= 10; i++) {
      const q = coast(s, round * i / 10), r = size(q.x, q.y)
      expect(r).toBeCloseTo(p / (1 + e * Math.cos(Math.atan2(q.y, q.x) - turn)), 3)
      expect(q.x * q.vy - q.y * q.vx).toBeCloseTo(s.x * s.vy - s.y * s.vx, 3)
      expect((q.vx ** 2 + q.vy ** 2) / 2 - SUN / r).toBeCloseTo((s.vx ** 2 + s.vy ** 2) / 2 - SUN / size(s.x, s.y), 6)
    }
    const back = coast(s, round)
    expect(size(back.x - s.x, back.y - s.y)).toBeLessThan(0.01)
  })
  test('a hyperbola works too, in both directions of time', () => {
    const s = { x: 3000, y: 0, vx: 0.4, vy: 3.1 }, there = coast(s, 9000, 7000), back = coast(there, -9000, 7000)
    expect(shape(s, 7000).e).toBeGreaterThan(1)
    expect(size(back.x - s.x, back.y - s.y)).toBeLessThan(0.01)
  })
  test('the path between two points gets there on time', () => {
    for (let i = 0; i < 400; i++) {
      const a = circle(6e4 + i * 400, i), b = circle(2e5 - i * 300, i * 2.3), dt = CLOCK * (25 + i % 170), way = between(a.x, a.y, b.x, b.y, dt)
      if (!way) continue
      const end = coast({ x: a.x, y: a.y, vx: way.vx, vy: way.vy }, dt)
      expect(size(end.x - b.x, end.y - b.y)).toBeLessThan(2)
      expect(size(end.vx - way.ux, end.vy - way.uy)).toBeLessThan(0.01)
    }
  })
  test('a burn low over a world counts for more than one far away', () => {
    const { mu, park } = BODIES.tarn!
    const near = climb(mu, park, 2), far = climb(mu, park * 20, 2)
    expect(near).toBeLessThan(far)
    const low = pass(mu, park, 1.2, 0.5, false)
    expect(size(low.x, low.y)).toBeCloseTo(park, 6)
    expect(low.x * low.vx + low.y * low.vy).toBeCloseTo(0, 6)
    const before = coast(low, -6e5, mu)
    expect(Math.atan2(before.vy, before.vx)).toBeCloseTo(Math.atan2(0.5, 1.2), 1)
  })
})

describe('the star system', () => {
  test('years take minutes and a round in orbit takes seconds', () => {
    for (const body of Object.values(BODIES)) {
      expect(year(body)).toBeGreaterThan(60)
      expect(year(body)).toBeLessThan(500)
      expect(lap(body)).toBeGreaterThan(4)
      expect(lap(body)).toBeLessThan(16)
      expect(body.park).toBeGreaterThan(body.air ?? body.radius)
    }
  })
  test('every number of players has a home each and worlds to fight over', () => {
    for (let n = 2; n <= 6; n++) {
      expect(HOMES[n]).toHaveLength(n)
      expect(new Set([...HOMES[n]!, ...WILD[n]!]).size).toBe(n + WILD[n]!.length)
      expect(WILD[n]!.length).toBeGreaterThan(3)
    }
  })
})

describe('trips', () => {
  const wish = { from: { spot: tarn }, to: { spot: brine }, end: 'brake' as const }
  const all: Option[] = []
  for (let leave = 0; leave <= 600; leave += 10) all.push(...column(wish, leave))
  test('a trip ends where the world is by then', () => {
    const { trip: way } = best(all, 9)!
    const end = along(way.legs[0]!, way.arrive), there = worldAt(brine, way.arrive)
    expect(size(end.x - there.x, end.y - there.y)).toBeLessThan(5)
  })
  test('there is a launch window, and outside it you pay a lot more', () => {
    const price = (leave: number) => best(all.filter(option => option.leave === leave), 99)!.total
    const prices = Array.from({ length: 61 }, (_, i) => price(i * 10)), least = Math.min(...prices)
    expect(least).toBeGreaterThan(1)
    expect(least).toBeLessThan(1.4)
    expect(Math.max(...prices)).toBeGreaterThan(least * 1.8)
  })
  test('quick costs more than cheap', () => {
    const cheap = best(all, 3.2)!, quick = best(all, 3.2, true)!
    expect(quick.leave + quick.fly).toBeLessThan(cheap.leave + cheap.fly)
    expect(quick.total).toBeGreaterThan(cheap.total)
  })
  test('braking in the air saves most of the stop, unless you come in too hot', () => {
    const { leave, fly, trip: air } = best(column({ ...wish, end: 'air' }, 30), 3.2, true)!, way = sure(trip({ ...wish, leave, fly }))
    expect(air.stop).toBeLessThan(way.stop * 0.5)
    expect(air.settled).toBeGreaterThan(air.arrive)
    expect(trip({ ...wish, leave: 0, fly: 30, end: 'air' })).toBe('hot')
    expect(typeof trip({ ...wish, leave: 0, fly: 30, end: 'air', shield: true })).toBe('object')
  })
  test('a swing past a world is free when it bends far enough by itself', () => {
    expect(swing('bellow', 1, 0, Math.cos(0.5), Math.sin(0.5)).cost).toBeLessThan(0.001)
    expect(swing('nib', 1, 0, -1, 0.1).cost).toBeGreaterThan(1)
  })
  test('a trip past the giant has two legs that touch at the giant', () => {
    const way = detour({ from: { spot: tarn }, to: { spot: brine }, end: 'cross' }, bellow, [0, 30, 60])!
    const full = sure(trip({ from: { spot: tarn }, to: { spot: brine }, end: 'cross', leave: way.leave, fly: way.fly, via: way.via }))
    expect(full.legs).toHaveLength(2)
    const [turn] = full.turns, there = worldAt(bellow, turn!)
    for (const leg of full.legs) expect(size(along(leg, turn!).x - there.x, along(leg, turn!).y - there.y)).toBeLessThan(5)
  })
  test('a fleet in orbit can cross one that comes in', () => {
    const found = strike('tarn', 0.9, 0.3, 1)!
    expect(found.cost).toBeLessThan(2.2)
    expect(found.closing).toBeGreaterThan(0.5)
  })
})

describe('rocks', () => {
  const way = best(Array.from({ length: 20 }, (_, i) => column({ from: { spot: tarn }, to: { spot: brine }, end: 'cross' }, i * 10)).flat(), 2.5, true)!.trip
  const arc = way.legs[0]!, near = (key: string) => grab(BODIES[key]!)
  test('a rock that is aimed at a world goes down there', () => {
    const hit = nextHit(arc, [tarn, brine, bellow], near, arc.t, arc.t + 400, { key: 'tarn', until: arc.t + 10 })!
    expect(hit.key).toBe('brine')
    expect(Math.abs(hit.t - way.arrive)).toBeLessThan(6)
  })
  test('pushing it aside is cheap early and dear late', () => {
    const early = aside(arc, brine, way.arrive, arc.t + 2, near('brine'))!, late = aside(arc, brine, way.arrive, way.arrive - 10, near('brine'))!
    expect(late.push).toBeGreaterThan(early.push * 2.5)
    expect(nextHit(early.arc, [brine], near, early.arc.t, way.arrive + 15)).toBeUndefined()
  })
})
