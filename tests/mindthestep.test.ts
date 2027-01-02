import { expect, test } from 'bun:test'
import { LEVELS, litter, marksIn, rig, roam, scheme } from '../app/games/mindthestep/bot'
import { COMPUTER, Evening, NUDGE, winnerOf } from '../app/games/mindthestep/engine'
import { CURTAIN, filmOf, INTRO, reel } from '../app/games/mindthestep/film'
import { ALL, BASKET, blocked, CHUTE, DOOR, DOORS, LINKS, LOOT, outside, roomOf, scatter, TILES, tile, WAYS, wayOut, wayTo, type Dir } from '../app/games/mindthestep/house'
import { long, raid, Raid, readPlan, type Cue, type Plan, type Route } from '../app/games/mindthestep/raid'
import { Film } from '../app/games/mindthestep/stage'
import { COINS, costOf, fits, KINDS, LATE, NERVE, ORDER, PEEKS, readTraps, STUCK, type Kind, type Trap } from '../app/games/mindthestep/traps'

const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647
const RIGHT = 0, DOWN = 1, LEFT = 2, UPWARDS = 3
/** Loot where it is in nobody's way */
const AWAY = [tile(1, 0), tile(9, 0), tile(0, 5), tile(9, 7), tile(3, 7)]
const HOME: Route = { way: [], looks: [] }
const names = (cues: readonly Cue[]) => cues.map(cue => cue.cue === 'spring' ? cue.kind : cue.cue)
/** Somebody comes onto this tile from that side. */
const trip = (traps: Trap[], at: number, dir: Dir) => {
  const { cues, bumps } = Raid.test(traps, at, dir, AWAY), places = cues.flatMap(cue => cue.cue === 'slide' ? cue.path.slice(-1) : cue.cue === 'fly' || cue.cue === 'chute' ? [cue.to] : [])
  return { says: names(cues), bumps, end: places.at(-1) ?? at }
}
const to = (from: number, ...goals: number[]) => {
  const way = [from]
  for (const at of goals) way.push(...wayTo(way.at(-1)!, at)!)
  return way
}

// ---- The house

test('every piece of loot can be reached from every way in, and back out in time', () => {
  for (const { spots } of LOOT) {
    for (const at of spots) {
      expect(blocked(at)).toBe(false)
      for (const { step } of WAYS) expect(long({ way: to(step, at), looks: [] })).toBeLessThan(LATE)
    }
  }
  for (const at of TILES.filter(at => !blocked(at) && at !== BASKET)) expect(wayTo(80, at)).toBeDefined()
})

test('doors, walls and floors: nobody walks through one, and the laundry only goes down', () => {
  for (const from of TILES) {
    for (const link of LINKS[from]!) {
      if (!link || link.chute) continue
      expect(LINKS[link.to]!.some(back => back?.to === from)).toBe(true)
      if (roomOf(from) >= 0 && roomOf(link.to) >= 0 && roomOf(from) !== roomOf(link.to) && ![from, link.to].some(at => at === tile(4, 3) || at === tile(4, 4))) {
        expect(DOORS.some(({ a, b }) => a === from && b === link.to || b === from && a === link.to)).toBe(true)
      }
    }
  }
  expect(LINKS[tile(8, 1)]![DOWN]).toEqual({ to: BASKET, chute: true })
  expect(LINKS[BASKET]!.some(link => link?.to === CHUTE || link?.chute)).toBe(false)
})

// ---- One trap at a time

