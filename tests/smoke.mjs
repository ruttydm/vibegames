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
for (const slug of ['snake', 'asteroids', 'waterloo', 'evosim', 'antcolony', 'liquidwar', 'lunar', 'party']) {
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

async function simulationPeer(path) {
  const socket = new WebSocket(new URL(path, endpoint))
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

const scout = await simulationPeer('/colony')
const worker = await simulationPeer('/colony')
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

const evoHost = await simulationPeer('/evoroom')
const evoGuest = await simulationPeer('/evoroom')
try {
  const dna = {
    name: 'Swimmer', hue: 120, cells: [{ type: 0, x: 12, y: 0, size: 6 }],
    brain: { hidden: 0, wires: [[14, 16, 1]] }
  }
  evoHost.send({ create: 'Sandbox', dna })
  const { code } = await evoHost.read()
  assert.match(code, /^EVO-[0-9A-F]{5}$/)
  evoGuest.send({ join: code, dna })
  assert.equal((await evoGuest.read()).seat, 1)
  assert.equal((await evoHost.read()).count, 2)
  evoHost.send({ start: true })
  const { start } = await evoHost.read()
  assert.equal(start.mode, 'Sandbox')
  assert.deepEqual(start.guests, [dna])
  assert.deepEqual((await evoGuest.read()).start, start)
  const brush = { tool: 1, x: 500, y: 500, radius: 90, angle: 0 }
  evoGuest.send({ brush })
  for (;;) {
    const tick = await evoHost.read()
    assert.deepEqual(tick, await evoGuest.read())
    assert.equal(tick.steps, 3)
    if (tick.brushes.length) {
      assert.deepEqual(tick.brushes, [brush])
      break
    }
  }
  console.log('EvoSim seed, clock and guest brushes synchronized.')
} finally {
  evoHost.close()
  evoGuest.close()
}

const general = await simulationPeer('/liquidroom')
const rival = await simulationPeer('/liquidroom')
try {
  const rules = { attack: 8, defense: 8, health: 8, influence: 8, army: 16, speed: 1 }
  const setup = { map: 'world1', bots: 1, rules }
  general.send({ create: true, name: 'Ann', setup })
  const { room } = await general.read()
  assert.match(room.code, /^LIQ-[A-Z0-9]{4}$/)
  rival.send({ join: room.code, name: 'Bo' })
  assert.equal((await rival.read()).room.host, room.you)
  assert.equal((await general.read()).room.people.length, 2)
  general.send({ start: true })
  assert.ok((await general.read()).room.running)
  assert.ok((await rival.read()).room.running)
  const { start } = await general.read()
  assert.equal(start.names.length, 3)
  const { key, ...theirs } = (await rival.read()).start
  assert.notEqual(key, start.key)
  assert.deepEqual({ ...theirs, key: start.key }, { ...start, team: 1 })
  rival.send({ order: 99 })
  rival.send({ order: [40, 60] })
  const beat = await general.read()
  assert.deepEqual(beat, { beat: { orders: [[1, [40, 60]]] } })
  assert.deepEqual(await rival.read(), beat)
  rival.close()
  for (;;) {
    const { room } = await general.read()
    if (!room) continue
    assert.ok(room.running && room.people.length === 1)
    break
  }
  assert.deepEqual((await general.read()).beat, { orders: [], hands: [[1, true]] })
  console.log('Liquid War orders synchronized, and the round outlived a dropped player.')
} finally {
  general.close()
  rival.close()
}

const first = JSON.parse(await get('/api/next'))
assert.equal(first.people, 0)
assert.equal(first.starts, null)
const crowd = await Promise.all(Array.from({ length: 33 }, () => simulationPeer('/liquidroom')))
try {
  const [ann, bo] = crowd
  ann.send({ join: 'PUBLIC', name: 'Ann' })
  const { room } = await ann.read()
  assert.ok(room.open.starts > 0 && room.open.armies === first.armies)
  // Nobody is the host, so nobody can change the match or start it early.
  ann.send({ start: true })
  ann.send({ setup: { map: 'empty', bots: 1, rules: room.rules } })
  bo.send({ join: room.code, name: 'Bo' })
  const { room: joined } = await bo.read()
  assert.equal(joined.map, room.map)
  assert.equal(joined.people.length, 2)
  assert.equal(joined.running, false)
  assert.equal(JSON.parse(await get('/api/next')).people, 2)
  // A full room doesn't wait for the clock.
  for (const peer of crowd.slice(2, 32)) peer.send({ join: 'PUBLIC', name: 'Extra' })
  const until = async (peer, key) => {
    for (;;) {
      const message = await peer.read()
      if (key in message) return message[key]
    }
  }
  assert.equal((await until(ann, 'start')).people, 32)
  await until(bo, 'start')
  const { key, team } = await until(crowd[2], 'start')
  crowd[32].send({ join: room.code, name: 'Late' })
  const { room: following } = await crowd[32].read()
  assert.notEqual(following.code, room.code)
  assert.equal(following.people.length, 1)
  // One player saying it's over doesn't end it for the others.
  ann.send({ done: true })
  const change = async () => {
    for (;;) {
      const { hands } = await until(bo, 'beat')
      if (hands) return hands
    }
  }
  assert.deepEqual(await change(), [[0, true]])
  assert.ok(await until(bo, 'beat'))
  // A dropped player leaves the army to the computer, and gets it back with what they missed.
  crowd[2].close()
  assert.deepEqual(await change(), [[team, true]])
  const thief = await simulationPeer('/liquidroom'), back = await simulationPeer('/liquidroom')
  crowd.push(thief, back)
  thief.send({ join: room.code, back: 'guess' })
  assert.deepEqual(await thief.read(), { error: 'over' })
  back.send({ join: room.code, back: key })
  const again = await until(back, 'start')
  assert.equal(again.team, team)
  const missed = await until(back, 'missed')
  assert.ok(missed.beats > 0)
  assert.ok(missed.log.some(([, beat]) => beat.hands?.some(([who]) => who === team)))
  assert.deepEqual(await change(), [[team, false]])
  assert.deepEqual((await until(back, 'beat')).hands, [[team, false]])
  console.log('The public battle fills up, starts, and opens the next one.')
} finally {
  for (const peer of crowd) peer.close()
}

const pilot = await simulationPeer('/moonroom')
const wingman = await simulationPeer('/moonroom')
try {
  pilot.send({ create: true, name: 'Ann', body: 'mars' })
  const { room } = await pilot.read()
  assert.match(room.code, /^MOON-[A-Z0-9]{4}$/)
  wingman.send({ join: room.code, name: 'Bo' })
  assert.equal((await wingman.read()).room.body, 'mars')
  assert.equal((await pilot.read()).room.people.length, 2)
  const at = [100, 200, 3, 4, 0.5, 100, 0.8, 250, 1]
  wingman.send({ at: [...at.slice(0, 8), 99] })
  wingman.send({ at })
  assert.deepEqual(await pilot.read(), { at, by: 2 })
  wingman.send({ body: 'moon' })
  wingman.send({ shot: [1, 2, 3, 4] })
  assert.deepEqual(await pilot.read(), { shot: [1, 2, 3, 4] })
  console.log('Lunar positions and shots passed on, bad reports dropped.')
} finally {
  pilot.close()
  wingman.close()
}
