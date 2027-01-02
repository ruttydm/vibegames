import type { Hooks, Peer } from 'crossws'

/** Whoever said nothing for this long doesn't hold up a release: a TV that was left on, or a tab somebody forgot. */
const QUIET = 30 * 60000
/** Who is here, and until when they count */
const heard = new Map<string, number>()

/** Somebody is playing in this copy. An agent says it with each call while somebody watches its war; without them the war is safe on disk. */
export const stir = (who: string, quiet = QUIET) => void heard.set(who, Date.now() + quiet)
export const settle = (who: string) => void heard.delete(who)
/** How many people are playing here. A release only takes the place of a copy where nobody is. */
export function playing(now = Date.now()) {
  for (const [who, until] of heard) if (now > until) heard.delete(who)
  return heard.size
}

/** What stands between us and a browser hangs up when nothing is said for 100 seconds, like a TV that waits for people. Browsers answer a ping by themselves. */
const BEAT = 30000
const open = new Set<Peer>()
export function beat() {
  for (const peer of open) {
    try {
      (peer.websocket as { ping?: () => void }).ping?.()
    } catch {
      // It is closing; we hear about that on its own.
    }
  }
}
setInterval(beat, BEAT).unref?.()

/** Every socket of a game goes through here, so it stays open while nothing is said, and a release knows that somebody is playing. */
export function defineRooms(hooks: Partial<Hooks>) {
  const gone = (peer: Peer) => {
    open.delete(peer)
    settle(peer.id)
  }
  return defineWebSocketHandler({
    ...hooks,
    open(peer) {
      open.add(peer)
      return hooks.open?.(peer)
    },
    message(peer, message) {
      stir(peer.id)
      return hooks.message?.(peer, message)
    },
    close(peer, details) {
      gone(peer)
      return hooks.close?.(peer, details)
    },
    error(peer, error) {
      gone(peer)
      return hooks.error?.(peer, error)
    }
  })
}
