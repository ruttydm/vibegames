import type { ItemId } from './race'

/** Shells, by `ink`. The pattern differs too, for people who can't tell the colours apart. */
export const SHELLS = ['#d92b1e', '#2f6fd0', '#ffcf21', '#8b4fd6'] as const
export const ICONS: Record<ItemId, string> = {
  spark: 'mdi:fire', coffee: 'mdi:coffee', shell: 'mdi:snail', mole: 'mdi:tunnel', gust: 'mdi:weather-windy', rain: 'mdi:weather-pouring', thrush: 'mdi:bird'
}
/** Two shades of ground per garden */
export const GROUNDS = [['#86c94f', '#97d663'], ['#b98a5a', '#c59a6c'], ['#74c398', '#86d0a8'], ['#dd9c72', '#e6ad87'], ['#e6cd8e', '#eedaa6']] as const
