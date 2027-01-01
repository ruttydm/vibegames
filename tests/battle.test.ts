import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, jest, spyOn, test } from 'bun:test'
import type { BattleGame, Beat, FromRoom } from '../app/games/battle'

/** A game of adding up: its whole battle is one number, and what you do depends on everything before it. */
class Sum {
  tick = 0
  sum: number
  constructor(from: { seed: number; state?: unknown }) {
    this.sum = from.seed
    if (from.state) Object.assign(this, from.state)
  }
  play(beat: Beat<number>) {
    this.tick++
    for (const [team, order] of beat.orders) this.sum = (this.sum * 31 + team * 7 + order) % 1000003
    for (const [team, computer] of beat.hands ?? []) this.sum = (this.sum * 17 + team + (computer ? 5 : 3)) % 1000003
  }
  save = () => ({ tick: this.tick, sum: this.sum })
}
const game = (more: Partial<BattleGame>): BattleGame => ({
  title: 'Sum', prefix: 'SUM', rate: 10, seats: 4, computers: ['A', 'B', 'C', 'D'], every: true,
  validSetup: value => value as { bots: number }, validOrder: (value): value is number => Number.isInteger(value),
  open: () => ({ name: 'Sum', about: '', size: 4, setup: { bots: 0 } }), ...more
})

type Route = { message: (peer: unknown, message: { text: () => string }) => void; close: (peer: unknown) => void }
let route: Route, followed = 0
type Told = Extract<FromRoom, { start: unknown }>['start']
/** A browser: it plays what it hears, like `useBattle()`. */
class Screen {
  heard: FromRoom[] = []
  battle?: Sum
  start?: Told
  code = ''
  private peer = { send: (text: string) => this.hear(JSON.parse(text)) }
  constructor(private slug: string) {}
  private hear(message: FromRoom) {
    this.heard.push(message)
    if ('room' in message) this.code = message.room.code
    if ('start' in message) this.battle = new Sum(this.start = message.start)
    if ('beat' in message) this.battle!.play(message.beat as Beat<number>)
    if ('missed' in message) {
      const beats: Beat[] = Array.from({ length: message.missed.beats }, () => ({ orders: [] }))
      for (const [at, beat] of message.missed.log) beats[at] = beat
      for (const beat of beats) this.battle!.play(beat as Beat<number>)
    }
  }
  say(message: object) {
    route.message(this.peer, { text: () => JSON.stringify(message) })
    return this
  }
  open = () => this.say({ game: this.slug, create: true, name: 'Ann', setup: { bots: 0 } })
  join = (code: string) => this.say({ game: this.slug, join: code, name: 'Bo' })
  watch = (code: string, seed?: number, at?: number) => this.say({ game: this.slug, join: code, tv: true, seed, at })
  /** Lose the connection, and a new one under the same name. */
  drop() {
    route.close(this.peer)
    this.heard = []
    return this
  }
  back = (at?: number) => this.say({ game: this.slug, join: this.code, back: this.start!.key, at })
  got = <K extends string>(key: K) => this.heard.filter(message => key in message) as unknown as Record<K, never>[]
}

let GAMES: Record<string, BattleGame>
beforeAll(async () => {
  Object.assign(globalThis, { defineWebSocketHandler: (handler: unknown) => handler })
  jest.useFakeTimers()
  const battle = await import('../server/routes/battle')
  route = battle.default as unknown as Route
  GAMES = battle.GAMES
  GAMES.plain = game({})
  GAMES.slow = game({ waits: 20000 })
  GAMES.long = game({ follow: start => (followed++, new Sum(start)) as never })
  const fail = () => {
    throw new Error('lost')
  }
  GAMES.broken = game({ follow: () => ({ play: fail, save: () => 0 }) })
  GAMES.unborn = game({ follow: fail })
  GAMES.unsaved = game({ follow: start => ({ play: new Sum(start).play, save: fail }) as never })
  // Goes wrong after 100 seconds, when the log no longer begins at the start
  GAMES.later = game({ follow: (start) => {
    const sum = new Sum(start)
    return { play: beat => sum.tick < 1000 ? sum.play(beat as never) : fail(), save: sum.save }
  } })
})
afterAll(() => {
  for (const name of ['plain', 'slow', 'long', 'broken', 'unborn', 'unsaved', 'later']) Reflect.deleteProperty(GAMES, name)
  jest.useRealTimers()
})
beforeEach(() => void (followed = 0))

