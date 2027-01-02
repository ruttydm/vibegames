import { BEASTS, beastOf, beastsOf, type Beast, type Trick } from './content/beasts'
import { CLASS_WEAPON, ITEMS, SHELVES, SLOTS, fits, gearOf, itemOf, piecesOf, type ClassId, type Gear, type Gift, type Slot } from './content/items'
import { BASIC, SKILLS, TRICKS, skillOf, type When } from './content/skills'
import { ZONES, isZone, type ZoneId } from './content/zones'
import type { Move, Plan, Rule } from './fight'
import {
  BAG, DROPS, HALF, HEARTS, MOST_PLUS, RARE_AT_LAST, RARE_CHANCE, SET_BONUS, STARS, TAME, TOP, bare, chanceOf, crowd, gearLevel, goldFor, makeCost, need, petLevel, plusCost, rarity, scrapOf, sellPrice, starCost, statsOf, tame, wearLevel, wild, xpFor,
  type Piece, type Rarity, type Stats
} from './rules'

/** A beast that you know: how far it is with trusting you, and once it's yours, what it became. */
export interface Friend { /** From 0 to 1, then towards its next star */ tame: number; mine?: 1; stars?: number; bond?: number }
/** How far a quest is: how much of each step is done. Steps that can be seen from the hero itself stay 0. */
export type Errand = number[]
/** Everything that is kept of a hero. Add to it, never rename: old ones come back after months. */
export interface Hero {
  v: 1
  who: ClassId
  look: 'm' | 'f'
  name: string
  level: number
  xp: number
  gold: number
  /** Health and mana, as parts of all of it */
  hp: number
  mp: number
  zone: ZoneId
  at: [x: number, y: number]
  /** Number of the next piece */
  next: number
  worn: Partial<Record<Slot, Piece>>
  bag: Piece[]
  /** Materials, potions and the like */
  stock: Record<string, number>
  /** Skills above rank one */
  ranks: Record<string, number>
  bar: string[]
  /** They chose the skills on it themselves */
  chosen?: 1
  rules: Rule[]
  /** Drink a potion below this part of your health; 0 is never */
  sip: number
  /** Skills only when the player says so */
  manual?: 1
  friends: Record<string, Friend>
  /** The beasts at your side */
  side: string[]
  /** Wins by beast */
  won: Record<string, number>
  /** Every piece and material you ever had, places you found, and pages that paid out */
  found: string[]
  places: string[]
  claimed: string[]
  quests: Record<string, Errand | 1>
  /** Where you have been, by zone: the numbers of the crossings */
  seen: Partial<Record<ZoneId, number[]>>
  /** When a herb or an ore is back, and the rare one goes */
  back: Record<string, number>
  rare?: { zone: ZoneId; until: number }
  /** Wins since the last rare one */
  waited: number
  lure?: 1
  whet?: 1
  title?: string
  tally: { wins: number; falls: number; seconds: number; duels: number; bosses: number }
  /** Hunting when they left */
  hunt?: { beast: string; since: number }
  /** Who they were with when the world moved to a new version, so the party finds each other there */
  mates?: { party: string; at: number; leads?: 1; follows?: 1 }
  /** What the crowd thinks of you, and how many duels paid today */
  arena?: { favour: number; day: string; paid: number }
  /** Titles somebody has, to wear one of them */
  titles?: string[]
  /** Somebody else's hero came along */
  ally?: { name: string; plan: HiredHero; until: number }
  saved: number
  /** A guest's hero, so the server knows it when they come back */
  tag?: string
}
/** What others may borrow of a hero: how it fights, and nothing else */
export interface HiredHero { name: string; who: ClassId; look: 'm' | 'f'; level: number; stats: Stats; gifts: Gift[]; bar: string[]; ranks: Record<string, number>; rules: Rule[]; pets: { id: string; stats: Stats; level: number; stars: number }[] }

