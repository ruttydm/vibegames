import { publicPath, SHOWN, inPlace, type Matches, type PublicMatch } from '~/utils/matches'

const EVERY = 2000
/** Somebody who was just beaten wants a new match, not a place in the one they left. */
let fresh = false
export const wantsFresh = () => {
  const now = fresh
  fresh = false
  return now
}

/** The public matches, kept up to date while the page is in view. */
export function useMatches(first?: Ref<Matches | undefined>) {
  const route = useRoute()
  const round = useState('another-round', () => 0)
  const news = shallowRef(first?.value)
  const now = ref(0)
  /** By this device's clock. Answers take a different time each, and the seconds must not jump. */
  const starts = new Map<number, number>()
  let clock: ReturnType<typeof setInterval>, asked = -Infinity

  const note = (at: number) => {
    for (const match of news.value?.matches ?? []) {
      if (match.starts === null) continue
      const start = at + match.starts, old = starts.get(match.id)
      if (old === undefined || Math.abs(start - old) > 1200) starts.set(match.id, start)
    }
  }
  async function look() {
    asked = Date.now()
    try {
      news.value = await $fetch<Matches>('/api/matches')
      note(Date.now())
    } catch {
      // The old ones stay until the server is back.
    }
  }
  function tick() {
    if (document.hidden) return
    now.value = Date.now()
    const due = news.value?.matches.some(({ id, starts: wait }) => wait !== null && (starts.get(id) ?? Infinity) < now.value - 300)
    if (now.value - asked > (due ? 800 : EVERY)) void look()
  }
  onMounted(() => {
    tick()
    clock = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
  })
  onBeforeUnmount(() => {
    clearInterval(clock)
    document.removeEventListener('visibilitychange', tick)
  })

  /** Whole seconds until it starts; undefined when it is on */
  function seconds({ id, starts: wait }: PublicMatch) {
    if (wait === null) return
    const start = starts.get(id)
    return Math.max(0, Math.ceil((now.value && start ? start - now.value : wait) / 1000))
  }
  /** Into a match, also from a game that is over. The same game starts afresh. */
  async function go(slug: string, another = false) {
    fresh = another
    if (route.path === `/games/${slug}` && route.query.join === PUBLIC) {
      if (!await movedOn(publicPath(slug))) round.value++
    }
    else return navigateTo(publicPath(slug), { replace: isPlaying(route) })
  }
  return { news, matches: computed(() => news.value?.matches ?? []), seconds, look, go }
}
const isPlaying = ({ path, query }: { path: string; query: object }) => path.startsWith('/games/') && ('join' in query || 'play' in query)

/** The few on show. They stay put while `held`, so nothing moves away under a finger. */
export function useShown(matches: Ref<PublicMatch[]>, held: Ref<boolean>) {
  const shown = shallowRef(matches.value.slice(0, SHOWN))
  watch([matches, held], () => {
    shown.value = (held.value ? inPlace(shown.value, matches.value) : matches.value).slice(0, SHOWN)
  })
  return shown
}
