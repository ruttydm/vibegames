import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import postgres from 'postgres'
import { PICTURES } from '../app/finds'
import { CHANCES, FUSE, PRICE, rarity } from '../app/utils/finds'
import type { Play } from '../app/utils/levels'
import { Accounts, type Account } from '../server/utils/accounts'
import { Database } from '../server/utils/database'
import { Finds, tableOf } from '../server/utils/finds'
import { Plays } from '../server/utils/plays'

const ids = (picture: string) => PICTURES.find(({ id }) => id === picture)!.finds.map(({ id }) => id)
const ALL = PICTURES.flatMap(({ finds }) => finds.map(({ id }) => id))
const play = (more: Partial<Play> = {}): Play => ({ game: 'snake', kind: 'public', people: 3, seconds: 384, ended: 'lost', ...more })

test('the chances that the site shows add up', () => {
  expect(CHANCES.common + CHANCES.uncommon + CHANCES.rare).toBe(100)
})
test('the picture on the table stays there until it is complete; then the one that is nearest', () => {
  expect(tableOf('ship', new Set())!.id).toBe('ship')
  expect(tableOf('ship', new Set([...ids('ship'), ...ids('market').slice(0, 5), ...ids('orbit').slice(0, 7)]))!.id).toBe('orbit')
  expect(tableOf('ship', new Set(ids('ship')))!.id).toBe('drawer')
  expect(tableOf('ship', new Set(ALL))).toBeUndefined()
  expect(tableOf('gone', new Set())!.id).toBe('drawer')
})
test('the boxes keep their promise about the chances, and half of them are for the table', () => {
  const finds = new Finds(new Database(undefined)), seen: Record<string, number> = {}, had = new Set<string>()
  for (let i = 0; i < 20000; i++) {
    const { picture, place } = finds.draw('snake', 'ship', had)
    for (const what of [rarity(place), picture.id]) seen[what] = (seen[what] ?? 0) + 1
  }
  for (const [what, share] of Object.entries({ ...CHANCES, garden: 50, ship: 50 })) expect(Math.abs(seen[what]! / 200 - share)).toBeLessThan(2)
})
test('without a database there are no boxes, and nothing breaks', async () => {
  const finds = new Finds(new Database(undefined)), account: Account = { id: 1, name: 'Kestrel', sticks: 0 }
  expect(await finds.open(account)).toBeUndefined()
  expect(await finds.shelf(account)).toBeUndefined()
  expect(await finds.wear(account, 'kraken')).toBeUndefined()
  expect(account.stamp).toBeUndefined()
})