test('each trap does what its card says', () => {
  const at = tile(6, 6)
  expect(trip([{ kind: 'iron', at }], at, RIGHT)).toEqual({ says: ['iron', 'rest'], bumps: 2, end: at })
  expect(trip([{ kind: 'honey', at }], at, RIGHT)).toEqual({ says: ['honey', 'rest'], bumps: 0, end: at })
  expect(trip([{ kind: 'duck', at }], at, RIGHT)).toMatchObject({ says: ['duck'], bumps: 0 })
  // On until the wall, and that hurts.
  expect(trip([{ kind: 'marbles', at }], at, RIGHT)).toEqual({ says: ['marbles', 'slide', 'crash', 'rest'], bumps: 1, end: tile(9, 6) })
  // Where the board points, whichever way he came.
  for (const dir of [RIGHT, DOWN, UPWARDS] as const) expect(trip([{ kind: 'board', at, dir: RIGHT }], at, dir).end).toBe(tile(9, 6))
  // Two tiles back the way he came, through the door
  expect(trip([{ kind: 'paint', at }], at, RIGHT)).toEqual({ says: ['paint', 'slide', 'rest'], bumps: 1, end: tile(4, 6) })
  // Three tiles on
  expect(trip([{ kind: 'spring', at }], at, RIGHT)).toEqual({ says: ['spring', 'fly', 'rest'], bumps: 1, end: tile(9, 6) })
  // For the door only, from both sides
  for (const dir of [RIGHT, LEFT] as const) expect(trip([{ kind: 'knob', at: DOOR + 7 }], DOOR + 7, dir)).toMatchObject({ bumps: 1, end: dir === RIGHT ? tile(4, 6) : tile(7, 6) })
})

test('everybody goes down the stairs, and there is a bump at the bottom', () => {
  for (const kind of ['marbles', 'board', 'paint'] as const) {
    const fall = trip([{ kind, at: tile(4, 3), ...kind === 'board' ? { dir: UPWARDS } : {} }], tile(4, 3), UPWARDS)
    expect(fall.says).toContain('tumble')
    expect(fall.bumps).toBeGreaterThanOrEqual(1)
    expect(Math.floor(fall.end / 10)).toBeGreaterThanOrEqual(5)
  }
})

test('into the laundry and out in the kitchen, where the next trap waits', () => {
  const marbles: Trap = { kind: 'marbles', at: tile(8, 1) }
  expect(trip([marbles], marbles.at, DOWN)).toMatchObject({ says: ['marbles', 'chute', 'rest'], end: BASKET })
  expect(trip([marbles, { kind: 'iron', at: BASKET }], marbles.at, DOWN)).toMatchObject({ says: ['marbles', 'chute', 'iron', 'rest'], bumps: 2 })
})

test('a chain goes on from trap to trap, each of them once, and honey ends it', () => {
  const chain: Trap[] = [{ kind: 'marbles', at: tile(5, 7) }, { kind: 'board', at: tile(5, 5), dir: DOWN }]
  const both = trip(chain, tile(5, 7), UPWARDS)
  expect(both.says.slice(0, 4)).toEqual(['marbles', 'slide', 'board', 'slide'])
  expect(trip([...chain.slice(0, 1), { kind: 'honey', at: tile(5, 5) }], tile(5, 7), UPWARDS)).toMatchObject({ says: ['marbles', 'slide', 'honey', 'rest'], bumps: 0, end: tile(5, 5) })
  // Two boards that point at each other don't go on for ever.
  expect(trip([{ kind: 'board', at: tile(6, 6), dir: RIGHT }, { kind: 'board', at: tile(8, 6), dir: LEFT }], tile(6, 6), RIGHT).says.at(-1)).toBe('rest')
})

// ---- Two burglars

test('whoever is in the way is bowled over and takes over the slide', () => {
  const traps: Trap[] = [{ kind: 'marbles', at: tile(5, 6) }]
  // The goose waits in the hall while the raccoon comes in by the front door.
  const hall = tile(5, 5), plan: Plan = [{ way: [...Array(9).fill(80), tile(5, 7), tile(5, 6)], looks: [] }, { way: [...to(82, hall), hall, hall, hall, hall], looks: [] }]
  const { cues, bumps, chain } = raid(traps, plan, AWAY), i = cues.findIndex(({ cue }) => cue === 'bowl')
  expect(cues[i]).toMatchObject({ who: 0, into: 1, hit: hall })
  expect(names(cues.slice(i + 1, i + 3))).toEqual(['slide', 'crash'])
  expect(cues[i + 1]).toMatchObject({ who: 1, how: 'pushed' })
  // One for the raccoon, and two for the goose: the raccoon and the wall
  expect(bumps).toEqual([1, 2])
  expect(chain).toBe(3)
})

