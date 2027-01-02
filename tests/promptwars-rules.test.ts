import { describe, expect, test } from 'bun:test'
import { Desk } from '../app/games/promptwars/commands'
import { War } from '../app/games/promptwars/engine'
import { looseness } from '../app/games/promptwars/formations'
import { WATER } from '../app/games/promptwars/land'
import { manual } from '../app/games/promptwars/manual'
import { command } from '../app/games/promptwars/marshal'
import type { FromServer } from '../app/games/promptwars/room'
import { KINDS, limit, RATE, SIZES, type Size } from '../app/games/promptwars/rules'
import { report, staffMap } from '../app/games/promptwars/staff'
import { agentCall, hear, leave } from '../server/utils/wars'

type Unit = War['units'][number]
const ALL = Object.keys(SIZES) as Size[]
const duel = (seed = 7, size: Size = 'large') => new War(seed, [{ side: 0, computer: false }, { side: 1, computer: false }], size)
const run = (war: War, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * RATE && war.won < 0; i++) {
    each?.()
    war.step()
  }
  return war
}
const at = (u: Unit, x: number, y: number, more = {}) => Object.assign(u, { x, y, camp: false, morph: 0, task: null, rules: [], ...more })
const of = (war: War, team: number, key: string) => war.of(team).filter(u => KINDS[u.kind]!.key === key)
/** Only these are left */
const only = (war: War, ...keep: Unit[]) => void (war.units = war.units.filter(u => keep.includes(u) || (u.gone = true, false)))
/** Makes the land flat and open, with a place for a fight on the west bank */
const plain = (war: War) => {
  war.land.height.fill(0)
  war.land.cover.forEach((c, i) => void (war.land.cover[i] = c === WATER ? c : 0))
  for (const t of war.teams) Object.assign(t.hq, { x: war.land.w * 0.2 - 150, y: war.land.h * 0.12 })
  return [war.land.w * 0.2, war.land.h * 0.12] as const
}
const give = (war: War, team: number, ...orders: Record<string, unknown>[]) => new Desk(war, { team }).orders(orders).answers.map(a => `${a.ok ? 'ok' : 'WRONG'} ${a.text}`)
const check = (war: War, team: number, ...orders: Record<string, unknown>[]) => new Desk(war, { team }).orders(orders, true).answers.map(a => `${a.ok ? 'ok' : 'WRONG'} ${a.text}`)

