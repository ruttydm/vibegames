import type { RouteLocationNormalizedLoaded } from 'vue-router'

/** Solo play and rooms live in the URL, so the back button leaves the game. */
export function playsFromUrl({ params, query }: Pick<RouteLocationNormalizedLoaded, 'params' | 'query'>) {
  if (query.play === '1') return true
  return ['snake', 'antcolony', 'evosim', 'liquidwar', 'lunar', 'waterloo'].includes(String(params.slug)) && !!(query.join || query.create)
}

/** While the stage is up, the site chrome steps aside. */
export function useStage() {
  const route = useRoute()
  const onStage = computed(() => route.path.startsWith('/games/') && playsFromUrl(route))
  return { onStage }
}
