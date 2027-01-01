/** What a screen and a town say to each other. Playing alone uses the same words, without a wire in between. */
import type { BirdId } from './birds'
import type { Mode } from './flight'
import type { Mood } from './folk'
import type { Worn } from '../../utils/levels'
import type { Kind } from './rules'

export type Spot = [x: number, y: number, z: number]
export const MODES: Mode[] = ['air', 'ground', 'perch', 'water', 'tumble', 'ride']
/** How a bird moves, in the fewest numbers: x, y, z, heading, slope, bank, speed, mode, seconds since a wing beat, tuck, walking pace, what it rides, roll */
export type Wing = [number, number, number, number, number, number, number, number, number, number, number, number, number]
export interface Thing {
  id: number
  kind: Kind
  x: number; y: number; z: number
  /** It hangs on a washing line, or lies somewhere else than where it belongs */
  hung?: boolean
  moved?: boolean
  /** Who carries it */
  by?: number
  /** Gone until then */
  gone?: number
}
export interface Nest { at: Spot; twigs: number; egg?: number; chick?: { name: string; trait: number; fed: number }; extra: Kind[]; /** How many flew off */ flown: number }
export interface Seat {
  id: number
  name: string
  bird: BirdId
  bot?: boolean
  away?: boolean
  wing: Wing
  /** When that was, on the clock of the town */
  at: number
  carries?: number
  /** Somebody hit it: an ink, and until when it shows */
  mess?: [ink: string, until: number]
  nest?: Nest
  /** What their account wears beside the name */
  worn?: Worn
}
/** Where a splat came down. Persons and cars carry theirs around. */
export interface Splat { x: number; y: number; z: number; ink: string; on?: ['person' | 'car' | 'statue', number]; until: number }
export type Hit = 'person' | 'car' | 'bird' | 'cat' | 'statue' | 'ground' | 'roof' | 'water' | 'brolly' | 'nothing'
/** Everything that changes a town is one of these, in order */
export type News =
  | { what: 'in'; seat: Seat }
  | { what: 'out'; id: number }
  | { what: 'away'; id: number; on: boolean }
  | { what: 'bird'; id: number; bird: BirdId }
  | { what: 'poop'; by: number; from: Spot; v: Spot; t0: number; t1: number; to: Spot; hit: Hit; id?: number; ink: string }
  | { what: 'person' | 'cat' | 'loop'; id: number; mood: Mood }
  | { what: 'brolly'; id: number; until: number }
  | { what: 'take'; by: number; thing: number }
  /** Out of a hand or off a head. Then it is a new thing. */
  | { what: 'snatch'; by: number; person: number; worn: boolean; thing: Thing; until: number }
  | { what: 'let'; by: number; thing: number; from: Spot; to: Spot; t0: number; t1: number; sunk: boolean }
  | { what: 'eat'; by: number; thing: number; until: number }
  | { what: 'back'; thing: Thing }
  | { what: 'lost'; thing: number }
  | { what: 'call'; by: number; n: number; scared: number }
  | { what: 'nest'; by: number; nest?: Nest; why?: 'twig' | 'egg' | 'hatch' | 'feed' | 'fly' | 'extra' | 'start' }
  | { what: 'job'; job: number; done: number; by?: number }
  | { what: 'jobdone'; job: number; by: number[] }
export interface TownState {
  seats: Seat[]
  things: Thing[]
  people: Mood[]
  cats: Mood[]
  /** Cars that share a round share a mood */
  loops: Mood[]
  brollies: number[]
  /** What a person has lost, and until when: from the hand, from the head */
  hands: number[]
  heads: number[]
  splats: Splat[]
  job: number
  done: number
  /** The next job starts then */
  rest: number
}

export type ToTown =
  | { at: Wing }
  | { poop: Spot; v: Spot; t: number; ink: string }
  | { take: number }
  | { snatch: number; worn: boolean }
  | { let: true }
  | { eat: true }
  | { call: number }
  | { bird: BirdId }
  | { nest: 'twig' | 'egg' | 'hatch' | 'feed' | 'fly' | 'extra'; at: Spot }
  | { cat: number }
  | { bye: true }
/** First you look at a town, then you fly in it. Both in one go is fine too. */
export type Hello = { create?: true; join?: string; fresh?: boolean; fly?: BirdId; name?: string; key?: string; nest?: Nest }
export type FromTown =
  | { hello: { code: string; /** 0 as long as you only look */ you: number; key: string; t: number; town: TownState; open: boolean } }
  | { t: number; wings: [id: number, ...Wing][] }
  | { news: News[]; t: number }
  | { error: string }