export type Roll = () => number
const RULES: Record<ClassId, string[]> = {
  mage: ['flameshield', 'cauterise', 'smokestep', 'inferno', 'phoenixburst', 'meteor', 'emberring', 'kindle', 'fireball'],
  gladiator: ['raiseshield', 'secondwind', 'favour', 'crowdroar', 'netthrow', 'finishingblow', 'whirl', 'bleedingcut', 'shieldbash'],
  tidecaller: ['springtide', 'tidalwall', 'soothingrain', 'clearwater', 'moonpull', 'undertow', 'drowningsong', 'breaker', 'waterlance'],
  warden: ['mendbeast', 'thornskin', 'packcall', 'huntersmark', 'snare', 'stampede', 'arrowrain', 'fetch', 'aimedshot']
}
/** What to take along when there are more skills than places, the most useful first */
const BEST: Record<ClassId, string[]> = {
  mage: ['fireball', 'kindle', 'flameshield', 'cauterise', 'meteor', 'phoenixburst', 'inferno', 'emberring', 'smokestep'],
  gladiator: ['shieldbash', 'bleedingcut', 'raiseshield', 'secondwind', 'finishingblow', 'favour', 'whirl', 'crowdroar', 'netthrow'],
  tidecaller: ['waterlance', 'soothingrain', 'drowningsong', 'tidalwall', 'moonpull', 'springtide', 'undertow', 'clearwater', 'breaker'],
  warden: ['aimedshot', 'fetch', 'mendbeast', 'huntersmark', 'stampede', 'packcall', 'thornskin', 'arrowrain', 'snare']
}
/** The skills we would take */
export function suggested(hero: Pick<Hero, 'who' | 'level'>) {
  const known = new Set(learned(hero).map(skill => skill.id))
  return BEST[hero.who].filter(id => known.has(id)).slice(0, barSize(hero.level))
}
/** Places on the bar: four, and one more at 15 and at 25 */
export const barSize = (level: number) => level >= 25 ? 6 : level >= 15 ? 5 : 4
/** Beasts at your side: one, and for a warden two from level 12 */
export const sideSize = ({ who, level }: Pick<Hero, 'who' | 'level'>) => who === 'warden' && level >= 12 ? 2 : 1
export const learned = ({ who, level }: Pick<Hero, 'who' | 'level'>) => SKILLS[who].filter(skill => skill.level <= level)
export const MOST_RANK = 5
export const rankOf = (hero: Pick<Hero, 'ranks'>, id: string) => hero.ranks[id] ?? 1
/** One for each level, spent on ranks. A higher rank costs more. */
export const pointsLeft = (hero: Pick<Hero, 'ranks' | 'level' | 'claimed'>) => hero.level - 1 - Object.values(hero.ranks).reduce((all, rank) => all + spent(rank), 0) + hero.claimed.filter(id => id.endsWith(':places')).length
const spent = (rank: number) => rank * (rank - 1) / 2
export const more = (rank: number) => 1 + 0.12 * (rank - 1)

