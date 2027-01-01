export type Random = () => number
export const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]!
export const between = (random: Random, low: number, high: number) => low + Math.floor(random() * (high - low + 1))
export const shuffle = <T>(random: Random, list: readonly T[]) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/** The inks that clothes, cars and fish come in. People have to name them, so no two look alike. */
export const INKS = [['red', '#d92b1e'], ['blue', '#14508c'], ['yellow', '#ffcf21'], ['pink', '#ff8fc0'], ['purple', '#6a35c4'], ['orange', '#f58220']] as const

/** w and h: the size in the picture. zone: where it belongs. ink: comes in several colours. head: where a hat goes. */
interface Role { one: string; many: string; w: number; h: number; zone: 'ground' | 'sky' | 'water'; ink?: true; head?: [x: number, y: number, size: number] }
export const CAST = {
  sheep: { one: 'sheep', many: 'sheep', w: 30, h: 23, zone: 'ground', head: [12, -22, 0.8] },
  cow: { one: 'cow', many: 'cows', w: 50, h: 34, zone: 'ground', head: [22, -32, 0.9] },
  pig: { one: 'pig', many: 'pigs', w: 31, h: 20, zone: 'ground', head: [10, -19, 0.8] },
  chicken: { one: 'chicken', many: 'chickens', w: 17, h: 18, zone: 'ground', head: [5, -17, 0.6] },
  duck: { one: 'duck', many: 'ducks', w: 18, h: 16, zone: 'ground', head: [5, -15, 0.65] },
  dog: { one: 'dog', many: 'dogs', w: 29, h: 21, zone: 'ground', head: [11, -20, 0.8] },
  cat: { one: 'cat', many: 'cats', w: 22, h: 21, zone: 'ground', head: [5, -19, 0.7] },
  penguin: { one: 'penguin', many: 'penguins', w: 16, h: 25, zone: 'ground', head: [0, -24, 0.8] },
  crab: { one: 'crab', many: 'crabs', w: 25, h: 15, zone: 'ground', head: [0, -11, 0.8] },
  farmer: { one: 'farmer', many: 'farmers', w: 17, h: 39, zone: 'ground' },
  person: { one: 'person', many: 'people', w: 15, h: 34, zone: 'ground', ink: true, head: [0, -33, 0.9] },
  snowman: { one: 'snowman', many: 'snowmen', w: 24, h: 35, zone: 'ground', head: [0, -34, 1] },
  scarecrow: { one: 'scarecrow', many: 'scarecrows', w: 30, h: 42, zone: 'ground' },
  tree: { one: 'tree', many: 'trees', w: 34, h: 48, zone: 'ground' },
  pine: { one: 'pine tree', many: 'pine trees', w: 28, h: 48, zone: 'ground' },
  palm: { one: 'palm tree', many: 'palm trees', w: 42, h: 56, zone: 'ground' },
  flower: { one: 'flower', many: 'flowers', w: 10, h: 15, zone: 'ground', ink: true },
  barn: { one: 'barn', many: 'barns', w: 66, h: 54, zone: 'ground' },
  house: { one: 'house', many: 'houses', w: 48, h: 66, zone: 'ground' },
  igloo: { one: 'igloo', many: 'igloos', w: 52, h: 29, zone: 'ground' },
  tractor: { one: 'tractor', many: 'tractors', w: 46, h: 35, zone: 'ground' },
  car: { one: 'car', many: 'cars', w: 42, h: 21, zone: 'ground', ink: true },
  bus: { one: 'bus', many: 'buses', w: 70, h: 32, zone: 'ground' },
  lamp: { one: 'street light', many: 'street lights', w: 14, h: 54, zone: 'ground' },
  signal: { one: 'traffic light', many: 'traffic lights', w: 13, h: 44, zone: 'ground' },
  hay: { one: 'hay bale', many: 'hay bales', w: 22, h: 18, zone: 'ground' },
  umbrella: { one: 'beach umbrella', many: 'beach umbrellas', w: 36, h: 37, zone: 'ground', ink: true },
  castle: { one: 'sandcastle', many: 'sandcastles', w: 31, h: 25, zone: 'ground' },
  ball: { one: 'beach ball', many: 'beach balls', w: 15, h: 15, zone: 'ground' },
  sled: { one: 'sled', many: 'sleds', w: 30, h: 13, zone: 'ground' },
  chest: { one: 'treasure chest', many: 'treasure chests', w: 28, h: 22, zone: 'ground' },
  weed: { one: 'seaweed', many: 'bits of seaweed', w: 15, h: 38, zone: 'ground' },
  starfish: { one: 'starfish', many: 'starfish', w: 18, h: 17, zone: 'ground' },
  sun: { one: 'sun', many: 'suns', w: 36, h: 36, zone: 'sky' },
  moon: { one: 'moon', many: 'moons', w: 26, h: 28, zone: 'sky' },
  cloud: { one: 'cloud', many: 'clouds', w: 42, h: 20, zone: 'sky' },
  bird: { one: 'bird', many: 'birds', w: 19, h: 13, zone: 'sky' },
  balloon: { one: 'hot-air balloon', many: 'hot-air balloons', w: 28, h: 42, zone: 'sky', ink: true },
  boat: { one: 'sailing boat', many: 'sailing boats', w: 34, h: 36, zone: 'water' },
  shark: { one: 'shark', many: 'sharks', w: 54, h: 27, zone: 'water' },
  fish: { one: 'fish', many: 'fish', w: 21, h: 13, zone: 'water', ink: true },
  jelly: { one: 'jellyfish', many: 'jellyfish', w: 18, h: 25, zone: 'water' },
  octopus: { one: 'octopus', many: 'octopuses', w: 36, h: 31, zone: 'water', head: [0, -30, 1.1] },
  turtle: { one: 'turtle', many: 'turtles', w: 33, h: 18, zone: 'water' },
  diver: { one: 'diver', many: 'divers', w: 42, h: 18, zone: 'water' },
  submarine: { one: 'submarine', many: 'submarines', w: 56, h: 34, zone: 'water' }
} as const satisfies Record<string, Role>
export type Kind = keyof typeof CAST
export const role = (kind: Kind): Role => CAST[kind]
/** "5 cows", "1 cow" */
export const named = (n: number, kind: Kind) => `${n} ${n === 1 ? CAST[kind].one : CAST[kind].many}`
export const a = (word: string) => /^(sun|moon|seaweed|starfish)$/.test(word) ? word : (/^[aeiou]/.test(word) ? 'an ' : 'a ') + word

/** One thing in a picture. x and y are where its feet are, in a picture of 320 by 240. */
export interface Thing {
  k: Kind
  x: number
  y: number
  /** Size */
  s: number
  /** Looks left */
  f?: boolean
  /** Ink, or 1 for a black sheep */
  c?: number
  /** Spots on a cow, lit windows in a house */
  n?: number
  hat?: boolean
  /** Upside down */
  u?: boolean
  /** Something is wrong with this one */
  odd?: 'legs' | 'wings' | 'heads' | 'wheels' | 'blue' | 'duck'
}
export const PLACES = ['farm', 'beach', 'town', 'snow', 'deep'] as const
export type Place = typeof PLACES[number]
export const WIDE = 320
export const HIGH = 240
