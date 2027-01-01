import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import postgres from 'postgres'
import { A_DAY, FROM_BEFORE, stepOf, levelOf, ranked, worth, type Play, type Settled } from '../app/utils/levels'
import { Accounts, type Account } from '../server/utils/accounts'
import { Database } from '../server/utils/database'
import { Plays, readPlay } from '../server/utils/plays'

const play = (more: Partial<Play> = {}): Play => ({ game: 'snake', kind: 'public', people: 3, seconds: 384, ended: 'lost', ...more })
const SECOND = 1000, MINUTE = 60 * SECOND

test('five sticks a minute, and a fifth more for each good thing', () => {
  expect(worth(play())).toEqual({ total: 44, time: 32, end: 6, win: 0, people: 6 })
  expect(worth(play({ ended: 'won' })).total).toBe(50)
  expect(worth(play({ ended: 'left', people: 1 })).total).toBe(32)
  expect(worth(play({ ended: 'left', people: 1 }), true).total).toBe(38)
  expect(worth(play({ seconds: 29 })).total).toBe(0)
})
test('every level takes more than the last one', () => {
  expect([0, 49, 50, 149, 150, 300].map(sticks => levelOf(sticks).level)).toEqual([1, 1, 2, 2, 3, 4])
  let start = 0
  for (let level = 1; level < 200; level++) {
    expect(levelOf(start)).toEqual({ level, have: 0, need: stepOf(level) })
    start += stepOf(level)
    expect(levelOf(start - 1)).toEqual({ level, have: stepOf(level) - 1, need: stepOf(level) })
  }
})
test('a place by points: level at the top wins together, and alone nobody wins', () => {
  expect(ranked([3, 9, 9, 1], 9)).toEqual({ score: 9, place: 1, of: 4, won: true })
  expect(ranked([3, 9, 9, 1], 3)).toEqual({ score: 3, place: 3, of: 4, won: false })
  expect(ranked([12, 4], 4, true).won).toBe(true)
  expect(ranked([7], 7).won).toBeUndefined()
})
test('what a browser says has to make sense', () => {
  expect(readPlay({ ...play(), place: 3, of: 10, score: 410, id: 'x', name: 'Wren' })).toEqual({ ...play(), place: 3, of: 10, score: 410 })
  expect(readPlay({ ...play(), place: 11, of: 10, score: 'lots' })).toEqual({ ...play(), score: undefined })
  for (const bad of [undefined, null, 7, [], { ...play(), game: 'chess' }, { ...play(), kind: 'secret' }, { ...play(), people: 0 }, { ...play(), people: 51 }, { ...play(), seconds: -1 }, { ...play(), seconds: 1.5 }, { ...play(), seconds: 1e9 }, { ...play(), ended: 'cheated' }]) expect(readPlay(bad)).toBeUndefined()
})
test('without a database a play ends all the same', async () => {
  const plays = new Plays(new Database(undefined)), account: Account = { id: 1, name: 'Kestrel', sticks: 100 }
  const id = plays.begin(account, play(), 0)
  expect(await plays.end(account, id, play(), 384 * SECOND)).toEqual({ got: 44, sticks: 144 })
  expect(account.sticks).toBe(100)
})

