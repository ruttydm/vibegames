import type { Answer, Call, Mine, Orders, SeaView, Water } from '~/games/auldlangsea/engine'
import type { FromSea } from '~/games/auldlangsea/room'

const SEAT = 'vibegames.auldlangsea.seat'
/** The cards lie open for a moment before the chart gives away who won. */
export const REVEAL = 3400

/** This screen's place at the table of Auld Lang Sea: the TV or one captain. */
export function useSea() {
  const { playerName } = usePlayer()
  const route = useRoute()
  const sea = shallowRef<SeaView>()
  const mine = shallowRef<Mine>()
  const you = ref(-1)
  const lead = ref(-1)
  const now = ref(Date.now())
  const revealed = ref(true)
  /** The chart and the purses from before the battle on show */
  const before = shallowRef<{ waters: Water[]; coins: Record<number, number> }>()
  let seat: { code: string; ticket: string } | undefined
  let offset = 0, shown = '', retry: ReturnType<typeof setTimeout> | undefined, reveal: ReturnType<typeof setTimeout> | undefined
  let fallback: (() => void) | undefined

  const link = useGameRoom<Exclude<FromSea, { error: string }>>('/sea', (message) => {
    const key = message.sea.phase + message.sea.serial, last = sea.value
    if (key !== shown) {
      shown = key
      clearTimeout(reveal)
      const battle = message.sea.phase === 'battle' ? message.sea.battles[message.sea.current] : undefined
      revealed.value = !battle || battle.result!.quiet || !last
      if (!revealed.value) {
        before.value = { waters: last!.waters, coins: Object.fromEntries(last!.captains.map(({ id, coins }) => [id, coins])) }
        reveal = setTimeout(() => {
          revealed.value = true
        }, REVEAL)
      }
    }
    offset = message.now - Date.now()
    now.value = message.now
    sea.value = message.sea
    mine.value = message.mine
    you.value = message.you
    lead.value = message.lead
    fallback = undefined
    seat = { code: message.sea.code, ticket: message.ticket }
    try {
      sessionStorage.setItem(SEAT, JSON.stringify(seat))
    } catch {
      // Without storage a reload takes a new seat.
    }
  })

  const waters = computed(() => revealed.value ? sea.value!.waters : before.value!.waters)
  const captains = computed(() => revealed.value ? sea.value!.captains : sea.value!.captains.map(captain => ({ ...captain, coins: before.value!.coins[captain.id] ?? captain.coins })))
  const seconds = computed(() => {
    const { end, paused } = sea.value ?? {}
    return end ? Math.max(0, Math.ceil((paused ?? end - now.value) / 1000)) : undefined
  })
  const leading = computed(() => you.value === -1 || you.value === lead.value)

  function forget() {
    seat = undefined
    try {
      sessionStorage.removeItem(SEAT)
    } catch {
      // Nothing was stored.
    }
  }
  function send(message: object) {
    link.send({ ...message, serial: sea.value?.serial })
  }
  const create = (hello: { tv?: boolean; solo?: boolean } = {}) => link.open({ create: true, name: playerName.value, ...hello })
  const join = (code: string) => link.open({ join: code, name: playerName.value })
  /** Take the old seat again after a reload; otherwise do `other`. */
  function resume(code: string | undefined, other: () => void) {
    try {
      seat = JSON.parse(sessionStorage.getItem(SEAT) || 'null') ?? undefined
    } catch {
      seat = undefined
    }
    if (!seat || (code && code !== seat.code)) return other()
    fallback = other
    link.open({ join: seat.code, back: seat.ticket, name: playerName.value })
  }
  const back = () => {
    if (seat && link.status.value === 'closed') link.open({ join: seat.code, back: seat.ticket, name: playerName.value })
  }
  watch(link.status, (status) => {
    if (status !== 'closed') return
    const refused = link.refused.value
    if (refused) {
      sea.value = undefined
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
    removed: 'You were taken off the crew list. Join again if that was a mistake.',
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
    send({ leave: true })
    forget()
    clearInterval(clock)
    clearTimeout(retry)
    clearTimeout(reveal)
    document.removeEventListener('visibilitychange', awake)
    void lock?.release().catch(() => {})
  })

  return {
    sea, mine, you, lead, leading, waters, captains, revealed, seconds, problem, now,
    lost: computed(() => !!sea.value && link.status.value !== 'open'), opening: computed(() => link.status.value === 'opening'),
    create, join, resume, send,
    code: computed(() => typeof route.query.join === 'string' ? route.query.join.toUpperCase() : undefined),
    order: (orders: Orders, ready: boolean, reopen = false) => send({ orders, ready, reopen }),
    reply: (battle: number, answer: Answer | Call) => send({ battle, answer }),
    pearl: (index: number) => send({ pearl: index })
  }
}
