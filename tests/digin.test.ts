import { describe, expect, test } from 'bun:test'
import { clear } from '../app/games/digin/horde'
import { blueprint } from '../app/games/digin/helpers'
import { Dig, type Body, type Crew, type Order, type Setup } from '../app/games/digin/engine'
import { MIDDLE } from '../app/games/digin/land'
import { COS, facing, pack, SIN, TURNS, unpack } from '../app/games/digin/math'
import { ALL, keep, kept, open, person, place } from '../app/games/digin/notebook'
import { digin, validOrder, validSetup } from '../app/games/digin/room'
import { BOARDS, BULLET, C, CARDS, CREW, DEAD, DRY, FULL, G, GIFTS, GUNS, HABITS, HB, LEAVES, MAPS, N, OIL, P, PARTS, PLANK, points, purse, RATE, STAKES, T, THROWS, TRAPDOOR, W, WATER, WHO, Z } from '../app/games/digin/rules'
import { wrong } from '../app/games/digin/tunes'

const HOME = MIDDLE * W + MIDDLE, LONG = 60_000
const cell = (x: number, y: number) => (MIDDLE + y) * W + MIDDLE + x
const fresh = (more: Partial<Setup> = {}, seed = 7, people = 1, names = people) => new Dig({ bots: names - people, map: 0, hard: 1, ...more }, seed, people, names)
const run = (g: Dig, ticks: number, each?: () => void) => {
  for (let n = 0; n < ticks && g.phase !== 'over'; n++) {
    each?.()
    g.step({ orders: [] })
  }
  return g
}
/** Nobody comes by themselves, nothing is in the way, and there is plenty of everything. */
function calm(more: Partial<Setup> = {}, people = 1, seed = 7) {
  const g = fresh(more, seed, people)
  g.queue = []
  g.boss = -1
  g.night = 30
  g.stock = [999, 999, 999, 999]
  g.thing.fill(0)
  g.phase = 'day'
  g.offer = []
  return g
}
const whole = (g: Dig) => JSON.stringify(g.save())
const hale = (g: Dig) => g.crew.forEach((c) => {
  c.hp = c.max
  c.down = false
})
/** A few of them around the lamp, who can take something */
function guests(g: Dig, kind = 'villager', many = 12, near = 2.5, hp = 200): Body[] {
  return Array.from({ length: many }, (_, n) => {
    const turn = Math.floor(n * TURNS / many), z = g.spawn(Z[kind]!, MIDDLE + 0.5 + COS[turn]! * (near + n % 3), MIDDLE + 2 + SIN[turn]! * (near + n % 3), 0)
    z.hp = z.max = hp
    return z
  })
}
const sound = (g: Dig) => {
  for (const z of [...g.dead, ...g.crew]) if (!(z.x >= 0 && z.x < W && z.y >= 0 && z.y < W && Number.isFinite(z.hp))) throw new Error(`lost at ${z.x}, ${z.y} with ${z.hp}`)
  for (const n of g.stock) if (!(n >= 0)) throw new Error(`stock ${g.stock}`)
}

describe('in step', () => {
  test('the engine uses no maths that browsers round differently', async () => {
    for (const file of ['engine', 'arms', 'horde', 'helpers', 'flow', 'land', 'math', 'rules', 'room']) {
      const text = (await Bun.file(`app/games/digin/${file}.ts`).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').replace(/'[^'\n]*'/g, '')
      expect([file, text.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|hypot|pow|exp|log\w*|cbrt)|\*\*|Date\.|performance\./g)]).toEqual([file, null])
    }
  })

  test('64 directions go once around', () => {
    for (let n = 0; n < TURNS; n++) {
      expect(COS[n]).toBeCloseTo(Math.cos(n * Math.PI / 32), 12)
      expect(SIN[n]).toBeCloseTo(Math.sin(n * Math.PI / 32), 12)
      expect(facing(COS[n]!, SIN[n]!)).toBe(n)
    }
    const list = Uint16Array.from({ length: 300 }, (_, i) => i % 40 < 30 ? 65535 : i), back = new Uint16Array(300)
    unpack(pack(list), back)
    expect(back).toEqual(list)
  })

  for (const [map, { name }] of MAPS.entries()) test(`${name}: a newcomer gets the same night, the computers hold out, and everybody can reach the lamp`, () => {
    for (let seed = 1; seed < 7; seed++) {
      const g = fresh({ map }, seed * 991)
      expect(g.graves.length).toBe(MAPS[map]!.graves)
      for (const grave of g.graves) {
        const way = g.trail(grave), end = way.at(-1) ?? -1
        expect([seed, Math.abs(end % W - MIDDLE) < 4 && Math.abs(Math.floor(end / W) - MIDDLE) < 4]).toEqual([seed, true])
      }
    }
    const g = fresh({ map, open: true }, 77 + map, 0, 4)
    let late: Dig | undefined
    for (let n = 0; n < 9000 && g.night < 4; n++) {
      if (n % 1499 === 700) {
        // Somebody comes in, and somebody else leaves again.
        if (late) expect(whole(late)).toBe(whole(g))
        late = new Dig(g.setup, 1, 0, 4, JSON.parse(whole(g)))
      }
      const beat = { orders: n % 1499 > 900 ? [[1, { m: [n % 65, 0, 0] }], [1, { b: [P.ditch!, 0, cell(7, n % 7)] }]] as [number, Order][] : [], hands: n % 1499 === 800 ? [[1, false]] as [number, boolean][] : n % 1499 === 1200 ? [[1, true]] as [number, boolean][] : undefined }
      g.step(beat)
      late?.step(beat)
      sound(g)
    }
    expect(whole(late!)).toBe(whole(g))
    expect(g.lost).toBe(false)
    expect(g.night).toBe(4)
  }, LONG)

  test('whatever anybody sends, the night goes on', () => {
    const g = fresh({}, 5, 3, 4), next = ((s: number) => (n: number) => (s = s * 48271 % 2147483647) % n)(99)
    for (let n = 0; n < 6000; n++) {
      if (n % 400 === 0) g.stock = [60, 60, 60, 60]
      if (n === 1500) g.night = 30
      if (n % 50 === 0) hale(g)
      const near = () => cell(next(25) - 12, next(25) - 12), orders: Order[] = [
        { m: [next(65), next(65), next(256)] }, { b: [1 + next(PARTS.length - 1), next(64), near(), near(), near()] }, { x: [near(), next(N)] },
        { t: [next(THROWS.length), MIDDLE + next(20) - 10, MIDDLE + next(20) - 10] }, { c: next(3) }, { r: next(3) - 1 }, { w: next(CREW.length) }, { h: next(4) === 0 }
      ]
      const order = orders[next(orders.length)]!
      expect(validOrder(order)).toBe(true)
      g.step({ orders: [[next(4), order]] })
      sound(g)
    }
    expect(g.tick).toBe(6000)
  }, LONG)
})

