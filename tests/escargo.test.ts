import { expect, test } from 'bun:test'
import { carryOut, think, wander } from '../app/games/escargo/bot'
import { Cup, LIGHTS, lasts } from '../app/games/escargo/engine'
import { at, CELLS, column, GARDENS, row, SIZE, STARTS } from '../app/games/escargo/gardens'
import { build, closing, crawl, crawls, current, distances, fire, pass, refusal, roll, slotAt, standings, start, toGo, use, type ItemId, type Race } from '../app/games/escargo/race'
import { show } from '../app/games/escargo/show'

const half = () => 0.5
const fence = (race: Race, x: number, y: number, upright: boolean) => race.fences.push({ slot: slotAt(x, y, upright), by: 0 })
const places = (race: Race) => crawls(race, current(race)).map(({ to }) => to).sort((a, b) => a - b)
const give = (race: Race, item: ItemId) => {
  current(race).item = item
}
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

test('every garden is the same from all four sides', () => {
  const turned = (cell: number) => at(SIZE - 1 - row(cell), column(cell)), sorted = (cells: number[]) => cells.slice().sort((a, b) => a - b)
  GARDENS.forEach((garden, i) => {
    for (const cells of [garden.cabbages, garden.water, garden.boxes, Object.keys(garden.pipes).map(Number)]) expect(sorted(cells.map(turned))).toEqual(sorted(cells))
    for (const [cell, way] of Object.entries(garden.ants)) expect(garden.ants[turned(Number(cell))]).toBe((way + 1) % 4 as 0)
    for (const [a, b] of Object.entries(garden.pipes)) {
      expect(garden.pipes[b]).toBe(Number(a))
      expect(garden.pipes[turned(Number(a))]).toBe(turned(b))
    }
    const race = start(i, [0, 1, 2, 3]), togo = standings(race).map(({ togo }) => togo)
    expect(new Set(togo).size).toBe(1)
    for (const cell of STARTS) expect([...garden.cabbages, ...garden.water, ...garden.boxes]).not.toContain(cell)
  })
})

test('a fence stops everybody, and nobody can be shut in', () => {
  const race = start(0, [1, 2])
  expect(places(race)).toEqual([at(4, 7), at(3, 8), at(5, 8)].sort((a, b) => a - b))
  expect(build(race, slotAt(5, 8, false))).toHaveLength(1)
  expect(race.snails[0]!.fences).toBe(6)
  // The other snail goes, then the fence is in the way.
  crawl(race, at(4, 1), half)
  expect(places(race)).toEqual([at(3, 8), at(5, 8)])
  expect(refusal(race, slotAt(5, 8, true))).toContain('in the way')
  expect(refusal(race, slotAt(4, 8, false))).toContain('in the way')
  expect(build(race, slotAt(6, 8, false))).toBeUndefined()
  // A box around a corner of two squares
  fence(race, 2, 1, true)
  expect(refusal(race, slotAt(1, 1, false))).toContain('close off')
  expect(build(race, 999)).toBeUndefined()
})

test('the two fences that close a way out do close it', () => {
  for (const cell of [0, 8, 40, 72, 80]) {
    for (const way of [0, 1, 2, 3] as const) {
      const dx = [0, 1, 0, -1][way]!, dy = [-1, 0, 1, 0][way]!, x = column(cell) + dx, y = row(cell) + dy
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue
      for (const slot of closing(cell, way)) {
        const race = start(0, [1, 2])
        race.snails[0]!.cell = cell
        race.fences.push({ slot, by: 1 })
        expect(places(race)).not.toContain(at(x, y))
      }
    }
  }
})

test('snails climb over each other, or around when there is a fence behind', () => {
  const race = start(0, [1, 2])
  race.snails[0]!.cell = at(4, 5)
  race.snails[1]!.cell = at(4, 4)
  expect(places(race)).toContain(at(4, 3))
  expect(places(race)).not.toContain(at(4, 4))
  fence(race, 5, 4, false)
  expect(places(race)).not.toContain(at(4, 3))
  expect(places(race)).toEqual(expect.arrayContaining([at(3, 4), at(5, 4)]))
})

