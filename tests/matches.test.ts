import { beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { lonely } from '../app/games/battle'
import { inPlace } from '../app/utils/matches'
import { GAP, OPEN, PublicMatches, type Match, type PublicGame } from '../server/utils/matches'
import { publicName } from '../server/utils/names'
import { matches as live, PUBLIC_GAMES } from '../server/utils/publicGames'

// ---- A clock that only moves when the test says so

class Clock {
  time = 1e6
  waiting: { at: number; act: () => void }[] = []
  now = () => this.time
  after = (ms: number, act: () => void) => {
    const alarm = { at: this.time + ms, act }
    this.waiting.push(alarm)
    return alarm
  }
  stop = (alarm: unknown) => {
    this.waiting = this.waiting.filter(other => other !== alarm)
  }
  go(ms: number) {
    const end = this.time + ms
    for (;;) {
      const next = this.waiting.filter(({ at }) => at <= end).sort((a, b) => a.at - b.at)[0]
      if (!next) break
      this.stop(next)
      this.time = Math.max(this.time, next.at)
      next.act()
    }
    this.time = end
  }
}

const game = (title: string, seats = 8): PublicGame => ({ title, seats, offer: turn => ({ name: `${title} ${turn}`, about: 'a test', size: 4 }) })
const SIX = { a: game('A'), b: game('B'), c: game('C'), d: game('D'), e: game('E', 2), f: game('F') }

/** A door to the matches, as the rooms use it, with matches that last `length` */
function world(random = Math.random, length = 180000, games: Record<string, PublicGame> = SIX) {
  const all = new PublicMatches(games, random), clock = all.clock = new Clock() as never as Clock & PublicMatches['clock']
  const inside = new Map<Match, Set<string>>()
  function enter(slug: string, who: string) {
    const match = all.seek(slug)
    if (!match) return
    if (!match.room) {
      const people = new Set<string>()
      let ends = Infinity
      inside.set(match, people)
      match.room = { code: 'X-' + match.id, people: () => people.size, begin: () => { ends = clock.now() + length }, over: () => clock.now() >= ends, spot: () => people.size < match.offer.size }
    }
    inside.get(match)!.add(who)
    all.arrived(match)
    return match
  }
  function leave(match: Match, who: string) {
    inside.get(match)!.delete(who)
    all.left(match)
  }
  const begin = (match: Match) => clock.go(Math.max(0, match.at - clock.now()) + 100)
  return { all, clock, enter, leave, begin, play: (who: string) => enter(all.board().matches[0]!.game, who)! }
}

describe('matches keep coming', () => {
  test('a few different games wait, and one starts every twenty seconds', () => {
    const { all, clock } = world()
    for (let i = 0; i < 200; i++) {
      const { matches } = all.board()
      expect(matches).toHaveLength(OPEN)
      expect(new Set(matches.map(({ game }) => game)).size).toBe(OPEN)
      expect(matches[0]!.starts).toBeLessThanOrEqual(GAP)
      expect(matches.map(({ starts }) => starts)).toEqual(matches.map(({ starts }) => starts).sort((a, b) => a! - b!))
      clock.go(7000)
    }
  })
  test('a match nobody joined never begins and keeps no clock', () => {
    const { all, clock } = world()
    all.board()
    expect(clock.waiting).toHaveLength(0)
    clock.go(3600000)
    expect(all.board().matches.every(({ people, starts }) => !people && starts! > 0)).toBe(true)
    expect(all.running).toHaveLength(0)
    expect(clock.waiting).toHaveLength(0)
  })
  test('it goes ahead with one person, without anybody looking', () => {
    const { all, clock, play } = world()
    const match = play('Ann')
    clock.go(GAP)
    expect(match.begun).toBe(true)
    expect(all.open).toHaveLength(OPEN)
  })
  test('whoever comes in at the last moment gets to see who is there, but the others don’t wait forever', () => {
    const { all, clock, enter } = world(() => 0.5)
    const match = enter(all.board().matches[0]!.game, 'Ann')!
    clock.go(GAP - 1000)
    enter(match.slug, 'Bob')
    clock.go(2000)
    expect(match.begun).toBe(false)
    clock.go(3000)
    expect(match.begun).toBe(true)

    const other = enter(all.board().matches[0]!.game, 'Cat')!, { planned } = other
    while (!other.begun) {
      clock.go(900)
      if (!other.begun) enter(other.slug, 'P' + clock.now() % 7)
    }
    expect(clock.now()).toBeLessThanOrEqual(planned + 11000)
  })
  test('the first one in never waits longer than twenty seconds', () => {
    const { all, clock, enter } = world()
    const last = all.board().matches.at(-1)!
    expect(last.starts).toBeGreaterThan(GAP)
    const match = enter(last.game, 'Ann')!
    clock.go(GAP)
    expect(match.begun).toBe(true)
  })
  test('a full match starts at once', () => {
    const { enter } = world()
    const match = enter('e', 'Ann')!
    expect(match.begun).toBe(false)
    enter('e', 'Bob')
    expect(match.begun).toBe(true)
  })
  test('whoever leaves before the start leaves nothing behind', () => {
    const { all, clock, leave, play } = world()
    const match = play('Ann')
    leave(match, 'Ann')
    expect(match.room).toBeUndefined()
    expect(clock.waiting).toHaveLength(0)
    expect(all.board().matches.every(({ people }) => people === 0)).toBe(true)
  })
})

describe('bringing people together', () => {
  test('a match with people comes first, then one that is on, then the soonest', () => {
    const { all, enter, begin } = world()
    const running = enter('a', 'Ann')!
    begin(running)
    expect(running.begun).toBe(true)
    all.board()
    const last = all.open.at(-1)!
    enter(last.slug, 'Bob')
    const { matches } = all.board()
    expect(matches[0]).toMatchObject({ id: last.id, people: 1 })
    expect(matches[1]).toMatchObject({ id: running.id, people: 1, starts: null })
    expect(matches.slice(2).every(({ people }) => !people)).toBe(true)
  })
  test('two strangers who press Play now a minute apart meet', () => {
    let met = 0
    for (let i = 0; i < 500; i++) {
      const { clock, play } = world()
      clock.go(Math.random() * 60000)
      const first = play('Ann')
      clock.go(60000)
      if (play('Bob') === first) met++
    }
    expect(met).toBe(500)
  })
  test('asking for a game that isn’t on the board puts it there, in place of an empty one', () => {
    const { all, enter } = world()
    const shown = all.board().matches.map(({ game }) => game), slug = Object.keys(SIX).find(slug => !shown.includes(slug))!
    enter(slug, 'Ann')
    const { matches } = all.board()
    expect(matches).toHaveLength(OPEN)
    expect(matches[0]).toMatchObject({ game: slug, people: 1 })
  })
  test('somebody who was just beaten gets a new match, not a place in the old one', () => {
    const { all, enter, begin } = world()
    const old = enter('a', 'Ann')!
    begin(old)
    expect(all.seek('a')).toBe(old)
    const again = all.seek('a', true)!
    expect(again.id).not.toBe(old.id)
    expect(again.begun).toBe(false)
  })
  test('there is an end to the number of matches, and a game without public ones has none', () => {
    const games = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['g' + i, game('G' + i)]))
    const { all, enter } = world(Math.random, 180000, games)
    for (const slug of Object.keys(games)) enter(slug, 'Ann ' + slug)
    expect(all.open.length).toBeLessThanOrEqual(6)
    expect(all.seek('party')).toBeUndefined()
    expect(all.seek('constructor')).toBeUndefined()
  })
  test('a full or finished match is no longer on the board', () => {
    const { all, clock, enter, begin } = world()
    begin(enter('a', 'Ann')!)
    expect(all.board().matches.some(({ starts }) => starts === null)).toBe(true)
    for (const who of ['Bob', 'Cat', 'Dan']) enter('a', who)
    expect(all.board().matches.some(({ starts }) => starts === null)).toBe(false)
    clock.go(180000)
    all.board()
    expect(all.running).toHaveLength(0)
  })
  test('strangers land on opposite sides', () => {
    expect(lonely([0, 1, 0, 1], [false, true, true, true])).toEqual([1, 3, 2])
    expect(lonely([0, 1, 0, 1], [false, false, true, true])).toEqual([2, 3])
  })
  test('the board stays put under a finger', () => {
    const before = [{ id: 1 }, { id: 2 }, { id: 3 }]
    expect(inPlace(before, [{ id: 3 }, { id: 4 }, { id: 1 }])).toEqual([{ id: 1 }, { id: 4 }, { id: 3 }])
    expect(inPlace(before, [{ id: 2 }])).toEqual([{ id: 2 }])
  })
})

