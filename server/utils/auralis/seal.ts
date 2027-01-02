import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { revive, type Hero } from '../../../app/games/auralis/hero'

/**
 * A guest's hero is kept in their own browser, and nothing about them on the server. It is sealed, so what comes back is what
 * we gave. The key follows from the address of the database, so every copy of the site has the same one and there is nothing to keep.
 */
const keyOf = (address: string) => createHash('sha256').update('auralis seal ' + address).digest()
const KEY = keyOf(process.env.DATABASE_URL ?? randomBytes(16).toString('hex'))
/** After a change of that address, heroes that were sealed with the one before still come in (DEPLOYMENT.md). */
const BEFORE = process.env.DATABASE_URL_BEFORE ? keyOf(process.env.DATABASE_URL_BEFORE) : undefined
const sign = (body: Buffer, key = KEY) => createHmac('sha256', key).update(body).digest().subarray(0, 18)

export function seal(hero: Hero) {
  const body = deflateRawSync(JSON.stringify(hero))
  return Buffer.concat([sign(body), body]).toString('base64url')
}
export function unseal(text: unknown): Hero | undefined {
  if (typeof text !== 'string' || text.length > 60000) return
  try {
    const all = Buffer.from(text, 'base64url'), body = all.subarray(18), mine = all.subarray(0, 18)
    if (all.length < 30 || !timingSafeEqual(mine, sign(body)) && !(BEFORE && timingSafeEqual(mine, sign(body, BEFORE)))) return
    const hero = revive(JSON.parse(inflateRawSync(body, { maxOutputLength: 400000 }).toString()))
    // The tag says which hero this is, so it can move into an account only once.
    return hero?.tag ? hero : undefined
  } catch {
    return
  }
}
