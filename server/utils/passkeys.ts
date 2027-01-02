import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
  type WebAuthnCredential
} from '@simplewebauthn/server'
import { cleanLabel, readCode, type AccountKeysInfo, type PasskeyInfo, type Refusal } from '../../app/utils/accounts'
import { SITE } from '../../app/utils/site'
import { accounts, goodName, hashSecret, newCode, newToken, type Account, type Accounts } from './accounts'
import { database, type Database } from './database'
import { unusable } from './passwords'

const RP_NAME = 'VibeGames'
const MAX_PASSKEYS = 10
const CHALLENGE_TTL = 5 * 60_000
const MAX_PENDING = 2000
const MAX_ID = 512
const VALID_TRANSPORTS = new Set(['ble', 'cable', 'hybrid', 'internal', 'nfc', 'smart-card', 'usb'])

function cleanTransports(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null
  const out = [...new Set(raw.filter((t): t is string => typeof t === 'string' && VALID_TRANSPORTS.has(t)))]
  return out.length ? out : null
}

export interface RelyingParty { rpID: string; origin: string }

/** Where a passkey belongs. In production it is always the live site; in dev it follows the browser's address. */
export function rpOf(event: H3Event): RelyingParty {
  const url = process.env.NUXT_PUBLIC_COPY ? new URL(SITE) : getRequestURL(event, { xForwardedHost: true, xForwardedProto: true })
  return { rpID: url.hostname, origin: url.origin }
}

type Pending =
  | { kind: 'new'; challenge: string; name: string; handle: Buffer; rp: RelyingParty; until: number }
  | { kind: 'login'; challenge: string; rp: RelyingParty; until: number }
  | { kind: 'add'; challenge: string; accountId: number; handle: Buffer; rp: RelyingParty; until: number }
  | { kind: 'recover'; challenge: string; accountId: number; spare: Buffer; handle: Buffer; rp: RelyingParty; until: number }
  | { kind: 'delete'; challenge: string; accountId: number; rp: RelyingParty; until: number }

export type BeginResult =
  | { ticket: string; options: PublicKeyCredentialCreationOptionsJSON }
  | { ticket: string; options: PublicKeyCredentialRequestOptionsJSON }

export type FinishResult =
  | { kind: 'new' | 'recover'; token: string; account: Account; code: string }
  | { kind: 'login'; token: string; account: Account }
  | { kind: 'add'; passkey: PasskeyInfo }
  | { kind: 'delete'; accountId: number }

interface PasskeyRow {
  id: string
  label: string
  backed_up: boolean
  created_at: string
  used_at: string
}

const toInfo = (row: PasskeyRow): PasskeyInfo => ({
  id: row.id,
  label: row.label,
  backedUp: row.backed_up,
  createdAt: row.created_at,
  usedAt: row.used_at
})

/** Passkeys (WebAuthn) alongside passwords. Keeps only public keys and coarse dates, never an email or device fingerprint. */
export class Passkeys {
  private pending = new Map<string, Pending>()
  constructor(private database: Database, private accounts: Accounts) {}

  async list(account: Account): Promise<AccountKeysInfo | undefined> {
    if (!this.accounts.open) return
    return this.database.ask(async (sql) => {
      const [acc] = await sql<{ has_password: boolean }[]>`select has_password from accounts where id = ${account.id}`
      if (!acc) return
      const rows = await sql<PasskeyRow[]>`
        select id, label, backed_up, created_at::text as created_at, used_at::text as used_at
        from passkeys where account = ${account.id} order by created_at asc, id asc`
      return { hasPassword: acc.has_password, passkeys: rows.map(toInfo) }
    })
  }

