import { expect, test } from 'bun:test'
import { HZ, World, defaultSettings, tile, center, W, H } from '../app/games/evosim/engine'
import { mutate, template, validDNA } from '../app/games/evosim/genome'
import { validWorld, validExperiment } from '../app/games/evosim/vault'

function advance(w: World, steps: number) {
  for (let i = 0; i < steps; i++) w.step()
}
const start = { mode: 'Sandbox', seed: 2 } as const
const brush = { radius: 60, x: W / 2, y: H / 2, angle: 0, tool: 1 }

test('founders can divide in a seeded ecosystem without replacements', () => {
  for (const seed of [1, 2, 3]) {
    const w = new World({ ...start, seed })
    expect(new Set(w.s.land.map((p) => p.zone)).size).toBe(8)
    advance(w, 30 * HZ)
    expect(w.s.births).toBeGreaterThan(0)
    expect(w.s.animals.length).toBeGreaterThan(0)
    expect(w.s.animals.length).toBe(50 + w.s.births - w.s.deaths)
    expect(w.s.parents.slice(1).filter((id) => id === 0)).toHaveLength(50)
    expect(validWorld(w.s)).toBe(true)
  }
})
test('observing a swimmer and resuming a serialized world preserve the simulation', () => {
  const w = new World(start)
  advance(w, 130)
  const copy = new World(start, JSON.parse(JSON.stringify(w.s)))
  w.inspect(w.s.animals[0]!.id)
  expect(w.signals.length).toBeGreaterThan(20)
  for (const world of [w, copy]) {
    world.paint({ ...brush, tool: 7 })
    advance(world, 135)
  }
  expect(w.s).toEqual(copy.s)
})
test('mutating a brain repeatedly preserves forward-only wiring and valid body geometry', () => {
  const w = new World(start)
  let d = template()
  for (let i = 0; i < 800; i++) {
    d = mutate(d, w.random)
    expect(validDNA(d)).toBe(true)
  }
  expect(d.brain.hidden).toBeGreaterThan(0)
})
test('the mutation slider controls inheritance and following finds surviving offspring', () => {
  for (const mutation of [0, 1]) {
    const w = new World({ ...start, mode: 'Evolution', settings: { ...defaultSettings, mutation } })
    const parent = w.s.animals[0]!
    parent.cooldown = 0
    parent.energy = 150
    w.step()
    expect(w.s.strains.length).toBe(1 + mutation)
    parent.energy = 0
    w.removeDead()
    expect(w.follow(parent.id)?.parent).toBe(parent.id)
    expect(w.s.land[tile(parent.x, parent.y)]!.deaths).toBe(1)
    w.s.animals[0]!.energy = 0
    advance(w, 5 * HZ)
    expect(w.s.animals.length).toBe(0)
    expect(w.s.result).toContain('Extinction')
  }
})
test('sensing finds food on either side of a tile boundary and mouth placement affects eating', () => {
  for (const direction of [-1, 1]) {
    const w = new World({ ...start, mode: 'Evolution' })
    for (const p of w.s.land) p.plants = 0
    const a = w.s.animals[0]!
    a.x = W / 2 + direction
    a.y = H / 2 + 32
    const food = tile(a.x - direction * 2, a.y)
    w.s.land[food]!.plants = 2
    w.indexAnimals()
    expect(w.sense(a).food).toBe(food)
    const p = center(food)
    a.x = p.x - 30
    a.angle = direction === 1 ? 0 : Math.PI
    a.age = 4
    w.step()
    expect(a.meals).toBe(direction === 1 ? 1 : 0)
  }
})
test('armor mitigates incoming attacks and sanctuary prevents them', () => {
  function loss(group: number, safe = false) {
    const w = new World(start)
    const predator = w.s.animals[1]!,
      prey = w.s.animals[group]!
    Object.assign(predator, { x: W / 2, y: H / 2, angle: 0, age: 5 })
    Object.assign(prey, { x: W / 2 + 20, y: H / 2, age: 40, energy: 100 })
    if (safe) w.paint({ ...brush, tool: 10 })
    w.indexAnimals()
    w.act({ ...w.sense(predator), victim: prey, bite: true })
    return 100 - prey.energy
  }
  expect(loss(0)).toBeGreaterThan(loss(3))
  expect(loss(3)).toBeGreaterThan(0)
  expect(loss(0, true)).toBe(0)
})
test('only sandbox allows brushes and arena resolves at two minutes', () => {
  const w = new World({ ...start, mode: 'Arena' })
  const before = structuredClone(w.s)
  w.paint({ ...brush, tool: 9 })
  expect(w.s).toEqual(before)
  w.s.tick = 120 * HZ - 1
  w.step()
  expect(w.s.result).toBe('Draw')
  w.step()
  expect(w.s.tick).toBe(120 * HZ)
})
test('imports reject broken references and invalid challenge numbers', () => {
  const w = new World(start)
  expect(validExperiment(start)).toBe(true)
  expect(validExperiment({ ...start, challenge: 42 })).toBe(false)
  w.s.strains[0]!.zone = -1
  expect(validWorld(w.s)).toBe(false)
  w.s.strains[0]!.zone = 0
  w.s.parents[1] = 1
  expect(validWorld(w.s)).toBe(false)
})

test('overlapping swimmers separate symmetrically and occupied water stays passable', () => {
  const w = new World(start)
  const a = w.s.animals[0]!
  const b = w.spawn(a.x, a.y, 0)
  w.indexAnimals()
  const left = w.sense(a).separationX
  expect(left).toBeLessThan(0)
  expect(w.sense(b).separationX).toBe(-left)
  w.paint({ ...brush, tool: 2 })
  expect(w.s.land[tile(a.x, a.y)]!.rock).toBe(false)
})