export function born(who: ClassId, look: 'm' | 'f', name: string, now = Date.now()): Hero {
  const hero: Hero = {
    v: 1, who, look, name, level: 1, xp: 0, gold: 30, hp: 1, mp: 1, zone: 'town', at: [0, 0], next: 2, worn: { weapon: { u: 1, id: 'steppe-' + CLASS_WEAPON[who], r: 0, p: 0, b: 1 } },
    bag: [], stock: { healthpotion: 5, manapotion: 2 }, ranks: {}, bar: [SKILLS[who][0]!.id], rules: [], sip: 0.35, friends: {}, side: [], won: {}, found: ['steppe-' + CLASS_WEAPON[who]], places: [], claimed: [], quests: {}, seen: {}, back: {}, waited: 0,
    tally: { wins: 0, falls: 0, seconds: 0, duels: 0, bosses: 0 }, saved: now
  }
  hero.rules = usual(hero)
  if (who === 'warden') {
    hero.friends.jackal = { tame: 1, mine: 1, stars: 0, bond: 8 }
    hero.side = ['jackal']
  }
  return hero
}
/** The order in which a hero does things by itself, until the player says otherwise */
export const usual = ({ who, bar }: Pick<Hero, 'who' | 'bar'>): Rule[] => RULES[who].filter(id => bar.includes(id)).map(id => [id, skillOf(id)!.when])
/** New skills go on the bar by themselves, until somebody chooses their own. */
export function teach(hero: Hero) {
  if (!hero.chosen) setBar(hero, suggested(hero))
}
export function setBar(hero: Hero, bar: string[]) {
  const known = new Set(learned(hero).map(skill => skill.id)), old = new Set(hero.rules.map(rule => rule[0]))
  hero.bar = [...new Set(bar)].filter(id => known.has(id)).slice(0, barSize(hero.level))
  // Keep the order somebody chose, and put new ones where they usually go.
  const order = RULES[hero.who], rules = hero.rules.filter(rule => hero.bar.includes(rule[0]))
  for (const id of hero.bar) if (!old.has(id)) {
    const next = rules.findIndex(rule => order.indexOf(rule[0]) > order.indexOf(id))
    rules.splice(next < 0 ? rules.length : next, 0, [id, skillOf(id)!.when])
  }
  hero.rules = rules
}

// What a hero is worth
export const piecesWorn = (hero: Pick<Hero, 'worn'>) => SLOTS.flatMap(slot => hero.worn[slot] ? [{ piece: hero.worn[slot]!, gear: gearOf(hero.worn[slot]!.id)! }] : [])
/** Which sets you wear, and how many pieces of each */
export function setsOf(hero: Pick<Hero, 'worn'>) {
  const sets = new Map<ZoneId, number>()
  for (const { gear } of piecesWorn(hero)) sets.set(gear.zone, (sets.get(gear.zone) ?? 0) + 1)
  return sets
}
/** What full pages of the Aurapedia give for good: each zone's creatures make you stronger, each zone's pieces healthier. */
export const PAGE_GAIN = { beasts: 0.015, pieces: 0.015, rare: 0.01 }
export function gainsOf({ claimed }: Pick<Hero, 'claimed'>) {
  const count = (end: string) => claimed.filter(id => id.endsWith(end)).length
  return { attack: count(':beasts') * PAGE_GAIN.beasts, health: count(':pieces') * PAGE_GAIN.pieces }
}
export function statsFor(hero: Pick<Hero, 'who' | 'level' | 'worn' | 'claimed'>): Stats {
  const all = bare(hero.who, hero.level), bonus = { attack: 0, health: 0, luck: 0, haste: 0 }
  for (const { piece, gear } of piecesWorn(hero)) {
    const has = statsOf(gear, piece)
    for (const key in all) all[key as keyof Stats] += has[key as keyof Stats]
  }
  for (const pieces of setsOf(hero).values()) for (const [least, , gives] of SET_BONUS) if (pieces >= least) for (const key in gives) bonus[key as keyof typeof bonus] += gives[key as keyof typeof bonus]!
  const gains = gainsOf(hero)
  return { attack: all.attack * (1 + bonus.attack + gains.attack), health: Math.round(all.health * (1 + bonus.health + gains.health)), mana: Math.round(all.mana), armour: all.armour, luck: Math.min(0.6, all.luck + bonus.luck), haste: Math.min(0.5, all.haste + bonus.haste) }
}
export const giftsOf = (hero: Pick<Hero, 'worn'>) => piecesWorn(hero).flatMap(({ gear }) => gear.gift ?? [])
/** One number for how strong somebody is */
export const powerOf = ({ attack, health, armour, luck, haste }: Stats) => Math.round(attack * (1 + luck * 0.7) * (1 + haste) * 4 + health * 0.4 + armour * 1.6)

