import { expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { Furrow, HILL, WAIT, type News, type Unit } from '../app/games/deepfurrow/engine'
import { Field } from '../app/games/deepfurrow/field'
import { OPEN } from '../app/games/deepfurrow/ground'
import { deepfurrow, TURN, type Order } from '../app/games/deepfurrow/room'
import { GOLD, HERO, RATE, RED, ROTTER, SPROUT, TALKER } from '../app/games/deepfurrow/rules'
import { aftermath, clipOf, everyLine, SCENES } from '../app/games/deepfurrow/script'
import { CLIPS } from '../app/games/deepfurrow/voices'

const open = (seed: number, act: number, people = 0, skill = 1) => new Furrow(seed, people, { bots: people === 1 ? 1 : 0, skill, act })
const state = (f: Furrow) => JSON.stringify([f.beats, f.tick, f.stage, f.won, f.zone, f.step5, f.clans, f.units, f.sprouts, f.heap, f.gates, f.machine, f.knots.map(k => [k.owner, k.tap]), f.exits.map(e => [e.id, e.x, e.y, e.shut]), Bun.hash(f.ground.soil).toString()])
/** Past the scene, straight to the digging */
const start = (f: Furrow) => {
  while (f.stage.mode === 'scene') {
    f.stage.t = f.stage.length
    f.step()
  }
  f.news.length = 0
  return f
}
const nobody: Order = [0, 0, 0, 0, 0, 0, 0, 0]

test('the same seed and orders give the same game, also when the computer takes over', () => {
  for (const act of [1, 3, 5]) {
    const play = () => {
      const f = open(77, act, 2), presses = [0, 0, 0]
      for (let i = 0; i < 60 * RATE; i++) {
        if (i % 40 === 0) presses[i / 40 % 3]!++
        if (i % 5 === 0) f.lead(0, [300 + i % 700, 40 + i % 190, i % 300 < 260 ? 1 : 0, 0, presses[0]!, presses[1]!, presses[2]!, 0])
        if (i === 700) f.hand(1, true)
        if (i === 1500) f.hand(1, false)
        f.step()
        f.news.length = 0
      }
      return state(f)
    }
    expect(play()).toBe(play())
  }
})

test('the engine uses no maths that browsers round differently', async () => {
  for (const file of ['engine', 'ground', 'bot', 'rules']) {
    const text = (await Bun.file(`app/games/deepfurrow/${file}.ts`).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect(text.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|hypot|pow|exp|log\w*|cbrt)|\*\*|Date\.|performance\./g)).toBeNull()
  }
})

test('both clans find the same ground, and nothing grows over a home', () => {
  for (const act of [0, 1, 2, 3, 4, 5]) for (let seed = 1; seed < 40; seed++) {
    const { ground } = open(seed * 7919, act)
    for (const [x, y] of ground.homes) ground.each(x, y, 3, i => expect(ground.soil[i]!).toBeLessThan(OPEN))
    const middle = ground.w / 2
    let other = 0
    for (let y = 0; y < ground.h; y++) for (let x = 0; x < middle; x++) if (ground.hard[y * ground.w + x] !== ground.hard[y * ground.w + ground.w - 1 - x]) other++
    // Round places may differ by a cell on their edge.
    expect(other / ground.soil.length).toBeLessThan(0.02)
    const left = ground.pockets.filter(p => p.x < ground.wide / 2 - .1).length, right = ground.pockets.filter(p => p.x > ground.wide / 2 + .1).length
    expect(left).toBe(right)
  }
})

test('every act comes to an end, and so does the whole story', () => {
  const ends: number[] = []
  for (const seed of [5, 31]) {
    const f = open(seed, 0), acts = new Set<number>(), told = new Set<string>()
    while (f.stage.mode !== 'end' && f.beats < 30 * 60 * RATE) {
      acts.add(f.stage.act)
      if (f.stage.scene) told.add(f.stage.scene)
      f.step()
      f.news.length = 0
    }
    expect(f.stage.mode).toBe('end')
    expect([...acts]).toEqual([0, 1, 2, 3, 4, 5])
    expect([...told].sort()).toEqual(Object.keys(SCENES).sort())
    ends.push(f.beats / RATE / 60)
  }
  // Two computers don't hesitate; people take longer.
  for (const minutes of ends) expect(minutes).toBeGreaterThan(8)
}, 60_000)

test('the story ends with Tuesday sun', () => {
  expect(SCENES.epilogue.at(-1)!.line.replace(/\s+/g, ' ')).toBe('Same root, eh? Fine. You get Tuesday sun.')
})

