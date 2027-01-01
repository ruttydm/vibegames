import { expect, test } from 'bun:test'
import { BUILD, CHARGING, DIG, FIRE, HOLDING, INVENT, LEAVE, RAZE, sides, STRING, TRAIN, War, WHISTLE, type Order, type Squad } from '../app/games/overthetop/engine'
import { GENERALS, overthetop, validOrder, validSetup } from '../app/games/overthetop/room'
import { ALL_ARMS, BARRACKS, BARRAGE, BOMBS, CHRISTMAS, CONCRETE, CURTAIN, DEEPEST, DUGOUTS, FACTORY, FAST, FIELDGUN, GASSING, GROUNDS, GUN_PARK, GUNNERS, HANDS, HIGHEST, IDEAS, KINDS, LABORATORY, LANDSHIP, LOAN, MASKS, MINE, MINE_TIME, MINING, MONTH, MOST, places, POWERS, QUEUE, RIFLES, SAPPERS, SHELLING, SITES, spot, STATION, STEP_TIME, TANK, TANKS, TRUCE, TUNNELS, WINTER, WHIPPET, WIDEST, WIRE, WORKS } from '../app/games/overthetop/rules'
import { arrange, chord, length, read } from '../app/games/overthetop/score'
import { Teller } from '../app/games/overthetop/teller'
import { TUNES } from '../app/games/overthetop/tunes'

/** Two people who do nothing by themselves */
const quiet = (seed = 1, ground = 'meadow') => new War(ground, 2, 2, seed)
const run = (war: War, ticks: number) => {
  for (let i = 0; i < ticks && war.won < 0; i++) war.step()
}
const inside = (war: War) => war as unknown as { muster: (team: number, kind: number, x: number) => void }
/** Puts squads in the front trench at once. */
function garrison(war: War, side: number, kind: number, count: number) {
  for (let i = 0; i < count; i++) inside(war).muster(side, kind, spot(war.front(side)))
  return war.squads.slice(-count)
}
/** A bare battlefield: one good trench on both sides, three places apart, with money and every idea up to a year. */
function trenches(seed: number, level = 2, ground = 'meadow') {
  const war = quiet(seed, ground)
  war.squads = []
  for (const [side, slot] of [[0, 8], [1, 11]] as const) war.trenches[slot] = { side, level, work: 0, whole: 100, turned: 100, wire: 0 }
  for (const p of war.players) p.money = 9999
  // Nobody is sent from home in the middle of a test.
  for (const a of war.armies) a.call = -1e6
  return war
}
const men = (war: War, side: number) => war.squads.filter(s => s.side === side).reduce((sum, s) => sum + s.men, 0)
const state = ({ tick, won, squads, trenches, sites, armies, players, churn, wind }: War) => JSON.stringify([tick, won, wind, squads.map(s => [s.id, s.x, s.men, s.task, s.post]), trenches, sites, armies, players, churn])
const SEEDS = Array.from({ length: 24 }, (_, i) => i * 7919 + 13)
/** A whole war between computers; what it says about each half year. */
function fight(ground: string, seed: number, skill: number, teams = 2) {
  const war = new War(ground, teams, 0, seed, false, skill), attacks: Record<number, number> = {}
  while (war.won < 0 && war.tick < MONTH * 260) {
    war.step()
    const year = 1914 + Math.floor((war.month() + 7) / 12)
    for (const { type } of war.news.splice(0)) if (type === 'whistle') attacks[year] = (attacks[year] ?? 0) + 1
  }
  const middle = (month: number) => {
    const [a, b] = war.story[Math.min(month, war.story.length - 1)]!
    return (a + b) / 2
  }
  return { war, attacks, moved: (from: number, to: number) => Math.abs(middle(to) - middle(from)) }
}

test('the same seed and orders give the same war, also when the computer takes over', () => {
  const play = (look: boolean) => {
    const war = new War('bog', 4, 2, 77, false, 2)
    const orders: Record<number, [number, Order]> = { 5: [0, [TRAIN, RIFLES]], 9: [1, [DIG, 13]], 40: [0, [FIRE, BARRAGE, 16]], 90: [1, [WHISTLE]], 300: [0, [INVENT, WIRE]], 320: [0, [BUILD, 2, FACTORY]] }
    for (let i = 0; i < 5000; i++) {
      if (orders[i]) war.lead(...orders[i]!)
      if (i === 700) war.hand(0, true)
      if (i === 2500) war.hand(0, false)
      // Looking at the war must not change it.
      if (look) for (let slot = 0; slot < war.slots; slot++) void [war.canDig(0, slot), war.canFire(0, BARRAGE, slot), war.canBuild(0, slot, FACTORY), war.ready(0), war.pay(0)]
      war.step()
    }
    return state(war)
  }
  expect(play(true)).toBe(play(false))
})