describe('the room', () => {
  test('only takes orders that mean something', () => {
    for (const good of [{ m: [0, 64, 255] }, { b: [1, 0, 50] }, { x: [1] }, { t: [0, 1.5, 95.9] }, { c: 2 }, { r: -1 }, { w: 9 }, { h: false }]) expect([good, validOrder(good)]).toEqual([good, true])
    for (const bad of [null, 1, {}, [], { m: [65, 0, 0] }, { m: [0, 0] }, { m: [0.5, 0, 0] }, { b: [1, 0] }, { b: [0, 0, 5] }, { b: [PARTS.length, 0, 5] }, { b: [1, 0, ...Array(41).fill(5)] }, { b: [1, 0, N] }, { x: [] }, { x: [-1] }, { t: [0, 96, 0] }, { t: [0, NaN, 0] }, { t: [THROWS.length, 1, 1] }, { c: 3 }, { r: 2 }, { w: CREW.length }, { h: 1 }, { c: 1, r: 1 }, { z: 1 }]) expect([bad, validOrder(bad)]).toEqual([bad, false])
    expect(validSetup({ bots: 3, map: 6, hard: 2, open: true, more: 1 })).toEqual({ bots: 3, map: 6, hard: 2 })
    for (const bad of [null, {}, { bots: 4, map: 0, hard: 0 }, { bots: 0, map: 7, hard: 0 }, { bots: 0, map: 0, hard: 3 }]) expect(validSetup(bad)).toBeNull()
    for (let turn = 0; turn < 5; turn++) expect(validSetup(digin.open!(turn).setup)).not.toBeNull()
  })

  test('among strangers the day ends by itself, and nobody takes down what somebody else built', () => {
    const day = (open: boolean) => {
      const g = calm({ open }, 2)
      g.place(cell(4, 0), P.fence!, 0, 0)
      g.step({ orders: [[1, { x: [cell(4, 0)] }]] })
      return [g.kind[cell(4, 0)] === P.fence, run(g, RATE * 90).night === 31 || g.phase === 'night']
    }
    expect(day(true)).toEqual([true, true])
    // With friends it lasts until everybody is ready.
    expect(day(false)).toEqual([false, false])
  })
})