test('everything that is said has a recording, and there is time to say it', () => {
  // After a change of the words: bun scripts/voices/deepfurrow.ts
  expect(everyLine().filter(({ who, text }) => !clipOf(who, text)).map(({ who, text }) => `${who}: ${text}`)).toEqual([])
  const files = readdirSync('public/games/deepfurrow/voices')
  expect(Object.values(CLIPS).map(([file]) => file).filter(file => !files.includes(file))).toEqual([])
  for (const { who, line, time } of Object.values(SCENES).flat()) expect(time).toBeGreaterThan(clipOf(who, line)![1])
  for (const act of [1, 2, 3, 4]) for (const won of [-1, 0, 1, 2]) {
    const { result, talks, time } = aftermath(act, won)
    let free = clipOf('narrator', result)![1]
    for (const { who, line, from } of talks) {
      expect(from).toBeGreaterThan(free)
      free = from + clipOf(who, line)![1]
    }
    expect(time).toBeGreaterThan(free)
  }
})

test('the computer can win and lose', () => {
  const wins = [0, 0]
  for (let seed = 1; seed < 15; seed++) {
    const f = start(open(seed * 104729, 1))
    for (let i = 0; i < 100 * RATE && f.stage.mode === 'play'; i++) f.step()
    if (f.won === RED || f.won === GOLD) wins[f.won]!++
  }
  expect(wins[0]).toBeGreaterThan(1)
  expect(wins[1]).toBeGreaterThan(1)
  // Somebody who does nothing loses.
  const f = start(open(8, 1, 1))
  for (let i = 0; i < 100 * RATE && f.stage.mode === 'play'; i++) f.step()
  expect(f.won).toBe(GOLD)
}, 30_000)

test('a dropped player comes back to a clan that kept playing', () => {
  const f = start(open(12, 1, 2))
  f.lead(0, [300, 100, 1, 0, 9, 4, 2, 0])
  for (let i = 0; i < 60; i++) f.step()
  f.hand(0, true)
  const before = f.units.length
  for (let i = 0; i < 20 * RATE && f.stage.mode === 'play'; i++) f.step()
  expect(f.ids).toBeGreaterThan(before)
  f.hand(0, false)
  // Presses count on from where the computer stopped: nothing happens by itself.
  const { done } = f.clans[0]!
  expect(f.clans[0]!.order.slice(4)).toEqual([...done])
  f.news.length = 0
  for (let i = 0; i < 20; i++) f.step()
  expect(f.news.filter(n => n.team === 0 && ['grow', 'heroUp'].includes(n.type))).toEqual([])
})

test('a player digs at once, and only where the other clan sees nothing', () => {
  const f = start(open(3, 1, 2)), clan = f.clans[0]!, x = clan.x
  const theirs = new Field(f, GOLD), tv = f.ground
  for (let i = 0; i < 2 * RATE; i++) {
    f.lead(0, [(x + 20) * 8, 27 * 8, 1, 0, 0, 0, 0, 0])
    f.step()
  }
  expect(clan.x - x).toBeGreaterThan(HERO.loam * 1.2)
  const here = tv.at(clan.x - 1, clan.y)
  expect(tv.soil[here]!).toBeLessThan(OPEN)
  expect(theirs.knows(here)).toBe(false)
  expect(new Field(f, RED).knows(here)).toBe(true)
})

test('nobody can tell fake leaves from real ones before the ground breaks', () => {
  const f = start(open(21, 1, 2)), red = f.clans[0]!
  const all: News[] = []
  // Up to the grass, so there is an exit
  for (let i = 0; i < 6 * RATE && !f.exits.length; i++) {
    f.lead(0, [24 * 8, 0, 1, 0, 0, 0, 0, 0])
    f.step()
  }
  expect(f.exits.length).toBe(1)
  const exit = f.exits[0]!
  for (let i = 0; i < 9 * RATE; i++) {
    red.water = 10
    // One troop to the exit, one fake far from it
    f.lead(0, [(i < 20 ? exit.x : 40) * 8, 20 * 8, 0, 0, i > 5 ? 1 : 0, i > 30 ? 1 : 0, 0, 0])
    f.step()
    all.push(...f.news.splice(0))
    for (const sprout of f.sprouts) expect(sprout.until - sprout.born).toBe(SPROUT)
  }
  const sprouts = all.filter(n => n.type === 'sprout')
  expect(sprouts.length).toBeGreaterThanOrEqual(2)
  // The news that makes the sound and the leaves says nothing but where and whose.
  for (const { team, n } of sprouts) expect([team, n]).toEqual([0, 0])
  expect(all.some(n => n.type === 'burst')).toBe(true)
  expect(all.some(n => n.type === 'fade')).toBe(true)
  expect(f.units.some(u => u.state === HILL || u.state === WAIT) || all.some(n => n.type === 'fell')).toBe(true)
})

