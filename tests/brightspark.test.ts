import { expect, test } from 'bun:test'
import { brighterThan, CANDIDATES, Exam, iqOf, LENGTHS, MATCHES, POINTS, ranking, worth, write } from '../app/games/brightspark/engine'
import type { Option, Tile } from '../app/games/brightspark/figures'
import { FACTS } from '../app/games/brightspark/knowledge'
import { backwards, gone, where } from '../app/games/brightspark/memory'
import { numbers, TEASERS } from '../app/games/brightspark/numbers'
import { patterns } from '../app/games/brightspark/patterns'
import { ORDER, type Draft, type Level } from '../app/games/brightspark/question'
import { cubes, flipped, NETS, opposites, pieceKey, punch, turn, type Cell } from '../app/games/brightspark/space'
import { JUMBLES, LOGIC, ODD, order, PAIRS } from '../app/games/brightspark/words'

function seeded(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32
  }
}
const LEVELS: Level[] = [1, 2, 3]
const many = (times: number, level: Level[], ask: (random: () => number, level: Level) => Draft, check: (draft: Draft, level: Level) => void) => {
  for (const its of level) for (let i = 0; i < times; i++) check(ask(seeded(i * 31 + its), its), its)
}
const right = (draft: Draft) => draft.options[draft.answer]!
const same = (a: Option, b: Option) => JSON.stringify(a) === JSON.stringify(b)

test('every paper writes questions with different answers and one that is right', () => {
  const random = seeded(1)
  for (const paper of ORDER) {
    for (const level of LEVELS) {
      for (let i = 0; i < 400; i++) {
        const { options, answer, ask, why, seconds } = write(random, paper, level, new Set())
        expect(new Set(options.map(option => JSON.stringify(option))).size).toBe(options.length)
        expect(options.length).toBeGreaterThanOrEqual(3)
        expect(options.length).toBeLessThanOrEqual(6)
        expect(options[answer]).toBeDefined()
        expect(ask.length).toBeGreaterThan(5)
        expect(ask + why).not.toMatch(/undefined|NaN|null/)
        expect(seconds).toBeGreaterThan(10)
      }
    }
  }
})

test('the lists have no doubles and no empty levels', () => {
  const asks = [...FACTS, ...TEASERS].map(([, ask]) => ask)
  expect(new Set(asks).size).toBe(asks.length)
  for (const [, , answer, wrong] of [...FACTS, ...TEASERS]) expect(new Set([answer, ...wrong]).size).toBe(4)
  for (const [, , , , answer, wrong] of PAIRS) expect(new Set([answer, ...wrong]).size).toBe(4)
  for (const [, out, rest] of ODD) expect(new Set([out, ...rest]).size).toBe(4)
  for (const list of [FACTS, TEASERS, PAIRS, ODD]) for (const level of LEVELS) expect(list.filter(([its]) => its === level).length).toBeGreaterThan(4)
  const jumbles = Object.values(JUMBLES).flat()
  const sorted = jumbles.map(word => [...word].sort().join(''))
  expect(new Set(sorted).size).toBe(jumbles.length)
  for (const words of Object.values(JUMBLES)) {
    expect(words.some(word => word.length < 7) && words.some(word => word.length === 7 || word.length === 8) && words.some(word => word.length > 8)).toBe(true)
  }
})

test('sums with signs have one solution, and it is the answer', () => {
  let seen = 0
  many(300, LEVELS, numbers, (draft) => {
    if (draft.figure?.kind !== 'sums') return
    seen++
    const rows = draft.figure.rows, signs = [...new Set(rows.flat().filter(part => typeof part !== 'string').map(part => JSON.stringify(part)))]
    const total = (row: Option[], values: number[]) => {
      const text = row.slice(0, row.indexOf('=')).map(part => typeof part === 'string' ? part : values[signs.indexOf(JSON.stringify(part))]).join(' ')
      return text.split(' + ').reduce((sum, part) => sum + part.split(' × ').reduce((product, n) => product * Number(n), 1), 0)
    }
    const found = new Set<number>()
    const search = (values: number[]) => {
      if (values.length < signs.length) {
        for (let n = 1; n < 20; n++) search([...values, n])
        return
      }
      if (rows.slice(0, -1).every(row => total(row, values) === Number(row.at(-1)))) found.add(total(rows.at(-1)!, values))
    }
    search([])
    expect([...found].map(String)).toEqual([right(draft) as string])
  })
  expect(seen).toBeGreaterThan(60)
}, 30000)

