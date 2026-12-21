import { lobbyManager } from '../utils/lobbyManager'

import type { Direction } from '../../app/games/snake/engine'

type WSMessage =
  | { type: 'create_lobby', payload: { gameSlug: string, playerName?: string } }
  | { type: 'join_lobby', payload: { lobbyId: string, playerName?: string } }
  | { type: 'player_ready', payload: { ready: boolean } }
  | { type: 'game_action', payload: { action: string, data: { direction: Direction } } }
  | { type: 'chat_message', payload: { message: string } }
  | { type: 'get_lobbies' | 'leave_lobby' | 'start_game', payload?: never }

export default defineWebSocketHandler({
  open(peer) {
    console.log(`[WS] Client connected: ${peer.id}`)
  },

  close(peer) {
    console.log(`[WS] Client disconnected: ${peer.id}`)

    const result = lobbyManager.leaveLobby(peer.id!)
    if (result) {
      const { lobby, wasHost } = result

      // Notify remaining players
      if (lobby.players.size > 0) {
        lobbyManager.broadcastToLobby(lobby.id, {
          type: 'player_left',
          payload: {
            playerId: peer.id,
            players: lobbyManager.getSerializablePlayers(lobby),
            newHostId: wasHost ? lobby.hostId : null
          }
        })
      }
    }
  },

  error(peer, error) {
    console.error(`[WS] Error for ${peer.id}:`, error)
  },

  message(peer, message) {
    let data: WSMessage
    try {
      const parsed = JSON.parse(message.text())
      if (typeof parsed?.type !== 'string') throw new Error('Missing message type')
      data = { type: parsed.type, payload: parsed.payload ?? {} }
    } catch {
      peer.send(JSON.stringify({ type: 'error', payload: { message: 'Invalid JSON' } }))
      return
    }

    const { type, payload } = data
    if (['create_lobby', 'join_lobby'].includes(type) && lobbyManager.getPlayerLobby(peer.id!)) return

    switch (type) {
      case 'get_lobbies': {
        const lobbies = lobbyManager.getPublicLobbies()
        peer.send(JSON.stringify({
          type: 'lobbies_list',
          payload: { lobbies }
        }))
        break
      }

      case 'create_lobby': {
        const { gameSlug, playerName } = payload
        if (gameSlug !== 'snake') {
          peer.send(JSON.stringify({ type: 'error', payload: { message: 'Unsupported online game' } }))
          return
        }
        const lobby = lobbyManager.createLobby('snake', 'Snake', 4)
        const player = lobbyManager.joinLobby(lobby.id, peer, playerName)

        if (player) {
          peer.send(JSON.stringify({
            type: 'lobby_created',
            payload: {
              lobbyId: lobby.id,
              player: {
                id: player.id,
                name: player.name,
                color: player.color,
                isHost: player.isHost
              },
              players: lobbyManager.getSerializablePlayers(lobby),
              gameSlug: lobby.gameSlug,
              gameName: lobby.gameName,
              maxPlayers: lobby.maxPlayers
            }
          }))
        }
        break
      }

      case 'join_lobby': {
        const { lobbyId, playerName } = payload
        const lobby = lobbyManager.getLobby(lobbyId)

        if (!lobby) {
          peer.send(JSON.stringify({
            type: 'error',
            payload: { message: 'Lobby not found' }
          }))
          return
        }

        if (lobby.status !== 'waiting') {
          peer.send(JSON.stringify({
            type: 'error',
            payload: { message: 'Game already in progress' }
          }))
          return
        }

        if (lobby.players.size >= lobby.maxPlayers) {
          peer.send(JSON.stringify({
            type: 'error',
            payload: { message: 'Lobby is full' }
          }))
          return
        }

        const player = lobbyManager.joinLobby(lobbyId, peer, playerName)
        if (player) {
          // Send to joining player
          peer.send(JSON.stringify({
            type: 'lobby_joined',
            payload: {
              lobbyId: lobby.id,
              player: {
                id: player.id,
                name: player.name,
                color: player.color,
                isHost: player.isHost
              },
              players: lobbyManager.getSerializablePlayers(lobby),
              gameSlug: lobby.gameSlug,
              gameName: lobby.gameName,
              maxPlayers: lobby.maxPlayers
            }
          }))

          // Notify other players
          lobbyManager.broadcastToLobby(lobbyId, {
            type: 'player_joined',
            payload: {
              player: {
                id: player.id,
                name: player.name,
                color: player.color,
                isHost: player.isHost
              },
              players: lobbyManager.getSerializablePlayers(lobby)
            }
          }, player.id)
        }
        break
      }

      case 'leave_lobby': {
        const result = lobbyManager.leaveLobby(peer.id!)
        if (result) {
          const { lobby, wasHost } = result

          peer.send(JSON.stringify({
            type: 'lobby_left',
            payload: { success: true }
          }))

          // Notify remaining players
          if (lobby.players.size > 0) {
            lobbyManager.broadcastToLobby(lobby.id, {
              type: 'player_left',
              payload: {
                playerId: peer.id,
                players: lobbyManager.getSerializablePlayers(lobby),
                newHostId: wasHost ? lobby.hostId : null
              }
            })
          }
        }
        break
      }

      case 'player_ready': {
        const { ready } = payload
        const lobby = lobbyManager.setPlayerReady(peer.id!, ready)

        if (lobby) {
          lobbyManager.broadcastToLobby(lobby.id, {
            type: 'player_ready_changed',
            payload: {
              playerId: peer.id,
              ready,
              players: lobbyManager.getSerializablePlayers(lobby)
            }
          })
        }
        break
      }

      case 'start_game': {
        const lobby = lobbyManager.getPlayerLobby(peer.id!)
        if (!lobby) return

        const player = lobby.players.get(peer.id!)
        if (!player?.isHost) {
          peer.send(JSON.stringify({
            type: 'error',
            payload: { message: 'Only the host can start the game' }
          }))
          return
        }

        // Check if all players are ready (except host)
        const allReady = Array.from(lobby.players.values())
          .filter(p => !p.isHost)
          .every(p => p.isReady)

        if (!allReady && lobby.players.size > 1) {
          peer.send(JSON.stringify({
            type: 'error',
            payload: { message: 'Not all players are ready' }
          }))
          return
        }

        if (!lobbyManager.startGame(lobby.id)) return

        lobbyManager.broadcastToLobby(lobby.id, {
          type: 'game_started',
          payload: {
            players: lobbyManager.getSerializablePlayers(lobby)
          }
        })
        break
      }

      case 'game_action': {
        const lobby = lobbyManager.getPlayerLobby(peer.id!)
        const direction = payload.data?.direction
        if (lobby?.status === 'playing' && payload.action === 'direction'
          && ['up', 'down', 'left', 'right'].includes(direction)) {
          lobby.match?.setDirection(peer.id!, direction)
        }
        break
      }

      case 'chat_message': {
        const lobby = lobbyManager.getPlayerLobby(peer.id!)
        if (!lobby) return

        const player = lobby.players.get(peer.id!)
        if (!player) return

        lobbyManager.broadcastToLobby(lobby.id, {
          type: 'chat_message',
          payload: {
            playerId: peer.id,
            playerName: player.name,
            playerColor: player.color,
            message: payload.message
          }
        })
        break
      }

      default:
        peer.send(JSON.stringify({
          type: 'error',
          payload: { message: `Unknown message type: ${type}` }
        }))
    }
  }
})
