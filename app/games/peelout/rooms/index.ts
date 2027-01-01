import type { CookRules, Strike } from '../cook'
import type { Peel, Thing } from '../engine'
import type { SceneId } from '../scenes'
import type { Solid } from '../solids'
import { colander } from './colander'
import { freezer } from './freezer'
import { lesson } from './lesson'
import { sink } from './sink'
import { stove } from './stove'
import { stovetop } from './stovetop'

export type Place = [x: number, y: number, z: number]
/** What somebody could do now: the computer does it, and the dotted line of a hint leads there. */
export interface Task {
  at: Place | string
  /** grab, toss: E. lift: take your friend. roll, push: into `face`. hide: be a potato. stay: wait here. */
  then?: 'grab' | 'lift' | 'toss' | 'roll' | 'push' | 'hide' | 'stay'
  face?: [x: number, z: number]
  near?: number
  /** Not by the spots, but right at it */
  straight?: boolean
}
export interface Room {
  id: string
  /** The scene before it */
  scene: SceneId
  start: [Place, Place]
  /** Lower than this is lost */
  deep: number
  fixed: Solid[]
  water?: { y: number; in: (x: number, z: number) => boolean }
  stream?: (p: Peel, x: number, z: number) => [number, number] | undefined
  /** From these steps on, a fall puts you back here. */
  checks?: Record<number, Place>
  cook: CookRules
  /** How high the floor is where the cloth and the shock go */
  wipeAt?: number
  /** Heaps of ordinary potatoes, good to hide in: x, z and radius */
  piles?: [number, number, number][]
  /** The way out */
  door: Place
  /** The way the room runs, for the camera */
  way: [x: number, z: number]
  begin: (p: Peel) => void
  tick: (p: Peel) => void
  /** E at something of the room. Answers whether it did something. */
  grab?: (p: Peel, i: 0 | 1) => boolean
  /** A roll ran into it */
  hit?: (p: Peel, i: 0 | 1, on: Solid) => void
  land?: (p: Peel, i: 0 | 1, on: Solid, hard: number) => void
  struck?: (p: Peel, x: number, z: number, kind: Strike) => void
  sieve: (p: Peel, i: 0 | 1) => Place
  home?: (p: Peel, it: Thing) => Place | undefined
  boss?: (p: Peel) => void
  /** Places to walk by, or the tag of something that moves */
  spots: Record<string, Place | string>
  /** Which spots lead to each other, both ways */
  ways: [string, string, ((p: Peel) => boolean)?][]
  plan: (p: Peel, i: 0 | 1) => Task | undefined
}
/** 0 is the lesson, 1 to 5 are the acts. */
export const ROOMS: Room[] = [lesson, sink, stove, colander, freezer, stovetop]
