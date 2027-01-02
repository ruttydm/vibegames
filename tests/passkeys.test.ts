import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import postgres from 'postgres'
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/server'
import { cleanLabel } from '../app/utils/accounts'
import { Accounts } from '../server/utils/accounts'
import { Database } from '../server/utils/database'
import { Passkeys, type RelyingParty } from '../server/utils/passkeys'
import { fits, unusable } from '../server/utils/passwords'

const RP: RelyingParty = { rpID: 'games.gingermedia.biz', origin: 'https://games.gingermedia.biz' }

const b64u = (buf: Buffer | Uint8Array) => Buffer.from(buf).toString('base64url')
const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest()

function cborBytes(buf: Buffer) {
  if (buf.length < 24) return Buffer.concat([Buffer.from([0x40 + buf.length]), buf])
  if (buf.length < 256) return Buffer.concat([Buffer.from([0x58, buf.length]), buf])
  const head = Buffer.alloc(3)
  head[0] = 0x59
  head.writeUInt16BE(buf.length, 1)
  return Buffer.concat([head, buf])
}

/** Minimal software WebAuthn ES256 authenticator for real end-to-end cryptographic verification. */
function makeAuthenticator({ backedUp = true } = {}) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string }
  const x = Buffer.from(jwk.x, 'base64url'), y = Buffer.from(jwk.y, 'base64url')
  const credId = randomBytes(16), id = b64u(credId)
  // COSE EC2 public key: { 1: 2 (EC2), 3: -7 (ES256), -1: 1 (P-256), -2: x, -3: y }
  const coseKey = Buffer.concat([
    Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21]), cborBytes(x),
    Buffer.from([0x22]), cborBytes(y)
  ])
  let counter = 0

  return {
    id,
    register(options: PublicKeyCredentialCreationOptionsJSON, origin = RP.origin, rpID = options.rp.id ?? RP.rpID) {
      const flags = 0x45 | (backedUp ? 0x18 : 0) // UP + UV + AT (+ BE/BS)
      const count = Buffer.alloc(4)
      count.writeUInt32BE(counter, 0)
      const len = Buffer.alloc(2)
      len.writeUInt16BE(credId.length, 0)
      const authData = Buffer.concat([sha256(rpID), Buffer.from([flags]), count, Buffer.alloc(16), len, credId, coseKey])
      // CBOR { "fmt": "none", "attStmt": {}, "authData": authData }
      const attestationObject = Buffer.concat([
        Buffer.from('a363666d74646e6f6e656761747453746d74a0686175746844617461', 'hex'),
        cborBytes(authData)
      ])
      const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: options.challenge, origin, crossOrigin: false }))
      return {
        id,
        rawId: id,
        type: 'public-key' as const,
        response: {
          clientDataJSON: b64u(clientDataJSON),
          attestationObject: b64u(attestationObject),
          transports: ['internal', 'hybrid']
        },
        clientExtensionResults: {}
      }
    },
    authenticate(options: PublicKeyCredentialRequestOptionsJSON, { origin = RP.origin, rpID = options.rpId ?? RP.rpID, bump = 0 } = {}) {
      counter += bump
      const flags = 0x05 | (backedUp ? 0x18 : 0) // UP + UV (+ BE/BS)
      const count = Buffer.alloc(4)
      count.writeUInt32BE(counter, 0)
      const authData = Buffer.concat([sha256(rpID), Buffer.from([flags]), count])
      const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: options.challenge, origin, crossOrigin: false }))
      const signature = sign('sha256', Buffer.concat([authData, sha256(clientDataJSON)]), privateKey)
      return {
        id,
        rawId: id,
        type: 'public-key' as const,
        response: {
          authenticatorData: b64u(authData),
          clientDataJSON: b64u(clientDataJSON),
          signature: b64u(signature)
        },
        clientExtensionResults: {}
      }
    }
  }
}

test('passkey labels strip control characters and stay short', () => {
  expect(cleanLabel('  Mac\u0000Book\n ')).toBe('MacBook')
  expect(cleanLabel('x'.repeat(80)).length).toBe(40)
  expect(cleanLabel(123)).toBe('')
})

test('unusable password placeholders are valid scrypt strings that match nothing', async () => {
  const placeholder = unusable()
  expect(placeholder).toMatch(/^scrypt\$16384\$8\$5\$[\w-]{22}\$[\w-]{43}$/)
  expect(await fits('anything at all', placeholder)).toBe(false)
})

test('without a database passkeys refuse cleanly', async () => {
  const db = new Database(undefined), accounts = new Accounts(db), passkeys = new Passkeys(db, accounts)
  expect(await passkeys.beginNew('Kestrel', RP)).toBe('closed')
  expect(await passkeys.beginLogin(RP)).toBe('closed')
  expect(await passkeys.finish('missing', {})).toBe('expired')
})

