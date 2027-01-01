import { expect, test } from 'bun:test'
import { rollCall } from '../app/games/battle'
import { ARMS, Desert, GOAL, GRAB, LAST, RUN, SWELL, THROW, TIME, toward, WORTH } from '../app/games/treadlightly/engine'
import { TINKERS, treadlightly as game, validOrder, validSetup } from '../app/games/treadlightly/room'

const steps = (desert: Desert, count: number) => {
  for (let i = 0; i < count; i++) desert.step()
}
/** A bare desert with two people who stand still, and the Landlady far away. */
function quiet() {
  const desert = new Desert(5, 2, 0)
  desert.pots = []
  desert.rocks.splice(2)
  Object.assign(desert.lady, { x: 1600, y: 1700, toX: 1600, toY: 1700 })
  return desert
}
const put = (desert: Desert, team: number, x: number, y: number, pots = 0) => Object.assign(desert.tinkers[team]!, { x, y, pots })

test('the same seed and orders give the same round', () => {
  const run = () => {
    const desert = new Desert(99, 1, 1)
    for (let i = 0; i < 900; i++) {
      if (i % 13 === 0) desert.lead(0, i / 13 % (THROW + 1))
      if (i === 400) desert.hand(0, true)
      desert.step()
    }
    return desert.checksum()
  }
  expect(run()).toBe(run())
})

test('the first pots and the rocks are fair to both sides', () => {
  for (let seed = 1; seed < 40; seed++) {
    const { pots, rocks } = new Desert(seed, 2, 0), has = (all: { x: number; y: number }[], x: number, y: number) => all.some(one => one.x === x && one.y === y)
    for (const { x, y } of pots) expect(has(pots, 3200 - x, 1800 - y)).toBe(true)
    for (const { x, y } of rocks) expect(has(rocks, 3200 - x, 1800 - y)).toBe(true)
  }
})

test('arms fill up, and a bigger load is worth more at home', () => {
  const desert = quiet(), tinker = put(desert, 0, 900, 900)
  desert.pots = Array.from({ length: 7 }, (_, id) => ({ id: 100 + id, x: 900, y: 900 }))
  steps(desert, 10)
  expect(tinker.pots).toBe(ARMS)
  expect(desert.pots).toHaveLength(2)
  Object.assign(tinker, { x: 220, y: 900 })
  desert.step()
  expect([tinker.pots, tinker.score]).toEqual([0, WORTH[ARMS]!])
  // Home is your own rock, not the other one's.
  put(desert, 0, 2980, 900, 3)
  desert.step()
  expect(tinker.score).toBe(WORTH[ARMS]!)
})

test('running and carrying are loud; standing still and stone are silent', () => {
  const desert = quiet(), tinker = put(desert, 0, 900, 900), noise = (order: number, pots: number) => {
    Object.assign(tinker, { pots })
    desert.lead(0, order)
    desert.step()
    return tinker.noise
  }
  expect(noise(0, 5)).toBe(0)
  expect(noise(3, 5)).toBeGreaterThan(noise(3, 0))
  expect(noise(3 + RUN, 0)).toBeGreaterThan(noise(3, 3))
  put(desert, 0, 220, 900)
  expect(noise(3 + RUN, 0)).toBe(0)
  // Hurrying helps less with every pot, but never less than walking.
  for (let pots = 0; pots <= ARMS; pots++) expect(desert.pace({ ...tinker, run: true, pots })).toBeGreaterThan(desert.pace({ ...tinker, run: false, pots }))
})

test('she goes for the louder one, and a thrown pot is louder still', () => {
  const desert = quiet()
  put(desert, 0, 1000, 1000, 2)
  put(desert, 1, 2200, 1000)
  desert.lead(0, 1 + RUN)
  desert.lead(1, 1)
  steps(desert, 3)
  expect(desert.lady.toX).toBe(1000)
  desert.lead(0, 0)
  desert.tinkers[0].face = 3
  desert.lead(0, THROW)
  steps(desert, 12)
  expect(desert.tinkers[0].pots).toBe(1)
  expect([desert.lady.toX, desert.lady.toY]).toEqual([1640, desert.tinkers[0].y])
  expect(desert.pots).toHaveLength(1)
})

test('when the sand swells you can run out of it, and stone is safe', () => {
  const swell = (x: number, order: number, pots = 2) => {
    const desert = quiet(), tinker = put(desert, 0, x, 900, pots)
    Object.assign(desert.lady, { x, y: 900, toX: x, toY: 900, phase: 'swell', left: SWELL })
    desert.lead(0, order)
    steps(desert, SWELL)
    return { desert, tinker }
  }
  expect(swell(1000, 3 + RUN).tinker.away).toBe(0)
  const { desert, tinker } = swell(1000, 0)
  expect(tinker.away).toBeGreaterThan(0)
  expect(tinker.pots).toBe(0)
  expect(desert.pots).toHaveLength(2)
  for (const pot of desert.pots) expect(Math.abs(pot.x - 1000)).toBeLessThan(GRAB)
  steps(desert, tinker.away)
  expect([tinker.x, tinker.y, tinker.away]).toEqual([220, 900, 0])
  expect(swell(220, 0, 0).tinker.away).toBe(0)
})

