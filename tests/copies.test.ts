import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { COPIES, copyOf, inCopy } from '../app/utils/copies'
import { newest } from '../server/utils/newest'

// The router (apps-router in ginger-infra) has these same characters for each copy.
const ROUTER = { a: '0369CFILORUX', b: '147ADGJMPSVY', c: '258BEHKNQTWZ' }

test('the last character of a code says in which copy its room lives, as the router reads it', () => {
  for (const copy of COPIES) for (const last of ROUTER[copy]) {
    expect(copyOf('LIQ-7Q2' + last)).toBe(copy)
    expect(copyOf('liq-7q2' + last.toLowerCase())).toBe(copy)
  }
  expect(Object.values(ROUTER).join('').length).toBe(36)
  expect(inCopy('/battle', 'b')).toBe('/_v/b/battle')
  expect(inCopy('/battle', '')).toBe('/battle')
})

test('a copy only gives out codes that lead to itself', () => {
  for (const copy of COPIES) {
    // The copy is fixed when the server starts, so each gets a process of its own.
    const { stdout } = Bun.spawnSync(['bun', '-e', `import { roomCode, freeCode, fourLetters } from './server/utils/roomCode'
const none = new Set()
console.log(JSON.stringify(Array.from({ length: 60 }, () => [roomCode('LIQ', none), freeCode(fourLetters, none), freeCode(() => crypto.randomUUID().slice(0, 6).toUpperCase(), none)]).flat()))`], { env: { ...process.env, NUXT_PUBLIC_COPY: copy } })
    const codes: string[] = JSON.parse(stdout.toString())
    expect(codes.length).toBe(180)
    expect(codes.filter(code => copyOf(code) !== copy)).toEqual([])
  }
})

test('every socket counts who is playing, and every page opens it in its own copy', () => {
  for (const file of readdirSync('server/routes', { recursive: true }) as string[]) {
    if (file.endsWith('.ts')) expect([file, readFileSync('server/routes/' + file, 'utf8').includes('defineWebSocketHandler')]).toEqual([file, false])
  }
  for (const file of readdirSync('app', { recursive: true }) as string[]) {
    if (!/\.(vue|ts)$/.test(file)) continue
    for (const [, what] of readFileSync('app/' + file, 'utf8').matchAll(/new WebSocket\(\s*(\w+)/g)) expect([file, what]).toEqual([file, 'socketUrl'])
  }
})

test('the smoke test asks the copy it is about, also before visitors go there', () => {
  expect(readFileSync('tests/smoke.mjs', 'utf8')).not.toMatch(/new URL\(['"`]/)
})

test('a copy hears from the router which one is the newest, and the router wants to know which site it is about', async () => {
  let says = '{"copy":"c","version":"1","world":"auralis"}'
  // As strict as the real one: it serves several sites and answers 404 to a name it doesn't know.
  const router = createServer((ask, answer) => {
    const known = ask.headers.host === 'games.gingermedia.biz' && ask.url === '/api/copy'
    answer.writeHead(known ? 200 : 404).end(known ? says : '')
  })
  await new Promise<void>(done => router.listen(0, '127.0.0.1', done))
  const at = 'http://127.0.0.1:' + (router.address() as AddressInfo).port
  expect(await newest(at)).toEqual({ copy: 'c', version: '1', world: 'auralis' })
  for (says of ['', 'null', '{}', '<html>']) expect([says, await newest(at)]).toEqual([says, undefined])
  expect(await newest(at + '/elsewhere')).toBeUndefined()
  await new Promise(done => router.close(done))
  expect(await newest(at)).toBeUndefined()
})