test('slime lets you slide one square further, until it dries', () => {
  const race = start(0, [1, 2])
  race.snails[1]!.trail = [at(4, 7)]
  expect(places(race)).toContain(at(4, 6))
  const [news] = crawl(race, at(4, 6), half)!
  expect(news).toMatchObject({ kind: 'crawl', slid: true, path: [at(4, 8), at(4, 7), at(4, 6)] })
  expect(race.snails[0]!.trail).toEqual([at(4, 8), at(4, 7)])
  for (let i = 0; i < 12; i++) {
    crawl(race, at(4 + (i + 1) % 2, 0), half)
    const { cell } = current(race), to = crawls(race, current(race)).find(({ path }) => path.length === 1)!.to
    expect(to).not.toBe(cell)
    crawl(race, to, half)
  }
  expect(race.snails.every(({ trail }) => trail.length <= 8)).toBe(true)
})

test('ants and pipes carry you, a cabbage and a pond do not', () => {
  const ants = start(4, [1, 2])
  ants.snails[0]!.cell = at(4, 7)
  expect(crawls(ants, current(ants)).find(({ path }) => path[0] === at(4, 6))!.to).toBe(at(3, 6))
  const pipes = start(3, [1, 2])
  pipes.snails[0]!.cell = at(6, 7)
  expect(places(pipes)).toContain(at(2, 2))
  expect(places(pipes)).not.toContain(at(6, 6))
  // Somebody sits at the other end.
  pipes.snails[1]!.cell = at(2, 2)
  expect(places(pipes)).toContain(at(6, 6))
  const pond = start(2, [1, 2])
  pond.snails[0]!.cell = at(4, 6)
  pond.snails[1]!.cell = at(0, 0)
  expect(places(pond)).not.toContain(at(4, 5))
})

test('a fire spreads to every fence that touches it, and no further', () => {
  const race = start(0, [1, 2])
  fence(race, 2, 2, false)
  fence(race, 4, 2, false)
  fence(race, 5, 3, true)
  fence(race, 7, 7, true)
  expect(fire(race, slotAt(2, 2, false)).map(({ after }) => after)).toEqual([0, 1, 2])
  give(race, 'spark')
  expect(use(race, slotAt(8, 8, true))).toBeUndefined()
  expect(use(race, slotAt(2, 2, false))!.at(-1)).toMatchObject({ kind: 'burn' })
  expect(race.fences.map(({ slot }) => slot)).toEqual([slotAt(7, 7, true)])
  // It was extra: the turn goes on, but only one item a turn.
  expect(race.turn).toBe(0)
  give(race, 'coffee')
  expect(use(race)).toBeUndefined()
})

test('a shell bounces once, and a clever one pushes you on', () => {
  const race = start(0, [1, 2])
  race.snails[0]!.cell = at(4, 6)
  race.snails[1]!.cell = at(0, 0)
  // Backwards against the edge: back into yourself, and two squares on.
  expect(roll(race, 2)).toMatchObject({ hit: { id: 1 }, knocked: [at(4, 5), at(4, 4)] })
  race.snails[1]!.cell = at(4, 3)
  fence(race, 5, 2, false)
  give(race, 'shell')
  expect(use(race, 0)!.at(-1)).toMatchObject({ kind: 'shell', hit: 2, knocked: [at(4, 3), at(4, 2)] })
  expect(race.snails[1]!.cell).toBe(at(4, 2))
  // Over the line by shell is over the line.
  const close = start(0, [1, 2])
  close.snails[0]!.cell = at(4, 1)
  close.snails[1]!.cell = at(0, 0)
  give(close, 'shell')
  use(close, 2)
  expect(close.winner).toBe(1)
  const pond = start(2, [1, 2])
  expect(roll(pond, 0)).toMatchObject({ sunk: true, hit: undefined, knocked: [] })
})

