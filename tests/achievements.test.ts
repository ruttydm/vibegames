import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import postgres from 'postgres'
import { useGames } from '../app/composables/useGames'
import { BODIES } from '../app/games/lunar/model'
import { ACHIEVEMENTS, achievement, artOf, marksOf, pastOf, progress, reached } from '../app/utils/achievements'
import { FROM_BEFORE, type Ending, type Play } from '../app/utils/levels'
import { Accounts, type Account } from '../server/utils/accounts'
import { achieve, award, pastOf as pastIn, shelfOf } from '../server/utils/achievements'
import { Database } from '../server/utils/database'
import { Plays, readPlay } from '../server/utils/plays'

const games = useGames().getAllGames(), slugs = games.map(({ slug }) => slug)
const endless = (slug: string) => games.find(game => game.slug === slug)?.endless
const DAY = 86400000, NOON = new Date().setHours(12, 0, 0, 0) - DAY
type Old = Play & { at: number }
const play = (more: Partial<Old> = {}): Old => ({ game: 'liquidwar', kind: 'solo', people: 1, seconds: 60, ended: 'left', at: NOON, ...more })
const has = (...plays: Old[]) => reached(pastOf(plays, endless), slugs.length)

test('every achievement has a picture, a name that fits and a game that exists', () => {
  expect(new Set(ACHIEVEMENTS.map(({ id }) => id)).size).toBe(ACHIEVEMENTS.length)
  for (const one of ACHIEVEMENTS) {
    expect(existsSync('public' + artOf(one))).toBe(true)
    expect(one.name.length).toBeLessThan(18)
    expect(one.how).toEndWith('.')
    if (one.game) expect(slugs).toContain(one.game)
    // Something has to decide about it.
    expect(!!one.have || !!one.marks || !!one.given).toBe(true)
  }
  expect(marksOf('lunar')).toEqual(BODIES.map(({ id }) => id))
})
test('every game has one achievement of its own', () => {
  for (const slug of slugs) expect([slug, ACHIEVEMENTS.filter(({ game }) => game === slug).length]).toEqual([slug, 1])
})
test('nothing for nothing, and nothing for leaving', () => {
  expect(has()).toEqual([])
  expect(has(play(), play({ game: 'snake', seconds: 3000 }))).toEqual([])
})
test('each one asks for what it says', () => {
  expect(has(play({ ended: 'lost' }))).toEqual(['first'])
  // A game without an end is played to the end whenever you go.
  expect(has(play({ game: 'evosim' }))).toEqual(['first'])
  expect(has(play({ seconds: 3600 }))).toEqual(['long'])
  expect(has(play({ kind: 'public', ended: 'won' }))).toEqual(['first', 'top'])
  expect(has(play({ kind: 'private', people: 4, ended: 'played' }))).toEqual(['first', 'company'])
  expect(has(play({ kind: 'private', people: 8 }))).toEqual([])
  expect(has(...Array.from({ length: 10 }, () => play({ ended: 'lost' })))).toEqual(['first', 'damp'])
  expect(has(...slugs.slice(0, 5).map(game => play({ game })))).toContain('five')
  expect(has(...slugs.slice(0, 5).map((game, i) => play({ game, at: NOON - i * DAY })))).not.toContain('five')
  expect(has(...Array.from({ length: 10 }, (_, i) => play({ at: NOON - i * DAY })))).toEqual(['days'])
  expect(has(...slugs.slice(1).map(game => play({ game })))).not.toContain('shelf')
  expect(has(...slugs.map(game => play({ game })))).toEqual(expect.arrayContaining(['shelf', 'ten', 'five']))
  expect(has(play({ game: 'asteroids', score: 4999, ended: 'played' }))).toEqual(['first'])
  expect(has(play({ game: 'asteroids', score: 5000, ended: 'played' }))).toEqual(['first', 'asteroids.crumbs'])
  expect(has(play({ game: 'brightspark', ended: 'won', people: 2 }))).toEqual(['first', 'brightspark.people'])
  expect(has(play({ game: 'treadlightly', ended: 'won' }))).toEqual(['first'])
})
test('a game says what it saw, over as many plays as it takes', () => {
  const landed = BODIES.map(({ id }) => play({ game: 'lunar', marks: [id] }))
  expect(progress(achievement('lunar.worlds')!, pastOf([...landed.slice(1), landed[1]!], endless), slugs.length)).toEqual({ have: 8, goal: 9 })
  expect(has(...landed)).toContain('lunar.worlds')
  expect(has(play({ game: 'snake', marks: ['long'] }))).toEqual(['snake.long'])
  // Only words that this game may say
  expect(readPlay(play({ game: 'snake', marks: ['long', 'long', 'moon', 7] as string[] }))!.marks).toEqual(['long'])
  for (const marks of [['moon'], 'long', [], null]) expect(readPlay({ ...play({ game: 'snake' }), marks })!.marks).toBeUndefined()
})

