import assert from 'node:assert/strict'
import { once, on } from 'node:events'

const base = new URL(process.argv[2])
const endpoint = new URL('/_ws', base)
endpoint.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
const signal = AbortSignal.timeout(20000)

async function get(path) {
  const response = await fetch(new URL(path, base), { signal })
  assert.equal(response.status, 200, path)
  return response.text()
}

const catalog = await get('/games')
for (const slug of ['snake', 'asteroids', 'waterloo', 'evosim', 'antcolony', 'party']) {
  const thumbnail = '/games/' + slug + '/thumbnail.svg'
  assert.ok(catalog.includes(thumbnail), slug)
  assert.match(await get(thumbnail), /<svg/)
  assert.match(await get('/games/' + slug), /<title>.*VibeGames/)
}
await get('/multiplayer')
assert.ok(Array.isArray(JSON.parse(await get('/api/lobbies'))))

async function connect() {
  const socket = new WebSocket(endpoint)
  await once(socket, 'open', { signal })
  const messages = on(socket, 'message', { signal })
  return {
    close: () => socket.close(),
    send: (type, payload = {}) => socket.send(JSON.stringify({ type, payload })),
    async receive(expected) {
      while (true) {
        const { value: [event] } = await messages.next()
        const { type, payload } = JSON.parse(event.data)
        assert.notEqual(type, 'error', payload?.message)
        if (type === expected) return payload
      }
    }
  }
}

const host = await connect()
const guest = await connect()
try {
  host.send('create_lobby', { gameSlug: 'snake' })
  const { lobbyId } = await host.receive('lobby_created')
  guest.send('join_lobby', { lobbyId })
  const { player } = await guest.receive('lobby_joined')
  guest.send('player_ready', { ready: true })
  await host.receive('player_ready_changed')
  host.send('start_game')
  await guest.receive('game_started')
  guest.send('game_action', { action: 'direction', data: { direction: 'up' } })
  const frame = await host.receive('game_state_sync')
  assert.deepEqual(frame, await guest.receive('game_state_sync'))
  assert.equal(frame.state.snakes.find(s => s.id === player.id).direction, 'up')
  guest.send('leave_lobby')
  await guest.receive('lobby_left')
  await host.receive('game_ended')
  host.send('leave_lobby')
  await host.receive('lobby_left')

} finally {
  guest.close()
  host.close()
}

endpoint.pathname = '/_party'
async function partyClient() {
  const socket = new WebSocket(endpoint)
  await once(socket, 'open', { signal })
  const stream = on(socket, 'message', { signal })
  return {
    close: () => socket.close(),
    send: data => socket.send(JSON.stringify(data)),
    async receive() {
      const { value: [event] } = await stream.next()
      const data = JSON.parse(event.data)
      assert.ok(!data.error, data.error)
      return data
    }
  }
}
const tv = await partyClient()
const phone = await partyClient()
const replacement = await partyClient()
try {
  tv.send({ type: 'create', midnight: Date.now() + 3600000 })
  await tv.receive()
  const { show: { code } } = await tv.receive()
  phone.send({ type: 'join', code, name: 'Guest' })
  const { ticket, id } = await phone.receive()
  assert.equal((await tv.receive()).show.guests.length, 1)
  phone.close()
  assert.equal((await tv.receive()).show.guests[0].online, false)
  replacement.send({ type: 'resume', ticket, code })
  assert.equal((await replacement.receive()).id, id)
  assert.equal((await tv.receive()).show.guests[0].online, true)
  console.log('Catalog, shared Snake match and party reconnect checks passed.')
} finally {
  tv.close()
  phone.close()
  replacement.close()
}

async function colonyPeer() {
  const socket = new WebSocket(new URL('/colony', endpoint))
  await once(socket, 'open', { signal })
  const stream = on(socket, 'message', { signal })
  return {
    send: data => socket.send(JSON.stringify(data)),
    close: () => socket.close(),
    async read() {
      const { value: [event] } = await stream.next()
      return JSON.parse(event.data)
    }
  }
}

const scout = await colonyPeer()
const worker = await colonyPeer()
try {
  scout.send({ create: true })
  const { code } = await scout.read()
  assert.match(code, /^[0-9A-F]{6}$/)
  worker.send({ join: code })
  assert.equal((await scout.read()).count, 2)
  assert.equal((await worker.read()).count, 2)
  scout.send({ start: true })
  const { seed } = await scout.read()
  assert.ok(seed)
  assert.equal((await worker.read()).seed, seed)
  const command = { op: 'paint', i: 0, points: [{ x: 640, y: 500 }, { x: 810, y: 490 }] }
  worker.send({ command })
  for (;;) {
    const tick = await scout.read()
    assert.deepEqual(tick, await worker.read())
    if (tick.commands.length) {
      assert.deepEqual(tick.commands, [command])
      break
    }
  }
  console.log('Co-op colony seed, ticks and guest trail synchronized.')
} finally {
  scout.close()
  worker.close()
}