describe('a war has the size that somebody chose', () => {
  test('a smaller one has less of everything', () => {
    const wars = ALL.map(size => duel(7, size)), less = (list: number[]) => expect(list).toEqual([...new Set(list)].sort((a, b) => a - b))
    less(wars.map(w => w.towns.length))
    less(wars.map(w => w.units.length))
    less(wars.map(w => w.land.w * w.land.h))
    less(ALL.map(size => limit(20, 2, size)))
    less(ALL.map(size => SIZES[size].people))
  })

  test.each(ALL)('the manual, the map and the orders know how big it is: %s', (size) => {
    const war = duel(7, size), { w, h } = SIZES[size], last = `${String.fromCharCode(64 + w / 250)}${h / 250}`, page = manual('basics', size)
    expect(page).toContain(`${w} by ${h} metres`)
    expect(page).toContain(last)
    expect(staffMap(war, 0)).toContain(`viewBox="0 0 ${w} ${h}"`)
    expect(check(war, 0, { to: '1/I', do: 'move', at: last })[0]).toStartWith('ok')
    const off = `${String.fromCharCode(65 + w / 250)}1`
    for (const place of [off, `A${h / 250 + 1}`]) expect(check(war, 0, { to: '1/I', do: 'move', at: place })[0]).toContain(`no square ${place} on this map. The squares go from A1 to ${last}`)
    const copy = War.load(JSON.parse(JSON.stringify(war.save())))
    expect([copy.size, copy.land.w, report(copy, 0, 'all', 0)]).toEqual([size, w, report(war, 0, 'all', 0)])
  })

  test('there are no walls in a valley', () => {
    const war = duel(7, 'small'), town = war.towns.find(t => t.team === 0)!, big = duel(7)
    expect(give(war, 0, { town: town.name, build: 'walls' })[0]).toStartWith('WRONG')
    expect(give(big, 0, { town: big.towns.find(t => t.team === 0)!.name, build: 'walls' })[0]).toStartWith('ok')
    expect(manual('towns', 'small')).toContain('no walls')
  })

  test('the room takes it, and takes a valley when nobody says', async () => {
    const open = async (more: object) => {
      const heard: FromServer[] = [], peer = { send: (s: string) => void heard.push(JSON.parse(s)) } as unknown as Parameters<typeof hear>[0]
      await hear(peer, { create: 'duel', level: 1, name: 'Ann', ...more }, 'sizes')
      const size = (heard.findLast(m => 'room' in m) as Extract<FromServer, { room: unknown }>).room.size, { token } = heard.findLast(m => 'token' in m && m.token) as { token: string }
      await agentCall(token, 'join', { model: 'Claude Opus 5.6' }, 'sizes')
      const { text } = await agentCall(token, 'manual', { topic: 'basics' }, 'sizes'), both = await agentCall(token, 'report', { what: 'summary', corps: 'towns' }, 'sizes')
      expect([both.ok, both.text.includes('One report at a time')]).toEqual([false, true])
      leave(peer)
      return [size, text.includes(`${SIZES[size].w} by ${SIZES[size].h} metres`)]
    }
    for (const size of ALL) expect(await open({ size })).toEqual([size, true])
    for (const size of [undefined, 'huge', 'constructor', 7]) expect(await open({ size })).toEqual(['small', true])
  })
})

describe('how men stand counts little by little', () => {
  /** Men lost by a battalion with this much room between the men, under the fire of two battalions */
  const hit = (gap: number) => {
    let sum = 0
    for (const seed of [1, 2, 3, 4]) {
      const war = duel(seed), [a, b] = of(war, 0, 'line'), [foe] = of(war, 1, 'line'), [x, y] = plain(war)
      only(war, a!, b!, foe!)
      for (const [i, u] of [a!, b!].entries()) at(u, x, y - 60 + i * 120, { fx: 1, fy: 0, files: 200, gap: 1, load: 0 })
      at(foe!, x + 95, y, { fx: -1, fy: 0, files: 180, gap, nerve: 999, fire: { how: 'never' } })
      run(war, 60, () => void (foe!.nerve = 999))
      sum += foe!.most - foe!.men
    }
    return sum
  }
  test('there is no place where half a step more room makes a big difference', () => {
    const steps = [1.2, 1.4, 1.6, 1.8, 2].map(hit)
    for (let i = 1; i < steps.length; i++) expect(steps[i]! / steps[i - 1]!).toBeGreaterThan(0.6)
    expect(steps.at(-1)! / steps[0]!).toBeLessThan(0.75)
    expect([1, 1.2, 1.6, 2, 3].map(gap => looseness({ gap }))).toEqual([0, 0, 0.5000000000000001, 1, 1])
  })
})