describe('names that strangers see', () => {
  test('the worst ones make way', () => {
    for (const name of ['Hitler', 'h1tl3r', 'f u c k', 'FUUUCK you', 'xX_Nigger_Xx', 'KUT', 'Sieg Heil', 'n.a.z.i', 'c u n t']) expect(publicName(name)).toBe('Player')
  })
  test('good ones stay', () => {
    for (const name of ['Scunthorpe', 'Dick', 'Isis', 'Nigel from Niger', 'Cockburn', 'Anna Lissen', 'Spicy Chicken', 'Émile', '日本', 'Wolf 1047']) expect(publicName(name)).toBe(name)
  })
})

// ---- The real rooms, with people who aren't there

interface News { room?: { code: string; running: boolean; people: { name: string }[]; open?: { starts: number } }; start?: { names: string[]; people: number; team: number; late?: boolean; key: string }; view?: { code: string; phase: string }; open?: { starts: number }; lead?: number; you?: number; named?: [number, string]; missed?: object; error?: string; moved?: string; beat?: { hands?: [number, boolean][] } }
class Somebody {
  heard: News[] = []
  private peer = { send: (text: string) => void this.heard.push(JSON.parse(text)) }
  constructor(private route: { message: (peer: unknown, message: { text: () => string }) => void; close: (peer: unknown) => void }) {}
  say(message: object) {
    this.route.message(this.peer, { text: () => JSON.stringify(message) })
    return this
  }
  go() {
    this.route.close(this.peer)
  }
  last<K extends keyof News>(key: K): NonNullable<News[K]> {
    return this.heard.findLast(news => news[key] !== undefined)![key]!
  }
}

