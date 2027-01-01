import { lot, RANDOM, SHOW } from '~/utils/night'

/** The game that comes next tonight. A game that was drawn first hides behind a short shuffle, at the same time on every screen. */
export function useWinner() {
  const { night, left } = useNight(), { getGameBySlug, getNightGames } = useGames()
  const game = computed(() => getGameBySlug(night.value?.game ?? ''))
  const still = ref(false), turn = ref(0)
  const shuffling = computed(() => !still.value && night.value?.phase === 'next' && !!night.value.drawn && left.value * 1000 > SHOW)
  const labels = computed(() => night.value ? [RANDOM, ...lot(getNightGames(), night.value.guests.filter(({ on }) => on).length, night.value.tv, night.value.played.at(-1)).filter(({ slug }) => slug !== game.value?.slug)] : [])
  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    still.value = matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  watch(shuffling, (on) => {
    clearInterval(timer)
    turn.value = 0
    // Fewer than three labels a second: big pictures that change faster are not safe for everybody.
    if (on) timer = setInterval(() => turn.value++, 400)
  }, { immediate: import.meta.client })
  onBeforeUnmount(() => clearInterval(timer))
  return {
    game,
    title: computed(() => shuffling.value ? RANDOM.label : game.value?.title),
    thumbnail: computed(() => shuffling.value ? labels.value[turn.value && (turn.value + night.value!.serial * 3) % labels.value.length]!.thumbnail : game.value?.thumbnail),
    /** What to say before the game opens */
    news: computed(() => shuffling.value ? 'Shuffling the boxes…' : night.value?.drawn ? `Get ready for ${game.value?.title}…` : 'This one won. Get ready…')
  }
}
