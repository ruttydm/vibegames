import { expect, test } from 'bun:test'
import type { Peer } from 'crossws'
import { useGames } from '../app/composables/useGames'
import { SnakeGame } from '../app/games/snake/engine'
import { partyManager } from '../server/utils/partyManager'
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
  expect(catalog.getMultiplayerGames().map(game => game.slug)).toEqual(['snake', 'party'])
})

test('Snake rejects a reversal but accepts a perpendicular turn', () => {
  const match = new SnakeGame()
  const player = match.addSnake('one', 'red')
  match.setDirection('one', 'left')
  expect(player.nextDirection).toBe('right')
  match.setDirection('one', 'up')
  expect(player.nextDirection).toBe('up')
})

test('a party can hold six controllers plus its display', () => {
  const room = partyManager.createRoom(6)
  expect(partyManager.joinRoom(room.id, peer('display'))?.isHost).toBe(true)
  for (let i = 0; i < 6; i++) {
    expect(partyManager.joinRoom(room.id, peer(String(i)))?.isHost).toBe(false)
  }
  expect(partyManager.joinRoom(room.id, peer('extra'))).toBeNull()
  for (const id of room.players.keys()) partyManager.leaveRoom(id)
  expect(partyManager.getRoom(room.id)).toBeUndefined()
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

test('three rounds per mini-game finish a party without repeating the first game', () => {
  const room = partyManager.createRoom()
  partyManager.joinRoom(room.id, peer('host'))
  partyManager.startParty(room.id)
  for (const [index, gameId] of room.games.entries()) {
    for (let round = 1; round <= room.roundsPerGame; round++) {
      partyManager.initMiniGame(room.id, gameId, {})
      expect(room.currentGameIndex).toBe(index)
      expect(room.miniGame?.round).toBe(round)
      const result = partyManager.advanceRound(room.id)
      expect(result?.isGameOver).toBe(round === room.roundsPerGame)
      expect(result?.isPartyOver).toBe(index === room.games.length - 1 && round === room.roundsPerGame)
    }
  }
  partyManager.leaveRoom('host')
})