/** Two people in a round that has been going for so many beats, with an order now and then. */
const open: Screen[] = []
function round(slug: string, beats: number) {
  const ann = new Screen(slug).open(), bo = new Screen(slug).join(ann.code)
  open.push(ann, bo)
  ann.say({ start: true })
  jest.advanceTimersByTime(3200)
  go([ann, bo], beats)
  return { ann, bo }
}
function go(who: Screen[], beats: number) {
  for (let i = 0; i < beats; i++) {
    if (i % 7 === 0) for (const [n, one] of who.entries()) one.say({ order: i * 3 + n }).say({ order: n })
    jest.advanceTimersByTime(100)
  }
}
const same = (...screens: Screen[]) => {
  for (const { battle } of screens) expect(battle!.save()).toEqual(screens[0]!.battle!.save())
}
beforeEach(() => {
  for (const screen of open.splice(0)) screen.say({ quit: true }).drop()
})

describe('a game that takes a while to load', () => {
  const begin = () => {
    const ann = new Screen('slow').open(), bo = new Screen('slow').join(ann.code), tv = new Screen('slow').watch(ann.code)
    open.push(ann, bo, tv)
    ann.say({ start: true })
    jest.advanceTimersByTime(5000)
    return { ann, bo, tv }
  }
  test('waits for the slowest screen', () => {
    const { ann, bo, tv } = begin()
    ann.say({ ready: true })
    bo.say({ ready: true })
    jest.advanceTimersByTime(5000)
    expect(tv.battle!.tick).toBe(0)
    tv.say({ ready: true })
    jest.advanceTimersByTime(1000)
    for (const one of [ann, bo, tv]) expect(one.battle!.tick).toBe(10)
  })
  test('does not wait for a screen that is gone or looks away', () => {
    const { ann, bo, tv } = begin()
    ann.say({ ready: true })
    bo.say({ away: true })
    expect(ann.battle!.tick).toBe(0)
    tv.drop()
    jest.advanceTimersByTime(1000)
    expect(ann.battle!.tick).toBe(10)
  })
  test('begins anyway after a while', () => {
    const { ann } = begin()
    jest.advanceTimersByTime(20000)
    expect(ann.battle!.tick).toBeGreaterThan(0)
  })
})

for (const slug of ['plain', 'long']) describe(slug === 'plain' ? 'a battle as it always was' : 'a battle that the server follows', () => {
  test('a dropped player plays only what they missed', () => {
    const { ann, bo } = round(slug, 100), at = bo.battle!.tick
    expect(at).toBe(100)
    bo.drop()
    go([ann], 40)
    bo.back(at)
    expect(bo.got('start')).toHaveLength(0)
    expect(bo.got('missed')[0]!.missed).toMatchObject({ beats: 40 })
    same(ann, bo)
    go([ann, bo], 20)
    same(ann, bo)
  })

  test('whoever reloads, and a TV that comes in halfway, end up in the same battle', () => {
    const { ann, bo } = round(slug, 300), tv = new Screen(slug)
    bo.drop().back()
    tv.watch(ann.code)
    open.push(tv)
    expect(bo.start).toMatchObject({ late: true, team: 1 })
    expect(tv.start).toMatchObject({ late: true, key: '' })
    for (const one of [bo, tv]) {
      expect('state' in one.start!).toBe(slug === 'long')
      expect(one.got('missed')[0]!.missed).toMatchObject({ beats: slug === 'long' ? 0 : 300 })
    }
    same(ann, bo, tv)
    go([ann, bo], 30)
    same(ann, bo, tv)
  })

  test('a TV that was gone for a moment goes on where it was', () => {
    const { ann, bo } = round(slug, 50), tv = new Screen(slug).watch(ann.code)
    open.push(tv)
    go([ann, bo], 50)
    tv.drop()
    go([ann, bo], 25)
    tv.watch(ann.code, tv.start!.seed, 100)
    expect(tv.got('start')).toHaveLength(0)
    same(ann, tv)
  })
})