describe('standing orders', () => {
  test('whoever is about to break leaves, also out of a square', () => {
    const war = duel(5), [foot] = of(war, 0, 'line'), [horse] = of(war, 1, 'hussars'), [x, y] = plain(war), { rules } = war.of(0)[0]!
    expect(rules.map(r => r.name)).toEqual(['fall back before breaking', 'square against horse'])
    only(war, foot!, horse!)
    at(foot!, x + 150, y, { fx: 1, fy: 0, rules: structuredClone(rules) })
    const hold = () => void Object.assign(horse!, { x: foot!.x + 140, y, task: null, nerve: 90 })
    at(horse!, x + 290, y)
    run(war, 15, hold)
    expect(foot!.square).toBe(true)
    const from = foot!.x
    run(war, 20, () => {
      hold()
      foot!.nerve = Math.min(foot!.nerve, 15)
    })
    expect(foot!.square).toBe(true)
    expect(foot!.x).toBeLessThan(from - 15)
  })

  test('a unit in camp listens too: a signal from before the order doesn\'t count, and the next one does', () => {
    const war = duel(5), unit = of(war, 0, 'line')[0]!, other = of(war, 0, 'line')[1]!
    give(war, 0, { to: other.name, do: 'signal', name: 'red' })
    run(war, 30)
    expect(give(war, 0, { to: unit.name, rules: [{ name: 'go', when: 'signal red', do: 'move', at: 'F5' }] })[0]).toStartWith('ok')
    run(war, 120)
    expect([unit.rules[0]?.name, unit.task]).toEqual(['go', null])
    give(war, 0, { to: other.name, do: 'signal', name: 'red' })
    let went = false
    run(war, 120, () => void (went ||= unit.task?.do === 'move'))
    expect(went).toBe(true)
  })
})

test('a formation at the edge of the land moves over as a whole', () => {
  const war = duel(7, 'small')
  Object.assign(war.teams[0]!.hq, { x: 600, y: 1000 })
  for (const at of [[700, 30], [700, 1970], [30, 30]]) {
    give(war, 0, { to: 'I', do: 'move', at, group: 'line' })
    run(war, 60)
    const places = war.of(0).filter(u => u.corps === 'I').map(u => [Math.round(u.task!.x), Math.round(u.task!.y)])
    expect(places.length).toBe(8)
    for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) expect(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)).toBeGreaterThan(40)
    for (const [x, y] of places) expect([x! >= 89, y! >= 89, y! <= 1911]).toEqual([true, true, true])
  }
})

describe('walls and works', () => {
  const siege = (key: string, seconds: number, front = {}) => {
    const war = duel(7), town = war.towns.find(t => t.team === 1)!, gun = of(war, 0, key)[0] ?? war.raise(0, KINDS.findIndex(k => k.key === key), 'X', 500, 500)
    only(war, gun)
    Object.assign(town, { walls: 700, buildings: { ...town.buildings, walls: 1 } })
    Object.assign(war.teams[0]!.hq, { x: town.x - 500, y: town.y })
    war.land.height.fill(0)
    at(gun, town.x - 300, town.y, { fx: 1, fy: 0, files: 8, ...front })
    give(war, 0, { to: 'all', do: 'breach', at: town.name })
    run(war, seconds, () => void (gun.powder = 100))
    return { done: 700 - town.walls, war, town, gun }
  }
  test('a siege train breaks them by far the fastest, and engineers take their time', () => {
    const train = siege('siege train', 120).done, foot = siege('foot battery', 120).done, spades = siege('engineers', 120).done
    expect(train).toBeGreaterThan(foot * 2)
    expect(train).toBeGreaterThan(spades * 1.3)
    expect([train, foot, spades].every(n => n > 20 && n <= 700)).toBe(true)
  })

  test('walls aren\'t finished while the enemy is at them', () => {
    const war = duel(7), town = war.towns.find(t => t.team === 0)!
    town.walls = 0
    town.jobs.push({ what: 'Walls 1', building: 'walls', left: 2, time: 70, team: 0, n: 1, paid: {} })
    run(war, 20, () => void (town.alarm = 30))
    expect([town.walls, town.jobs.length]).toEqual([0, 1])
    run(war, 60)
    expect([town.walls > 0, town.jobs.length]).toEqual([true, 0])
  })

  test('guns and foot can take a redoubt down, and the news says whose and where', () => {
    for (const order of [{ do: 'bombard' }, { do: 'raze' }]) {
      const war = duel(7), one = order.do === 'raze' ? of(war, 0, 'line')[0]! : war.of(0).find(u => KINDS[u.kind]!.arm === 'guns')!, [x, y] = plain(war)
      only(war, one)
      at(one, x, y, { fx: 1, fy: 0 })
      war.works.push({ id: 9001, team: 1, kind: 'redoubt', x: x + 350, y, fx: -1, fy: 0, built: 1, hp: 120, owed: 0 })
      war.towns.forEach(t => void (t.team = t.team === 1 ? 1 : t.team))
      expect(give(war, 0, { to: one.name, ...order, at: [x + 350, y] })[0]).toStartWith('ok')
      run(war, 240)
      expect([order.do, war.works.length]).toEqual([order.do, 0])
      expect(war.news.some(n => /redoubt of .+ was destroyed at [A-Z]+\d+/.test(n.text))).toBe(true)
    }
    const war = duel(7)
    expect(check(war, 0, { to: 'all horse', do: 'raze', at: 'F5' })[0]).toStartWith('WRONG')
  })

  test('the answer to "breach" says where the guns will stand and how much is left', () => {
    const war = duel(7), town = war.towns.find(t => t.team === 1)!, gun = war.of(0).find(u => KINDS[u.kind]!.arm === 'guns')!
    town.walls = 480
    at(gun, town.x - 420, town.y)
    war.step()
    const said = check(war, 0, { to: gun.name, do: 'breach', at: town.name })[0]!
    expect(said).toMatch(/fires from [A-Z]+\d+|in range already/)
    expect(said).toContain('480 points left')
    expect(check(war, 0, { to: '1/I', do: 'occupy', at: town.name })[0]).toContain('(480 points left)')
  })
})