const movesOf = (bar: string[], ranks: Record<string, number>): Move[] => bar.flatMap((id) => {
  const skill = skillOf(id)
  return skill ? [{ id, name: skill.name, cost: skill.cost, cast: skill.cast, cool: skill.cool, does: skill.does, glow: skill.glow, when: skill.when, more: more(ranks[id] ?? 1) }] : []
})
const trickMove = ([name, trick]: [string, Trick], i: number): Move => {
  const { cast, cool, does, glow, when } = TRICKS[trick]
  return { id: trick + i, name, cost: 0, cast, cool, does, glow, when: when ?? 'always', ...cast >= 1.8 && { heavy: true } }
}
export function planFor(hero: Hero, id: string, { auto = true, belt = true, from = true } = {}): Plan {
  const { secs, power, name, gives, regen, glow, far } = BASIC[hero.who]
  return {
    id, name: hero.name, side: 0, kind: 'hero', art: `${hero.who}-${hero.look}`, level: hero.level, stats: statsFor(hero), basic: { secs, power, name, gives, glow, far }, regen, auto, moves: movesOf(hero.bar, hero.ranks), rules: hero.rules, gifts: giftsOf(hero),
    ...belt && { belt: { health: hero.stock.healthpotion ?? 0, mana: hero.stock.manapotion ?? 0, at: hero.sip } }, ...from && { from: { health: Math.max(0.05, hero.hp), mana: hero.mp } }
  }
}
const CLAWS = { name: 'Strike', power: 1, secs: 1.7, gives: 0, glow: '#fff1d6', far: false }
function petPlan(beast: Beast, id: string, owner: string, stats: Stats, level: number): Plan {
  const moves = beast.tricks.slice(0, 1).map(trickMove)
  return { id, name: beast.name, side: 0, kind: 'pet', art: beast.id, level, stats, basic: CLAWS, regen: 0, auto: true, moves, rules: moves.map(move => [move.id, move.when]), owner }
}
export const friendStats = (hero: Hero, id: string) => tame(beastOf(id)!, { level: hero.level, bond: hero.friends[id]?.bond ?? 0, stars: hero.friends[id]?.stars ?? 0, warden: hero.who === 'warden' })
export const petsFor = (hero: Hero, owner: string): Plan[] => hero.side.slice(0, sideSize(hero)).flatMap((id, i) => {
  const beast = beastOf(id)
  return beast && hero.friends[id]?.mine ? [petPlan(beast, `${owner}.${i}`, owner, friendStats(hero, id), petLevel(hero.level, hero.friends[id].bond ?? 0))] : []
})
/** The others in a fight. `heroes` is how many stand against them. */
export function wildFor(beast: Beast, level: number, { pair = false, heroes = 1, id = 'x' } = {}): Plan[] {
  const more = crowd(heroes), size = pair ? HALF : { health: 1, attack: 1 }, stats = wild(beast, level), moves = beast.tricks.map(trickMove)
  return Array.from({ length: pair ? 2 : 1 }, (_, i): Plan => ({
    id: id + (i || ''), name: beast.name, side: 1, kind: 'beast', art: beast.id, level, rank: beast.rank, stats: { ...stats, health: Math.round(stats.health * size.health * more.health), attack: stats.attack * size.attack * more.attack }, basic: CLAWS, regen: 0, auto: true, moves, rules: moves.map(move => [move.id, move.when]),
    ...(beast.rank === 'champion' || beast.rank === 'world') && { proud: true }
  }))
}
/** A copy of a hero that fights by itself: for others to hire, and for the arena */
export const copyOfHero = (hero: Hero): HiredHero => ({
  name: hero.name, who: hero.who, look: hero.look, level: hero.level, stats: statsFor(hero), gifts: giftsOf(hero), bar: hero.bar, ranks: hero.ranks, rules: hero.rules,
  pets: hero.side.slice(0, sideSize(hero)).filter(id => hero.friends[id]?.mine).map(id => ({ id, stats: friendStats(hero, id), level: petLevel(hero.level, hero.friends[id]?.bond ?? 0), stars: hero.friends[id]?.stars ?? 0 }))
})
/** `as` gives it the strength it would have at another level, so a friend of level 40 can walk along with a beginner. */
export function hiredPlans(copy: HiredHero, id: string, { side = 0 as 0 | 1, as = copy.level, kind = 'hired' as Plan['kind'] } = {}): Plan[] {
  const size = 1.095 ** (as - copy.level), scale = (stats: Stats): Stats => ({ ...stats, attack: stats.attack * size, health: Math.round(stats.health * size), armour: stats.armour * size })
  const { secs, power, name, gives, regen, glow, far } = BASIC[copy.who]
  return [
    { id, name: copy.name, side, kind, art: `${copy.who}-${copy.look}`, level: as, stats: scale(copy.stats), basic: { secs, power, name, gives, glow, far }, regen, auto: true, moves: movesOf(copy.bar, copy.ranks), rules: copy.rules, gifts: copy.gifts },
    ...copy.pets.flatMap(({ id: pet, stats }, i) => beastOf(pet) ? [{ ...petPlan(beastOf(pet)!, `${id}.${i}`, id, scale(stats), as), side }] : [])
  ]
}

