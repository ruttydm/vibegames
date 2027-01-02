/** What a bird keeps for next time, in this browser: the list, the birds, the nest and everybody who flew off. */
import { BIRDS, isBird, type BirdId } from './birds'
import { readNest } from './engine'
import type { Nest } from './room'
import { DEEDS } from './rules'

const KEY = 'vibegames.wingit'
export interface Saved {
  bird: BirdId
  done: string[]
  counts: Record<string, number>
  places: string[]
  nest?: Nest
  /** Chicks that flew off: name and trait */
  family: [name: string, trait: number][]
  /** Up is up. On a phone that is what a thumb expects; on a keyboard, forward goes down. */
  flip: boolean
  /** The first minute is over */
  knows: boolean
}
export const blank = (touch = false): Saved => ({ bird: 'pigeon', done: [], counts: {}, places: [], family: [], flip: touch, knows: false })
export function load(touch = false): Saved {
  const it = blank(touch)
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null
    if (!s) return it
    it.done = (Array.isArray(s.done) ? s.done : []).filter(id => DEEDS.some(d => d.id === id))
    if (isBird(s.bird) && open(it.done.length).includes(s.bird)) it.bird = s.bird
    it.counts = Object.fromEntries(Object.entries(s.counts ?? {}).filter(([, n]) => typeof n === 'number'))
    it.places = (Array.isArray(s.places) ? s.places : []).filter(p => typeof p === 'string').slice(0, 40)
    it.family = (Array.isArray(s.family) ? s.family : []).filter(f => Array.isArray(f) && typeof f[0] === 'string').slice(-60)
    it.nest = readNest(s.nest)
    it.flip = typeof s.flip === 'boolean' ? s.flip : touch
    it.knows = s.knows === true
  } catch {
    // Nothing kept, or somebody else's idea of it: start fresh.
  }
  return it
}
export function keep(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Storage is blocked; then it lasts as long as this page.
  }
}
/** The birds that come along after so many things on the list */
export const open = (done: number) => BIRDS.filter(b => b.from <= done).map(b => b.id)
