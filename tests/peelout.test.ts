import { expect, test } from 'bun:test'
import { Ahead } from '../app/games/peelout/ahead'
import { think } from '../app/games/peelout/bot'
import { Peel, type News } from '../app/games/peelout/engine'
import { FPS, GRAB, JUMP, ROLL, type Order } from '../app/games/peelout/keys'
import { peelout } from '../app/games/peelout/room'
import { ROOMS } from '../app/games/peelout/rooms'
import { SCENES } from '../app/games/peelout/scenes'
import { goal, SHOUTS, tally } from '../app/games/peelout/script'

/** Two people who play like the computer */
const play = (p: Peel, i: 0 | 1) => {
  const friend = p.s.spuds[i ? 0 : 1], was = friend.bot
  friend.bot = true
  const keys = think(p, i)
  friend.bot = was
  return keys
}
/** Words that fit in a glance from the sofa */
const short = (text: string, most = 8) => text.split(' ').length <= most

test('the same seed and keys give the same game, also when somebody looks ahead', () => {
  const run = (peek: boolean) => {
    const p = new Peel(31, 2, 0, false)
    for (let i = 0; i < 80 * FPS; i++) {
      if (i % 7 === 0) for (const team of [0, 1] as const) p.order(team, p.s.clock, play(p, team))
      if (i === 20 * FPS) p.hand(1, true)
      if (i === 30 * FPS) p.hand(1, false)
      if (peek && i % 40 === 0) {
        const ghost = p.ahead()
        for (let n = 0; n < 12; n++) ghost.tick()
      }
      p.tick()
    }
    expect(p.s.act).toBeGreaterThan(0)
    return JSON.stringify(p.s)
  }
  expect(run(true)).toBe(run(false))
})

test('the rules use no maths that browsers round differently', async () => {
  const files = ['engine', 'cook', 'bot', 'solids', 'rooms/index', 'rooms/parts', ...ROOMS.map(room => 'rooms/' + room.id)]
  for (const file of files) {
    const text = (await Bun.file(`app/games/peelout/${file}.ts`).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect([file, text.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|pow|exp|log|hypot|cbrt)|\*\*|Date\.|performance\./)?.[0]]).toEqual([file, undefined])
  }
})

test('two computer players get out of every room, and every sound and word is there', async () => {
  const sounds = new Set((await Bun.file('app/games/peelout/audio.ts').text()).match(/peelout\.\w+/g))
  const heard = new Set<string>()
  for (const [act, room] of ROOMS.entries()) for (const seed of [3, 14, 159]) {
    const p = new Peel(seed, 0, act, false)
    let ticks = 0
    for (; p.s.act === act && p.s.phase !== 'end' && p.s.scene !== 'ending' && ticks < 240 * FPS; ticks++) {
      p.tick()
      for (const { kind, much } of p.news) heard.add(kind === 'pump' ? kind + much : kind === 'turn' ? 'turnpin' : kind)
      p.news = []
      if (ticks % 60 === 0) for (const who of [-1, 0, 1]) {
        const { tv, own } = goal(p, who)
        expect([tv, short(tv, 5)]).toEqual([tv, true])
        expect(tv).not.toMatch(/\b(E|WASD|Space|Shift|Tab)\b/)
        expect(own.length).toBeLessThan(75)
      }
    }
    expect([room.id, seed, ticks < 240 * FPS]).toEqual([room.id, seed, true])
  }
  // These have no sound of their own: the cook's moods have theirs, a step and a start are silent.
  for (const kind of ['cook', 'step', 'begin']) heard.delete(kind)
  expect([...heard].filter(kind => !sounds.has('peelout.' + kind))).toEqual([])
  for (const list of Object.values(SHOUTS)) for (const shout of list) expect([shout, short(shout, 5)]).toEqual([shout, true])
  for (const shots of Object.values(SCENES)) for (const { say } of shots) for (const line of [say].flat()) expect([line, short(line, 9)]).toEqual([line, true])
})