// What happens to a hero
export interface Loot { xp: number; gold: number; items: [id: string, count: number][]; pieces: Piece[]; /** The bag was full: these went for gold */ sold: number; levels: number; /** A beast follows you now, or got a star */ tamed?: string; star?: string; rare?: boolean; first?: boolean }
export const give = (hero: Hero, id: string, count: number) => {
  hero.stock[id] = Math.max(0, (hero.stock[id] ?? 0) + count)
  if (!hero.stock[id]) Reflect.deleteProperty(hero.stock, id)
  if (count > 0 && itemOf(id)?.kind === 'material') find(hero, id)
}
export const find = (hero: Hero, id: string) => void (hero.found.includes(id) || hero.found.push(id))
/** Puts a new piece in the bag. Without room it is sold right away. */
export function put(hero: Hero, id: string, r: Rarity, bound = false): { piece: Piece; sold: number } {
  const piece: Piece = { u: hero.next++, id, r, p: 0, ...bound && { b: 1 as const } }
  find(hero, id)
  if (hero.bag.length < BAG) {
    hero.bag.push(piece)
    return { piece, sold: 0 }
  }
  const sold = sellPrice(gearOf(id)!, piece)
  hero.gold += sold
  return { piece, sold }
}
export function learn(hero: Hero, xp: number) {
  let levels = 0
  if (hero.level >= TOP) return 0
  hero.xp += Math.round(xp)
  while (hero.level < TOP && hero.xp >= need(hero.level)) {
    hero.xp -= need(hero.level)
    hero.level++
    levels++
  }
  if (hero.level >= TOP) hero.xp = 0
  if (levels) {
    hero.hp = hero.mp = 1
    teach(hero)
  }
  return levels
}
/** A piece of this zone that the hero can use, as often as not */
function pieceOf(hero: Hero, zone: ZoneId, roll: Roll): Gear {
  const all = piecesOf(zone).filter((item): item is Gear => item.kind === 'gear' && !item.gift), mine = all.filter(gear => fits(gear, hero.who)), from = roll() < 0.75 ? mine : all
  return from[Math.floor(roll() * from.length)]!
}
/** Everything a win brings. `away`: while nobody was looking, so no rare pieces and no rare beasts. */
export function win(hero: Hero, beast: Beast, level: number, roll: Roll, { pair = false, away = false, now = Date.now() } = {}): Loot {
  const first = !hero.won[beast.id], count = pair ? 1.25 : 1, loot: Loot = { xp: Math.round(xpFor(beast, level, hero.level) * count), gold: Math.round(goldFor(beast, level) * count * (0.8 + 0.4 * roll())), items: [], pieces: [], sold: 0, levels: 0, ...first && { first } }
  hero.won[beast.id] = (hero.won[beast.id] ?? 0) + 1
  hero.tally.wins++
  hero.gold += loot.gold
  const item = (id: string | undefined, n: number) => {
    if (!id || !n) return
    give(hero, id, n)
    loot.items.push([id, n])
  }
  const many = beast.rank === 'common' ? 1 : 3
  if (roll() < DROPS.first || beast.rank !== 'common') item(beast.drops[0], many + (roll() < 0.35 ? 1 : 0))
  if (roll() < DROPS.second || beast.rank !== 'common') item(beast.drops[1], many)
  if (beast.drops[2] && roll() < 0.8) item(beast.drops[2], many)
  if (roll() < 0.06) item(roll() < 0.6 ? 'healthpotion' : 'manapotion', 1)
  const gear = (id: string, r: Rarity) => {
    const { piece, sold } = put(hero, id, r)
    loot.pieces.push(piece)
    loot.sold += sold
  }
  if (!away && roll() < DROPS.gear[beast.rank] * (level < hero.level - 6 ? 0.4 : 1)) gear(pieceOf(hero, beast.zone, roll).id, rarity(roll(), beast.rank === 'common' ? 'wild' : 'champion'))
  if (beast.rank === 'champion' && (first || roll() < DROPS.gift)) gear(SHELVES[beast.zone]!.gift[0], first ? 2 : rarity(roll(), 'champion'))
  trust(hero, beast, loot)
  bond(hero, 1)
  loot.levels = learn(hero, loot.xp)
  if (beast.rank === 'rare') {
    hero.waited = 0
    delete hero.rare
  } else if (!away && beast.rank === 'common' && !hero.rare) {
    hero.waited++
    if (hero.lure || hero.waited >= RARE_AT_LAST || (hero.waited > 5 && roll() < RARE_CHANCE)) {
      hero.rare = { zone: beast.zone, until: now + 5 * 60000 }
      delete hero.lure
      loot.rare = true
    }
  }
  return loot
}
/** Champions only follow somebody who knows every creature of their zone. */
export const tameable = (hero: Hero, beast: Beast) => beast.rank !== 'world' && (beast.rank !== 'champion' || beastsOf(beast.zone).every(other => hero.won[other.id]))
function trust(hero: Hero, beast: Beast, loot: Loot) {
  if (!tameable(hero, beast)) return
  const friend = hero.friends[beast.id] ??= { tame: 0 }, stars = friend.stars ?? 0
  if (friend.mine && stars >= STARS) return
  friend.tame = Math.round((friend.tame + 1 / (TAME[beast.rank] * (friend.mine ? starCost(stars) : 1))) * 1000) / 1000
  if (friend.tame < 0.999) return
  friend.tame = 0
  if (friend.mine) {
    friend.stars = stars + 1
    loot.star = beast.id
    return
  }
  Object.assign(friend, { mine: 1, stars: 0, bond: 0 })
  loot.tamed = beast.id
  if (hero.side.length < sideSize(hero)) hero.side.push(beast.id)
}
/** They got to know each other a bit better. */
export function bond(hero: Hero, n: number, only?: string) {
  for (const id of only ? [only] : hero.side.slice(0, sideSize(hero))) {
    const friend = hero.friends[id]
    if (friend?.mine) friend.bond = Math.min(HEARTS.at(-1)!, (friend.bond ?? 0) + n)
  }
}
export function fall(hero: Hero) {
  hero.tally.falls++
  hero.hp = 0.5
  hero.mp = 0.5
  delete hero.hunt
}

