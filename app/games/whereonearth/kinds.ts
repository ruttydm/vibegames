import { seatLook } from '../brightspark/look'

/** What the screens and the server both know. There are no answers in here: names of countries stay in countries.ts, on the server. */
export type Kind = 'lit' | 'find' | 'shape' | 'pieces' | 'flags' | 'capital' | 'drop' | 'missing' | 'bigger' | 'plan' | 'post' | 'route'
export interface Look { title: string; icon: string; ground: string; on: 'ink' | 'paper'; how: string; /** In the setup */ about: string; /** At the end */ award: string }
export const KINDS: Record<Kind, Look> = {
  lit: { title: 'Who is this?', icon: 'mdi:map-marker-question', ground: '#d92b1e', on: 'paper', how: 'A country lights up on the map. What is it called?', about: 'Name the lit country', award: 'Calls everybody by name' },
  find: { title: 'Where is it?', icon: 'mdi:crosshairs-gps', ground: '#14508c', on: 'paper', how: 'Move the map and tap the country. Right next door still gives you something.', about: 'Tap the country', award: 'Living compass' },
  shape: { title: 'Out of shape', icon: 'mdi:shape-polygon-plus', ground: '#151a2e', on: 'paper', how: 'Only its form is left, and it arrives in a strange way. The sooner you know it, the more you get.', about: 'Shapes', award: 'Eye for an outline' },
  pieces: { title: 'In pieces', icon: 'mdi:view-grid', ground: '#f58220', on: 'ink', how: 'A flag opens piece by piece. The sooner you know whose it is, the more you get.', about: 'Flags in pieces', award: 'Needs only half a flag' },
  flags: { title: 'Pick the flag', icon: 'mdi:flag-variant', ground: '#ffcf21', on: 'ink', how: 'One country, a handful of flags. Which one is right?', about: 'Pick the flag', award: 'Flag collector' },
  capital: { title: 'Capital!', icon: 'mdi:city-variant', ground: '#4a1c9c', on: 'paper', how: 'Not always the biggest city. Careful.', about: 'Capitals', award: 'Head full of capitals' },
  drop: { title: 'Drop the pin', icon: 'mdi:map-marker-down', ground: '#0b6f78', on: 'paper', how: 'Put the city where it belongs. The closer, the more you get.', about: 'Put a capital on the map', award: 'Steady hand' },
  missing: { title: 'Blank spot', icon: 'mdi:puzzle', ground: '#8a4b25', on: 'paper', how: 'Somebody fell off the map. You only see the neighbours.', about: 'The missing neighbour', award: 'Knows the neighbours' },
  bigger: { title: 'Size matters', icon: 'mdi:arrow-expand-all', ground: '#4fc06a', on: 'ink', how: 'All drawn equally large, and that is not fair. Which one is really the biggest?', about: 'Which is the biggest', award: 'Measured the world' },
  plan: { title: 'Street plan', icon: 'mdi:map-legend', ground: '#a5cdea', on: 'ink', how: 'A city from above: first the water, then the big roads, then the small ones. The sooner you know it, the more you get.', about: 'Cities by their streets', award: 'Finds the way home' },
  post: { title: 'Postcard', icon: 'mdi:postage-stamp', ground: '#ff9ccb', on: 'ink', how: 'You choose a country that somebody else has to find. They don’t? Then it is yours.', about: 'Postcards', award: 'Nasty postcards' },
  route: { title: 'The long way', icon: 'mdi:map-marker-path', ground: '#a9d13c', on: 'ink', how: 'Go from one country to the other, border by border. Take as few countries as you can.', about: 'A trip across borders', award: 'Born to travel' }
}
/** What can be switched off in the setup. Postcards come along whenever there is a rival. */
export const CHOICES: Kind[] = ['lit', 'find', 'shape', 'pieces', 'flags', 'capital', 'drop', 'missing', 'bigger', 'plan', 'post', 'route']
export const AREAS = { world: 'The whole world', europe: 'Europe', africa: 'Africa', asia: 'Asia and Oceania', america: 'The Americas' } as const
export type Area = keyof typeof AREAS
export const LENGTHS = [8, 12, 18]
export interface Setup { length: number; area: Area; kinds: Kind[] }
export const SETUP: Setup = { length: 12, area: 'world', kinds: CHOICES }

