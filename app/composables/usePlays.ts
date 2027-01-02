import { endless, gameBySlug, GAMES } from '~/catalog'
import { pastOf, reached } from '~/utils/achievements'
import { FROM_BEFORE, POCKET, SHORTEST_PLAY, worth, type Ending, type Play, type Result, type Settled, type Worth } from '~/utils/levels'
import { kindOf, type Kind } from '~/utils/ratings'

const NOW = 'vibegames.play', BEFORE = 'vibegames.pocket', DAYS = 'vibegames.days'
const BEAT = 60000
interface Current {
  game: string
  kind: Kind
  /** The same round after a reload is the same play. */
  key?: string
  /** The server's number for it; a guest has none */
  id?: string
  /** Seconds that are already settled, when the server had to begin again */
  settled: number
  seconds: number
  /** Beaten, and still watching: whoever goes now played to the end. */
  out?: boolean
  /** What the game saw happen */
  marks?: string[]
  /** The server knows that somebody plays this; it counts everybody, without who it was. */
  counted?: boolean
}
/** What the last play brought, for the result */
export interface Haul { play: Play; worth: Worth; /** What they had before, or nothing for a guest */ before?: number; got: number; /** The server's answer, a moment later */ settled?: Settled; /** New achievements */ achievements: string[] }

const current = shallowRef<Current>()
const haul = shallowRef<Haul>()
/** What a guest played before, newest last. It stays in this browser. */
const pocket = shallowRef<(Play & { at: number })[]>([])
/** Why the clock stands still: paused, hidden, beaten. */
const still = new Set<string>()
let since = 0, timer: ReturnType<typeof setInterval> | undefined, teller: ReturnType<typeof setTimeout> | undefined, started: Promise<void> | undefined, ready = false

const stored = <T>(storage: Storage, key: string) => {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}
const store = (storage: () => Storage, key: string, value?: unknown) => {
  try {
    if (value === undefined) storage().removeItem(key)
    else storage().setItem(key, JSON.stringify(value))
  } catch {
    // Storage is blocked; then it lasts as long as this page.
  }
}

/**
 * Plays: one person in one game, from its start to its end or until they leave. Every play gives sticks.
 * `useBattle()` and `useTable()` do all of this by themselves; a game without rooms calls `begin` and `end`.
 */
