import { expect, test } from 'bun:test'
import { PUBLIC } from '../app/utils/matches'
import { BUILD, CANCEL, FENCE, Feud, gap, GATHER, GATHERING, HOME, JOB, MARCH, MEET, REST, sides, TARGET, TRAIN, type Building, type Order, type Unit } from '../app/games/mudcrowns/engine'
import { flood, GRASS, growLand, MAPS } from '../app/games/mudcrowns/land'
import { place } from '../app/games/mudcrowns/lords'
import { LORDS, mudcrowns, validOrder, validSetup } from '../app/games/mudcrowns/room'
import { AGE, ARCHER, BLADES, BUILDINGS, CASTLE, CATAPULT, FARM, FOOD, GOLD, HALL, HOUSE, KNIGHT, MONK, RAM, RATE, SMITHY, SPEAR, STONE, STORE, SWORD, TOWER, UNITS, VILLAGER, WALL, WOOD } from '../app/games/mudcrowns/rules'
import { Sight } from '../app/games/mudcrowns/sight'

const run = (feud: Feud, seconds: number) => {
  for (let i = 0; i < seconds * RATE; i++) feud.step()
}
const of = (feud: Feud, team: number, kind: number) => feud.units.filter(u => u.team === team && u.kind === kind)
const hall = (feud: Feud, team: number) => feud.buildings.find(b => b.team === team && b.kind === HALL)!
const at = (feud: Feud, x: number, y: number) => Math.floor(y) * feud.size + Math.floor(x)
/** Two people who do nothing by themselves */
const quiet = (seed = 1, map = 'meadow') => new Feud(map, 2, 2, seed)
const make = (feud: Feud) => feud as unknown as { recruit: (team: number, kind: number, x: number, y: number) => Unit; raise: (team: number, kind: number, x: number, y: number, built: boolean) => Building }
const state = ({ tick, units, buildings, towns, won }: Feud) => JSON.stringify([tick, won, units.map(u => [u.id, u.x, u.y, u.hp, u.task]), buildings.map(b => [b.id, b.hp, b.built, b.queue]), towns.map(t => [t.store, t.age, t.kills])])

test('the same seed and orders give the same battle, also when the computer takes over', () => {
  const play = (peek: boolean) => {
    const feud = new Feud('crag', 4, 2, 77, 0, 2)
    for (let i = 0; i < 4200; i++) {
      if (i === 20) feud.lead(0, [TRAIN, VILLAGER, 0])
      if (i === 60) feud.lead(1, [JOB, GOLD])
      if (i === 300) feud.hand(0, true)
      if (i === 2400) feud.hand(0, false)
      // Looking at the map must not change it.
      if (peek && i % 50 === 0) place(feud, HOUSE, 20, 20, 0, 8, 0, () => 0.3)
      feud.step()
    }
    return state(feud)
  }
  expect(play(true)).toBe(play(false))
})

test('the engine uses no maths that browsers round differently', async () => {
  for (const file of ['engine', 'land', 'lords', 'rules']) {
    const text = (await Bun.file(`app/games/mudcrowns/${file}.ts`).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect(text.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|hypot|pow|exp|log\w*|cbrt)|\*\*|Date\.|performance\./g)).toBeNull()
  }
})

test('every town starts with the same things in reach, and nobody is cut off', () => {
  for (const { id } of MAPS) for (const towns of [2, 3, 5, 8]) for (let seed = 1; seed < 9; seed++) {
    const land = growLand(id, towns, seed * 131), { size, kind, ground } = land
    expect(land.homes.length).toBe(towns)
    const open = flood(size, t => ground[t] === GRASS && kind[t]! < 0, land.homes[0]!)
    for (const [x, y] of land.homes) {
      expect(open[Math.floor(y) * size + Math.floor(x)]).toBe(1)
      const near = [0, 0, 0, 0]
      for (let t = 0; t < kind.length; t++) if (kind[t]! >= 0 && gap(x, y, t % size + 0.5, Math.floor(t / size) + 0.5) < 11) near[kind[t]!]!++
      expect(near[FOOD]).toBeGreaterThanOrEqual(5)
      expect(near[WOOD]).toBeGreaterThanOrEqual(10)
      expect(near[GOLD]).toBeGreaterThanOrEqual(3)
      expect(near[STONE]).toBeGreaterThanOrEqual(2)
      // The hall itself stands free.
      for (let dy = -2; dy < 2; dy++) for (let dx = -2; dx < 2; dx++) expect(kind[Math.floor(y + dy) * size + Math.floor(x + dx)]).toBe(-1)
    }
  }
})