const url = process.env.DATABASE_URL
describe.skipIf(!url)('with a database', () => {
  const schema = 'test_' + crypto.randomUUID().slice(0, 8)
  let sql: postgres.Sql, database: Database, accounts: Accounts
  /** What the dice say next; after that they are honest. */
  let rolls: number[] = []
  const finds = () => new Finds(database, sides => rolls.length ? rolls.shift()! : Math.floor(Math.random() * sides))
  beforeAll(async () => {
    sql = postgres(url!, { max: 1, onnotice: () => {}, connection: { search_path: schema } })
    await sql`create schema ${sql(schema)}`
    database = new Database(url, { schema })
    await database.start()
    accounts = new Accounts(database)
  })
  afterAll(async () => {
    await database.stop()
    await sql`drop schema ${sql(schema)} cascade`
    await sql.end()
  })
  let count = 0
  async function somebody() {
    const made = await accounts.create('Finder_' + ++count, 'nine lives')
    if (typeof made === 'string') throw new Error(made)
    return made
  }
  async function played(account: Account, more: Partial<Play> = {}) {
    const plays = new Plays(database, [finds().boxes]), now = Date.now(), sheet = play(more)
    return (await plays.end(account, plays.begin(account, sheet, now - sheet.seconds * 1000), sheet, now))!
  }
  /** Give them boxes and finds, without playing for them. */
  async function rich(account: Account, { boxes = 0, game = 'snake', have = [] as string[], spares = 0, chosen = 'ship' } = {}) {
    await sql`insert into collectors (account, chosen, spares) values (${account.id}, ${chosen}, ${spares})`
    for (const find of have) await sql`insert into finds (account, find) values (${account.id}, ${find})`
    if (boxes) await sql`insert into boxes (account, game) select ${account.id}, ${game} from generate_series(1, ${boxes}::integer)`
  }
  const open = async (account: Account) => {
    const box = await finds().open(account)
    if (!box || box === 'none') throw new Error('no box')
    return box
  }

  test('the first play brings a box, and its picture comes on the table', async () => {
    const { account } = await somebody()
    rolls = [100]
    expect(await played(account)).toEqual({ got: 44, sticks: 44, boxes: 1 })
    expect(await finds().shelf(account)).toMatchObject({ boxes: ['snake'], spares: 0, table: 'garden' })
    // The fuse of the next one: 1 - 44 + 90 + 100 = 147 sticks
    expect(await played(account)).toEqual({ got: 44, sticks: 88 })
    expect(await played(account, { game: 'pivot' })).toEqual({ got: 44, sticks: 132 })
    expect(await played(account)).toEqual({ got: 44, sticks: 176 })
    expect(await played(account, { game: 'poker' })).toEqual({ got: 44, sticks: 220, boxes: 2 })
    expect((await finds().shelf(account))!.boxes).toEqual(['poker', 'snake'])
  })
  test('a long war brings several boxes, and one every 140 sticks in the long run', async () => {
    const { account } = await somebody(), { got, boxes } = await played(account, { seconds: 4 * 3600 })
    expect(got).toBe(1680)
    expect(boxes!).toBeGreaterThanOrEqual(1 + Math.floor(1679 / FUSE[1]))
    expect(boxes!).toBeLessThanOrEqual(1 + Math.ceil(1679 / FUSE[0]))
  })
  test('a find from a box goes into its picture, and a second one is a spare', async () => {
    const { account } = await somebody()
    await rich(account, { boxes: 3 })
    rolls = [1, 0, 2] // the picture of its own game, common, the third one
    expect(await open(account)).toMatchObject({ find: ids('garden')[2], rarity: 'common', picture: 'garden', spare: false, have: 1, left: 2, next: 'snake', spares: 0, achievements: ['find.first'] })
    rolls = [1, 59, 2]
    expect(await open(account)).toMatchObject({ find: ids('garden')[2], spare: true, have: 1, left: 1, spares: 1, achievements: [] })
    rolls = [0, 90, 1] // the picture on the table, rare, the second one
    expect(await open(account)).toMatchObject({ find: ids('ship')[11], rarity: 'rare', picture: 'ship', spare: false, have: 1, left: 0, spares: 1, achievements: [] })
    expect(await finds().open(account)).toBe('none')
    const shelf = (await finds().shelf(account))!, garden = shelf.pictures.find(({ id }) => id === 'garden')!
    expect(garden.finds[2]).toMatchObject({ have: true, rarity: 'common' })
    // What is missing keeps its name to itself.
    expect(Object.keys(garden.finds[3]!).sort()).toEqual(['have', 'id', 'place', 'rarity'])
  })
  test('two screens that open the last box at once get one find', async () => {
    const { account } = await somebody()
    await rich(account, { boxes: 1 })
    const both = await Promise.all([finds().open(account), finds().open(account)])
    expect(both.filter(box => box === 'none')).toHaveLength(1)
    expect((await sql`select from finds where account = ${account.id}`).length).toBe(1)
  })
  test('a game without a picture, or with a complete one, fills the picture on the table', async () => {
    for (const game of ['pivot', 'snake']) {
      const { account } = await somebody()
      await rich(account, { boxes: 8, game, have: ids('garden') })
      for (let i = 0; i < 8; i++) expect((await open(account)).picture).toBe('ship')
    }
  })
  test('three spares buy any find you miss', async () => {
    const { account } = await somebody()
    await rich(account, { spares: PRICE + 1, have: ['kraken'] })
    expect(await finds().swap(account, 'kraken')).toBe('no')
    expect(await finds().swap(account, 'nothing')).toBe('no')
    expect(await finds().swap(account, 'bath')).toEqual({ achievements: ['find.first'] })
    expect(await finds().swap(account, 'jam')).toBe('no')
    const shelf = (await finds().shelf(account))!
    expect(shelf.spares).toBe(1)
    expect(shelf.pictures.flatMap(({ finds }) => finds.filter(({ have }) => have).map(({ id }) => id)).sort()).toEqual(['bath', 'kraken'])
  })
  test('a complete picture makes room on the table, and only its finds are stamps', async () => {
    const { account, token } = await somebody()
    await rich(account, { spares: PRICE, have: [...ids('ship').slice(1), 'cow'] })
    expect(await finds().wear(account, 'kraken')).toBe('no')
    expect(await finds().swap(account, ids('ship')[0])).toEqual({ achievements: ['find.first', 'picture.first'] })
    expect((await finds().shelf(account))!.table).toBe('orbit')
    expect(await finds().choose(account, 'ship')).toBe('no')
    expect(await finds().choose(account, 'market')).toBe('done')
    expect((await finds().shelf(account))!.table).toBe('market')
    expect(await finds().wear(account, 'cow')).toBe('no')
    expect(await finds().wear(account, 'kraken')).toBe('done')
    expect(accounts.worn(account)).toEqual({ level: 1, stamp: 'kraken' })
    // Another server, or this one after a restart
    const other = new Accounts(database)
    expect(accounts.worn((await other.find(token))!)).toEqual({ level: 1, stamp: 'kraken' })
    expect(await finds().wear(account, null)).toBe('done')
    expect(accounts.worn(account)).toEqual({ level: 1 })
    // Another copy of the site sees it when it looks again.
    expect(other.worn((await other.find(token, { sure: true }))!)).toEqual({ level: 1 })
  })
  test('the very last find brings the last achievement, from a box too', async () => {
    const { account } = await somebody(), last = ids('garden')[0]!
    await rich(account, { boxes: 1, have: ALL.filter(id => id !== last), chosen: 'garden' })
    rolls = [1, 0, 0]
    expect(await open(account)).toMatchObject({ find: last, have: 12, achievements: ['find.first', 'picture.first', 'picture.all'] })
    expect((await sql`select from achievements where account = ${account.id}`).length).toBe(3)
  })
  test('with everything complete a box still opens', async () => {
    const { account } = await somebody()
    await rich(account, { boxes: 2, have: ALL })
    expect(await open(account)).toMatchObject({ spare: true, have: 12, spares: 1 })
    expect((await finds().shelf(account))!.table).toBeUndefined()
  })
  test('somebody new has ten empty pictures, and an account that goes takes everything along', async () => {
    const { account } = await somebody()
    expect(await finds().shelf(account)).toMatchObject({ boxes: [], spares: 0, table: 'drawer' })
    expect(await finds().open(account)).toBe('none')
    await rich(account, { boxes: 2, have: ['cow'] })
    expect(await accounts.remove(account, 'nine lives')).toBeUndefined()
    expect(await finds().open(account)).toBeUndefined()
    expect((await sql`select account from collectors where account = ${account.id} union all select account from boxes where account = ${account.id} union all select account from finds where account = ${account.id}`).length).toBe(0)
  })
})