// What a player does between fights. Each of these says why not, or nothing when it's done.
export type No = string | undefined
const without = (hero: Hero, u: number) => {
  const i = hero.bag.findIndex(piece => piece.u === u)
  return i < 0 ? undefined : hero.bag.splice(i, 1)[0]
}
export const pieceAt = (hero: Hero, u: unknown) => hero.bag.find(piece => piece.u === u) ?? Object.values(hero.worn).find(piece => piece?.u === u)
export function wear(hero: Hero, u: number): No {
  const piece = hero.bag.find(piece => piece.u === u), gear = piece && gearOf(piece.id)
  if (!piece || !gear) return 'You don’t have that any more.'
  if (!fits(gear, hero.who)) return 'Your class can’t use this.'
  if (hero.level < wearLevel(gear)) return `You can wear this from level ${wearLevel(gear)}.`
  const old = hero.worn[gear.slot]
  without(hero, u)
  hero.worn[gear.slot] = piece
  if (old) hero.bag.push(old)
}
export function doff(hero: Hero, slot: Slot): No {
  const piece = hero.worn[slot]
  if (!piece) return
  if (hero.bag.length >= BAG) return 'Your bag is full.'
  Reflect.deleteProperty(hero.worn, slot)
  hero.bag.push(piece)
}
export function sell(hero: Hero, list: number[]) {
  let gold = 0
  for (const u of list) {
    const piece = without(hero, u)
    if (piece) gold += sellPrice(gearOf(piece.id)!, piece)
  }
  hero.gold += gold
  return gold
}
/** How many materials a piece gives back */
export const scrapWorth = scrapOf
export const stuffOf = (zone: ZoneId) => SHELVES[zone]!.materials.map(([id]) => id)
/** What you get out of it: mostly what you have too little of */
export function scrap(hero: Hero, list: number[], roll: Roll) {
  const got: Record<string, number> = {}
  for (const u of list) {
    const piece = without(hero, u)
    if (!piece) continue
    const stuff = stuffOf(gearOf(piece.id)!.zone)
    for (let i = scrapOf(piece); i > 0; i--) {
      const id = stuff[Math.floor(roll() * stuff.length)]!
      got[id] = (got[id] ?? 0) + 1
      give(hero, id, 1)
    }
  }
  return got
}
type Cost = ReturnType<typeof makeCost>
export const affords = (hero: Hero, { gold, items }: Cost) => hero.gold >= gold && items.every(([id, count]) => (hero.stock[id] ?? 0) >= count)
function pay(hero: Hero, { gold, items }: Cost) {
  hero.gold -= gold
  for (const [id, count] of items) give(hero, id, -count)
}
/** You can make a piece of every zone you have been to. Champions' pieces can't be made. */
export function make(hero: Hero, id: string, roll: Roll): Piece | string {
  const gear = gearOf(id)
  if (!gear || gear.gift) return 'Nobody knows how to make that.'
  const cost = makeCost(gear, stuffOf(gear.zone))
  if (!affords(hero, cost)) return 'You don’t have what it takes yet.'
  if (hero.bag.length >= BAG) return 'Your bag is full.'
  pay(hero, cost)
  return put(hero, id, rarity(roll(), 'forge')).piece
}
export function upgrade(hero: Hero, u: number, roll: Roll): 'good' | 'bad' | string {
  const piece = pieceAt(hero, u), gear = piece && gearOf(piece.id)
  if (!piece || !gear) return 'You don’t have that any more.'
  if (piece.p >= MOST_PLUS) return 'It can’t get any better.'
  const cost = plusCost(gear, piece.p, stuffOf(gear.zone))
  if (!affords(hero, cost)) return 'You don’t have what it takes yet.'
  pay(hero, cost)
  if (hero.whet || roll() < chanceOf(piece)) {
    delete hero.whet
    piece.p++
    delete piece.f
    return 'good'
  }
  piece.f = (piece.f ?? 0) + 1
  return 'bad'
}
export function train(hero: Hero, id: string): No {
  const rank = rankOf(hero, id)
  if (!learned(hero).some(skill => skill.id === id)) return 'You don’t know that one yet.'
  if (rank >= MOST_RANK) return 'You know all there is to know about it.'
  if (pointsLeft(hero) < rank) return `That takes ${rank} ${rank > 1 ? 'points' : 'point'}.`
  hero.ranks[id] = rank + 1
}
export function feed(hero: Hero, id: string, food: string): No {
  const item = itemOf(food), friend = hero.friends[id]
  if (!friend?.mine || item?.kind !== 'supply' || !item.food) return 'It doesn’t want that.'
  if (!hero.stock[food]) return `You have no ${item.name.toLowerCase()} left.`
  if ((friend.bond ?? 0) >= HEARTS.at(-1)!) return 'It can’t like you any more than this.'
  give(hero, food, -1)
  bond(hero, item.food * 2, id)
}
export function choose(hero: Hero, side: string[]) {
  hero.side = [...new Set(side)].filter(id => hero.friends[id]?.mine).slice(0, sideSize(hero))
}
/** The best a hero could wear of what it has */
export function best(hero: Hero): number[] {
  return SLOTS.flatMap((slot) => {
    const worth = (piece: Piece) => powerOf(statsOf(gearOf(piece.id)!, piece)), now = hero.worn[slot]
    const top = hero.bag.filter((piece) => {
      const gear = gearOf(piece.id)
      return gear?.slot === slot && fits(gear, hero.who) && wearLevel(gear) <= hero.level
    }).sort((a, b) => worth(b) - worth(a))[0]
    return top && (!now || worth(top) > worth(now) * 1.01) ? [top.u] : []
  })
}

