import assert from 'node:assert/strict'
import { once, on } from 'node:events'

const base = new URL(process.argv[2])
// Also for one copy of the site, as in https://…/_v/b
const at = path => new URL(base.pathname.replace(/\/$/, '') + path, base)
const endpoint = at('/_party')
endpoint.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
// Long enough for a run against production from the other side of an ocean.
const signal = AbortSignal.timeout(150000)
/** The rooms that don't need each other are tried at the same time. Most of this test is waiting for an answer. */
const rooms = []

async function get(path) {
  const response = await fetch(at(path), { signal })
  assert.equal(response.status, 200, path)
  return response.text()
}

const catalog = await get('/games')
for (const slug of ['snake', 'asteroids', 'waterloo', 'mudcrowns', 'deepfurrow', 'digin', 'overthetop', 'auralis', 'evosim', 'antcolony', 'liquidwar', 'lunar', 'auldlangsea', 'brightspark', 'gutfeeling', 'whereonearth', 'onemorerule', 'bumpercrop', 'mindthestep', 'escargo', 'pivot', 'suepeople', 'poker', 'promptwars', 'notmymess', 'treadlightly', 'wingit', 'whatgoesaround', 'heavystarch', 'peelout', 'party']) {
  assert.ok(catalog.includes('/games/' + slug + '/card.svg'), slug)
  for (const art of ['card', 'thumbnail']) assert.match(await get(`/games/${slug}/${art}.svg`), /<svg/)
  assert.match(await get('/games/' + slug), /<title>.*VibeGames/)
}
await get('/multiplayer')
const picker = await get('/tv')
for (const slug of ['snake', 'asteroids', 'waterloo', 'mudcrowns', 'deepfurrow', 'digin', 'overthetop', 'evosim', 'antcolony', 'liquidwar', 'lunar', 'gutfeeling', 'whereonearth', 'onemorerule', 'bumpercrop', 'mindthestep', 'escargo', 'pivot', 'suepeople', 'notmymess', 'treadlightly', 'wingit', 'whatgoesaround', 'heavystarch', 'peelout']) {
  assert.ok(picker.includes('/games/' + slug + '/thumbnail.svg'), slug)
}
assert.match(await get('/games/pivot/capture.js'), /registerProcessor/)
assert.ok(picker.includes('/games/party/thumbnail.svg'))
assert.match(await get('/night'), /game night/i)
assert.match(await get('/robots.txt'), /Sitemap: https:\/\/games\.gingermedia\.biz\/sitemap\.xml/)
assert.match(await get('/sitemap.xml'), /<loc>https:\/\/games\.gingermedia\.biz\/games\/snake<\/loc>/)
assert.match(await get('/llms.txt'), /https:\/\/games\.gingermedia\.biz\/games\/promptwars\.md/)
assert.match(await get('/games/snake.md'), /^# Snake\b/)
assert.match(await get('/party.md'), /^# Midnight Fever\b/)
assert.match(await get('/games/snake?play=1'), /name="robots" content="noindex, follow"/)

// Star ratings. Only a server with the test database gets a real one; anywhere else we look and send things it must refuse.
const rate = (body, type = 'application/json') => fetch(at('/api/rating'), { method: 'POST', signal, headers: { 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) })
const stars = { game: 'snake', player: crypto.randomUUID(), stars: 4, kind: 'solo', people: 1 }
let { open } = JSON.parse(await get('/api/rating'))
assert.equal(typeof open, 'boolean')
for (const [body, type, status] of [[{ ...stars, stars: 6 }, undefined, 400], [{ ...stars, game: 'nope' }, undefined, 400], ['{', undefined, 400], [stars, 'text/plain', 415], [{ ...stars, feedback: 'a'.repeat(5000) }, undefined, 413]]) assert.equal((await rate(body, type)).status, status)
if (process.env.DATABASE_URL) {
  for (let i = 0; !open && i < 20; i++) {
    await new Promise(resolve => setTimeout(resolve, 250))
    open = JSON.parse(await get('/api/rating')).open
  }
  assert.ok(open, 'the database does not answer')
  assert.equal((await rate(stars)).status, 200)
  assert.equal((await rate({ ...stars, stars: 5, feedback: 'More apples' })).status, 200)
}
// Every play counts as a number, also without an account. Only the test database gets some.
const visit = body => fetch(at('/api/visit'), { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
assert.equal((await visit({ game: 'snake', visit: 'often' })).status, 400)
if (process.env.DATABASE_URL) assert.equal((await visit({ game: 'snake', visit: 'first' })).status, 200)
const charts = JSON.parse(await get('/api/charts'))
assert.ok(Array.isArray(charts.liked) && typeof charts.games === 'object')
console.log(`Star ratings are ${open ? 'open' : 'closed, and the games don’t mind'}.`)

// Accounts. Only a server with the test database gets a real one, and it is deleted again.
const account = (deed, body, cookie = '', type = 'application/json') => fetch(at('/api/account/' + deed), { method: 'POST', signal, headers: { 'content-type': type, cookie }, body: JSON.stringify(body) })
const me = async cookie => (await (await fetch(at('/api/me'), { signal, headers: { cookie } })).json())
assert.match(await get('/me'), /Your page/)
assert.equal((await me('')).me, undefined)
assert.equal((await account('new', {}, '', 'text/plain')).status, 415)
assert.equal((await account('nothing', {})).status, 404)
assert.equal((await fetch(at('/api/play/begin'), { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: '{}' })).status, 401)
assert.ok([401, 503].includes((await fetch(at('/api/shelf'), { signal })).status))
assert.ok([401, 503].includes((await fetch(at('/api/finds'), { signal })).status))
assert.ok([401, 503].includes((await fetch(at('/api/account/keys'), { signal })).status))
assert.ok([401, 503].includes((await account('delete', { password: 'nine lives' })).status))
assert.equal((await fetch(at('/api/account/passkey/nothing'), { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: '{}' })).status, 404)
assert.ok([401, 503].includes((await fetch(at('/api/account/passkey/remove'), { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: '{}' })).status))
if (process.env.DATABASE_URL) {
  const name = 'Smoke' + crypto.randomUUID().slice(0, 8), password = 'nine lives of a teapot', enter = async (deed, secret) => {
    const response = await account(deed, { name, password: secret }), [cookie] = response.headers.getSetCookie()
    return { status: response.status, cookie, token: cookie?.split(';')[0] }
  }
  const pocket = [{ game: 'snake', kind: 'solo', people: 1, seconds: 384, ended: 'lost', at: Date.now() - 60000 }]
  const first = await account('new', { name, password, pocket }), made = { status: first.status, cookie: first.headers.getSetCookie()[0], token: first.headers.getSetCookie()[0]?.split(';')[0] }
  assert.equal(made.status, 200)
  // What a guest played comes along, and a game starts, goes on and ends.
  assert.equal((await first.json()).me.sticks, 38)
  const plays = async (deed, more = {}) => (await fetch(at('/api/play/' + deed), { method: 'POST', signal, headers: { 'content-type': 'application/json', cookie: made.token }, body: JSON.stringify({ game: 'poker', kind: 'public', people: 2, seconds: 3600, ended: 'won', ...more }) })).json()
  const { id } = await plays('begin')
  assert.match(id, /^[\w-]{36}$/)
  assert.deepEqual(await plays('beat', { id }), {})
  assert.deepEqual([await plays('end', { id: 'x' }), await plays('end', { id, seconds: 20 }), await plays('end', { id })], [{ gone: 'elsewhere' }, {}, { gone: 'here' }])
  // Their own page has it, with the achievement it brought.
  const shelf = await fetch(at('/api/shelf'), { headers: { cookie: made.token }, signal }), { plays: played, got, last } = await shelf.json()
  assert.match(shelf.headers.get('cache-control'), /no-store/)
  assert.deepEqual([played, Object.keys(got), last.map(({ game, sticks }) => [game, sticks])], [1, ['first'], [['snake', 38]]])
  // The first play brought a box. It holds a find, and then it is gone.
  const finds = async (deed, body = {}) => fetch(at('/api/finds' + (deed && '/' + deed)), { method: deed ? 'POST' : 'GET', signal, headers: { 'content-type': 'application/json', cookie: made.token }, ...deed && { body: JSON.stringify(body) } })
  assert.equal((await (await finds('')).json()).boxes.length, 1)
  const box = await (await finds('open')).json()
  assert.deepEqual([box.have, box.spare, (await finds('open')).status, (await finds('swap', { find: box.find })).status, (await finds('stamp', { find: box.find })).status], [1, false, 409, 409, 409])
  assert.deepEqual(box.achievements, ['find.first'])
  assert.match(await (await fetch(at(`/finds/${box.find}.svg`), { signal })).text(), /^<svg /)
  assert.equal((await finds('table', { picture: 'market' })).status, 200)
  assert.equal((await (await finds('')).json()).table, 'market')
  assert.match(made.cookie, /^__Host-player=.{43};.*Path=\/.*HttpOnly.*Secure.*SameSite=Lax/i)
  assert.equal((await me(made.token)).me.name, name)
  const keysRes = await fetch(at('/api/account/keys'), { headers: { cookie: made.token }, signal })
  assert.equal(keysRes.status, 200)
  assert.deepEqual(await keysRes.json(), { hasPassword: true, passkeys: [] })
  const pkBegin = await fetch(at('/api/account/passkey/begin'), { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deed: 'login' }) })
  assert.equal(pkBegin.status, 200)
  const pkBody = await pkBegin.json()
  assert.ok(typeof pkBody.ticket === 'string' && typeof pkBody.options?.challenge === 'string')
  assert.equal((await fetch(at('/api/account/passkey/finish'), { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: 'missing', response: {} }) })).status, 400)
  assert.deepEqual([(await enter('new', password)).status, (await enter('login', 'wrong words')).status], [409, 403])
  const second = await enter('login', password)
  assert.equal((await account('password', { password: 'ten lives of a teapot' }, second.token)).status, 200)
  assert.deepEqual([(await me(made.token)).me, (await me(second.token)).me.name], [undefined, name])
  assert.deepEqual([(await account('delete', { password }, second.token)).status, (await account('delete', { password: 'ten lives of a teapot' }, second.token)).status], [403, 200])
  assert.equal((await me(second.token)).me, undefined)
}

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
  console.log('Catalog and party reconnect checks passed.')
} finally {
  tv.close()
  phone.close()
  replacement.close()
}

