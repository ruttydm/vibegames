/** What everything in Mud & Crowns costs, and what it can do. */

/** Ticks per second */
export const RATE = 10

export const FOOD = 0, WOOD = 1, GOLD = 2, STONE = 3
export const GOODS = ['Food', 'Wood', 'Gold', 'Stone']
export type Cost = [food: number, wood: number, gold: number, stone: number]

export const AGES = ['Mud Age', 'Manor Age', 'Crown Age']

export const VILLAGER = 0, SPEAR = 1, SWORD = 2, ARCHER = 3, KNIGHT = 4, RAM = 5, CATAPULT = 6, MONK = 7
export const HALL = 0, HOUSE = 1, FARM = 2, STORE = 3, BARRACKS = 4, RANGE = 5, STABLE = 6, SMITHY = 7, CHAPEL = 8, TOWER = 9, WALL = 10, WORKSHOP = 11, CASTLE = 12

export interface UnitKind {
  name: string
  about: string
  cost: Cost
  /** Seconds to train */
  time: number
  at: number
  age: number
  hp: number
  attack: number
  armour: number
  /** Tiles per second */
  pace: number
  /** In tiles; 0 fights hand to hand */
  range: number
  /** Ticks between blows */
  load: number
  sight: number
}
export const UNITS: UnitKind[] = [
  { name: 'Villager', about: 'Gathers, builds and repairs', cost: [50, 0, 0, 0], time: 9, at: HALL, age: 0, hp: 30, attack: 3, armour: 0, pace: 1.6, range: 0, load: 12, sight: 5 },
  { name: 'Spearman', about: 'Cheap. Stops knights', cost: [35, 25, 0, 0], time: 8, at: BARRACKS, age: 0, hp: 50, attack: 4, armour: 0, pace: 1.6, range: 0, load: 10, sight: 6 },
  { name: 'Swordsman', about: 'Cuts through spearmen', cost: [50, 0, 25, 0], time: 10, at: BARRACKS, age: 0, hp: 70, attack: 8, armour: 1, pace: 1.5, range: 0, load: 11, sight: 6 },
  { name: 'Archer', about: 'Shoots from afar. Fears knights', cost: [0, 30, 40, 0], time: 10, at: RANGE, age: 1, hp: 36, attack: 7, armour: 0, pace: 1.6, range: 5, load: 14, sight: 7 },
  { name: 'Knight', about: 'Fast and strong. Fears spears', cost: [60, 0, 65, 0], time: 14, at: STABLE, age: 1, hp: 120, attack: 12, armour: 2, pace: 2.7, range: 0, load: 12, sight: 7 },
  { name: 'Ram', about: 'Breaks buildings. Arrows do nothing', cost: [0, 150, 60, 0], time: 18, at: WORKSHOP, age: 1, hp: 220, attack: 14, armour: 0, pace: 1.1, range: 0, load: 20, sight: 4 },
  { name: 'Catapult', about: 'Hits crowds and walls from afar', cost: [0, 150, 130, 0], time: 24, at: WORKSHOP, age: 2, hp: 80, attack: 32, armour: 0, pace: 1, range: 8, load: 42, sight: 8 },
  { name: 'Monk', about: 'Heals yours, talks theirs over', cost: [0, 0, 110, 0], time: 16, at: CHAPEL, age: 1, hp: 35, attack: 0, armour: 0, pace: 1.3, range: 5.5, load: 250, sight: 7 }
]
/** How much harder a blow lands, by attacker and target. Anything not here counts once. */
const EDGE: Record<number, Record<number, number>> = {
  [SPEAR]: { [KNIGHT]: 5, [RAM]: 1.5, [CATAPULT]: 1.5 },
  [SWORD]: { [SPEAR]: 1.25, [RAM]: 2.5, [CATAPULT]: 2 },
  [ARCHER]: { [SPEAR]: 1.3, [KNIGHT]: 0.7, [RAM]: 0.1 },
  [KNIGHT]: { [ARCHER]: 1.4, [SPEAR]: 0.8, [CATAPULT]: 2, [RAM]: 1.5 },
  [CATAPULT]: { [RAM]: 1.5 }
}
const ON_WALLS = [0.7, 0.9, 1, 0.3, 0.7, 7, 3, 0]
/** A blow's strength before armour. `to` is a unit kind, or -1 for a building. */
export const edge = (from: number, to: number) => to < 0 ? ON_WALLS[from]! : EDGE[from]?.[to] ?? 1

