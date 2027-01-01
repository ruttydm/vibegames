import { Dig, type Setup } from './engine'
import { validSetup } from './room'
import { BOSSES, CARDS, CREW, DEAD, GUNS, MAPS, VERSION, type Kind } from './rules'

/** What one browser remembers about all its nights: counts from the engine, added up, and the best night on every map. */
export interface Notebook { counts: Record<string, number>; best: Record<string, number>; seen: string[] }
/** A game on your own that isn't over, as it was at the last dawn or when you left */
export interface Kept { version: number; setup: Setup; state: unknown; banked: Record<string, number>; night: number; map: number; hard: number }

const BOOK = 'digin.notebook', RUN = 'digin.run'
const read = <T>(key: string): T | undefined => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}
const write = (key: string, value: unknown) => {
  try {
    if (value === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // No room, or no storage at all: then this browser forgets.
  }
}
export const open = (): Notebook => {
  const book = read<Partial<Notebook>>(BOOK), whole = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value)
  return { counts: whole(book?.counts) ? book!.counts! : {}, best: whole(book?.best) ? book!.best! : {}, seen: Array.isArray(book?.seen) ? book.seen : [] }
}
/** The stay that waits for you, when it is whole. One that isn't could stop you from ever starting again. */
export const kept = (): Kept | undefined => {
  const run = read<Kept>(RUN), setup = validSetup(run?.setup)
  if (run?.version !== VERSION || !setup || !run.state) return undefined
  try {
    const { night, crew } = new Dig(setup, 1, 1, 1 + setup.bots, run.state)
    return crew.length === 1 + setup.bots && !crew[0]!.bot ? { ...run, setup, map: setup.map, hard: setup.hard, night, banked: run.banked ?? {} } : undefined
  } catch {
    return undefined
  }
}
export const keep = (run: Kept | undefined) => write(RUN, run)

/** A line in the notebook: done when `count` reaches `goal`. */
export interface Entry { id: string; name: string; what: string; count: string; goal: number; secret?: boolean }
const e = (id: string, name: string, what: string, count: string, goal = 1, secret = false): Entry => ({ id, name, what, count, goal, secret })
const met = ({ id, name, answer }: Kind) => e(`met:${id}`, name, answer, `felled:${id}`)

/** Everybody who walks around at night, once you have laid one of each to rest */
export const WHO_WALKS = DEAD.filter(({ from }) => from < 99).map(met)
export const WHO_LEADS = [...BOSSES, 'landlord'].map(id => met(DEAD.find(kind => kind.id === id)!))
export const GOLDEN = GUNS.map(gun => e(`gold:${gun.id}`, gun.gold, gun.does, `gold:${gun.id}`))
export const NIGHTS = CARDS.map(card => e(`card:${card.id}`, card.name, card.what, `card:${card.id}`))
export const DEEDS: Entry[] = [
  e('first', 'Still here', 'See the sun come up', 'nights'),
  e('tenth', 'Night shift', 'See the sun come up 25 times', 'nights', 25),
  e('hundred', 'Regular', 'See the sun come up 100 times', 'nights', 100),
  e('dug', 'Digging in', 'Dig 100 cells of ditch', 'dug', 100),
  e('dug2', 'No garden left', 'Dig 1000 cells of ditch', 'dug', 1000),
  e('built', 'Handy', 'Build 100 things', 'built', 100),
  e('mended', 'Good as new', 'Mend for a while', 'mended', 1500),
  e('buried', 'Decent burial', 'Bury 100 of them', 'buried', 100),
  e('burned', 'Warm evening', 'Burn 100 bodies', 'burnedBodies', 100),
  e('felled', 'Popular', 'Lay 500 to rest', 'felled', 500),
  e('felled2', 'Very popular', 'Lay 5000 to rest', 'felled', 5000),
  e('spaded', 'Hands on', 'Fell 50 with a blade', 'spaded', 50),
  e('shocked', 'Conductor', 'Fell 100 with current', 'shocked', 100),
  e('heated', 'Well done', 'Fell 100 with fire', 'burned', 100),
  e('trapped', 'Hands off', 'Let what you built fell 300', 'trapped', 300),
  e('raked', 'Oldest joke there is', 'A rake in the face, 50 times', 'raked', 50),
  e('slung', 'Return to sender', 'Throw 30 bodies with the catapult', 'slung', 30),
  e('water', 'Waterworks', 'Fill 50 cells with water', 'water', 50),
  e('oil', 'Slippery', 'Pour 20 cells of oil', 'oil', 20),
  e('soup', 'More soup', 'Eat 300 health worth of soup', 'soup', 300),
  e('teeth', 'Tooth fairy', 'Gather 1000 teeth', 'teeth', 1000),
  e('teethOut', 'Out in the dark', 'Gather 150 teeth outside the light', 'teethOut', 150),
  e('crates', 'Deliveries', 'Open 10 crates', 'crates', 10),
  e('lifted', 'On your feet', 'Lift somebody up', 'lifted'),
  e('dog', 'Good dog', 'Get pulled up by the dog', 'dogLift'),
  e('friend', 'Old friend', 'Beat somebody you left behind', 'friends'),
  e('habit', 'Second nature', 'Bring a habit to its third step', 'habit3'),
  e('closed', 'Shut that door', 'Close a grave with dynamite', 'closed'),
  e('closed2', 'Draughty', 'Close 15 graves', 'closed', 15),
  e('boss', 'Above your station', 'Beat the one who leads a fifth night', 'bosses'),
  e('bosses', 'Management', 'Beat 10 of them', 'bosses', 10),
  e('won', 'Freehold', 'Beat the Landlord', 'won'),
  e('petrol', 'Cocktail hour', 'Throw 50 bottles', 'threw:petrol', 50),
  e('alarm', 'Snooze', 'Throw 10 alarm clocks', 'threw:alarm', 10),
  e('lie', 'I was resting', 'Be down at dawn, 5 times', 'dawnDown', 5, true)
]
export const CHAPTERS = [
  { id: 'deeds', name: 'Deeds', entries: DEEDS }, { id: 'walks', name: 'Who walks', entries: WHO_WALKS }, { id: 'leads', name: 'Who leads them', entries: WHO_LEADS },
  { id: 'gold', name: 'Golden guns', entries: GOLDEN }, { id: 'nights', name: 'Night cards', entries: NIGHTS }
] as const
export const ALL = CHAPTERS.flatMap(({ entries }) => entries)

