import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { copyOf, inCopy } from '~/utils/copies'
import { PUBLIC } from '~/utils/matches'

type Place = Pick<RouteLocationNormalizedLoaded, 'path' | 'query' | 'params' | 'fullPath'>
/** What this tab plays without a code in its address, so a reload finds the copy it plays in */
const KEY = 'vibegames.copy'
const FRESH = 15000

/** The copy this page came from. Empty on a dev box and in CI, where there is only one. */
let own = '', version = ''
let asked = 0, old = false, asking: Promise<boolean> | undefined

/** A socket to the copy of this page, or to the one where the room with this code lives. */
export const socketUrl = (path: string, code?: string) =>
  `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${inCopy(path, own && ((code && copyOf(code)) || own))}`
/** An address on the server that remembers something about this page's games */
export const ownUrl = (path: string) => inCopy(path, own)

/** The code of the room that a page opens */
export function codeIn({ path, query, params }: Place) {
  if (typeof query.join === 'string') return query.join === PUBLIC ? undefined : query.join
  const code = path.startsWith('/night/') ? params.code : path.startsWith('/party/') ? params.room : undefined
  return typeof code === 'string' && code ? code : undefined
}
const loose = (to: Place) => playsFromUrl(to) && !codeIn(to)

/** Is there a newer copy for new games? When in doubt: no. */
function replaced() {
  if (!own) return Promise.resolve(false)
  if (Date.now() - asked < FRESH) return Promise.resolve(old)
  return asking ??= fetch('/api/copy', { signal: AbortSignal.timeout(1500) }).then(r => r.json()).then(({ copy }) => {
    asked = Date.now()
    return old = !!copy && copy !== own
  }).catch(() => old).finally(() => asking = undefined)
}
function remember(value?: string) {
  try {
    if (value) sessionStorage.setItem(KEY, value)
    else sessionStorage.removeItem(KEY)
  } catch {
    // Without storage, a reload of a game without a code starts it anew.
  }
}
function remembered() {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}
function leaveFor(path: string) {
  remember()
  location.assign(path)
}

/** Before a new public match in the same page: go on in the newest copy, where the others are. True when the page goes away. */
export async function movedOn(path: string) {
  if (!await replaced()) return false
  leaveFor(path)
  return true
}

/** Call once, before the first page shows. False when the page goes away to the copy where this tab plays. */
export function settleIn(copy: string, commit: string) {
  own = copy
  version = commit
  if (!own) return true
  const { pathname, search } = location, query = new URLSearchParams(search), asked = query.get('at'), was = remembered()
  const go = (at?: string) => {
    if (at) query.set('at', at)
    else query.delete('at')
    return pathname + (query.size ? '?' + query : '')
  }
  const here = loose({ path: pathname, fullPath: '', params: { slug: pathname.split('/')[2]! }, query: Object.fromEntries(query) })
  if (was && was !== own + version && here) {
    // This tab was playing in another copy. Ask for that one, once.
    if (!asked && was[0] !== own) {
      location.replace(go(was[0]))
      return false
    }
    // That copy runs something else by now, so the game is gone. Start again in the newest one.
    remember()
    if (asked) {
      location.replace(go())
      return false
    }
  }
  if (asked && !was) {
    // Somebody else's address: what they played is not here.
    location.replace(go())
    return false
  }
  if (asked) history.replaceState(history.state, '', go())
  return true
}

/** Where to go from here: true in this page, false when another copy takes over. */
export async function mayStay(to: Place, from: Place, evening: boolean) {
  if (!own) return true
  const code = codeIn(to)
  if (code) {
    const copy = copyOf(code)
    if (!copy || copy === own || code === codeIn(from)) return true
    leaveFor(to.fullPath)
    return false
  }
  // A result with its stars is still on the game's own page, and a shared evening isn't torn apart: a TV would leave full screen.
  if (evening || (to.path === from.path && !loose(to))) return true
  const late = loose(to) || to.query.create ? await replaced() : old
  void replaced()
  if (!late) return true
  leaveFor(to.fullPath)
  return false
}
/** Keep in mind what this tab plays. */
export const settled = (to: Place) => own && remember(loose(to) ? own + version : undefined)
