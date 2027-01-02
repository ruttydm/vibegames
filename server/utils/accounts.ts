import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { Peer } from 'crossws'
import { NAME, SIGNS, checkPassword, readCode, type Me, type Refusal } from '../../app/utils/accounts'
import { levelOf, type Worn } from '../../app/utils/levels'
import { database, type Database } from './database'
import { publicName } from './names'
import { fits, lock } from './passwords'
import { Limit } from './ratings'

/** Somebody who is logged in. Every screen of theirs shares this one object. */
export interface Account { id: number; name: string; /** Every stick they ever got; their level follows from it */ sticks: number; /** The find they wear beside their name */ stamp?: string; /** Deleted: nothing may be saved for them any more. */ gone?: boolean }

export const COOKIE = '__Host-player'
const TOKEN = /^[\w-]{43}$/
const MINUTE = 60000
const OURS = ['player', 'computer', 'admin', 'administrator', 'moderator', 'vibegames', 'system', 'support', 'guest', 'gast']
/** Logged-in browsers we remember, so a room knows who comes in without asking the database. */
const SEATS = 4000
export const hashSecret = (token: string) => createHash('sha256').update(token).digest()

/** A recovery code is long and random, so a plain hash keeps it safe: nobody can try them all. */
export const newCode = () => [...randomBytes(16)].map((byte, i) => (i && i % 4 === 0 ? '-' : '') + SIGNS[byte & 31]).join('')
export const newToken = () => randomBytes(32).toString('base64url')
export interface Entry { token: string; account: Account; /** To write down: it opens the account when the password is lost. We can't show it again. */ code?: string }

/** A name everybody may see, with nothing in it to trip over. */
export const goodName = (name: unknown): name is string => typeof name === 'string' && NAME.test(name) && publicName(name) === name && !OURS.includes(name.toLowerCase())

/** HTTP status codes for account and passkey refusals, shared across account routes. */
export const REFUSAL_STATUS: Record<Refusal, number> = {
  name: 400, taken: 409, password: 400, common: 400, wrong: 403, often: 429, busy: 503, closed: 503, out: 401,
  passkey: 403, expired: 400, last: 409, full: 409
}

/** The token in a Cookie header */
export function tokenIn(header: string | null | undefined) {
  const token = header?.split(/;\s*/).find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
  return token && TOKEN.test(token) ? token : undefined
}

/** Accounts of a name and a password. Nobody needs one to play, and without the database everybody is a guest. */
export class Accounts {
  private seats = new Map<string, Account>()
  /** When the database last said that a browser is logged in. Another copy of the site may have logged it out since. */
  private seen = new Map<string, number>()
  private people = new Map<number, Account>()
  constructor(private database: Database) {}
  get open() {
    return this.database.open
  }