const url = process.env.DATABASE_URL
describe.skipIf(!url)('with a database', () => {
  const schema = 'test_' + crypto.randomUUID().slice(0, 8)
  let sql: postgres.Sql, database: Database, accounts: Accounts, plays: Plays
  const NOW = Date.now()
  beforeAll(async () => {
    sql = postgres(url!, { max: 1, onnotice: () => {}, connection: { search_path: schema } })
    await sql`create schema ${sql(schema)}`
    database = new Database(url, { schema })
    await database.start()
    accounts = new Accounts(database)
    plays = new Plays(database)
  })
  afterAll(async () => {
    await database.stop()
    await sql`drop schema ${sql(schema)} cascade`
    await sql.end()
  })
  let count = 0
  async function somebody() {
    const made = await accounts.create('Player_' + ++count, 'nine lives')
    if (typeof made === 'string') throw new Error(made)
    return made
  }
  const rows = ({ id }: Account) => sql`select game, kind, people, seconds, ended, place, places, score, sticks from plays where account = ${id} order by id`

  test('a play from start to end is kept, and its sticks are yours', async () => {
    const { account, token } = await somebody()
    const id = plays.begin(account, play(), NOW - 384 * SECOND)
    expect(await plays.end(account, id, play({ place: 3, of: 10, score: 410 }), NOW)).toEqual({ got: 44, sticks: 44 })
    expect([...await rows(account)]).toEqual([{ game: 'snake', kind: 'public', people: 3, seconds: 384, ended: 'lost', place: 3, places: 10, score: 410, sticks: 44 }])
    expect(accounts.me(account).sticks).toBe(44)
    expect((await new Accounts(database).find(token))!.sticks).toBe(44)
    // The same end once more is nothing.
    expect(await plays.end(account, id, play(), NOW)).toBeUndefined()
  })
  test('nobody gets more time than went by', async () => {
    const { account } = await somebody(), id = plays.begin(account, play(), NOW - 2 * MINUTE)
    await plays.end(account, id, play({ seconds: 36000 }), NOW)
    expect((await rows(account))[0]!.seconds).toBe(125)
  })
  test('one game at a time: the next one ends the last one', async () => {
    const { account } = await somebody(), first = plays.begin(account, play(), NOW - 10 * MINUTE)
    expect(plays.beat(account, first, play({ seconds: 300, ended: 'left' }), NOW - 5 * MINUTE)).toBe(true)
    const second = plays.begin(account, play({ game: 'poker' }), NOW - MINUTE)
    expect(plays.beat(account, first, play({ seconds: 400 }), NOW)).toBe(false)
    expect(plays.elsewhere(account)).toBe(true)
    await plays.end(account, second, play({ game: 'poker', seconds: 60 }), NOW)
    expect((await rows(account)).map(({ game, seconds, ended }) => [game, seconds, ended])).toEqual([['snake', 300, 'left'], ['poker', 60, 'lost']])
  })
  test('under half a minute is no play', async () => {
    const { account } = await somebody(), id = plays.begin(account, play(), NOW - MINUTE)
    expect(await plays.end(account, id, play({ seconds: 29 }), NOW)).toBeUndefined()
    expect(await rows(account)).toHaveLength(0)
  })
  test('a day has a limit, and the play still counts', async () => {
    const { account } = await somebody()
    let sticks = 0
    for (const [hours, got] of [[5, 1500], [2, 500], [1, 0]] as const) {
      const id = plays.begin(account, play(), NOW - hours * 60 * MINUTE)
      expect(await plays.end(account, id, play({ seconds: hours * 3600, ended: 'left', people: 1 }), NOW)).toEqual({ got, sticks: sticks += got })
    }
    expect(sticks).toBe(A_DAY)
    expect(await rows(account)).toHaveLength(3)
  })
  test('who goes silent keeps what we heard last', async () => {
    const { account } = await somebody(), id = plays.begin(account, play(), NOW - 60 * MINUTE)
    plays.beat(account, id, play({ seconds: 600, ended: 'left' }), NOW - 40 * MINUTE)
    plays.sweep(NOW)
    // In line behind it
    await plays.end(account, plays.begin(account, play(), NOW - MINUTE), play({ seconds: 60 }), NOW)
    expect((await rows(account)).map(({ seconds }) => seconds)).toEqual([600, 60])
  })
  test('the server stops in the middle of a game', async () => {
    const { account } = await somebody(), id = plays.begin(account, play(), NOW - 10 * MINUTE)
    plays.beat(account, id, play({ seconds: 540, ended: 'left' }), NOW)
    await plays.stop()
    expect((await rows(account))[0]).toMatchObject({ seconds: 540, ended: 'left' })
    expect(plays.beat(account, id, play(), NOW)).toBe(false)
    expect(plays.elsewhere(account)).toBe(false)
  })
  test('plays wait for a database that is away, and none gets lost', async () => {
    const { account } = await somebody(), away = new Plays(database)
    database.open = false
    const settled = await away.end(account, away.begin(account, play(), NOW - 384 * SECOND), play(), NOW)
    expect(settled).toEqual({ got: 44, sticks: 44 })
    expect(await rows(account)).toHaveLength(0)
    database.open = true
    await away.end(account, away.begin(account, play(), NOW - MINUTE), play({ seconds: 60 }), NOW)
    expect(await rows(account)).toHaveLength(2)
    expect(account.sticks).toBe(51)
  })
  test('what a guest played comes along, a little of it, counted again', async () => {
    const { account } = await somebody()
    await plays.bring(account, [{ ...play({ game: 'lunar', seconds: 604800 }), at: NOW - 86400000, sticks: 9999 }, { nonsense: true }, null, { ...play(), at: NOW }])
    expect(account.sticks).toBe(FROM_BEFORE)
    expect((await rows(account)).map(({ game, sticks }) => [game, sticks])).toEqual([['snake', 44], ['lunar', 256]])
    for (const odd of [undefined, 'x', {}, 7]) await plays.bring(account, odd)
    expect(account.sticks).toBe(FROM_BEFORE)
  })
  test('whatever else a play brings comes with it, and when that breaks the play still counts', async () => {
    const { account } = await somebody(), seen: unknown[] = []
    const more = new Plays(database, [async (sql, { id, got, before, sticks }) => {
      seen.push([(await sql`select count(*)::integer as n from plays where id = ${id}`)[0]!.n, got, before, sticks])
      await sql`update accounts set sticks = 9999 where id = ${account.id}`
      if (got < 10) throw new Error('on purpose')
      await sql`update accounts set sticks = 44 where id = ${account.id}`
      return { extra: true } as object
    }])
    expect(await more.end(account, more.begin(account, play(), NOW - 384 * SECOND), play(), NOW)).toEqual({ got: 44, sticks: 44, extra: true } as object as Settled)
    expect(await more.end(account, more.begin(account, play(), NOW - MINUTE), play({ seconds: 60 }), NOW)).toEqual({ got: 7, sticks: 51 })
    expect(seen).toEqual([[1, 44, 0, 44], [1, 7, 44, 51]])
    expect(await rows(account)).toHaveLength(2)
    expect((await sql`select sticks from accounts where id = ${account.id}`)[0]!.sticks).toBe(51)
  })
  test('deleting an account deletes its plays, and nothing comes after it', async () => {
    const { account } = await somebody()
    await plays.end(account, plays.begin(account, play(), NOW - MINUTE), play({ seconds: 60 }), NOW)
    const id = plays.begin(account, play(), NOW - MINUTE)
    expect(await accounts.remove(account, 'nine lives')).toBeUndefined()
    expect(await plays.end(account, id, play({ seconds: 60 }), NOW)).toBeUndefined()
    expect(await rows(account)).toHaveLength(0)
  })
})