test('brick walls have one number that fits', () => {
  let seen = 0
  many(300, LEVELS, numbers, (draft) => {
    if (draft.figure?.kind !== 'bricks') return
    seen++
    const { rows } = draft.figure, base = rows.at(-1)!, spot = rows.flat().indexOf(null), found = new Set<number>()
    const search = (bricks: number[]) => {
      if (bricks.length < base.length) {
        const fixed = base[bricks.length]
        for (let n = 0; n < 40; n++) if (!fixed || Number(fixed) === n) search([...bricks, n])
        return
      }
      const wall = [bricks]
      while (wall[0]!.length > rows[0]!.length) wall.unshift(wall[0]!.slice(1).map((n, i) => n + wall[0]![i]!))
      if (rows.every((row, y) => row.every((brick, x) => !brick || Number(brick) === wall[y]![x]))) found.add(wall.flat()[spot]!)
    }
    search([])
    expect([...found].map(String)).toEqual([right(draft) as string])
  })
  expect(seen).toBeGreaterThan(60)
}, 30000)

test('the patterns hold for the tile that completes them', () => {
  const features = (tile: Tile) => [tile[0]!.s, tile[0]!.c, tile.length, tile[0]!.r, tile[0]!.a ?? 0, tile[0]!.f ?? 0].map(String)
  many(300, LEVELS, patterns, (draft) => {
    const figure = draft.figure!
    if (figure.kind !== 'tiles' || figure.cols !== 3 || figure.tiles[0]![0]!.s === 'bar') return
    // Each feature is fixed in a row, fixed in a column, or there once in each. Only one answer keeps to that.
    const fits = (last: Tile) => {
      const grid = [...figure.tiles.slice(0, 8) as Tile[], last].map(features)
      const counted = new Set(grid.map(signs => signs[2])).size > 1
      return grid[0]!.every((_, f) => {
        // Two or three signs are drawn smaller to fit, so then size is no rule.
        if (f === 3 && counted) return true
        const at = (r: number, c: number) => grid[r * 3 + c]![f]!
        const lines = (get: (a: number, b: number) => string) => [0, 1, 2].map(a => new Set([0, 1, 2].map(b => get(a, b))).size)
        const rows = lines(at), cols = lines((c, r) => at(r, c))
        const calm = (sizes: number[]) => sizes.every(size => size === 1), full = (sizes: number[]) => sizes.every(size => size === 3)
        return (calm(rows) && (full(cols) || calm(cols))) || (calm(cols) && full(rows)) || (full(rows) && full(cols))
      })
    }
    expect(draft.options.filter(option => fits(option as Tile))).toEqual([right(draft)])
  })
})

test('a net folds so that each side has one opposite', () => {
  expect(NETS).toHaveLength(11)
  for (const net of NETS) {
    const other = opposites(net)
    expect(new Set(other).size).toBe(6)
    other.forEach((j, i) => {
      expect(j).not.toBe(i)
      expect(other[j]).toBe(i)
      // Neighbours in the net share an edge of the cube, so they are never opposite.
      expect(Math.abs(net[i]![0] - net[j]![0]) + Math.abs(net[i]![1] - net[j]![1])).toBeGreaterThan(1)
    })
  }
  // The well-known cross: in the row of four, one between; and the two flaps.
  const cross: Cell[] = [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]]
  expect(opposites(cross)).toEqual([5, 3, 4, 1, 2, 0])
})

