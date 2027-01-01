import { afterAll, beforeAll, expect, mock, test } from 'bun:test'
import { Cup, type SnailView } from '../app/games/escargo/engine'
import { current } from '../app/games/escargo/race'
import { guestName, roomCode } from '../server/utils/roomCode'
import type * as Table from '../server/utils/table'

// The rooms that every server-run game shares, with sockets made of two functions.
interface News { view: SnailView; you: number; ticket: string; error?: string }
interface Handler { message: (peer: object, message: object) => void; close: (peer: object) => void }
const globals = { defineWebSocketHandler: (handler: Handler) => handler, guestName, roomCode }
let table: typeof Table
beforeAll(async () => {
  Object.assign(globalThis, globals)
  table = await import('../server/utils/table')
})
afterAll(() => {
  for (const key of Object.keys(globals)) Reflect.deleteProperty(globalThis, key)
})

let now = 0
const clock = mock(() => now)
async function at<T>(time: number, work: () => T) {
  const real = Date.now
  now = time
  Date.now = clock
  try {
    return work()
  } finally {
    Date.now = real
  }
}
function open() {
  const handler = table.defineTable('SLOW', (code, { tv, solo }) => new Cup(code, tv, solo, () => 0.4)) as unknown as Handler
  return () => {
    const heard: News[] = [], peer = { send: (text: string) => void heard.push(JSON.parse(text)) }
    return {
      heard,
      last: () => heard.at(-1)!,
      say: (data: object) => handler.message(peer, { text: () => JSON.stringify({ serial: heard.at(-1)?.view?.serial, ...data }) }),
      close: () => handler.close(peer)
    }
  }
}
const START = Date.now()

test('a ticket is worth nothing once somebody else has the seat', async () => {
  await at(START, () => {
    const connect = open(), ann = connect(), bo = connect()
    ann.say({ create: true, name: 'Ann' })
    const { code } = ann.last().view
    bo.say({ join: code, name: 'Bo' })
    const { ticket, you } = bo.last()
    ann.say({ length: 0 })
    ann.say({ bots: 0 })
    ann.say({ start: true })
    bo.close()
    // The cup ends, and the lobby lets Bo go.
    while (ann.last().view.phase !== 'podium') {
      now = Math.max(now, ann.last().view.end)
      ann.say({ ready: true })
    }
    ann.say({ again: true })
    const di = connect(), late = connect()
    di.say({ join: code, name: 'Di' })
    expect(di.last().you).toBe(you)
    late.say({ join: code, back: ticket, name: 'Bo' })
    expect(late.last().you).not.toBe(you)
    expect(late.last().view.people.map(({ name }) => name)).toEqual(['Ann', 'Di', 'Bo'])
    // A seat that nobody took is a new one too, with a place at the start.
    const { ticket: other } = late.last()
    expect(other).not.toBe(ticket)
    for (const peer of [ann, di, late]) peer.close()
  })
})

test('coming back gives you the rest of your turn, no more and no less', async () => {
  await at(START, () => {
    const connect = open(), ann = connect(), bo = connect()
    ann.say({ create: true, name: 'Ann' })
    const { code } = ann.last().view
    bo.say({ join: code, name: 'Bo' })
    ann.say({ bots: 0 })
    ann.say({ start: true })
    now = ann.last().view.end
    ann.say({})
    const mover = current(ann.last().view.race!).id, [peer, other] = mover === ann.last().you ? [ann, bo] : [bo, ann]
    const { ticket, view } = peer.last()
    now = view.end - 1000
    peer.close()
    expect(other.last().view.end - now).toBeLessThan(2000)
    now += 100
    const again = connect()
    again.say({ join: code, back: ticket })
    expect(again.last().you).toBe(mover)
    expect(again.last().view.end - now).toBe(1000)
    for (const one of [again, other]) one.close()
  })
})

test('alone, a lost connection never moves your snail', async () => {
  await at(START, () => {
    const connect = open(), me = connect()
    me.say({ create: true, solo: true, name: 'Me' })
    const { code } = me.last().view
    me.say({ start: true })
    while (me.last().view.phase !== 'turn' || current(me.last().view.race!).id !== me.last().you) {
      now = me.last().view.end
      me.say({})
    }
    const { ticket, view } = me.last(), { cell } = current(view.race!)
    me.close()
    now += 60000
    const again = connect()
    again.say({ join: code, back: ticket })
    expect(again.last().view).toMatchObject({ end: 0, paused: null, phase: 'turn' })
    now += 60000
    again.say({})
    expect(current(again.last().view.race!)).toMatchObject({ id: again.last().you, cell })
    again.close()
  })
})