test('what the computer had in mind is forgotten when somebody comes back', () => {
  const war = quiet(3), player = war.players[0]!
  war.hand(0, true)
  Object.assign(player, { plan: 1, at: 50, fund: 80 })
  war.hand(0, false)
  expect([player.plan, player.fund]).toEqual([0, 0])
})

test('the engine uses no maths that browsers round differently', async () => {
  for (const file of ['engine', 'generals', 'rules', 'town']) {
    const text = (await Bun.file(`app/games/overthetop/${file}.ts`).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect(text.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|hypot|pow|exp|log\w*|cbrt)|\*\*|Date\.|performance\./g)).toBeNull()
  }
})

test('both halves of every battlefield are the same', () => {
  for (const { id } of GROUNDS) {
    const war = quiet(1, id)
    expect(war.high.length).toBe(war.slots)
    expect(war.slots).toBe(places(war.ground))
    expect([...war.high].reverse()).toEqual(war.high)
    expect([...war.kind].reverse()).toEqual(war.kind)
  }
})

test('the front freezes for years although they keep attacking, moves once there are tanks, and breaks in the end', () => {
  let stuck = 0, late = 0, last = 0, attacks = 0, first = 0
  const wars = SEEDS.slice(0, 9).flatMap(seed => ['meadow', 'bog'].map(ground => fight(ground, seed, 2)))
  for (const { war, moved, attacks: by } of wars) {
    expect(war.won).toBeGreaterThanOrEqual(0)
    stuck += moved(12, 26)
    late += moved(40, 68)
    last += moved(80, 94)
    attacks += (by[1915] ?? 0) + (by[1916] ?? 0)
    first += Number(war.won === 0)
    // The war is never over by Christmas, and never before the tanks.
    expect(war.month()).toBeGreaterThan(24)
  }
  const n = wars.length
  // The sharpest generals know what an attack costs, but they do attack.
  expect(attacks / n).toBeGreaterThan(1)
  expect(stuck / n).toBeLessThan(1)
  expect(late).toBeGreaterThan(stuck)
  expect(last).toBeGreaterThan(stuck * 2)
  expect(first).toBeGreaterThan(3)
  expect(first).toBeLessThan(15)
}, 60000)

// Whole wars take a while on a busy machine, so every level has a test and a clock of its own.
for (const [skill, teams] of [[0, 2], [1, 2], [2, 2], [1, 4]] as const) test(`only all of the ground wins, and every war gets there: level ${skill}, ${teams} players`, () => {
  for (const [ground, seeds] of [['ridge', [12, 13, 14]], ['river', [12, 13, 14]], ['long', [12]]] as const) for (const seed of seeds.map(i => SEEDS[i]!)) {
    const { war } = fight(ground, seed, skill, teams)
    expect(war.won).toBeGreaterThanOrEqual(0)
    expect(war.holds(war.won)).toBe(1)
    expect(war.holds(1 - war.won)).toBe(0)
  }
}, 60000)

test('neither time nor losing heart ends a war', () => {
  const war = quiet(3)
  for (const army of war.armies) army.will = 0
  run(war, MONTH * 150)
  expect(war.won).toBe(-1)
  expect(war.holds(0)).toBe(war.holds(1))
})

test('men who run at machine guns do not get there; with shells on the trench and a tank some do', () => {
  const attack = (help: boolean) => {
    let took = 0
    for (const seed of SEEDS) {
      const war = trenches(seed)
      garrison(war, 0, RIFLES, 6)
      garrison(war, 1, RIFLES, 4)
      garrison(war, 1, GUNNERS, 2)
      war.trenches[11]!.wire = 100
      if (help) {
        war.armies[0]!.ideas.fill(true)
        garrison(war, 0, TANK, 2)
      }
      run(war, 90)
      if (help) war.lead(0, [FIRE, CURTAIN, 11])
      else war.lead(0, [WHISTLE])
      run(war, 320)
      took += Number(war.front(0) >= 11)
    }
    return took / SEEDS.length
  }
  expect(attack(false)).toBeLessThan(0.05)
  expect(attack(true)).toBeGreaterThan(0.6)
})

test('a deeper trench keeps more men alive under shells, and shells keep heads down and cut wire', () => {
  const left = [1, 2, 3].map((level) => {
    let sum = 0
    for (const seed of SEEDS) {
      const war = trenches(seed, level)
      garrison(war, 1, RIFLES, 4)
      run(war, 20)
      war.trenches[11]!.wire = 100
      expect(war.lead(0, [FIRE, BARRAGE, 11])).toBe(true)
      expect(war.lead(0, [FIRE, BARRAGE, 11])).toBe(false)
      run(war, 40)
      expect(war.squads.some(s => s.pin > 0)).toBe(true)
      expect(war.trenches[11]!.wire).toBeLessThan(100)
      sum += men(war, 1)
    }
    return sum
  }) as [number, number, number]
  expect(left[0]).toBeLessThan(left[1])
  expect(left[1]).toBeLessThan(left[2])
})

