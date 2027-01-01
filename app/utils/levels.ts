/** Sticks and levels: what a play is worth. The server counts with this, and the browser shows it right away. */
import type { Kind } from './ratings'

/** won, lost, or just played when nobody wins; left is before the end. */
export const ENDINGS = ['won', 'lost', 'played', 'left'] as const
export type Ending = typeof ENDINGS[number]
/** Seconds before it counts as a play */
export const SHORTEST_PLAY = 30
/** Sticks for one account in a day */
export const A_DAY = 2000
/** What a new account may bring along from before, and how many plays a browser remembers for it */
export const FROM_BEFORE = 300
export const POCKET = 20
export const MOST_PEOPLE = 50

/** What came out of a game for one player. Leave out what it doesn't have. */
export interface Result { won?: boolean; place?: number; of?: number; score?: number }
export interface Play extends Omit<Result, 'won'> {
  game: string
  kind: Kind
  /** Real people, you included */
  people: number
  /** Seconds at play: without pauses, and only while you looked */
  seconds: number
  ended: Ending
  /** What the game saw happen, for its achievements */
  marks?: string[]
}
/** The sticks of one play and where they come from */
export interface Worth { total: number; time: number; end: number; win: number; people: number }

/** Five sticks a minute, and a fifth more each for staying to the end, for winning and for playing with others. */
export function worth({ seconds, ended, people }: Pick<Play, 'seconds' | 'ended' | 'people'>, endless = false): Worth {
  const time = seconds < SHORTEST_PLAY ? 0 : Math.round(seconds / 12), part = Math.round(time / 5)
  const parts = { time, end: endless || ended !== 'left' ? part : 0, win: ended === 'won' ? part : 0, people: people > 1 ? part : 0 }
  return { ...parts, total: parts.time + parts.end + parts.win + parts.people }
}

/** Every level takes 50 sticks more than the one before. */
export const stepOf = (level: number) => 50 * level
export function levelOf(sticks: number) {
  const level = Math.floor((1 + Math.sqrt(1 + 4 * Math.max(0, sticks) / 25)) / 2)
  return { level, have: Math.max(0, sticks) - 25 * level * (level - 1), need: stepOf(level) }
}

/** What everybody in a room may see beside your name. Strangers see this and nothing else. */
export interface Worn { level: number; /** A find from a picture they completed */ stamp?: string }
/** What the server answers when a play is settled: everything it brought, in one go. */
export interface Settled { /** Sticks, after today's limit */ got: number; /** All of them together */ sticks: number; /** Achievements they didn't have before */ achievements?: string[]; /** Boxes that wait, when this play brought one */ boxes?: number }

/** A result by points: everybody with the best number wins. Alone there is nothing to win. */
export function ranked(scores: number[], score: number, low = false): Result {
  const place = 1 + scores.filter(other => low ? other < score : other > score).length
  return { score, place, of: scores.length, won: scores.length > 1 ? place === 1 : undefined }
}
