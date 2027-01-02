import type { Result, Worn } from '~/utils/levels'
import { PUBLIC } from '~/utils/matches'

interface TableView { code: string; serial: number; end: number; paused: number | null; phase: string }
interface News<View, Mine> { view: View; mine?: Mine; you: number; lead: number; ticket: string; now: number; /** Real people who are here */ people?: number; /** Of who has an account, by seat */ worn?: Record<number, Worn>; /** Only in a public match, where nobody leads */ open?: OpenTable }
export interface OpenTable { name: string; about: string; size: number; starts: number }

/**
 * This screen's place in a room that the server runs (server/utils/table.ts): the TV or one player.
 * `result` says how it went for a player, and nothing while they are still in the game.
 * `moving` gets the small messages of a game where somebody moves all the time.
 */
export function useTable<View extends TableView, Mine>(path: string, game: string, result: (view: View, you: number) => Result | undefined, heard?: (view: View, last?: View) => void, moving?: (pulse: unknown) => void) {
  const SEAT = `vibegames.${game}.seat`
  const { playerName } = usePlayer()
  const route = useRoute()
  const view = shallowRef<View>()
  const mine = shallowRef<Mine>()
  const you = ref(-1)
  const lead = ref(-1)
  const now = ref(Date.now())
  const open = shallowRef<OpenTable>()
  const starts = ref(0)
  let seat: { code: string; ticket: string } | undefined
  let offset = 0, ahead = -Infinity, retry: ReturnType<typeof setTimeout> | undefined
  let fallback: (() => void) | undefined
  const evening = useNight()
  const { met } = useRatings()
  const plays = usePlays()
  const worn = useWorn()
  /** In a game that counts as a play, until there is a result */
  let playing = false
  /** This screen opened the room for others, so it tells the game night about it. */
  let made = false

  const link = useGameRoom<News<View, Mine> | { moved: string } | { pulse: unknown; now: number }>(path, (message) => {
    if ('moved' in message) {
      link.close()
      return void navigateTo(publicPath(message.moved), { replace: true })
    }
    if ('pulse' in message) {
      ahead = Math.max(ahead, message.now - Date.now())
      return moving?.(message.pulse)
    }
    heard?.(message.view, view.value)
    offset = message.now - Date.now()
    ahead = Math.max(ahead, offset)
    now.value = message.now
    view.value = message.view
    mine.value = message.mine
    you.value = message.you
    lead.value = message.lead
    open.value = message.open
    met(message.people ?? 1)
    worn.value = message.worn ?? {}
    if (message.you !== -1) follow(message.view, message.you)
    starts.value = message.open ? Date.now() + message.open.starts : 0
    fallback = undefined
    if (made) evening.opened(game, message.view.code, message.you === -1)
    seat = { code: message.view.code, ticket: message.ticket }
    try {
      sessionStorage.setItem(SEAT, JSON.stringify(seat))
    } catch {
      // Without storage a reload takes a new seat.
    }
  })

  function follow(view: View, you: number) {
    const over = view.phase === 'lobby' ? undefined : result(view, you)
    if (!playing && !over && view.phase !== 'lobby') {
      playing = true
      plays.begin(game, view.code)
    } else if (playing && (over || view.phase === 'lobby')) {
      playing = false
      if (over) plays.end(over)
      else plays.leave()
    }
    plays.rest('table', playing && view.paused !== null)
  }

  const left = computed(() => {
    const { end, paused } = view.value ?? {}
    return end ? Math.max(0, paused ?? end - now.value) : undefined
  })

  /** The server's time, by the message that came through quickest. It runs on smoothly, for things that move. */
  const serverTime = () => Date.now() + (ahead === -Infinity ? 0 : ahead)

  function forget() {
    seat = undefined
    try {
      sessionStorage.removeItem(SEAT)
    } catch {
      // Nothing was stored.
    }
  }
  function send(message: object) {
    link.send({ ...message, serial: view.value?.serial })
  }
  function create(hello: { tv?: boolean; solo?: boolean } = {}) {
    made = !hello.solo
    link.open({ create: true, name: playerName.value, ...hello })
  }
  function join(code: string) {
    made = false
    link.open({ join: code, name: playerName.value, fresh: wantsFresh() })
  }
  /** Take the old seat again after a reload; otherwise do `other`. */
  function resume(code: string | undefined, other: () => void) {
    try {
      seat = JSON.parse(sessionStorage.getItem(SEAT) || 'null') ?? undefined
    } catch {
      seat = undefined
    }
    if (!seat || (code && code !== PUBLIC && code !== seat.code)) return other()
    fallback = other
    link.open({ join: seat.code, back: seat.ticket, name: playerName.value })
  }
  const back = () => {
    if (seat && link.status.value === 'closed') link.open({ join: seat.code, back: seat.ticket, name: playerName.value })
  }
  watch(link.status, (status) => {
    if (status !== 'closed') return
    evening.opened(game)
    const refused = link.refused.value
    if (refused) {
      view.value = undefined
      forget()
      const next = fallback
      fallback = undefined
      if (refused === 'missing') next?.()
      return
    }
    clearTimeout(retry)
    if (seat) retry = setTimeout(back, 1500)
  })
  const problem = computed(() => ({
    sailing: 'That crew has already set sail and every place is taken. Join the next game.',
    late: 'That game is already under way. Ask for a chair in the next one.',
    removed: 'You were taken off the list. Join again if that was a mistake.',
    elsewhere: 'You opened this seat on another screen, so it stopped here.'
  } as Record<string, string>)[link.refused.value] ?? link.problem.value)

  // A phone must not fall asleep between two turns.
  let lock: { release: () => Promise<void> } | undefined
  async function awake() {
    if (document.visibilityState !== 'visible') return
    back()
    try {
      lock = await navigator.wakeLock?.request('screen')
    } catch {
      // Battery saver may refuse.
    }
  }
  let clock: ReturnType<typeof setInterval>
  onMounted(() => {
    clock = setInterval(() => {
      now.value = Date.now() + offset
    }, 250)
    document.addEventListener('visibilitychange', awake)
    void awake()
  })
  onBeforeUnmount(() => {
    evening.opened(game)
    plays.leave()
    plays.rest('table', false)
    send({ leave: true })
    forget()
    clearInterval(clock)
    clearTimeout(retry)
    document.removeEventListener('visibilitychange', awake)
    void lock?.release().catch(() => {})
  })

  return {
    view, mine, you, lead, problem, now, left, open, /** Seconds until a public match starts */ wait: useCountdown(starts),
    tv: computed(() => you.value === -1),
    leading: computed(() => you.value === -1 || you.value === lead.value),
    seconds: computed(() => left.value === undefined ? undefined : Math.ceil(left.value / 1000)),
    lost: computed(() => !!view.value && link.status.value !== 'open'), opening: computed(() => link.status.value === 'opening'),
    create, join, resume, send, serverTime,
    code: computed(() => typeof route.query.join === 'string' ? route.query.join.toUpperCase() : undefined)
  }
}
