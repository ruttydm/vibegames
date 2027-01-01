import { readdirSync } from 'node:fs'
import { expect, test } from 'bun:test'
import { think } from '../app/games/heavystarch/bot'
import { ANSWER, BEATS, CHAPTERS, DOZE, DRAWERS, HeavyStarch, HULL, type Phase, type Setup } from '../app/games/heavystarch/engine'
import { Ahead } from '../app/games/heavystarch/ahead'
import { COAL, DECKS, FRY, LEFT, MASH, PAUSE, RATE, RIGHT, STARCH, STATIONS, UP, USE } from '../app/games/heavystarch/plan'
import { heavystarch, validSetup } from '../app/games/heavystarch/room'
import { LESSON, SCENES, clipOf, everyLine, lineTicks } from '../app/games/heavystarch/script'
import { CLIPS } from '../app/games/heavystarch/voices'

const setup = (chapter = 0, skill = 1, bots = 0): Setup => ({ bots, skill, chapter })
/** Everything that has to be the same in every browser */
const state = (g: HeavyStarch) => JSON.stringify([g.tick, g.step, g.phase, g.t, g.beat, g.machines, g.pilots.map(({ human, ...p }) => p), g.shots, g.drones, g.drawers, g.broken])
/** Plays until the story is over, or until `stop` says so */
function finish(g: HeavyStarch, stop: (g: HeavyStarch) => boolean = () => false, minutes = 40) {
  const seen = new Set<Phase>()
  while (!g.over() && !stop(g) && g.tick < minutes * 60 * RATE) {
    g.play()
    seen.add(g.phase)
  }
  return seen
}

test('the same dice and keys give the same story, and looking ahead changes nothing', () => {
  const play = (peek: boolean) => {
    const g = new HeavyStarch(77, 2, setup()), ahead = new Ahead(0)
    let dice = 5
    for (let i = 0; i < 9000; i++) {
      dice = dice * 48271 % 2147483647
      if (i % 7 === 0) for (const team of [0, 1]) g.press(team, dice >> (team * 8 + 4) & 127)
      if (i === 3000) g.hand(0, true)
      if (i === 6000) g.hand(0, false)
      g.play()
      if (peek) ahead.played()
      if (peek && i % 3 === 0) {
        if (i % 9 === 0) ahead.press(dice & 127)
        ahead.body(g, 16)
        g.goal(0)
        g.threat(1)
      }
    }
    return state(g)
  }
  expect(play(true)).toBe(play(false))
})

test('the engine uses no maths that browsers round differently', async () => {
  for (const file of ['engine', 'bot', 'plan', 'script']) {
    const text = (await Bun.file(`app/games/heavystarch/${file}.ts`).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect(text.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|hypot|pow|exp|log\w*|cbrt)|\*\*|Date\.|performance\./g)).toBeNull()
  }
})

test('two computers play the whole story, every act of it', () => {
  for (const skill of [0, 1, 2]) for (const seed of [3, 911]) {
    const g = new HeavyStarch(seed, 0, setup(0, skill)), seen = finish(g)
    expect(g.over()).toBe(true)
    for (const phase of ['scene', 'lesson', 'duel', 'ko', 'pick', 'raid', 'stand', 'boss'] as Phase[]) expect(seen).toContain(phase)
    expect(g.machines[0].parts.length + g.machines[1].parts.length).toBe(4)
  }
})

test('every chapter can be started by itself and ends', () => {
  for (let chapter = 1; chapter < CHAPTERS.length; chapter++) {
    const g = new HeavyStarch(40 + chapter, 0, setup(chapter))
    finish(g)
    expect(g.over()).toBe(true)
  }
})

test('either brother can win a duel, and losing one never ends the story', () => {
  const won = [0, 0]
  for (let seed = 1; seed < 15; seed++) {
    const g = new HeavyStarch(seed * 101, 0, setup(1))
    finish(g, it => it.phase === 'pick')
    expect(g.phase).toBe('pick')
    expect(g.chooser).toBe(g.winner)
    won[g.winner]!++
  }
  expect(Math.min(...won)).toBeGreaterThan(1)
})