test('turned pieces match, flipped and changed ones do not', () => {
  const cells = (tile: Option) => (tile as Tile).map(({ x, y }): Cell => [Math.round(x / 10) / 2, Math.round(y / 10) / 2])
  many(200, [1, 2], turn, (draft) => {
    if (draft.figure!.kind !== 'tiles') throw Error('no piece')
    const key = pieceKey(cells(draft.figure!.tiles[0]!))
    draft.options.forEach((option, i) => expect(pieceKey(cells(option)) === key).toBe(i === draft.answer))
  })
  many(200, [3], turn, (draft) => {
    const keys = draft.options.map(option => pieceKey(cells(option)))
    keys.forEach((key, i) => expect(keys.filter(other => other === key).length).toBe(i === draft.answer ? 1 : keys.length - 1))
    expect(pieceKey(flipped(cells(right(draft))))).toBe(keys[(draft.answer + 1) % keys.length]!)
  })
})

test('cubes add up and folded paper opens like a mirror', () => {
  many(200, LEVELS, cubes, (draft) => {
    if (draft.figure!.kind !== 'cubes') throw Error('no cubes')
    const { stacks } = draft.figure!
    expect(stacks.flat().reduce((sum, n) => sum + n, 0)).toBe(Number(right(draft)))
    stacks.forEach((row, y) => row.forEach((n, x) => expect(n).toBeLessThanOrEqual(Math.min(row[x - 1] ?? 9, stacks[y - 1]?.[x] ?? 9))))
  })
  many(200, [2, 3], punch, (draft, level) => {
    if (draft.figure!.kind !== 'tiles') throw Error('no paper')
    const holes = (tile: Option) => (tile as Tile).filter(({ s }) => s === 'circle').map(({ x, y }) => `${x},${y}`).sort()
    const open = holes(right(draft)), punched = holes(draft.figure!.tiles.at(-1)!)
    const sideways = (draft.figure!.tiles.slice(0, -1) as Tile[]).map(tile => tile.find(({ s }) => s === 'arrow')!.a! % 180 === 0)
    for (const across of sideways) expect(open.map(hole => hole.split(',').map(Number)).map(([x, y]) => across ? `${100 - x!},${y}` : `${x},${100 - y!}`).sort()).toEqual(open)
    expect(open.length).toBe(punched.length * 2 ** (level - 1))
    for (const hole of punched) expect(open).toContain(hole)
  })
})

test('what you had to remember is gone when the question comes', () => {
  many(100, LEVELS, where, (draft) => {
    const shown = draft.study!.figure, asked = draft.figure!
    if (shown.kind !== 'tiles' || asked.kind !== 'tiles') throw Error('no tiles')
    expect(asked.tiles.filter(tile => tile?.length)).toEqual([])
    expect(shown.tiles[asked.tiles.indexOf(null)]).toEqual(right(draft) as Tile)
  })
  many(100, LEVELS, gone, (draft) => {
    const shown = draft.study!.figure, asked = draft.figure!
    if (shown.kind !== 'tiles' || asked.kind !== 'tiles') throw Error('no tiles')
    draft.options.forEach((option, i) => {
      expect(shown.tiles.some(tile => same(tile!, option))).toBe(i === draft.answer)
      expect(asked.tiles.some(tile => same(tile!, option))).toBe(false)
    })
  })
  many(100, LEVELS, backwards, (draft) => {
    if (draft.study!.figure.kind !== 'word') throw Error('no number')
    expect([...draft.study!.figure.text].reverse().join('')).toBe(right(draft) as string)
    expect(draft.figure).toBeUndefined()
  })
})