  async beginNew(name: unknown, rp: RelyingParty): Promise<BeginResult | Refusal> {
    if (!goodName(name)) return 'name'
    if (!this.accounts.open) return 'closed'
    const taken = await this.database.ask(sql => sql`select 1 from accounts where lower(name) = ${name.toLowerCase()}`)
    if (!taken) return 'closed'
    if (taken.length) return 'taken'
    const handle = randomBytes(16)
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: rp.rpID,
      userName: name,
      userDisplayName: name,
      userID: new Uint8Array(handle),
      attestationType: 'none',
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' }
    })
    return { ticket: this.save({ kind: 'new', challenge: options.challenge, name, handle, rp, until: Date.now() + CHALLENGE_TTL }), options }
  }

  async beginLogin(rp: RelyingParty): Promise<BeginResult | Refusal> {
    if (!this.accounts.open) return 'closed'
    const options = await generateAuthenticationOptions({
      rpID: rp.rpID,
      userVerification: 'preferred',
      allowCredentials: []
    })
    return { ticket: this.save({ kind: 'login', challenge: options.challenge, rp, until: Date.now() + CHALLENGE_TTL }), options }
  }

  async beginAdd(account: Account, rp: RelyingParty): Promise<BeginResult | Refusal> {
    if (!this.accounts.open) return 'closed'
    const state = await this.database.ask(async (sql) => {
      const [row] = await sql<{ handle: Buffer | null }[]>`select handle from accounts where id = ${account.id}`
      if (!row) return 'out' as const
      let handle = row.handle
      if (!handle) {
        const [updated] = await sql<{ handle: Buffer }[]>`
          update accounts set handle = coalesce(handle, ${randomBytes(16)}) where id = ${account.id} returning handle`
        if (!updated) return 'out' as const
        handle = updated.handle
      }
      const existing = await sql<{ id: string; transports: string[] | null }[]>`select id, transports from passkeys where account = ${account.id}`
      return { handle, existing }
    })
    if (!state) return 'closed'
    if (state === 'out') return 'out'
    if (state.existing.length >= MAX_PASSKEYS) return 'full'
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: rp.rpID,
      userName: account.name,
      userDisplayName: account.name,
      userID: new Uint8Array(state.handle),
      attestationType: 'none',
      excludeCredentials: state.existing.map(({ id, transports }) => ({ id, ...transports && { transports } })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' }
    })
    return { ticket: this.save({ kind: 'add', challenge: options.challenge, accountId: account.id, handle: state.handle, rp, until: Date.now() + CHALLENGE_TTL }), options }
  }

  async beginRecover(name: unknown, code: unknown, rp: RelyingParty): Promise<BeginResult | Refusal> {
    const typed = readCode(code)
    if (typeof name !== 'string' || typed.length !== 16) return 'wrong'
    if (!this.accounts.open) return 'closed'
    const rows = await this.database.ask(sql => sql<{ id: number; name: string; spare: Buffer | null; handle: Buffer | null }[]>`
      select id, name, spare, handle from accounts where lower(name) = ${name.trim().slice(0, 40).toLowerCase()}`)
    if (!rows) return 'closed'
    const row = rows[0], spare = hashSecret(typed)
    if (!row?.spare || !timingSafeEqual(row.spare, spare)) return 'wrong'
    const existing = await this.database.ask(sql => sql<{ id: string; transports: string[] | null }[]>`select id, transports from passkeys where account = ${row.id}`)
    if (!existing) return 'closed'
    if (existing.length >= MAX_PASSKEYS) return 'full'
    let handle = row.handle
    if (!handle) {
      const updated = await this.database.ask(sql => sql<{ handle: Buffer }[]>`
        update accounts set handle = coalesce(handle, ${randomBytes(16)}) where id = ${row.id} returning handle`)
      if (!updated) return 'closed'
      if (!updated[0]) return 'wrong'
      handle = updated[0].handle
    }
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: rp.rpID,
      userName: row.name,
      userDisplayName: row.name,
      userID: new Uint8Array(handle),
      attestationType: 'none',
      excludeCredentials: existing.map(({ id, transports }) => ({ id, ...transports && { transports } })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' }
    })
    return { ticket: this.save({ kind: 'recover', challenge: options.challenge, accountId: row.id, spare, handle, rp, until: Date.now() + CHALLENGE_TTL }), options }
  }

  async beginDelete(account: Account, rp: RelyingParty): Promise<BeginResult | Refusal> {
    if (!this.accounts.open) return 'closed'
    const existing = await this.database.ask(sql => sql<{ id: string; transports: string[] | null }[]>`select id, transports from passkeys where account = ${account.id}`)
    if (!existing) return 'closed'
    if (!existing.length) return 'passkey'
    const options = await generateAuthenticationOptions({
      rpID: rp.rpID,
      userVerification: 'preferred',
      allowCredentials: existing.map(({ id, transports }) => ({ id, ...transports && { transports } }))
    })
    return { ticket: this.save({ kind: 'delete', challenge: options.challenge, accountId: account.id, rp, until: Date.now() + CHALLENGE_TTL }), options }
  }

  async finish(ticket: unknown, response: unknown, { account, label }: { account?: Account; label?: unknown } = {}): Promise<FinishResult | Refusal> {
    const item = this.take(ticket)
    if (!item) return 'expired'
    if (!this.accounts.open) return 'closed'
    if (!response || typeof response !== 'object') return 'passkey'

    if (item.kind === 'add' || item.kind === 'delete') {
      if (!account || account.id !== item.accountId) return 'out'
    }

    if (item.kind === 'new' || item.kind === 'add' || item.kind === 'recover') {
      let verified
      try {
        verified = await verifyRegistrationResponse({
          response: response as RegistrationResponseJSON,
          expectedChallenge: item.challenge,
          expectedOrigin: item.rp.origin,
          expectedRPID: item.rp.rpID,
          requireUserVerification: false
        })
      } catch {
        return 'passkey'
      }
      if (!verified.verified) return 'passkey'
      const { credential, credentialBackedUp } = verified.registrationInfo
      if (!credential.id || credential.id.length > MAX_ID) return 'passkey'
      const publicKey = Buffer.from(credential.publicKey)
      const transports = cleanTransports(credential.transports)
      const safeLabel = cleanLabel(label) || 'Passkey'

      if (item.kind === 'new') {
        const code = newCode(), token = newToken()
        let dupe = false
        const done = await this.database.whole(async (sql) => {
          const [row] = await sql<{ id: number; name: string; sticks: number; stamp: string | null }[]>`
            insert into accounts (name, password, has_password, spare, handle)
            values (${item.name}, ${unusable()}, false, ${hashSecret(readCode(code))}, ${item.handle})
            on conflict do nothing returning id, name, sticks, stamp`
          if (!row) return 'taken' as const
          const [saved] = await sql`
            insert into passkeys (id, account, public_key, counter, transports, backed_up, label)
            values (${credential.id}, ${row.id}, ${publicKey}, ${credential.counter}, ${transports}, ${credentialBackedUp}, ${safeLabel})
            on conflict do nothing returning id`
          if (!saved) {
            dupe = true
            throw Object.assign(new Error('duplicate passkey'), { code: '23505' })
          }
          await sql`insert into sessions (token, account) values (${hashSecret(token)}, ${row.id})`
          return row
        })
        if (dupe) return 'passkey'
        if (!done) return 'closed'
        if (done === 'taken') return 'taken'
        return { kind: 'new', token, account: this.accounts.adopt(token, { id: done.id, name: done.name, sticks: done.sticks, stamp: done.stamp ?? undefined }), code }
      }

      if (item.kind === 'add') {
        const done = await this.database.whole(async (sql) => {
          const [acc] = await sql`select id from accounts where id = ${item.accountId} for update`
          if (!acc) return 'out' as const
          const [count] = await sql<{ n: number }[]>`select count(*)::int as n from passkeys where account = ${item.accountId}`
          if ((count?.n ?? 0) >= MAX_PASSKEYS) return 'full' as const
          const [saved] = await sql<PasskeyRow[]>`
            insert into passkeys (id, account, public_key, counter, transports, backed_up, label)
            values (${credential.id}, ${item.accountId}, ${publicKey}, ${credential.counter}, ${transports}, ${credentialBackedUp}, ${safeLabel})
            on conflict do nothing returning id, label, backed_up, created_at::text as created_at, used_at::text as used_at`
          return saved ?? ('passkey' as const)
        })
        if (!done) return 'closed'
        if (typeof done === 'string') return done
        return { kind: 'add', passkey: toInfo(done) }
      }

      // Recover with a new passkey: rotates the recovery code and logs out every other browser.
      const fresh = newCode(), token = newToken()
      let dupe = false
      const done = await this.database.whole(async (sql) => {
        const [acc] = await sql<{ id: number }[]>`select id from accounts where id = ${item.accountId} and spare = ${item.spare} for update`
        if (!acc) return 'wrong' as const
        const [count] = await sql<{ n: number }[]>`select count(*)::int as n from passkeys where account = ${acc.id}`
        if ((count?.n ?? 0) >= MAX_PASSKEYS) return 'full' as const
        const [row] = await sql<{ id: number; name: string; sticks: number; stamp: string | null }[]>`
          update accounts set spare = ${hashSecret(readCode(fresh))}, handle = coalesce(handle, ${item.handle})
          where id = ${acc.id}
          returning id, name, sticks, stamp`
        if (!row) return 'wrong' as const
        const [saved] = await sql`
          insert into passkeys (id, account, public_key, counter, transports, backed_up, label)
          values (${credential.id}, ${row.id}, ${publicKey}, ${credential.counter}, ${transports}, ${credentialBackedUp}, ${safeLabel})
          on conflict do nothing returning id`
        if (!saved) {
          dupe = true
          throw Object.assign(new Error('duplicate passkey'), { code: '23505' })
        }
        await sql`delete from sessions where account = ${row.id}`
        await sql`insert into sessions (token, account) values (${hashSecret(token)}, ${row.id})`
        return row
      })
      if (dupe) return 'passkey'
      if (!done) return 'closed'
      if (typeof done === 'string') return done
      return { kind: 'recover', token, account: this.accounts.adopt(token, { id: done.id, name: done.name, sticks: done.sticks, stamp: done.stamp ?? undefined }, { kick: true }), code: fresh }
    }

    // Authentication: 'login' or 'delete'
    const credId = (response as { id?: unknown }).id
    if (typeof credId !== 'string' || !credId || credId.length > MAX_ID) return 'passkey'
    const rows = await this.database.ask(sql => sql<{
      id: string; account: number; public_key: Buffer; counter: string | number; transports: string[] | null
      name: string; sticks: number; stamp: string | null
    }[]>`
      select p.id, p.account, p.public_key, p.counter, p.transports, a.name, a.sticks, a.stamp
      from passkeys p join accounts a on a.id = p.account where p.id = ${credId}`)
    if (!rows) return 'closed'
    const row = rows[0]
    if (!row) return 'passkey'
    if (item.kind === 'delete' && row.account !== item.accountId) return 'passkey'

    let verified
    try {
      verified = await verifyAuthenticationResponse({
        response: response as AuthenticationResponseJSON,
        expectedChallenge: item.challenge,
        expectedOrigin: item.rp.origin,
        expectedRPID: item.rp.rpID,
        requireUserVerification: false,
        credential: {
          id: row.id,
          publicKey: new Uint8Array(row.public_key),
          counter: Number(row.counter),
          transports: (row.transports ?? undefined) as WebAuthnCredential['transports']
        }
      })
    } catch {
      return 'passkey'
    }
    if (!verified.verified) return 'passkey'

    if (item.kind === 'delete') {
      if (!await this.database.ask(sql => sql`delete from accounts where id = ${account!.id}`)) return 'closed'
      this.accounts.drop(account!)
      return { kind: 'delete', accountId: account!.id }
    }

    const { newCounter, credentialBackedUp } = verified.authenticationInfo
    const token = newToken()
    const saved = await this.database.whole(async (sql) => {
      const [kept] = await sql<{ id: string }[]>`
        update passkeys set counter = greatest(counter, ${newCounter}), backed_up = ${credentialBackedUp}, used_at = current_date
        where id = ${row.id} returning id`
      if (!kept) return 'gone' as const
      await sql`insert into sessions (token, account) values (${hashSecret(token)}, ${row.account})`
      return 'ok' as const
    })
    if (!saved) return 'closed'
    if (saved === 'gone') return 'passkey'
    return { kind: 'login', token, account: this.accounts.adopt(token, { id: row.account, name: row.name, sticks: row.sticks, stamp: row.stamp ?? undefined }) }
  }

  /** Remove one passkey, as long as the account still has a password or another passkey to get in with. */
  async remove(account: Account, id: unknown): Promise<Refusal | undefined> {
    if (typeof id !== 'string' || !id || id.length > MAX_ID) return 'wrong'
    if (!this.accounts.open) return 'closed'
    const done = await this.database.whole(async (sql) => {
      const [acc] = await sql<{ has_password: boolean }[]>`select has_password from accounts where id = ${account.id} for update`
      if (!acc) return 'out' as const
      const rows = await sql<{ id: string }[]>`select id from passkeys where account = ${account.id}`
      if (!rows.some(r => r.id === id)) return 'wrong' as const
      if (!acc.has_password && rows.length <= 1) return 'last' as const
      await sql`delete from passkeys where id = ${id} and account = ${account.id}`
      return 'ok' as const
    })
    if (!done) return 'closed'
    return done === 'ok' ? undefined : done
  }

  private save(item: Pending) {
    const now = Date.now()
    for (const [key, value] of this.pending) if (value.until <= now) this.pending.delete(key)
    while (this.pending.size >= MAX_PENDING) {
      const oldest = this.pending.keys().next().value
      if (oldest === undefined) break
      this.pending.delete(oldest)
    }
    const ticket = randomBytes(24).toString('base64url')
    this.pending.set(ticket, item)
    return ticket
  }

  private take(ticket: unknown) {
    if (typeof ticket !== 'string' || !ticket || ticket.length > 64) return
    const item = this.pending.get(ticket)
    if (!item) return
    this.pending.delete(ticket)
    return item.until > Date.now() ? item : undefined
  }
}

export const passkeys = new Passkeys(database, accounts)