test('villagers start working, bring things home and can be moved to other work', () => {
  const feud = quiet(), { store } = feud.towns[0]!
  run(feud, 60)
  expect(store[FOOD]).toBeGreaterThan(250)
  expect(store[WOOD]).toBeGreaterThan(220)
  const before = of(feud, 0, VILLAGER).filter(u => u.trade === GOLD).length
  feud.lead(0, [JOB, GOLD])
  expect(of(feud, 0, VILLAGER).filter(u => u.trade === GOLD).length).toBe(before + 1)
  run(feud, 40)
  expect(store[GOLD]).toBeGreaterThan(100)
  // You can't send someone else's.
  const theirs = of(feud, 1, VILLAGER)[0]!, tile = theirs.tile
  feud.lead(0, [GATHER, at(feud, 2, 2), theirs.id])
  expect(theirs.tile).toBe(tile)
})

test('a mine never stops, so a long battle can go on', () => {
  const feud = quiet(3), { left } = feud.land
  for (let t = 0; t < left.length; t++) if (feud.land.kind[t] === GOLD) left[t] = 0
  feud.lead(0, [JOB, GOLD])
  run(feud, 90)
  expect(feud.towns[0]!.store[GOLD]).toBeGreaterThan(100)
})

test('building costs wood, takes a villager and makes room', () => {
  const feud = quiet(), town = feud.towns[0]!, home = hall(feud, 0), [x, y] = place(feud, HOUSE, home.x, home.y, 3, 8, 1)!
  const beds = town.beds
  feud.lead(0, [BUILD, HOUSE, y * feud.size + x])
  expect(town.store[WOOD]).toBe(150)
  // Not twice in the same place, and not without the age for it.
  feud.lead(0, [BUILD, HOUSE, y * feud.size + x])
  const [cx, cy] = place(feud, CASTLE, home.x, home.y, 4, 12, 1)!
  feud.lead(0, [BUILD, CASTLE, cy * feud.size + cx])
  expect(feud.buildings.filter(b => b.team === 0).length).toBe(2)
  run(feud, 25)
  expect(town.beds).toBe(beds + BUILDINGS[HOUSE]!.beds!)
  expect(of(feud, 0, VILLAGER).every(u => u.task !== REST)).toBe(true)
  // What isn't finished can be taken back.
  const [sx, sy] = place(feud, STORE, home.x, home.y, 4, 12, 1)!, wood = town.store[WOOD]
  feud.lead(0, [BUILD, STORE, sy * feud.size + sx])
  feud.lead(0, [CANCEL, feud.buildings.at(-1)!.id])
  expect(town.store[WOOD]).toBe(wood)
  feud.step()
  expect(feud.buildings.some(b => b.team === 0 && b.kind === STORE)).toBe(false)
})

test('a farm feeds one villager for good', () => {
  const feud = quiet(), town = feud.towns[0]!, home = hall(feud, 0), [x, y] = place(feud, FARM, home.x, home.y, 3, 9, 0)!
  feud.lead(0, [BUILD, FARM, y * feud.size + x, of(feud, 0, VILLAGER)[0]!.id])
  run(feud, 15)
  const farm = feud.buildings.find(b => b.kind === FARM)!
  expect(feud.ploughed(farm)).toBe(true)
  const farmer = feud.unit(farm.farmer)!
  feud.lead(0, [TARGET, farm.id, ...of(feud, 0, VILLAGER).filter(u => u !== farmer).map(u => u.id)])
  expect(feud.unit(farm.farmer)).toBe(farmer)
  const food = town.store[FOOD]
  run(feud, 60)
  expect(farmer.task === GATHERING || farmer.load > 0).toBe(true)
  expect(town.store[FOOD]).toBeGreaterThan(food + 20)
})