export interface BuildingKind {
  name: string
  about: string
  cost: Cost
  /** Seconds for one villager */
  time: number
  age: number
  /** Tiles along each side */
  size: number
  hp: number
  sight: number
  /** Villagers and soldiers it makes room for */
  beds?: number
  /** Arrows at a time, how hard they hit and how far they go */
  bows?: [count: number, attack: number, range: number]
}
export const BUILDINGS: BuildingKind[] = [
  { name: 'Hall', about: 'Trains villagers. Lose your last hall and you are out', cost: [0, 250, 0, 150], time: 50, age: 1, size: 3, hp: 2400, sight: 9, beds: 10, bows: [2, 6, 5.5] },
  { name: 'House', about: 'Room for 8 more people', cost: [0, 50, 0, 0], time: 10, age: 0, size: 2, hp: 500, sight: 4, beds: 8 },
  { name: 'Farm', about: 'Food without end, for one villager', cost: [0, 50, 0, 0], time: 6, age: 0, size: 2, hp: 150, sight: 2 },
  { name: 'Storehouse', about: 'Put it next to trees or a mine: shorter walks', cost: [0, 70, 0, 0], time: 10, age: 0, size: 2, hp: 500, sight: 4 },
  { name: 'Barracks', about: 'Trains spearmen and swordsmen', cost: [0, 130, 0, 0], time: 22, age: 0, size: 3, hp: 1100, sight: 5 },
  { name: 'Archery range', about: 'Trains archers', cost: [0, 140, 0, 0], time: 22, age: 1, size: 3, hp: 1000, sight: 5 },
  { name: 'Stable', about: 'Trains knights', cost: [0, 140, 0, 0], time: 22, age: 1, size: 3, hp: 1000, sight: 5 },
  { name: 'Smithy', about: 'Better blades, armour and tools', cost: [0, 110, 0, 0], time: 18, age: 1, size: 2, hp: 800, sight: 4 },
  { name: 'Chapel', about: 'Trains monks', cost: [0, 120, 0, 0], time: 20, age: 1, size: 2, hp: 800, sight: 5 },
  { name: 'Tower', about: 'Shoots at whoever comes near', cost: [0, 40, 0, 100], time: 20, age: 1, size: 1, hp: 900, sight: 8, bows: [1, 8, 6.5] },
  { name: 'Wall', about: 'Keeps others out. Your own people walk through', cost: [0, 0, 0, 5], time: 3, age: 0, size: 1, hp: 600, sight: 2 },
  { name: 'Workshop', about: 'Trains rams, and catapults in the Crown Age', cost: [0, 170, 0, 0], time: 26, age: 1, size: 3, hp: 1000, sight: 5 },
  { name: 'Castle', about: 'A storm of arrows, and room for 10', cost: [0, 0, 0, 400], time: 60, age: 2, size: 3, hp: 4200, sight: 10, beds: 10, bows: [4, 9, 7.5] }
]

/** What you can learn: the next age at the hall, the rest at the smithy. Numbered after the units, because they share a queue. */
export const AGE = 20, BLADES = 21, ARMOUR = 22, TOOLS = 23
export interface Lesson {
  name: string
  about: string
  at: number
  /** What each level costs, how long it takes, and the age it needs */
  levels: { cost: Cost; time: number; age: number }[]
}
export const LESSONS: Record<number, Lesson> = {
  [AGE]: { name: 'Next age', about: 'New buildings and soldiers', at: HALL, levels: [{ cost: [400, 0, 0, 0], time: 28, age: 0 }, { cost: [700, 0, 350, 0], time: 45, age: 1 }] },
  [BLADES]: { name: 'Blades', about: 'Everyone hits harder', at: SMITHY, levels: [{ cost: [120, 0, 60, 0], time: 22, age: 1 }, { cost: [250, 0, 150, 0], time: 32, age: 2 }] },
  [ARMOUR]: { name: 'Armour', about: 'Soldiers take less damage', at: SMITHY, levels: [{ cost: [120, 0, 60, 0], time: 22, age: 1 }, { cost: [250, 0, 150, 0], time: 32, age: 2 }] },
  [TOOLS]: { name: 'Tools', about: 'Villagers gather faster', at: SMITHY, levels: [{ cost: [100, 80, 0, 0], time: 20, age: 1 }, { cost: [200, 150, 0, 0], time: 30, age: 2 }] }
}

/** People one town can hold, by the number of towns */
export const most = (towns: number) => towns <= 2 ? 80 : towns <= 4 ? 60 : 45