test('a captured trench faces the wrong way and is on its own for a while', () => {
  const war = trenches(5)
  garrison(war, 0, RIFLES, 5)
  run(war, 30)
  war.lead(0, [WHISTLE])
  run(war, 200)
  const trench = war.trenches[11]!
  expect(trench.side).toBe(0)
  expect(war.front(0)).toBe(11)
  expect(trench.turned).toBeLessThan(50)
  const own = war.squads.find(s => s.post === 11 && s.task === HOLDING)!, before = war.exposed(own)
  // Reserves wait until it has been turned around.
  const [late] = garrison(war, 0, RIFLES, 1) as [Squad]
  late.x = spot(8)
  run(war, 3)
  expect(late.post).not.toBe(11)
  run(war, 260)
  expect(trench.turned).toBe(100)
  expect(late.post).toBe(11)
  expect(war.exposed(own)).toBeLessThan(before)
  expect(war.armies[1]!.lost).toBeGreaterThan(0)
})

test('trenches: how far you can dig, how deep, and falling back', () => {
  const war = quiet()
  expect(war.front(0)).toBe(4)
  for (const slot of [4, 8, 16, 20]) if (slot !== 4) expect(war.lead(0, [DIG, slot])).toBe(false)
  expect(war.lead(0, [DIG, 7])).toBe(true)
  // Not ready yet, so it is not the front yet.
  expect(war.front(0)).toBe(4)
  run(war, 80)
  expect(war.front(0)).toBe(7)
  war.players[0]!.money = 999
  expect(war.lead(0, [DIG, 7])).toBe(true)
  run(war, 100)
  expect(war.trenches[7]!.level).toBe(2)
  expect(war.canDig(0, 7)).toBe(false)
  war.armies[0]!.ideas[DUGOUTS] = true
  expect(war.canDig(0, 7)).toBe(true)
  // Not within three places of them, or two with sappers.
  war.trenches[10] = { side: 1, level: 1, work: 0, whole: 100, turned: 100, wire: 0 }
  expect(war.canDig(0, 8)).toBe(false)
  war.armies[0]!.ideas[MINING] = true
  expect(war.canDig(0, 8)).toBe(true)
  expect(war.canDig(0, 9)).toBe(false)
  expect(war.lead(0, [LEAVE])).toBe(true)
  expect(war.front(0)).toBe(4)
  expect(war.lead(0, [LEAVE])).toBe(true)
  expect(war.front(0)).toBe(0)
  expect(war.lead(0, [LEAVE])).toBe(false)
})

test('ideas come in their own year, one at a time, and unlock what they promise', () => {
  const war = trenches(3)
  expect(war.lead(0, [INVENT, WIRE])).toBe(false)
  expect(war.lead(0, [TRAIN, GUNNERS])).toBe(false)
  expect(war.lead(0, [STRING, 8])).toBe(false)
  run(war, MONTH * 3)
  expect(war.lead(0, [INVENT, WIRE])).toBe(true)
  expect(war.lead(0, [INVENT, 1])).toBe(false)
  run(war, IDEAS[WIRE]!.time + 1)
  expect(war.knows(0, WIRE)).toBe(true)
  expect(war.lead(0, [STRING, 8])).toBe(true)
  expect(war.trenches[8]!.wire).toBe(100)
  war.armies[0]!.ideas.fill(false)
  war.tick = 60 * MONTH
  expect(war.canInvent(0, FAST)).toBe(false)
  expect(war.canInvent(0, TUNNELS)).toBe(false)
})

test('gas goes with the wind, and masks help', () => {
  const blow = (wind: number, masks: boolean) => {
    const war = trenches(9)
    garrison(war, 0, RIFLES, 3)
    garrison(war, 1, RIFLES, 3)
    for (const a of war.armies) a.ideas[3] = true
    war.armies[1]!.ideas[MASKS] = masks
    run(war, 15)
    war.wind = wind
    expect(war.lead(0, [FIRE, GASSING, 11])).toBe(true)
    for (let i = 0; i < 240; i++) {
      war.wind = wind
      war.step()
    }
    return [men(war, 0), men(war, 1)] as const
  }
  const [, good] = blow(2, false), [, masked] = blow(2, true), [own] = blow(-2, false)
  expect(good).toBeLessThan(masked - 2)
  expect(own).toBeLessThan(blow(2, false)[0] - 2)
})