test('three bumps and he goes home with empty hands, but the other one takes along what he dropped', () => {
  const tea = AWAY[3]!, back = tile(8, 6)
  const traps: Trap[] = [{ kind: 'iron', at: back }, { kind: 'knob', at: DOOR + 2 }]
  const alone: Plan = [{ way: to(82, tile(9, 6), tea, tile(9, 6), back), looks: [] }, HOME]
  const one = raid(traps, alone, AWAY)
  expect(one.bumps[0]).toBe(NERVE)
  expect(one).toMatchObject({ out: [true, false], worth: 0, got: [] })
  const helped = raid(traps, [alone[0], { way: [...Array(12).fill(82), ...to(82, back)], looks: [] }], AWAY)
  expect(helped.got).toEqual([3])
  expect(helped.worth).toBe(LOOT[3].worth)
})

test('a partner nearby pulls him out of the honey', () => {
  const traps: Trap[] = [{ kind: 'honey', at: tile(5, 6) }], way = to(80, tile(5, 6))
  const lonely = raid(traps, [{ way, looks: [] }, HOME], AWAY), together = raid(traps, [{ way, looks: [] }, { way: [80, 80, tile(5, 7)], looks: [] }], AWAY)
  expect(names(lonely.cues)).not.toContain('help')
  expect(lonely.beats).toBe(long({ way, looks: [] }) + STUCK)
  expect(names(together.cues)).toContain('help')
  expect(together.beats).toBeLessThan(lonely.beats)
})

test('a look costs a step and takes the trap away, also the one on the door', () => {
  const way = to(80, tile(5, 6), tile(6, 6), AWAY[3]!), traps: Trap[] = [{ kind: 'iron', at: tile(6, 6) }, { kind: 'knob', at: DOOR + 7 }], k = way.indexOf(tile(6, 6))
  expect(raid(traps, [{ way, looks: [] }, HOME], AWAY).bumps[0]).toBe(3)
  const careful = raid(traps, [{ way, looks: [k] }, HOME], AWAY)
  expect(careful.bumps[0]).toBe(0)
  expect(careful.beats).toBe(long({ way, looks: [] }) + 1)
})

test('whoever is still inside at the end brings nothing', () => {
  const way = [80, tile(5, 7), ...wayTo(tile(5, 7), AWAY[4]!)!], slow = { way, looks: [] }
  expect(raid([], [slow, HOME], AWAY).worth).toBe(LOOT[4].worth)
  const wait = { way: [...way, ...Array(LATE - long(slow)).fill(way.at(-1)!)], looks: [] }
  expect(long(wait)).toBe(LATE)
  expect(raid([], [wait, HOME], AWAY).worth).toBe(LOOT[4].worth)
  const stuck = raid([{ kind: 'honey', at: tile(5, 7) }], [wait, HOME], AWAY)
  // He notices in time and leaves the rest of his plan.
  expect(names(stuck.cues)).toContain('hurry')
  expect(names(stuck.cues)).not.toContain('late')
})

// ---- Anything at all

