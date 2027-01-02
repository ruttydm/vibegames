import { NO_CHARTS, type Charts } from '~/catalog/charts'

/** Stars and plays of every game. The layout asks for them once; a page without an answer shows its games without stars. */
export const useCharts = () => useFetch<Charts>('/api/charts', { key: 'charts', default: () => NO_CHARTS })
