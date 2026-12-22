import { CLASSIC, type Rules } from './engine'

/** The next public match, as the site shows it. */
export interface NextMatch {
  map: string
  mode: string
  armies: number
  people: number
  /** Milliseconds until it starts, or null while nobody is in */
  starts: number | null
}

/** The code that opens whichever public match is next. */
export const PUBLIC = 'PUBLIC'
/** From the first player in until the battle starts. */
export const WAIT = 30000

/** Everything here is one of Liquid War's own settings. */
export const MODES: { name: string; armies: number; rules?: Partial<Rules> }[] = [
  { name: 'Classic', armies: 6 },
  { name: 'Crowded', armies: 16 },
  { name: 'Big armies', armies: 8, rules: { army: 24 } },
  { name: 'Fast cursors', armies: 10, rules: { speed: 3 } },
  { name: 'Full house', armies: 32 }
]

/** Maps that still read well on a phone, with the names from maps.json. */
export const FIELDS: [id: string, name: string][] = [
  ['2d', '2D'], ['puckman', 'Puckman'], ['world1', 'World 1'], ['skull', 'Skull 1'], ['honey', 'Honey'], ['smile', 'Smile'],
  ['watch', 'Watch'], ['circlus', 'Space 1'], ['3d', '3D'], ['4zones', '4 zones'], ['village', 'Village'], ['card', 'Card'],
  ['chess', 'Chess'], ['circle', 'Circle'], ['egg', 'Egg'], ['garden', 'Labyrinth 3'], ['tuyaux', 'Pipes'], ['pastel', 'Pastel'],
  ['3x3', 'Tick Tack Toe'], ['underground', 'Underground'], ['multiroom', 'Multiroom'], ['world3', 'World 3'], ['slimy', 'Slimy'], ['around', 'Around']
]

/** Counting up goes through every map in every mode before anything repeats. */
export function publicBattle(turn: number) {
  const [map, name] = FIELDS[turn % FIELDS.length]!, mode = MODES[turn % MODES.length]!
  return { name, mode: mode.name, armies: mode.armies, setup: { map, bots: mode.armies - 1, rules: { ...CLASSIC, ...mode.rules } } }
}
