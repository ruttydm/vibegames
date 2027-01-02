import { describe, expect, test } from 'bun:test'
import { War } from '../app/games/promptwars/engine'
import { KINDS, RATE } from '../app/games/promptwars/rules'
import { report } from '../app/games/promptwars/staff'

const duel = (seed = 11) => new War(seed, [{ side: 0, computer: false }, { side: 1, computer: false }], 'small')
const run = (war: War, seconds: number) => {
  for (let i = 0; i < seconds * RATE; i++) war.step()
}
const only = (war: War, ...keep: War['units']) => {
  war.units = war.units.filter(u => keep.includes(u) || (u.gone = true, false))
}

describe('village taking dynamics', () => {
  test('a larger infantry force captures faster than a small cavalry raid', () => {
    const a = duel(), b = duel()
    const tA = a.towns.find(t => t.team < 0)!, tB = b.towns.find(t => t.team < 0)!
    const foot = a.units.find(u => u.team === 0 && KINDS[u.kind]!.key === 'line')!
    const horse = b.units.find(u => u.team === 0 && KINDS[u.kind]!.key === 'hussars')!
    only(a, foot)
    only(b, horse)
    Object.assign(foot, { x: tA.x, y: tA.y, camp: false, task: null, rules: [], men: 560 })
    Object.assign(horse, { x: tB.x, y: tB.y, camp: false, task: null, rules: [], men: 120 })
    run(a, 10)
    run(b, 10)
    expect(tA.taking).toBeGreaterThan(tB.taking * 1.4)
  })

  test('overwhelming attackers slowly push past a tiny garrison while equal forces contest it', () => {
    const war = duel()
    const town = war.towns.find(t => t.team === 1)!
    town.walls = 0
    town.buildings.walls = 0
    const att = war.units.find(u => u.team === 0 && KINDS[u.kind]!.key === 'line')!
    const def = war.units.find(u => u.team === 1 && KINDS[u.kind]!.key === 'line')!
    only(war, att, def)
    Object.assign(att, { x: town.x, y: town.y, camp: false, task: null, rules: [], men: 560 })
    Object.assign(def, { x: town.x + 15, y: town.y, camp: false, task: null, rules: [], men: 80 })
    run(war, 6)
    expect(town.taking).toBeGreaterThan(0)
    expect(town.contested).toBe(false)

    // Equalising turns it contested and stalls the rise
    def.men = 500
    const before = town.taking
    run(war, 3)
    expect(town.contested).toBe(true)
    expect(town.taking).toBeLessThanOrEqual(before)
    expect(report(war, 1, 'summary')).toContain('contested')
  })

  test('midpoint alert and plunder trigger when a village changes hands', () => {
    const war = duel()
    const town = war.towns.find(t => t.team === 1)!
    town.walls = 0
    town.buildings.walls = 0
    const att = war.units.find(u => u.team === 0 && KINDS[u.kind]!.key === 'line')!
    only(war, att)
    Object.assign(att, { x: town.x, y: town.y, camp: false, task: null, rules: [], men: 560 })
    const goldBefore = war.teams[0]!.store.gold
    run(war, 25)
    expect(town.team).toBe(0)
    expect(war.teams[0]!.store.gold).toBeGreaterThan(goldBefore + 40 * town.level - 1)
    expect(war.news.some(n => n.text.includes(`The flag is coming down in ${town.name}`))).toBe(true)
    expect(war.news.some(n => n.text.includes(`took ${town.name}`))).toBe(true)
  })
})