test('the other items', () => {
  const race = start(0, [1, 2])
  give(race, 'coffee')
  use(race)
  crawl(race, at(4, 7), half)
  expect(race.turn).toBe(0)
  crawl(race, at(4, 6), half)
  expect(race.turn).toBe(1)
  give(race, 'rain')
  use(race)
  expect(places(race)).toContain(at(4, 2))
  crawl(race, at(4, 2), half)
  expect(race.rain).toBe(1)
  // The leader goes back along its own slime.
  race.snails[1]!.trail = [at(4, 0), at(4, 1), at(3, 1), at(3, 2), at(3, 3)]
  give(race, 'thrush')
  expect(use(race)!.at(-1)).toMatchObject({ kind: 'thrush', id: 2, from: at(4, 2), to: at(4, 1) })
  expect(race.snails[1]!.trail).toEqual([at(4, 0)])
  const dig = start(0, [1, 2])
  fence(dig, 5, 8, false)
  expect(places(dig)).not.toContain(at(4, 7))
  give(dig, 'mole')
  use(dig)
  crawl(dig, at(4, 7), half)
  expect(dig.snails[0]!.cell).toBe(at(4, 7))
  expect(dig.dig).toBe(false)
  const wind = start(0, [1, 2])
  fence(wind, 4, 4, false)
  give(wind, 'gust')
  use(wind, slotAt(4, 4, false))
  expect(wind.fences[0]!.slot).toBe(slotAt(4, 4, true))
})

test('a knock ends on the ants or in the pipe, like a crawl', () => {
  for (const [garden, lands] of [[4, at(3, 2)], [3, at(6, 6)]] as const) {
    const race = start(garden, [1, 2])
    race.snails[0]!.cell = at(2, 6)
    race.snails[1]!.cell = at(2, 4)
    // In the pipes the lower end is in the way, so shoot from the side of it.
    if (garden === 3) race.snails[0]!.cell = at(2, 5)
    give(race, 'shell')
    expect(use(race, 0)!.at(-1)).toMatchObject({ hit: 2, knocked: [at(2, 4), at(2, 3), at(2, 2), lands] })
    expect(race.snails[1]!.cell).toBe(lands)
    expect(toGo(race, race.snails[1]!)).toBeGreaterThan(0)
  }
})

test('the thrush never flies further than four squares', () => {
  const race = start(0, [1, 2])
  race.snails[1]!.cell = at(4, 7)
  race.snails[1]!.trail = [0, 1, 2, 3, 4, 5, 6].map(y => at(4, y))
  race.snails[0]!.cell = at(4, 3)
  give(race, 'thrush')
  expect(use(race)!.at(-1)).toMatchObject({ kind: 'thrush', from: at(4, 7), to: at(4, 4) })
})

test('a hop leaves the matchbox under the other snail alone', () => {
  const race = start(0, [1, 2])
  race.snails[0]!.cell = at(4, 5)
  race.snails[1]!.cell = at(4, 4)
  expect(crawl(race, at(4, 3), half)).toHaveLength(1)
  expect(race.snails[0]!.item).toBeUndefined()
  expect(race.snails[0]!.trail).toEqual([at(4, 5)])
})

test('a matchbox fills your pocket once, and comes back later', () => {
  const race = start(0, [1, 2])
  race.snails[0]!.cell = at(4, 5)
  race.snails[1]!.cell = at(0, 0)
  const news = crawl(race, at(4, 4), half)!
  expect(news.at(-1)).toMatchObject({ kind: 'box', cell: at(4, 4) })
  expect(race.snails[0]!.item).toBeDefined()
  const box = GARDENS[0]!.boxes.indexOf(at(4, 4))
  expect(race.boxes[box]).toBeGreaterThan(0)
  for (let i = 0; i < 3; i++) for (const _ of race.snails) carryOut(race, wander(race), half)
  expect(race.boxes[box]).toBe(0)
})