test('a mine takes the men in the trench with it, unless they left or heard it', () => {
  const dig = () => {
    const war = trenches(4)
    war.armies[0]!.ideas[TUNNELS] = true
    garrison(war, 1, RIFLES, 4)
    run(war, 10)
    expect(war.lead(0, [FIRE, MINE, 10])).toBe(false)
    expect(war.lead(0, [FIRE, MINE, 11])).toBe(true)
    return war
  }
  const stayed = dig()
  run(stayed, MINE_TIME + 2)
  expect(stayed.news.some(n => n.type === 'digging')).toBe(true)
  expect(men(stayed, 1)).toBeLessThan(12)
  const gone = dig()
  run(gone, MINE_TIME - 60)
  gone.lead(1, [LEAVE])
  run(gone, 62)
  expect(men(gone, 1)).toBeGreaterThan(20)
  const heard = SEEDS.filter((seed) => {
    const war = trenches(seed)
    war.armies[0]!.ideas[TUNNELS] = true
    garrison(war, 1, SAPPERS, 2)
    run(war, 10)
    war.lead(0, [FIRE, MINE, 11])
    run(war, MINE_TIME + 2)
    return war.news.some(n => n.type === 'found')
  })
  expect(heard.length).toBeGreaterThan(SEEDS.length / 2)
})

test('our own mine does not go off under ourselves', () => {
  const war = trenches(7)
  war.armies[0]!.ideas[TUNNELS] = true
  war.lead(0, [FIRE, MINE, 11])
  garrison(war, 0, RIFLES, 6)
  run(war, 20)
  war.lead(0, [WHISTLE])
  while (war.trenches[11]!.side && war.tick < MINE_TIME) war.step()
  expect(war.trenches[11]!.side).toBe(0)
  const before = men(war, 0)
  run(war, MINE_TIME)
  expect(men(war, 0)).toBeGreaterThan(before - 3)
})

test('falling back also stops the digging in front', () => {
  const war = trenches(3)
  war.trenches[11] = null
  war.trenches[15] = { side: 1, level: 2, work: 0, whole: 100, turned: 100, wire: 0 }
  expect(war.lead(0, [DIG, 11])).toBe(true)
  expect(war.lead(0, [LEAVE])).toBe(true)
  run(war, 300)
  expect(war.front(0)).toBeLessThan(8)
})

test('a field gun stops a tank that rifles cannot', () => {
  const hold = (kind: number) => {
    let hp = 0
    for (const seed of SEEDS) {
      const war = trenches(seed)
      garrison(war, 1, kind, 2)
      const [tank] = garrison(war, 0, TANK, 1) as [Squad]
      tank.task = CHARGING
      run(war, 110)
      hp += Math.max(0, tank.men)
    }
    return hp / SEEDS.length
  }
  expect(hold(RIFLES)).toBeGreaterThan(35)
  expect(hold(FIELDGUN)).toBeLessThan(15)
})

test('nobody shoots at Christmas, unless someone starts', () => {
  const war = quiet(6)
  run(war, CHRISTMAS)
  expect(war.truce).toBeGreaterThan(0)
  const { will } = war.armies[0]!
  expect(war.lead(0, [WHISTLE])).toBe(true)
  expect(war.truce).toBe(0)
  expect(war.armies[0]!.will).toBeLessThan(will)
})

test('the computer generals keep the peace at Christmas', () => {
  for (const skill of [0, 1, 2]) for (const seed of [2, 3, 4, 5]) {
    const war = new War('meadow', 2, 0, seed, false, skill)
    run(war, CHRISTMAS + 30)
    expect(war.truce).toBeGreaterThan(0)
  }
})

test('a thin line gets men from home, and nobody gets more than their share', () => {
  const war = quiet(2)
  war.squads = []
  run(war, 500)
  expect(war.squads.filter(s => s.side === 0).length).toBeGreaterThan(5)
  const rich = new War('meadow', 4, 4, 2)
  for (const p of rich.players) p.money = 99999
  for (let i = 0; i < 2000; i++) {
    for (let k = 0; k < 4; k++) rich.lead(0, [TRAIN, RIFLES])
    expect(rich.players[0]!.queue.length).toBeLessThanOrEqual(QUEUE)
    rich.step()
  }
  // They don't come for nothing, but nobody gets into debt for them.
  for (const money of [0, 1000]) {
    const thin = quiet(2), pays = quiet(2)
    for (const w of [thin, pays]) w.players[0]!.money = money
    thin.squads = []
    run(thin, 500)
    run(pays, 500)
    expect(thin.players[0]!.money).toBeGreaterThanOrEqual(0)
    expect(thin.players[0]!.money).toBeLessThan(pays.players[0]!.money - 45)
  }
  // Only a cousin who comes along for Christmas is extra.
  expect(rich.count(0)).toBeGreaterThanOrEqual(MOST / 2)
  expect(rich.count(0)).toBeLessThanOrEqual(MOST / 2 + 2)
  // Two players share what one would get.
  expect(rich.pay(0) / 2).toBeLessThan(rich.pay(0))
})

