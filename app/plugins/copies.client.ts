import { mayStay, settled, settleIn } from '~/composables/useCopies'

/** Keeps a tab in the copy of the site where its game is, and brings it to the newest one for the next game. */
export default defineNuxtPlugin({
  enforce: 'pre',
  setup() {
    const { copy, version } = useRuntimeConfig().public
    // The page is going away: don't even start it, or it would take a seat in the wrong place.
    if (!settleIn(copy, version)) return new Promise<void>(() => {})
    if (!copy) return
    addRouteMiddleware('copies', async (to, from) => {
      // The router already brought us to the right copy.
      if (useNuxtApp().isHydrating || from.matched.length === 0) return
      const { night } = useNight(), guests = night.value?.guests.filter(({ on }) => on).length ?? 0
      if (!await mayStay(to, from, guests > 1 || (guests > 0 && !!night.value?.tv))) return abortNavigation()
    }, { global: true })
    useRouter().afterEach((to, _, failure) => {
      if (!failure) settled(to)
    })
  }
})
