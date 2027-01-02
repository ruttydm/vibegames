import { afterAll, beforeAll, expect, jest, test } from 'bun:test'
import type * as Rooms from '../server/utils/rooms'
import { roomCode } from '../server/utils/roomCode'

// A TV that waits says nothing for minutes, and a connection can drop for a moment. Neither may end an evening.
interface Said { night?: { code: string; phase: string; game?: string; room?: string; tv: boolean }; ticket?: string; error?: string }
interface Handler { open: (peer: object) => void; message: (peer: object, message: object) => void; close: (peer: object) => void }
const globals = { defineWebSocketHandler: (handler: Handler) => handler, roomCode, guestName: (name: unknown) => String(name ?? 'Guest') }
let rooms: typeof Rooms, night: Handler
beforeAll(async () => {
  Object.assign(globalThis, globals)
  rooms = await import('../server/utils/rooms')
  night = (await import('../server/routes/_night')).default as unknown as Handler
})
afterAll(() => {
  jest.useRealTimers()
  for (const key of Object.keys(globals)) Reflect.deleteProperty(globalThis, key)
})

let count = 0
function screen() {
  const heard: Said[] = [], socket = { pings: 0, ping() { this.pings++ } }
  const peer = { id: 'quiet' + ++count, websocket: socket, send: (text: string) => void heard.push(JSON.parse(text)) }
  night.open(peer)
  return { heard, socket, say: (data: object) => night.message(peer, { text: () => JSON.stringify(data) }), drop: () => night.close(peer), get last() { return heard.at(-1)! } }
}

test('a quiet screen hears a ping until it is gone', () => {
  const tv = screen()
  rooms.beat()
  rooms.beat()
  expect(tv.socket.pings).toBe(2)
  tv.drop()
  rooms.beat()
  expect(tv.socket.pings).toBe(2)
  // Waiting isn't playing: a TV that somebody forgot doesn't hold up a release.
  const before = rooms.playing()
  screen()
  rooms.beat()
  expect(rooms.playing()).toBe(before)
})

test('a TV alone in a lobby keeps its night when the connection drops', () => {
  jest.useFakeTimers()
  const tv = screen()
  tv.say({ create: true, tv: true, game: 'snake', room: 'SNAK-TEST' })
  const { night: { code } = { code: '' }, ticket } = tv.last
  tv.drop()
  jest.advanceTimersByTime(60000)
  const again = screen()
  again.say({ join: code, back: ticket, tv: true })
  expect(again.last.night).toMatchObject({ code, phase: 'play', game: 'snake', room: 'SNAK-TEST' })
  // Nobody ever came back.
  again.drop()
  jest.advanceTimersByTime(6 * 60000)
  const late = screen()
  late.say({ join: code, back: ticket, tv: true })
  expect(late.last.error).toBe('missing')
  // It opens the evening again, and the game that is on comes along at once, or the TV would walk out of it.
  late.say({ create: true, code, tv: true, game: 'snake', room: 'SNAK-TEST' })
  expect(late.heard.slice(1).map(({ night }) => [night!.phase, night!.room])).toEqual([['play', 'SNAK-TEST']])
  late.say({ leave: true })
  const nobody = screen()
  nobody.say({ join: code })
  expect(nobody.last.error).toBe('missing')
  jest.useRealTimers()
})
