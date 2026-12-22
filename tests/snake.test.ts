import { expect, test } from 'bun:test'
import { rollCall } from '../app/games/battle'
import { APPLE, CELL, CLOSE_AFTER, CLOSE_EVERY, DOWN, FIELDS, GHOST, LEFT, MAX_SNAKES, RATE, RIGHT, SHEARS, SnakeBattle, SPRINT_OFF, SPRINT_ON, UP } from '../app/games/snake/engine'
import { place, RIVALS, snake as game, validOrder, validSetup } from '../app/games/snake/room'

const [garden, meadow] = FIELDS as [typeof FIELDS[0], typeof FIELDS[0]]
const steps = (battle: SnakeBattle, count: number) => {
  for (let i = 0; i < count; i++) battle.step()
}
/** Everybody on a bare field, led by nobody. */
function quiet(teams: number) {
  const battle = new SnakeBattle(meadow!, teams, teams, 7)
  battle.food.fill(0)
  return battle
}
function lay(battle: SnakeBattle, team: number, cells: [number, number][], dir: number) {
  const snake = battle.snakes[team]!
  for (const cell of snake.body) battle.over[cell]!--
  Object.assign(snake, { body: cells.map(([x, y]) => y * battle.w + x), dir, grow: 0, turns: [] })
  snake.trail = snake.body.at(-1)!
  for (const cell of snake.body) battle.over[cell]!++
}

test('the same seed and orders give the same battle', () => {
  const run = () => {
    const battle = new SnakeBattle(FIELDS[2]!, 12, 2, 99)
    for (let i = 0; i < 600; i++) {
      if (i % 31 === 0) battle.lead(0, i / 31 % 6)
      if (i % 17 === 0) battle.lead(1, i / 17 % 4)
      battle.step()
    }
    return battle.checksum()
  }
  expect(run()).toBe(run())
})

test('a snake never turns back on itself, and remembers two quick turns', () => {
  const battle = quiet(2), snake = battle.snakes[0]!
  lay(battle, 0, [[20, 20], [19, 20], [18, 20]], RIGHT)
  battle.lead(0, LEFT)
  expect(snake.turns).toEqual([])
  battle.lead(0, UP)
  battle.lead(0, LEFT)
  battle.lead(0, DOWN)
  expect(snake.turns).toEqual([UP, LEFT])
  steps(battle, 6)
  expect(snake.dir).toBe(LEFT)
  expect(snake.alive).toBe(true)
})

test('food, ghosts and shears do what they say', () => {
  const battle = quiet(2), [one, two] = battle.snakes as [typeof battle.snakes[0], typeof battle.snakes[0]]
  lay(battle, 0, [[10, 10], [9, 10], [8, 10]], RIGHT)
  lay(battle, 1, Array.from({ length: 20 }, (_, i) => [40 - i, 30] as [number, number]), RIGHT)
  battle.food.fill(0)
  battle.food[10 * 60 + 11] = APPLE
  battle.food[10 * 60 + 12] = SHEARS
  battle.food[10 * 60 + 13] = GHOST
  steps(battle, 3)
  expect(one!.score).toBe(10)
  steps(battle, 3)
  // Half of what is left after its tail moved up, and one step ahead.
  expect(two!.body.length).toBe(11)
  steps(battle, 3)
  expect(one!.ghost).toBeGreaterThan(0)
  expect(one!.body.length).toBe(4)
  // A ghost slips through another snake.
  lay(battle, 1, [[14, 13], [14, 12], [14, 11], [14, 10], [14, 9], [14, 8]], DOWN)
  steps(battle, 3)
  expect(one!.alive).toBe(true)
})

test('running into another snake or a hedge ends it, and the longer one wins head to head', () => {
  const battle = quiet(3)
  lay(battle, 0, [[10, 10], [9, 10], [8, 10], [7, 10]], RIGHT)
  lay(battle, 1, [[12, 10], [13, 10], [14, 10]], LEFT)
  lay(battle, 2, [[59, 30], [58, 30], [57, 30]], RIGHT)
  steps(battle, CELL / 40)
  expect(battle.snakes.map(({ alive, by }) => [alive, by])).toEqual([[true, -1], [false, 0], [false, -1]])
  expect(battle.won).toBe(0)
})

test('sprinting is faster and costs length', () => {
  const battle = quiet(2), snake = battle.snakes[0]!
  lay(battle, 0, Array.from({ length: 12 }, (_, i) => [15 - i, 20] as [number, number]), RIGHT)
  lay(battle, 1, [[30, 5], [29, 5], [28, 5]], RIGHT)
  battle.lead(0, SPRINT_ON)
  steps(battle, 20)
  expect(snake.body[0]! % 60).toBeGreaterThan(15 + 9)
  expect(snake.body.length).toBeLessThan(12)
  battle.lead(0, SPRINT_OFF)
  expect(battle.pace(snake)).toBeLessThan(CELL / 2)
})

test('alone it is classic Snake: it gets faster and ends at the wall', () => {
  const battle = new SnakeBattle(garden!, 1, 1, 3), snake = battle.snakes[0]!
  expect(battle.closing()).toBe(-1)
  const slow = battle.pace(snake)
  snake.score = 200
  expect(battle.pace(snake)).toBeGreaterThan(slow)
  steps(battle, 400)
  expect(battle.won).toBe(-2)
})

test('the hedge closes in, and every field ends with one winner', () => {
  for (const field of FIELDS.slice(1)) {
    const battle = new SnakeBattle(field, MAX_SNAKES, 0, 5)
    expect(new Set(battle.snakes.flatMap(({ body }) => body)).size).toBe(MAX_SNAKES * 3)
    for (const { body } of battle.snakes) expect(body.some(cell => battle.walls[cell])).toBe(false)
    let most = 0
    while (battle.won === -1 && battle.tick < 400 * RATE) {
      battle.step()
      most = Math.max(most, battle.closed)
    }
    expect(battle.won).toBeGreaterThanOrEqual(0)
    if (battle.tick > CLOSE_AFTER + CLOSE_EVERY) expect(most).toBeGreaterThan(1)
    // What lies on the field matches what the snakes say.
    const over = new Uint8Array(field.w * field.h)
    for (const { body } of battle.snakes) for (const cell of body) over[cell]!++
    expect(over).toEqual(battle.over)
  }
})

test('rooms take only settings and orders that exist', () => {
  expect(validSetup({ field: 'meadow', bots: 15 })).toEqual({ field: 'meadow', bots: 15 })
  for (const setup of [null, {}, { field: 'moon', bots: 1 }, { field: 'garden', bots: 4 }, { field: 'meadow', bots: 16 }]) expect(validSetup(setup)).toBeNull()
  expect([0, 5, 6, -1, 1.5, '1'].map(validOrder)).toEqual([true, true, false, false, false, false])
  expect(place('garden', 4).id).toBe('garden')
  expect(place('garden', 5).id).toBe('meadow')
  expect(new Set(RIVALS).size).toBe(MAX_SNAKES)
  for (let turn = 0; turn < 15; turn++) {
    const { size, setup } = game.open(turn)
    expect(validSetup(setup)).toEqual(setup)
    expect(rollCall(['Ann'], size - 1, RIVALS)).toHaveLength(size)
  }
})
