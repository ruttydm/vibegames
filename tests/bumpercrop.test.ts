import { expect, test } from 'bun:test'
import { LEVELS, think } from '../app/games/bumpercrop/bot'
import { COMPUTER, Duel, GOAL, GUEST, type Who } from '../app/games/bumpercrop/engine'
import { BIG, calm, copy, FASTEST, FRUIT, FULL, H, launch, RATE, reachable, SLOWEST, SMALL, sow, step, still, W, type Field, type News, type Point } from '../app/games/bumpercrop/field'

const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647
const speed = ({ vx, vy }: { vx: number; vy: number }) => Math.sqrt(vx * vx + vy * vy)
/** Two animals and nothing else, apart from one cherry in a corner, or the round would be over */
const bare = (one: Partial<Field['balls'][0]>, two: Partial<Field['balls'][0]> = {}): Field => ({
  seed: 5, ids: 9, bumpers: [], fruit: [{ id: 1, kind: 'cherry', x: 20, y: 20, vx: 0, vy: 0, air: 0 }],
  balls: [{ x: 300, y: 300, vx: 0, vy: 0, pile: [], ...one }, { x: 600, y: 580, vx: 0, vy: 0, pile: [], ...two }]
})
function roll(field: Field, steps = 60 * RATE) {
  const news: News[] = []
  let n = 0
  while (n < steps && field.last === undefined && !still(field)) {
    step(field, one => news.push(one))
    n++
  }
  return { news, n }
}

test('every field has room to play and fruit that can be reached', () => {
  for (let seed = 1; seed < 300; seed++) {
    const { fruit, bumpers, balls } = sow(seed * 7919)
    expect(fruit.length).toBeGreaterThan(8)
    expect(fruit.length).toBeLessThan(17)
    expect(bumpers.length).toBeGreaterThan(4)
    expect(bumpers.some(({ prize }) => prize) && bumpers.some(({ prize }) => !prize)).toBe(true)
    expect(balls.map(({ x, y }) => [x > W / 2, y > H / 2])).toEqual([[true, true], [false, false]])
    for (const { x, y } of fruit) {
      expect(reachable({ bumpers } as Field, x, y)).toBe(true)
      for (const bumper of bumpers) expect(Math.hypot(bumper.x - x, bumper.y - y)).toBeGreaterThan((bumper.big ? BIG : SMALL) + FRUIT)
    }
  }
  expect(sow(12)).toEqual(sow(12))
  expect(sow(12)).not.toEqual(sow(13))
})

test('shots are as fast as in the recordings, and roll out as far', () => {
  const field = bare({})
  launch(field.balls[0], [FULL, 0])
  expect(speed(field.balls[0])).toBeCloseTo(FASTEST)
  launch(field.balls[0], [900, 0])
  expect(speed(field.balls[0])).toBeCloseTo(FASTEST)
  launch(field.balls[0], [0, 1])
  expect(speed(field.balls[0])).toBeLessThan(SLOWEST + 10)
  // 3% less after every thirtieth of a second, and a little
  launch(field.balls[0], [0, -FULL / 2])
  const before = speed(field.balls[0])
  for (let i = 0; i < 4; i++) step(field)
  expect(speed(field.balls[0]) / before).toBeCloseTo(0.97, 2)
  const { n } = roll(field)
  expect(n / RATE).toBeGreaterThan(3)
  expect(n / RATE).toBeLessThan(8)
})

test('the same start gives the same end, however often it is copied on the way', () => {
  for (let seed = 1; seed < 12; seed++) {
    const one = sow(seed * 31)
    launch(one.balls[0], [-310, -205])
    launch(one.balls[1], [260, 333])
    const two = JSON.parse(JSON.stringify(one)) as Field
    for (let n = 0; n < 900; n++) {
      step(one)
      step(two)
      if (n % 100 === 0) Object.assign(two, copy(two))
    }
    expect(two).toEqual(one)
  }
})