test('training waits for room, and can be taken back', () => {
  const feud = quiet(), town = feud.towns[0]!, home = hall(feud, 0)
  town.store = [2000, 2000, 2000, 2000]
  for (let i = 0; i < 9; i++) feud.lead(0, [TRAIN, VILLAGER, 0])
  expect(home.queue.length).toBe(8)
  expect(town.store[FOOD]).toBe(1600)
  feud.lead(0, [CANCEL, home.id])
  expect(town.store[FOOD]).toBe(1650)
  run(feud, 80)
  expect(town.heads).toBe(town.beds)
  expect(home.queue.length).toBeGreaterThan(0)
  // No barracks, no soldiers
  feud.lead(0, [TRAIN, SPEAR, 0])
  expect(feud.buildings.every(b => !b.queue.includes(SPEAR))).toBe(true)
  // New villagers go where you point
  const gold = feud.closest(home.x, home.y, GOLD, 12)[0]
  feud.lead(0, [MEET, home.id, gold])
  town.beds = 40
  make(feud).raise(0, HOUSE, ...place(feud, HOUSE, home.x, home.y, 4, 9, 1)!, true)
  const count = of(feud, 0, VILLAGER).filter(u => u.trade === GOLD).length
  run(feud, 20)
  expect(of(feud, 0, VILLAGER).filter(u => u.trade === GOLD).length).toBeGreaterThan(count)
})

test('ages open new buildings, and the smithy makes blades sharper', () => {
  const feud = quiet(), town = feud.towns[0]!, home = hall(feud, 0)
  town.store = [3000, 3000, 3000, 3000]
  feud.lead(0, [TRAIN, AGE, 0])
  feud.lead(0, [TRAIN, AGE, 0])
  expect(home.queue).toEqual([AGE])
  run(feud, 30)
  expect(town.age).toBe(1)
  make(feud).raise(0, SMITHY, ...place(feud, SMITHY, home.x, home.y, 4, 9, 1)!, true)
  feud.lead(0, [TRAIN, BLADES, 0])
  run(feud, 24)
  expect(town.blades).toBe(1)
  // The second level needs the Crown Age.
  expect(feud.price(town, BLADES)).toBeUndefined()
  feud.lead(0, [TRAIN, AGE, 0])
  run(feud, 47)
  expect(town.age).toBe(2)
  expect(feud.price(town, AGE)).toBeUndefined()
  expect(feud.price(town, BLADES)).toBeDefined()
})

/** Two groups in the open. Returns what is left of each, in resources. */
function clash(a: number, na: number, b: number, nb: number) {
  const feud = quiet(4), mid = feud.size / 2, sum = (kind: number) => UNITS[kind]!.cost.reduce((x, n) => x + n, 0)
  feud.land.kind.fill(-1)
  feud.grid.fill(0)
  const put = (team: number, kind: number, n: number, y: number) => Array.from({ length: n }, (_, i) => make(feud).recruit(team, kind, mid - n / 2 + i * 0.9, y).id)
  const one = put(0, a, na, mid - 4), two = put(1, b, nb, mid + 4)
  feud.lead(0, [MARCH, mid * 10, mid * 10 + 30, ...one])
  feud.lead(1, [MARCH, mid * 10, mid * 10 - 30, ...two])
  run(feud, 60)
  const left = (ids: number[], kind: number) => ids.filter(id => feud.unit(id)).length * sum(kind)
  return [left(one, a), left(two, b)] as const
}
test('spears stop knights, swords beat spears, knights ride down archers', () => {
  for (const [better, n, worse, m] of [[SPEAR, 12, KNIGHT, 6], [SWORD, 8, SPEAR, 10], [KNIGHT, 5, ARCHER, 9], [CATAPULT, 2, SPEAR, 4]] as const) {
    const [left, gone] = clash(better, n, worse, m)
    expect(left).toBeGreaterThan(gone)
    expect(gone).toBe(0)
  }
})

test('a monk talks an enemy over, and heals friends', () => {
  const feud = quiet(4), mid = feud.size / 2
  feud.land.kind.fill(-1)
  feud.grid.fill(0)
  const monk = make(feud).recruit(0, MONK, mid, mid), peasant = make(feud).recruit(1, VILLAGER, mid + 4, mid)
  feud.lead(0, [TARGET, peasant.id, monk.id])
  run(feud, 8)
  expect(peasant.team).toBe(0)
  const knight = make(feud).recruit(0, KNIGHT, mid, mid + 1)
  knight.hp = 60
  run(feud, 12)
  expect(knight.hp).toBeGreaterThan(70)
})

