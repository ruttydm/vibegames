import type { RouteLocationNormalizedLoaded } from 'vue-router'

/** Solo play and rooms live in the URL, so the back button leaves the game. */
export function playsFromUrl({ params, query }: Pick<RouteLocationNormalizedLoaded, 'params' | 'query'>) {
  if (query.play === '1') return true
  return ['snake', 'asteroids', 'antcolony', 'auldlangsea', 'brightspark', 'evosim', 'liquidwar', 'lunar', 'mudcrowns', 'onemorerule', 'waterloo'].includes(String(params.slug)) && !!(query.join || query.create)
}

/** While the stage is up, the site chrome steps aside. */
export function useStage() {
  const route = useRoute()
  const onStage = computed(() => route.path === '/tv' || (route.path.startsWith('/games/') && playsFromUrl(route)))
  return { onStage }
}

/** A TV creates a private room and watches it. Only the phones take seats. */
export function useTv() {
  const { query } = useRoute()
  return query.tv === '1' && query.create === '1' && !query.join
}
