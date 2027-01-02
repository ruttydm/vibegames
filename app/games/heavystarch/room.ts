import { heavystarch as meta } from '../../catalog/games/heavystarch'
import { catalogRoom, whole, type BattleGame } from '../battle'
import { CHAPTERS, type Setup } from './engine'
import { RATE } from './plan'

/** Red and blue: Kip on the left, Russet on the right */
export const INKS = ['#e4412f', '#2f7fd6']
export const BROTHERS = ['Kip', 'Russet']

export function validSetup(value: unknown): Setup | null {
  if (!value || typeof value !== 'object') return null
  const { bots, skill, chapter } = value as Record<string, unknown>
  return whole(bots, 0, 1) && whole(skill, 0, 2) && whole(chapter, 0, CHAPTERS.length - 1) ? { bots, skill, chapter } : null
}
export const heavystarch: BattleGame<Setup, number> = {
  ...catalogRoom(meta), rate: RATE, every: true, waits: 90000, computers: BROTHERS, validSetup,
  // The keys you hold, as bits, and above them a count that comes back to your browser.
  validOrder: (value): value is number => whole(value, 0, 65535),
  open: () => ({ name: 'Heavy Starch', about: 'Two brothers, one walker', size: 2, setup: { bots: 1, skill: 1, chapter: 0 } })
}