test('pause stops everything, and a second press goes on', () => {
  const f = start(open(4, 1, 2))
  f.lead(0, [...nobody.slice(0, 7), 1] as unknown as Order)
  f.step()
  const { tick } = f
  for (let i = 0; i < 30; i++) f.step()
  expect([f.paused, f.tick]).toEqual([true, tick])
  f.lead(1, [...nobody.slice(0, 7), 1] as unknown as Order)
  f.step()
  f.step()
  expect([f.paused, f.tick]).toEqual([false, tick + 2])
})

test('the server only accepts orders and setups that make sense', () => {
  const { validOrder, validSetup } = deepfurrow
  expect(validOrder([240, 200, 1, 0, TURN - 1, 0, 0, 0])).toBe(true)
  for (const bad of [null, [], [1, 2], [240, 200, 2, 0, 0, 0, 0, 0], [240, 200, 1, 0, TURN, 0, 0, 0], [240.5, 200, 1, 0, 0, 0, 0, 0], [1e9, 0, 0, 0, 0, 0, 0, 0], ['240', 200, 1, 0, 0, 0, 0, 0]]) expect(validOrder(bad)).toBe(false)
  expect(validSetup({ bots: 1, skill: 2, act: 5, extra: true })).toEqual({ bots: 1, skill: 2, act: 5 })
  for (const bad of [null, {}, { bots: 2, skill: 1, act: 0 }, { bots: 0, skill: 3, act: 0 }, { bots: 0, skill: 1, act: 6 }]) expect(validSetup(bad)).toBeNull()
})

test('a hero that pops up always gets out, whatever stones are above it', () => {
  // A hero slides around one stone, so two stones never stand so close that it gets stuck between them.
  for (const act of [0, 1, 2, 3, 4, 5]) for (let seed = 1; seed <= 300; seed++) {
    const { ground: { rocks, wide } } = open(seed, act)
    for (const [i, a] of rocks.entries()) {
      expect(Math.min(a.x, wide - a.x) - a.r).toBeGreaterThan(3.6)
      for (const b of rocks.slice(i + 1)) expect(Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2) - a.r - b.r).toBeGreaterThan(3.15)
    }
  }
  for (const act of [0, 1, 5]) for (const seed of [2, 3, 4, 15]) for (let x = 3; x < (act === 5 ? 141 : 69); x += 2) {
    const f = start(open(seed, act, 2)), clan = f.clans[0]
    Object.assign(clan, { x, y: 39 })
    f.lead(0, [x * 8, 39 * 8, 0, 0, 0, 0, 1, 0])
    for (let i = 0; i < 4 * RATE && clan.state !== 'up'; i++) f.step()
    expect(`act ${act}, seed ${seed}, x ${x}: ${clan.state}`).toEndWith('up')
  }
})

test('the first lesson goes on when the computer takes over a hero on the hill', () => {
  const f = start(open(5, 0, 2, 2))
  const [x, y] = f.ground.homes[0]!
  f.lead(0, [x * 8, y * 8, 0, 0, 0, 0, 1, 0])
  for (let i = 0; i < 4 * RATE && f.clans[0].state !== 'up'; i++) f.step()
  expect(f.clans[0].state).toBe('up')
  f.hand(0, true)
  f.hand(1, true)
  for (let i = 0; i < 180 * RATE && f.stage.act === 0; i++) f.step()
  expect(f.stage.act).toBe(1)
})

test('a fight in a tunnel stays a secret, and a fight on the hill does not', () => {
  for (const kind of [ROTTER, TALKER]) for (const deep of [true, false]) {
    const f = start(open(9, 4, 2)), y = deep ? 20 : f.ground.lid(20)
    f.ground.dig(20, y, 4, 250, 0)
    for (const team of [RED, GOLD]) f.units.push({ id: 900 + team, team, kind: team === RED ? kind : 0, big: false, x: 20 + team, y, px: 20, py: y, hp: 90, state: deep ? WAIT : HILL, exit: -1, dir: 1, stun: 0, cool: 0, hurt: -99, born: 0, fights: 0, goal: [0, 0] } as Unit)
    for (let i = 0; i < 20; i++) f.step()
    const told = f.news.filter(({ type }) => ['stink', 'swayed', 'hit', 'fell'].includes(type))
    expect(told.length).toBeGreaterThan(0)
    for (const item of told) expect(f.buried(item)).toBe(deep)
    if (deep) expect(f.clouds.length).toBe(0)
  }
})
