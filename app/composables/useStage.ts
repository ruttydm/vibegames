import type { RouteLocationNormalizedLoaded } from 'vue-router'

/** Solo play and simulation rooms live in the URL, so the back button leaves the game. */
export function playsFromUrl({ params, query }: Pick<RouteLocationNormalizedLoaded, 'params' | 'query'>) {
  if (query.play === '1') return true
  return ['antcolony', 'evosim', 'liquidwar', 'lunar'].includes(String(params.slug)) && !!(query.join || query.create)
}

/** While the stage is up, the site chrome steps aside. */
export function useStage() {
  const route = useRoute()
  const match = useState('match-on-stage', () => false)
  const onStage = computed(() => match.value || (route.path.startsWith('/games/') && playsFromUrl(route)))
  return { match, onStage }
}