// The Aurapedia
export interface Page { id: string; name: string; have: number; of: number; gives: string }
export function pagesOf(hero: Hero, zone: ZoneId, places: string[]): Page[] {
  const beasts = beastsOf(zone), pieces = piecesOf(zone)
  return [
    { id: zone + ':beasts', name: 'Creatures', have: beasts.filter(beast => hero.won[beast.id]).length, of: beasts.length, gives: `${PAGE_GAIN.beasts * 100}% more attack, for good` },
    { id: zone + ':pieces', name: 'Things', have: pieces.filter(piece => hero.found.includes(piece.id)).length, of: pieces.length, gives: `${PAGE_GAIN.pieces * 100}% more health, for good` },
    { id: zone + ':places', name: 'Places', have: places.filter(place => hero.places.includes(place)).length, of: places.length, gives: 'A skill point' }
  ]
}

/** Reads what was kept, or says no. Whatever this version doesn't know is left out, so an old or a strange save can't break a fight. */
export function revive(data: unknown): Hero | undefined {
  const hero = data as Hero | null
  if (!hero || typeof hero !== 'object' || hero.v !== 1 || !SKILLS[hero.who] || !Number.isInteger(hero.level) || hero.level < 1 || hero.level > TOP || typeof hero.name !== 'string') return
  const fresh = born(hero.who, hero.look === 'f' ? 'f' : 'm', hero.name), all: Hero = { ...fresh, ...hero }
  if (!isZone(all.zone)) all.zone = 'town'
  const good = (piece: Piece | undefined) => !!piece && !!gearOf(piece.id)
  all.bag = all.bag.filter(good)
  for (const slot of SLOTS) if (!good(all.worn[slot])) Reflect.deleteProperty(all.worn, slot)
  for (const id in all.stock) if (!itemOf(id) || !(all.stock[id]! > 0)) Reflect.deleteProperty(all.stock, id)
  for (const id in all.friends) if (!beastOf(id)) Reflect.deleteProperty(all.friends, id)
  all.side = all.side.filter(id => all.friends[id]?.mine)
  all.rules = all.rules.filter(([id]) => skillOf(id))
  setBar(all, all.bar)
  return all
}
export const WHENS: Record<When, string> = { 'always': 'When it’s ready', 'hurt': 'Somebody’s hurt', 'foe-low': 'Foe nearly down', 'foe-high': 'Foe still strong', 'rich': 'Plenty of mana', 'crowd': 'Two or more foes', 'never': 'Only by hand' }
export const KNOWN = { beasts: BEASTS.filter(beast => beast.rank !== 'world').length, pieces: ITEMS.filter(item => item.kind !== 'supply').length, zones: ZONES.length - 1, gearLevel }
