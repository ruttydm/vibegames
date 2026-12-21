import type { SnakeSnapshot } from '~/games/snake/engine'

export interface LobbyPlayer {
  id: string
  name: string
  color: string
  isHost: boolean
  isReady: boolean
  score: number
}

type LobbyMessage =
  | { type: 'lobby_created' | 'lobby_joined', payload: { lobbyId: string, gameSlug: string, gameName: string, maxPlayers: number, players: LobbyPlayer[], player: { id: string } } }
  | { type: 'player_joined' | 'player_left' | 'player_ready_changed' | 'game_started' | 'game_ended', payload: { players: LobbyPlayer[] } }
  | { type: 'lobby_left', payload: unknown }
  | { type: 'game_state_sync', payload: { state: SnakeSnapshot } }
  | { type: 'error', payload: { message: string } }

export interface LobbyState {
  id: string | null
  gameSlug: string | null
  gameName: string | null
  players: LobbyPlayer[]
  maxPlayers: number
  status: 'disconnected' | 'connecting' | 'waiting' | 'playing' | 'finished'
  currentPlayer: LobbyPlayer | null
  gameState: SnakeSnapshot | null
  error: string | null
}


export function useMultiplayer() {
  const ws = ref<WebSocket | null>(null)
  const isConnected = ref(false)

  const lobby = reactive<LobbyState>({
    id: null,
    gameSlug: null,
    gameName: null,
    players: [],
    maxPlayers: 4,
    status: 'disconnected',
    currentPlayer: null,
    gameState: null,
    error: null
  })

  const isHost = computed(() => lobby.currentPlayer?.isHost ?? false)
  const playerCount = computed(() => lobby.players.length)
  const canStart = computed(() => {
    if (!isHost.value) return false
    if (lobby.players.length < 2) return true // Can play alone
    return lobby.players.filter(p => !p.isHost).every(p => p.isReady)
  })

  function connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (ws.value?.readyState === WebSocket.OPEN) {
        resolve()
        return
      }

      lobby.status = 'connecting'
      lobby.error = null

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${protocol}//${window.location.host}/_ws`

      ws.value = new WebSocket(wsUrl)

      ws.value.onopen = () => {
        isConnected.value = true
        lobby.status = 'disconnected'
        resolve()
      }

      ws.value.onclose = () => {
        isConnected.value = false
        resetLobby()
        ws.value = null
      }

      ws.value.onerror = (error) => {
        lobby.error = 'Connection failed'
        reject(error)
      }

      ws.value.onmessage = (event) => {
        try {
          handleMessage(JSON.parse(event.data))
        } catch (e) {
          console.error('Failed to parse message:', e)
        }
      }
    })
  }

  function disconnect() {
    if (ws.value) {
      ws.value.close()
      ws.value = null
    }
    isConnected.value = false
    resetLobby()
  }

  function resetLobby() {
    lobby.id = null
    lobby.gameSlug = null
    lobby.gameName = null
    lobby.players = []
    lobby.maxPlayers = 4
    lobby.status = 'disconnected'
    lobby.currentPlayer = null
    lobby.gameState = null
    lobby.error = null
  }

  function send(type: string, payload?: unknown) {
    if (ws.value?.readyState === WebSocket.OPEN) {
      ws.value.send(JSON.stringify({ type, payload }))
    }
  }

  function handleMessage({ type, payload }: LobbyMessage) {
    switch (type) {
      case 'lobby_created':
      case 'lobby_joined':
        lobby.id = payload.lobbyId
        lobby.gameSlug = payload.gameSlug
        lobby.gameName = payload.gameName
        lobby.maxPlayers = payload.maxPlayers
        lobby.players = payload.players
        lobby.currentPlayer = lobby.players.find(p => p.id === payload.player.id) ?? null
        lobby.error = null
        lobby.status = 'waiting'
        break

      case 'player_joined':
      case 'player_left':
      case 'player_ready_changed':
        lobby.players = payload.players
        lobby.currentPlayer = lobby.players.find(p => p.id === lobby.currentPlayer?.id) ?? null
        break

      case 'lobby_left':
        resetLobby()
        break

      case 'game_started':
        lobby.status = 'playing'
        lobby.players = payload.players
        lobby.gameState = null
        break

      case 'game_state_sync':
        lobby.gameState = payload.state
        break

      case 'game_ended':
        lobby.status = 'finished'
        lobby.players = payload.players
        break

      case 'error':
        lobby.error = payload.message
        break
    }
  }

  // Lobby actions
  async function createLobby(playerName?: string) {
    await connect()
    send('create_lobby', { gameSlug: 'snake', playerName })
  }

  async function joinLobby(lobbyId: string, playerName?: string) {
    await connect()
    send('join_lobby', { lobbyId, playerName })
  }

  function leaveLobby() {
    send('leave_lobby')
    resetLobby()
  }

  function setReady(ready: boolean) {
    send('player_ready', { ready })
  }

  function startGame() {
    if (isHost.value) {
      send('start_game')
    }
  }

  function sendGameAction(action: string, data?: unknown) {
    send('game_action', { action, data })
  }

  // Cleanup on unmount
  onUnmounted(() => {
    if (lobby.id) {
      leaveLobby()
    }
    disconnect()
  })

  return {
    // State
    lobby,
    isConnected,
    isHost,
    playerCount,
    canStart,

    // Connection
    connect,
    disconnect,

    // Lobby actions
    createLobby,
    joinLobby,
    leaveLobby,
    setReady,
    startGame,

    // Game actions
    sendGameAction
  }
}