for (const garden of GARDENS.keys()) {
  test(`computer snails finish races in garden ${garden}, by the rules`, () => {
    for (const levels of [[0, 1], [1, 2], [1, 0, 1], [0, 1, 1, 0]]) {
      const random = seeded(garden * 10 + levels.length), race = start(garden, levels.map((_, i) => i))
      let turns = 0
      while (race.winner === undefined && turns++ < 400) {
        const plan = think(race, levels[race.turn]!, random), news = 'pass' in plan ? pass(race) : carryOut(race, plan, random)
        expect(news).toBeDefined()
        expect(Number.isFinite(lasts(news!))).toBe(true)
        expect(new Set(race.snails.map(({ cell }) => cell)).size).toBe(levels.length)
        for (const { side } of race.snails) expect(distances(race, side).filter(away => away < 0).length).toBe(GARDENS[garden]!.cabbages.length + GARDENS[garden]!.water.length)
        show(race, news!, Object.fromEntries(race.snails.map(({ id }) => [id, { x: 0, y: 0, turn: 0, size: 1 }])))
      }
      expect(race.winner).toBeDefined()
      expect(standings(race)[0]!.id).toBe(race.winner!)
    }
  }, 20000)
}

test('a cup: three gardens, points, and the last one starts first', () => {
  const cup = new Cup('SLOW-TEST', false, false, seeded(3)), ann = cup.add('Ann') as number, bo = cup.add('Bo') as number
  let now = 0
  expect(cup.command(bo, false, { start: true }, now)).toBe(false)
  cup.command(ann, true, { bots: 1 }, now)
  cup.command(ann, true, { start: true }, now)
  expect(cup.view.racers.map(({ bot }) => bot)).toEqual([false, false, true])
  expect(cup.add('Cy')).toBe('late')
  expect(cup.view.gardens).toHaveLength(3)
  for (let heat = 0; heat < 3; heat++) {
    expect(cup.view.phase).toBe('grid')
    const first = cup.view.race!.snails[0]!.id
    if (heat) expect(cup.view.racers.every(({ points }) => points >= cup.racer(first)!.points)).toBe(true)
    expect(cup.tick(now += LIGHTS)).toBe(true)
    // Nobody does anything: after a while the snails crawl on by themselves.
    while (cup.view.phase === 'turn') {
      const turn = current(cup.view.race!).id
      for (const id of [ann, bo]) if (id !== turn) expect(cup.command(id, id === ann, { to: 40 }, now)).toBe(false)
      now = cup.view.end
      expect(cup.tick(now)).toBe(true)
    }
    expect(cup.view.places.map(({ points }) => points)).toEqual([3, 1, 0])
    cup.command(ann, true, { ready: true }, now)
    expect(cup.view.phase).toBe('line')
    cup.command(bo, false, { ready: true }, now)
  }
  expect(cup.view.phase).toBe('podium')
  expect(cup.view.racers.reduce((sum, { points }) => sum + points, 0)).toBe(12)
  cup.command(ann, true, { again: true }, now)
  expect(cup.view.phase).toBe('lobby')
})

test('only the snail whose turn it is gets to use its matchbox, and then still moves', () => {
  const cup = new Cup('SLOW-TEST', false, false, seeded(5)), ann = cup.add('Ann') as number, bo = cup.add('Bo') as number
  cup.command(ann, true, { bots: 0 }, 0)
  cup.command(ann, true, { start: true }, 0)
  cup.tick(LIGHTS)
  const race = cup.view.race!, mover = current(race).id, other = mover === ann ? bo : ann
  for (const snail of race.snails) snail.item = 'shell'
  expect(cup.command(other, false, { use: true, target: 0 }, 0)).toBe(false)
  // Nowhere to roll to, and no such way
  expect(cup.command(mover, false, { use: true }, 0)).toBe(false)
  expect(cup.command(mover, false, { use: true, target: 9 }, 0)).toBe(false)
  expect(cup.command(mover, false, { use: true, target: 2 }, 0)).toBe(true)
  expect(current(race).id).toBe(mover)
  expect(race.snails[0]!.cell).toBe(at(4, 6))
  expect(cup.command(mover, false, { pass: true }, 0)).toBe(false)
  for (const junk of [{ to: -1 }, { to: 1.5 }, { to: '58' }, { slot: 128 }, { slot: null }]) expect(cup.command(mover, false, junk, 0)).toBe(false)
  expect(cup.command(mover, false, { slot: slotAt(2, 2, true) }, 0)).toBe(true)
  expect(current(race).id).toBe(other)
})