test('whatever two people think of, a raid ends, adds up and is the same every time', () => {
  const random = seeded(11)
  for (let n = 0; n < 1500; n++) {
    const loot = scatter(random), traps = litter(loot, random), plan = roam(loot, random)
    expect(costOf(traps)).toBeLessThanOrEqual(COINS)
    expect(readTraps(traps, loot)).toEqual(traps)
    expect(readPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
    const result = raid(traps, plan, loot), { cues, got, worth, bumps, beats } = result
    expect(raid(JSON.parse(JSON.stringify(traps)), JSON.parse(JSON.stringify(plan)), loot)).toEqual(result)
    expect(beats).toBeLessThanOrEqual(LATE)
    expect(new Set(got).size).toBe(got.length)
    expect(worth).toBe(got.reduce((sum, i) => sum + LOOT[i]!.worth, 0))
    // Every trap once, and nobody ends up in the furniture.
    const sprung = cues.flatMap(cue => cue.cue === 'spring' ? [cue.at] : [])
    expect(new Set(sprung).size).toBe(sprung.length)
    for (const cue of cues) if (cue.cue === 'slide' || cue.cue === 'fly') for (const at of cue.cue === 'slide' ? cue.path : [cue.to]) expect(outside(at) || !blocked(at)).toBe(true)
    // What the film counts is what the rules counted.
    const film = new Film(traps, plan, loot)
    expect(film.end.actors.map(({ bumps }) => bumps)).toEqual(bumps)
    expect(film.end.actors.flatMap(({ mode, loot }) => mode === 'home' ? loot : []).sort()).toEqual(got)
    expect(film.long).toBe(reel(cues))
  }
}, 60_000)

test('the same raid on a server and on a slow phone: no chance and no rounding in the rules', async () => {
  for (const file of ['house', 'raid', 'traps', 'film', 'stage']) {
    expect(await Bun.file(`${import.meta.dir}/../app/games/mindthestep/${file}.ts`).text()).not.toMatch(/Math\.random|Date\.now/)
  }
})

test('what a browser sends is checked', () => {
  const at = tile(6, 6)
  for (const wrong of [
    'x', [null], [{ kind: 'anvil', at }], [{ kind: 'constructor', at }], [{ kind: 'iron', at: 1.5 }], [{ kind: 'iron', at: AWAY[0] }], [{ kind: 'iron', at: CHUTE }], [{ kind: 'iron', at: 80 }], [{ kind: 'iron', at: DOOR }],
    [{ kind: 'knob', at }], [{ kind: 'knob', at: DOOR + 99 }], [{ kind: 'board', at }], [{ kind: 'board', at, dir: 4 }], [{ kind: 'duck', at }, { kind: 'duck', at }],
    [0, 1, 2, 3, 4].map(i => ({ kind: 'iron', at: tile(4 + i % 2, 5 + Math.floor(i / 2)) }))
  ]) expect(readTraps(wrong, AWAY)).toBeUndefined()
  const way = to(80, at)
  for (const wrong of [
    undefined, [HOME], [HOME, null], [{ way: [at], looks: [] }, HOME], [{ way: [80, at], looks: [] }, HOME], [{ way: [80, 1.5], looks: [] }, HOME], [{ way, looks: [0] }, HOME], [{ way, looks: [1, 1] }, HOME], [{ way, looks: [99] }, HOME],
    [{ way: [], looks: [1] }, HOME], [{ way: [...way, ...Array(LATE).fill(at)], looks: [] }, HOME], [{ way: [...way, ...Array(LATE - long({ way, looks: [] }) + 1).fill(at)], looks: [] }, HOME],
    // Out of one door and in through the other
    [{ way: [...way, ...wayOut(at), tile(5, 7), at], looks: [] }, HOME]
  ]) expect(readPlan(wrong)).toBeUndefined()
  expect(readPlan([{ way, looks: [2], more: 'x' }, HOME])).toEqual([{ way, looks: [2] }, HOME])
})

// ---- An evening between two people

function table(seed = 1, solo = false) {
  let clock = Date.now()
  const evening = new Evening('STEP-TEST', false, solo, seeded(seed)), ann = evening.add('Ann') as number, { view } = evening
  const say = (id: number, data: Record<string, unknown>) => evening.command(id, id === ann, data, clock)
  const wait = (ms: number) => {
    for (const end = clock + ms; clock < end; clock += 250) evening.tick(clock)
  }
  return { evening, ann, view, say, wait, now: () => clock }
}
const HOUSE = (loot: number[], random = seeded(3)) => litter(loot, random)

test('nobody learns anything about the other house before it is shown', () => {
  const { evening, ann, view, say, wait } = table(4), bo = evening.add('Bo') as number
  const sent = { [ann]: [] as string[], [bo]: [] as string[] }, seen = () => {
    for (const id of [ann, bo]) sent[id]!.push(JSON.stringify({ view, mine: evening.mine(id) }))
  }
  say(ann, { start: true })
  seen()
  const hers = HOUSE(view.loot, seeded(5)), his = HOUSE(view.loot, seeded(9))
  say(ann, { traps: hers })
  seen()
  say(ann, { done: true })
  seen()
  expect(evening.mine(bo)).toMatchObject({ traps: [], marks: [], receipt: undefined })
  say(bo, { traps: his, done: true })
  seen()
  expect(view.phase).toBe('plan')
  // The receipt says what, in the order of the shop, and the torch says where, but never both.
  const known = evening.mine(bo)!
  expect(known.receipt).toEqual(hers.map(({ kind }) => kind).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)))
  expect(known.marks).toEqual([])
  for (const room of [4, 5, 0]) say(bo, { peek: room })
  expect(evening.mine(bo)).toMatchObject({ rooms: [4, 5], marks: [...new Set([...marksIn(hers, 4), ...marksIn(hers, 5)])].sort((a, b) => a - b) })
  expect(evening.mine(bo)!.rooms).toHaveLength(PEEKS)
  const plans = [roam(view.loot, seeded(2)), roam(view.loot, seeded(7))]
  say(ann, { plan: plans[0] })
  seen()
  say(ann, { done: true })
  seen()
  const own = (id: number) => JSON.stringify(evening.mine(id)!.plan)
  for (const text of sent[bo]!) {
    expect(text).not.toContain(JSON.stringify(hers))
    expect(text).not.toContain(own(ann))
  }
  for (const text of sent[ann]!) expect(text).not.toContain(JSON.stringify(his))
  expect(view).not.toHaveProperty('traps')
  say(bo, { plan: plans[1], done: true })
  // The first film shows one house, and not a word about the other.
  expect(view).toMatchObject({ phase: 'show', show: { house: 0, traps: hers, plan: plans[1] }, tallies: [null, null] })
  expect(JSON.stringify({ view, mine: evening.mine(bo) })).not.toContain(own(ann))
  expect(JSON.stringify({ view, mine: evening.mine(ann) })).not.toContain(JSON.stringify(his))
  wait(view.end - view.show!.start + 300)
  expect(view).toMatchObject({ phase: 'show', show: { house: 1, traps: his, plan: plans[0] } })
  const { cues: _, ...tally } = raid(hers, plans[1]!, view.loot)
  expect(view.tallies).toEqual([null, tally])
})