describe('a long battle', () => {
  test('after hours you still come in at once, and the server remembers one minute', () => {
    const { ann, bo } = round('long', 5), at = bo.battle!.tick
    bo.drop()
    // Nobody waits for them longer than the round lasts: Ann plays on for what would be four hours of log.
    go([ann], 145000)
    bo.back(at)
    expect(bo.start).toMatchObject({ late: true })
    expect(bo.got('missed')[0]!.missed).toEqual({ beats: 0, log: [] } as never)
    same(ann, bo)
    expect(followed).toBe(1)
  }, 30000)

  test('without the server along, hours are too long', () => {
    const { ann, bo } = round('plain', 5)
    bo.drop()
    go([ann], 144100)
    bo.back(5)
    expect(bo.got('error')).toEqual([{ error: 'over' }] as never)
  }, 30000)

  test('what a browser says about the battle never reaches the others', () => {
    const { ann, bo } = round('long', 50)
    ann.say({ state: { tick: 1, sum: 1 } }).say({ start: { state: 1 } }).say({ order: { state: 1 } })
    bo.drop().back()
    expect(bo.start!.state).toEqual(ann.battle!.save())
  })

  describe('when the server loses track', () => {
    let complaints: ReturnType<typeof spyOn>
    beforeEach(() => void (complaints = spyOn(console, 'error').mockImplementation(() => {})))
    afterEach(() => {
      expect(complaints).toHaveBeenCalledTimes(1)
      complaints.mockRestore()
    })

    for (const [slug, when] of [['unborn', 'before it starts'], ['broken', 'while it plays'], ['unsaved', 'when somebody comes in']] as const) {
      test(`${when}, everybody plays on with the log`, () => {
        const { ann, bo } = round(slug, 300)
        bo.drop().back()
        expect(bo.start!.late).toBe(true)
        expect('state' in bo.start!).toBe(false)
        same(ann, bo)
        go([ann, bo], 20)
        same(ann, bo)
      })
    }

    test('and the log no longer begins at the start, a reload is over, and leaves no half seat', () => {
      const { ann, bo } = round('unsaved', 1200), tv = new Screen('unsaved')
      bo.drop().back()
      expect(bo.heard).toEqual([{ error: 'over' }])
      expect((ann.got('room').at(-1) as unknown as { room: { people: unknown[] } }).room.people).toHaveLength(1)
      tv.watch(ann.code)
      expect(tv.heard).toEqual([{ error: 'over' }])
      // Their place is still kept for whoever has played most of it.
      go([ann], 30)
      bo.back(1200)
      expect(bo.got('missed')[0]!.missed).toMatchObject({ beats: 30 })
      same(ann, bo)
    })

    test('whoever drops out for a moment still gets back in, and so does a TV', () => {
      const { ann, bo } = round('later', 1100), tv = new Screen('later'), at = bo.battle!.tick
      tv.battle = Object.assign(new Sum({ seed: 1 }), bo.battle!.save())
      bo.drop()
      go([ann], 50)
      bo.back(at)
      tv.watch(ann.code, bo.start!.seed, at)
      open.push(tv)
      expect([...bo.got('start'), ...tv.got('start')]).toHaveLength(0)
      same(ann, bo, tv)
    })
  })

  test('the server follows only so many at once', async () => {
    const { FOLLOWED } = await import('../server/routes/battle')
    for (let i = 0; i < FOLLOWED + 3; i++) round('long', 0)
    expect(followed).toBe(FOLLOWED)
    const last = open.at(-1)!, tv = new Screen('long').watch(last.code)
    open.push(tv)
    expect('state' in tv.start!).toBe(false)
  })
})