test('your own people walk through your wall, others have to break it', () => {
  const feud = quiet(4), { size } = feud, mid = Math.floor(size / 2)
  feud.land.kind.fill(-1)
  feud.grid.fill(1)
  // A corridor with a wall across
  for (let y = mid - 8; y < mid + 8; y++) for (let x = mid - 1; x < mid + 2; x++) feud.grid[y * size + x] = 0
  feud.buildings = feud.buildings.filter(b => b.kind === HALL)
  feud.towns[0]!.store = [0, 0, 0, 500]
  feud.lead(0, [FENCE, mid * size + mid - 1, mid * size + mid + 1])
  const walls = feud.buildings.filter(b => b.kind === WALL)
  expect(walls.length).toBe(3)
  expect(feud.towns[0]!.store[STONE]).toBe(485)
  for (const wall of walls) Object.assign(wall, { built: 1, hp: 200 })
  const friend = make(feud).recruit(0, SPEAR, mid + 0.5, mid - 5)
  feud.lead(0, [MARCH, mid * 10 + 5, mid * 10 + 60, friend.id])
  run(feud, 9)
  expect(friend.y).toBeGreaterThan(mid + 4)
  friend.hp = 0
  const foe = make(feud).recruit(1, SWORD, mid + 0.5, mid - 7)
  feud.lead(1, [MARCH, mid * 10 + 5, mid * 10 + 60, foe.id])
  run(feud, 9)
  expect(foe.y).toBeLessThan(mid + 0.5)
  run(feud, 150)
  expect(foe.y).toBeGreaterThan(mid + 4)
  expect(feud.buildings.filter(b => b.kind === WALL).length).toBeLessThan(3)
})

test('rams break a hall, and a town without a hall is out', () => {
  const feud = new Feud('meadow', 3, 3, 9), home = hall(feud, 1)
  const rams = Array.from({ length: 5 }, (_, i) => make(feud).recruit(0, RAM, home.x - 3 + i, home.y + 4).id)
  feud.lead(0, [TARGET, home.id, ...rams])
  run(feud, 45)
  expect(feud.towns[1]!.gone).toBe(true)
  expect(feud.units.some(u => u.team === 1)).toBe(false)
  expect(feud.buildings.some(b => b.team === 1)).toBe(false)
  expect(feud.won).toBe(-1)
  // Nothing listens to a fallen town.
  feud.lead(1, [TRAIN, VILLAGER, 0])
  hall(feud, 2).hp = 0
  feud.step()
  expect(feud.won).toBe(0)
  const { tick } = feud
  feud.step()
  expect(feud.tick).toBe(tick)
})

test('towers shoot, and a second hall keeps a town alive', () => {
  const feud = quiet(4), home = hall(feud, 0)
  const [x, y] = place(feud, TOWER, home.x, home.y, 5, 9, 1)!, tower = make(feud).raise(0, TOWER, x, y, true), foe = make(feud).recruit(1, SPEAR, tower.x + 3, tower.y)
  run(feud, 20)
  expect(feud.unit(foe.id)).toBeUndefined()
  make(feud).raise(0, HALL, ...place(feud, HALL, home.x, home.y, 5, 14, 1)!, true)
  home.hp = 0
  feud.step()
  expect(feud.towns[0]!.gone).toBe(false)
  expect(feud.won).toBe(-1)
})

test('sides: alone, together against the computer, or two', () => {
  expect(sides(4, 2, 0)).toEqual([0, 1, 2, 3])
  expect(sides(4, 2, 1)).toEqual([0, 0, 1, 1])
  expect(sides(5, 2, 2)).toEqual([0, 1, 0, 1, 0])
  // Nobody to fight together, so against each other
  expect(new Set(sides(3, 3, 1)).size).toBe(3)
  const feud = new Feud('lake', 4, 2, 5, 1)
  hall(feud, 2).hp = 0
  feud.step()
  expect(feud.won).toBe(-1)
  hall(feud, 3).hp = 0
  feud.step()
  expect(feud.won).toBe(0)
})

test('computer lords finish their wars, and a hard one beats an easy one', () => {
  let hard = 0
  for (const [map, seed] of [['meadow', 1], ['wood', 2], ['lake', 3]] as const) {
    const feud = new Feud(map, 2, 0, seed)
    feud.towns[0]!.skill = 0
    feud.towns[1]!.skill = 2
    while (feud.won < 0 && feud.tick < 60 * 60 * RATE) feud.step()
    expect(feud.won).not.toBe(-1)
    hard += feud.won
  }
  expect(hard).toBeGreaterThanOrEqual(2)
  const crowd = new Feud('crag', 8, 0, 6)
  run(crowd, 600)
  expect(crowd.units.length).toBeGreaterThan(80)
  for (const { store, heads } of crowd.towns) {
    expect(Math.min(...store)).toBeGreaterThanOrEqual(0)
    expect(heads).toBeLessThanOrEqual(crowd.limit + 8)
  }
  for (const u of crowd.units) expect(Number.isFinite(u.x + u.y + u.hp)).toBe(true)
}, 20000)

