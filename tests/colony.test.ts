import { test, expect } from 'bun:test'
import { Colony, HZ, home, valid, W } from '../app/games/antcolony/engine'
import { pack, unpack } from '../app/games/antcolony/save'

function advance(g: Colony, s: number) {
  for (let i = 0; i < s * HZ; i++) g.tick()
}
const path = [home, { x: 720, y: 510 }, { x: 810, y: 490 }]

test('a trail spends scent, never creates food, recruits workers and can be erased', () => {
  const g = new Colony()
  const before = g.food.length
  g.command({ op: 'paint', i: 0, points: path })
  expect(g.energy).toBeLessThan(100)
  expect(g.food.length).toBe(before)
  expect(g.ants.filter((a) => a.path > 0).length).toBeGreaterThan(10)
  advance(g, 8)
  expect(g.food[0]!.left).toBeLessThan(90)
  expect(g.stock[0]).toBeGreaterThan(35)
  g.command({ op: 'paint', i: 5, points: [path[1]!] })
  expect(g.routes).toHaveLength(0)
  advance(g, 52)
  expect(g.ants.length).toBeGreaterThan(24)
  expect(g.energy).toBe(100)
})

test('co-op commands reject malformed input, reversed trails work and replay stays deterministic', () => {
  expect(valid({ op: 'paint', i: 0, points: [{ x: W, y: 0 }] })).toBeFalsy()
  expect(valid({ op: 'paint', i: 1, points: Array(121).fill(home) })).toBeFalsy()
  expect(valid({ op: 'weight', i: 1, value: -2 })).toBeFalsy()
  const run = () => {
    const g = new Colony(4242)
    g.command({ op: 'paint', i: 0, points: [...path].reverse() })
    expect(g.routes[0]?.points[0]).toEqual(home)
    advance(g, 50)
    g.command({ op: 'build', i: 0 })
    advance(g, 30)
    return pack(g, 0)
  }
  expect(run()).toBe(run())
})

test('versioned saves resume exactly and grant bounded offline income only while running', () => {
  const g = new Colony(42)
  advance(g, 40)
  const raw = pack(g, 0)
  const copy = unpack(raw, 1000)
  advance(g, 10)
  advance(copy, 10)
  expect(pack(copy, 0)).toEqual(pack(g, 0))
  expect(unpack(raw, 86400000).stock[0]).toBe(unpack(raw, 7200000).stock[0])
  expect(unpack(raw, 3600000).stock[0]).toBeGreaterThan(copy.stock[0])
  g.speed = 0
  expect(unpack(pack(g, 0), 3600000).stock).toEqual(g.stock)
  expect(() => unpack('{"version":2}')).toThrow()
})

test('staggered health, population limits, excavation and worker retraining', () => {
  const g = new Colony(123)
  g.stock[2] = 30
  g.command({ op: 'build', i: 2 })
  g.command({ op: 'build', i: 0 })
  expect(g.stock[2]).toBe(4)
  advance(g, 24)
  expect(g.rooms[2]).toBe(1)
  expect(g.counts[2]).toBeGreaterThan(0)
  g.command({ op: 'weight', i: 2, value: 100 })
  advance(g, 120)
  expect(g.counts[2]).toBeGreaterThan(10)
  expect(g.ants.length + g.eggs.length).toBeLessThanOrEqual(g.capacity)
  expect(g.counts.reduce((a, b) => a + b)).toBe(g.ants.length)
})

test('survival has a loss state and peaceful mode prevents raids', () => {
  const g = new Colony()
  g.ticks = 300 * HZ - 1
  g.tick()
  expect(g.enemies.length).toBe(1)
  advance(g, 80)
  expect(g.hp).toBe(0)
  const safe = new Colony()
  safe.command({ op: 'peace', i: 0 })
  safe.ticks = 300 * HZ - 1
  safe.tick()
  expect(safe.enemies).toHaveLength(0)
})

test('a colony can reach a flight from starting resources, inheriting speed and achievements', () => {
  const g = new Colony(1)
  g.command({ op: 'paint', i: 0, points: path })
  for (let i = 0; i < 600 && !g.won; i++) {
    for (const j of [0, 2, 1, 4, 5, 3]) g.command({ op: 'build', i: j })
    if (g.rooms[4]) {
      g.command({ op: 'specialize', i: 2 })
      g.command({ op: 'specialize', i: 1 })
      if (g.capacity === 60) g.command({ op: 'expand', i: 0 })
    }
    if (g.rooms[5] && g.nests.length === 1) g.command({ op: 'outpost', i: 0, points: [{ x: 400, y: 440 }] })
    advance(g, 1)
  }
  expect(g.specialty).toBe(2)
  expect(g.won).toBeTruthy()
  g.command({ op: 'flight', i: 0 })
  expect(g.biome).toBe(1)
  expect(g.genes).toBe(1)
  expect(g.rooms.some(Boolean)).toBeFalse()
  expect(g.awards).toContain('First harvest')
})

test('scouts and soldiers take separate orders, recall overrides them and repel turns ants back', () => {
  const g = new Colony()
  g.hatch(2)
  const soldier = g.ants.at(-1)!
  const scout = g.ants.find((a) => a.role === 1)!
  g.command({ op: 'paint', i: 1, points: path })
  const attack = soldier.path
  g.command({ op: 'paint', i: 3, points: path })
  expect(attack).toBeGreaterThan(0)
  expect(scout.path).not.toBe(attack)
  expect(soldier.path).toBe(attack)
  g.command({ op: 'paint', i: 2, points: [home] })
  expect(soldier.path).toBe(-1)
  g.command({ op: 'paint', i: 4, points: [{ x: 961, y: 500 }] })
  soldier.x = 950
  soldier.y = 500
  soldier.path = 0
  g.move(soldier)
  expect(soldier.x).toBeLessThan(950)
})

test('three ants move a carcass, engineers bridge water and research is capped', () => {
  const g = new Colony()
  const f = g.food[5]!
  for (const ant of g.ants.slice(0, 3)) {
    ant.x = f.x
    ant.y = f.y
    ant.goal = 5
    g.move(ant)
  }
  expect(f.x).toBeGreaterThan(350)
  g.rooms[4] = 1
  g.stock[4] = 100
  for (let i = 0; i < 5; i++) g.command({ op: 'evolve', i: 5 })
  expect(g.levels[5]).toBe(3)
  expect(g.stock[4]).toBe(85)
  g.hatch(5)
  const engineer = g.ants.at(-1)!,
    pond = g.ponds[0]!
  engineer.x = pond.x
  engineer.y = pond.y
  g.stock[2] = 8
  g.move(engineer)
  expect(pond.bridge).toBeTrue()
  expect(g.stock[2]).toBe(0)
})