test('the logic holds in every possible world', () => {
  // A world says for each of three things whether it is an A, a B and a C. Pim is the first one.
  const worlds = Array.from({ length: 8 ** 3 }, (_, n) => [n & 7, n >> 3 & 7, n >> 6].map(kind => ({ a: !!(kind & 1), b: !!(kind & 2), c: !!(kind & 4) })))
  type World = typeof worlds[number]
  const all = (x: 'a' | 'b' | 'c', y: 'a' | 'b' | 'c') => (world: World) => world.every(thing => !thing[x] || thing[y])
  const some = (x: 'a' | 'b' | 'c', y: 'a' | 'b' | 'c') => (world: World) => world.some(thing => thing[x] && thing[y])
  const no = (x: 'a' | 'b' | 'c', y: 'a' | 'b' | 'c') => (world: World) => !some(x, y)(world)
  const claims: [((world: World) => boolean)[], (world: World) => boolean][] = [
    [[all('a', 'b'), all('b', 'c')], all('a', 'c')],
    [[all('a', 'b'), all('b', 'c')], all('c', 'a')],
    [[all('a', 'b'), world => !world[0]!.b], world => world[0]!.a],
    [[all('a', 'b'), world => world[0]!.b], world => world[0]!.a],
    [[no('a', 'b'), all('c', 'a')], no('c', 'b')],
    [[no('a', 'b'), all('c', 'a')], some('c', 'b')],
    [[some('a', 'b'), all('b', 'c')], some('a', 'c')],
    [[some('a', 'b'), some('b', 'c')], some('a', 'c')]
  ]
  LOGIC.forEach(([, , answer], i) => {
    const [given, claim] = claims[i]!, outcomes = new Set(worlds.filter(world => given.every(says => says(world))).map(claim))
    expect(answer).toBe(outcomes.size > 1 ? 2 : outcomes.has(true) ? 0 : 1)
  })
})

test('who is the oldest has one answer', () => {
  const orders = (names: string[]): string[][] => names.length < 2 ? [names] : names.flatMap((name, i) => orders(names.filter((_, j) => j !== i)).map(rest => [name, ...rest]))
  many(60, LEVELS, order, (draft) => {
    const facts = [...draft.ask.matchAll(/(\w+) is (\w+) than (\w+)\./g)], up = ['older', 'taller', 'faster']
    const fits = orders(draft.options as string[]).filter(line => facts.every(([, a, how, b]) => line.indexOf(a!) < line.indexOf(b!) === up.includes(how!)))
    const spot = /second/.test(draft.ask) ? 1 : /(youngest|shortest|slowest)\?/.test(draft.ask) ? -1 : 0
    expect([...new Set(fits.map(line => line.at(spot)))]).toEqual([right(draft) as string])
  })
})

// ---- The test itself

function begin(names: string[], solo = false) {
  const exam = new Exam('IQ-TEST', false, solo, seeded(5)), ids = names.map(name => exam.add(name) as number)
  exam.start(0)
  return { exam, ids }
}
/** Go on to the next question, through title pages and things to remember. */
function toQuestion(exam: Exam) {
  while (exam.view.phase !== 'ask') exam.advance(exam.view.end)
  return exam.view.end - exam.view.duration
}
const key = (exam: Exam) => (exam as unknown as { questions: { answer: number; why: string }[] }).questions[exam.view.round]!

test('a test runs from the first paper to the result, and never leaks an answer', () => {
  for (const length of LENGTHS) {
    const { exam, ids } = begin(['Ann', 'Bo'])
    exam.lobby(0)
    exam.view.length = length
    exam.start(0)
    const papers: string[] = []
    for (let asked = 0; asked < length; asked++) {
      const now = toQuestion(exam), { answer, why } = key(exam), { question } = exam.view
      papers.push(question!.paper)
      expect(Object.keys(question!).sort()).toEqual(['ask', 'figure', 'level', 'options', 'paper'])
      expect(exam.view.result).toBeUndefined()
      if (why) expect(JSON.stringify(exam.view)).not.toContain(JSON.stringify(why))
      expect(exam.answer(ids[0]!, answer, false, now + 100)).toBe(true)
      expect(exam.answer(ids[0]!, 0, false, now + 200)).toBe(false)
      expect(exam.tick(now + 300)).toBe(false)
      exam.answer(ids[1]!, (answer + 1) % question!.options.length, false, now + 400)
      expect(exam.tick(now + 500)).toBe(true)
      expect(exam.view.phase).toBe('reveal')
      expect(exam.view.result).toMatchObject({ answer, why })
      exam.advance(now + 600)
    }
    expect([...new Set(papers)]).toEqual(ORDER)
    expect(exam.view.phase).toBe('final')
    const [ann, bo] = exam.view.people
    expect(ann!.score).toBe(exam.view.full)
    expect(ann!.iq).toBeGreaterThan(140)
    expect(bo!).toMatchObject({ score: 0, iq: 60 })
    expect(Object.values(ann!.papers!)).toEqual(ORDER.map(() => [length / 6, length / 6]))
  }
})

