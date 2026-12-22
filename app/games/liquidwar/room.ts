import { whole, type BattleGame, type BattleSetup } from '../battle'
import { RATE, type Order } from './battle'
import { CLASSIC, MAX_TEAMS, type Rules } from './engine'

export interface Setup extends BattleSetup {
  map: string
  rules: Rules
}

export const GENERALS = [
  'Napoleon', 'Clovis', 'Henri IV', 'Cesar', 'Geronimo', 'Attila', 'Genghis', 'Cleopatra', 'Alexander', 'Hannibal', 'Spartacus',
  'Boudicca', 'Saladin', 'Charlemagne', 'Leonidas', 'Ramses', 'Montezuma', 'Tokugawa', 'Bismarck', 'Victoria', 'Shaka',
  'Suleiman', 'Cyrus', 'Pachacuti', 'Ragnar', 'Tamerlane', 'Darius', 'Barbarossa', 'Ashoka', 'Cortez', 'Drake', 'Bolivar'
]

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
  return { map, bots, rules: { attack, defense, health, influence, army, speed } }
}

/** Public battles. Everything here is one of Liquid War's own settings. */
export const MODES: { name: string; armies: number; rules?: Partial<Rules> }[] = [
  { name: 'classic', armies: 6 },
  { name: 'crowded', armies: 16 },
  { name: 'big armies', armies: 8, rules: { army: 24 } },
  { name: 'fast cursors', armies: 10, rules: { speed: 3 } },
  { name: 'full house', armies: 32 }
]

/** Maps that still read well on a phone, with the names from maps.json. */
export const FIELDS: [id: string, name: string][] = [
  ['2d', '2D'], ['puckman', 'Puckman'], ['world1', 'World 1'], ['skull', 'Skull 1'], ['honey', 'Honey'], ['smile', 'Smile'],
  ['watch', 'Watch'], ['circlus', 'Space 1'], ['3d', '3D'], ['4zones', '4 zones'], ['village', 'Village'], ['card', 'Card'],
  ['chess', 'Chess'], ['circle', 'Circle'], ['egg', 'Egg'], ['garden', 'Labyrinth 3'], ['tuyaux', 'Pipes'], ['pastel', 'Pastel'],
  ['3x3', 'Tick Tack Toe'], ['underground', 'Underground'], ['multiroom', 'Multiroom'], ['world3', 'World 3'], ['slimy', 'Slimy'], ['around', 'Around']
]

/** Counting up goes through every map in every mode before anything repeats. */
function open(turn: number) {
  const [map, name] = FIELDS[turn % FIELDS.length]!, mode = MODES[turn % MODES.length]!
  return { name, about: `${mode.armies} armies, ${mode.name}`, size: mode.armies, setup: { map, bots: mode.armies - 1, rules: { ...CLASSIC, ...mode.rules } } }
}

export const liquidwar: BattleGame<Setup, Order> = {
  title: 'Liquid War', prefix: 'LIQ', rate: RATE, seats: MAX_TEAMS, computers: GENERALS, validSetup, validOrder, open
}