test('an evening from the lobby to a rematch, and both may skip a film', () => {
  const { evening, ann, view, say, wait } = table(6), bo = evening.add('Bo') as number
  expect(evening.add('Cleo')).toBe('full')
  expect(say(bo, { start: true })).toBe(false)
  say(ann, { start: true })
  expect(say(ann, { done: true })).toBe(false)
  for (const id of [ann, bo]) say(id, { traps: HOUSE(view.loot), done: true })
  for (const id of [ann, bo]) say(id, { plan: roam(view.loot, seeded(id + 3)), done: true })
  const { traps, plan, start } = view.show!
  expect(view.end - start).toBe(filmOf(raid(traps, plan, view.loot).cues))
  expect(view.end - start).toBeGreaterThan(INTRO + CURTAIN)
  say(ann, { skip: true })
  expect(view.show!.house).toBe(0)
  say(bo, { skip: true })
  expect(view.show!.house).toBe(1)
  wait(view.end - view.show!.start + 300)
  expect(view.phase).toBe('final')
  expect(view.tallies.every(Boolean)).toBe(true)
  const before = view.serial
  expect(say(bo, { again: true })).toBe(true)
  expect(view).toMatchObject({ phase: 'rig', tallies: [null, null], ready: [false, false] })
  expect(view.serial).toBeGreaterThan(before)
  expect(evening.mine(ann)).toMatchObject({ traps: [], rooms: [] })
})