describe('the rooms', () => {
  beforeAll(async () => {
    // What Nitro gives every route by itself
    Object.assign(globalThis, { defineWebSocketHandler: (handler: unknown) => handler })
    Object.assign(globalThis, await import('../server/utils/table'))
  })
  const route = async (name: string) => (await import(`../server/routes/${name}`)).default
  let clock: Clock
  beforeEach(() => {
    for (const match of [...live.open, ...live.running]) live.clock.stop(match.timer)
    live.open = []
    live.running = []
    clock = live.clock = new Clock() as never as Clock & PublicMatches['clock']
  })

  test('a battle starts on the clock, and a stranger takes over from the computer', async () => {
    const battle = await route('battle'), ann = new Somebody(battle).say({ game: 'snake', join: 'PUBLIC', name: 'Ann' }), bob = new Somebody(battle)
    expect(ann.last('room')).toMatchObject({ running: false, people: [{ name: 'Ann' }] })
    ann.say({ start: true })
    expect(ann.last('room').running).toBe(false)
    clock.go(ann.last('room').open!.starts)
    const { names, people } = ann.last('start')
    expect(people).toBe(1)
    expect(names.length).toBeGreaterThan(4)

    ann.say({ free: [0, 5, 2, 99, 'x'], out: false })
    bob.say({ game: 'snake', join: 'PUBLIC', name: 'Fuck' })
    expect(bob.last('start')).toMatchObject({ team: 5, late: true })
    expect(bob.last('start').names[5]).toBe('Player')
    expect(bob.last('missed')).toBeDefined()
    expect(ann.last('named')).toEqual([5, 'Player'])
    expect(live.board().matches[0]).toMatchObject({ game: 'snake', people: 2, starts: null })

    // Ann is out and only watches. With Bob gone there is nobody left to meet.
    ann.say({ free: [2], out: true })
    expect(live.board().matches[0]).toMatchObject({ people: 1 })
    bob.say({ quit: true }).go()
    expect(live.board().matches.every(({ people }) => !people)).toBe(true)
    ann.say({ quit: true }).go()
    live.look()
    expect(live.running).toHaveLength(0)
  })

  const TABLES = { poker: 'poker', auldlangsea: 'sea', onemorerule: 'rule', notmymess: 'mess', escargo: 'snail', whatgoesaround: 'orbit', whereonearth: 'globe' }
  for (const [slug, file] of Object.entries(TABLES)) {
    test(`${slug} starts by itself, nobody leads, and a stranger can sit down`, async () => {
      const table = await route(file), ann = new Somebody(table).say({ join: 'PUBLIC', name: 'Ann' })
      expect(ann.last('view').phase).toBe('lobby')
      expect(ann.last('open').starts).toBeGreaterThan(0)
      expect(ann.last('lead')).toBe(-1)
      const serial = (ann.last('view') as unknown as { serial: number }).serial
      ann.say({ start: true, serial }).say({ remove: 0, serial })
      expect(ann.last('view').phase).toBe('lobby')
      clock.go(ann.last('open').starts)
      expect(ann.last('view').phase).not.toBe('lobby')
      expect(live.board().matches[0]).toMatchObject({ game: slug, people: 1, starts: null })
      const bob = new Somebody(table).say({ join: 'PUBLIC', name: 'Bob' })
      expect(bob.last('view').code).toBe(ann.last('view').code)
      expect(JSON.stringify(ann.last('view'))).toContain('Bob')
      expect(live.board().matches[0]).toMatchObject({ people: 2 })
      for (const one of [ann, bob]) one.say({ leave: true, serial: (one.last('view') as unknown as { serial: number }).serial }).go()
      expect(live.board().matches.every(({ people }) => !people)).toBe(true)
    })
  }

  test('nothing about a private room gets out', async () => {
    const codes: string[] = []
    for (const [slug, file] of [['snake', 'battle'], ...Object.entries(TABLES)] as [string, string][]) {
      const host = new Somebody(await route(file)).say({ game: slug, create: true, name: 'Secret Sam', setup: { field: 'meadow', bots: 3 } })
      const code = host.heard.at(-1)!.room?.code ?? host.last('view').code
      codes.push(code)
      const guest = new Somebody(await route(file)).say({ game: slug, join: code, name: 'Hidden Han' })
      expect(guest.heard.at(-1)!.error).toBeUndefined()
      expect(guest.heard.at(-1)!.open).toBeUndefined()
      expect(JSON.stringify(live.board())).not.toMatch(/Secret|Hidden/)
      expect(live.board().matches.every(({ people }) => people === 0)).toBe(true)
      // A stranger who wants this game never ends up in there.
      const stranger = new Somebody(await route(file)).say({ game: slug, join: 'PUBLIC', name: 'Stranger' })
      expect(JSON.stringify(stranger.heard)).not.toMatch(new RegExp(`Secret|Hidden|${code}`))
      const text = JSON.stringify(live.board())
      expect(text).not.toMatch(/Stranger|"code"|[A-Z]+-[A-Z0-9]{4}/)
      for (const one of codes) expect(text).not.toContain(one)
      for (const one of [stranger, guest, host]) one.go()
    }
  })

  test('every public game makes sense for many turns', () => {
    for (const { seats, offer } of Object.values(PUBLIC_GAMES)) {
      for (let turn = 0; turn < 60; turn++) {
        const { name, about, size } = offer(turn)
        expect(name && about).toBeTruthy()
        expect(size).toBeGreaterThan(1)
        expect(size).toBeLessThanOrEqual(seats)
      }
    }
  })
})
