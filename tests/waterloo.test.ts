import { expect, test } from 'bun:test'
import { rollCall } from '../app/games/battle'
import { ATTACK, BREAKING, CHARGE_AT, FARM, FIELDS, FOOT, FORM, GRASS, GUNS, H, HALT, HORSE, KINDS, LINE, MOVE, RATE, sides, SQUARE, STREAM, W, WaterlooBattle, type Regiment } from '../app/games/waterloo/engine'
import { lineUp, marchTo, together } from '../app/games/waterloo/orders'
import { GENERALS, validOrder, validSetup, waterloo } from '../app/games/waterloo/room'

const plain = FIELDS.find(({ id }) => id === 'plain')!
const run = (battle: WaterlooBattle, seconds: number) => {
  for (let i = 0; i < seconds * RATE; i++) battle.step()
}
/** Only these regiments are left, where you put them, and nobody leads them. */
function duel(...list: [side: number, kind: number, x: number, y: number, dir?: number][]) {
  const battle = new WaterlooBattle(plain, 2, 2, 5)
  const used: Regiment[] = []
  for (const [side, kind, x, y, dir = side ? 1 : -1] of list) {
    const r = battle.regiments.find(r => r.side === side && r.kind === kind && !used.includes(r))!
    Object.assign(r, { x, y, fx: 0, fy: dir })
    used.push(r)
  }
  for (const r of battle.regiments) if (!used.includes(r)) r.gone = true
  battle.strength = () => 1
  return [battle, ...used] as const
}

test('the same seed and orders give the same battle, and one side always breaks', () => {
  const play = () => {
    const battle = new WaterlooBattle(FIELDS[0]!, 4, 1, 42)
    while (battle.won === -1 && battle.tick < 900 * RATE) {
      if (battle.tick === 100) battle.lead(0, [[MOVE, 0, 300, 420, 0, -100], [HALT, 1]])
      if (battle.tick === 400) battle.hand(0, true)
      battle.step()
    }
    return battle
  }
  const battle = play()
  expect(battle.won).toBeGreaterThanOrEqual(0)
  expect(battle.strength(1 - battle.won)).toBeLessThanOrEqual(BREAKING)
  expect(battle.checksum()).toBe(play().checksum())
})

test('both armies are the same and every general gets regiments', () => {
  for (const field of FIELDS) {
    for (let teams = 2; teams <= 8; teams++) {
      const { regiments, side } = new WaterlooBattle(field, teams, 1, 3)
      const [blue, red] = [0, 1].map(s => regiments.filter(r => r.side === s).map(r => r.kind))
      expect(blue).toEqual(red!)
      expect(new Set(regiments.map(r => r.owner)).size).toBe(teams)
      for (const r of regiments) expect(side[r.owner]).toBe(r.side)
    }
  }
  expect(sides(5, 2, false)).toEqual([0, 1, 0, 1, 0])
  expect(sides(5, 2, true)).toEqual([0, 0, 1, 1, 1])
  expect(sides(3, 3, true)).toEqual([0, 1, 0])
})

test('a general leads only their own regiments', () => {
  const battle = new WaterlooBattle(plain, 2, 2, 1), theirs = battle.regiments.find(r => r.owner === 1)!
  battle.lead(0, [[MOVE, theirs.id, 600, 400, 0, -100], [MOVE, 999, 1, 1, 1, 1], [ATTACK, 0, 1], [MOVE, 0, 700, 400, 0, -100]])
  expect(theirs.goal).toBeNull()
  expect(battle.regiments[0]!.foe).toBe(-1)
  expect(battle.regiments[0]!.goal).toMatchObject({ x: 700, y: 400, fy: -1 })
})