test('there is no clock until one of them is done, and then the computer finishes for who is late', () => {
  const { evening, ann, view, say, wait } = table(7), bo = evening.add('Bo') as number
  say(ann, { start: true })
  wait(600_000)
  expect(view).toMatchObject({ phase: 'rig', end: 0 })
  say(ann, { traps: HOUSE(view.loot), done: true })
  // Changing your mind stops the other one's clock.
  say(ann, { done: false })
  wait(NUDGE + 1000)
  expect(view.phase).toBe('rig')
  say(ann, { done: true })
  const mine: Trap[] = [{ kind: 'duck', at: TILES.find(at => fits('duck', at, view.loot))! }]
  say(bo, { traps: mine })
  wait(NUDGE - 1000)
  expect(view.phase).toBe('rig')
  wait(2000)
  expect(view.phase).toBe('plan')
  // What was there already stays.
  expect(evening.mine(bo)!.traps).toEqual(mine)
})

test('a pause holds the clock and the film', () => {
  const { evening, ann, view, say, wait } = table(8), bo = evening.add('Bo') as number
  say(ann, { start: true })
  for (const id of [ann, bo]) say(id, { traps: HOUSE(view.loot), done: true })
  for (const id of [ann, bo]) say(id, { plan: roam(view.loot, seeded(4)), done: true })
  wait(2000)
  const { end } = view, { start } = view.show!
  say(bo, { pause: true })
  wait(200_000)
  expect(view.show!.house).toBe(0)
  expect(say(ann, { skip: true })).toBe(false)
  say(ann, { pause: false })
  expect(view.end).toBe(end + 200_000)
  expect(view.show!.start).toBe(start + 200_000)
})

test('the computer goes on for who is gone, and a newcomer takes its place', () => {
  const { evening, ann, view, say, wait } = table(9), bo = evening.add('Bo') as number
  say(ann, { start: true })
  evening.online(bo, false)
  wait(5000)
  expect(view.ready).toEqual([false, false])
  wait(20_000)
  expect(view.ready).toEqual([false, true])
  evening.leave(bo)
  expect(view.sides[1]!.id).toBe(COMPUTER)
  const cleo = evening.add('Cleo') as number
  expect(view.sides[1]).toEqual({ id: cleo, name: 'Cleo' })
  expect(view.ready[1]).toBe(false)
  expect(evening.mine(cleo)!.traps.length).toBeGreaterThan(0)
  expect(say(cleo, { done: true })).toBe(true)
})

test('alone against the computer, which is never the one you wait for', () => {
  for (const level of LEVELS.keys()) {
    const { evening, ann, view, say, wait } = table(level + 20, true)
    say(ann, { level })
    say(ann, { start: true })
    expect(view.sides[1]).toEqual({ id: COMPUTER, name: LEVELS[level]!.name })
    expect(view.ready).toEqual([false, true])
    wait(NUDGE * 2)
    expect(view.phase).toBe('rig')
    say(ann, { traps: HOUSE(view.loot), done: true })
    expect(evening.mine(ann)!.receipt!.length).toBeGreaterThan(3)
    say(ann, { plan: roam(view.loot, seeded(4)), done: true })
    for (const _ of [0, 1]) say(ann, { skip: true })
    expect(view.phase).toBe('final')
  }
})

