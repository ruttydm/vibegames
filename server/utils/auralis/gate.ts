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
interface Gate extends Line { from: string; hero?: string; /** Who is logged in, by what, and when we last asked */ account?: number; token?: string; asked: number; /** What they asked at the door and didn't hear about yet */ busy: number; said: number; since: number }
const lines = new Map<string, Gate>()
/** New heroes from one address, so nobody fills the world with empty ones */
const births = new Limit(40, 4000, 10 * 60000)
/** Knocking at the door, which always asks the database something: so many a minute, and one at a time for an address */
const knocks = new Limit(150, 6000, 60000)
const doors = new Map<string, { last: Promise<unknown>; waits: number }>()
/** A whole house plays behind one address, but not a whole town. */
const LINES = 60
/** Somebody may be logged out through another copy of the site, so ask now and then. */
const SURE = 5 * 60000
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
    if (!auralis.awake && !lines.size) {
      clearInterval(clock)
      clock = undefined
    }
  }, 250)
  gate ??= setInterval(() => void lookAhead().then(() => recheck()), 15000)
  gate.unref?.()
}
/** When a newer version of the site is live, everybody goes there. Their heroes are written down first, so it takes seconds; while that doesn’t work, nobody goes. */
async function lookAhead() {
  const router = process.env.ROUTER, { copy } = useRuntimeConfig().public
  if (!router || !copy || !auralis.players.size) return
  const now = await new Promise<{ copy?: string; world?: string } | undefined>((resolve) => {
    const ask = request(router + '/api/copy', { timeout: 2000 }, (answer) => {
      let text = ''
      answer.on('data', part => text += part).on('end', () => {
        try {
          resolve(JSON.parse(text))
        } catch {
          resolve(undefined)
        }
      })
    }).on('error', () => resolve(undefined)).on('timeout', () => ask.destroy())
    ask.end()
  })
  // A version from before Auralis has no world to go to, so after a rollback everybody stays here.
  if (now?.world && now.copy && now.copy !== copy) await auralis.close()
}
export const shutWorld = () => auralis.close({ now: true })
/** Sends out who isn't logged in any more: after a new password, on another screen, or because the account is gone. */
export async function recheck(account?: number) {
  const now = Date.now()
  for (const line of [...lines.values()]) {
    if (!line.hero || line.account === undefined || !(account === line.account || now - line.asked > SURE || !accounts.peek(line.token))) continue
    line.asked = now
    // Without the database we can't know, and nobody goes for that.
    if (!await accounts.find(line.token, { sure: true }) && accounts.open) auralis.dismiss(line.hero, 'out', line)
  }
}

export function enterWorld(peer: Peer) {
  const from = addressKey(caller(peer.request?.headers) || peer.remoteAddress)
  if ([...lines.values()].filter(line => line.from === from).length >= LINES) return void peer.close()
  lines.set(peer.id, { from, send: (news: News) => void peer.send(JSON.stringify(news)), close: () => void peer.close(), asked: 0, busy: 0, said: 0, since: Date.now() })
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
  if (line.hero) return auralis.hear(line.hero, ask, line)
  // At the door, one thing at a time.
  if (line.busy >= 4) return
  if (!knocks.allow(line.from)) return line.send({ t: 'gone', why: 'full' })
  line.busy++
  const door = doors.get(line.from) ?? { last: Promise.resolve(), waits: 0 }
  doors.set(line.from, door)
  door.waits++
  const turn = door.last.then(() => lines.has(peer.id) ? atTheDoor(peer, line, ask) : undefined).catch(error => console.error('Auralis: ' + ask.do, error instanceof Error ? error.message : ''))
  door.last = turn
  await turn
  line.busy--
  if (!--door.waits) doors.delete(line.from)
}
async function atTheDoor(peer: Peer, line: Gate, ask: Ask) {
  // In already, with what they asked before this
  if (line.hero) return
  const token = tokenIn(peer.request?.headers.get('cookie')), me = await accounts.find(token)
  // They are logged in, but we can't see as who. They shouldn't think that their heroes are gone.
  if (token && !me && !accounts.open) return line.send({ t: 'gone', why: 'shut' })
  if (ask.do === 'hello') await auralis.hello(line, me, ask.sealed)
  else if (ask.do === 'forget' && me) {
    await auralis.forget(me.id, ask.who)
    await auralis.hello(line, me)
  } else if (ask.do === 'enter') {
    if (ask.look && !births.allow(line.from)) return
    Object.assign(line, { account: me?.id, token, asked: Date.now() })
    line.hero = await auralis.enter(line, me, ask)
    // They went while we looked for their hero.
    if (line.hero && !lines.has(peer.id)) auralis.lost(line.hero, line)
  }
}
