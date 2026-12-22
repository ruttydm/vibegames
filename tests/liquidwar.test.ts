import { expect, test } from 'bun:test'
import { existsSync, readdirSync } from 'node:fs'
import { Battle } from '../app/games/liquidwar/battle'
import { CLASSIC } from '../app/games/liquidwar/engine'
import { tilesOf } from '../app/games/liquidwar/look'
import { unpack, type BattleMap } from '../app/games/liquidwar/maps'
import { FIELDS, GENERALS, liquidwar, MODES, validOrder, validSetup } from '../app/games/liquidwar/room'
import { rollCall } from '../app/games/battle'

const engine = await WebAssembly.compile(await Bun.file('app/games/liquidwar/engine.wasm').arrayBuffer())
const files = 'public/games/liquidwar/'
const maps: BattleMap[] = await Bun.file(files + 'maps.json').json()
const floor = (id: string) => unpack(maps.find(map => map.id === id)!)

test('every map unpacks to a closed floor of the promised size', async () => {
  expect(new Set(maps.map(map => map.id)).size).toBe(maps.length)
  for (const map of maps) {
    const { w, h, open } = await unpack(map)
    expect(open.length).toBe(map.w * map.h)
    expect(open.reduce((sum, v) => sum + v, 0)).toBe(map.open)
    expect(map.by && map.licence && validSetup({ map: map.id, bots: 1, rules: CLASSIC })).toBeTruthy()
    let leaks = 0
    for (let x = 0; x < w; x++) leaks += open[x]! + open[(h - 1) * w + x]!
    for (let y = 0; y < h; y++) leaks += open[y * w]! + open[y * w + w - 1]!
    expect(leaks).toBe(0)
  }
})

test('every map has its textures, and every painting hangs on one map', () => {
  for (const map of maps) for (const tile of Object.values(tilesOf(map))) expect(existsSync(files + tile)).toBe(true)
  const paintings = maps.flatMap(map => map.painting ? [map.painting + '.png'] : [])
  expect(paintings.sort()).toEqual(readdirSync(files + 'paintings').sort())
})

// Checksums from the original Rust game, fed the same floors, keys and rules, computer players included.
test.each([
  ['2d', 4, 1, 1000, [8, 8, 8, 8, 16, 1], [1859362605, 4125409753, 3564907558, 1556585625, 38893514, 1365845267]],
  ['world1', 32, 2, 600, [8, 8, 8, 8, 16, 1], [3525872869, 1531876835, 2055190284, 1909858697, 2307958694, 980516601]],
  ['skull', 12, 1, 600, [20, 4, 30, 12, 24, 3], [3936510960, 1309883596, 2582237550, 2192802500, 2964080037, 2187524479]],
  ['empty', 3, 0, 2000, [12, 2, 8, 12, 8, 1], [1713972374, 3806988304]]
])('the battle matches the original on %s', async (id, teams, people, ticks, set, sums) => {
  const [attack, defense, health, influence, army, speed] = set as [number, number, number, number, number, number]
  const rules = { attack, defense, health, influence, army, speed }
  const battle = await Battle.open(engine, await floor(id), { seed: 12345, names: Array(teams).fill(''), people, rules })
  const seen = [battle.checksum()]
  for (let i = 0; i < ticks && battle.won < 0; i++) {
    for (let t = 0; t < people; t++) battle.lead(t, Math.imul((Math.trunc(i / 40) + 1) * (t * 7 + 3), 2654435761) >>> 28)
    battle.step()
    if ((i + 1) % (ticks / 5) === 0 || battle.won >= 0) seen.push(battle.checksum())
  }
  expect(seen).toEqual(sums)
  if (id === 'empty') expect([battle.won, battle.clock]).toEqual([1, 291])
})

test('a cursor walks to a tapped spot at the speed of the keys, and stops right on it', async () => {
  const battle = await Battle.open(engine, await floor('2d'), { seed: 1, names: ['', ''], people: 2, rules: { ...CLASSIC, speed: 4 } })
  const cursor = battle.cursors[0]!, { x, y } = cursor
  battle.lead(0, [x + 30, y + 7])
  battle.step()
  expect([cursor.x, cursor.y]).toEqual([x + 4, y + 4])
  for (let i = 0; i < 20; i++) battle.step()
  expect([cursor.x, cursor.y]).toEqual([x + 30, y + 7])
  battle.speed = 1
  battle.lead(0, 0)
  battle.step()
  expect([cursor.x, cursor.y]).toEqual([x + 30, y + 7])
  battle.lead(0, [x, y])
  battle.step()
  expect([cursor.x, cursor.y]).toEqual([x + 29, y + 6])
})

test('the nearest floor to a wall is floor, and floor stays where it is', async () => {
  const { w, h, open } = await floor('2d')
  const battle = await Battle.open(engine, { w, h, open }, { seed: 1, names: ['', ''], people: 2, rules: CLASSIC })
  for (let y = 1; y < h; y += 17) {
    for (let x = 1; x < w; x += 13) {
      const [nx, ny] = battle.near(x, y)
      expect(open[ny * w + nx]).toBe(1)
      if (open[y * w + x]) expect([nx, ny]).toEqual([x, y])
    }
  }
})

test('the computer takes over from a player who left, the same way in every browser', async () => {
  const play = async (quits: boolean) => {
    const battle = await Battle.open(engine, await floor('2d'), { seed: 9, names: ['', '', ''], people: 2, rules: CLASSIC })
    battle.lead(1, [60, 60])
    for (let i = 0; i < 30; i++) battle.step()
    if (quits) battle.hand(1, true)
    const { x, y } = battle.cursors[1]!
    for (let i = 0; i < 400; i++) battle.step()
    return { moved: Math.hypot(battle.cursors[1]!.x - x, battle.cursors[1]!.y - y), sum: battle.checksum() }
  }
  const left = await play(true)
  expect(left).toEqual(await play(true))
  expect(left.sum).not.toBe((await play(false)).sum)
  expect(left.moved).toBeGreaterThan(5)
})

test('public battles go through every map in every mode, with valid settings', () => {
  const turns = FIELDS.length * MODES.length
  const seen = new Set<string>()
  for (let turn = 0; turn < turns; turn++) {
    const { name, about, setup } = liquidwar.open(turn)
    expect(validSetup(setup)).toEqual(setup)
    expect(maps.find(map => map.id === setup.map)?.name).toBe(name)
    seen.add(name + about)
  }
  expect(seen.size).toBe(turns)
})

test('room settings are checked and teams fill up with generals', () => {
  const setup = { map: 'world1', bots: 3, rules: { ...CLASSIC } }
  expect(validSetup(setup)).toEqual(setup)
  for (const bad of [null, {}, { ...setup, map: '../x' }, { ...setup, bots: 32 }, { ...setup, rules: { ...CLASSIC, speed: 0 } }, { ...setup, rules: { ...CLASSIC, army: 33 } }]) {
    expect(validSetup(bad)).toBeNull()
  }
  expect([0, 15, [1, 1], 16, -1, [0, 5], [1], 'x', null].map(validOrder)).toEqual([true, true, true, false, false, false, false, false, false])
  expect(rollCall(['Ann'], 2, GENERALS)).toEqual(['Ann', 'Clovis', 'Henri IV'])
  expect(rollCall(['Ann', 'Bo'], 31, GENERALS)).toHaveLength(32)
})