describe('what you build', () => {
  test('everything can be built by standing next to it', () => {
    const into: Record<string, number> = { stakes: STAKES, boards: BOARDS, oil: OIL, plank: PLANK, trapdoor: TRAPDOOR }
    for (const [part, it] of PARTS.entries()) {
      if (!part) continue
      const g = calm(), at = cell(4, 3)
      if (it.needs) g.place(cell(-3, -3), P[it.needs]!, 0, 0)
      if (it.hole) g.dig(at)
      g.crew[0]!.x = MIDDLE + 2.5
      g.crew[0]!.y = MIDDLE + 3.5
      expect([it.id, g.refusal(at, part)]).toEqual([it.id, undefined])
      const had = [...g.stock]
      g.step({ orders: [[0, { b: [part, 0, at] }]] })
      it.cost.forEach((n, i) => expect([it.id, had[i]! - g.stock[i]!]).toEqual([it.id, n]))
      run(g, 150)
      const stands = it.id === 'ditch' ? g.hole[at] === DRY : it.id === 'fill' ? !g.hole[at] : it.id === 'roof' ? g.roof[at] : it.id === 'floor' ? g.paved[at] : it.hole ? g.hole[at] === into[it.id] : g.kind[at] === part
      expect([it.id, !!stands]).toEqual([it.id, true])
      // Calling off a plan gives everything back, and taking something down gives half.
      const other = calm()
      if (it.needs) other.place(cell(-3, -3), P[it.needs]!, 0, 0)
      if (it.hole) other.dig(at)
      other.crew[0]!.x = MIDDLE - 9
      other.step({ orders: [[0, { b: [part, 0, at] }]] })
      other.step({ orders: [[0, { x: [at] }]] })
      expect([it.id, other.stock]).toEqual([it.id, [999, 999, 999, 999]])
    }
  })

  test('the game says why something can’t stand there', () => {
    const g = calm()
    g.ground[cell(3, 3)] = 1
    g.thing[cell(3, 4)] = 1
    const why = (x: number, y: number, part: string) => g.refusal(cell(x, y), P[part]!)
    expect(why(30, 0, 'fence')).toStartWith('Too dark')
    expect(why(3, 3, 'ditch')).toStartWith('Stone')
    expect(why(3, 4, 'fence')).toBeUndefined()
    expect(why(3, 2, 'stakes')).toStartWith('This goes into a ditch')
    expect(why(3, 2, 'brick')).toBe('You need a kiln first.')
    expect(why(0, 0, 'fence')).toStartWith('Something stands here')
    g.night = 1
    expect(why(3, 2, 'mortar')).toBe('From night 9.')
  })

  test('every turret does its work, and only with what it needs', () => {
    const tried = (id: string, more: (g: Dig, at: number) => void = () => {}) => {
      const g = calm(), at = cell(3, 0)
      g.place(at, P[id]!, 0, 0)
      more(g, at)
      g.phase = 'night'
      const c = g.crew[0]!, them = guests(g, id === 'net' ? 'bird' : 'villager', 12, id === 'mortar' || id === 'catapult' ? 7 : 3, 400)
      g.light()
      let marked = false
      run(g, 120, () => {
        hale(g)
        c.hold = true
        c.x = MIDDLE + (id === 'crank' && !more.length ? 4.2 : -4.5)
        c.y = MIDDLE + 0.5
        marked ||= them.some(z => z.mark > 0)
      })
      return { harm: them.reduce((sum, z) => sum + 400 - z.hp, 0), wet: them.some(z => z.wet > 0), marked }
    }
    const store = (g: Dig) => g.remove(HOME + 2), power = (g: Dig) => g.place(cell(3, 3), P.power!, 0, 0)
    for (const id of ['nest', 'mortar']) {
      expect([id, tried(id).harm > 0]).toEqual([id, true])
      expect([id, tried(id, g => store(g)).harm]).toEqual([id, 0])
    }
    expect(tried('crank').harm).toBeGreaterThan(0)
    expect(tried('crank', (_g, _at) => {}).harm).toBe(0)
    expect(tried('hosegun').wet).toBe(true)
    expect(tried('coil', power).harm).toBeGreaterThan(0)
    expect(tried('coil').harm).toBe(0)
    expect(tried('search', power).marked).toBe(true)
    expect(tried('search').marked).toBe(false)
    expect(tried('flame').harm).toBeGreaterThan(0)
    expect(tried('flame', g => void (g.stock[3] = 0)).harm).toBe(0)
    expect(tried('net').harm).toBeGreaterThan(0)
    expect(tried('catapult', g => void (g.bodies[cell(5, 1)] = 5)).harm).toBeGreaterThan(0)
    expect(tried('catapult').harm).toBe(0)
  })

  test('every trap catches somebody', () => {
    for (const id of ['rake', 'cans', 'jaws', 'spring', 'log', 'mine', 'wire', 'hot']) {
      const g = calm(), at = cell(5, 3)
      g.place(at, P[id]!, 0, 0)
      if (id === 'hot') g.place(cell(5, 0), P.power!, 0, 0)
      g.phase = 'night'
      const them = Array.from({ length: 9 }, (_, n) => g.spawn(id === 'jaws' ? Z.butcher! : Z.villager!, at % W + (id === 'log' ? 1.5 + n * 0.9 : 0.5), Math.floor(at / W) + 0.5, 0))
      for (const z of them) z.hp = z.max = 500
      let caught = false
      run(g, 60, () => {
        hale(g)
        g.crew[0]!.hold = true
        g.crew[0]!.x = MIDDLE - 8
        caught ||= them.some(z => z.stun > 0 || z.mark > 0 || z.hp < 500)
      })
      expect([id, caught]).toEqual([id, true])
    }
  })

  test('a pump fills a ditch, a generator puts current in it, and oil burns from end to end', () => {
    const g = calm()
    for (let n = -5; n <= 5; n++) g.dig(cell(n, 5))
    g.place(cell(0, 4), P.pump!, 0, 0)
    g.place(cell(4, 4), P.power!, 0, 0)
    g.offer = []
    run(g, 200)
    expect(g.hole[cell(-5, 5)]).toBe(WATER)
    g.phase = 'night'
    const z = guests(g, 'villager', 1)[0]!
    run(g, 20, () => {
      z.x = MIDDLE - 2
      z.y = MIDDLE + 5.5
      hale(g)
    })
    expect(g.live[cell(-5, 5)]).toBe(1)
    const oil = calm()
    for (let n = -5; n <= 5; n++) oil.hole[cell(n, 5)] = OIL
    oil.ignite(cell(-5, 5), 110)
    let far = false
    run(oil, 200, () => void (far ||= oil.fire[cell(5, 5)]! > 0))
    expect(far).toBe(true)
    expect(oil.hole[cell(5, 5)]).toBe(DRY)
  })

  test('they take the way that you leave open', () => {
    const g = calm()
    for (let n = -6; n <= 6; n++) for (const i of [cell(n, 6), cell(n, -6), cell(6, n), cell(-6, n)]) if (i !== cell(0, 6)) {
      g.place(i, P.brick!, 0, 0)
    }
    for (const grave of g.graves) expect(g.trail(grave)).toContain(cell(0, 6))
  })

  test('seven bodies fill a ditch, and then it holds nobody', () => {
    const g = calm(), at = cell(5, 0)
    g.dig(at)
    const walks = (bodies: number) => {
      g.bodies[at] = bodies
      const z = g.spawn(Z.villager!, MIDDLE + 6.4, MIDDLE + 0.5, 0)
      let stuck = false
      g.phase = 'night'
      run(g, 30, () => {
        hale(g)
        g.crew[0]!.hold = true
        g.crew[0]!.x = MIDDLE - 3
        g.crew[0]!.y = MIDDLE + 0.5
        stuck ||= z.stuck > 0
      })
      z.hp = 0
      return stuck
    }
    expect(walks(0)).toBe(true)
    expect(walks(FULL)).toBe(false)
  })

  test('two hatches are one tunnel', () => {
    const g = calm(), c = g.crew[0]!
    g.place(cell(4, 0), P.hatch!, 0, 0)
    g.place(cell(20, 0), P.hatch!, 0, 0)
    c.x = MIDDLE + 4.5
    c.y = MIDDLE + 0.5
    run(g, 120)
    expect(Math.floor(c.x)).toBe(MIDDLE + 20)
    expect(c.under).toBe(-1)
  })

  test('the computer’s ditch is a ring with one way in', () => {
    const g = fresh(), cells = new Set(blueprint(g).filter(([part]) => part === 'ditch').map(([, x, y]) => `${x} ${y}`))
    for (let n = -6; n <= 6; n++) for (const [x, y] of [[n, -6], [6, n], [-6, n]] as const) expect(cells.has(`${x} ${y}`)).toBe(true)
    expect([-2, -1, 0, 1, 2].map(x => cells.has(`${x} 6`))).toEqual([true, false, false, false, true])
    expect(blueprint(g).every(([part]) => P[part])).toBe(true)
  })
})

