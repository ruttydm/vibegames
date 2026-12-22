import type { Order, Orders } from './battle'
import { MAX_TEAMS, type Rules } from './engine'

/** What the host decides before a round */
export interface Setup {
  map: string
  bots: number
  rules: Rules
}

export interface RoomState extends Setup {
  code: string
  you: number
  host: number
  people: { id: number; name: string }[]
  running: boolean
  /** Only in the public match: its name, and the milliseconds until it starts. */
  open?: { mode: string; armies: number; starts: number }
}

export interface RoundStart extends Orders {
  map: string
  /** Your team */
  team: number
  /** Shows the server that this army is yours when you come back */
  key: string
}

/** One battle tick, with the orders that changed before it. */
export interface Beat {
  orders: [team: number, order: Order][]
  /** Armies that change hands: to the computer while their player is away, and back. */
  hands?: [team: number, computer: boolean][]
}

/** What a returning player still has to play: this many beats, all empty but the ones listed by place. */
export interface Missed {
  beats: number
  log: [at: number, beat: Beat][]
}

export type FromRoom = { room: RoomState } | { start: RoundStart } | { beat: Beat } | { missed: Missed } | { error: string }

const GENERALS = [
  'Napoleon', 'Clovis', 'Henri IV', 'Cesar', 'Geronimo', 'Attila', 'Genghis', 'Cleopatra', 'Alexander', 'Hannibal', 'Spartacus',
  'Boudicca', 'Saladin', 'Charlemagne', 'Leonidas', 'Ramses', 'Montezuma', 'Tokugawa', 'Bismarck', 'Victoria', 'Shaka',
  'Suleiman', 'Cyrus', 'Pachacuti', 'Ragnar', 'Tamerlane', 'Darius', 'Barbarossa', 'Ashoka', 'Cortez', 'Drake', 'Bolivar'
]

const whole = (value: unknown, least: number, most: number) => Number.isInteger(value) && (value as number) >= least && (value as number) <= most

/** Four keys as bits, or a spot on the map. */
export const validOrder = (value: unknown): value is Order =>
  whole(value, 0, 15) || (Array.isArray(value) && value.length === 2 && value.every(at => whole(at, 1, 4095)))

/** Cleaned-up settings, or null when they make no sense. */
export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { map, bots, rules } = value as Record<string, unknown>
  if (typeof map !== 'string' || !/^[a-z0-9-]{1,40}$/.test(map)) return null
  if (!whole(bots, 0, MAX_TEAMS - 1) || !rules || typeof rules !== 'object') return null
  const { attack, defense, health, influence, army, speed } = rules as Rules
  if (![attack, defense, health, influence, army].every(rule => whole(rule, 0, 32)) || !whole(speed, 1, 5)) return null
  return { map, bots: bots as number, rules: { attack, defense, health, influence, army, speed } }
}

/** People first, then generals on the seats that are left. */
export const rollCall = (people: string[], bots: number) => [...people, ...GENERALS.slice(people.length, people.length + bots)]