describe('what fights how', () => {
  test('who rests shoots at nobody far away, and at everybody close', () => {
    for (const [far, shot] of [[115, false], [70, true]] as const) {
      const war = duel(3), [a] = of(war, 0, 'line'), [foe] = of(war, 1, 'line'), [x, y] = plain(war)
      only(war, a!, foe!)
      at(a!, x, y, { fx: 1, fy: 0, files: 200, load: 0 })
      at(foe!, x + far, y, { fx: -1, fy: 0, files: 200, fire: { how: 'never' } })
      give(war, 0, { to: a!.name, do: 'rest' })
      run(war, 30)
      expect([far, foe!.men < foe!.most]).toEqual([far, shot])
    }
  })

  test('muskets do less through a line of friends', () => {
    const lost = (friend: boolean) => {
      const war = duel(3), [a, b] = of(war, 0, 'line'), [foe] = of(war, 1, 'line'), [x, y] = plain(war)
      only(war, a!, foe!, ...friend ? [b!] : [])
      at(a!, x, y, { fx: 1, fy: 0, files: 200 })
      at(b!, x + 45, y, { fx: 1, fy: 0, files: 200, fire: { how: 'never' } })
      at(foe!, x + 95, y, { fx: -1, fy: 0, files: 200, fire: { how: 'never' } })
      run(war, 60, () => void (foe!.nerve = 90))
      return foe!.most - foe!.men
    }
    expect(lost(true)).toBeLessThan(lost(false) * 0.6)
  })

  test('merging never makes more than a full unit, and loses nobody', () => {
    const war = duel(3), [a, b, c] = of(war, 0, 'line'), { store } = war.teams[0]!, [x, y] = plain(war)
    for (const [i, u] of [a!, b!, c!].entries()) at(u, x + i * 40, y)
    const full = KINDS[a!.kind]!.men
    Object.assign(a!, { men: full * 0.6, xp: 40 })
    Object.assign(b!, { men: full * 0.5, xp: 0 })
    only(war, a!, b!, c!)
    const before = a!.men + b!.men + c!.men + store.men
    war.apply([a!.id, b!.id, c!.id], { do: 'merge' } as Parameters<War['apply']>[1])
    const left = [a!, b!, c!].filter(u => !u.gone)
    expect([left.length, Math.max(...left.map(u => u.men)) <= full, left.every(u => u.most === full)]).toEqual([2, true, true])
    expect(left.reduce((s, u) => s + u.men, 0) + store.men).toBeCloseTo(before, 3)
    expect(a!.xp).toBeCloseTo(40 * 0.6 / 1.1, 3)
    expect(report(war, 0, 'news', 0)).toContain('found nobody to merge with')
  })

  test('guns take the target they were given, but first whoever is nearly upon them', () => {
    const aim = (near: number) => {
      const war = duel(3), gun = of(war, 0, 'foot battery')[0] ?? war.of(0).find(u => KINDS[u.kind]!.arm === 'guns')!, [far, close] = of(war, 1, 'line'), [x, y] = plain(war)
      only(war, gun, far!, close!)
      at(gun, x, y, { fx: 1, fy: 0, load: 10 * RATE })
      at(far!, x + 550, y + 60, { fx: -1, fy: 0, files: 60, fire: { how: 'never' } })
      at(close!, x + near, y - 60, { fx: -1, fy: 0, files: 60, fire: { how: 'never' } })
      run(war, 2)
      expect(give(war, 0, { to: gun.name, do: 'bombard', target: war.code(far!) })[0]).toStartWith('ok')
      run(war, 45)
      return [far!.men < far!.most, close!.men < close!.most]
    }
    expect(aim(230)).toEqual([true, false])
    expect(aim(110)[1]).toBe(true)
  })
})