test('a computer beats somebody who does nothing, and somebody quick beats the computer', () => {
  const idle = new HeavyStarch(12, 1, setup(1, 0))
  finish(idle, g => g.phase === 'ko')
  expect(idle.winner).toBe(1)
  let won = 0
  for (let seed = 1; seed < 9; seed++) {
    const g = new HeavyStarch(seed * 7, 1, setup(1, 0))
    // The best player there is, on the keyboard of the person.
    const quick = Object.create(g, { setup: { value: setup(1, 2) }, rnd: { value: (n: number) => seed % n } }) as HeavyStarch
    finish(g, () => {
      g.press(0, think(quick, 0))
      return g.phase === 'ko'
    })
    if (g.winner === 0) won++
  }
  expect(won).toBeGreaterThan(4)
})

test('practice waits for both, and nobody can fail it', () => {
  const g = new HeavyStarch(5, 1, setup())
  finish(g, it => it.phase === 'lesson')
  // The computer does its part of the first beat; the person stands still.
  for (let i = 0; i < 50 * RATE; i++) g.play()
  expect([g.beat, g.done[0], g.done[1]]).toEqual([0, false, true])
  expect(g.machines.map(m => m.hull)).toEqual([HULL, HULL])
  const beats = new Set<number>()
  finish(g, () => {
    beats.add(g.beat)
    g.press(0, think(g, 0))
    return g.phase !== 'lesson'
  })
  expect(g.phase).not.toBe('lesson')
  expect(beats.size).toBe(BEATS)
})

test('a dropped player comes back to the same story', () => {
  const live = new HeavyStarch(31, 2, setup(1))
  const beat = (g: HeavyStarch, i: number) => {
    if (i === 900) g.hand(1, true)
    if (i === 2400) g.hand(1, false)
    if (i % 40 === 0) g.press(0, [RIGHT, RIGHT | USE, LEFT, USE, UP][i / 40 % 5]!)
    if ((i < 900 || i > 2400) && i % 55 === 0) g.press(1, [LEFT, USE, RIGHT, 0][i / 55 % 4]!)
    g.play()
  }
  for (let i = 0; i < 3600; i++) beat(live, i)
  const back = new HeavyStarch(31, 2, setup(1))
  for (let i = 0; i < 3600; i++) beat(back, i)
  expect(state(back)).toBe(state(live))
  expect(back.pilots[1]!.human).toBe(true)
})

test('the boss never ends the evening: a beaten giant gets up again', () => {
  const g = new HeavyStarch(8, 2, setup(5))
  // Two people who only watch.
  let falls = 0, before: Phase = g.phase
  for (let i = 0; i < 12 * 60 * RATE; i++) {
    // Two keys that do nothing here, so nobody takes them for asleep.
    if (i % 300 === 0) for (const team of [0, 1]) g.press(team, i % 600 ? 0 : LEFT)
    g.play()
    if (g.phase === 'down' && before !== 'down') falls++
    before = g.phase
  }
  expect(falls).toBeGreaterThan(0)
  expect(g.over()).toBe(false)
  // And then the computer takes both halves and finishes it.
  g.hand(0, true)
  g.hand(1, true)
  finish(g, () => false, 40)
  expect(g.over()).toBe(true)
})

test('whoever does nothing gets help from the computer, in every chapter', () => {
  for (let chapter = 0; chapter < CHAPTERS.length; chapter++) for (const sleeper of [0, 1]) {
    const g = new HeavyStarch(5, 2, setup(chapter))
    finish(g, () => {
      g.press(1 - sleeper, think(g, 1 - sleeper))
      return false
    })
    expect([chapter, g.over()]).toEqual([chapter, true])
  }
})

test('the story waits when nobody plays, and goes on with the first key', () => {
  for (const people of [1, 2]) for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
    const g = new HeavyStarch(9, people, setup(chapter))
    finish(g, it => it.paused, 20)
    expect(g.paused).toBe(true)
    const { t } = g
    for (let i = 0; i < 300; i++) g.play()
    expect(g.t).toBe(t)
    g.press(0, PAUSE)
    g.play()
    g.press(0, 0)
    g.play()
    expect([g.paused, g.awake(0), g.awake(1)]).toEqual([false, true, false])
  }
})

