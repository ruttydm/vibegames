import { expect, test } from 'bun:test'
import { Brain } from '../app/games/suepeople/bot'
import { dreamPairs, Startups, type Who } from '../app/games/suepeople/engine'
import { bare, crawlIn, DOOR, fits, freshFeatures, places, planOf, put, settled, sound, touches, type Floor } from '../app/games/suepeople/floor'
import { Burglar, Heist, middle, officeOf, push } from '../app/games/suepeople/heist'
import { BUILD, COURT, FEATURES, HEIST, MONTH, PITCH_AT, START, type Feature } from '../app/games/suepeople/rules'

/** The same dice every time */
const dice = (seed: number) => () => {
  seed = (seed + 0x6D2B79F5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
function office(random: () => number, pieces: number, bugs = 0): Floor {
  let floor = bare()
  for (let i = 0; i < pieces; i++) {
    const list = freshFeatures(floor), feature = list[Math.floor(random() * list.length)]!, spot = places(floor, feature, dreamPairs, random)[0]
    if (spot) floor = put(floor, feature, spot.cells)
  }
  for (let i = 0; i < bugs; i++) {
    const cell = crawlIn(floor, random)
    if (cell !== undefined) floor = settled({ ...floor, bugs: [...floor.bugs, cell] })
  }
  return floor
}
/** Two people at the table, and a clock of our own */
function table(seed = 3, quarters = 4) {
  const game = new Startups('SUE-TEST', false, false, dice(seed)), clock = { now: 1e9 }
  game.add('Ann')
  game.add('Bo')
  game.command(0, true, { quarters }, clock.now)
  game.command(0, true, { start: true }, clock.now)
  const until = (done: () => boolean) => {
    for (let i = 0; i < 60000 && !done(); i++) game.tick(clock.now = Math.max(clock.now + 1, game.wake() + 1))
    expect(done()).toBe(true)
  }
  const say = (who: number, data: Record<string, unknown>) => game.command(who, who === 0, data, clock.now)
  until(() => game.city > 0)
  return { game, clock, until, say }
}
/** Put a feature down where it fits best. */
function build({ game, say }: ReturnType<typeof table>, who: Who, feature: Feature) {
  expect(say(who, { build: feature })).toBe(true)
  const { x, y, turns } = places(game.firms[who].floor, feature, dreamPairs, () => 0)[0]!
  expect(say(who, { place: true, x, y, turns })).toBe(true)
}
/** Wait for a month in which the city moves. */
const inMonth = ({ game, until }: ReturnType<typeof table>, month: number) => until(() => game.view.phase === 'month' && game.view.month === month)

test('every office you can build is one you can walk through', () => {
  const random = dice(1)
  for (let i = 0; i < 40; i++) {
    const floor = office(random, 1 + i % 11, i % 4), plan = planOf(floor), { boards } = officeOf(floor), run = new Heist(floor)
    expect(sound(floor, plan)).toBe(true)
    expect(floor.rooms.flatMap(({ cells }) => cells)).not.toContain(DOOR)
    for (const cell of floor.guards.flat()) expect(plan.far[cell]).toBeLessThan(Infinity)
    // Nobody hangs a whiteboard inside a desk or a wall, and the front door is free.
    for (const { x, y } of [...boards, middle(DOOR)]) expect(Math.hypot(...push(run.office, x, y).map((at, i) => at - [x, y][i]!))).toBeLessThan(0.01)
  }
}, 20000)
test('a room can’t stick out, overlap, block the door or hang loose from what it extends', () => {
  const floor = put(bare(), 'chat', [0, 1, 7, 8])
  expect(fits(floor, 'viral', 4, 0, 0)).toContain('sticks out')
  expect(fits(floor, 'video', 1, 0, 0)).toContain('already a room')
  expect(fits(floor, 'viral', 1, 4, 0)).toContain('front door')
  expect(fits(floor, 'chat', 4, 2, 0)).toContain('touch')
  expect(fits(floor, 'chat', 0, 2, 0)).toEqual([14, 15])
  expect(touches(put(floor, 'viral', [14, 15, 16, 17]), 'chat', 'viral')).toBe(true)
})
test('patience pays in a break-in, and there is time enough', () => {
  const random = dice(5), out = [0, 0, 0]
  for (let i = 0; i < 60; i++) {
    const nerve = i % 3, heist = new Heist(office(random, 3 + i % 6, 1)), burglar = new Burglar(heist, 0, nerve / 2, random)
    while (!heist.ending) {
      burglar.step(0.1)
      heist.step(0.1)
    }
    expect(heist.ending).not.toBe('late')
    if (heist.ending === 'out' && heist.copied.length) out[nerve]!++
  }
  expect(out[2]! / 20).toBeGreaterThan(0.65)
  expect(out[0]! / 20).toBeLessThan(0.6)
  expect(out[2]!).toBeGreaterThan(out[0]!)
}, 20000)
test('nobody walks through a wall or jumps to the whiteboard', () => {
  const heist = new Heist(put(bare(), 'chat', [0, 1, 7, 8])), { thief, office: { boards } } = heist, [board] = boards
  expect(heist.moved(board!.x, board!.y, false, 0.1)).toBe(false)
  expect(heist.moved(thief.x, thief.y - 0.3, false, 0.1)).toBe(true)
  expect(heist.moved(NaN, 0, false, 0.1)).toBe(false)
})

test('whole years between computers end, with money that adds up', () => {
  for (const [seed, quarters] of [[2, 4], [9, 2]] as const) {
    const it = table(seed, quarters), { game } = it
    for (const who of [0, 1] as Who[]) {
      game.firms[who].brain = new Brain(game, who, 1, dice(seed + who))
      game.firms[who].think = game.city + 500
    }
    it.until(() => {
      for (const { cash, floor } of game.firms) if (!(cash >= 0) || !sound(floor)) throw new Error('broken')
      return game.view.phase === 'final'
    })
    const { money, winner, why } = game.view.result!
    if (why === 'year') {
      expect(game.view.month).toBe(quarters * 3)
      expect(money[winner].value).toBeGreaterThanOrEqual(money[winner ? 0 : 1].value)
    }
  }
}, 20000)
test('the first feature is free, a second one in the same month costs double and brings bugs', () => {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  expect(Math.round(game.cashNow(0))).toBe(START)
  build(it, 0, 'viral')
  expect(Math.round(game.cashNow(0))).toBe(START - BUILD[1])
  expect(game.firms[0].floor.bugs).toHaveLength(2)
  expect(it.say(0, { build: 'video' })).toBe(false)
  it.until(() => game.city > 40000)
  // People come for what they want, and a fair price scares nobody.
  expect(game.view.folk.filter(({ hood, at }) => hood === 0 && at === 0).length).toBeGreaterThan(8)
  expect(game.view.folk.some(({ at }) => at === 1)).toBe(false)
})
test('whoever doesn’t put a room down gets one from the staff, with a bug', () => {
  const it = table(), { game } = it
  expect(it.say(0, { build: 'ai' })).toBe(true)
  it.until(() => !game.firms[0].hand)
  expect(game.firms[0].floor.rooms).toHaveLength(1)
  expect(game.firms[0].floor.bugs).toHaveLength(1)
})
test('the other side only hears what it may know', () => {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  inMonth(it, 3)
  it.until(() => game.city > 2 * MONTH + 3000)
  expect(it.say(0, { heist: 'front' })).toBe(true)
  const told = JSON.stringify([game.view, game.mine(1)])
  for (const secret of ['"visit"', '"hand"', '"guest"', 'burglary']) expect(told).not.toContain(secret)
  expect(JSON.stringify(game.view)).not.toMatch(/evidence|floor|cells/)
  // They don't know which room is which until they stand in it.
  expect(game.mine(0)!.visit!.known).toEqual([null])
  expect(game.motion(1)).toBeUndefined()
  expect(game.motion(-1)).toBeUndefined()
  game.firms[0].heist!.run.alarm = true
  expect(game.motion(1)!.home).toBeDefined()
  expect(game.mine(1)!.guest!.known).toEqual(['pay'])
})
test('in the last month nobody sees what the other is worth', () => {
  const it = table(4, 2)
  inMonth(it, 5)
  expect(it.game.view.sides[1]!.money).toBeDefined()
  inMonth(it, 6)
  expect(it.game.view.sides[1]!.money).toBeUndefined()
  expect(it.game.mine(1)!.money.value).toBeGreaterThan(0)
  it.until(() => it.game.view.phase === 'final')
  expect(it.game.view.result!.money).toHaveLength(2)
})

/** Play until somebody can sue. */
function trial(crime: 'burglary' | 'robots', proof: boolean) {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  it.until(() => game.view.phase === 'court')
  for (const firm of game.firms) firm.cash = 50000
  if (proof) game.firms[0].evidence.push({ crime, month: 3, quarter: 1 })
  it.say(0, { sue: crime })
  it.say(1, { sue: null })
  it.until(() => game.view.court!.step === 'answer')
  return it
}
test('a settled case keeps its secret, and an empty folder that is fought over costs money', () => {
  const bluff = trial('burglary', false)
  expect(JSON.stringify(bluff.game.mine(1))).not.toContain('empty')
  bluff.say(1, { fight: false })
  expect(bluff.game.view.court!.cases[0]!.outcome).toBe('settled')
  expect(bluff.game.firms[0].cash).toBe(50000 + COURT.settle)
  expect(bluff.game.firms[0].score.bluffs).toBe(1)
  const fought = trial('burglary', false)
  fought.say(1, { fight: true })
  expect(fought.game.view.court!.cases[0]!.outcome).toBe('empty')
  expect(fought.game.firms[1].cash).toBe(50000 + COURT.empty)
  const real = trial('robots', true)
  real.say(1, { fight: true })
  expect(real.game.view.court!.cases[0]!.outcome).toBe('real')
  expect(real.game.firms[0].cash).toBe(50000 + COURT.guilty)
  expect(real.game.firms[0].evidence).toHaveLength(0)
})
test('the big customer counts both offers at once, and a promise nobody keeps becomes proof', () => {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  it.until(() => game.view.phase === 'pitch' && game.view.pitch!.step === 'offer')
  expect(game.city).toBe(MONTH + PITCH_AT)
  const answer = (game as unknown as { answer: Feature[] }).answer, wrong = [answer[0]!, ...FEATURES.filter(feature => !answer.includes(feature)).slice(0, 2)]
  expect(JSON.stringify(game.view)).not.toContain('"answer"')
  expect(it.say(0, { offer: { features: answer, price: 2 } })).toBe(true)
  expect(it.say(0, { offer: { features: wrong, price: 2 } })).toBe(false)
  expect(it.say(1, { offer: { features: wrong, price: 0 } })).toBe(true)
  it.until(() => game.view.pitch!.step === 'signed')
  expect(game.view.pitch!.rounds[0]!.map(({ right }) => right)).toEqual([3, 1])
  expect(game.view.pitch!.winner).toBe(0)
  const missing = answer.filter(feature => feature !== 'chat')
  expect(game.view.sides[0]!.contracts[0]!.promised.toSorted()).toEqual(missing.toSorted())
  it.until(() => game.view.month === 3 + missing.length)
  expect(game.view.sides[0]!.contracts).toHaveLength(0)
  expect(game.firms[1].evidence.map(({ crime }) => crime)).toContain('promise')
})
test('a pause stops the city, and two people who are ready skip ahead', () => {
  const it = table(), { game, clock } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  it.say(0, { pause: true })
  const before = game.city
  clock.now += 60000
  game.tick(clock.now)
  expect(game.city).toBe(before)
  it.say(1, { pause: false })
  game.tick(clock.now += 1000)
  expect(game.city).toBeLessThan(before + 1100)
  it.say(0, { ready: true })
  expect(game.view.month).toBe(1)
  it.say(1, { ready: true })
  game.tick(clock.now += 5)
  expect(game.view.month).toBe(2)
  expect(game.view.sides.some(({ ready }) => ready)).toBe(false)
})
test('a copied idea is free to build and sells for cash when you have it already', () => {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  inMonth(it, 3)
  const steal = (feature: Feature) => {
    it.say(0, { heist: 'front' })
    const { run } = game.firms[0].heist!
    run.copied.push(feature)
    run.ending = 'out'
    it.until(() => !game.firms[0].heist)
  }
  it.until(() => game.city > 2 * MONTH + 3000)
  steal('pay')
  expect(game.mine(0)!.copies).toEqual(['pay'])
  expect(game.cost(0, 'pay')).toBe(0)
  expect(it.say(0, { heist: 'front' })).toBe(false)
  build(it, 0, 'pay')
  inMonth(it, 5)
  it.until(() => game.city > 4 * MONTH + 3000)
  const before = game.cashNow(0)
  steal('pay')
  expect(game.mine(0)!.report!.sold).toBeGreaterThan(HEIST.sell)
  expect(game.cashNow(0)).toBeGreaterThan(before)
})
test('robots take a neighbourhood away for a while, unless somebody pays the bouncer in time', () => {
  const it = table(), { game } = it
  build(it, 0, 'pay')
  build(it, 1, 'pay')
  inMonth(it, 4)
  it.until(() => game.view.phase === 'month' && game.stop === 4 * MONTH)
  for (const firm of game.firms) firm.cash = 50000
  const theirs = (hood: number) => game.view.folk.filter(({ hood: where, at }) => where === hood && at === 1).length
  expect(it.say(0, { robots: true })).toBe(true)
  expect(it.say(0, { robots: true })).toBe(false)
  const { hood } = game.view.robots[0]!, before = theirs(hood)
  expect(before).toBeGreaterThan(3)
  it.until(() => game.view.robots[0]?.state === 'there')
  expect(it.say(1, { bouncer: true })).toBe(false)
  const landed = game.city
  it.until(() => game.city > landed + 9000)
  // Only the biggest fans stay.
  expect(theirs(hood)).toBeLessThan(before / 2)
  const other = table()
  build(other, 0, 'pay')
  build(other, 1, 'pay')
  other.until(() => other.game.view.month === 4 && other.game.view.phase === 'month' && other.game.stop === 4 * MONTH)
  for (const firm of other.game.firms) firm.cash = 50000
  other.say(0, { robots: true })
  expect(other.say(1, { bouncer: true })).toBe(true)
  other.until(() => !other.game.view.robots.length)
  expect(other.game.view.folk.some(({ at }) => at === 1)).toBe(true)
})
test('who owns a patent gets paid, and only for something the other didn’t have yet', () => {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  inMonth(it, 4)
  for (const firm of game.firms) firm.cash = 50000
  expect(it.say(0, { patent: 'video' })).toBe(false)
  expect(it.say(0, { patent: 'chat' })).toBe(true)
  const before = game.income(0)
  build(it, 1, 'chat')
  expect(game.income(0)).toBeGreaterThan(before)
})
test('a hopeless year may be sold, and who refuses has one quarter to come back', () => {
  const ahead = () => {
    const it = table(5)
    build(it, 0, 'pay')
    it.until(() => it.game.view.month === 6 && it.game.view.phase === 'month')
    it.game.firms[0].cash = 1e6
    it.until(() => it.game.view.court?.step === 'offer')
    expect(it.game.view.court!.leader).toBe(0)
    expect(it.say(1, { buy: true })).toBe(false)
    expect(it.say(0, { buy: true })).toBe(true)
    return it
  }
  const sold = ahead()
  expect(sold.say(0, { sell: true })).toBe(false)
  sold.say(1, { sell: true })
  expect(sold.game.view.result).toMatchObject({ winner: 0, why: 'sold' })
  const proud = ahead()
  proud.say(1, { sell: false })
  expect(proud.game.view.month).toBe(7)
  proud.until(() => proud.game.view.phase === 'final')
  expect(proud.game.view.result).toMatchObject({ winner: 0, why: 'refused' })
  expect(proud.game.view.month).toBe(9)
  const back = ahead()
  back.say(1, { sell: false })
  back.game.firms[1].cash = 1e6
  back.until(() => back.game.view.month === 10)
  expect(back.game.view.phase).toBe('month')
})
test('nonsense from a browser changes nothing, and never keeps the server busy', () => {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  inMonth(it, 3)
  const before = JSON.stringify(game.firms[1].floor.guards)
  for (const cell of ['3', 'length', NaN, -1, 99, 2.5, null, [3]]) expect(it.say(1, { post: [0, 1, cell] })).toBe(false)
  for (const data of [{ move: 'pay', x: '1', y: {}, turns: null }, { place: true, x: 1e9, y: 0, turns: 0 }, { guard: ['a', 1] }, { squash: '4' }, { patent: '__proto__' }, { scrap: 'constructor' }]) expect(it.say(1, data)).toBe(false)
  expect(JSON.stringify(game.firms[1].floor.guards)).toBe(before)
  for (const firm of game.firms) firm.cash = 50000
  expect(it.say(0, { heist: 'front' })).toBe(true)
  for (const at of [[NaN, 1], ['1', '2'], [], [1e9, 0]]) it.say(0, { at, run: true })
  it.until(() => !game.firms[0].heist)
})
test('a burglar is never faster than somebody who runs, and running can’t be kept quiet', () => {
  const run = new Heist(bare()), from = run.thief.y
  for (let i = 0; i < 20; i++) run.moved(run.thief.x, run.thief.y - 0.45, false, 0)
  expect(from - run.thief.y).toBeLessThan(0.6)
  for (let i = 0; i < 10; i++) run.moved(run.thief.x, run.thief.y - 0.42, false, 0.1)
  expect(run.thief.run).toBe(true)
  const walker = new Heist(bare())
  for (let i = 0; i < 20; i++) walker.moved(walker.thief.x, walker.thief.y - 0.24, false, 0.1)
  expect(walker.prints).toHaveLength(0)
  expect(walker.thief.run).toBe(false)
})
test('the computer takes over from somebody who drops, but not at once, and hands everything back', () => {
  const it = trial('burglary', false), { game, clock } = it
  game.online(game.view.sides[1]!.id, false, clock.now)
  game.tick(clock.now += 4000)
  expect(game.view.court!.step).toBe('answer')
  it.until(() => game.view.court?.step !== 'answer')
  const night = table()
  build(night, 0, 'chat')
  build(night, 1, 'pay')
  inMonth(night, 3)
  for (const firm of night.game.firms) firm.cash = 50000
  night.say(0, { heist: 'front' })
  night.game.online(0, false, night.clock.now)
  night.until(() => (night.game.firms[0].heist?.run.t ?? 9) > 4)
  night.game.online(0, true, night.clock.now)
  const { x, y } = night.game.firms[0].heist!.run.thief
  for (let i = 0; i < 15; i++) night.game.tick(night.clock.now += 100)
  expect(night.game.firms[0].heist!.run.thief).toMatchObject({ x, y })
  // A year that starts without one of them is played by the computer until they are back.
  const empty = new Startups('SUE-TEST', false, false, dice(8)), ids = [empty.add('Ann'), empty.add('Bo')] as number[]
  empty.command(ids[0]!, true, { help: 1 }, 1e9)
  empty.online(ids[1]!, false, 1e9)
  empty.command(ids[0]!, true, { start: true }, 1e9)
  expect(empty.view.sides.every(({ company }) => company.length > 2)).toBe(true)
  for (let now = 1e9; now < 1e9 + 60000; now += 200) empty.tick(now)
  expect(empty.firms[1].floor.rooms.length).toBeGreaterThan(0)
})
test('a break-in doesn’t show in the bank the others see, and a folder is good for one case', () => {
  const it = table(), { game } = it
  build(it, 0, 'chat')
  build(it, 1, 'pay')
  inMonth(it, 3)
  for (const firm of game.firms) firm.cash = 50000
  const seen = () => Math.round(game.view.sides[0]!.money!.cash + game.view.sides[0]!.money!.income * (game.city - game.view.sides[0]!.money!.since) / MONTH)
  it.say(0, { price: 1 })
  const before = Math.round(game.cashNow(0))
  it.say(0, { heist: 'staff' })
  expect(Math.round(game.cashNow(0))).toBe(before - HEIST.cost)
  expect(seen()).toBe(before)
  const settled = trial('burglary', true)
  settled.say(1, { fight: false })
  expect(settled.game.firms[0].evidence).toHaveLength(0)
  expect(settled.game.mine(0)!.lied).toBe(false)
  expect(settled.game.mine(1)!.lied).toBeUndefined()
})
test('a price from the last second of the year is a price people have seen', () => {
  const end = (premium: boolean) => {
    const it = table(6, 2), { game } = it
    build(it, 0, 'chat')
    build(it, 1, 'pay')
    inMonth(it, 6)
    it.until(() => game.view.phase === 'month' && game.stop === 6 * MONTH && game.city > 6 * MONTH - 3000)
    for (const firm of game.firms) firm.brain = undefined
    if (premium) expect(it.say(0, { price: 2 })).toBe(true)
    it.until(() => game.view.phase === 'final')
    return game.view.folk.filter(({ hood, at }) => at === 0 && hood !== 1).length
  }
  expect(end(true)).toBeLessThan(end(false))
})
