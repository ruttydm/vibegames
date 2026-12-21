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

  host.send('create_party')
  const { room } = await host.receive('party_created')
  guest.send('join_party', { roomCode: room.id })
  await guest.receive('party_joined')
  guest.close()
  const { players } = await host.receive('party_player_left')
  assert.equal(players.length, 1)
  assert.ok(players[0].isHost)
  host.send('leave_party')
  await host.receive('party_left')
  console.log('Catalog, shared Snake match and party disconnect checks passed.')
} finally {
  guest.close()
  host.close()
}