describe('guns', () => {
  /** What a gun does in six seconds: to a weak crowd, to a tough one, to somebody far away, or to those behind you */
  const SCENES = ['weak', 'many', 'far', 'behind'] as const
  function shoot(k: number, more: { side?: number; gold?: boolean; gift?: number; rank?: number }, scene: typeof SCENES[number]) {
    const g = calm({}, 2), c = g.crew[0]!, gun = g.gun(k), hp = { weak: 5, many: 400, far: 400, behind: 400 }[scene]
    g.phase = 'night'
    Object.assign(gun, more, { ammo: 999 })
    c.guns = [gun]
    gun.felled = 7
    g.crew[1]!.guns = []
    g.crew[1]!.x = MIDDLE - 9
    for (const [x, y] of scene === 'many' ? [[3, 2], [4, 4], [-4, 3]] as const : scene === 'far' ? [[5, 2]] as const : []) {
      g.place(cell(x, y), P.brick!, 0, 0)
      g.hp[cell(x, y)] = 100
    }
    g.place(cell(-3, -2), P.nest!, 32, 0)
    const them = guests(g, 'villager', scene === 'far' ? 1 : 24, 2.5, hp)
    // Just too far, unless the gun reaches further than it used to
    if (scene === 'far') them[0]!.x = MIDDLE + Math.max(13, GUNS[k]!.reach + 2.5)
    if (scene === 'behind') for (const z of them) z.x = Math.min(z.x, MIDDLE - 1)
    for (const z of them) z.wet = z.id % 2 * 400
    run(g, RATE * 6, () => {
      hale(g)
      c.x = MIDDLE + 0.5
      c.y = MIDDLE + 2.5
      c.aim = 1
    })
    sound(g)
    return { harm: them.reduce((sum, z) => sum + hp - Math.max(0, z.hp), 0), said: whole(g).replace(/"guns":\[.*?\],"habits"/g, '') }
  }
  test('each of them hurts, and every rank hurts more', () => {
    for (const [k, { id, every }] of GUNS.entries()) {
      const one = shoot(k, {}, 'many').harm, five = shoot(k, { rank: 5 }, 'many').harm
      expect([id, one > 0]).toEqual([id, true])
      if (every < 60) expect([id, five > one]).toEqual([id, true])
    }
  })
  test('both sides, the gold and every gift change what happens', () => {
    const same: string[] = []
    for (const [k, { id }] of GUNS.entries()) {
      const plain: Record<string, string> = {}, changes = (name: string, more: Parameters<typeof shoot>[1]) => {
        if (SCENES.every(scene => shoot(k, { rank: 3, ...more }, scene).said === (plain[scene] ??= shoot(k, { rank: 3 }, scene).said))) same.push(`${id} ${name}`)
      }
      changes('left', { side: 0 })
      changes('right', { side: 1 })
      // The Last Word only speaks when you fall.
      if (id !== 'handgun') changes('gold', { gold: true })
      for (const [gift, { id }] of GIFTS.entries()) changes(id, { gift })
    }
    expect(same).toEqual([])
  }, LONG)
  test('they shoot by themselves, at whoever is closest in front', () => {
    const g = calm(), c = g.crew[0]!
    g.phase = 'night'
    const [left, right] = [-4, 4].map(x => g.spawn(Z.butcher!, c.x + x, c.y, 0)) as [Body, Body]
    c.aim = 1
    run(g, 20)
    expect(right.hp).toBeLessThan(right.max)
    expect(left.hp).toBe(left.max)
    // Without a direction to aim at it takes anybody.
    c.aim = 0
    right.hp = 0
    run(g, 20)
    expect(left.hp).toBeLessThan(left.max)
    const was = left.hp
    c.hold = true
    run(g, 20)
    expect(left.hp).toBe(was)
  })
  test('a brick wall stops a bullet, a fence does not', () => {
    const g = calm()
    g.place(cell(4, 1), P.fence!, 0, 0)
    g.place(cell(4, 3), P.brick!, 0, 0)
    const see = (y: number) => clear(g, MIDDLE + 0.5, MIDDLE + y + 0.5, MIDDLE + 7.5, MIDDLE + y + 0.5)
    expect([see(1), see(3)]).toEqual([true, false])
  })
  test('guns fill by themselves near the store, and only there', () => {
    const g = calm(), c = g.crew[0]!, gun = g.gun(G.shotgun!)
    gun.ammo = 0
    c.guns.push(gun)
    run(g, 200)
    expect(gun.ammo).toBeGreaterThan(20)
    gun.ammo = 0
    c.x = MIDDLE + 20
    run(g, 200)
    expect(gun.ammo).toBe(0)
  })
  test('everything you throw does something', () => {
    for (const [what, { id, reach }] of THROWS.entries()) {
      const g = calm(), c = g.crew[0]!
      g.phase = 'night'
      c.hold = true
      const x = MIDDLE + 1.5 + reach - 0.5, y = MIDDLE + 2, them = Array.from({ length: 6 }, (_, n) => g.spawn(Z.butcher!, x + n * 0.3 - 0.7, y, 0))
      const before = JSON.stringify([g.fire, g.hole, g.zones])
      g.step({ orders: [[0, { t: [what, x, y] }]] })
      run(g, 25, () => hale(g))
      expect([id, before !== JSON.stringify([g.fire, g.hole, g.zones]) || them.some(z => z.glue || z.stun || z.hp < z.max)]).toEqual([id, true])
      expect([id, g.counts[`threw:${id}`]]).toEqual([id, 1])
    }
  })
})

describe('the dead', () => {
  test('every kind comes for you, and none of them gets lost', () => {
    for (const [k, { id, bite }] of DEAD.entries()) {
      const g = calm({}, 2, 11 + k)
      g.phase = 'night'
      for (let n = -6; n <= 6; n++) g.dig(cell(n, 7))
      for (const i of [cell(3, 3), cell(4, 3), cell(5, 3)]) g.place(i, P.fence!, 0, 0)
      g.bodies[cell(9, 5)] = 3
      const z = g.spawn(k, MIDDLE + 9.5, MIDDLE + 5.5, 0)
      z.hp = z.max = 99999
      let hurt = 0
      run(g, RATE * 45, () => {
        for (const c of g.crew) {
          hurt += c.max - c.hp
          c.hold = true
        }
        hale(g)
        sound(g)
      })
      if (bite && id !== 'friend' && id !== 'taxman') expect([id, hurt > 0]).toEqual([id, true])
    }
  }, LONG)

  test('what makes each of them special', () => {
    const scene = (kind: string, act: (g: Dig, z: Body, c: Crew) => void, ticks: number, each?: (g: Dig, z: Body, c: Crew) => void) => {
      const g = calm({}, 2), c = g.crew[0]!, z = g.spawn(Z[kind]!, MIDDLE + 5.5, MIDDLE + 2.5, 0)
      g.phase = 'night'
      act(g, z, c)
      run(g, ticks, () => {
        hale(g)
        for (const o of g.crew) o.hold = true
        each?.(g, z, c)
      })
      return { g, z, c }
    }
    // Bullets from the front do a third to a butcher.
    const g = calm(), front = g.spawn(Z.butcher!, MIDDLE + 5, MIDDLE, 0)
    front.way = -1
    g.hurt(front, 30, 0, BULLET)
    expect(front.max - front.hp).toBeCloseTo(10.2)
    front.way = 1
    g.hurt(front, 30, 0, BULLET)
    expect(front.max - front.hp).toBeCloseTo(40.2)
    expect(scene('lamplighter', () => {}, 120).g.load[HOME]).toBeLessThan(0)
    expect(scene('taxman', () => {}, 200).g.stock[1]).toBeLessThan(999)
    expect(scene('carpenter', g => [-1, 0, 1, 2, 3, 4, 5, 6].forEach(y => g.dig(cell(4, y))), 90).g.bridge.some(Boolean)).toBe(true)
    expect(scene('nurse', g => [2, 3, 4, 5].forEach(x => (g.bodies[cell(x, 3)] = 2)), 60).g.dead.length).toBeGreaterThan(1)
    expect(scene('pigeons', () => {}, 90).g.dead.some(({ k }) => k === Z.bird)).toBe(true)
    expect(scene('undertaker', (g, z) => void g.hurt(z, 99999, 0, BULLET), 1).g.dead.filter(({ k }) => k === Z.villager).length).toBe(6)
    const pair = scene('pair', (g, z) => void g.hurt(z, 200, 0, BULLET), RATE * 4)
    expect(pair.z.hp).toBeGreaterThan(20)
    const mover = scene('gravedigger', g => [0, 1, 2, 3, 4].forEach(y => g.place(cell(4, y), P.brick!, 0, 0)), RATE * 6)
    expect([mover.z.under, mover.z.x < MIDDLE + 5]).toEqual([0, true])
    let bride = 0
    scene('bride', g => void guests(g, 'villager', 4, 6), 60, g => void (bride = Math.max(bride, ...g.dead.map(({ rage }) => rage))))
    expect(bride).toBeGreaterThan(0)
  })

  test('every night is a little worse, and the new ones always come', () => {
    for (let night = 2; night < 40; night++) expect(points(night, 1, 1)).toBeGreaterThan(points(night - 1, 1, 1))
    for (const [k, { id, from }] of DEAD.entries()) if (from < 99) {
      const g = fresh()
      g.night = from
      g.muster()
      expect([id, g.queue.includes(k)]).toEqual([id, true])
      if (from > 1) {
        g.night = from - 1
        g.muster()
        expect([id, g.queue.includes(k)]).toEqual([id, false])
      }
    }
    const g = fresh(), led = [5, 10, 15, 20, 25, 30, 35].map((night) => {
      g.night = night
      g.muster()
      return g.boss
    })
    expect(new Set(led).size).toBe(7)
  })
})