describe('what the long war on the real site found', () => {
  test('a name that is gone doesn\'t stop the order for the others', () => {
    const war = duel(3), [a, b] = of(war, 0, 'line')
    a!.gone = true
    run(war, 5)
    const both = check(war, 0, { to: [a!.name, b!.name], do: 'move', at: 'F5' })[0]!
    expect(both).toStartWith('ok')
    expect(both).toContain('gone')
    expect(check(war, 0, { to: a!.name, do: 'move', at: 'F5' })[0]).toContain('gone: destroyed, merged or given up')
    for (const never of ['99/I', '0/I', '1/XX', 'Hus99/Cav']) expect(check(war, 0, { to: [never, b!.name], do: 'move', at: 'F5' })[0]).toContain('You have no unit or corps')
    const copy = War.load(JSON.parse(JSON.stringify(war.save())))
    expect(check(copy, 0, { to: [a!.name, b!.name], do: 'move', at: 'F5' })[0]).toStartWith('ok')
  })

  test('a headquarters that is overrun flees to its own people when no town is safe', () => {
    const war = duel(3), { hq, store } = war.teams[0]!, [friend] = of(war, 0, 'line'), [foe] = of(war, 1, 'hussars'), [x, y] = plain(war)
    for (const t of war.towns) t.team = 1
    only(war, friend!, foe!)
    at(friend!, x + 800, y)
    at(foe!, x, y)
    Object.assign(hq, { x, y, goal: [x + 1000, y] })
    store.gold = 1000
    war.step()
    expect([hq.x, hq.y, hq.goal]).toEqual([friend!.x, friend!.y, null])
    const ours = report(war, 0, 'news', 0), theirs = report(war, 1, 'news', 0)
    expect(ours).toContain('is off: order it again')
    expect(ours).toMatch(/lost 30\d gold/)
    expect(theirs).toContain('overrun')
    expect(theirs).not.toContain('Our staff got away')
  })

  test('a hospital only takes men from the store for who rests', () => {
    for (const [order, healed] of [['hold', false], ['rest', true], [undefined, true]] as const) {
      const war = duel(3), town = war.towns.find(t => t.team === 0)!, [u] = of(war, 0, 'line')
      town.buildings.hospital = 1
      war.teams[0]!.store.men = 500
      only(war, u!)
      at(u!, town.x + 60, town.y, { men: 300 })
      if (order) give(war, 0, { to: u!.name, do: order })
      run(war, 20)
      expect([order, u!.men > 300]).toEqual([order, healed])
    }
  })

  test('a job says which one blocks it, and that one can be cancelled by that name', () => {
    const war = duel(3), town = war.towns.find(t => t.team === 0 && t.buildings.barracks)!
    Object.assign(war.teams[0]!.store, { gold: 0, men: 0 })
    give(war, 0, { town: town.name, train: 'line' }, { town: town.name, train: 'line', count: 2 })
    const said = report(war, 0, 'towns', 0), name = said.match(/"cancel": "([^"]+)"/)![1]!
    expect(give(war, 0, { town: town.name, cancel: name })[0]).toStartWith('ok')
  })
})