test('the server only passes on orders that make sense', () => {
  const good: Order[] = [[MARCH, 10, 20, 5], [TARGET, 7, 5, 6], [TRAIN, 0, 0], [JOB, 1], [FENCE, 3, 9], [HOME, 4]]
  for (const order of good) expect(validOrder(order)).toBe(true)
  for (const bad of [null, 5, [], [0], [10, 1], [-1, 2], [0, 1.5, 2], [0, '1', 2], [0, -4, 2], Array(90).fill(1), [[0, 1]]]) expect(validOrder(bad)).toBe(false)
  const setup = { map: 'meadow', bots: 3, skill: 1, pact: 0 }
  expect(validSetup(setup)).toEqual(setup)
  for (const change of [{ map: 'moon' }, { bots: 8 }, { bots: -1 }, { skill: 3 }, { pact: 3 }, { pact: true }]) expect(validSetup({ ...setup, ...change })).toBeNull()
  // Whatever gets through can't break the engine.
  const feud = quiet(2), rnd = (n: number) => Math.floor(Math.random() * n)
  for (let i = 0; i < 4000; i++) {
    const order = [rnd(10), rnd(i % 2 ? 60 : 3000), rnd(i % 3 ? 2000 : 30), ...Array.from({ length: rnd(5) }, () => rnd(40))]
    if (validOrder(order)) feud.lead(rnd(2), order)
    feud.step()
  }
  expect(feud.tick).toBeGreaterThan(0)
})

test('every public battle has a map, lords with names and a full table', () => {
  expect(PUBLIC).toBe('PUBLIC')
  for (let turn = 0; turn < 12; turn++) {
    const { size, setup } = mudcrowns.open(turn)
    expect(validSetup(setup)).toEqual(setup)
    expect(size).toBeLessThanOrEqual(LORDS.length)
  }
  expect(new Set(LORDS).size).toBe(mudcrowns.seats)
})

test('a TV between rivals keeps an army hidden until another side sees it', () => {
  const feud = quiet(), home = hall(feud, 0), foe = hall(feud, 1), sight = new Sight(feud, -1, 2)
  const spear = make(feud).recruit(0, SPEAR, home.x + 3, home.y), smithy = make(feud).raise(0, SMITHY, Math.round(home.x) - 6, Math.round(home.y), true)
  feud.step()
  sight.look()
  expect(sight.side).toBe(-1)
  expect(sight.spots(spear, spear.x, spear.y)).toBeFalse()
  expect(sight.shows(smithy)).toBeFalse()
  // The land, the homes and the villagers are no secret.
  expect([home, foe].every(b => sight.shows(b))).toBeTrue()
  expect(feud.units.filter(u => u.kind === VILLAGER).every(u => sight.spots(u, u.x, u.y))).toBeTrue()
  expect(sight.ours(0)).toBeFalse()
  // Next to the other hall, the other side sees the soldier, and so does the TV.
  spear.x = foe.x + 3
  spear.y = foe.y
  for (let i = 0; i < 3; i++) feud.step()
  sight.look()
  expect(sight.spots(spear, spear.x, spear.y)).toBeTrue()
  expect(sight.shows(smithy)).toBeFalse()
})

test('a TV with everybody on one side shows what they see together', () => {
  // One person against the computer, and two friends against it
  for (const [people, pact] of [[1, 0], [2, 1]] as const) {
    const feud = new Feud('meadow', 3, people, 5, pact), sight = new Sight(feud, -1, people)
    feud.step()
    sight.look()
    expect(sight.side).toBe(0)
    for (let team = 0; team < 3; team++) {
      const { x, y } = hall(feud, team), friend = team < people
      expect(sight.sees(x, y)).toBe(friend)
      expect(sight.shows(hall(feud, team))).toBe(friend)
      expect(sight.ours(team)).toBe(friend)
    }
  }
})