describe('people', () => {
  test('everybody brings what they promise', () => {
    for (const [who, { id, hp, gun }] of CREW.entries()) {
      const g = fresh()
      g.step({ orders: [[0, { w: who }]] })
      const c = g.crew[0]!
      expect([id, c.who, c.max]).toEqual([id, who, hp])
      if (gun) expect(c.guns.map(({ k }) => k)).toContain(G[gun]!)
      // Once is enough.
      if (who) expect(g.step({ orders: [[0, { w: (who + 1) % CREW.length }]] }) ?? c.who).toBe(who)
    }
    expect(WHO.watchman).toBe(0)
  })

  test('every habit changes something, on each of its steps', () => {
    const play = (habit?: number, rank = 0) => {
      const g = calm({}, 2, 3), [c, o] = g.crew as [Crew, Crew]
      if (habit !== undefined) c.habits[habit] = rank
      c.guns.push(g.gun(G.rifle!))
      for (let n = -4; n <= 4; n++) g.dig(cell(n, 6))
      g.thing[cell(2, 2)] = 1
      g.left[cell(2, 2)] = 5
      g.bodies[cell(1, 5)] = 4
      for (const x of [-4, -3, 4]) g.place(cell(x, 2), P.fence!, 0, 0)
      g.place(cell(-1, 4), P.gate!, 0, 0)
      c.x = MIDDLE + 1.5
      c.y = MIDDLE + 3.5
      o.hold = true
      o.x = MIDDLE - 1
      // By day: gather, bury, dig, build
      g.step({ orders: [[0, { b: [P.ditch!, 0, cell(3, 4), cell(2, 5)] }], [0, { b: [P.fence!, 0, cell(1, 1), cell(5, 2)] }]] })
      const then: string[] = [], look = (ticks: number, each?: () => void) => {
        for (let n = 0; n < ticks; n += 20) {
          run(g, 20, each)
          then.push(whole(g))
        }
      }
      look(260)
      g.stock = [5, 5, 5, 5]
      g.phase = 'night'
      g.since = 0
      g.dark = 9999
      // What fell in the dark, near and far, and a pile of planks
      g.teeth.push([c.x + 5, c.y, 1, 0, 1], [c.x + 10, c.y, 1, 0, 1])
      for (let n = 0; n < 12; n++) g.good(c.x + 2, c.y, 1, 1)
      for (let n = 0; n < 4; n++) g.spawn(Z.butcher!, c.x + 9 + n * 0.7, c.y - 1, 0)
      look(60)
      g.since = 0
      const them = guests(g, 'villager', 14, 3, 90)
      for (const z of them) z.wet = z.id % 2 * 300
      const fence = cell(4, 2), gate = cell(-1, 4)
      look(RATE * 8, () => {
        // In trouble, but never down
        c.max = 900
        c.hp = Math.max(c.hp, 250)
        // Some running, some standing, and a friend to lift
        c.walk = g.since > 70 && g.tick % 90 < 40 ? 1 + Math.floor(g.tick / 20) % 4 * 16 : 0
        if (g.since === 20) Object.assign(o, { down: true, hp: 0, x: c.x + 0.5, y: c.y })
        if (g.since === 5) for (const i of [fence, gate]) {
          g.hp[i] = 50
          g.batter(i, 30)
        }
        if (g.since === 10) g.batter(fence, 99)
        if (g.since === 60) g.fire[g.at(c.x, c.y)] = 40
        if (g.since === 62) {
          const near = them.filter(z => z.hp > 0).sort((a, b) => Math.abs(a.x - c.x) + Math.abs(a.y - c.y) - Math.abs(b.x - c.x) - Math.abs(b.y - c.y))[0]
          g.step({ orders: [[0, { t: [T.petrol!, near?.x ?? c.x + 2, near?.y ?? c.y] }]] })
        }
      })
      return then.join().replace(/"habits":\[[^\]]*\]/g, '')
    }
    const same: string[] = []
    for (const [h, { id }] of HABITS.entries()) {
      let before = play()
      for (let rank = 1; rank < 4; rank++) {
        const now = play(h, rank)
        if (now === before) same.push(`${id} ${rank}`)
        before = now
      }
    }
    expect(same).toEqual([])
  }, LONG)

  test('somebody who is down gets up with help; alone the dog does it once', () => {
    const two = calm({}, 2), [c, o] = two.crew as [Crew, Crew]
    two.harm(c, 999, 0)
    o.x = c.x + 1
    o.y = c.y
    run(two, RATE * 4)
    expect([c.down, two.counts.lifted]).toEqual([false, 1])
    const one = calm(), me = one.crew[0]!
    one.harm(me, 999, 0)
    run(one, RATE * 8)
    expect([me.down, one.phase]).toEqual([false, 'day'])
    one.harm(me, 999, 0)
    run(one, 3)
    expect([one.phase, one.lost]).toEqual(['over', true])
  })

  test('whoever is left out there loses a gun, and it comes back with somebody', () => {
    const g = calm({}, 2), c = g.crew[0]!, gun = g.gun(G.tommy!)
    Object.assign(gun, { rank: 4, side: 1, gift: 3 })
    c.guns.push(gun)
    g.phase = 'night'
    c.x = MIDDLE + 20
    g.harm(c, 999, 0)
    g.dawn()
    expect([c.down, c.guns.some(({ k }) => k === G.tommy), g.friends.length]).toEqual([false, false, 1])
    for (const o of g.crew) o.ready = 0
    g.step({ orders: [] })
    const friend = g.dead.find(({ k }) => k === Z.friend)!
    g.hurt(friend, 99999, 0, BULLET)
    expect(c.guns.find(({ k }) => k === G.tommy)).toMatchObject({ rank: 4, side: 1, gift: 3 })
  })

  test('a card is always three choices that make sense, until nothing is left to learn', () => {
    const g = fresh(), c = g.crew[0]!
    for (const [k] of GUNS.entries()) g.place(cell(-6 + k % 8 * 2, -6 + Math.floor(k / 8) * 3), P[GUNS[k]!.built]!, 0, 0)
    for (let n = 0; n < 200; n++) {
      g.deal(c)
      const hand = c.cards[0]!
      expect(hand.length).toBe(3)
      expect(new Set(hand.map(card => card.join())).size).toBeGreaterThan(1)
      g.choose(c, n % 3)
      for (const gun of c.guns) if (gun.rank === 5 && gun.gift < 0) gun.gift = n % 7
      expect(c.guns.length).toBeLessThanOrEqual(5)
      expect(c.guns.every(({ rank }) => rank <= 5) && c.habits.every(rank => rank <= 3)).toBe(true)
    }
    expect(c.habits.filter(Boolean).length).toBe(6)
    expect(c.guns.every(({ gold }) => gold)).toBe(true)
  })
})