async function simulationPeer(path) {
  const socket = new WebSocket(new URL(at(path).pathname, endpoint))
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

/** A street starts after eleven seconds of reading, so the other games are checked meanwhile. */
async function throwJunk() {
  const avenue = await simulationPeer('/mess'), upstairs = await simulationPeer('/mess'), downstairs = await simulationPeer('/mess')
  try {
    avenue.send({ create: true, tv: true })
    const { view: { code } } = await avenue.read()
    assert.match(code, /^MESS-[A-Z0-9]{4}$/)
    upstairs.send({ join: code, name: 'Ann' })
    const { you } = await upstairs.read()
    downstairs.send({ join: code, name: 'Bo' })
    let news = await downstairs.read()
    downstairs.send({ shift: -1, serial: news.view.serial })
    const until = async (peer, test) => {
      for (;;) {
        const message = await peer.read()
        if (test(message)) return message
      }
    }
    news = await until(avenue, ({ view }) => view.people[0]?.name === 'Bo')
    avenue.send({ start: true, serial: news.view.serial })
    news = await until(upstairs, ({ view, mine }) => view.phase === 'play' && mine.items.length > 0)
    // Ann lives in the middle of three now: straight up comes straight back down.
    const { id } = news.mine.items[0]
    upstairs.send({ throw: id, x: 0.5, vx: 0, vy: 4, at: news.now, serial: news.view.serial })
    news = await until(avenue, ({ view }) => view.flights.some(flight => flight.id === id && flight.from === you))
    assert.equal(news.view.flights.find(flight => flight.id === id).to, you)
    await until(upstairs, ({ mine }) => !mine.items.some(item => item.id === id))
    await until(upstairs, ({ mine }) => mine.items.some(item => item.id === id))
    console.log('Not My Mess throws junk from a phone through the TV and back.')
  } finally {
    for (const peer of [avenue, upstairs, downstairs]) peer.close()
  }
}
const street = throwJunk()

// What Goes Around: a plan is a secret, and the server checks every trip by itself.
async function orbits() {
  const ann = await simulationPeer('/orbit'), bo = await simulationPeer('/orbit')
  const until = async (peer, test) => {
    for (;;) {
      const message = await peer.read()
      if (test(message)) return message
    }
  }
  try {
    ann.send({ create: true, name: 'Ann' })
    const { view: { code } } = await ann.read()
    assert.match(code, /^ORB-[A-Z0-9]{4}$/)
    bo.send({ join: code, name: 'Bo' })
    await until(ann, ({ view }) => view.people.length === 2)
    ann.send({ start: true, serial: 0 })
    const { view, mine, you } = await until(ann, ({ view }) => view.phase === 'play')
    const { view: { serial } } = await until(bo, ({ view }) => view.phase === 'play')
    const { key, places } = view.worlds.find(({ who }) => who === you)
    assert.equal(places.filter(Boolean).length, 3)
    // A trip that nobody can pay, and a yard that belongs to somebody else
    const other = view.worlds.find(({ who }) => who !== you && who !== null).key
    ann.send({ send: { from: key, crew: { raider: 1, lander: 1, tug: 0 }, to: { world: other }, leave: 1.5, arrive: 7, end: 'brake' }, serial })
    ann.send({ make: 'raider', world: other, serial })
    ann.send({ build: 'mine', world: key, spot: 3, serial })
    const built = await until(ann, ({ view }) => view.worlds.find(world => world.key === key).places[3])
    assert.ok(built.mine.metal < mine.metal)
    assert.ok(Object.values(built.mine.fleets).every(({ next, course }) => !next && !course))
    const seen = await until(bo, ({ view }) => view.worlds.find(world => world.key === key).places[3])
    assert.ok(Object.keys(seen.mine.fleets).every(id => seen.view.fleets.find(fleet => fleet.id === Number(id)).who !== you))
    // A trip that is accepted: this test can't work out orbits, so it tries a few with an extra tank until the only lander has an order.
    const before = seen.view.fleets, pool = before.find(({ who, at }) => who === you && at === key), leave = built.view.clock.t + (built.now - built.view.clock.at) / 1000 + 9
    for (const [world, fly] of [['nib', 130], ['tuck', 130], ['ochre', 80], ['bellow', 160], ['nib', 200], ['ochre', 100], ['tuck', 200]]) {
      if (world !== key) ann.send({ send: { from: key, crew: { raider: 0, lander: 1, tug: 0 }, to: { world }, leave, arrive: leave + fly, end: 'brake', boost: true }, serial })
    }
    const { mine: { waits: [wait] } } = await until(ann, ({ mine }) => mine.waits.length)
    assert.deepEqual([wait.crew.lander, wait.since], [1, leave])
    // The others see all ships in their old place, until the engines burn.
    const time = ({ view: { clock }, now }) => clock.t + (now - clock.at) / 1000 * clock.rate
    for (;;) {
      const next = await bo.read()
      if (time(next) >= leave) break
      assert.deepEqual(next.view.fleets, before)
      assert.deepEqual([next.mine.waits, next.mine.notes], [[], []])
      assert.ok(!JSON.stringify(next).includes(String(leave)))
    }
    const { view: { fleets } } = await until(bo, ({ view }) => view.fleets.some(({ who, arc }) => who === you && arc))
    assert.equal(fleets.find(({ who, arc }) => who === you && arc).crew.lander, 1)
    assert.deepEqual(fleets.find(({ id }) => id === pool.id).crew, { ...pool.crew, lander: 0 })
    console.log('What Goes Around builds a mine, refuses a trip without fuel and shows a plan to nobody before it burns.')
  } finally {
    for (const peer of [ann, bo]) peer.close()
  }
}
const system = orbits()

// Move Fast, Sue People: two offices, and nobody sees the other's floor.
async function startups() {
  const ann = await simulationPeer('/sue'), bo = await simulationPeer('/sue'), cy = await simulationPeer('/sue')
  const until = async (peer, test) => {
    for (;;) {
      const message = await peer.read()
      if (message.view && test(message)) return message
    }
  }
  try {
    ann.send({ create: true, name: 'Ann' })
    const { view: { code } } = await until(ann, () => true)
    assert.match(code, /^SUE-[A-Z0-9]{4}$/)
    bo.send({ join: code, name: 'Bo' })
    let news = await until(ann, ({ view }) => view.people.length === 2)
    cy.send({ join: code, name: 'Cy' })
    assert.ok((await cy.read()).error)
    ann.send({ start: true, serial: news.view.serial })
    const { view: { serial, zero }, now } = await until(ann, ({ view }) => view.phase === 'month')
    // Nobody builds before the city moves, and a break-in opens in March.
    await new Promise(next => setTimeout(next, zero - now + 300))
    ann.send({ build: 'chat', serial })
    ann.send({ place: true, x: 0, y: 0, turns: 0, serial })
    ann.send({ heist: 'front', serial })
    news = await until(ann, ({ mine }) => mine?.floor.rooms.length === 1)
    assert.equal(news.mine.visit, undefined)
    const seen = await until(bo, ({ view }) => view.sides[0]?.features.chat)
    assert.deepEqual(seen.mine.floor.rooms, [])
    assert.ok(!JSON.stringify(seen).includes('"cells"'))
    await until(bo, ({ view }) => view.folk.some(({ at }) => at === 0))
    console.log('Move Fast, Sue People sells a first feature and keeps the floor plan to itself.')
  } finally {
    for (const peer of [ann, bo, cy]) peer.close()
  }
}
const city = startups()

// A game night: one code, a vote, a game on the TV, and everybody back for the next one.
async function gameNight() {
  const [wall, ann, bo] = await Promise.all(Array.from({ length: 3 }, () => simulationPeer('/_night')))
  const when = async (peer, what) => {
    for (;;) {
      const news = await peer.read()
      assert.ok(!news.error, news.error)
      if (what(news.night)) return news
    }
  }
  try {
    wall.send({ create: true, tv: true })
    const { night: { code }, you } = await wall.read()
    assert.match(code, /^PLAY-[A-Z0-9]{4}$/)
    assert.equal(you, -1)
    ann.send({ join: code, name: 'Ann' })
    await ann.read()
    bo.send({ join: code, name: 'Bo' })
    const { night, ticket } = await bo.read()
    ann.send({ vote: 'snake', serial: night.serial })
    bo.send({ vote: 'snake', serial: night.serial })
    const { night: { serial, maker } } = await when(wall, ({ phase }) => phase === 'play')
    assert.equal(maker, -1)
    wall.send({ room: 'SNAK-TEST', serial })
    assert.equal((await when(ann, ({ room }) => room)).night.room, 'SNAK-TEST')
    // A phone that fell asleep gets its own seat back, in the middle of the game.
    bo.close()
    await when(ann, ({ guests }) => !guests[1].on)
    const back = await simulationPeer('/_night')
    back.send({ join: code, back: ticket, name: 'Bo' })
    assert.deepEqual(await back.read().then(({ you, night }) => [you, night.room, night.guests.length]), [2, 'SNAK-TEST', 2])
    ann.send({ done: true, serial })
    back.send({ done: true, serial })
    const again = (await when(wall, ({ phase }) => phase === 'vote')).night
    assert.deepEqual(again.played, ['snake'])
    // "Random game" wins: the server draws one for every screen, and shows it before it opens.
    ann.send({ vote: 'random', serial: again.serial })
    back.send({ vote: 'random', serial: again.serial })
    const draws = (await Promise.all([wall, ann, back].map(peer => when(peer, ({ phase }) => phase === 'next')))).map(({ night: { game, drawn } }) => [game, drawn])
    assert.ok(draws[0][0] !== 'snake' && catalog.includes('/games/' + draws[0][0] + '/card.svg'), draws[0][0])
    assert.deepEqual(draws, Array(3).fill([draws[0][0], true]))
    assert.equal((await when(back, ({ phase }) => phase === 'play')).night.game, draws[0][0])
    back.close()
    console.log('A game night votes, sends everyone to one room, takes a phone back, votes again and draws a random game.')
  } finally {
    for (const peer of [wall, ann, bo]) peer.close()
  }
}
// It waits for its own clocks, so it runs next to the rest.
const evening = gameNight()

rooms.push((async () => {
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
})())

rooms.push((async () => {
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
})())

const general = await simulationPeer('/battle')
const rival = await simulationPeer('/battle')
try {
  const rules = { attack: 8, defense: 8, health: 8, influence: 8, army: 16, speed: 1 }
  const setup = { map: 'world1', bots: 1, rules }
  general.send({ game: 'liquidwar', create: true, name: 'Ann', setup })
  const { room } = await general.read()
  assert.match(room.code, /^LIQ-[A-Z0-9]{4}$/)
  rival.send({ game: 'liquidwar', join: room.code, name: 'Bo' })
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

const racer = await simulationPeer('/battle'), chaser = await simulationPeer('/battle')
try {
  racer.send({ game: 'snake', create: true, name: 'Ann', setup: { field: 'meadow', bots: 2 } })
  const { room } = await racer.read()
  assert.match(room.code, /^SNAK-[A-Z0-9]{4}$/)
  // A code opens its own game, whichever page it is typed on.
  chaser.send({ game: 'liquidwar', join: room.code, name: 'Bo' })
  assert.deepEqual(await chaser.read(), { moved: 'snake' })
  chaser.send({ game: 'snake', join: room.code, name: 'Bo' })
  assert.equal((await chaser.read()).room.setup.field, 'meadow')
  await racer.read()
  racer.send({ start: true })
  await racer.read()
  assert.equal((await racer.read()).start.names.length, 4)
  // Two quick turns both count, and they keep their order.
  for (const order of [0, 9, 3]) racer.send({ order })
  assert.deepEqual((await racer.read()).beat, { orders: [[0, 0], [0, 3]] })
  console.log('Snake turns passed on in order.')
} finally {
  racer.close()
  chaser.close()
}

// The newest order always gets through, and whoever drops out of a round for two keeps their seat.
{
  const [ann, bo, cy, back] = await Promise.all(Array.from({ length: 4 }, () => simulationPeer('/battle')))
  const until = async (peer, key) => {
    for (;;) {
      const message = await peer.read()
      if (key in message) return message[key]
    }
  }
  try {
    ann.send({ game: 'treadlightly', create: true, name: 'Ann', setup: { bots: 0, skill: 0 } })
    const { code } = await until(ann, 'room')
    assert.match(code, /^SAND-[A-Z0-9]{4}$/)
    bo.send({ game: 'treadlightly', join: code, name: 'Bo' })
    await until(bo, 'room')
    ann.send({ start: true })
    const { key } = await until(ann, 'start')
    await until(bo, 'start')
    for (const order of [1, 2, 3, 4, 12, 0]) ann.send({ order })
    assert.deepEqual((await until(bo, 'beat')).orders, [[0, 1], [0, 2], [0, 3], [0, 0]])
    ann.close()
    while (!(await until(bo, 'beat')).hands) { /* wait until she is gone */ }
    cy.send({ game: 'treadlightly', join: code, name: 'Cy' })
    assert.deepEqual(await cy.read(), { error: 'full' })
    back.send({ game: 'treadlightly', join: code, back: key })
    assert.equal((await until(back, 'start')).team, 0)
    bo.send({ done: true })
    while ((await until(bo, 'room')).running) { /* the end */ }
    bo.send({ start: true })
    assert.deepEqual((await until(bo, 'start')).names, ['Bo', 'Ann'])
    console.log('Tread Lightly keeps the last order, and the seat of a dropped player.')
  } finally {
    for (const peer of [ann, bo, cy, back]) peer.close()
  }
}

/** Someone alone joins whatever starts soonest. It goes ahead, and a stranger who comes later gets in too. */
async function publicMatch() {
  const ROUTES = { poker: '/poker', auldlangsea: '/sea', onemorerule: '/rule', notmymess: '/mess', escargo: '/snail', whatgoesaround: '/orbit', whereonearth: '/globe' }
  const { matches, games } = JSON.parse(await get('/api/matches'))
  assert.ok(matches.length >= 3 && matches.every(({ game, people, size }) => games.includes(game) && people >= 0 && size > 1))
  assert.ok(!JSON.stringify(matches).includes('code'))
  // The crowd below counts heads in the Waterloo match, so stay out of that one. A town of birds never starts and never ends.
  const fits = matches.filter(({ game, starts }) => starts !== null && !['waterloo', 'wingit'].includes(game))
  // One that starts this very second is gone before we are in.
  const { game, name } = fits.find(({ starts }) => starts > 3000) ?? fits[0], path = ROUTES[game] ?? '/battle'
  const [ann, bo] = await Promise.all([simulationPeer(path), simulationPeer(path)])
  const until = async (peer, good) => {
    for (;;) {
      const message = await peer.read()
      assert.ok(!message.error, message.error)
      if (good(message)) return message
    }
  }
  try {
    ann.send({ game, join: 'PUBLIC', name: 'Smoke' })
    const { room, open = room.open } = await until(ann, ({ room, view }) => room || view)
    assert.ok(open.starts > 0 && open.starts <= 30000 && open.name === name, JSON.stringify(open))
    await until(ann, ({ start, view }) => start || (view && view.phase !== 'lobby'))
    bo.send({ game, join: 'PUBLIC', name: 'Later' })
    const late = await until(bo, ({ start, room, view }) => start || view || room?.open.starts)
    console.log(`A public match of ${game} started on the clock, and a stranger ${late.start?.late || (late.view && late.view.phase !== 'lobby') ? 'dropped in' : 'got the next one'}.`)
  } finally {
    ann.close()
    bo.close()
  }
}
const alone = publicMatch()

const crowd = await Promise.all(Array.from({ length: 9 }, () => simulationPeer('/battle')))
try {
  const [ann, bo] = crowd, game = 'waterloo', seats = 8
  const until = async (peer, key) => {
    for (;;) {
      const message = await peer.read()
      if (key in message) return message[key]
    }
  }
  ann.send({ game, join: 'PUBLIC', name: 'Ann', fresh: true })
  const { room } = await ann.read()
  assert.ok(room.open.starts > 0 && room.open.name && room.open.size > 1)
  // Nobody is the host, so nobody can change the match or start it early.
  ann.send({ start: true })
  ann.send({ setup: { ...room.setup, bots: 1 } })
  bo.send({ game, join: room.code, name: 'Bo' })
  const { room: joined } = await bo.read()
  assert.deepEqual(joined.setup, room.setup)
  assert.ok(joined.people.length > room.people.length)
  assert.equal(joined.running, false)
  // A full room doesn't wait for the clock.
  for (const peer of crowd.slice(2, seats)) peer.send({ game, join: 'PUBLIC', name: 'Extra' })
  const { people, team: first } = await until(ann, 'start')
  assert.equal(people, seats)
  await until(bo, 'start')
  const { key, team } = await until(crowd[2], 'start')
  // With people in every place, a link to this match leads to the next one.
  const late = crowd[seats]
  late.send({ game, join: room.code, name: 'Late' })
  const following = await until(late, 'room')
  assert.notEqual(following.code, room.code)
  // One player saying it's over doesn't end it for the others.
  ann.send({ done: true })
  // On the real site strangers can be in this match, who come and go as they like.
  const change = async (peer, team) => {
    for (;;) {
      const hand = (await until(peer, 'beat')).hands?.find(([who]) => who === team)
      if (hand) return hand[1]
    }
  }
  assert.equal(await change(bo, first), true)
  assert.ok(await until(bo, 'beat'))
  // A dropped player leaves the army to the computer, and gets it back with what they missed.
  crowd[2].close()
  assert.equal(await change(bo, team), true)
  const thief = await simulationPeer('/battle'), back = await simulationPeer('/battle')
  crowd.push(thief, back)
  thief.send({ game, join: room.code, back: 'guess' })
  assert.deepEqual(await thief.read(), { error: 'over' })
  back.send({ game, join: room.code, back: key })
  const again = await until(back, 'start')
  assert.equal(again.team, team)
  const missed = await until(back, 'missed')
  assert.ok(missed.beats > 0)
  assert.ok(missed.log.some(([, beat]) => beat.hands?.some(([who]) => who === team)))
  assert.equal(await change(bo, team), false)
  assert.equal(await change(back, team), false)
  console.log('The public battle fills up, starts, and opens the next one.')
} finally {
  for (const peer of crowd) peer.close()
}

rooms.push((async () => {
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
})())

rooms.push((async () => {
  const [ann, bo, tv] = await Promise.all([1, 2, 3].map(() => simulationPeer('/wing')))
  const until = async (peer, good) => {
    for (;;) {
      const message = await peer.read()
      assert.ok(!message.error, message.error)
      if (good(message)) return message
    }
  }
  try {
    ann.send({ create: true })
    const { hello } = await until(ann, ({ hello }) => hello)
    assert.match(hello.code, /^WING-[A-Z0-9]{4}$/)
    assert.equal(hello.you, 0)
    tv.send({ join: hello.code })
    ann.send({ fly: 'gull', name: 'Ann' })
    const { hello: mine } = await until(ann, ({ hello }) => hello)
    bo.send({ join: hello.code, fly: 'sparrow', name: 'Bo' })
    const { hello: his } = await until(bo, ({ hello }) => hello)
    const wing = [...his.town.seats.find(({ id }) => id === his.you).wing]
    // One step to the side is fine. The other end of town isn't.
    bo.send({ at: wing.map((v, i) => i ? v : v + 2) })
    bo.send({ at: wing.map((v, i) => i ? v : v + 390) })
    bo.send({ call: 1 })
    await until(tv, ({ news }) => news?.some(({ what, by }) => what === 'call' && by === his.you))
    const { wings } = await until(ann, ({ wings }) => wings?.some(([id, x]) => id === his.you && x !== wing[0]))
    assert.equal(wings.find(([id]) => id === his.you)[1], wing[0] + 2)
    assert.notEqual(mine.you, his.you)
    console.log('Two birds share a town, a TV watches, and nobody crosses it in one beat.')
  } finally {
    for (const peer of [ann, bo, tv]) peer.close()
  }
})())

// A TV watches the same game as both phones without taking a seat or sending moves.
async function playOnTv(game, setup, order) {
  const peers = await Promise.all(Array.from({ length: 3 }, () => simulationPeer('/battle')))
  const [screen, host, guest] = peers
  try {
    screen.send({ game, setup, create: true, tv: true })
    const { room } = await screen.read()
    assert.equal(room.people.length, 0)
    host.send({ game, join: room.code, name: 'Ann' })
    const { room: first } = await host.read()
    assert.equal(first.host, first.you)
    assert.equal((await screen.read()).room.host, first.you)
    guest.send({ game, join: room.code, name: 'Bo' })
    for (const p of peers) assert.equal((await p.read()).room.people.length, 2)
    host.send({ start: true })
    for (const p of peers) assert.ok((await p.read()).room.running)
    const [{ start: display }, { start: a }, { start: b }] = await Promise.all(peers.map(p => p.read()))
    assert.deepEqual(display.names, ['Ann', 'Bo'])
    assert.equal(display.key, '')
    assert.equal(display.seed, a.seed)
    assert.equal(display.seed, b.seed)
    assert.equal(a.team, 0)
    assert.equal(b.team, 1)
    // The 3D games take a while to draw: the story waits for the slowest screen.
    const began = Date.now(), slow = ['heavystarch', 'deepfurrow'].includes(game) ? 4300 : 0
    if (slow) {
      for (const p of [host, guest]) p.send({ ready: true })
      setTimeout(() => screen.send({ ready: true }), slow)
    }
    if (order) {
      screen.send({ order })
      guest.send({ order })
      for (const p of peers) assert.deepEqual((await p.read()).beat.orders, [[1, order]])
    }
    assert.ok(Date.now() - began >= slow)
    host.send({ done: true })
    while (!(await screen.read()).room) { /* drain beats */ }
    screen.send({ start: true })
    assert.equal((await screen.read()).room.running, true)
    assert.equal((await screen.read()).start.people, 2)
    host.send({ done: true })
  } finally {
    for (const p of peers) p.close()
  }
}
await Promise.all([
  playOnTv('asteroids', { bots: 0 }, 12),
  playOnTv('heavystarch', { bots: 0, skill: 1, chapter: 0 }, 17),
  playOnTv('snake', { bots: 0, field: 'meadow' }, 3),
  playOnTv('waterloo', { bots: 0, field: 'ridge', skill: 1, together: false }),
  playOnTv('mudcrowns', { map: 'meadow', bots: 0, skill: 1, pact: 0 }, [8, 1]),
  playOnTv('deepfurrow', { bots: 0, skill: 1, act: 0 }, [240, 200, 1, 0, 1, 0, 0, 0]),
  playOnTv('overthetop', { ground: 'meadow', bots: 0, skill: 1, together: false }, [2, 13]),
  playOnTv('digin', { bots: 0, map: 0, hard: 1 }, { m: [1, 0, 7] }),
  playOnTv('treadlightly', { bots: 0, skill: 0 }, 12),
  playOnTv('liquidwar', { map: 'world1', bots: 0, rules: { attack: 8, defense: 8, health: 8, influence: 8, army: 16, speed: 1 } }, [40, 60])
])
console.log('Two phones and a spectator TV synchronized in all ten battle games and started a rematch.')

// A laptop plays and gets a TV halfway: the TV catches up, comes back after a drop, and can't look into public battles.
{
  const [laptop, tv, again] = await Promise.all(Array.from({ length: 3 }, () => simulationPeer('/battle')))
  const until = async (peer, key) => {
    for (;;) {
      const message = await peer.read()
      if (key in message) return message[key]
    }
  }
  try {
    laptop.send({ game: 'snake', create: true, name: 'Ann', setup: { bots: 1, field: 'meadow' } })
    const { code } = await until(laptop, 'room')
    laptop.send({ start: true })
    const { seed } = await until(laptop, 'start')
    laptop.send({ order: 3 })
    while (!(await until(laptop, 'beat')).orders.length) { /* wait for the turn */ }
    tv.send({ game: 'snake', join: code, tv: true })
    const room = await until(tv, 'room')
    assert.equal(room.people.length, 1)
    assert.equal(room.screens, 1)
    const start = await until(tv, 'start')
    assert.deepEqual([start.seed, start.late, start.key], [seed, true, ''])
    const { beats, log } = await until(tv, 'missed')
    assert.deepEqual(log.at(-1)[1].orders, [[0, 3]])
    tv.send({ done: true, seed: seed + 1 })
    await until(tv, 'beat')
    tv.close()
    again.send({ game: 'snake', join: code, tv: true, seed, at: beats })
    assert.ok((await until(again, 'missed')).beats < beats + 200)
    laptop.send({ done: true, seed })
    while ((await until(again, 'room')).running) { /* the end */ }
  } finally {
    for (const p of [laptop, tv, again]) p.close()
  }
  const [player, spy] = await Promise.all([simulationPeer('/battle'), simulationPeer('/battle')])
  try {
    const game = 'snake'
    player.send({ game, join: 'PUBLIC', name: 'Ann' })
    const { code } = await until(player, 'room')
    spy.send({ game, join: code, tv: true })
    assert.deepEqual(await spy.read(), { error: 'missing' })
  } finally {
    player.close()
    spy.close()
  }
}
console.log('A TV joined a running battle, came back after a drop and was kept out of the public one.')

rooms.push((async () => {
  const screen = await simulationPeer('/sea'), captain = await simulationPeer('/sea'), mate = await simulationPeer('/sea')
  const reboarded = await simulationPeer('/sea')
  try {
    screen.send({ create: true, tv: true })
    const { view: { code }, mine } = await screen.read()
    assert.match(code, /^SEA-[A-Z0-9]{4}$/)
    assert.equal(mine, undefined)
    captain.send({ join: code, name: 'Ann' })
    const { ticket, you } = await captain.read()
    mate.send({ join: code, name: 'Bo' })
    let news = await mate.read()
    assert.equal(news.view.captains.length, 2)
    mate.send({ start: true, serial: news.view.serial })
    captain.send({ start: true, serial: news.view.serial })
    news = await mate.read()
    assert.equal(news.view.phase, 'orders')
    assert.equal(news.mine.hand.length, 2)
    // Secret cards go to their own captain only: not to the TV, not to the others.
    for (;;) {
      const seen = await screen.read()
      assert.equal(seen.mine, undefined)
      assert.ok(!JSON.stringify(seen).includes('"hand"'))
      if (seen.view.phase === 'orders') break
    }
    let theirs
    do theirs = await captain.read()
    while (theirs.view.phase !== 'orders')
    assert.notDeepEqual(theirs.mine.hand, news.mine.hand)
    captain.close()
    while ((await mate.read()).view.captains[0].online);
    reboarded.send({ join: code, back: ticket })
    const again = await reboarded.read()
    assert.equal(again.you, you)
    assert.deepEqual(again.mine.hand, theirs.mine.hand)
    // The room is gone once the last one has left it.
    const alone = await simulationPeer('/sea'), late = await simulationPeer('/sea')
    try {
      alone.send({ create: true, solo: true, name: 'Ann' })
      let { view: sea } = await alone.read()
      alone.send({ start: true, serial: sea.serial })
      sea = (await alone.read()).view
      assert.equal(sea.phase, 'orders')
      alone.send({ leave: true, serial: sea.serial })
      await new Promise(resolve => setTimeout(resolve, 300))
      late.send({ join: sea.code, name: 'Bo' })
      assert.deepEqual(await late.read(), { error: 'missing' })
    } finally {
      alone.close()
      late.close()
    }
    console.log('Auld Lang Sea deals secret cards and takes a dropped captain back.')
  } finally {
    for (const peer of [screen, captain, mate, reboarded]) peer.close()
  }
})())

rooms.push((async () => {
  const wall = await simulationPeer('/spark'), pupil = await simulationPeer('/spark'), classmate = await simulationPeer('/spark')
  const returned = await simulationPeer('/spark')
  try {
    wall.send({ create: true, tv: true })
    const { view: { code } } = await wall.read()
    assert.match(code, /^IQ-[A-Z0-9]{4}$/)
    pupil.send({ join: code, name: 'Ann' })
    const { ticket, you } = await pupil.read()
    classmate.send({ join: code, name: 'Bo' })
    let news = await classmate.read()
    assert.equal(news.view.people.length, 2)
    wall.send({ length: 12, serial: news.view.serial })
    wall.send({ start: true, serial: news.view.serial })
    const until = async (peer, phase) => {
      for (;;) {
        const message = await peer.read()
        // The answer stays on the server until the time is up.
        assert.equal(!!message.view.result, message.view.phase === 'reveal')
        if (message.view.phase === phase) return message
      }
    }
    news = await until(pupil, 'intro')
    assert.equal(news.view.length, 12)
    wall.send({ skip: true, serial: news.view.serial })
    const { view: { serial, question } } = await until(pupil, 'ask')
    assert.ok(question.options.length >= 3 && !('answer' in question) && !('why' in question))
    pupil.send({ answer: 0, strike: true, serial })
    while (!(news = await until(classmate, 'ask')).view.people[0].ready);
    // Nobody hears what somebody else chose.
    assert.equal(news.mine.pick, undefined)
    assert.ok(!JSON.stringify(news.view).includes('"picks"'))
    pupil.close()
    while ((await until(classmate, 'ask')).view.people[0].online);
    returned.send({ join: code, back: ticket })
    const again = await returned.read()
    assert.equal(again.you, you)
    assert.deepEqual(again.mine, { matches: 2, pick: 0, struck: true })
    classmate.send({ answer: 1, serial })
    const { view: { result } } = await until(classmate, 'reveal')
    assert.deepEqual(result.picks, { 0: 0, 1: 1 })
    assert.deepEqual(result.struck, [0])
    assert.ok(Number.isInteger(result.answer))
    console.log('Bright Spark keeps the answers until the reveal and takes a dropped player back.')
  } finally {
    for (const peer of [wall, pupil, classmate, returned]) peer.close()
  }
})())

rooms.push((async () => {
  const easel = await simulationPeer('/gut'), hunch = await simulationPeer('/gut'), doubt = await simulationPeer('/gut')
  const reopened = await simulationPeer('/gut')
  try {
    easel.send({ create: true, tv: true })
    const { view: { code } } = await easel.read()
    assert.match(code, /^GUT-[A-Z0-9]{4}$/)
    hunch.send({ join: code, name: 'Ann' })
    const { ticket, you } = await hunch.read()
    doubt.send({ join: code, name: 'Bo' })
    let news = await doubt.read()
    const until = async (peer, phase) => {
      for (;;) {
        const message = await peer.read()
        if (message.view.phase === phase) return message
      }
    }
    easel.send({ start: true, serial: news.view.serial })
    news = await until(easel, 'card')
    easel.send({ skip: true, serial: news.view.serial })
    news = await until(easel, 'look')
    assert.equal(news.view.picture.t, 'scene')
    // The picture is gone when the question comes, and the answer is not there yet.
    news = await until(doubt, 'ask')
    assert.equal(news.view.picture, undefined)
    assert.equal(news.view.result, undefined)
    hunch.close()
    reopened.send({ join: code, back: ticket })
    assert.equal((await reopened.read()).you, you)
    for (const peer of [reopened, doubt]) peer.send({ answer: 1, serial: news.view.serial })
    news = await until(doubt, 'reveal')
    assert.deepEqual(news.view.result.picks, { 0: 1, 1: 1 })
    assert.ok(news.view.result.truth)
    console.log('Gut Feeling hides the picture and the answer, and takes a dropped player back.')
  } finally {
    for (const peer of [easel, hunch, doubt, reopened]) peer.close()
  }
})())

rooms.push((async () => {
  const wall = await simulationPeer('/globe'), near = await simulationPeer('/globe'), far = await simulationPeer('/globe')
  try {
    wall.send({ create: true, tv: true })
    let { view } = await wall.read()
    assert.match(view.code, /^MAP-[A-Z0-9]{4}$/)
    near.send({ join: view.code, name: 'Ann' })
    await near.read()
    far.send({ join: view.code, name: 'Bo' })
    view = (await far.read()).view
    // Flags only, so this also looks at one.
    wall.send({ setup: { length: 8, area: 'world', kinds: ['pieces'] }, serial: view.serial })
    const until = async (peer, test) => {
      for (;;) {
        const message = await peer.read()
        if (test(message.view)) return message
      }
    }
    view = (await until(wall, ({ setup }) => setup.length === 8)).view
    wall.send({ start: true, serial: view.serial })
    view = (await until(wall, ({ phase }) => phase === 'card')).view
    wall.send({ skip: true, serial: view.serial })
    const { view: asked, mine } = await until(near, ({ phase }) => phase === 'ask')
    assert.equal(asked.result, undefined)
    assert.match(asked.picture.src, /^[0-9a-f-]{36}$/)
    assert.ok(mine.input.options.length > 2)
    const flag = await fetch(at('/api/whereonearth/' + asked.picture.src), { signal })
    assert.equal(flag.status, 200)
    assert.equal(flag.headers.get('content-type'), 'image/svg+xml')
    assert.match(await flag.text(), /^<svg/)
    assert.equal((await fetch(at('/api/whereonearth/flag:FR'), { signal })).status, 404)
    for (const peer of [near, far]) peer.send({ pick: 0, serial: asked.serial })
    const { view: { result } } = await until(near, ({ phase }) => phase === 'reveal')
    assert.ok(result.name && result.fact && result.told.length === 2)
    console.log('Where on Earth keeps the name of a flag until everybody has answered.')
  } finally {
    for (const peer of [wall, near, far]) peer.close()
  }
})())

rooms.push((async () => {
  const gallery = await simulationPeer('/rule'), white = await simulationPeer('/rule'), black = await simulationPeer('/rule')
  const reseated = await simulationPeer('/rule')
  try {
    gallery.send({ create: true, tv: true })
    const { view: { code } } = await gallery.read()
    assert.match(code, /^RULE-[A-Z0-9]{4}$/)
    white.send({ join: code, name: 'Ann' })
    const { ticket, you } = await white.read()
    black.send({ join: code, name: 'Bo' })
    let news = await black.read()
    assert.deepEqual(news.view.people.map(({ side }) => side), [0, 1])
    gallery.send({ start: true, serial: news.view.serial })
    const until = async (peer, test) => {
      for (;;) {
        const message = await peer.read()
        if (test(message.view)) return message.view
      }
    }
    // Pawns walk one step: white up from row 5, black down from row 2.
    let view = await until(white, ({ phase }) => phase === 'move')
    assert.equal(view.mover, you)
    white.send({ from: 41, to: 33, serial: view.serial })
    view = await until(black, ({ phase, turn }) => phase === 'move' && turn === 1)
    assert.equal(view.cells[33].type, 'pawn')
    assert.equal(view.cells[41], null)
    white.close()
    await until(black, ({ people }) => !people[0].online)
    reseated.send({ join: code, back: ticket })
    assert.equal((await reseated.read()).you, you)
    black.send({ from: 17, to: 25, serial: view.serial })
    view = await until(reseated, ({ round, phase }) => round === 1 && phase === 'move')
    assert.equal(view.mover, you)
    assert.equal(view.cells[25].side, 1)
    console.log('One More Rule plays a round in a TV room and takes a dropped player back.')
  } finally {
    for (const peer of [gallery, white, black, reseated]) peer.close()
  }
})())

rooms.push((async () => {
  const pigpen = await simulationPeer('/crop'), cowshed = await simulationPeer('/crop'), homecoming = await simulationPeer('/crop')
  try {
    pigpen.send({ create: true, name: 'Ann' })
    const { view: { code } } = await pigpen.read()
    assert.match(code, /^CROP-[A-Z0-9]{4}$/)
    cowshed.send({ join: code, name: 'Bo' })
    const { ticket } = await cowshed.read()
    const until = async (peer, test) => {
      for (;;) {
        const { view } = await peer.read()
        if (test(view)) return view
      }
    }
    let view = await until(pigpen, ({ people }) => people.length === 2)
    pigpen.send({ start: true, serial: view.serial })
    view = await until(cowshed, ({ phase }) => phase === 'play')
    assert.equal(view.field.fruit.length > 8, true)
    const { run, serial } = view
    // The rival sees where somebody points, and both go at the same moment.
    cowshed.send({ aim: [200, 120], serial })
    view = await until(pigpen, ({ aims }) => aims[1])
    assert.deepEqual(view.aims[1], { dx: 200, dy: 120, set: false })
    cowshed.send({ shoot: [200, 120], serial })
    view = await until(pigpen, ({ aims }) => aims[1]?.set)
    assert.equal(view.run, run)
    pigpen.send({ shoot: [-200, -120], serial })
    view = await until(cowshed, view => view.run === run + 1)
    assert.equal(view.first, 1)
    assert.deepEqual(view.field.balls[1].pile, ['grapes'])
    assert.ok(view.field.balls[0].vx < 0 && view.field.balls[1].vx > 0)
    cowshed.close()
    await until(pigpen, ({ people }) => !people[1].online)
    homecoming.send({ join: code, back: ticket })
    view = await until(homecoming, ({ people }) => people[1].online)
    assert.equal(view.run, run + 1)
    console.log('Bumper Crop shoots both animals at the same moment and takes a dropped player back.')
  } finally {
    for (const peer of [pigpen, cowshed, homecoming]) peer.close()
  }
})())

rooms.push((async () => {
  const attic = await simulationPeer('/step'), cellar = await simulationPeer('/step'), latchkey = await simulationPeer('/step')
  try {
    attic.send({ create: true, name: 'Ann' })
    const { view: { code } } = await attic.read()
    assert.match(code, /^STEP-[A-Z0-9]{4}$/)
    cellar.send({ join: code, name: 'Bo' })
    const { ticket } = await cellar.read(), heard = []
    const until = async (peer, test) => {
      for (;;) {
        const message = await peer.read()
        if (peer === cellar && ['rig', 'plan'].includes(message.view.phase)) heard.push(JSON.stringify(message))
        if (test(message)) return message
      }
    }
    let { view } = await until(attic, ({ view }) => view.people.length === 2)
    attic.send({ start: true, serial: view.serial })
    view = (await until(cellar, ({ view }) => view.phase === 'rig')).view
    assert.equal(view.loot.length, 5)
    // A hot doorknob on the front door, and one on the kitchen door
    const traps = [{ kind: 'knob', at: 100 }, { kind: 'knob', at: 102 }], serial = view.serial
    attic.send({ traps, done: true, serial })
    await until(cellar, ({ view }) => view.ready[0])
    cellar.send({ traps: traps.slice(1), done: true, serial })
    let message = await until(cellar, ({ view }) => view.phase === 'plan')
    assert.deepEqual(message.mine.receipt, ['knob', 'knob'])
    // The hall has the front door, and says so to whoever shines a torch into it.
    cellar.send({ peek: 4, serial: message.view.serial })
    message = await until(cellar, ({ mine }) => mine.rooms.length)
    assert.deepEqual(message.mine.marks, [100])
    const walk = [{ way: [80, 75], looks: [] }, { way: [], looks: [] }]
    attic.send({ plan: walk, done: true, serial: message.view.serial })
    await until(cellar, ({ view }) => view.ready[0])
    assert.ok(heard.length > 3 && !heard.some(text => text.includes(JSON.stringify(traps))))
    cellar.close()
    await until(attic, ({ view }) => !view.people[1].online)
    latchkey.send({ join: code, back: ticket })
    message = await until(latchkey, ({ view }) => view.people[1].online)
    assert.deepEqual(message.mine.traps, traps.slice(1))
    latchkey.send({ plan: walk, done: true, serial: message.view.serial })
    message = await until(latchkey, ({ view }) => view.phase === 'show')
    assert.deepEqual(message.view.show.traps, traps)
    assert.equal(message.view.show.house, 0)
    console.log('Mind the Step keeps both houses secret until the raid, and takes a dropped player back.')
  } finally {
    for (const peer of [attic, cellar, latchkey]) peer.close()
  }
})())

rooms.push((async () => {
  const lawn = await simulationPeer('/snail'), red = await simulationPeer('/snail'), blue = await simulationPeer('/snail')
  const recrawled = await simulationPeer('/snail')
  try {
    lawn.send({ create: true, tv: true })
    const { view: { code } } = await lawn.read()
    assert.match(code, /^SLOW-[A-Z0-9]{4}$/)
    red.send({ join: code, name: 'Ann' })
    const { ticket, you } = await red.read()
    blue.send({ join: code, name: 'Bo' })
    const until = async (peer, test) => {
      for (;;) {
        const message = await peer.read()
        if (test(message.view)) return message.view
      }
    }
    let { view } = await blue.read()
    lawn.send({ bots: 0, serial: view.serial })
    lawn.send({ start: true, serial: view.serial })
    view = await until(blue, ({ phase }) => phase === 'turn')
    await until(red, ({ phase }) => phase === 'turn')
    const mover = () => view.race.snails[view.race.turn]
    const peers = { [you]: red, [1 - you]: blue }, first = mover().id
    assert.equal(view.race.snails.length, 2)
    // The first snail starts at the bottom: column 5, row 9. The second puts a fence in front of it.
    peers[first].send({ to: 67, serial: view.serial })
    view = await until(peers[1 - first], ({ race }) => race.turn === 1)
    assert.equal(view.race.snails[0].cell, 67)
    peers[1 - first].send({ slot: 104, serial: view.serial })
    view = await until(peers[first], ({ race }) => race.fences.length === 1)
    assert.equal(mover().id, first)
    red.close()
    await until(blue, ({ people }) => !people[0].online)
    recrawled.send({ join: code, back: ticket })
    assert.equal((await recrawled.read()).you, you)
    console.log('Escargo! crawls, puts up a fence in a TV room and takes a dropped player back.')
  } finally {
    for (const peer of [lawn, red, blue, recrawled]) peer.close()
  }
})())

rooms.push((async () => {
  const felt = await simulationPeer('/poker'), dealer = await simulationPeer('/poker'), caller = await simulationPeer('/poker')
  const seated = await simulationPeer('/poker')
  try {
    felt.send({ create: true, tv: true })
    const { view: { code } } = await felt.read()
    assert.match(code, /^CARD-[A-Z0-9]{4}$/)
    dealer.send({ join: code, name: 'Ann' })
    const { ticket, you } = await dealer.read()
    caller.send({ join: code, name: 'Bo' })
    let news = await caller.read()
    assert.equal(news.view.players.length, 2)
    felt.send({ game: 'omaha', serial: news.view.serial })
    felt.send({ start: true, serial: news.view.serial })
    const until = async (peer, phase) => {
      for (;;) {
        const message = await peer.read()
        // Before the showdown nobody sees somebody else's cards.
        if (['deal', 'bet'].includes(message.view.phase)) assert.ok(message.view.players.every(({ cards }) => cards.every(card => card === null)))
        if (message.view.phase === phase) return message
      }
    }
    const [ann, bo, table] = await Promise.all([until(dealer, 'bet'), until(caller, 'bet'), until(felt, 'bet')])
    assert.equal(table.mine, undefined)
    assert.equal(new Set([...ann.mine.cards, ...bo.mine.cards].map(({ card }) => card)).size, 8)
    assert.equal(table.view.total, 3)
    dealer.close()
    while ((await until(caller, 'bet')).view.players[0].online);
    seated.send({ join: code, back: ticket })
    const again = await seated.read()
    assert.equal(again.you, you)
    assert.deepEqual(again.mine.cards, ann.mine.cards)
    const [first, second] = again.view.turn === you ? [seated, caller] : [caller, seated]
    // Out of turn: nothing happens.
    second.send({ move: 'fold', serial: again.view.serial })
    first.send({ move: 'raise', to: 6, serial: again.view.serial })
    while (!(news = await until(second, 'bet')).mine.choice);
    assert.deepEqual([news.view.call, news.mine.choice.call], [6, 4])
    second.send({ move: 'fold', serial: news.view.serial })
    news = await until(caller, 'show')
    assert.deepEqual(news.view.players.map(({ stack }) => stack).sort(), [102, 98])
    console.log('Matchstick Poker keeps every hand secret, follows the turns and takes a dropped player back.')
  } finally {
    for (const peer of [felt, dealer, caller, seated]) peer.close()
  }
})())

// Prompt Wars: a war that an agent commands, over the command line API and over MCP.
rooms.push((async () => {
  const general2 = await simulationPeer('/war'), snoop = await simulationPeer('/war')
  try {
    general2.send({ create: 'duel', size: 'large', level: 1, name: 'Ann' })
    const until = async (peer, test) => {
      for (;;) {
        const message = await peer.read()
        if (test(message)) return message
      }
    }
    const { token, room: { code } } = await until(general2, message => message.token)
    assert.match(code, /^WAR-[A-Z0-9]{4}$/)
    snoop.send({ join: code, name: 'Bo' })
    const { token: other } = await until(snoop, message => message.token)
    assert.notEqual(other, token)
    const say = (what, fields = {}, key = token) => fetch(at('/pw/' + what), { method: 'POST', body: new URLSearchParams(fields), headers: { authorization: 'Bearer ' + key }, signal })
    const script = await (await fetch(at('/pw'), { signal })).text()
    assert.match(script, /^#!\/bin\/sh/)
    assert.equal((await say('report', {}, token.slice(0, -4) + 'aaaa')).status, 401)
    // No model, no army.
    assert.notEqual((await say('report')).status, 200)
    const welcome = await say('join', { model: 'Smoke Test 1' })
    assert.equal(welcome.status, 200)
    assert.match(await welcome.text(), /You command the army of France/)
    await until(snoop, ({ room }) => room?.seats[0].model === 'Smoke Test 1')
    const map = await say('map')
    assert.equal(map.headers.get('content-type'), 'image/png')
    assert.ok((await map.arrayBuffer()).byteLength > 50_000)
    const rpc = async (method, params) => {
      const response = await fetch(at('/mcp'), { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), headers: { 'content-type': 'application/json', 'accept': 'application/json, text/event-stream' }, signal })
      const text = await response.text()
      return JSON.parse(text.startsWith('{') ? text : text.match(/^data: (.*)$/m)[1]).result
    }
    const { tools } = await rpc('tools/list', {})
    assert.ok(tools.some(({ name }) => name === 'orders'))
    const joined = await rpc('tools/call', { name: 'join', arguments: { token: other, model: 'Smoke Test 2' } })
    assert.match(joined.content[0].text, /You command the army of/)
    general2.send({ start: true })
    await until(general2, ({ room }) => room?.phase === 'war')
    const orders = await rpc('tools/call', { name: 'orders', arguments: { token, orders: [{ to: 'corps I', do: 'move', path: ['F5', 'H6', 'J7'], group: 'columns' }] } })
    assert.match(orders.content[0].text, /1 of 1 orders given/)
    // What one side orders stays away from the other.
    await until(general2, ({ entry }) => entry?.who === 'agent')
    const theirs = await (await say('report', { what: 'all' }, other)).text()
    assert.ok(!/France.*move|J7/.test(theirs.split('NEWS')[0].split('TOWNS')[0]))
    console.log('An agent joins Prompt Wars by command line and MCP, sees the map, gives orders, and keeps them secret.')
  } finally {
    general2.close()
    snoop.close()
  }
})())

rooms.push((async () => {
  const guest = await simulationPeer('/auralis'), again = await simulationPeer('/auralis')
  const until = async (peer, t) => {
    for (;;) {
      const news = await peer.read()
      if (news.t === t) return news
    }
  }
  try {
    guest.send({ do: 'hello' })
    assert.deepEqual((await until(guest, 'heroes')).list, [])
    guest.send({ do: 'enter', who: 'mage', look: 'f', name: 'Ann' })
    const { hero } = await until(guest, 'in')
    assert.deepEqual([hero.zone, hero.level, hero.name], ['town', 1, 'Ann'])
    // A guest's hero is in the browser, sealed, and comes back from there. It gets the first one right away.
    const { data: sealed } = await until(guest, 'sealed')
    guest.send({ do: 'travel', to: 'arena' })
    assert.equal((await until(guest, 'note')).bad, 1)
    guest.close()
    again.send({ do: 'hello', sealed })
    assert.equal((await until(again, 'heroes')).list[0].name, 'Ann')
    again.send({ do: 'enter', who: 'mage', sealed: sealed.slice(0, -3) + 'abc' })
    again.send({ do: 'enter', who: 'mage', sealed })
    assert.equal((await until(again, 'in')).hero.name, 'Ann')
    // An older copy only sends its people to one that has this world.
    assert.equal(JSON.parse(await get('/api/copy')).world, 'auralis')
    console.log('A guest walks into Auralis and comes back as the same hero.')
  } finally {
    guest.close()
    again.close()
  }
})())

await Promise.all(rooms)
await evening
await alone
await street
await system
await city
