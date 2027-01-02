import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import postgres from 'postgres'
import { checkPassword } from '../app/utils/accounts'
import { Accounts, COOKIE, goodName, tokenIn, type Account } from '../server/utils/accounts'
import { Database } from '../server/utils/database'
import { fits, lock } from '../server/utils/passwords'

test('a name is short, plain and fit for everybody', () => {
  for (const good of ['Kestrel', 'moss_cat', 'A-1', 'x'.repeat(16)]) expect(goodName(good)).toBe(true)
  for (const bad of ['ab', 'x'.repeat(17), 'two words', 'é'.repeat(4), 'a@b.co', '<b>', '', undefined, 7, 'Player', 'admin', 'VibeGames', 'fuck_you', 'h1tler']) expect(goodName(bad)).toBe(false)
})
test('a password is long enough and not the first one to guess', () => {
  expect(checkPassword('Kestrel', 'nine lives of a teapot')).toBeUndefined()
  for (const [password, why] of [['short', 'password'], ['x'.repeat(201), 'password'], [undefined, 'password'], ['Password', 'common'], ['12345678', 'common'], ['aaaaaaaaaa', 'common']] as const) expect(checkPassword('Kestrel', password)).toBe(why)
  expect(checkPassword('longer_name', 'Longer_Name')).toBe('common')
})
test('what we keep of a password is different every time and opens for that password only', async () => {
  const one = (await lock('nine lives'))!, two = (await lock('nine lives'))!
  expect(one).toMatch(/^scrypt\$16384\$8\$5\$[\w-]{22}\$[\w-]{43}$/)
  expect(one).not.toBe(two)
  expect([await fits('nine lives', one), await fits('nine lives', two), await fits('Nine lives', one), await fits('nine lives')]).toEqual([true, true, false, false])
  // The same letters, typed on another keyboard
  expect(await fits('caf\u00e9 au lait', (await lock('cafe\u0301 au lait'))!)).toBe(true)
})
test('a crowd at the door is turned away, and the line moves on after that', async () => {
  const crowd = await Promise.all(Array.from({ length: 11 }, () => lock('nine lives')))
  expect(crowd.filter(Boolean).length).toBe(8)
  expect(await lock('nine lives')).toBeString()
})
test('the token comes out of a cookie header, and nothing else does', () => {
  const token = 'a'.repeat(43)
  expect(tokenIn(`x=1; ${COOKIE}=${token}; y=2`)).toBe(token)
  for (const header of [undefined, null, '', `${COOKIE}=short`, `${COOKIE}=${'a'.repeat(44)}`, `not${COOKIE}=${token}`]) expect(tokenIn(header)).toBeUndefined()
})
test('without a database nobody gets in, and nothing breaks', async () => {
  const accounts = new Accounts(new Database(undefined))
  expect(await accounts.create('Kestrel', 'nine lives')).toBe('closed')
  expect(await accounts.login('Kestrel', 'nine lives')).toBe('closed')
  expect(await accounts.find('a'.repeat(43))).toBeUndefined()
})