test('the physics only uses maths that every browser rounds the same', async () => {
  const code = (await Bun.file('app/games/bumpercrop/field.ts').text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
  expect([...new Set([...code.matchAll(/Math\.(\w+)/g)].map(([, name]) => name))].sort()).toEqual(['abs', 'floor', 'imul', 'max', 'min', 'round', 'sqrt'])
  expect(code).not.toContain('**')
})

test('a bale stays, a rosette is a point and gone', () => {
  for (const prize of [false, true]) {
    const field = bare({ vx: 800 })
    field.bumpers.push({ id: 2, x: 420, y: 300, big: true, prize })
    const { news } = roll(field, 40)
    expect(news[0]).toMatchObject({ type: 'bumper', who: 0, id: 2, prize })
    expect(field.balls[0].vx).toBeLessThan(-600)
    expect(field.bumpers).toHaveLength(prize ? 0 : 1)
    expect(field.balls[0].pile).toEqual(prize ? ['rosette'] : [])
  }
})

test('a crash costs both their top point, unless that is a rosette', () => {
  const crash = (one: Point[], two: Point[]) => {
    const field = bare({ vx: 900, pile: one }, { x: 420, y: 300, pile: two })
    const { news } = roll(field, 20)
    return { field, kinds: news.map(({ type }) => type) }
  }
  const { field, kinds } = crash(['cherry', 'banana'], ['grapes'])
  expect(kinds).toEqual(['crash', 'cough', 'cough'])
  expect(field.balls.map(({ pile }) => pile)).toEqual([['cherry'], []])
  expect(field.fruit.slice(1).map(({ kind }) => kind)).toEqual(['banana', 'grapes'])
  expect(field.fruit.slice(1).every(({ air }) => air > 0)).toBe(true)
  const safe = crash(['cherry', 'rosette'], [])
  expect(safe.kinds).toEqual(['crash', 'safe'])
  expect(safe.field.balls[0].pile).toEqual(['cherry', 'rosette'])
})

test('the last bite ends the round and brings one more', () => {
  const field = bare({ x: 120, y: 20, vx: -500 })
  roll(field)
  expect(field.last).toBe(0)
  expect(field.balls[0].pile).toEqual(['cherry', 'grapes'])
  const now = copy(field)
  step(field)
  expect(field).toEqual(now)
})

// ---- The room
function table(seed = 3, solo = false) {
  const duel = new Duel('CROP-TEST', false, solo, seeded(seed))
  const ann = duel.add('Ann') as number
  let now = 1000
  return {
    duel, ann, view: duel.view,
    get now() {
      return now
    },
    say: (id: number, data: Record<string, unknown>) => duel.command(id, id === ann, data, now),
    wait(ms: number) {
      for (const until = now + ms; now < until;) {
        now = Math.min(until, duel.view.end && duel.view.paused === null ? Math.max(now + 1, duel.view.end) : until)
        duel.tick(now)
      }
    },
    until(good: () => boolean) {
      for (let i = 0; i < 4000 && !good(); i++) {
        now = Math.max(now + 1, duel.view.end || now + 500)
        duel.tick(now)
      }
      expect(good()).toBe(true)
    }
  }
}

test('both shoot in the same moment, and the first to aim has a point for it', () => {
  const { duel, ann, view, say, wait } = table(), bo = duel.add('Bo') as number
  expect(duel.add('Cleo')).toBe('full')
  expect(say(bo, { start: true })).toBe(false)
  expect(say(ann, { start: true })).toBe(true)
  expect(view.phase).toBe('ready')
  wait(3000)
  expect(view).toMatchObject({ phase: 'play', round: 1, run: 1 })
  // Nothing happens by itself: nobody has to hurry.
  wait(60_000)
  expect(view.run).toBe(1)
  expect(say(bo, { aim: [120, 50] })).toBe(true)
  expect(view.aims).toEqual([null, { dx: 120, dy: 50, set: false }])
  for (const aim of [[1, 2], [1.5, 90], [90], 'up', [5000, 0], null]) expect(say(bo, { shoot: aim })).toBe(false)
  expect(say(bo, { shoot: [120, 50] })).toBe(true)
  expect(say(bo, { shoot: [-120, 50] })).toBe(false)
  expect(view.run).toBe(1)
  expect(say(ann, { shoot: [-200, -200] })).toBe(true)
  expect(view).toMatchObject({ run: 2, first: 1, aims: [null, null] })
  expect(view.field!.balls.map(({ pile }) => pile.length)).toEqual([0, 1])
  // No new shot while they fly
  expect(say(ann, { shoot: [-200, -200] })).toBe(false)
  expect(calm(view.field!.balls[0])).toBe(false)
})

test('what a screen works out from a shot is what the server goes on with', () => {
  const { duel, ann, view, say, wait } = table(8), bo = duel.add('Bo') as number, random = seeded(4)
  say(ann, { start: true })
  wait(3000)
  let shots = 0
  while (view.phase === 'play' && shots < 40) {
    const { run } = view, screen = copy(view.field!), at = view.start
    const aim = () => [Math.round(random() * 600 - 300) || 50, Math.round(random() * 600 - 300) || 50]
    while (view.run === run && view.phase === 'play') {
      wait(50)
      for (const id of [ann, bo]) say(id, { shoot: aim() })
    }
    // The next shot starts a moment after the server let go, from where the animals were then.
    const steps = Math.floor((view.start - 60 - at) * RATE / 1000 + 0.001)
    if (view.phase !== 'play') {
      roll(screen)
      expect(screen.last).toBeDefined()
      break
    }
    for (let n = 0; n < steps; n++) step(screen)
    shots++
    expect(view.field!.balls.map(({ x, y }) => [x, y])).toEqual(screen.balls.map(({ x, y }) => [x, y]))
    expect(view.field!.fruit).toEqual(screen.fruit)
  }
  expect(shots).toBeGreaterThan(1)
})

test('alone against the computer, right up to the last round and a rematch', () => {
  for (const level of [0, 1, 2]) {
    const { ann, view, say, until } = table(level + 20, true)
    say(ann, { level })
    say(ann, { look: 'frog' })
    say(ann, { start: true })
    expect(view.sides.map(({ id, look }) => [id, look === 'frog'])).toEqual([[ann, true], [COMPUTER, false]])
    const random = seeded(level + 5)
    for (let n = 0; n < 4000 && view.phase !== 'final'; n++) {
      if (view.phase === 'play' && !view.aims[0]?.set) say(ann, { shoot: think(view.field!, 0, undefined, 0, random) })
      const before = view.serial + ':' + view.run + !!view.aims[0]?.set + !!view.aims[1]?.set
      let tries = 0
      until(() => before !== view.serial + ':' + view.run + !!view.aims[0]?.set + !!view.aims[1]?.set || tries++ > 2)
    }
    expect(view.phase).toBe('final')
    expect(Math.max(...view.wins)).toBe(GOAL)
    expect(say(ann, { again: true })).toBe(true)
    expect(view).toMatchObject({ phase: 'ready', wins: [0, 0] })
  }
}, 30_000)

test('the better computer wins more often', () => {
  let won = 0, lost = 0
  const random = seeded(77)
  for (let i = 0; i < 30; i++) {
    const field = sow(i * 97 + 3)
    for (let shot = 0; shot < 80 && field.last === undefined; shot++) {
      const aims = [2, 0].map((level, who) => think(field, who as Who, undefined, level, random))
      aims.forEach((aim, who) => launch(field.balls[who as Who], aim))
      for (let n = 0; n < 5000 && field.last === undefined && (n < 20 || !field.balls.every(calm)); n++) step(field)
    }
    expect(field.last).toBeDefined()
    const [one, two] = field.balls.map(({ pile }) => pile.length) as [number, number]
    if (one > two) won++
    if (one < two) lost++
  }
  expect(won).toBeGreaterThan(lost)
  expect(LEVELS).toHaveLength(3)
}, 30_000)

test('two people on one screen each have their own arrow', () => {
  const { ann, view, say, wait } = table(5, true)
  say(ann, { shared: true })
  say(ann, { start: true })
  wait(3000)
  expect(view.sides[1]!.id).toBe(GUEST)
  say(ann, { shoot: [90, 90], who: 1 })
  expect(view.aims[1]?.set).toBe(true)
  say(ann, { shoot: [-90, -90], who: 0 })
  expect(view).toMatchObject({ run: 2, first: 1 })
  // In a room with two screens nobody shoots for somebody else.
  const other = table(6), bo = other.duel.add('Bo') as number
  expect(other.say(other.ann, { shared: true })).toBe(false)
  other.say(other.ann, { start: true })
  other.wait(3000)
  other.say(bo, { shoot: [90, 90], who: 0 })
  expect(other.view.aims.map(aim => !!aim)).toEqual([false, true])
})

test('a pause holds everything, and the field goes on where it was', () => {
  const { duel, ann, view, say, wait } = table(5), bo = duel.add('Bo') as number
  say(ann, { start: true })
  wait(3000)
  say(ann, { shoot: [-300, -100] })
  say(bo, { shoot: [300, 100] })
  wait(500)
  const { start, end, run } = view
  say(bo, { pause: true })
  wait(90_000)
  expect(view).toMatchObject({ run, start })
  expect(say(ann, { shoot: [-300, -100] })).toBe(false)
  say(ann, { pause: false })
  expect(view.start).toBe(start + 90_000)
  if (end) expect(view.end).toBe(end + 90_000)
})

test('the computer helps out when somebody is gone, and a newcomer takes its place', () => {
  const { duel, ann, view, say, wait } = table(5), bo = duel.add('Bo') as number
  say(ann, { start: true })
  wait(3000)
  duel.leave(bo)
  expect(view.sides[1]!.id).toBe(COMPUTER)
  const look = view.sides[1]!.look, cleo = duel.add('Cleo') as number
  expect(view.sides[1]).toEqual({ id: cleo, name: 'Cleo', look })
  expect(duel.add('Dirk')).toBe('full')
  expect(say(cleo, { shoot: [200, 90] })).toBe(true)
})
