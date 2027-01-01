/** Every cost, strength and date of the war. Times are in ticks, distances in paces. */
export const RATE = 10
/** The front is a row of places where a trench can be, 100 paces apart. The first and the last are the headquarters. */
export const SLOTS = 21, GAP = 100, LONG = SLOTS * GAP
export const spot = (slot: number) => slot * GAP + GAP / 2

/** The war starts in August 1914, and a month takes this long. */
export const MONTH = 110
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthName = (month: number) => `${MONTHS[(month + 7) % 12]} ${1914 + Math.floor((month + 7) / 12)}`
/** Christmas Eve 1914, and how long nobody shoots. */
export const CHRISTMAS = 4 * MONTH + 84, TRUCE = 80

export const RIFLES = 0, GUNNERS = 1, HORSE = 2, SAPPERS = 3, STORM = 4, FIELDGUN = 5, TANK = 6, WHIPPET = 7
export interface Kind {
  name: string
  about: string
  cost: number
  /** Ticks in training */
  time: number
  men: number
  /** Paces a second */
  speed: number
  range: number
  /** Men hit in the open every second, per man, or in all for a machine */
  fire: number
  melee: number
  machine?: boolean
  /** Goes along when the whistle blows */
  goes: boolean
  /** How easy it is to hit in the open */
  seen: number
  /** Wire cut in a second, out of 100 */
  cut: number
  /** The invention it takes */
  idea?: number
}

export const WIRE = 0, MACHINE_GUN = 1, MINING = 2, GAS = 3, MASKS = 4, DUGOUTS = 5, HELMETS = 6, HEAVY = 7, TUNNELS = 8, TANKS = 9, CREEPING = 10, STORMING = 11, ANTITANK = 12, PLANES = 13, FAST = 14, LORRIES = 15
export interface Idea {
  name: string
  about: string
  /** Months into the war before anybody thinks of it */
  from: number
  cost: number
  time: number
  after?: number
}
export const IDEAS: Idea[] = [
  { name: 'Barbed wire', about: 'Put wire in front of a trench. Whoever charges gets stuck in it.', from: 1, cost: 50, time: 60 },
  { name: 'Machine guns', about: 'Train gunners. Two of them stop a whole company.', from: 2, cost: 80, time: 80 },
  { name: 'Sappers', about: 'They cut wire, dig twice as fast and may hear a tunnel. Trenches can creep closer to the enemy.', from: 5, cost: 90, time: 100 },
  { name: 'Poison gas', about: 'It goes where the wind goes. Look at the flag first.', from: 8, cost: 130, time: 100 },
  { name: 'Gas masks', about: 'Gas hardly hurts your men any more.', from: 10, cost: 90, time: 80 },
  { name: 'Deep dugouts', about: 'Dig a trench to its third level, out of reach of most shells.', from: 12, cost: 120, time: 100 },
  { name: 'Steel helmets', about: 'A quarter fewer men lost to shells.', from: 14, cost: 100, time: 80 },
  { name: 'Heavy guns', about: 'Barrages twice as long, with bigger shells.', from: 18, cost: 180, time: 120 },
  { name: 'Tunnels', about: 'Dig a mine under their front trench. It takes a while, then it takes the trench.', from: 21, cost: 150, time: 120, after: MINING },
  { name: 'Tanks', about: 'Slow, often stuck, but rifles do nothing to them and wire does nothing either.', from: 25, cost: 280, time: 150 },
  { name: 'Creeping barrage', about: 'A curtain of shells walks ahead of your men and keeps their heads down.', from: 29, cost: 180, time: 120, after: HEAVY },
  { name: 'Storm troops', about: 'Small groups that run from hole to hole. Hard to hit, deadly in a trench.', from: 32, cost: 200, time: 120 },
  { name: 'Anti-tank guns', about: 'A field gun in the front trench. Knocks out tanks.', from: 31, cost: 150, time: 100 },
  { name: 'Ground attack', about: 'A plane comes over low. Whoever is not in a trench regrets it.', from: 36, cost: 180, time: 120 },
  { name: 'Fast tanks', about: 'Twice as quick, seldom stuck, and cheaper.', from: 42, cost: 260, time: 150, after: TANKS },
  { name: 'Lorries', about: 'New men ride to the front, and a trench you take gets help at once.', from: 48, cost: 200, time: 120 }
]