export const SEATS = 8
/** For who takes the country */
export const FIRST = 20
/** What a stamp costs when you are wrong */
export const STAKE = 50
export const TICKETS = 3
/** Rounds where waiting costs points: every few seconds ten, and never less than half */
const SLOW: Kind[] = ['shape', 'pieces', 'plan']
export const worthAt = (kind: Kind, seconds: number) => SLOW.includes(kind) ? 100 - 10 * Math.min(5, Math.max(0, Math.floor((seconds - 2) / 2.5))) : 100
export const shrinks = (kind: Kind) => SLOW.includes(kind)
/** How many pieces of a flag or a plan are open: everything when there is nothing left to lose */
export const opened = (seconds: number, all: number) => Math.min(all, Math.floor(1 + Math.max(0, seconds) * all / 15))

export type Place = [lon: number, lat: number]
export type Box = [west: number, south: number, east: number, north: number]
export type Picture =
  | { t: 'map'; /** Lit up */ lit?: number[]; /** Blacked out */ missing?: number; box?: Box; star?: Place; names?: { at: Place; text: string }[] }
  | { t: 'shape'; shape: number; /** How it arrives */ way: 'turn' | 'draw'; from: number }
  | { t: 'flag'; src: string; order: number[]; /** Its inks in words, for whoever can't see them all */ inks: string[] }
  | { t: 'plan'; src: string; /** The plan, once the answer is out */ name?: string }
  | { t: 'sizes'; shapes: { shape: number; name: string; area?: string }[] }
  | { t: 'route'; from: number; to: number; names: { at: Place; text: string }[]; /** How many countries lie in between at least, when it is over */ least?: number }

/** How this player answers. Somebody who knows less here gets fewer names, or a map that is closer by. */
export type Input =
  | { t: 'choice'; options: string[]; /** Flags instead of names, each with its inks in words */ flags?: { src: string; inks: string[] }[]; /** Crossed out from the start */ out?: number[] }
  | { t: 'tap'; box?: Box; lit?: number[]; /** A place, not a country */ exact?: boolean }
  | { t: 'route'; /** The others are too far out of the way */ only?: number[] }

export interface Told {
  id: number
  /** How good it was: 1 is right */
  part: number
  gain: number
  /** What they said, in words */
  said?: string
  at?: Place
  shape?: number
  path?: number[]
  sure?: boolean
}
export interface Card { from: number; to: number; shape: number; name: string; knew: boolean; gain: number; at?: Place }
export interface Result {
  /** The country that it was about */
  shape: number
  name: string
  /** The answer, when that is not the country itself */
  truth?: string
  capital?: { name: string; at: Place }
  flag?: string
  fact: string
  told: Told[]
  /** Who colours it in */
  owner?: number
  cards?: Card[]
}
export interface Traveller {
  id: number
  name: string
  bot?: boolean
  online: boolean
  score: number
  gain: number
  ready: boolean
  /** Countries on the map in their ink */
  land: number
  award?: string
}
export interface Trip { /** Where you have been, in order */ stops: { at: Place; shape: number }[]; km: number; tickets: number; lap: number; /** Stops in this lap */ done: number; /** This stop was not right */ lost?: boolean; /** Once around */ round?: boolean; /** The start, by name */ home: string }
export type Phase = 'lobby' | 'card' | 'choose' | 'ask' | 'reveal' | 'final'
export interface EarthView {
  code: string
  tv: boolean
  solo: boolean
  phase: Phase
  serial: number
  end: number
  duration: number
  paused: number | null
  setup: Setup
  round: number
  rounds: number
  people: Traveller[]
  kind?: Kind
  fresh?: boolean
  worth: number
  ask?: string
  picture?: Picture
  result?: Result
  /** Who colours which country */
  owned: Record<number, number>
  /** Postcards on their way */
  cards?: { from: number; to: number; name?: string }[]
  trip?: Trip
}
export interface EarthMine {
  input?: Input
  /** A question of your own: the postcard */
  ask?: string
  sender?: number
  /** To choose from, for whom */
  hand?: { name: string; shape: number; win: number; lose: number }[]
  target?: number
  sent?: number
  pick?: number
  sure?: boolean
  stamps: number
  /** What this player knows, to keep in the browser */
  memo: string
  /** What to look at again, at the end */
  again?: string[]
  learned?: number
}
/** Best first. The same score is the same place. */
export const ranking = (people: readonly Traveller[]) => [...people].sort((a, b) => b.score - a.score || b.land - a.land || a.id - b.id)

/** The ink of a player on the map. Red is for the country that it is about, and light blue for the sea. */
export const seat = (id: number) => seatLook([1, 2, 3, 4, 5, 6, 7, 9][id % 8]!)