test('fast answers earn more and a struck match doubles or burns', () => {
  expect(worth(1, 0)).toBe(100)
  expect(worth(1, 0.15)).toBe(100)
  expect(worth(3, 1)).toBe(100)
  expect(worth(2, 0.5)).toBeLessThan(150)
  const { exam, ids } = begin(['Ann', 'Bo'])
  for (let strikes = 1; strikes <= 4; strikes++) {
    const now = toQuestion(exam), { answer } = key(exam), before = exam.view.people.map(({ score }) => score), points = POINTS[exam.view.question!.level - 1]!
    exam.answer(ids[0]!, answer, true, now)
    exam.answer(ids[1]!, (answer + 1) % exam.view.question!.options.length, strikes > 1, now)
    exam.tick(now + 1)
    // The fourth match doesn't exist.
    expect(exam.view.people[0]!.gain).toBe(strikes <= MATCHES ? points * 2 : points)
    expect(exam.view.people[1]!.score).toBe(Math.max(0, before[1]! - (strikes > 1 ? points / 2 : 0)))
    exam.advance(now + 2)
  }
  expect(exam.mine(ids[0]!)!.matches).toBe(0)
})

test('time, pauses, late arrivals and empty chairs', () => {
  const { exam, ids } = begin(['Ann', 'Bo'])
  const now = toQuestion(exam)
  exam.pause(now + 1000, true)
  expect(exam.tick(now + 1e6)).toBe(false)
  expect(exam.answer(ids[0]!, 0, false, now + 2000)).toBe(false)
  exam.pause(now + 60000, false)
  expect(exam.view.end).toBe(now + 59000 + exam.view.duration)
  exam.answer(ids[0]!, key(exam).answer, false, now + 59100)
  expect(exam.view.phase).toBe('ask')
  // Nobody waits for someone who is gone.
  exam.online(ids[1]!, false)
  expect(exam.tick(now + 59200)).toBe(true)
  expect(exam.view.people[0]!.gain).toBe(100)
  expect(exam.view.result!.picks).toEqual({ [ids[0]!]: key(exam).answer })
  exam.leave(ids[1]!)
  // Whoever comes late starts level with the last one.
  const cas = exam.add('Ann') as number
  expect(exam.person(cas)).toMatchObject({ name: 'Ann 2', score: 100 })
  toQuestion(exam)
  expect(exam.tick(exam.view.end)).toBe(true)
  expect(exam.view.people.every(({ gain }) => gain === 0)).toBe(true)
  while (exam.view.people.length < CANDIDATES) exam.add('Guest')
  expect(exam.add('One more')).toBe('full')
})

test('alone you choose when to go on, and only the leader runs the test', () => {
  const { exam, ids } = begin(['Ann'], true)
  const now = toQuestion(exam)
  exam.answer(ids[0]!, 0, false, now)
  exam.tick(now + 1)
  expect(exam.view).toMatchObject({ phase: 'reveal', end: 0 })
  expect(exam.tick(now + 1e7)).toBe(false)
  expect(exam.command(ids[0]!, false, { skip: true }, now)).toBe(false)
  expect(exam.command(ids[0]!, true, { skip: true }, now)).toBe(true)
  expect(exam.view.phase).not.toBe('reveal')
})

test('the same questions don’t come back in the next test', () => {
  const used = new Set<string>(), asked: string[] = [], random = seeded(3)
  for (let i = 0; i < 30; i++) asked.push(write(random, 'knowledge', 1, used).ask)
  expect(new Set(asked).size).toBe(30)
})

test('the party IQ sits on a bell curve', () => {
  expect(iqOf(0.45 * 1000, 1000)).toBe(100)
  expect(iqOf(0, 1000)).toBeGreaterThanOrEqual(55)
  expect(iqOf(5000, 1000)).toBe(160)
  expect([85, 100, 115, 130].map(brighterThan)).toEqual([16, 50, 84, 98])
  const people = [[0, 10], [1, 30], [2, 30]].map(([id, score]) => ({ id: id!, score: score!, name: '', online: true, gain: 0, ready: false }))
  expect(ranking(people).map(({ id }) => id)).toEqual([1, 2, 0])
})