const url = process.env.DATABASE_URL
describe.skipIf(!url)('passkeys with a database', () => {
  const schema = 'test_' + crypto.randomUUID().slice(0, 8)
  let sql: postgres.Sql, database: Database, accounts: Accounts, passkeys: Passkeys
  const again = () => new Accounts(database)

  beforeAll(async () => {
    sql = postgres(url!, { max: 1, onnotice: () => {}, connection: { search_path: schema } })
    await sql`create schema ${sql(schema)}`
    database = new Database(url, { schema })
    await database.start()
    accounts = new Accounts(database)
    passkeys = new Passkeys(database, accounts)
  })
  afterAll(async () => {
    await database.stop()
    await sql`drop schema ${sql(schema)} cascade`
    await sql.end()
  })

  const ok = <T>(result: T | string): T => {
    if (typeof result === 'string') throw new Error('unexpected refusal: ' + result)
    return result
  }

  test('make a passkey-only account, log in without a username, and reject password login', async () => {
    const auth = makeAuthenticator({ backedUp: true })
    expect(await passkeys.beginNew('ab', RP)).toBe('name')

    const begun = ok(await passkeys.beginNew('Finch', RP))
    const reg = auth.register(begun.options as PublicKeyCredentialCreationOptionsJSON)
    const created = ok(await passkeys.finish(begun.ticket, reg, { label: 'Mac' }))
    expect(created.kind).toBe('new')
    if (created.kind !== 'new') throw new Error('expected new')
    expect(created.account.name).toBe('Finch')
    expect(created.code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/)

    // Ticket is single-use
    expect(await passkeys.finish(begun.ticket, reg)).toBe('expired')
    // Username is taken
    expect(await passkeys.beginNew('finch', RP)).toBe('taken')
    // Password login & password deletion refuse cleanly for a passkey-only account
    expect(await accounts.login('Finch', 'nine lives')).toBe('wrong')
    expect(await accounts.remove(created.account, 'nine lives')).toBe('wrong')

    // List keys
    const listed = await passkeys.list(created.account)
    expect(listed?.hasPassword).toBe(false)
    expect(listed?.passkeys).toHaveLength(1)
    expect(listed?.passkeys[0]!.label).toBe('Mac')
    expect(listed?.passkeys[0]!.backedUp).toBe(true)

    // Discoverable login (no username)
    const loginBegun = ok(await passkeys.beginLogin(RP))
    const assertion = auth.authenticate(loginBegun.options as PublicKeyCredentialRequestOptionsJSON, { bump: 1 })
    const loggedIn = ok(await passkeys.finish(loginBegun.ticket, assertion))
    expect(loggedIn.kind).toBe('login')
    if (loggedIn.kind !== 'login') throw new Error('expected login')
    expect(loggedIn.account.name).toBe('Finch')
    expect((await again().find(loggedIn.token))?.name).toBe('Finch')

    // Wrong origin is rejected
    const badOrigin = ok(await passkeys.beginLogin(RP))
    expect(await passkeys.finish(badOrigin.ticket, auth.authenticate(badOrigin.options as PublicKeyCredentialRequestOptionsJSON, { origin: 'https://evil.example', bump: 1 }))).toBe('passkey')

    // Unknown passkey is rejected
    const stranger = makeAuthenticator()
    const badKey = ok(await passkeys.beginLogin(RP))
    expect(await passkeys.finish(badKey.ticket, stranger.authenticate(badKey.options as PublicKeyCredentialRequestOptionsJSON))).toBe('passkey')
  })

  test('cannot remove the last sign-in method, and adding a second passkey or password unlocks removal', async () => {
    const first = makeAuthenticator({ backedUp: false }), second = makeAuthenticator({ backedUp: true })
    const begun = ok(await passkeys.beginNew('Starling', RP))
    const created = ok(await passkeys.finish(begun.ticket, first.register(begun.options as PublicKeyCredentialCreationOptionsJSON), { label: 'iPhone' }))
    if (created.kind !== 'new') throw new Error('expected new')

    // Cannot remove sole passkey when no password is set
    expect(await passkeys.remove(created.account, first.id)).toBe('last')

    // Add a second passkey
    const addBegun = ok(await passkeys.beginAdd(created.account, RP))
    const added = ok(await passkeys.finish(addBegun.ticket, second.register(addBegun.options as PublicKeyCredentialCreationOptionsJSON), { account: created.account, label: 'Mac' }))
    expect(added.kind).toBe('add')
    expect((await passkeys.list(created.account))?.passkeys).toHaveLength(2)

    // Now the first can be removed, leaving the second as the last one
    expect(await passkeys.remove(created.account, first.id)).toBeUndefined()
    expect(await passkeys.remove(created.account, second.id)).toBe('last')

    // Adding a password unlocks removing the remaining passkey
    ok(await accounts.change(created.token, created.account, 'ten lives of a starling'))
    expect((await passkeys.list(created.account))?.hasPassword).toBe(true)
    expect(await passkeys.remove(created.account, second.id)).toBeUndefined()
    expect((await passkeys.list(created.account))?.passkeys).toHaveLength(0)
    expect(typeof await accounts.login('Starling', 'ten lives of a starling')).toBe('object')
  })

  test('existing password accounts can add a passkey and log in with it', async () => {
    const made = ok(await accounts.create('Wren', 'nine lives of a wren'))
    const before = await passkeys.list(made.account)
    expect(before).toEqual({ hasPassword: true, passkeys: [] })

    const auth = makeAuthenticator()
    const begun = ok(await passkeys.beginAdd(made.account, RP))
    const added = ok(await passkeys.finish(begun.ticket, auth.register(begun.options as PublicKeyCredentialCreationOptionsJSON), { account: made.account, label: 'Windows' }))
    if (added.kind !== 'add') throw new Error('expected add')
    expect(added.passkey.label).toBe('Windows')

    // Wrong account cannot finish another account's add ticket
    const other = ok(await accounts.create('Robin', 'nine lives of a robin'))
    const otherBegun = ok(await passkeys.beginAdd(made.account, RP))
    expect(await passkeys.finish(otherBegun.ticket, makeAuthenticator().register(otherBegun.options as PublicKeyCredentialCreationOptionsJSON), { account: other.account })).toBe('out')

    // Log in with the added passkey
    const loginBegun = ok(await passkeys.beginLogin(RP))
    const loggedIn = ok(await passkeys.finish(loginBegun.ticket, auth.authenticate(loginBegun.options as PublicKeyCredentialRequestOptionsJSON)))
    expect(loggedIn.kind).toBe('login')
    if (loggedIn.kind === 'login') expect(loggedIn.account.name).toBe('Wren')
  })

  test('recovery code can register a new passkey, rotate the code, and kick old sessions', async () => {
    const original = makeAuthenticator(), replacement = makeAuthenticator()
    const begun = ok(await passkeys.beginNew('Lark', RP))
    const created = ok(await passkeys.finish(begun.ticket, original.register(begun.options as PublicKeyCredentialCreationOptionsJSON)))
    if (created.kind !== 'new') throw new Error('expected new')

    expect(await passkeys.beginRecover('Lark', 'AAAA-AAAA-AAAA-AAAA', RP)).toBe('wrong')
    const recBegun = ok(await passkeys.beginRecover('lark', created.code, RP))
    const recovered = ok(await passkeys.finish(recBegun.ticket, replacement.register(recBegun.options as PublicKeyCredentialCreationOptionsJSON), { label: 'New phone' }))
    expect(recovered.kind).toBe('recover')
    if (recovered.kind !== 'recover') throw new Error('expected recover')

    expect(recovered.code).not.toBe(created.code)
    expect(await accounts.find(created.token)).toBeUndefined()
    expect((await again().find(recovered.token))?.name).toBe('Lark')
    expect(await passkeys.beginRecover('Lark', created.code, RP)).toBe('wrong')

    const loginBegun = ok(await passkeys.beginLogin(RP))
    const loggedIn = ok(await passkeys.finish(loginBegun.ticket, replacement.authenticate(loginBegun.options as PublicKeyCredentialRequestOptionsJSON)))
    expect(loggedIn.kind).toBe('login')
  })

  test('deleting a passkey-only account requires its own passkey and cascades everything', async () => {
    const owner = makeAuthenticator(), intruder = makeAuthenticator()
    const b1 = ok(await passkeys.beginNew('Swift', RP))
    const swift = ok(await passkeys.finish(b1.ticket, owner.register(b1.options as PublicKeyCredentialCreationOptionsJSON)))
    if (swift.kind !== 'new') throw new Error('expected new')

    const b2 = ok(await passkeys.beginNew('Tern', RP))
    ok(await passkeys.finish(b2.ticket, intruder.register(b2.options as PublicKeyCredentialCreationOptionsJSON)))

    // Another account's passkey cannot confirm deletion
    const delBad = ok(await passkeys.beginDelete(swift.account, RP))
    expect(await passkeys.finish(delBad.ticket, intruder.authenticate(delBad.options as PublicKeyCredentialRequestOptionsJSON), { account: swift.account })).toBe('passkey')

    // Owner's passkey confirms deletion
    const delOk = ok(await passkeys.beginDelete(swift.account, RP))
    const deleted = ok(await passkeys.finish(delOk.ticket, owner.authenticate(delOk.options as PublicKeyCredentialRequestOptionsJSON), { account: swift.account }))
    expect(deleted).toEqual({ kind: 'delete', accountId: swift.account.id })
    expect(swift.account.gone).toBe(true)
    expect(await accounts.find(swift.token)).toBeUndefined()
    expect((await sql`select count(*)::int as n from passkeys where account = ${swift.account.id}`)[0]!.n).toBe(0)
  })
})