test('running into someone on the sand knocks one pot loose', () => {
  const desert = quiet()
  put(desert, 0, 1000, 900)
  put(desert, 1, 1100, 900, 3)
  desert.lead(0, 3 + RUN)
  steps(desert, 2)
  expect(desert.tinkers[1].pots).toBe(2)
  // Not again right away.
  steps(desert, 5)
  expect(desert.tinkers[1].pots).toBe(2)
})

test('a round ends on points, on time, or on the next pot when it is level', () => {
  const rich = quiet()
  rich.tinkers[1].score = GOAL
  rich.step()
  expect(rich.won).toBe(1)
  const late = quiet()
  late.tick = TIME - 1
  late.tinkers[0].score = 1
  late.step()
  expect(late.won).toBe(0)
  const level = quiet()
  level.tick = TIME + 10
  level.step()
  expect(level.won).toBe(-1)
  put(level, 1, 2980, 900, 1)
  level.step()
  expect(level.won).toBe(1)
  const stuck = quiet()
  stuck.tick = LAST - 1
  stuck.step()
  expect(stuck.won).toBe(-2)
})

test('two computers always finish, neither side is ahead, and the sly one is better', () => {
  const wins = [0, 0]
  for (let seed = 1; seed <= 120; seed++) {
    const desert = new Desert(seed * 7919, 0, seed % 2)
    while (desert.won === -1) desert.step()
    expect(desert.tick).toBeLessThanOrEqual(LAST)
    if (desert.won >= 0) wins[desert.won]!++
    for (const { x, y } of [...desert.tinkers, ...desert.pots, desert.lady]) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true)
      expect(x >= 0 && x <= 3200 && y >= 0 && y <= 1800).toBe(true)
    }
  }
  expect(Math.min(...wins)).toBeGreaterThan(36)
  const pace = (skill: number) => Array.from({ length: 30 }, (_, i) => {
    const desert = new Desert(i * 31 + 7, 0, skill)
    while (desert.won === -1) desert.step()
    return desert.tick
  }).reduce((a, b) => a + b)
  expect(pace(1)).toBeLessThan(pace(0))
})

test('a pot picked up at home counts at once, also in the last tick', () => {
  const desert = quiet()
  put(desert, 0, 300, 900)
  desert.pots = [{ id: 100, x: 300, y: 900 }]
  desert.tick = TIME - 1
  desert.step()
  expect([desert.tinkers[0].score, desert.won]).toEqual([1, 0])
})

test('the computer never gets stuck, also when nobody else makes a sound', () => {
  for (const skill of [0, 1]) for (const seed of [160, 611, ...Array.from({ length: 60 }, (_, i) => i * 101 + 3)]) {
    const desert = new Desert(seed, 1, skill)
    let picked = 0
    while (desert.won === -1) {
      desert.step()
      for (const { type } of desert.news.splice(0)) if (type === 'pick') picked++
    }
    expect(picked).toBeGreaterThan(4)
  }
})

test('careful feet beat somebody who always runs', () => {
  type Player = (desert: Desert, team: number) => number
  const way = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
  const goal = (desert: Desert, team: number) => {
    const me = desert.tinkers[team]!, next = desert.pots.toSorted((a, b) => way(a, me) - way(b, me))[0], to = me.pots >= 4 || !next ? desert.rocks[team]! : next
    return toward(to.x - me.x, to.y - me.y)
  }
  const reckless: Player = (desert, team) => goal(desert, team) + RUN
  const careful: Player = (desert, team) => {
    const me = desert.tinkers[team]!, { lady } = desert, near = way(me, lady), dir = goal(desert, team)
    if (lady.phase === 'swell' && near < GRAB + 60) return lady.left > 7 ? me.dir + (me.run ? RUN : 0) : (toward(me.x - lady.x, me.y - lady.y) || dir) + RUN
    const busy = lady.phase === 'up' || near > 1300 || (lady.heard > 40 && way({ x: lady.toX, y: lady.toY }, me) > 500)
    return dir + (busy || (!me.pots && near > 700) ? RUN : 0)
  }
  let wins = 0
  for (let i = 0; i < 60; i++) {
    const desert = new Desert(i * 613 + 5, 2, 0), side = i % 2
    while (desert.won === -1) {
      for (const team of [0, 1]) desert.lead(team, (team === side ? careful : reckless)(desert, team))
      desert.step()
    }
    if (desert.won === side) wins++
  }
  expect(wins).toBeGreaterThan(40)
})

test('directions and rooms take only what exists', () => {
  expect([[0, -5], [5, -5], [5, 0], [5, 5], [0, 5], [-5, 5], [-5, 0], [-5, -5], [0, 0]].map(([x, y]) => toward(x!, y!))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0])
  expect([0, THROW, THROW + 1, -1, 1.5, '1'].map(validOrder)).toEqual([true, true, false, false, false, false])
  expect(validSetup({ bots: 1, skill: 1 })).toEqual({ bots: 1, skill: 1 })
  for (const setup of [null, {}, { bots: 2, skill: 0 }, { bots: 0, skill: 2 }]) expect(validSetup(setup)).toBeNull()
  // With two people in, the computer has no seat.
  expect(rollCall(['Ann', 'Bo'], 1, TINKERS)).toEqual(['Ann', 'Bo'])
  expect(rollCall(['Ann'], 1, TINKERS)).toHaveLength(game.seats)
})