test('sides, rooms and orders', () => {
  expect(sides(5, 2, false)).toEqual([0, 1, 0, 1, 0])
  expect(sides(4, 2, true)).toEqual([0, 0, 1, 1])
  expect(GENERALS.length).toBe(overthetop.seats)
  for (const good of [[WHISTLE], [TRAIN, LANDSHIP], [FIRE, POWERS.length - 1, WIDEST - 1], [LEAVE], [BUILD, WIDEST - 1, WORKS], [RAZE, 3]]) expect(validOrder(good)).toBe(true)
  for (const bad of [[], [9], [-1], [0, WIDEST], [0, 1.5], [0, 1, 2, 3], 'x', null, [[0]]]) expect(validOrder(bad)).toBe(false)
  const setup = { ground: 'ridge', bots: 1, skill: 1, together: false }
  expect(validSetup({ ...setup, more: 1 })).toEqual(setup)
  for (const bad of [{ ground: 'moon' }, { bots: 6 }, { skill: 3 }, { together: 1 }]) expect(validSetup({ ...setup, ...bad })).toBeNull()
  for (let turn = 0; turn < 12; turn++) {
    const { size, setup } = overthetop.open(turn)
    expect(validSetup(setup)).toEqual(setup)
    expect(size).toBeLessThanOrEqual(overthetop.seats)
  }
  const war = quiet()
  for (const silly of [[TRAIN, 20], [TRAIN], [DIG, 20], [STRING, 3], [INVENT, 99], [BUILD, 0, FACTORY], [BUILD, 2, 9], [BUILD, 20, FACTORY], [BUILD, 2, WORKS], [RAZE, 2], [FIRE, 9, 3], [FIRE, BARRAGE, 2], [6, 6, 6]]) {
    if (silly[0] !== LEAVE && silly.length > 1) expect(war.lead(0, silly)).toBe(false)
  }
  expect(KINDS.length).toBe(LANDSHIP + 1)
  expect(SITES.length).toBe(7)
})

/** A side with money, ground to build on and nothing to fear */
function builder() {
  const war = trenches(7)
  for (const p of war.players) p.money = 99999
  return war
}
const raise = (war: War, slot: number, kind: number, steps = 1, side = 0) => {
  for (let i = 0; i < steps; i++) {
    expect(war.lead(side, [BUILD, slot, kind])).toBe(true)
    run(war, STEP_TIME[war.sites[slot]!.level]! + 1)
  }
}

test('behind the front you build, step by step, and it pays', () => {
  const war = builder(), pay = war.pay(0)
  expect(war.lead(0, [BUILD, 8, FACTORY])).toBe(false)
  expect(war.lead(0, [BUILD, 9, FACTORY])).toBe(false)
  expect(war.lead(0, [BUILD, 2, FACTORY])).toBe(true)
  // One thing at a time in one place, and no second kind on top of it.
  expect(war.lead(0, [BUILD, 2, FACTORY])).toBe(false)
  run(war, STEP_TIME[0]! + 1)
  expect(war.lead(0, [BUILD, 2, BARRACKS])).toBe(false)
  expect(war.pay(0)).toBeGreaterThan(pay + 1)
  raise(war, 2, FACTORY, 4)
  expect(war.sites[2]!.level).toBe(5)
  expect(war.canBuild(0, 2, FACTORY)).toBe(false)
  expect(war.pay(0)).toBeGreaterThan(pay * 1.9)
  const share = war.share(0), desks = war.desks(0), cost = war.ideaCost(0, TUNNELS), reach = war.reach(0)
  raise(war, 3, BARRACKS, 3)
  raise(war, 4, LABORATORY, 2)
  raise(war, 5, GUN_PARK, 2)
  expect(war.share(0)).toBe(share + 9)
  expect(war.desks(0)).toBeGreaterThan(desks)
  expect(war.ideaCost(0, TUNNELS)).toBeLessThan(cost)
  expect(war.reach(0)).toBe(reach + 2)
  // Men get off the train at the station.
  expect(war.gate(0)).toBe(0)
  raise(war, 6, STATION)
  expect(war.gate(0)).toBe(6)
  // A tank works needs tanks first.
  expect(war.canBuild(0, 7, WORKS)).toBe(false)
  war.armies[0]!.ideas[TANKS] = true
  const tank = war.kindCost(0, TANK)
  raise(war, 7, WORKS, 2)
  expect(war.kindCost(0, TANK)).toBeLessThan(tank)
  const { money } = war.players[0]!
  expect(war.lead(0, [RAZE, 2])).toBe(true)
  expect(war.sites[2]).toBeNull()
  expect(war.players[0]!.money).toBeGreaterThan(money)
  expect(war.lead(1, [RAZE, 3])).toBe(false)
  // Also of what they had only just begun
  const { money: before } = war.players[0]!
  expect(war.lead(0, [BUILD, 2, FACTORY])).toBe(true)
  expect(war.lead(0, [RAZE, 2])).toBe(true)
  expect(before - war.players[0]!.money).toBeCloseTo(war.siteCost(0, 2, FACTORY) * 2 / 3, 0)
})

