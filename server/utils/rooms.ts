import type { Hooks, Peer } from 'crossws'

/** Whoever said nothing for this long doesn't hold up a release: a TV that was left on, or a tab somebody forgot. */
const QUIET = 30 * 60000
const heard = new Map<string, number>()

/** Somebody is playing in this copy. */
export const stir = (who: string) => void heard.set(who, Date.now())
/** How many people are playing here. A release only takes the place of a copy where nobody is. */
export function playing(now = Date.now()) {
  for (const [who, at] of heard) if (now - at > QUIET) heard.delete(who)
  return heard.size
}

/** Every socket of a game goes through here, so a release knows that somebody is playing. */
export function defineRooms(hooks: Partial<Hooks>) {
  const gone = (peer: Peer) => void heard.delete(peer.id)
  return defineWebSocketHandler({
    ...hooks,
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