const url = process.env.DATABASE_URL
describe.skipIf(!url)('with a database', () => {
  const schema = 'test_' + crypto.randomUUID().slice(0, 8)
  let sql: postgres.Sql, database: Database, accounts: Accounts, plays: Plays
  beforeAll(async () => {
    sql = postgres(url!, { max: 1, onnotice: () => {}, connection: { search_path: schema } })
    await sql`create schema ${sql(schema)}`
    database = new Database(url, { schema })
    await database.start()
    accounts = new Accounts(database)
    plays = new Plays(database, [achieve])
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
    return made.account
  }
  async function over(account: Account, done: Old) {
    const now = Date.now()
    return plays.end(account, plays.begin(account, done, now - done.seconds * 1000), done, now)
  }
  const kept = async ({ id }: Account) => (await sql`select achievement from achievements where account = ${id} order by achievement`).map(({ achievement }) => achievement)

  test('a play brings what is new, once', async () => {
    const account = await somebody()
    expect(await over(account, play({ game: 'snake', kind: 'public', ended: 'won', marks: ['long'] }))).toMatchObject({ achievements: ['first', 'top', 'snake.long'] })
    const again = await over(account, play({ game: 'snake', kind: 'public', ended: 'won', marks: ['long'] }))
    expect(again!.achievements).toBeUndefined()
    expect(again!.sticks).toBeGreaterThan(again!.got)
    expect(await kept(account)).toEqual(['first', 'snake.long', 'top'])
  })
  test('the server counts the same as the browser of a guest', async () => {
    let seed = 7
    const die = (sides: number) => (seed = seed * 16807 % 2147483647) % sides
    for (let round = 0; round < 6; round++) {
      const account = await somebody()
      const before = Array.from({ length: 20 }, (_, i) => {
        const game = slugs[die(round % 2 ? 4 : slugs.length)]!, words = marksOf(game)
        return play({ game, kind: (['solo', 'public', 'private'] as const)[die(3)], people: 1 + die(9), seconds: 30 + die(4000), ended: (['won', 'lost', 'played', 'left'] as Ending[])[die(4)], score: die(2) ? die(9000) : undefined, marks: words.length ? [words[die(words.length)]!] : undefined, at: NOON - die(12) * DAY - i * 1000 })
      })
      await plays.bring(account, before)
      const browser = pastOf(before, endless), server = await pastIn(sql, account.id)
      const tidy = ({ games, ...rest }: typeof browser) => ({ ...rest, games: Object.fromEntries(Object.entries(games).map(([slug, { best, marks, ...tally }]) => [slug, { ...tally, best: best ?? null, marks: [...marks].sort() }])) })
      expect(tidy(server)).toEqual(tidy(browser))
      expect(await kept(account)).toEqual(reached(browser, slugs.length).sort())
      expect(account.sticks).toBe(FROM_BEFORE)
    }
  // 120 plays, each written down for good: seconds of work on a busy machine
  }, 30_000)
  test('something else can bring one too, and nobody gets one that doesn’t exist', async () => {
    const account = await somebody()
    expect(await award(sql, account.id, ['find.first', 'picture.first', 'free.money'])).toEqual(['find.first', 'picture.first'])
    expect(await award(sql, account.id, ['picture.first', 'picture.all'])).toEqual(['picture.all'])
    expect(await award(sql, account.id, [])).toEqual([])
  })
  test('your own page has it all, and deleting takes it all', async () => {
    const account = await somebody()
    await over(account, play({ game: 'lunar', ended: 'won', marks: ['moon'], score: 1200, seconds: 90 }))
    await over(account, play({ game: 'snake', kind: 'public', people: 3, ended: 'lost', place: 2, of: 10 }))
    const shelf = await shelfOf(sql, account.id)
    expect(shelf).toMatchObject({ plays: 2, games: 2, seconds: 150, have: { 'lunar.worlds': 1, ten: 2, damp: 1, company: 3 } })
    expect(Object.keys(shelf.got)).toEqual(['first'])
    expect(Math.abs(shelf.got.first! - Date.now())).toBeLessThan(60000)
    expect(shelf.last.map(({ game, place, places, score }) => [game, place, places, score])).toEqual([['snake', 2, 10, null], ['lunar', null, null, 1200]])
    await accounts.remove(account, 'nine lives')
    expect(await kept(account)).toEqual([])
    expect(await shelfOf(sql, account.id)).toEqual({ plays: 0, games: 0, seconds: 0, got: {}, have: expect.anything(), last: [] })
  })
})