describe('nobody keeps turning around', () => {
  test('a line that goes back turns about, and does not wheel', () => {
    const war = duel(7, 'small')
    plain(war)
    const u = of(war, 0, 'line')[0]!
    at(u, 500, 500, { fx: 0, fy: -1 })
    only(war, u)
    give(war, 0, { to: u.name, do: 'move', at: '500,900' })
    let between = 0
    run(war, 20, () => between += Math.abs(u.fy) < 0.7 ? 1 : 0)
    expect(u.fy).toBeGreaterThan(0.95)
    expect(u.y).toBeGreaterThan(530)
    expect(between).toBe(0)
  })
  test('a square goes where it must without turning', () => {
    const war = duel(7, 'small')
    plain(war)
    const u = of(war, 0, 'line')[0]!
    at(u, 500, 500, { fx: 0, fy: -1, square: true })
    only(war, u)
    give(war, 0, { to: u.name, do: 'move', at: '800,500' })
    run(war, 5, () => {
      if (u.square) expect([u.fx, u.fy]).toEqual([0, -1])
    })
  })
  test('in a whole war, hardly anybody swings back and forth', () => {
    const war = new War(3, [{ side: 0, computer: true }, { side: 1, computer: true }], 'small'), was = new Map<number, { way: number; last: number; flips: number }>()
    let seen = 0, restless = 0
    for (let i = 0; i < 8 * 60 * RATE && war.won < 0; i++) {
      command(war, 0, 1)
      command(war, 1, 1)
      war.step()
      for (const u of war.units) {
        if (u.gone || u.routing) continue
        const now = Math.atan2(u.fy, u.fx), b = was.get(u.id) ?? { way: now, last: 0, flips: 0 }, by = Math.atan2(Math.sin(now - b.way), Math.cos(now - b.way))
        if (Math.abs(by) > 0.004 && Math.abs(by) < 2.5) {
          if (b.last && Math.sign(by) !== b.last) b.flips++
          b.last = Math.sign(by)
        }
        was.set(u.id, { ...b, way: now })
      }
      // Every 12 seconds: who turned back more than twice?
      if (i % (12 * RATE) === 0) {
        for (const b of was.values()) {
          seen++
          if (b.flips > 2) restless++
        }
        was.clear()
      }
    }
    expect(seen).toBeGreaterThan(1000)
    expect(restless / seen).toBeLessThan(0.05)
  }, 60_000)
})

test('one army can\'t push the plans of another out', () => {
  const war = duel(3), [mine] = of(war, 0, 'line'), plan = { when: 'after 1000 s', do: 'halt' }
  give(war, 0, { to: mine!.name, ...plan })
  run(war, 120)
  const before = war.plans.filter(p => p.team === 0).length
  for (let i = 0; i < 20; i++) {
    give(war, 1, ...Array.from({ length: 20 }, () => ({ to: of(war, 1, 'line')[0]!.name, ...plan })))
    run(war, 20)
  }
  expect(before).toBe(1)
  expect(war.plans.filter(p => p.team === 0).length).toBe(1)
  expect(war.plans.filter(p => p.team === 1).length).toBeLessThanOrEqual(300)
})
