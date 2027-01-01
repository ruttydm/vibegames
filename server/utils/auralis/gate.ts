import { request } from 'node:http'
import type { Peer } from 'crossws'
import type { Ask, News } from '../../../app/games/auralis/talk'
import { accounts, tokenIn } from '../accounts'
import { database } from '../database'
import { Limit, addressKey } from '../ratings'
import { caller } from '../wars'
import { Realm, type Line } from './realm'
import { Store } from './store'

/** The one world of this server, and the sockets that lead into it */
export const auralis = new Realm(new Store(database))
const lines = new Map<string, Line & { hero?: string; busy?: boolean; said: number; since: number }>()
/** New heroes from one address, so nobody fills the world with empty ones */
const births = new Limit(40, 4000, 10 * 60000)
let clock: ReturnType<typeof setInterval> | undefined, gate: ReturnType<typeof setInterval> | undefined

function wake() {
  if (clock) return
  clock = setInterval(() => {
    try {
      auralis.tick()
    } catch (error) {
      console.error('Auralis:', error instanceof Error ? error.stack : '')
    }
    // Nobody here: sleep until somebody comes.
    if (!auralis.players.size && !lines.size) {
      clearInterval(clock)
      clock = undefined
    }
  }, 250)
  gate ??= setInterval(() => void lookAhead(), 15000)
  gate.unref?.()
}
/** When a newer version of the site is live, everybody goes there. Their heroes are written down first, so it takes seconds. */
async function lookAhead() {
  const router = process.env.ROUTER, { copy } = useRuntimeConfig().public
  if (!router || !copy || !auralis.players.size) return
  const now = await new Promise<string | undefined>((resolve) => {
    const ask = request(router + '/api/copy', { timeout: 2000 }, (answer) => {
      let text = ''
      answer.on('data', part => text += part).on('end', () => {
        try {
          resolve(JSON.parse(text).copy)
        } catch {
          resolve(undefined)
        }
      })
    }).on('error', () => resolve(undefined)).on('timeout', () => ask.destroy())
    ask.end()
  })
  if (now && now !== copy) await auralis.close('moved')
}
export const shutWorld = () => auralis.close('moved')

export function enterWorld(peer: Peer) {
  lines.set(peer.id, { send: (news: News) => void peer.send(JSON.stringify(news)), close: () => void peer.close(), said: 0, since: Date.now() })
  wake()
}
export function leaveWorld(peer: Peer) {
  const line = lines.get(peer.id)
  lines.delete(peer.id)
  if (line?.hero) auralis.lost(line.hero, line)
}
export async function hearWorld(peer: Peer, text: string) {
  const line = lines.get(peer.id), now = Date.now()
  if (!line || text.length > 64000) return
  if (now - line.since > 1000) [line.since, line.said] = [now, 0]
  if (++line.said > 25) return
  let ask: Ask
  try {
    ask = JSON.parse(text)
  } catch {
    return
  }
  if (!ask || typeof ask !== 'object' || typeof ask.do !== 'string') return
  if (line.hero) return auralis.hear(line.hero, ask)
  // At the door, one thing at a time.
  if (line.busy) return
  line.busy = true
  try {
    const me = await accounts.find(tokenIn(peer.request?.headers.get('cookie')))
    if (ask.do === 'hello') await auralis.hello(line, me, ask.sealed)
    else if (ask.do === 'forget' && me) {
      await auralis.forget(me.id, ask.who)
      await auralis.hello(line, me)
    } else if (ask.do === 'enter') {
      if (ask.look && !births.allow(addressKey(caller(peer.request?.headers) || peer.remoteAddress))) return
      line.hero = await auralis.enter(line, me, ask)
      // They went while we looked for their hero.
      if (line.hero && !lines.has(peer.id)) auralis.lost(line.hero, line)
    }
  } finally {
    line.busy = false
  }
}