test('a whole game: five stickers, the sacrifice counts double, and both beat the cook', () => {
  const p = new Peel(8, 0)
  for (let i = 0; i < 20 * 60 * FPS && p.s.phase !== 'end'; i++) p.tick()
  expect(p.s.phase).toBe('end')
  expect(p.s.won.length).toBe(6)
  expect(p.s.won[5]).toBe(-1)
  expect([0, 1]).toContain(p.s.hero)
  const [a, b] = tally(p)
  expect(a + b).toBeGreaterThanOrEqual(5)
})

test('the computer plays for somebody who drops out, and hands over when they are back', () => {
  const p = new Peel(5, 2, 1, false)
  const turn = (i: 0 | 1) => p.order(i, p.s.clock, play(p, i))
  p.hand(1, true)
  for (let i = 0; i < 15 * FPS; i++) {
    if (i % 5 === 0) turn(0)
    p.tick()
  }
  expect(p.s.spuds[1].bot).toBe(true)
  expect(p.s.spuds[1].x).toBeGreaterThan(-15)
  p.hand(1, false)
  p.order(1, p.s.clock, 0)
  for (let i = 0; i < 2 * FPS; i++) p.tick()
  const { x } = p.s.spuds[1]
  p.order(1, p.s.clock, 1)
  for (let i = 0; i < 20; i++) p.tick()
  // Key 1 is a run to the right, unless it is in somebody's hands or under the sieve
  if (!p.s.spuds[1].held && !p.s.spuds[1].jail && !p.s.spuds[1].stun) expect(p.s.spuds[1].x).toBeGreaterThan(x)
})

test('with 80 ms of delay your own potato moves at once, and every screen agrees', () => {
  let now = 0, next = 0, frame = 0, dice = 7
  const queue: { at: number; run: () => void }[] = [], last: Record<string, number> = {}, news: News[] = []
  const random = () => (dice = dice * 48271 % 2147483647) / 2147483647
  const later = (who: string, run: () => void) => {
    const at = last[who] = Math.max(last[who] ?? 0, now + 40 + random() * 10)
    queue.push({ at, run })
  }
  let orders: [team: number, order: Order][] = []
  const screens = [0, 1, -1].map(team => new Ahead(5, 2, team, e => news.push(e), order => later('up' + team, () => orders.push([team, order])), 1, false))
  for (; now < 40000; now += 1000 / 60, frame++) {
    for (; now >= next; next += 1000 / 30) {
      const beat = { orders }
      orders = []
      screens.forEach((screen, i) => later('down' + i, () => screen.beat(beat)))
    }
    queue.sort((a, b) => a.at - b.at)
    while (queue.length && queue[0]!.at <= now) queue.shift()!.run()
    screens.forEach((screen, i) => {
      if (i < 2 && frame % 2 === i) screen.hold(play((screen as unknown as { ghost: Peel }).ghost, i as 0 | 1))
      screen.run(1 / 60)
    })
  }
  for (const { stats } of screens.slice(0, 2)) {
    expect(stats.beats).toBeGreaterThan(1000)
    // A potato is one unit wide
    expect(stats.total / stats.beats).toBeLessThan(.05)
    expect(stats.lead).toBeLessThan(.25 * FPS)
  }
  const [a, b, tv] = screens.map(screen => screen.peel.s)
  expect(a!.act).toBe(tv!.act)
  const same = screens.filter(screen => screen.peel.s.clock === a!.clock).map(screen => JSON.stringify(screen.peel.s))
  expect(new Set(same).size).toBe(1)
  void b
})

test('the server takes only real keys and setups', () => {
  expect(peelout.validOrder([5, 64 | JUMP | GRAB | ROLL])).toBe(true)
  for (const bad of [null, [5], [-1, 0], [5, 65], [5, 4096], [1.5, 0], ['5', 0]]) expect(peelout.validOrder(bad)).toBe(false)
  expect(peelout.validSetup({ bots: 0, swap: true, more: 1 })).toEqual({ bots: 1, swap: true })
  for (const bad of [null, {}, { swap: 'yes' }]) expect(peelout.validSetup(bad)).toBe(null)
})

test('the music plays on a page without https too, like a second laptop at home', async () => {
  expect((await Bun.file('app/games/peelout/audio.ts').text()).match(/new Tone\.(PluckSynth|BitCrusher|JCReverb|Freeverb|FeedbackCombFilter)/)).toBeNull()
})
