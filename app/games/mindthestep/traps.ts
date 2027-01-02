import { blocked, DOOR, DOORS, TILES, type Dir } from './house'

export type Kind = 'marbles' | 'board' | 'paint' | 'spring' | 'iron' | 'knob' | 'honey' | 'duck'
/** What the kid puts somewhere: on a tile, or on a door (numbers from 100). Only a skateboard points somewhere. */
export interface Trap { kind: Kind; at: number; dir?: Dir }

/** Coins for one evening */
export const COINS = 18
/** Bumps before somebody has had enough */
export const NERVE = 3
/** Steps before the parents come home */
export const LATE = 28
/** So often each burglar can look before he steps */
export const LOOKS = 3
/** Rooms you may shine your torch into beforehand */
export const PEEKS = 2
/** Beats on the floor after a fall, and beats in the honey */
export const DIZZY = 2
export const STUCK = 4
/** How far the paint can throws somebody back, and how far the spring goes */
export const SWING = 2
export const LEAP = 3

export const KINDS: Record<Kind, { name: string; cost: number; bumps: number; does: string }> = {
  marbles: { name: 'Marbles', cost: 2, bumps: 0, does: 'Slide on until something stops you.' },
  board: { name: 'Skateboard', cost: 2, bumps: 0, does: 'Roll where it points until something stops you.' },
  paint: { name: 'Paint can', cost: 3, bumps: 1, does: `One bump, and ${SWING} tiles back the way you came.` },
  spring: { name: 'Bed spring', cost: 3, bumps: 1, does: `Fly ${LEAP} tiles on, over walls and sofas. One bump.` },
  iron: { name: 'Flat iron', cost: 4, bumps: 2, does: 'Two bumps, right where you are.' },
  knob: { name: 'Hot doorknob', cost: 3, bumps: 1, does: 'For doors. One bump, and a hop back.' },
  honey: { name: 'Honey', cost: 2, bumps: 0, does: `Stuck for ${STUCK} steps. Stops a slide, too.` },
  duck: { name: 'Rubber duck', cost: 1, bumps: 0, does: 'Does nothing. But they don’t know that.' }
}
export const ORDER = Object.keys(KINDS) as Kind[]
export const costOf = (traps: readonly Trap[]) => traps.reduce((sum, { kind }) => sum + KINDS[kind].cost, 0)

/** Can this go here? Never under the loot, because that would be too easy. */
export const fits = (kind: Kind, at: number, loot: readonly number[]) => kind === 'knob'
  ? !!DOORS[at - DOOR]
  : TILES.includes(at) && !blocked(at) && !loot.includes(at)

/** Traps as a browser sent them, or nothing when something about them is wrong. */
export function readTraps(data: unknown, loot: readonly number[]): Trap[] | undefined {
  if (!Array.isArray(data) || data.length > COINS) return
  const traps: Trap[] = []
  for (const one of data) {
    const { kind, at, dir } = (one ?? {}) as Partial<Trap>
    if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind) || typeof at !== 'number' || !fits(kind, at, loot) || traps.some(trap => trap.at === at)) return
    if (kind === 'board' && ![0, 1, 2, 3].includes(dir as number)) return
    traps.push(kind === 'board' ? { kind, at, dir } : { kind, at })
  }
  return costOf(traps) <= COINS ? traps : undefined
}