export function usePlays() {
  const { account, setAccount } = usePlayer()
  const people = useState('ratings-people', () => 1)
  const router = useRouter()

  if (import.meta.client && !ready) {
    ready = true
    const old = stored<typeof pocket.value>(localStorage, BEFORE)
    if (Array.isArray(old)) pocket.value = old
    const hidden = () => rest('hidden', document.hidden)
    document.addEventListener('visibilitychange', () => {
      hidden()
      void beat()
    })
    window.addEventListener('pagehide', () => void beat())
    hidden()
    // A link straight into a game starts it before we know who this is. This watches for as long as the page is open, not only in this component.
    effectScope(true).run(() => watch(() => account.value?.name, (name) => {
      const play = current.value
      if (name && play && !play.id) started = open(play)
    }))
  }

  /** Add up the time until now. */
  function count() {
    const now = performance.now()
    if (current.value && since && !still.size) current.value.seconds += (now - since) / 1000
    since = now
  }
  function rest(why: string, on: boolean) {
    count()
    if (on) still.add(why)
    else still.delete(why)
  }
  function sheet(ended: Ending, { place, of, score }: Result = {}): Play {
    const { game, kind, seconds, settled, marks } = current.value!
    return {
      game, kind, people: Math.min(50, people.value), seconds: Math.round(seconds - settled), ended,
      ...place && of && { place, of }, ...score !== undefined && { score: Math.round(score) }, ...marks && { marks }
    }
  }
  /** Half a minute in it counts as a play, for guests too. This browser alone knows when it played the game before. */
  function tell() {
    count()
    const play = current.value
    if (!play || play.counted) return
    const left = SHORTEST_PLAY - play.seconds
    if (left > 0) return void (teller = setTimeout(tell, Math.max(1, left) * 1000))
    play.counted = true
    store(() => sessionStorage, NOW, play)
    const days = stored<Record<string, string>>(localStorage, DAYS) ?? {}, last = days[play.game], today = new Date().toLocaleDateString('sv')
    store(() => localStorage, DAYS, { ...days, [play.game]: today })
    $fetch('/api/visit', { method: 'POST', keepalive: true, retry: 0, body: { game: play.game, visit: !last ? 'first' : last === today ? 'again' : 'back' } }).catch(() => {})
  }
  const post = (deed: string, body: object) => $fetch<{ id?: string; gone?: 'here' | 'elsewhere'; settled?: Settled }>(ownUrl(`/api/play/${deed}`), { method: 'POST', keepalive: true, retry: 0, body })

  async function open(play: Current) {
    if (!account.value) return
    try {
      play.id = (await post('begin', sheet('left'))).id
      store(() => sessionStorage, NOW, play)
    } catch {
      // The next beat tries again.
    }
  }
  /** Tell the server how it goes, so a phone that dies keeps what it earned. */
  async function beat() {
    count()
    const play = current.value
    if (!play) return
    store(() => sessionStorage, NOW, play)
    if (!account.value) return
    if (!play.id) return void (started = open(play))
    try {
      const { gone } = await post('beat', { id: play.id, ...sheet(play.out ? 'lost' : 'left') })
      if (!gone || current.value !== play) return
      if (gone === 'elsewhere') return drop()
      // The server started again and settled what it had. We go on from there.
      play.id = undefined
      play.settled = play.seconds
      started = open(play)
    } catch {
      // Only this beat is lost.
    }
  }
  function drop() {
    clearInterval(timer)
    clearTimeout(teller)
    current.value = undefined
    still.delete('out')
    store(() => sessionStorage, NOW)
  }

  /** A game starts. With the `key` of the round that is already on, it just goes on. */
  function begin(game: string, key?: string) {
    if (import.meta.server || (key && current.value?.key === key)) return
    leave()
    haul.value = undefined
    const last = key ? stored<Current>(sessionStorage, NOW) : null
    count()
    const play: Current = current.value = last?.key === key && last?.game === game ? last : { game, kind: kindOf(router.currentRoute.value.query, people.value), key, settled: 0, seconds: 0 }
    if (play.out) still.add('out')
    timer = setInterval(() => void beat(), BEAT)
    if (!play.id) started = open(play)
    tell()
  }
  /** Beaten, while the others play on. Watching is not playing. */
  function out() {
    if (!current.value || current.value.out) return
    rest('out', true)
    current.value.out = true
  }
  /** Something happened that an achievement of this game waits for. Say it as often as you like. */
  function mark(what: string) {
    const play = current.value
    if (!play || play.marks?.includes(what)) return
    play.marks = [...play.marks ?? [], what]
    store(() => sessionStorage, NOW, play)
  }
  /** What a guest would have with these plays */
  const earned = (plays: typeof pocket.value) => reached(pastOf(plays, game => endless(gameBySlug(game))), GAMES.length)
  function finish(ended: Ending, result?: Result) {
    count()
    const play = current.value
    if (!play) return
    const done = sheet(ended, result), value = worth(done, endless(gameBySlug(play.game))), me = account.value
    drop()
    if (!value.total) return void (me && play.id && void post('end', { id: play.id, ...done }).catch(() => {}))
    haul.value = { play: done, worth: value, before: me?.sticks, got: value.total, achievements: [] }
    if (!me) {
      const before = earned(pocket.value)
      pocket.value = [...pocket.value, { ...done, at: Date.now() }].slice(-POCKET)
      haul.value = { ...haul.value, achievements: earned(pocket.value).filter(id => !before.includes(id)) }
      return store(() => localStorage, BEFORE, pocket.value)
    }
    void send(play, done, haul.value)
  }
  const leave = () => finish(current.value?.out ? 'lost' : 'left')
  async function send(play: Current, done: Play, shown: Haul) {
    try {
      // Over before the server had even heard of it
      await started
      const { settled } = await post('end', { id: play.id, ...done })
      if (!settled || !account.value) return
      setAccount({ ...account.value, sticks: settled.sticks })
      if (haul.value === shown) haul.value = { ...shown, before: settled.sticks - settled.got, got: settled.got, settled, achievements: settled.achievements ?? [] }
    } catch {
      // The server settles what it knows by itself, in a while.
    }
  }

  return {
    haul, pocket, begin, rest, out, mark,
    /** It's over. `won` is left out when nobody can win. */
    end: (result: Result = {}) => finish(result.won === undefined ? 'played' : result.won ? 'won' : 'lost', result),
    leave,
    /** What they would have if it ended now */
    sofar: () => {
      count()
      return current.value ? worth(sheet('lost')).total : 0
    },
    /** Sticks that wait for an account */
    waiting: computed(() => Math.min(FROM_BEFORE, pocket.value.reduce((sum, play) => sum + worth(play, endless(gameBySlug(play.game))).total, 0))),
    /** And achievements */
    found: computed(() => earned(pocket.value).length),
    /** A new account took everything along; the result on the screen is theirs now. */
    emptyPocket: () => {
      pocket.value = []
      store(() => localStorage, BEFORE)
      const sticks = account.value?.sticks
      if (haul.value && haul.value.before === undefined && sticks !== undefined) haul.value = { ...haul.value, before: Math.max(0, sticks - haul.value.got) }
    }
  }
}
