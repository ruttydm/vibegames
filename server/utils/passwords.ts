import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

/**
 * scrypt needs 16 MB and about a sixth of a second, on a thread of its own, so a battle that is on never waits for it.
 * One at a time: the server is small, and the games come first.
 */
const COST = { N: 2 ** 14, r: 8, p: 5 }, LINE = 8
let last: Promise<unknown> = Promise.resolve(), waiting = 0

function hash(password: string, salt: Buffer, cost = COST) {
  if (waiting >= LINE) return
  waiting++
  const work = last.then(() => new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, 32, { ...cost, maxmem: 64 * 2 ** 20 }, (error, key) => error ? reject(error) : resolve(key))
  })).finally(() => waiting--)
  last = work.catch(() => {})
  return work
}

/** What to keep of a password. Nothing when too many people are in line. */
export async function lock(password: string) {
  const salt = randomBytes(16), key = await hash(password, salt)
  return key && ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64url'), key.toString('base64url')].join('$')
}
// Somebody who doesn't exist takes as long as somebody who does.
const dummy = () => `scrypt$${COST.N}$${COST.r}$${COST.p}$${randomBytes(16).toString('base64url')}$${randomBytes(32).toString('base64url')}`
const NOBODY = dummy()
/** An unmatchable placeholder hash for passkey-only accounts, in a format older copies still read cleanly. */
export const unusable = () => dummy()
/** Does this password open it? Nothing when too many people are in line. */
export async function fits(password: string, kept = NOBODY) {
  const [, N, r, p, salt, key] = kept.split('$'), want = Buffer.from(key!, 'base64url')
  const got = await hash(password, Buffer.from(salt!, 'base64url'), { N: Number(N), r: Number(r), p: Number(p) })
  return got && timingSafeEqual(got, want)
}