/** What opens each person and place. A day when accounts keep these, only `open()` and `bank()` have to change. */
const PEOPLE: Record<string, [count: string, goal: number]> = {
  plumber: ['water', 50], electrician: ['shocked', 40], postwoman: ['teethOut', 150], baker: ['soup', 300], ringer: ['closed', 1], twins: ['lifted', 10], gerald: ['dawnDown', 5]
}
const PLACES: Record<string, [count: string, goal: number]> = {
  beach: ['best', 8], allotments: ['closed', 3], quarry: ['threw:dynamite', 20], fair: ['bosses', 3], bog: ['won', 1], downstairs: ['won', 2]
}
const has = (book: Notebook, [count, goal]: [string, number]) => (count === 'best' ? Math.max(0, ...Object.values(book.best)) : book.counts[count] ?? 0) >= goal
export const person = (book: Notebook, who: number) => !PEOPLE[CREW[who]!.id] || has(book, PEOPLE[CREW[who]!.id]!)
export const place = (book: Notebook, map: number) => !PLACES[MAPS[map]!.id] || has(book, PLACES[MAPS[map]!.id]!)
/** How far you are with something that is still shut: from 0 to 1 */
export const towards = (book: Notebook, id: string) => {
  const want = PEOPLE[id] ?? PLACES[id]
  return !want ? 1 : Math.min(1, (want[0] === 'best' ? Math.max(0, ...Object.values(book.best)) : book.counts[want[0]] ?? 0) / want[1])
}
export const done = (book: Notebook, { count, goal }: Entry) => (book.counts[count] ?? 0) >= goal

/** Everything that is open or done, by name, to see what is new after a night. */
const list = (book: Notebook) => [
  ...CREW.map((who, i) => person(book, i) ? `${who.name} can come along` : ''), ...MAPS.map((map, i) => place(book, i) ? `New place: ${map.name}` : ''),
  ...ALL.map(entry => done(book, entry) ? entry.name : '')
].filter(Boolean)

/** Adds what happened since `banked` to the book, and tells what that brought you. `banked` becomes what is in the book now. */
export function bank(game: Dig, banked: Record<string, number>): string[] {
  const book = open(), before = new Set(list(book))
  for (const [what, n] of Object.entries(game.counts)) if (n > (banked[what] ?? 0)) {
    book.counts[what] = (book.counts[what] ?? 0) + n - (banked[what] ?? 0)
    banked[what] = n
  }
  const { id } = MAPS[game.setup.map]!
  book.best[id] = Math.max(book.best[id] ?? 0, game.night)
  write(BOOK, book)
  return list(book).filter(name => !before.has(name))
}
/** Tips that this browser has seen already */
export function told(id: string) {
  const book = open()
  if (book.seen.includes(id)) return true
  book.seen.push(id)
  write(BOOK, book)
  return false
}