export const KINDS: Kind[] = [
  { name: 'Riflemen', about: 'Six men with rifles. Hold a trench, or go over the top.', cost: 40, time: 30, men: 6, speed: 30, range: 320, fire: 0.045, melee: 0.1, goes: true, seen: 1, cut: 5 },
  { name: 'Machine gun', about: 'Stays in the trench and stops a charge.', cost: 85, time: 50, men: 3, speed: 24, range: 420, fire: 0.31, melee: 0.04, goes: false, seen: 1, cut: 0, idea: MACHINE_GUN },
  { name: 'Cavalry', about: 'Fast, and deadly to men in the open. Useless against a trench.', cost: 70, time: 40, men: 5, speed: 68, range: 40, fire: 0.02, melee: 0.3, goes: true, seen: 1.5, cut: 1 },
  { name: 'Sappers', about: 'Cut wire, dig, and listen for tunnels.', cost: 60, time: 40, men: 5, speed: 30, range: 240, fire: 0.03, melee: 0.13, goes: true, seen: 0.9, cut: 30, idea: MINING },
  { name: 'Storm troops', about: 'Hard to hit, deadly in a trench.', cost: 100, time: 60, men: 6, speed: 38, range: 150, fire: 0.05, melee: 0.26, goes: true, seen: 0.5, cut: 18, idea: STORMING },
  { name: 'Anti-tank gun', about: 'Stays in the trench and knocks out tanks.', cost: 110, time: 60, men: 4, speed: 20, range: 400, fire: 0.05, melee: 0.04, goes: false, seen: 1, cut: 0, idea: ANTITANK },
  { name: 'Tank', about: 'Flattens wire, shrugs off bullets, gets stuck in the mud.', cost: 210, time: 100, men: 46, speed: 18, range: 170, fire: 1.3, melee: 2.8, machine: true, goes: true, seen: 1, cut: 1000, idea: TANKS },
  { name: 'Fast tank', about: 'Lighter, quicker and seldom stuck.', cost: 170, time: 70, men: 36, speed: 34, range: 170, fire: 1.3, melee: 2.4, machine: true, goes: true, seen: 1, cut: 1000, idea: FAST }
]

/** Digging a trench, making it a proper one, and making it deep. */
export const DIG_COST = [45, 60, 90], DIG_TIME = [70, 90, 130], ROOM = [0, 4, 6, 8]
/** How much of the fire still reaches a man in a trench, for bullets and for shells. */
export const COVER = [1, 0.2, 0.12, 0.08], BLAST = [1, 0.3, 0.14, 0.06]
/** Ticks that a shell keeps heads down. */
export const PIN = [20, 45, 30, 15]
export const WIRE_COST = 35

export const BARRAGE = 0, GASSING = 1, MINE = 2, CURTAIN = 3, RAID = 4
export interface Power { name: string; cost: number; wait: number; idea?: number }
export const POWERS: Power[] = [
  { name: 'Barrage', cost: 70, wait: 200 },
  { name: 'Gas', cost: 90, wait: 300, idea: GAS },
  { name: 'Mine', cost: 190, wait: 500, idea: TUNNELS },
  { name: 'Creeping barrage', cost: 150, wait: 350, idea: CREEPING },
  { name: 'Plane', cost: 110, wait: 250, idea: PLANES }
]
export const MINE_TIME = 320

/** Squads on one side at most */
export const MOST = 26
/** In training at the same time, per player */
export const QUEUE = 4
export const PURSE = 200
/** What a side earns in a second: to start with, more every month, and for every place it holds. */
export const PAY = 7.5, PAY_MONTH = 0.17, PAY_PLACE = 0.03

/** A side with fewer squads than this gets a squad of riflemen for free, this many ticks apart. It takes longer as the army loses heart. */
export const THIN = 9, CALL_UP = 45

/** Heart: only men and trenches lost take it away, never time. An army without it fights badly, but it fights on. */
export const WILL = 100, WILL_MAN = 0.045, WILL_LOST = 4, WILL_TOOK = 3, WILL_TRUCE = 5

export const FIELD = 0, MUD = 1, WOOD = 2, VILLAGE = 3, WATER = 4
export interface Ground {
  id: string
  name: string
  about: string
  /** For every place on one half, from a headquarters to the middle. The other half is its mirror image. */
  high: number[]
  kind: number[]
}
export const GROUNDS: Ground[] = [
  { id: 'meadow', name: 'Quiet Meadow', about: 'flat, with a village on both sides',
    high: [1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], kind: [3, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0] },
  { id: 'ridge', name: 'Sausage Ridge', about: 'whoever holds the top shoots down',
    high: [1, 1, 0, 0, 0, 0, 0, 1, 2, 3, 3], kind: [3, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0] },
  { id: 'river', name: 'Little River', about: 'a wet ditch in the middle and a wood to hide in',
    high: [2, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0], kind: [3, 0, 0, 0, 2, 0, 3, 0, 0, 1, 4] },
  { id: 'bog', name: 'The Bog', about: 'mud to your knees, and tanks hate it',
    high: [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1], kind: [3, 0, 0, 0, 0, 0, 0, 1, 1, 1, 3] }
]