test('a town and all ideas cost more than anybody earns, but the big ideas come in time', () => {
  let ideas = 0, n = 0
  for (const { id } of GROUNDS) {
    // With the sharpest computers, who get as much as a player does
    const war = new War(id, 2, 0, 982, false, 2)
    run(war, 40 * MONTH)
    for (const side of [0, 1]) {
      expect(war.knows(side, TANKS)).toBe(true)
      ideas += war.armies[side]!.ideas.filter(Boolean).length
      n++
      expect(war.sites.reduce((sum, site) => sum + (site?.side === side ? site.level : 0), 0)).toBeLessThan(16)
    }
  }
  // Of all that could be there by now
  expect(IDEAS.filter(({ from }) => from < 40).length - ideas / n).toBeGreaterThan(6)
})

test('two building crews, dearer every time, and factories that run out of hands', () => {
  const war = builder(), price = war.siteCost(0, 2, FACTORY)
  for (const slot of [2, 3]) expect(war.lead(0, [BUILD, slot, FACTORY])).toBe(true)
  expect(war.lead(0, [BUILD, 4, FACTORY])).toBe(false)
  expect(war.lead(1, [BUILD, 18, FACTORY])).toBe(true)
  run(war, STEP_TIME[0]! + 1)
  expect(war.siteCost(0, 4, FACTORY)).toBe(price * 2)
  expect(war.siteCost(0, 4, BARRACKS)).toBe(SITES[BARRACKS]!.cost)
  // Every next one adds less, and all of them together never more than there are hands.
  const second = war.makes(0)
  raise(war, 4, FACTORY)
  const third = war.makes(0) - second
  raise(war, 5, FACTORY)
  expect(war.makes(0) - second - third).toBeLessThan(third)
  for (const slot of [2, 3, 4, 5]) war.sites[slot]!.level = HIGHEST
  expect(war.makes(0)).toBeLessThan(HANDS)
})

test('whoever is behind gets help, until somebody has everything in one plan', () => {
  const war = builder()
  raise(war, 2, FACTORY, 3)
  expect(war.loan(0)).toBe(0)
  expect(war.loan(1)).toBeCloseTo(war.makes(0) * LOAN)
  const before = war.grit(0)
  // Pushed back towards home, they fight harder.
  const back = () => {
    for (let slot = 1; slot < 9; slot++) war.trenches[slot] = null
    war.trenches[3] = { ...war.trenches[0]! }
    expect(war.front(0)).toBe(3)
  }
  back()
  war.step()
  expect(war.grit(0)).toBeGreaterThan(before + 0.5)
  expect(war.ahead(1)).toBeGreaterThan(2)
  war.armies[1]!.ideas[ALL_ARMS] = true
  expect(war.loan(1)).toBe(0)
  expect(war.grit(0)).toBe(1)
  // And once the front breaks, it runs.
  war.armies[0]!.ideas[ALL_ARMS] = true
  war.tick = 110 * MONTH
  expect(war.drive(1)).toBeGreaterThan(war.drive(0) * 2)
})

test('ground you give away makes nobody fight harder, and costs heart', () => {
  const war = builder(), { will } = war.armies[0]!
  expect(war.lead(0, [LEAVE])).toBe(true)
  run(war, 20)
  expect(war.front(0)).toBe(4)
  expect(war.grit(0)).toBe(1)
  expect(war.armies[0]!.will).toBeLessThan(will)
  // And whoever never went forward wasn't pushed back either.
  const home = quiet()
  run(home, 20)
  expect(home.grit(0)).toBe(1)
})

/** What somebody could overdo, every tick, with the money a computer of the highest level has. Each of these once won nearly every war. */
const tooMuch: Record<string, { does?: (war: War, me: number) => void; never?: (war: War, me: number, order: Order) => boolean }> = {
  'only fast tanks': {
    does(war, me) {
      const id = [WIRE, TANKS, FAST].find(idea => !war.knows(me, idea))
      if (id !== undefined) war.lead(me, [INVENT, id])
      else war.lead(me, [TRAIN, WHIPPET])
    },
    never: (war, me, [what, kind]) => what === TRAIN && war.knows(me, FAST) && kind !== WHIPPET
  },
  'shells all the time': { does: (war, me) => void (war.truce || war.lead(me, [FIRE, BARRAGE, war.front(1 - me)])) },
  'falling back to your own doorstep': {
    does: (war, me) => void (war.month() > 3 && war.month() < 74 && war.depth(me) > 5 && war.lead(me, [LEAVE])),
    never: (war, me, [what, slot]) => war.month() < 74 && (what === WHISTLE || (what === DIG && Math.abs(slot! - war.home(me)) > 5))
  }
}
for (const [name, { does, never }] of Object.entries(tooMuch)) test(`no way round the war: ${name}`, () => {
  let wins = 0
  GROUNDS.forEach(({ id }, i) => {
    const war = new War(id, 2, 0, SEEDS[i]!, false, 2), me = i % 2, lead = war.lead.bind(war)
    war.lead = (team, order) => team === me && never?.(war, me, order) ? false : lead(team, order)
    while (war.won < 0 && war.tick < MONTH * 220) {
      does?.(war, me)
      war.step()
      war.news.length = 0
    }
    wins += Number(war.won === me)
  })
  expect(wins).toBeLessThan(GROUNDS.length)
}, 60000)