test('most loot wins, then the fewest bumps, and then nobody', () => {
  const tally = (worth: number, a: number, b: number) => ({ worth, got: [], bumps: [a, b] as [number, number], chain: 0, out: [false, false] as [boolean, boolean], beats: 9 })
  expect(winnerOf([tally(5, 3, 3), tally(4, 0, 0)])).toBe(0)
  expect(winnerOf([tally(5, 3, 1), tally(5, 1, 2)])).toBe(1)
  expect(winnerOf([tally(5, 1, 2), tally(5, 2, 1)])).toBeNull()
})

// ---- Is it a fair fight?

const mean = (list: number[]) => list.reduce((sum, one) => sum + one, 0) / list.length
/** What burglars get out of a house on average, when they plan as well as this */
const taken = (house: (loot: number[], random: () => number) => Trap[], raids: number, games: number, seed: number) => {
  const random = seeded(seed)
  return Array.from({ length: games }, () => {
    const loot = scatter(random), traps = house(loot, random), rooms = [4, 5]
    return raid(traps, scheme({ receipt: traps.map(({ kind }) => kind), rooms, marks: rooms.flatMap(room => marksIn(traps, room)) }, loot, raids, random), loot).worth
  })
}

test('neither the kid nor the burglars have a hopeless evening', () => {
  const { rigs, raids } = LEVELS[1], fair = taken((loot, random) => rig(loot, rigs, random), raids, 60, 31), average = mean(fair)
  // About half of the loot goes, and how much is different every evening.
  expect(average).toBeGreaterThan(ALL * 0.35)
  expect(average).toBeLessThan(ALL * 0.72)
  expect(new Set(fair).size).toBeGreaterThan(5)
  expect(fair.filter(worth => !worth).length).toBeLessThan(fair.length * 0.2)
  expect(fair.filter(worth => worth === ALL).length).toBeLessThan(fair.length * 0.25)
  // Traps are worth their coins, and a head start in thinking helps without deciding everything.
  expect(mean(taken(() => [], raids, 20, 32))).toBeGreaterThan(average + 2)
  const careful = mean(taken((loot, random) => rig(loot, LEVELS[2].rigs, random), LEVELS[0].raids, 40, 33)), careless = mean(taken((loot, random) => rig(loot, LEVELS[0].rigs, random), LEVELS[2].raids, 40, 34))
  expect(careful).toBeLessThan(careless)
  expect(careful).toBeGreaterThan(1)
  expect(careless).toBeLessThan(ALL - 1)
}, 60_000)

/** The best of some houses with nothing but this */
const only = (kind: Kind) => (loot: number[], random: () => number) => {
  const raids = Array.from({ length: 12 }, () => roam(loot, random)), places = [...TILES, ...DOORS.map((_, i) => DOOR + i)].filter(at => fits(kind, at, loot))
  return Array.from({ length: 5 }, () => {
    const traps: Trap[] = []
    for (let tries = 0; tries < 40 && costOf(traps) + KINDS[kind].cost <= COINS; tries++) {
      const at = places[Math.floor(random() * places.length)]!
      if (!traps.some(trap => trap.at === at)) traps.push(kind === 'board' ? { kind, at, dir: Math.floor(random() * 4) as Dir } : { kind, at })
    }
    return { traps, worth: raids.reduce((sum, plan) => sum + raid(traps, plan, loot).worth, 0) }
  }).sort((a, b) => a.worth - b.worth)[0]!.traps
}
let mix: number | undefined
test.each(ORDER)('a house full of %s is not much better than a good mix', (kind) => {
  mix ??= mean(taken((loot, random) => rig(loot, 10, random), 12, 60, 41))
  expect(mean(taken(only(kind), 12, 40, 42))).toBeGreaterThan(mix - 1)
}, 30_000)
test('there are never coins enough for a hot knob on every door, which was better than any mix', () => {
  expect(KINDS.knob.cost * DOORS.length).toBeGreaterThan(COINS)
})
