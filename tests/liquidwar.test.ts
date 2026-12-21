import { expect, test } from 'bun:test'
import { Battle, RATE } from '../app/games/liquidwar/battle'
import { LiquidWar } from '../app/games/liquidwar/engine'
import { unpack, type BattleMap } from '../app/games/liquidwar/maps'
import { rollCall, validSetup } from '../app/games/liquidwar/room'

const maps: BattleMap[] = await Bun.file('public/games/liquidwar/maps.json').json()
const floor = (id: string) => unpack(maps.find(map => map.id === id)!)

test('every map unpacks to a closed floor of the promised size', async () => {
  expect(new Set(maps.map(map => map.id)).size).toBe(maps.length)
  for (const map of maps) {
    const { w, h, open } = await unpack(map)
    expect(open.length).toBe(map.w * map.h)
    expect(open.reduce((sum, v) => sum + v, 0)).toBe(map.open)
    expect(map.by && map.licence && validSetup({ map: map.id, bots: 1, minutes: 3 })).toBeTruthy()
    let leaks = 0
    for (let x = 0; x < w; x++) leaks += open[x]! + open[(h - 1) * w + x]!
    for (let y = 0; y < h; y++) leaks += open[y * w]! + open[y * w + w - 1]!
    expect(leaks).toBe(0)
  }
})

// Checksums from the original Rust engine, fed the same floors and the same keys.
test.each([
  ['2d', 4, 1200, [1859362605, 2921496741, 1701190889, 611176543, 83044167]],
  ['world1', 8, 1200, [2778755277, 1539492427, 2964938205, 1850256561, 1896793301]],
  ['spiral', 2, 400, [3896024335, 1924763304, 897492026, 902452642, 68004869]]
])('the engine matches the original on %s', async (id, teams, ticks, sums) => {
  const war = new LiquidWar(await floor(id), teams)
  const seen = [war.checksum()]
  for (let i = 0; i < ticks; i++) {
    war.cursors.forEach((c, t) => {
      if (c.active) c.keys = Math.imul((Math.trunc(i / 40) + 1) * (t * 7 + 3), 2654435761) >>> 28
    })
    war.tick()
    if ((i + 1) % (ticks / 4) === 0) seen.push(war.checksum())
  }
  expect(seen).toEqual(sums)
})

test('two browsers with the same orders and keys fight the same battle', async () => {
  const orders = { seed: 42, names: ['Ann', 'Bo', 'Attila'], people: 2, minutes: 2 }
  const [a, b] = [new Battle(await floor('2d'), orders), new Battle(await floor('2d'), orders)]
  for (const battle of [a, b]) {
    for (let i = 0; i < 1500; i++) {
      if (i % 90 === 0) battle.cursors[0]!.keys = [1, 2, 6, 8][i / 90 % 4]!
      if (i === 600) battle.enlist(1)
      battle.step()
    }
  }
  expect(a.checksum()).toBe(b.checksum())
  expect(a.count.reduce((x, y) => x + y)).toBe(a.army)
})

test('a round ends at the time limit, and the biggest army wins it', async () => {
  const battle = new Battle(await floor('2d'), { seed: 7, names: ['Ann', 'Attila'], people: 1, minutes: 1 })
  for (let i = 0; i < 61 * RATE && battle.won < 0; i++) battle.step()
  expect(battle.won).toBe(battle.count[0]! >= battle.count[1]! ? 0 : 1)
  expect(battle.played).toBeLessThanOrEqual(60 * RATE)
})

test('room settings are checked and teams fill up with generals', () => {
  expect(validSetup({ map: 'world1', bots: 3, minutes: 3 })).toEqual({ map: 'world1', bots: 3, minutes: 3 })
  for (const bad of [null, {}, { map: '../x', bots: 1, minutes: 3 }, { map: 'x', bots: 8, minutes: 3 }, { map: 'x', bots: 1, minutes: 60 }]) {
    expect(validSetup(bad)).toBeNull()
  }
  expect(rollCall(['Ann', 'Attila'], 7, 8)).toHaveLength(8)
  expect(new Set(rollCall(['Ann', 'Attila'], 7, 8)).size).toBe(8)
})
