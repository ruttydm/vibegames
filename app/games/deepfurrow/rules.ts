/** Every cost, strength and time of Deep Furrow. Distances are in units: a tunnel is about four wide, a hero three and a half tall. */
export const RATE = 30
/** One grid cell, in units */
export const CELL = .5
/** The field of a duel, and the two laptops side by side of the finale */
export const WIDE = 72, LONG = 144, DEEP = 42

export const RED = 0, GOLD = 1, BEETLES = 2
export type Team = 0 | 1

export const SPUDLING = 0, JACKET = 1, ROTTER = 2, TALKER = 3, BEETLE = 4
export interface Kind { cost: number; hp: number; hit: number; /** units a second on the hill */ pace: number; weight: number }
export const KINDS: Kind[] = [
  { cost: 1, hp: 30, hit: 6, pace: 7, weight: 1 },
  { cost: 2, hp: 95, hit: 3, pace: 5.2, weight: 1.6 },
  { cost: 2, hp: 24, hit: 0, pace: 6.5, weight: .5 },
  { cost: 3, hp: 26, hit: 0, pace: 6.5, weight: .5 },
  { cost: 0, hp: 16, hit: 5, pace: 5.4, weight: 1 }
]
/** The troops you can grow in each act, in the order of E */
export const CHOICE: number[][] = [[SPUDLING], [SPUDLING, JACKET], [SPUDLING, JACKET, ROTTER], [SPUDLING, JACKET, ROTTER], [SPUDLING, JACKET, TALKER], [SPUDLING, JACKET]]
export const CROWD = 26

export const WATER = { most: 10, start: 4, edge: 6, drip: 46, fake: 1, flood: 3, floodRest: 420, pocket: 5 }
/** Ticks that leaves show before the ground breaks. Real and fake take exactly as long. */
export const SPROUT = 78
export const HERO = {
  free: 15, loam: 9, clay: 5, /** The packed ground under the machine */ packed: 2.9, rise: 30, hill: 12, reach: 2.1,
  /** Ticks in the sun until green */
  sun: 290, shade: 420, slam: 34, slamReach: 4.2, slamHit: 20, hit: 11, dizzy: 84
}
export const WALK = 11
export const PUDDLE = 7.5
/** Ticks that a clan has to hold a heap */
export const HOLD = 105
export const ROUND = 90 * RATE
export const TRUCE = 100 * RATE
export const LANDMARKS = [
  { id: 'stump', x: 9 }, { id: 'pump', x: 19 }, { id: 'scarecrow', x: 27 }, { id: 'sunflower', x: 45 }, { id: 'mailbox', x: 53 }, { id: 'well', x: 63 }
] as const
export const GATES = [18, 36, 54]
export const KNOTS: [number, number][] = [[36, 17], [25, 24], [47, 24], [30.5, 33], [41.5, 33]]
export const HOMES: [number, number][] = [[12, 27], [60, 27]]
export const FAR_HOMES: [number, number][] = [[17, 29], [127, 29]]
/** Where the machine stands, one after the other */
export const ZONES = [44, 100, 72]
export const ZONE = { half: 13, top: 2.5, deep: 17, /** So little left, and it gives way */ firm: .24 }
export const SEAM = LONG / 2
