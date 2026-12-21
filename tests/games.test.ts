import { expect, test } from 'bun:test'
import type { Peer } from 'crossws'
import { useGames } from '../app/composables/useGames'
import { SnakeGame } from '../app/games/snake/engine'
import { lobbyManager } from '../server/utils/lobbyManager'

const peer = (id: string) => ({ id } as Peer)

test('each listed game has a thumbnail and a playable category', async () => {
  const catalog = useGames()
  const games = catalog.getAllGames()
  expect(new Set(games.map(game => game.slug)).size).toBe(games.length)
  for (const game of games) {
    expect(await Bun.file('public' + game.thumbnail).exists()).toBe(true)
    for (const category of game.categories) expect(catalog.getCategoryBySlug(category)).toBeDefined()
  }
  for (const category of catalog.getAllCategories()) {
    expect(catalog.getGamesByCategory(category.slug).length).toBeGreaterThan(0)
  }
  expect(catalog.getMultiplayerGames().map(game => game.slug)).toEqual(['snake', 'evosim', 'antcolony', 'party'])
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