test('whoever leaves is replaced, and alone there is no clock', () => {
  const cup = new Cup('SLOW-TEST', false, false, seeded(8)), ann = cup.add('Ann') as number, bo = cup.add('Bo') as number
  const now = Date.now()
  cup.command(ann, true, { bots: 0 }, now)
  cup.command(ann, true, { start: true }, now)
  cup.tick(now + LIGHTS)
  const mover = current(cup.view.race!).id
  expect(cup.view.duration).toBeGreaterThan(40000)
  const { end } = cup.view
  cup.online(mover, false)
  expect(cup.view.duration).toBeLessThan(5000)
  cup.online(mover, true)
  // Coming back gives you your own clock again, not a new one.
  expect(Math.abs(cup.view.end - end)).toBeLessThan(100)
  cup.leave(mover)
  expect(cup.racer(mover)!.bot).toBe(true)
  expect(cup.view.people.map(({ id }) => id)).toEqual([ann, bo].filter(id => id !== mover))
  const solo = new Cup('SLOW-SOLO', false, true, seeded(9)), me = solo.add('Me') as number
  solo.command(me, true, { start: true }, 0)
  solo.tick(LIGHTS)
  for (let i = 0; i < 3 && current(solo.view.race!).id !== me; i++) solo.tick(solo.view.end)
  expect(current(solo.view.race!).id).toBe(me)
  expect(solo.view.end).toBe(0)
  // No clock, but you can still pause.
  solo.command(me, true, { pause: true }, 0)
  expect(solo.view.paused).toBe(0)
  expect(solo.command(me, true, { to: 67 }, 0)).toBe(false)
  solo.command(me, true, { pause: false }, 0)
  expect(solo.view.paused).toBeNull()
  expect(CELLS).toBe(81)
})

test('a stranger climbs on a computer snail halfway, and the cup ends by itself when nobody does anything', () => {
  let now = 1000
  const cup = new Cup('SLOW-TEST', false, false, seeded(11)), { view } = cup, ann = cup.add('Ann') as number
  Object.assign(view, { bots: 3 })
  cup.start(now)
  const step = () => {
    now = view.end
    expect(cup.tick(now)).toBe(true)
  }
  while (view.heat < 1 || view.phase !== 'turn' || !cup.racer(current(view.race!).id)!.bot) step()
  // The best computer snail, so Bo starts with its points.
  const best = cup.spare!, { points } = best, bo = cup.climbOn('Ann', now) as number
  expect(bo).toBe(best.id)
  expect(cup.racer(bo)).toMatchObject({ name: 'Ann 2', bot: false, points })
  expect(cup.has(bo)).toBe(true)
  // Now it's a person's turn when that snail is up, with a whole turn on the clock.
  while (view.phase !== 'turn' || current(view.race!).id !== bo) step()
  expect(view.duration).toBeGreaterThanOrEqual(45000)
  // Bo goes, and somebody else can have the same snail.
  cup.leave(bo)
  expect(cup.has(bo)).toBe(false)
  expect(view.duration).toBeLessThan(5000)
  expect([cup.climbOn('Cy', now), cup.climbOn('Di', now), cup.climbOn('Ed', now)].every(id => typeof id === 'number')).toBe(true)
  expect(cup.climbOn('Flo', now)).toBe('full')
  expect(cup.has(ann)).toBe(true)
  cup.leave(ann)
  for (let i = 0; view.phase !== 'podium' && i < 3000; i++) step()
  expect(view.phase).toBe('podium')
  expect(cup.spare).toBeUndefined()
})