test('regiments march where they are sent, and slower through a stream', () => {
  const [battle, foot] = duel([0, FOOT, 300, 700])
  battle.lead(0, [[MOVE, foot.id, 360, 560, 100, 0]])
  run(battle, 12)
  expect(Math.hypot(foot.x - 360, foot.y - 560)).toBeLessThan(3)
  expect(foot.fx).toBeGreaterThan(0.99)
  const bridges = new WaterlooBattle(FIELDS.find(({ id }) => id === 'bridges')!, 2, 2, 1)
  expect(bridges.ground(600, 400)).toBe(STREAM)
  expect(bridges.ground(340, 400)).toBe(GRASS)
  expect(bridges.ground(340, 480)).toBe(FARM)
})

test('cavalry beats a line and breaks on a square', () => {
  const charge = (shape: number) => {
    const [battle, horse, foot] = duel([0, HORSE, 600, 520], [1, FOOT, 600, 300])
    battle.lead(1, [[FORM, foot.id, shape]])
    battle.lead(0, [[CHARGE_AT, horse.id, foot.id]])
    for (let i = 0; i < 40 * RATE && !horse.routing && !foot.routing; i++) battle.step()
    return horse.routing ? 'horse' : foot.routing ? 'foot' : 'nobody'
  }
  expect(charge(LINE)).toBe('foot')
  expect(charge(SQUARE)).toBe('horse')
})

test('fire hurts more from behind, and cannon reach further than muskets', () => {
  const fire = (dir: number) => {
    const [battle, , foe] = duel([0, FOOT, 600, 500], [1, FOOT, 600, 400, dir])
    // Hold them there: they would turn round.
    for (let i = 0; i < 15 * RATE; i++) {
      Object.assign(foe, { fx: 0, fy: dir, load: 99 })
      battle.step()
    }
    return foe.nerve
  }
  expect(fire(-1)).toBeLessThan(fire(1) - 5)
  const [battle, guns, foe] = duel([0, GUNS, 600, 700], [1, FOOT, 600, 350])
  run(battle, 12)
  expect(foe.men).toBeLessThan(KINDS[FOOT]!.men)
  expect(guns.men).toBe(KINDS[GUNS]!.men)
})

test('drawn lines hold everyone side by side, and a group keeps its shape', () => {
  const { regiments } = new WaterlooBattle(plain, 2, 2, 1), group = regiments.filter(r => r.side === 0 && r.kind === FOOT)
  const places = lineUp(group, 100, 600, 1100, 600)
  expect(places).toHaveLength(group.length)
  expect(new Set(places.map(({ y }) => Math.round(y)))).toEqual(new Set([600]))
  for (const { fy } of places) expect(fy).toBeCloseTo(-1)
  expect(new Set(lineUp(group, 500, 600, 700, 600).map(({ y }) => Math.round(y))).size).toBeGreaterThan(1)
  const moved = together(group, 600, 300)
  expect(moved[1]!.x - moved[0]!.x).toBeCloseTo(group[1]!.x - group[0]!.x)
  expect(validOrder(marchTo(places))).toBe(true)
})

test('rooms take only settings and orders that make sense', () => {
  const setup = { field: 'ridge', bots: 3, skill: 1, together: false }
  expect(validSetup(setup)).toEqual(setup)
  for (const bad of [null, {}, { ...setup, field: 'moon' }, { ...setup, bots: 8 }, { ...setup, skill: 3 }, { ...setup, together: 1 }]) expect(validSetup(bad)).toBeNull()
  for (const good of [[[HALT, 3]], [[MOVE, 0, W, H, 100, -100], [FORM, 2, 1]]]) expect(validOrder(good)).toBe(true)
  for (const bad of [null, [], 3, [[]], [[MOVE, 1]], [[9, 1, 1]], [[ATTACK, -1, 2]], [[MOVE, 1, 0.5, 2, 0, 0]], Array(17).fill([HALT, 1])]) expect(validOrder(bad)).toBe(false)
  for (let turn = 0; turn < 20; turn++) {
    const { size, setup } = waterloo.open(turn)
    expect(validSetup(setup)).toEqual(setup as typeof setup)
    expect(rollCall(['Ann'], size - 1, GENERALS)).toHaveLength(size)
  }
})