describe('from dusk to the Landlord', () => {
  test('every night card does something', () => {
    const play = (card: number) => {
      const g = calm({}, 1, 21)
      g.night = 7
      g.muster()
      for (let n = -6; n <= 6; n++) g.dig(cell(n, 6))
      g.card = card
      ;(g as unknown as { dusk: () => void }).dusk()
      guests(g, 'villager', 8, 5, 60)
      g.queue = g.queue.slice(0, 40)
      g.crew[0]!.guns.push(g.gun(G.rifle!))
      run(g, RATE * 30, () => hale(g))
      for (const z of g.dead) z.hp = 0
      g.queue = []
      g.tooth(MIDDLE + 15, MIDDLE, 1)
      if (g.phase === 'night') g.dawn()
      return whole(g).replace(/"card":-?\d+/, '').replace(/"card:\w+":\d+,?/, '')
    }
    const plain = play(-1)
    for (const [card, { id }] of CARDS.entries()) expect([id, play(card) === plain]).toEqual([id, false])
    expect(C.moon).toBe(0)
  }, LONG)

  test('dynamite closes a grave only while somebody stays; the last one wakes the Landlord, and he is the end of it', () => {
    const g = calm(), c = g.crew[0]!
    g.night = 8
    g.muster()
    const stand = (x: number, y: number) => {
      c.x = x
      c.y = y
      hale(g)
      for (const z of g.dead) if (z.k !== Z.landlord) z.hp = 0
    }
    const light = (n: number) => {
      const grave = g.graves[n]!
      stand(grave.x + 3, grave.y)
      c.cool = 0
      g.step({ orders: [[0, { t: [T.dynamite!, grave.x + 0.5, grave.y + 0.5] }]] })
      run(g, 12, () => stand(grave.x + 3, grave.y))
      expect(grave.charge).toBeGreaterThan(0)
      return grave
    }
    const first = light(0)
    run(g, RATE * 25, () => stand(MIDDLE, MIDDLE + 2))
    expect([first.open, first.charge]).toEqual([true, 0])
    for (const [n] of g.graves.entries()) {
      const grave = light(n)
      run(g, RATE * 21, () => grave.open && stand(grave.x + 3, grave.y))
      expect(grave.open).toBe(false)
    }
    expect([g.closed, g.last, g.phase]).toEqual([5, true, 'night'])
    const boss = g.dead.find(({ k }) => k === Z.landlord)!
    run(g, RATE * 20, () => hale(g))
    sound(g)
    g.hurt(boss, 1e6, 0, BULLET)
    expect(g.won).toBe(true)
    run(g, RATE * 10)
    // Whoever likes it here can stay.
    expect([g.phase, g.lost, g.graves.some(({ open }) => open)]).toEqual(['day', false, true])
  })

  test('who does nothing at all doesn’t last', () => {
    for (const seed of [1, 2, 3]) {
      const g = fresh({}, seed * 77)
      for (let n = 0; n < 30_000 && g.phase !== 'over'; n++) g.step({ orders: g.phase === 'day' ? [[0, { r: 0 }]] : [] })
      expect([seed, g.lost, g.night < 6]).toEqual([seed, true, true])
    }
  }, LONG)
})

