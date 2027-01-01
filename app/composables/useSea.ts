import { ranking } from '~/games/auldlangsea/engine'
import type { Answer, Call, Mine, Orders, SeaView, Water } from '~/games/auldlangsea/engine'

/** The cards lie open for a moment before the chart gives away who won. */
export const REVEAL = 3400

/** This screen's place at the table of Auld Lang Sea: the TV or one captain. */
export function useSea() {
  const revealed = ref(true)
  /** The chart and the purses from before the battle on show */
  const before = shallowRef<{ waters: Water[]; coins: Record<number, number> }>()
  let shown = '', reveal: ReturnType<typeof setTimeout> | undefined

  const { view: sea, send, ...table } = useTable<SeaView, Mine>('/sea', 'auldlangsea', (view, you) => {
    const order = ranking(view), place = order.findIndex(({ id }) => id === you) + 1
    return view.phase === 'final' ? { won: place === 1, place, of: order.length, score: order[place - 1]?.coins } : undefined
  }, (news, last) => {
    const key = news.phase + news.serial
    if (key === shown) return
    shown = key
    clearTimeout(reveal)
    const battle = news.phase === 'battle' ? news.battles[news.current] : undefined
    revealed.value = !battle || battle.result!.quiet || !last
    if (revealed.value) return
    before.value = { waters: last!.waters, coins: Object.fromEntries(last!.captains.map(({ id, coins }) => [id, coins])) }
    reveal = setTimeout(() => {
      revealed.value = true
    }, REVEAL)
  })
  onBeforeUnmount(() => clearTimeout(reveal))

  return {
    ...table, sea, send, revealed,
    waters: computed(() => revealed.value ? sea.value!.waters : before.value!.waters),
    captains: computed(() => revealed.value ? sea.value!.captains : sea.value!.captains.map(captain => ({ ...captain, coins: before.value!.coins[captain.id] ?? captain.coins }))),
    order: (orders: Orders, ready: boolean, reopen = false) => send({ orders, ready, reopen }),
    reply: (battle: number, answer: Answer | Call) => send({ battle, answer }),
    pearl: (index: number) => send({ pearl: index })
  }
}
