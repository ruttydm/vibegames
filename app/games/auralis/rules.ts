import type { Beast, Rank } from './content/beasts'
import type { ClassId, Gear, Item, Slot } from './content/items'
import { zoneOf, type ZoneId } from './content/zones'

/** Every number of the game that isn't a creature, a skill or a piece. `tests/auralis.test.ts` plays heroes from 1 to 40 with them. */
export const TOP = 40
/** What a level is worth: everything that fights grows by this much. */
export const grow = (level: number) => 1.095 ** (level - 1)

export interface Stats { attack: number; health: number; mana: number; armour: number; /** Chance of a lucky hit, as a part */ luck: number; /** So much faster, as a part */ haste: number }
export const LUCKY = 1.7
/** How much of a hit gets through somebody's armour */
export const through = (armour: number, attackerLevel: number) => 1 - armour / (armour + 45 * grow(attackerLevel))

const BODY: Record<ClassId, { attack: number; health: number; armour: number }> = {
  mage: { attack: 1.06, health: 1.05, armour: 2.5 },
  gladiator: { attack: 0.92, health: 1.12, armour: 5 },
  tidecaller: { attack: 0.98, health: 1.05, armour: 3 },
  warden: { attack: 0.95, health: 1.1, armour: 6 }
}
export const bare = (who: ClassId, level: number): Stats => ({ attack: 10 * grow(level) * BODY[who].attack, health: 110 * grow(level) * BODY[who].health, mana: 100, armour: BODY[who].armour * grow(level), luck: 0.05, haste: 0 })

export const RARITIES = ['Plain', 'Fine', 'Rare', 'Epic'] as const
export type Rarity = 0 | 1 | 2 | 3
const BETTER = [1, 1.14, 1.32, 1.55]
export const MOST_PLUS = 10
export const PLUS = 0.05
/** One piece in the bag or on the body */
export interface Piece { /** Its own number, within one hero */ u: number; id: string; r: Rarity; /** Upgrades */ p: number; /** Failed upgrades since the last good one */ f?: number; /** It can't be sold to others */ b?: 1 }
const GEAR: Record<Slot, Partial<Stats>> = {
  weapon: { attack: 5 },
  head: { health: 12, armour: 4, mana: 4 },
  body: { health: 20, armour: 8, mana: 6 },
  feet: { health: 9, armour: 3, haste: 0.02 },
  amulet: { health: 10, attack: 1, mana: 6 },
  ring: { attack: 1.5, luck: 0.02 }
}
/** Gear belongs to the top of its zone. A champion's own piece is a bit better. */
export const gearLevel = ({ zone, gift }: Pick<Gear, 'zone' | 'gift'>) => zoneOf(zone).to + (gift ? 1 : 0)
/** You can wear it from the first level of its zone. */
export const wearLevel = ({ zone }: Pick<Gear, 'zone'>) => zoneOf(zone).from
export function statsOf(gear: Gear, { r, p }: Pick<Piece, 'r' | 'p'>): Stats {
  const size = grow(gearLevel(gear)) * BETTER[r]! * (1 + PLUS * p), flat = BETTER[r]! * (1 + PLUS * p), { attack = 0, health = 0, mana = 0, armour = 0, luck = 0, haste = 0 } = GEAR[gear.slot]
  return { attack: attack * size, health: health * size, armour: armour * size * (gear.weight === 'mail' ? 1.5 : 1), mana: mana * flat * (gear.weight === 'mail' ? 0.5 : 1), luck: luck * flat, haste: haste * flat }
}
/** Pieces of one zone together: two, four and six */
export const SET_BONUS: [pieces: number, text: string, bonus: Partial<Stats>][] = [[2, '5% more health', { health: 0.05 }], [4, '6% more attack', { attack: 0.06 }], [6, '5% more luck and speed', { luck: 0.05, haste: 0.05 }]]

// Levels
/** So many wins over a beast of your own level take you to the next one */
export const winsFor = (level: number) => 7 + 1.5 * level
const worth = (level: number) => 10 + 3 * level
export const need = (level: number) => level >= TOP ? Infinity : Math.round(winsFor(level) * worth(level))
const PRIZE: Record<Rank, number> = { common: 1, rare: 3, champion: 6, world: 8 }
export function xpFor(beast: Pick<Beast, 'rank'>, level: number, hero: number) {
  const gap = level - hero
  return Math.round(worth(level) * PRIZE[beast.rank] * (gap < 0 ? Math.max(0.05, 1 + 0.16 * gap) : 1 + 0.08 * Math.min(4, gap)))
}
export const goldFor = (beast: Pick<Beast, 'rank'>, level: number) => (4 + 1.6 * level) * PRIZE[beast.rank]