const url = process.env.DATABASE_URL
describe.skipIf(!url)('with a database', () => {
  const schema = 'test_' + crypto.randomUUID().slice(0, 8)
  let sql: postgres.Sql, database: Database, accounts: Accounts
  /** The server after a restart: nothing in memory */
  const again = () => new Accounts(database)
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
  const made = (result: Awaited<ReturnType<Accounts['create']>>) => {
    if (typeof result === 'string') throw new Error(result)
    return result
  }

  test('make one, come back, and nobody else gets the name', async () => {
    const { token, account } = made(await accounts.create('Kestrel', 'nine lives'))
    expect(account.name).toBe('Kestrel')
    expect(accounts.peek(token)).toBe(account)
    expect(await again().find(token)).toEqual(account)
    expect(await accounts.create('kestrel', 'other words')).toBe('taken')
    const both = await Promise.all([accounts.create('Twin', 'nine lives'), accounts.create('twin', 'nine lives')])
    expect(both.filter(result => result === 'taken').length).toBe(1)
  })
  test('logging in works in any case, and says the same about a wrong name and a wrong password', async () => {
    const { token, account } = made(await accounts.login(' KESTREL ', 'nine lives'))
    expect(account.name).toBe('Kestrel')
    expect(await accounts.login('Kestrel', 'nine live')).toBe('wrong')
    expect(await accounts.login('Nobody', 'nine lives')).toBe('wrong')
    expect(await accounts.login(`' or 1=1 --`, 'nine lives')).toBe('wrong')
    await accounts.logout(token)
    expect([accounts.peek(token), await accounts.find(token), await again().find(token)]).toEqual([undefined, undefined, undefined])
  })
  test('a new password logs every other browser out, and this one stays', async () => {
    const here = made(await accounts.login('Kestrel', 'nine lives')), there = made(await accounts.login('Kestrel', 'nine lives'))
    expect(there.account).toBe(here.account)
    expect(await accounts.change(here.token, here.account, 'short')).toBe('password')
    // Somebody who knew the old password may have made a code with it. That one stops working too.
    const old = await accounts.spare(here.account), done = await accounts.change(here.token, here.account, 'ten lives now')
    if (typeof done === 'string') throw new Error(done)
    expect(await accounts.recover('Kestrel', old, 'ten lives now')).toBe('wrong')
    expect([(await accounts.find(here.token))?.name, await accounts.find(there.token), (await again().find(here.token))?.name]).toEqual(['Kestrel', undefined, 'Kestrel'])
    expect([await accounts.login('Kestrel', 'nine lives'), typeof await accounts.login('Kestrel', 'ten lives now')]).toEqual(['wrong', 'object'])
    expect(typeof await accounts.recover('Kestrel', done.code, 'ten lives now')).toBe('object')
  })
  test('the recovery code opens the account once, sets a new password, and logs everybody else out', async () => {
    const { code, token } = made(await accounts.create('Heron', 'nine lives'))
    expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/)
    expect(await accounts.recover('Heron', 'AAAA-AAAA-AAAA-AAAA', 'ten lives now')).toBe('wrong')
    expect(await accounts.recover('Kestrel', code, 'ten lives now')).toBe('wrong')
    expect(await accounts.recover('Heron', code, 'short')).toBe('password')
    // However they wrote it down
    const back = made(await accounts.recover(' heron', code!.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l'), 'ten lives now'))
    expect(back.code).not.toBe(code)
    expect([await accounts.find(token), (await again().find(back.token))?.name]).toEqual([undefined, 'Heron'])
    expect([await accounts.recover('Heron', code, 'ten lives now'), await accounts.login('Heron', 'nine lives'), typeof await accounts.login('Heron', 'ten lives now')]).toEqual(['wrong', 'wrong', 'object'])
    const fresh = await accounts.spare(back.account)
    expect([await accounts.recover('Heron', back.code, 'nine lives more'), typeof await accounts.recover('Heron', fresh, 'nine lives more')]).toEqual(['wrong', 'object'])
  })
  test('another copy of the site soon notices a logout, and asks first when it matters', async () => {
    const other = again(), { token } = made(await accounts.login('Kestrel', 'ten lives now'))
    expect((await other.find(token))?.name).toBe('Kestrel')
    await accounts.logout(token)
    expect((await other.find(token))?.name).toBe('Kestrel')
    expect(await other.find(token, { sure: true })).toBeUndefined()
    expect(other.peek(token)).toBeUndefined()
  })
  test('nothing in the tables can be read as a password, a token or an address', async () => {
    const { token } = made(await accounts.login('Kestrel', 'ten lives now'))
    expect(JSON.stringify([await sql`select * from accounts`, (await sql`select * from sessions`).map(({ token }) => Buffer.from(token).toString('base64url'))])).not.toMatch(new RegExp(`lives|${token}`))
    const columns = await sql`select table_name || '.' || column_name as place from information_schema.columns where table_schema = ${schema} and table_name in ('accounts', 'sessions', 'passkeys') order by 1`
    expect(columns.map(({ place }) => place)).toEqual([
      'accounts.handle', 'accounts.has_password', 'accounts.id', 'accounts.joined', 'accounts.name', 'accounts.password', 'accounts.spare', 'accounts.stamp', 'accounts.sticks',
      'passkeys.account', 'passkeys.backed_up', 'passkeys.counter', 'passkeys.created_at', 'passkeys.id', 'passkeys.label', 'passkeys.public_key', 'passkeys.transports', 'passkeys.used_at',
      'sessions.account', 'sessions.token', 'sessions.used'
    ])
  })
  test('deleting needs the password, and takes everything', async () => {
    const { token, account } = made(await accounts.login('Kestrel', 'ten lives now'))
    expect(await accounts.remove(account, 'nine lives')).toBe('wrong')
    expect(await accounts.remove(account, 'ten lives now')).toBeUndefined()
    expect(account.gone).toBe(true)
    expect([accounts.peek(token), await accounts.find(token)]).toEqual([undefined, undefined])
    expect((await sql`select count(*)::int as n from sessions where account = ${account.id}`)[0]!.n).toBe(0)
    expect(await accounts.login('Kestrel', 'ten lives now')).toBe('wrong')
  })
  test('browsers that nobody used for over a year are forgotten, and a visit counts as use', async () => {
    const old = made(await accounts.create('Oldie', 'nine lives')), used = made(await accounts.login('Oldie', 'nine lives'))
    await sql`update sessions set used = current_date - 401 where account = ${old.account.id}`
    await again().find(used.token)
    await accounts.sweep()
    expect([await again().find(old.token), (await again().find(used.token) as Account).name]).toEqual([undefined, 'Oldie'])
  })
})