  async create(name: unknown, password: unknown): Promise<Entry | Refusal> {
    if (!goodName(name)) return 'name'
    const wrong = checkPassword(name, password)
    if (wrong) return wrong
    if (!this.open) return 'closed'
    const taken = await this.database.ask(sql => sql`select 1 from accounts where lower(name) = ${name.toLowerCase()}`)
    if (!taken) return 'closed'
    if (taken.length) return 'taken'
    const locked = await lock(password as string)
    if (!locked) return 'busy'
    const code = newCode()
    const rows = await this.database.ask(sql => sql`insert into accounts (name, password, spare) values (${name}, ${locked}, ${hashSecret(readCode(code))}) on conflict do nothing returning id, name, sticks, stamp`)
    if (!rows) return 'closed'
    return rows[0] ? this.enter(rows[0] as unknown as Account, code) : 'taken'
  }
  /** Back in without the password. The code works once: whoever comes in with it gets a new one, and everywhere else is logged out. */
  async recover(name: unknown, code: unknown, password: unknown): Promise<Entry | Refusal> {
    const typed = readCode(code)
    if (typeof name !== 'string' || typed.length !== 16) return 'wrong'
    const rows = await this.database.ask(sql => sql`select id, name, sticks, stamp, spare from accounts where lower(name) = ${name.trim().slice(0, 40).toLowerCase()}`)
    if (!rows) return 'closed'
    const row = rows[0], spare = hashSecret(typed)
    if (!row?.spare || !timingSafeEqual(row.spare, spare)) return 'wrong'
    const wrong = checkPassword(row.name, password)
    if (wrong) return wrong
    const locked = await lock(password as string)
    if (!locked) return 'busy'
    const fresh = newCode(), token = newToken()
    // All of it or nothing: the code only stops working when they really are in.
    const done = await this.database.whole(async (sql) => {
      const [own] = await sql`update accounts set password = ${locked}, has_password = true, spare = ${hashSecret(readCode(fresh))} where id = ${row.id} and spare = ${spare} returning id`
      if (!own) return 'no'
      await sql`delete from sessions where account = ${row.id}`
      await sql`insert into sessions (token, account) values (${hashSecret(token)}, ${row.id})`
      return 'yes'
    })
    if (!done) return 'closed'
    if (done === 'no') return 'wrong'
    return { token, account: this.adopt(token, { id: row.id, name: row.name, sticks: row.sticks, stamp: row.stamp }, { kick: true }), code: fresh }
  }
  /** A new recovery code. The one before it stops working. */
  async spare(account: Account): Promise<string | undefined> {
    const code = newCode()
    return await this.database.ask(sql => sql`update accounts set spare = ${hashSecret(readCode(code))} where id = ${account.id}`) ? code : undefined
  }
  async login(name: unknown, password: unknown): Promise<Entry | Refusal> {
    if (typeof name !== 'string' || typeof password !== 'string' || password.length > 1000) return 'wrong'
    const rows = await this.database.ask(sql => sql`select id, name, password, has_password, sticks, stamp from accounts where lower(name) = ${name.trim().slice(0, 40).toLowerCase()}`)
    if (!rows) return 'closed'
    const row = rows[0]
    const right = await fits(password, row?.has_password ? row.password : undefined)
    if (right === undefined) return 'busy'
    return right && row?.has_password ? this.enter({ id: row.id, name: row.name, sticks: row.sticks, stamp: row.stamp }) : 'wrong'
  }
  /** Who a browser belongs to. `undefined` when it isn't logged in, or when we can't know now. */
  async find(token: string | undefined, { sure = false } = {}): Promise<Account | undefined> {
    if (!token) return
    const known = this.peek(token), seat = hashSecret(token).toString('hex')
    if (known && !sure && Date.now() - (this.seen.get(seat) ?? 0) < MINUTE) return known
    const rows = await this.database.ask(sql => sql`
      with seen as (update sessions set used = current_date where token = ${hashSecret(token)} and used < current_date)
      select id, name, sticks, stamp from sessions join accounts on accounts.id = account where token = ${hashSecret(token)}`)
    if (!rows) return known
    if (rows[0]) return this.remember(token, rows[0] as unknown as Account)
    this.seats.delete(seat)
    this.seen.delete(seat)
  }
  /** The same from memory, for a room that can't wait. */
  peek(token: string | undefined) {
    return token ? this.seats.get(hashSecret(token).toString('hex')) : undefined
  }
  async logout(token: string) {
    const seat = hashSecret(token).toString('hex')
    this.seats.delete(seat)
    this.seen.delete(seat)
    return !!await this.database.ask(sql => sql`delete from sessions where token = ${hashSecret(token)}`)
  }
  /** A new password. Every other browser has to log in again, and the recovery code they may have made stops working: here is a new one. */
  async change(token: string, account: Account, password: unknown): Promise<{ code: string } | Refusal> {
    const wrong = checkPassword(account.name, password)
    if (wrong) return wrong
    const locked = await lock(password as string)
    if (!locked) return 'busy'
    const code = newCode()
    const done = await this.database.whole(async (sql) => {
      await sql`update accounts set password = ${locked}, has_password = true, spare = ${hashSecret(readCode(code))} where id = ${account.id}`
      await sql`delete from sessions where account = ${account.id} and token <> ${hashSecret(token)}`
      return true
    })
    if (!done) return 'closed'
    this.leave(account, hashSecret(token).toString('hex'))
    return { code }
  }
  /** Everything about somebody goes, at once. */
  async remove(account: Account, password: unknown): Promise<Refusal | undefined> {
    if (typeof password !== 'string' || password.length > 1000) return 'wrong'
    const rows = await this.database.ask(sql => sql`select password, has_password from accounts where id = ${account.id}`)
    if (!rows) return 'closed'
    const row = rows[0]
    if (!row?.has_password) return 'wrong'
    const right = await fits(password, row.password)
    if (right === undefined) return 'busy'
    if (!right) return 'wrong'
    if (!await this.database.ask(sql => sql`delete from accounts where id = ${account.id}`)) return 'closed'
    this.drop(account)
  }
  /** Remember a session created inside a transaction, optionally kicking out older in-memory seats for this account. */
  adopt(token: string, row: Account, { kick = false } = {}) {
    if (kick) {
      const known = this.people.get(row.id)
      if (known) this.leave(known)
    }
    return this.remember(token, row)
  }
  /** Mark an account deleted and forget every in-memory session for it. */
  drop(account: Account) {
    account.gone = true
    this.people.delete(account.id)
    this.leave(account)
  }
  /** Browsers that nobody used for over a year. */
  sweep() {
    return this.database.ask(sql => sql`delete from sessions where used < current_date - 400`)
  }
  me = ({ name, sticks }: Account): Me => ({ name, sticks })
  /** What others see beside their name */
  worn = ({ sticks, stamp }: Account): Worn => ({ level: levelOf(sticks).level, ...stamp && { stamp } })
  /** Who sits at the other end of a socket, or nobody for a guest */
  at = (peer: Peer) => this.peek(tokenIn(peer.request?.headers.get('cookie')))

  private async enter(row: Account, code?: string) {
    const token = newToken()
    if (!await this.database.ask(sql => sql`insert into sessions (token, account) values (${hashSecret(token)}, ${row.id})`)) return 'closed' as const
    return { token, account: this.remember(token, row), ...code && { code } }
  }
  private remember(token: string, row: Account) {
    const account = Object.assign(this.people.get(row.id) ?? {}, row), seat = hashSecret(token).toString('hex')
    this.people.set(row.id, account)
    this.seats.set(seat, account)
    this.seen.set(seat, Date.now())
    if (this.seats.size > SEATS) {
      const oldest = this.seats.keys().next().value!
      this.seats.delete(oldest)
      this.seen.delete(oldest)
      const here = new Set(this.seats.values())
      for (const [id, other] of this.people) if (!here.has(other)) this.people.delete(id)
    }
    return account
  }
  private leave(account: Account, except?: string) {
    for (const [seat, other] of this.seats) if (other === account && seat !== except) {
      this.seats.delete(seat)
      this.seen.delete(seat)
    }
  }
}

export const accounts = new Accounts(database)
/** Guessing a password: so many tries for one name from one address, and for one address. A party logs in behind one address too. */
export const tries = new Limit(6, 2000, 10 * 60000)
export const doors = new Limit(30, 2000, 10 * 60000)
export const births = new Limit(20, 300, 60 * 60000)
/** Passkey login challenges (including background autofill) and authenticated passkey edits on /me */
export const passkeyStarts = new Limit(120, 2000, 10 * 60000)
export const keyEdits = new Limit(30, 2000, 10 * 60000)
