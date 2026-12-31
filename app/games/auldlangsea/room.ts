import type { Mine, SeaView } from './engine'

export type FromSea =
  | { sea: SeaView; mine?: Mine; you: number; lead: number; ticket: string; now: number }
  | { error: 'missing' | 'full' | 'sailing' | 'elsewhere' | 'removed' }

/** One look per captain, in the order they take their seats. */
export const CREW_LOOKS = [
  { ink: '#e8412f', icon: 'mdi:skull-crossbones', on: 'paper' },
  { ink: '#ffcf21', icon: 'mdi:anchor', on: 'ink' },
  { ink: '#4fc06a', icon: 'mdi:bird', on: 'ink' },
  { ink: '#ff9ccb', icon: 'mdi:jellyfish', on: 'ink' },
  { ink: '#f58220', icon: 'mdi:hook', on: 'ink' },
  { ink: '#9b6bea', icon: 'mdi:ship-wheel', on: 'paper' },
  { ink: '#fdfaf0', icon: 'mdi:sword-cross', on: 'ink' },
  { ink: '#63d3f0', icon: 'mdi:compass-rose', on: 'ink' }
] as const
export const look = (id: number) => CREW_LOOKS[id] ?? { ink: '#1d7f86', icon: 'mdi:music-note', on: 'paper' }
export const isSeaCode = (code: string) => /^SEA-[A-Z0-9]{4}$/.test(code)