// Beasts
/** The first ones go easy on somebody who has nothing yet. */
const gentle = (level: number) => Math.min(1, 0.62 + 0.095 * (level - 1))
export const wild = ({ tough, fierce, quick, rank }: Beast, level: number): Stats => ({
  attack: 12 * grow(level) * fierce * gentle(level), health: 330 * grow(level) * tough * gentle(level), mana: 100, armour: 6 * grow(level), luck: 0.05, haste: quick - 1 + (rank === 'champion' ? 0.05 : 0)
})
/** What a fight against more than one hero does to the other side */
export const crowd = (heroes: number) => ({ health: 1 + 0.8 * (heroes - 1), attack: 1 + 0.08 * (heroes - 1) })
/** How often two come at once, and what each of them is then worth */
export const PAIR = 0.2
export const HALF = { health: 0.6, attack: 0.62 }
/** Wins until a beast follows you */
export const TAME: Record<Rank, number> = { common: 8, rare: 3, champion: 6, world: Infinity }
/** The same wins again, times this, for each star */
export const STARS = 3
export const starCost = (star: number) => 1.5 + star
/** Hearts: how long you have been together */
export const HEARTS = [8, 25, 60, 130, 260]
export const heartsOf = (bond: number) => HEARTS.filter(least => bond >= least).length
export const petLevel = (hero: number, bond: number) => Math.max(1, hero - Math.max(0, 5 - heartsOf(bond)))
export function tame(beast: Beast, { level, bond, stars, warden }: { level: number; bond: number; stars: number; warden: boolean }): Stats {
  const size = grow(petLevel(level, bond)) * (1 + 0.08 * stars) * (warden ? 1.25 : 1), strong = beast.rank === 'common' ? 1 : 1.12
  // A champion isn't a champion any more once it eats from your hand.
  const tough = beast.rank === 'champion' ? 1.35 : beast.tough, fierce = beast.rank === 'champion' ? 1.15 : beast.fierce
  return { attack: 5.4 * size * fierce * strong, health: 105 * size * tough * strong, mana: 100, armour: 10 * size, luck: 0.05, haste: beast.quick - 1 }
}

/** The rare one shows itself by chance, and at the latest after this many wins. */
export const RARE_CHANCE = 0.03
export const RARE_AT_LAST = 35
export const RARE_STAYS = 5 * 60000

// What they leave
export const DROPS = { first: 0.7, second: 0.3, gear: { common: 0.05, rare: 0.5, champion: 1, world: 1 } as Record<Rank, number>, gift: 0.15 }
const ODDS: Record<'wild' | 'forge' | 'champion', [number, number, number]> = { wild: [0.68, 0.24, 0.07], forge: [0.52, 0.34, 0.12], champion: [0, 0.6, 0.32] }
/** From a number between 0 and 1 to how good it is */
export function rarity(luck: number, from: keyof typeof ODDS): Rarity {
  const [plain, fine, rare] = ODDS[from]
  return luck < plain ? 0 : luck < plain + fine ? 1 : luck < plain + fine + rare ? 2 : 3
}

// The forge
export const CHANCES = [1, 1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.35]
export const chanceOf = ({ p, f = 0 }: Pick<Piece, 'p' | 'f'>) => Math.min(1, CHANCES[p]! + 0.1 * f)
type Cost = { gold: number; items: [id: string, count: number][] }
/** `stuff` are the five materials of the zone: three from beasts, then a herb and an ore. */
export function makeCost(gear: Gear, stuff: string[]): Cost {
  const [a, b, c, herb, ore] = stuff as [string, string, string, string, string], level = gearLevel(gear)
  const items: Cost['items'] = gear.slot === 'weapon' ? [[a, 5], [b, 3], [ore, 5]] : gear.slot === 'head' ? [[a, 3], [c, 2], [herb, 3]] : gear.slot === 'body' ? [[a, 6], [b, 4], [herb, 4]] : gear.slot === 'feet' ? [[a, 3], [b, 2], [herb, 3]] : gear.slot === 'amulet' ? [[c, 4], [ore, 4], [herb, 2]] : [[b, 3], [c, 3], [ore, 4]]
  return { gold: Math.round(12 + 5 * level), items }
}
export function plusCost(gear: Gear, p: number, stuff: string[]): Cost {
  const level = gearLevel(gear), [a, b, c, herb, ore] = stuff as [string, string, string, string, string]
  return { gold: Math.round((8 + 3 * level) * (1 + p * 0.7)), items: [[gear.slot === 'weapon' || gear.slot === 'ring' ? b : a, 1 + Math.ceil(p * 0.8)], [gear.weight === 'cloth' || gear.slot === 'amulet' ? herb : ore, 1 + Math.ceil(p * 0.6)], ...p >= 5 ? [[c, p - 3] as [string, number]] : []] }
}
/** What a piece comes apart into */
export const scrapOf = ({ r, p }: Pick<Piece, 'r' | 'p'>) => 2 + r * 2 + Math.floor(p * 0.8)

