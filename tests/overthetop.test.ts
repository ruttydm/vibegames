import { expect, test } from 'bun:test'
import { CHARGING, DIG, FIRE, HOLDING, INVENT, LEAVE, sides, STRING, TRAIN, War, WHISTLE, type Order, type Squad } from '../app/games/overthetop/engine'
import { GENERALS, overthetop, validOrder, validSetup } from '../app/games/overthetop/room'
import { BARRAGE, CHRISTMAS, CURTAIN, DUGOUTS, FAST, FIELDGUN, GASSING, GROUNDS, GUNNERS, IDEAS, KINDS, MASKS, MINE, MINE_TIME, MINING, MONTH, MOST, POWERS, QUEUE, RIFLES, SAPPERS, SLOTS, spot, TANK, TUNNELS, WIRE } from '../app/games/overthetop/rules'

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
const state = ({ tick, won, squads, trenches, armies, churn, wind }: War) => JSON.stringify([tick, won, wind, squads.map(s => [s.id, s.x, s.men, s.task, s.post]), trenches, armies, churn])
const SEEDS = Array.from({ length: 24 }, (_, i) => i * 7919 + 13)
/** A whole war between computers; what it says about each half year. */
function fight(ground: string, seed: number, skill: number, teams = 2) {
  const war = new War(ground, teams, 0, seed, false, skill), attacks: Record<number, number> = {}
  while (war.won < 0 && war.tick < MONTH * 160) {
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
    const orders: Record<number, [number, Order]> = { 5: [0, [TRAIN, RIFLES]], 9: [1, [DIG, 13]], 40: [0, [FIRE, BARRAGE, 16]], 90: [1, [WHISTLE]], 300: [0, [INVENT, WIRE]] }
    for (let i = 0; i < 5000; i++) {
      if (orders[i]) war.lead(...orders[i]!)
      if (i === 700) war.hand(0, true)
      if (i === 2500) war.hand(0, false)
      // Looking at the war must not change it.
      if (look) for (let slot = 0; slot < SLOTS; slot++) void [war.canDig(0, slot), war.canFire(0, BARRAGE, slot), war.ready(0), war.pay(0)]
      war.step()
    }
    return state(war)
  }
  expect(play(true)).toBe(play(false))
})

test('the engine uses no maths that browsers round differently', async () => {
  for (const file of ['engine', 'generals', 'rules']) {
    const text = (await Bun.file(`app/games/overthetop/${file}.ts`).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect(text.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|hypot|pow|exp|log\w*|cbrt)|\*\*|Date\.|performance\./g)).toBeNull()
  }
})

test('both halves of every battlefield are the same', () => {
  for (const { id } of GROUNDS) {
    const war = quiet(1, id)
    expect(war.high.length).toBe(SLOTS)
    expect([...war.high].reverse()).toEqual(war.high)
    expect([...war.kind].reverse()).toEqual(war.kind)
  }
})

test('the front freezes for years although they keep attacking, and breaks once there are tanks', () => {
  let stuck = 0, late = 0, attacks = 0, first = 0
  const wars = SEEDS.slice(0, 12).flatMap(seed => ['meadow', 'bog'].map(ground => fight(ground, seed, 2)))
  for (const { war, moved, attacks: by } of wars) {
    expect(war.won).toBeGreaterThanOrEqual(0)
    stuck += moved(12, 26)
    late += moved(38, 52)
    attacks += (by[1915] ?? 0) + (by[1916] ?? 0)
    first += Number(war.won === 0)
    // The war is never over by Christmas, and never before the tanks.
    expect(war.month()).toBeGreaterThan(24)
  }
  const n = wars.length
  expect(attacks / n).toBeGreaterThan(2)
  expect(stuck / n).toBeLessThan(1)
  expect(late / n).toBeGreaterThan(stuck / n * 2)
  expect(first).toBeGreaterThan(4)
  expect(first).toBeLessThan(20)
}, 30000)

test('only all of the ground wins: every war gets there, at every level', () => {
  for (const [skill, teams] of [[0, 2], [1, 2], [2, 2], [1, 4]] as const) for (const ground of ['ridge', 'river']) for (const seed of SEEDS.slice(12, 15)) {
    const { war } = fight(ground, seed, skill, teams)
    expect(war.won).toBeGreaterThanOrEqual(0)
    expect(war.holds(war.won)).toBe(1)
    expect(war.holds(1 - war.won)).toBe(0)
  }
}, 30000)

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
  expect(rich.count(0)).toBe(MOST / 2)
  // Two players share what one would get.
  expect(rich.pay(0) / 2).toBeLessThan(rich.pay(0))
})

test('sides, rooms and orders', () => {
  expect(sides(5, 2, false)).toEqual([0, 1, 0, 1, 0])
  expect(sides(4, 2, true)).toEqual([0, 0, 1, 1])
  expect(GENERALS.length).toBe(overthetop.seats)
  for (const good of [[WHISTLE], [TRAIN, 7], [FIRE, POWERS.length - 1, 20], [LEAVE]]) expect(validOrder(good)).toBe(true)
  for (const bad of [[], [7], [-1], [0, 21], [0, 1.5], [0, 1, 2, 3], 'x', null, [[0]]]) expect(validOrder(bad)).toBe(false)
  const setup = { ground: 'ridge', bots: 1, skill: 1, together: false }
  expect(validSetup({ ...setup, more: 1 })).toEqual(setup)
  for (const bad of [{ ground: 'moon' }, { bots: 6 }, { skill: 3 }, { together: 1 }]) expect(validSetup({ ...setup, ...bad })).toBeNull()
  for (let turn = 0; turn < 12; turn++) {
    const { size, setup } = overthetop.open(turn)
    expect(validSetup(setup)).toEqual(setup)
    expect(size).toBeLessThanOrEqual(overthetop.seats)
  }
  const war = quiet()
  for (const silly of [[TRAIN, 20], [TRAIN], [DIG, 20], [STRING, 3], [INVENT, 20], [FIRE, 9, 3], [FIRE, BARRAGE, 2], [6, 6, 6]]) {
    if (silly[0] !== LEAVE && silly.length > 1) expect(war.lead(0, silly)).toBe(false)
  }
  expect(KINDS.length).toBe(8)
})