test('one key gives you your machine back, and the same keys again don’t count', () => {
  const g = new HeavyStarch(5, 2, setup(1))
  finish(g, it => it.phase === 'duel')
  for (let i = 0; i < DOZE + 5; i++) {
    if (i % 30 === 0) g.press(0, 0)
    g.press(1, i % 2 ? LEFT : 0)
    g.play()
  }
  expect([g.awake(0), g.awake(1)]).toEqual([false, true])
  g.press(0, RIGHT)
  expect([g.awake(0), g.pilots[0].keys]).toEqual([true, RIGHT])
})

test('the computer can take over in practice with anything in its hands', () => {
  for (let beat = 0; beat < BEATS; beat++) for (const thing of [FRY, MASH, COAL] as const) {
    const g = new HeavyStarch(5, 1, setup())
    finish(g, () => {
      g.press(0, think(g, 0))
      return g.phase === 'lesson' && g.beat === beat
    })
    g.pilots[0].hands = thing
    g.hand(0, true)
    finish(g, it => it.phase !== 'lesson', 10)
    expect([beat, thing, g.phase]).not.toEqual([beat, thing, 'lesson'])
  }
})

test('the Heavy Starch takes the whole cannon, also the second barrel', () => {
  const g = new HeavyStarch(5, 2, setup(5)), p = g.pilots[0]
  finish(g, it => it.phase === 'boss')
  g.bossPhase = 4
  g.machines[0].parts = ['double']
  Object.assign(g.machines[0], { loaded: [FRY, FRY], second: 9 })
  Object.assign(p, { hands: STARCH })
  Object.assign(p.body, { x: STATIONS.cannon.x, y: DECKS[1], vx: 0, vy: 0, ground: true, ladder: false, stun: 0 })
  g.press(0, USE)
  for (let i = 0; i < 40; i++) g.play()
  expect(g.machines[0].loaded).toEqual([STARCH])
})

test('each shell has its own answer', () => {
  expect(new Set(ANSWER).size).toBe(ANSWER.length)
  expect(DRAWERS.slice(1).every(n => n > 0)).toBe(true)
})

test('the TV can be read from the couch: a line fits in two rows', () => {
  for (const [, text] of everyLine()) expect(text.length).toBeLessThanOrEqual(80)
  for (const [, text] of LESSON) expect(text.split(' ').length).toBeLessThanOrEqual(10)
})

test('somebody says every line out loud, and the story waits until they are done', () => {
  const lines = everyLine(), files = readdirSync('public/games/heavystarch/voices').sort()
  // After a change of the words: bun scripts/voices/say.ts
  expect(lines.filter(([who, text]) => !clipOf(who, text)).map(([who, text]) => `${who}: ${text}`)).toEqual([])
  expect(Object.values(CLIPS).map(([file]) => file).sort()).toEqual(files)
  for (const line of Object.values(SCENES).flat()) expect(lineTicks(line)).toBeGreaterThan(clipOf(line[0], line[1])![1])
})

test('the opening tells in about a minute who you are and what comes', () => {
  const views = SCENES.prologue.flatMap(line => line[3] ?? [])
  expect(views).toEqual(['valley', 'arrive', 'pair', 'empty', 'saw', 'halves', 'inside', 'crowd', 'county', 'goal'])
  const g = new HeavyStarch(5, 2, setup())
  finish(g, it => it.phase !== 'scene')
  expect(g.tick / RATE).toBeGreaterThan(50)
  expect(g.tick / RATE).toBeLessThan(90)
})

test('rooms take only sound orders and setups', () => {
  for (const good of [0, 127, 65535]) expect(heavystarch.validOrder(good)).toBe(true)
  for (const bad of [-1, 65536, 1.5, '4', null, [1]]) expect(heavystarch.validOrder(bad)).toBe(false)
  expect(validSetup({ bots: 1, skill: 2, chapter: 5, more: 1 })).toEqual({ bots: 1, skill: 2, chapter: 5 })
  for (const bad of [null, {}, { bots: 2, skill: 1, chapter: 0 }, { bots: 0, skill: 3, chapter: 0 }, { bots: 0, skill: 1, chapter: 6 }]) expect(validSetup(bad)).toBeNull()
})
