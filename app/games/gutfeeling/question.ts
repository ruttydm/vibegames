import type { Kind, Place, Thing } from './cast'

/** The kinds of rounds. `how` is the one line that explains it. */
export const FORMATS = {
  glimpse: { title: 'Quick look', how: 'A picture, a few seconds. Then the question, and it may not be the one you expect.', gut: 'the quick look', award: 'Chief sheep counter', ground: '#8ed04b', on: 'ink', icon: 'mdi:eye' },
  parade: { title: 'Parade', how: 'They walk past once. Keep up.', gut: 'the parade', award: 'Border guard of the year', ground: '#63d3f0', on: 'ink', icon: 'mdi:walk' },
  wrong: { title: 'What is wrong?', how: 'Something in this picture is not right. You have seconds to notice.', gut: 'spotting mistakes', award: 'Eagle eye', ground: '#4a1c9c', on: 'paper', icon: 'mdi:alert' },
  gone: { title: 'Who left?', how: 'Look twice. The second time, somebody is missing.', gut: 'noticing who left', award: 'Night watch', ground: '#151a2e', on: 'paper', icon: 'mdi:run' },
  eye: { title: 'By eye', how: 'No ruler, no counting. What does it look like to you?', gut: 'measuring by eye', award: 'Human ruler', ground: '#ff9ccb', on: 'ink', icon: 'mdi:ruler' },
  clock: { title: 'Inner clock', how: 'Feel the seconds go by and stop on time. There is no clock, and we may not help.', gut: 'feeling time', award: 'Human stopwatch', ground: '#f58220', on: 'ink', icon: 'mdi:timer-off' },
  guess: { title: 'Wild guess', how: 'Nobody knows this. Come as close as you can.', gut: 'wild guesses', award: 'Professor of roughly', ground: '#14508c', on: 'paper', icon: 'mdi:help' },
  hunch: { title: 'Hunch', how: 'Two answers, a few seconds, no thinking.', gut: 'hunches', award: 'Best hunches', ground: '#d92b1e', on: 'paper', icon: 'mdi:scale-balance' },
  room: { title: 'This room', how: 'No facts this time. It is about the people around you.', gut: 'reading the room', award: 'Mind reader', ground: '#ffcf21', on: 'ink', icon: 'mdi:account-group' }
} as const
export type Format = keyof typeof FORMATS

export type Picture =
  | { t: 'scene'; place: Place; things: Thing[] }
  /** They cross from the left, one every `gap` seconds, each in `cross` seconds. */
  | { t: 'parade'; things: Thing[]; gap: number; cross: number }
  | { t: 'jar'; n: number; seed: number }
  | { t: 'pizza'; gone: number; turn: number }
  | { t: 'sausage'; long: number }
  | { t: 'tower'; lean: number }
  | { t: 'glass' }
  | { t: 'bread' }
  | { t: 'rope'; to: number; who: Kind }
  /** Wrong numbers that flash by while you count */
  | { t: 'noise'; on: boolean }

/** How people answer. A slide gives 0 to 100. */
export type Input =
  | { t: 'number'; unit: string; big?: boolean }
  | { t: 'choice'; options: string[] }
  | { t: 'slide' }
  | { t: 'stop' }

/** plain: the points run out at this distance. ratio: they run out when you are this many times off. */
export type Scale = { plain: number } | { ratio: number }

/** A round as its writer makes it. The server keeps `answer`, `truth`, `why` and `after` until the time is up. */
export interface Draft {
  /** Shown first, and gone when the question comes */
  look?: { picture: Picture; seconds: number; hint: string }
  /** Everybody answers this in secret first */
  confess?: string
  ask: string
  picture?: Picture
  input: Input
  /** A number, or the index of the right option */
  answer: number
  scale?: Scale
  /** The answer in words */
  truth: string
  why?: string
  /** The picture when the answer is out, and which things to point at */
  after?: { picture: Picture; marks: number[]; count?: boolean }
  seconds: number
  worth?: number
  /** Keeps the same question out of the next game */
  key?: string
}
export interface Question extends Draft { format: Format; worth: number }

/** 1 for exactly right, 0 from where the points run out */
export function closeness(guess: number, answer: number, scale: Scale) {
  if ('plain' in scale) return Math.max(0, 1 - Math.abs(guess - answer) / scale.plain)
  return guess > 0 ? Math.max(0, 1 - Math.abs(Math.log(guess / answer)) / Math.log(scale.ratio)) : 0
}
/** A counted number of things: a few off is fine when there are many. */
export const counted = (answer: number): Scale => ({ plain: Math.max(3, answer * 0.6) })
export const comma = (n: number) => n.toLocaleString('en-US')
