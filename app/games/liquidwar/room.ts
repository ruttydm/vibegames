import type { Orders } from './battle'

/** What the host decides before a round */
export interface Setup {
  map: string
  bots: number
  minutes: number
}

export interface RoomState extends Setup {
  code: string
  you: number
  host: number
  people: { id: number; name: string }[]
  running: boolean
}

export interface RoundStart extends Orders {
  map: string
  /** Your team */
  team: number
}

/** Three battle ticks: key changes first, then teams the computer takes over. */
export interface Beat {
  keys: [team: number, keys: number][]
  gone: number[]
}

export type FromRoom = { room: RoomState } | { start: RoundStart } | { beat: Beat } | { error: string }

export const BEAT = 3
export const MINUTES = [2, 3, 5]
export const GENERALS = ['Napoleon', 'Cleopatra', 'Attila', 'Boudicca', 'Hannibal', 'Ramses', 'Geronimo', 'Shaka']

/** Cleaned-up settings, or null when they make no sense. */
export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { map, bots, minutes } = value as Record<string, unknown>
  if (typeof map !== 'string' || !/^[a-z0-9-]{1,40}$/.test(map)) return null
  if (!Number.isInteger(bots) || (bots as number) < 0 || (bots as number) > 7) return null
  if (!MINUTES.includes(minutes as number)) return null
  return { map, bots: bots as number, minutes: minutes as number }
}

export function rollCall(people: string[], bots: number, seats: number) {
  const names = people.slice(0, seats)
  const spare = GENERALS.filter(name => !names.includes(name))
  return [...names, ...spare.slice(0, Math.min(bots, seats - names.length))]
}
