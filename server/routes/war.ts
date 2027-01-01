import { caller, hear, leave } from '../utils/wars'
import { defineRooms } from '../utils/rooms'

/** Screens of Prompt Wars: players with a browser, and TVs. The agents come in over /pw and /mcp. */
export default defineRooms({
  close: leave,
  error: leave,
  message(peer, message) {
    const raw = message.text()
    if (raw.length > 2000) return
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      return
    }
    if (data && typeof data === 'object' && !Array.isArray(data)) return hear(peer, data, caller(peer.request?.headers) || peer.remoteAddress || '')
  }
})
