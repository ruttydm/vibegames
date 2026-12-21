import { SnakeGame, type SnakeSnapshot } from '../../app/games/snake/engine'
import type { Peer } from 'crossws'

// Player names generator
const adjectives = ['Neon', 'Pixel', 'Cyber', 'Retro', 'Turbo', 'Hyper', 'Ultra', 'Mega', 'Super', 'Atomic']
const nouns = ['Panda', 'Ninja', 'Dragon', 'Phoenix', 'Wolf', 'Tiger', 'Falcon', 'Shark', 'Viper', 'Ghost']
const colors = ['#ff2e63', '#00fff5', '#ffd700', '#39ff14', '#bf00ff', '#ff6b35']

function generatePlayerName(): string {
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)]
  const noun = nouns[Math.floor(Math.random() * nouns.length)]
  const num = Math.floor(Math.random() * 100)
  return `${adj}${noun}${num}`
}

function generateRoomCode(gameSlug: string): string {
  const prefix = gameSlug.toUpperCase().slice(0, 4)
  const code = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${code}`
}

function getPlayerColor(index: number): string {
  return colors[index % colors.length]!
}

export interface Player {
  id: string
  name: string
  color: string
  peer: Peer
  isHost: boolean
  isReady: boolean
  score: number
}

export interface Lobby {
  id: string
  gameSlug: string
  gameName: string
  players: Map<string, Player>
  maxPlayers: number
  status: 'waiting' | 'playing' | 'finished'
  createdAt: Date
  match?: SnakeGame
  countdown?: ReturnType<typeof setTimeout>
  hostId: string | null
}

class LobbyManager {
  private lobbies: Map<string, Lobby> = new Map()
  private playerToLobby: Map<string, string> = new Map()

  createLobby(gameSlug: string, gameName: string, maxPlayers: number): Lobby {
    const id = generateRoomCode(gameSlug)
    const lobby: Lobby = {
      id,
      gameSlug,
      gameName,
      players: new Map(),
      maxPlayers,
      status: 'waiting',
      createdAt: new Date(),
      hostId: null
    }
    this.lobbies.set(id, lobby)
    return lobby
  }

  getLobby(lobbyId: string): Lobby | undefined {
    return this.lobbies.get(lobbyId)
  }

  getAllLobbies(): Lobby[] {
    return Array.from(this.lobbies.values())
  }

  getPublicLobbies(): Array<{
    id: string
    gameSlug: string
    gameName: string
    players: number
    maxPlayers: number
    status: string
  }> {
    return Array.from(this.lobbies.values())
      .filter(l => l.status === 'waiting')
      .map(l => ({
        id: l.id,
        gameSlug: l.gameSlug,
        gameName: l.gameName,
        players: l.players.size,
        maxPlayers: l.maxPlayers,
        status: l.status
      }))
  }

  joinLobby(lobbyId: string, peer: Peer, playerName?: string): Player | null {
    const lobby = this.lobbies.get(lobbyId)
    if (!lobby) return null
    if (lobby.players.size >= lobby.maxPlayers) return null
    if (lobby.status !== 'waiting') return null

    const playerId = peer.id || crypto.randomUUID()
    const isHost = lobby.players.size === 0
    const player: Player = {
      id: playerId,
      name: playerName || generatePlayerName(),
      color: getPlayerColor(lobby.players.size),
      peer,
      isHost,
      isReady: false,
      score: 0
    }

    lobby.players.set(playerId, player)
    if (isHost) {
      lobby.hostId = playerId
    }
    this.playerToLobby.set(playerId, lobbyId)

    return player
  }

  leaveLobby(playerId: string): { lobby: Lobby; wasHost: boolean } | null {
    const lobbyId = this.playerToLobby.get(playerId)
    if (!lobbyId) return null

    const lobby = this.lobbies.get(lobbyId)
    if (!lobby) return null

    const player = lobby.players.get(playerId)
    const wasHost = player?.isHost || false

    const snake = lobby.match?.state.snakes.get(playerId)
    if (snake) snake.alive = false
    lobby.players.delete(playerId)
    this.playerToLobby.delete(playerId)

    // If lobby is empty, delete it
    if (lobby.players.size === 0) {
      clearTimeout(lobby.countdown)
      lobby.match?.stop()
      this.lobbies.delete(lobbyId)
      return { lobby, wasHost }
    }

    // If host left, assign new host
    if (wasHost && lobby.players.size > 0) {
      const newHost = lobby.players.values().next().value
      if (newHost) {
        newHost.isHost = true
        lobby.hostId = newHost.id
      }
    }

    return { lobby, wasHost }
  }

  setPlayerReady(playerId: string, ready: boolean): Lobby | null {
    const lobbyId = this.playerToLobby.get(playerId)
    if (!lobbyId) return null

    const lobby = this.lobbies.get(lobbyId)
    if (!lobby) return null

    const player = lobby.players.get(playerId)
    if (player) {
      player.isReady = ready
    }

    return lobby
  }

  startGame(lobbyId: string): Lobby | null {
    const lobby = this.lobbies.get(lobbyId)
    if (!lobby) return null
    if (lobby.status !== 'waiting') return null

    const match = new SnakeGame()
    lobby.match = match
    lobby.status = 'playing'
    for (const player of lobby.players.values()) match.addSnake(player.id, player.color)
    match.spawnFood(3)

    // One clock and food supply for all players, including the host.
    match.setOnUpdate(state => {
      const snapshot: SnakeSnapshot = { ...state, snakes: Array.from(state.snakes.values()) }
      for (const player of lobby.players.values()) {
        player.score = state.snakes.get(player.id)?.score ?? 0
      }
      this.broadcastToLobby(lobby.id, { type: 'game_state_sync', payload: { state: snapshot } })
    })
    match.setOnGameOver(winner => {
      lobby.status = 'finished'
      this.broadcastToLobby(lobby.id, {
        type: 'game_ended',
        payload: { players: this.getSerializablePlayers(lobby), winner }
      })
    })
    lobby.countdown = setTimeout(() => match.start(), 3200)
    return lobby
  }

  getPlayerLobby(playerId: string): Lobby | undefined {
    const lobbyId = this.playerToLobby.get(playerId)
    if (!lobbyId) return undefined
    return this.lobbies.get(lobbyId)
  }

  broadcastToLobby(lobbyId: string, message: unknown, excludePlayer?: string): void {
    const lobby = this.lobbies.get(lobbyId)
    if (!lobby) return

    const data = JSON.stringify(message)
    for (const [id, player] of lobby.players) {
      if (excludePlayer && id === excludePlayer) continue
      try {
        player.peer.send(data)
      } catch (e) {
        console.error(`Failed to send to player ${id}:`, e)
      }
    }
  }

  getSerializablePlayers(lobby: Lobby): Array<{
    id: string
    name: string
    color: string
    isHost: boolean
    isReady: boolean
    score: number
  }> {
    return Array.from(lobby.players.values()).map(p => ({
      id: p.id,
      name: p.name,
      color: p.color,
      isHost: p.isHost,
      isReady: p.isReady,
      score: p.score
    }))
  }
}

// Singleton instance
export const lobbyManager = new LobbyManager()