test('whatever people do: no debts, nothing twice, and a front that makes sense', () => {
  for (let seed = 1; seed <= 6; seed++) {
    let dice = seed * 7919
    const roll = (n: number) => (dice = dice * 16807 % 2147483647) % n
    const teams = 2 + roll(4), war = new War(GROUNDS[seed % GROUNDS.length]!.id, teams, teams, seed, false, 1)
    while (war.won < 0 && war.tick < 40 * MONTH) {
      const team = roll(teams), player = war.players[team]!
      if (!roll(300)) war.hand(team, roll(2) > 0)
      if (!roll(40)) player.money += 300
      const what = [TRAIN, TRAIN, TRAIN, WHISTLE, DIG, STRING, FIRE, INVENT, BUILD, LEAVE, RAZE][roll(roll(9) ? 9 : 11)]!
      const order: Order = [what, what === TRAIN ? roll(KINDS.length) : what === INVENT ? roll(IDEAS.length) : what === FIRE ? roll(POWERS.length) : roll(war.slots), what === FIRE ? war.front(1 - player.side) : roll(SITES.length)]
      const { money } = player, done = war.lead(team, order)
      if (!done && player.money !== money) throw new Error(`a refused order cost money: ${order}`)
      if (player.money > money && what !== RAZE) throw new Error(`an order paid: ${order}`)
      if (done && [FIRE, INVENT, BUILD, STRING, DIG].includes(what) && war.lead(team, order)) throw new Error(`the same order twice: ${order}`)
      war.step()
      war.news.length = 0
      if (war.won >= 0) break
      for (const p of war.players) if (!(p.money >= 0 && p.fund >= 0)) throw new Error(`debts on tick ${war.tick}`)
      for (const side of [0, 1]) if (war.builders(side) < 0) throw new Error('too many builders')
      if (war.front(0) >= war.front(1)) throw new Error('fronts that crossed')
      war.sites.forEach((site, slot) => {
        if (site && (war.front(site.side) - slot) * war.way(site.side) < 0) throw new Error('a building in front of the line')
      })
    }
  }
})

test('grabbing factories or barracks does not win a war, and does not move the front before the tanks', () => {
  for (const kind of [FACTORY, BARRACKS]) {
    let moved = 0
    for (const { id } of GROUNDS) {
      const war = new War(id, 2, 0, 982, false, 1)
      for (let i = 0; i < 26 * MONTH; i++) {
        if (i % 3 === 0) for (let slot = 1; slot < war.slots; slot++) if (!war.sites[slot]) war.lead(0, [BUILD, slot, kind])
        war.step()
        war.news.length = 0
      }
      expect(war.pay(0)).toBeLessThan(war.pay(1) * 1.5)
      expect(war.won).toBe(-1)
      moved += Math.abs(war.ahead(0))
    }
    expect(moved / GROUNDS.length).toBeLessThan(3)
  }
})

test('shells, bombs and a lost line take a town down again', () => {
  const war = builder()
  raise(war, 2, FACTORY)
  raise(war, 5, FACTORY, 2)
  war.armies[1]!.ideas.fill(true)
  expect(war.lead(1, [FIRE, SHELLING, 2])).toBe(true)
  run(war, 200)
  expect(war.sites[2]).toBeNull()
  expect(war.news.some(n => n.type === 'wrecked' && n.slot === 2)).toBe(true)
  war.players[1]!.wait.fill(0)
  const before = war.sites[5]!.level * 100 + war.sites[5]!.whole
  // Nothing flies at Christmas.
  war.tick = 7 * MONTH
  expect(war.lead(1, [FIRE, BOMBS, 5])).toBe(true)
  let worst = before
  for (let i = 0; i < 900; i++) {
    war.step()
    worst = Math.min(worst, war.sites[5] ? war.sites[5].level * 100 + war.sites[5].whole : 0)
  }
  expect(worst).toBeLessThan(before - 20)
  // Whatever stands in front of your own line is gone.
  const other = builder()
  raise(other, 6, FACTORY)
  expect(other.lead(0, [LEAVE])).toBe(true)
  expect(other.front(0)).toBe(4)
  expect(other.sites[6]).toBeNull()
  // Nobody flattened it: they left it themselves, and the telegram must not say otherwise.
  expect(other.news.some(n => n.type === 'wrecked')).toBe(false)
  expect(other.news.some(n => n.type === 'razed' && n.slot === 6)).toBe(true)
})