// Money
export const BAG = 60
export const sellPrice = (gear: Gear, { r, p }: Pick<Piece, 'r' | 'p'>) => Math.round((5 + 2.2 * gearLevel(gear)) * BETTER[r]! ** 3 * (1 + 0.15 * p))
/** Potions grow with you, and so does what they cost. */
export const priceOf = (item: Item, level: number) => item.kind === 'supply' ? item.drink ? 5 + 2 * level : Math.round(item.price * (1 + level / 12)) : item.kind === 'material' ? Math.round(3 + zoneOf(item.zone).to * 0.9) : 0
export const forgetPrice = (level: number) => 20 * level

// Time
/** Outside a fight you get better by this part each second. */
export const REST = 0.05
export const NODE_REST = 4 * 60000
/** Hunting while you are away: half as fast, and not for ever */
export const AWAY = { rate: 0.5, most: 8 * 3600, least: 120 }
export const WALK = 0.11

export interface Road { to: ZoneId; level: number }
/** You see the next zone coming, and it lets you in at its lowest level. */
export const opens = (zone: ZoneId) => zone === 'town' ? 1 : zoneOf(zone).from

// Together
export const PARTY = 4
/** How much a hired hero counts when the other side gets stronger for a crowd */
export const HIRED_COUNTS = 0.5
export const HIRE = { minutes: 30, price: (level: number) => 20 + 12 * level, share: 0.25 }
export const BOSS = { level: 30, least: 5, most: 10, ring: 5 * 60000, every: 60 * 60000, late: 4 * 60000 }
/** Duels from here on, and how many a day pay in laurels */
export const DUELS = { from: 5, day: 10, win: 8, lose: 2, start: 1000, swing: 32 }
export const RANKS: [favour: number, name: string][] = [[0, 'Sweeper of the sand'], [1000, 'Novice'], [1080, 'Swordhand'], [1180, 'Favourite'], [1300, 'Champion of the games'], [1450, 'Legend of the sand']]
export const rankNow = (favour: number) => RANKS.filter(([least]) => favour >= least).at(-1)![1]
/** What the quartermaster has for laurels */
export const LAUREL_SHOP: { id: string; name: string; price: number; give?: [item: string, n: number]; title?: string; box?: true }[] = [
  { id: 'whetstone', name: 'Lucky whetstone', price: 30, give: ['whetstone', 1] }, { id: 'lure', name: 'Silver lure', price: 20, give: ['lure', 1] }, { id: 'honeycake', name: 'Three honey cakes', price: 25, give: ['honeycake', 3] },
  { id: 'box', name: 'The quartermaster’s choice: a rare or epic piece for your class', price: 90, box: true },
  { id: 'crowd', name: 'Title: the Crowd’s Darling', price: 120, title: 'the Crowd’s Darling' }, { id: 'sand', name: 'Title: of the Sand', price: 200, title: 'of the Sand' }, { id: 'unbowed', name: 'Title: the Unbowed', price: 400, title: 'the Unbowed' }
]
export const MARKET = { most: 12, days: 7, cut: 0.05, least: 1, top: 9999999, from: 5 }
export const CLAN = { price: 500, most: 30, from: 5 }
/** What a clan is worth to who is in it: a bit more experience for each of its levels */
export const clanGain = (level: number) => 0.01 * level
export const clanLevel = (points: number) => Math.min(10, Math.floor((points / 400) ** 0.5))
export const clanNext = (level: number) => level >= 10 ? 0 : 400 * (level + 1) ** 2
