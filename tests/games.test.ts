import { expect, test } from 'bun:test'
import type { Peer } from 'crossws'
import { seats, useGames } from '../app/composables/useGames'
import { SnakeGame } from '../app/games/snake/engine'
import { roomPath } from '../app/utils/rooms'
import { lobbyManager } from '../server/utils/lobbyManager'

const peer = (id: string) => ({ id } as Peer)

test('each listed game has a thumbnail and a playable category', async () => {
  const catalog = useGames()
  const games = catalog.getAllGames()
  expect(new Set(games.map(game => game.slug)).size).toBe(games.length)
  for (const game of games) {
    const art = await Bun.file('public' + game.thumbnail).text()
    expect(art).toContain(`fill="${game.ground}" d="M0 0h320v180H0z"`)
    expect(await Bun.file(`public/games/${game.slug}/og.png`).exists()).toBe(true)
    if (game.slug !== 'party') expect(await Bun.file(`public/games/${game.slug}/hero.svg`).exists()).toBe(true)
    for (const category of game.categories) expect(catalog.getCategoryBySlug(category)).toBeDefined()
  }
  for (const category of catalog.getAllCategories()) {
    expect(catalog.getGamesByCategory(category.slug).length).toBeGreaterThan(0)
  }
  expect(catalog.getMultiplayerGames().map(game => game.slug)).toEqual(['snake', 'evosim', 'antcolony', 'liquidwar', 'lunar', 'party'])
})

test('Snake rejects a reversal but accepts a perpendicular turn', () => {
  const match = new SnakeGame()
  const player = match.addSnake('one', 'red')
  match.setDirection('one', 'left')
  expect(player.nextDirection).toBe('right')
  match.setDirection('one', 'up')
  expect(player.nextDirection).toBe('up')
})

test('a waiting lobby transfers ownership and releases its last player', () => {
  const lobby = lobbyManager.createLobby('snake', 'Snake', 2)
  lobbyManager.joinLobby(lobby.id, peer('a'))
  lobbyManager.joinLobby(lobby.id, peer('b'))
  lobbyManager.leaveLobby('a')
  expect(lobby.players.get('b')?.isHost).toBe(true)
  expect(lobby.hostId).toBe('b')
  lobbyManager.leaveLobby('b')
  expect(lobbyManager.getLobby(lobby.id)).toBeUndefined()
})

test('every kind of room code opens its own game', () => {
  expect(roomPath(' snak-7q2b ')).toBe('/games/snake?join=SNAK-7Q2B')
  expect(roomPath('EVO-3F0A9')).toBe('/games/evosim?join=EVO-3F0A9')
  expect(roomPath('4c07be')).toBe('/games/antcolony?join=4C07BE')
  expect(roomPath('liq-7q2b')).toBe('/games/liquidwar?join=LIQ-7Q2B')
  expect(roomPath('MOON-7Q2B')).toBe('/games/lunar?join=MOON-7Q2B')
  expect(roomPath('7Q2B')).toBe('/party/7Q2B/play')
  expect(roomPath('PRTY-7Q2B')).toBe('/party/7Q2B/play')
  for (const code of ['', 'SNAK-', 'EVO-ZZZZZ', '../admin', 'hello!']) expect(roomPath(code)).toBeNull()
})

test('the player picker finds games that seat the group', () => {
  const fits = (n: number) => useGames().getAllGames().filter(game => seats(game, n)).map(game => game.slug)
  expect(fits(1)).not.toContain('party')
  expect(fits(2)).not.toContain('asteroids')
  expect(fits(5)).toEqual(['liquidwar', 'lunar', 'party'])
  expect(fits(9)).toEqual(['liquidwar', 'party'])
})