test('bunkers and a fortress need concrete, and fall when everything works together', () => {
  const war = builder()
  war.armies[0]!.ideas[DUGOUTS] = true
  war.trenches[8]!.level = 3
  expect(war.canDig(0, 8)).toBe(false)
  war.armies[0]!.ideas[CONCRETE] = true
  expect(war.canDig(0, 8)).toBe(true)
  war.trenches[8]!.level = DEEPEST
  expect(war.canDig(0, 8)).toBe(false)
  const [own] = garrison(war, 0, RIFLES, 1) as [Squad]
  run(war, 30)
  const safe = war.exposed(own)
  war.armies[1]!.ideas[ALL_ARMS] = true
  expect(war.exposed(own)).toBeGreaterThan(safe)
  // And every month they get better at it, so no war lasts for ever.
  war.tick = 90 * MONTH
  const early = war.drive(1)
  war.tick = 140 * MONTH
  expect(war.drive(1)).toBeGreaterThan(early)
  expect(war.drive(0)).toBe(1)
})

test('at Christmas everybody gets something, but not whoever shoots; and it happens again', () => {
  const war = trenches(6)
  garrison(war, 0, RIFLES, 3)
  run(war, CHRISTMAS)
  expect(war.squads.every(s => s.task !== CHARGING)).toBe(true)
  run(war, TRUCE / 2 + 1)
  expect(war.news.filter(n => n.type === 'presents').length).toBe(2)
  const mean = trenches(6)
  garrison(mean, 0, RIFLES, 3)
  run(mean, CHRISTMAS)
  mean.lead(0, [WHISTLE])
  expect(mean.news.some(n => n.type === 'naughty' && n.side === 0)).toBe(true)
  expect(mean.news.filter(n => n.type === 'presents').map(n => 'side' in n && n.side)).toEqual([1])
  let more = 0
  for (const seed of SEEDS.slice(0, 6)) {
    const long = quiet(seed)
    for (let i = 0; i < MONTH * 54; i++) {
      long.step()
      more += long.news.splice(0).filter(n => n.type === 'truce').length
    }
  }
  expect(more).toBeGreaterThan(8)
  expect(more).toBeLessThan(28)
})

test('seasons: frozen ground is hard to dig', () => {
  const days = (month: number) => {
    const war = builder()
    war.tick = month * MONTH
    war.lead(0, [DIG, 5])
    let count = 0
    while (!war.trenches[5]!.level && count < 500) {
      war.step()
      count++
    }
    return count
  }
  const winter = quiet()
  winter.tick = 5 * MONTH
  expect(winter.season()).toBe(WINTER)
  expect(days(5)).toBeGreaterThan(days(11))
})

test('the TV always has something to show, and never tells what only one side knows', () => {
  const war = new War('long', 4, 0, 21, false, 2), teller = new Teller(war)
  let now = 0, shown = 0, chapters = 0, was = ''
  const secret = /tunnel under|is digging under|will invent/i
  for (let i = 0; i < MONTH * 40 && war.won < 0; i++) {
    war.step()
    now += 100
    for (const item of war.news.splice(0)) teller.tell(item, now)
    teller.step(now)
    expect(teller.shot.x).toBeGreaterThanOrEqual(0)
    expect(teller.shot.x).toBeLessThanOrEqual(war.long)
    expect(teller.line).not.toMatch(secret)
    if (teller.line !== was) shown++
    was = teller.line
    if (teller.chapter?.title === '1915') chapters++
  }
  // A new line every few seconds
  expect(shown).toBeGreaterThan(70)
  expect(chapters).toBeGreaterThan(0)
  // Nothing to say about somebody who is digging a tunnel
  const before = teller.line
  teller.tell({ type: 'digging', side: 0, slot: 5 }, now)
  teller.step(now)
  expect(teller.line).toBe(before)
})

test('the band plays whole bars, and every note can be played', () => {
  for (const [name, tune] of Object.entries(TUNES)) {
    const long = length(Object.values(tune.lines)[0]!)
    for (const [line, text] of [...Object.entries(tune.lines), ...(tune.chords ? [['chords', tune.chords]] : [])] as [string, string][]) {
      expect({ name, line, beats: length(text) }).toEqual({ name, line, beats: long })
      const bars = text.split('|')
      for (const [i, bar] of bars.entries()) if (i && i < bars.length - 1) expect({ name, line, i, beats: length(bar) }).toEqual({ name, line, i, beats: tune.beats })
    }
    if (tune.chords) for (const { note } of read(tune.chords)) if (note !== 'r') expect({ name, note, known: !!chord(note).steps }).toEqual({ name, note, known: true })
    const { sounds } = arrange(tune)
    expect(sounds.length).toBeGreaterThan(10)
    for (const { at, long, note, who } of sounds) {
      expect(Number.isFinite(at) && at >= 0 && long > 0).toBe(true)
      if (note) expect({ who, note }).toEqual({ who, note: expect.stringMatching(/^[A-G]b?[0-8]$/) })
    }
  }
})