describe('what once went wrong', () => {
  const lamps = (g: Dig) => g.things.filter(t => g.kind[t] === P.lamp)

  test('when the last lamp is gone, one of the crew can put a new one down and hand in what they carry', () => {
    const g = calm(), c = g.crew[0]!
    for (const t of lamps(g)) g.remove(t)
    expect([g.darkness(), g.lit.some(Boolean)]).toEqual([true, false])
    c.load[0] = 5
    const before = g.stock[0]!
    g.step({ orders: [] })
    expect([c.load[0], g.stock[0]! - before]).toEqual([0, 5])
    expect(g.refusal(cell(20, 20), P.lamp!)).toBeDefined()
    expect(g.refusal(cell(2, 2), P.fence!)).toBeDefined()
    g.step({ orders: [[0, { b: [P.lamp!, 0, cell(2, 2)] }]] })
    run(g, RATE * 20, () => hale(g))
    expect([lamps(g).length, g.lit[cell(2, 2)]]).toEqual([1, 1])
  })

  test('strangers’ helpers light a lamp again by themselves', () => {
    const g = fresh({ bots: 3, open: true }, 5, 1, 4)
    for (const t of lamps(g)) g.remove(t)
    g.stock = [20, 20, 20, 20]
    run(g, RATE * 40, () => {
      hale(g)
      g.dead = []
    })
    expect(lamps(g).length).toBeGreaterThan(0)
  })

  test('a lamp that was blown out and bitten gives light again once it is mended', () => {
    const g = calm(), lamp = lamps(g)[0]!
    g.load[lamp] = -60
    g.hp[lamp] = 10
    g.light()
    expect(g.lit[lamp]).toBe(0)
    run(g, RATE * 30)
    expect([g.load[lamp], g.lit[lamp]]).toEqual([0, 1])
  })

  test('cards that wait never offer what somebody can’t take any more', () => {
    for (let seed = 1; seed < 8; seed++) {
      const g = calm({}, 1, seed), c = g.crew[0]!
      for (let n = 0; n < 60; n++) g.deal(c)
      for (let n = 0; c.cards.length; n++) {
        const [what, which, extra] = c.cards[0]![n % 3]!, was = JSON.stringify([c.guns, c.habits])
        const gun = c.guns.find(({ k }) => k === which)
        if (what === 1) expect([gun, c.guns.length < 5]).toEqual([undefined, true])
        if (what === 2) expect(gun!.rank).toBeLessThan(5)
        if (what === 3) expect(c.habits[which!]).toBe(extra! - 1)
        g.choose(c, n % 3)
        if (what! < 5) expect(JSON.stringify([c.guns, c.habits])).not.toBe(was)
      }
      // And a gun you lose takes its cards with it.
      c.guns = [g.gun(G.handgun!), g.gun(G.rifle!)]
      c.cards = [[[2, G.rifle!, 0], [2, G.handgun!, 0], [2, G.handgun!, 0]]]
      c.guns.pop()
      g.tidy(c)
      expect(c.cards[0]!.some(([what, which]) => what === 2 && which === G.rifle)).toBe(false)
    }
  })

  test('nobody outlives the Landlord, asleep or under the ground', () => {
    const g = calm(), [a, b] = guests(g, 'villager', 3)
    g.night = 8
    g.phase = 'night'
    a!.under = 50
    b!.asleep = true
    const boss = g.spawn(Z.landlord!, MIDDLE + 9, MIDDLE, 0)
    g.hurt(boss, 1e6, 0, BULLET)
    g.step({ orders: [] })
    expect([g.won, g.dead.filter(({ hp }) => hp > 0).length, g.queue.length]).toEqual([true, 0, 0])
  })

  test('only a whole save comes back, and a broken one never stops the page', () => {
    const shelf = new Map<string, string>(), before = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => void shelf.set(key, value), removeItem: (key: string) => void shelf.delete(key) } })
    try {
      const g = run(fresh({}, 3), 200), setup = { bots: 0, map: 0, hard: 1 }, state = g.save() as Record<string, unknown>
      const put = (more: object, inside: object = {}) => keep({ version: state.version as number, setup, state: { ...state, ...inside }, banked: {}, night: 1, map: 0, hard: 1, ...more })
      put({})
      expect(kept()?.night).toBe(g.night)
      for (const inside of [{ crew: undefined }, { crew: [] }, { dead: 7 }, { version: 0 }, { fields: [] }, { stock: 'lots' }, { kind: null }]) {
        put({}, inside)
        expect([inside, kept()]).toEqual([inside, undefined])
      }
      for (const more of [{ setup: null }, { setup: { bots: 9, map: 0, hard: 1 } }, { state: null }, { state: 'x' }, { version: 0 }]) {
        put(more)
        expect([more, kept()]).toEqual([more, undefined])
      }
      for (const text of ['{', '7', '[]', '{"counts":4,"best":null,"seen":"a"}']) {
        shelf.set('digin.notebook', text)
        expect(open()).toEqual({ counts: {}, best: {}, seen: [] })
      }
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: before })
    }
  })

  test('even very late nights only bring who belongs there', () => {
    for (const night of [98, 99, 120]) {
      const g = calm()
      g.night = night
      g.muster()
      expect([night, g.queue.length > 0, g.queue.some(k => DEAD[k]!.from >= 99)]).toEqual([night, true, false])
    }
  })

  test('a tooth right under your feet is yours', () => {
    const g = calm(), c = g.crew[0]!, before = g.counts.teeth ?? 0
    g.tooth(c.x, c.y, 1)
    run(g, 5)
    expect([(g.counts.teeth ?? 0) > before, g.teeth.length]).toEqual([true, 0])
  })

  test('on a night of frost the whole moat is ice until morning', () => {
    const g = calm()
    for (let n = -3; n <= 3; n++) {
      g.dig(cell(n, 8))
      g.hole[cell(n, 8)] = WATER
    }
    g.card = C.frost!
    ;(g as unknown as { dusk: () => void }).dusk()
    run(g, RATE * 40, () => {
      hale(g)
      g.queue = [Z.villager!]
    })
    expect(g.ice[cell(0, 8)]).toBeGreaterThan(0)
    g.queue = []
    g.dead = []
    g.dawn()
    expect(g.ice[cell(0, 8)]).toBe(0)
  })

  test('the other Twin repeats every shot, also of a quick gun', () => {
    const shots = (who: string) => {
      const g = calm(), c = g.crew[0]!
      g.become(c, WHO[who]!)
      c.guns = [g.gun(G.tommy!)]
      g.phase = 'night'
      const [z] = guests(g, 'villager', 1, 3, 1e6)
      run(g, RATE * 4, () => hale(g))
      return 1e6 - z!.hp
    }
    expect(shots('twins') / shots('gardener')).toBeGreaterThan(1.2)
  })

  test('helpers begin with their own health and gun', () => {
    const g = fresh({ bots: 3 }, 5, 1, 4)
    for (const c of g.crew) {
      const { hp, gun } = CREW[c.who]!
      expect([c.max, c.hp, c.guns.length]).toEqual([hp, hp, gun ? 3 : 2])
    }
  })
})

test('every bar of the music has sixteen places', () => {
  expect(wrong()).toEqual([])
})

