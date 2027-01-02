import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { gameBySlug } from '~/catalog'
import { PUBLIC } from '~/utils/matches'

/** Solo play and rooms live in the URL, so the back button leaves the game. */
export function playsFromUrl({ params, query }: Pick<RouteLocationNormalizedLoaded, 'params' | 'query'>) {
  if (query.play === '1') return true
  return !!gameBySlug(String(params.slug))?.room && !!(query.join || query.create)
}

/** While the stage is up, the site chrome steps aside. */
export function useStage() {
  const route = useRoute()
  const onStage = computed(() => route.path === '/tv' || route.path.startsWith('/lab/') || (route.path.startsWith('/games/') && playsFromUrl(route)))
  return { onStage }
}

/** A TV creates a private room and watches it. Only the phones take seats. With `late` it can also come into a room that is already there. */
export function useTv(late = false) {
  const { query } = useRoute()
  return query.tv === '1' && (query.join ? late && query.join !== PUBLIC : query.create === '1')
}