test('the notebook knows how to open everybody and every place', () => {
  const book = { counts: {} as Record<string, number>, best: {}, seen: [] }
  expect(CREW.filter((_, i) => person(book, i)).length).toBe(3)
  expect(MAPS.filter((_, i) => place(book, i)).length).toBe(1)
  for (const [i, { unlock }] of CREW.entries()) expect([i, !unlock]).toEqual([i, person(book, i)])
  expect(new Set(ALL.map(({ id }) => id)).size).toBe(ALL.length)
  const full = { ...book, counts: Object.fromEntries(['water', 'shocked', 'teethOut', 'soup', 'closed', 'lifted', 'dawnDown', 'threw:dynamite', 'bosses', 'won'].map(id => [id, 999])), best: { field: 9 } }
  expect(CREW.every((_, i) => person(full, i)) && MAPS.every((_, i) => place(full, i))).toBe(true)
  expect(HB.static).toBe(HABITS.length - 1)
})

describe('what you need comes to where you dug in', () => {
  const at = (g: Dig, x: number, y: number) => {
    const c = g.crew[0]!
    c.x = MIDDLE + x
    c.y = MIDDLE + y
    hale(g)
  }
  /** A night with somebody at the lamp, whom nothing happens to */
  const night = (g: Dig) => {
    run(g, 200 * RATE, () => {
      if (g.phase === 'day') return
      at(g, 1.5, 2)
      // Whoever comes too close falls by itself: this is about what they leave
      for (const z of g.dead) if (Math.hypot(z.x - MIDDLE, z.y - MIDDLE) < 7) g.hurt(z, 500, 0, BULLET)
      if (g.since > g.dark + RATE * 20) for (const z of g.dead) g.hurt(z, 500, 0, BULLET)
    })
  }

  test('in the light it flies to you, in the dark it waits for the morning', () => {
    const g = calm({}, 2)
    g.phase = 'night'
    g.dark = 9999
    g.stock = [0, 0, 0, 0]
    at(g, 0, 2)
    g.crew[1]!.x = MIDDLE - 2
    g.good(MIDDLE + 8, MIDDLE, 1, 2)
    g.good(MIDDLE + 30, MIDDLE, 2, 3)
    g.tooth(MIDDLE - 30, MIDDLE, 1)
    run(g, RATE * 5, () => hale(g))
    expect([g.stock, g.teeth.length, g.goods.length]).toEqual([[0, 2, 0, 0], 1, 1])
    g.phase = 'day'
    run(g, RATE * 3)
    expect([g.stock, g.teeth.length, g.goods.length, g.counts.teethOut]).toEqual([[0, 2, 3, 0], 0, 0, 1])
  })

  test('everybody leaves something you can use, and a night leaves as much on every level', () => {
    for (const [k, { id, from }] of DEAD.entries()) if (from < 99 || k >= Z.ploughman!) expect([id, LEAVES[id]!.reduce((sum, n) => sum + n, 0) > 0.99]).toEqual([id, true])
    for (const hard of [0, 1, 2]) for (const people of [1, 4]) {
      const g = fresh({ hard }, 5, people)
      g.night = 12
      g.muster()
      g.dead = []
      for (const k of g.queue) g.leave(g.spawn(k, MIDDLE + 30, MIDDLE, 0))
      const all = g.goods.reduce((sum, good) => sum + good[2]!, 0), much = purse(12, g.heads)
      expect([hard, people, all > much - 4.1 && all <= much + 0.1]).toEqual([hard, people, true])
      // What somebody calls up for ever is worth nothing.
      g.goods = []
      for (let n = 0; n < 50; n++) g.leave(g.call(Z.butcher!, MIDDLE, MIDDLE))
      expect(g.goods.length).toBe(0)
    }
  })

  test('on every place, who has nothing left and never leaves the lamp can build again after one night', () => {
    for (const map of MAPS.keys()) {
      const g = fresh({ map }, 11 + map)
      g.stock = [0, 0, 0, 0]
      night(g)
      run(g, RATE * 6)
      expect([map, g.night, g.phase, g.afford([0, 12, 8, 3])]).toEqual([map, 2, 'day', true])
      expect([map, g.goods.length, g.teeth.length]).toEqual([map, 0, 0])
    }
  }, LONG)

  test('crates come down in the light, where you can walk', () => {
    for (const map of MAPS.keys()) for (const seed of [1, 2, 3]) {
      const g = fresh({ map }, seed)
      g.dead = []
      g.dawn()
      expect(g.crates.length).toBe(1)
      for (const box of g.crates) expect([map, g.lit[g.at(box.x, box.y)], g.free(g.at(box.x, box.y))]).toEqual([map, 1, true])
    }
  })

  test('a crate that somebody builds over is not lost', () => {
    const g = calm(), before = g.stock[2]!
    g.crates = [{ x: MIDDLE + 5.5, y: MIDDLE + 0.5, what: 0 }]
    at(g, -3, 2)
    run(g, 20)
    expect(g.crates.length).toBe(1)
    g.place(cell(5, 0), P.fence!, 0, 0)
    run(g, 2)
    expect([g.crates.length, g.stock[2]! > before]).toEqual([0, true])
  })

  test('a plan over a tree takes the tree away first', () => {
    const g = calm(), i = cell(3, 3)
    g.thing[i] = 1
    g.left[i] = 2
    at(g, 2, 2.5)
    g.step({ orders: [[0, { b: [P.fence!, 0, i] }]] })
    run(g, RATE * 8)
    expect([g.thing[i], g.kind[i], g.stock[1]]).toEqual([0, P.fence!, 999 - 1 + 2])
  })

  test('the Organist comes to you once the others are gone', () => {
    const g = calm(), z = g.spawn(Z.organist!, MIDDLE + 20, MIDDLE, 0), away = () => Math.hypot(z.x - g.crew[0]!.x, z.y - g.crew[0]!.y)
    g.phase = 'night'
    g.dark = 1
    const hold = () => {
      at(g, 1.5, 2)
      g.crew[0]!.hold = true
      z.hp = z.max
      for (const o of g.dead) if (o.poor) o.hp = 0
    }
    g.queue = [0]
    run(g, RATE * 25, () => {
      hold()
      g.owed = 0
      g.queue = [0]
    })
    expect(away()).toBeGreaterThan(9)
    g.queue = []
    run(g, RATE * 20, hold)
    expect(away()).toBeLessThan(6)
  })

  test('a save from before they left anything behind still opens', () => {
    const g = run(fresh({}, 3), 400), state = g.save() as Record<string, unknown>
    for (const name of ['goods', 'carry', 'wage']) Reflect.deleteProperty(state, name)
    const back = new Dig({ bots: 0, map: 0, hard: 1 }, 3, 1, 1, state)
    expect([back.goods, back.carry, back.wage > 0]).toEqual([[], [0, 0, 0, 0], true])
    sound(run(back, 200))
  })
})
