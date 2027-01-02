import file from '../../../server/assets/whereonearth/geo.json'
import { COUNTRIES, COUNTRY, ODD_BORDERS, SHORT_BORDERS, type Country, type Part } from './countries'
import type { Box, Place } from './kinds'

/** Which shape of the map is which country. For the server only. */
interface Spot { at: number[]; size: number; km2: number; box: number[]; near: string[]; capital?: number[]; area?: number }
const GEO = file as Record<string, Spot>
export const ORDER = Object.keys(GEO)
/** The countries come first on the map, so their numbers run from 0 to 194. */
export const number = (iso: string) => ORDER.indexOf(iso)
export const byNumber = (shape: number): Country | undefined => COUNTRY[ORDER[shape] ?? '']
export const spot = (iso: string) => GEO[iso]!
export const middle = (iso: string) => spot(iso).at as Place
export const capitalAt = (iso: string) => spot(iso).capital as Place | undefined

const RAD = Math.PI / 180
/** Over the ground, as a bird flies */
export function km([a, b]: Place, [c, d]: Place) {
  const x = Math.sin((d - b) * RAD / 2) ** 2 + Math.cos(b * RAD) * Math.cos(d * RAD) * Math.sin((c - a) * RAD / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.min(1, Math.sqrt(x))))
}
export const apart = (a: string, b: string) => km(middle(a), middle(b))

const pairs = (list: string[][], iso: string) => list.flatMap(([a, b]) => a === iso ? [b!] : b === iso ? [a!] : [])
/** Borders nobody argues about */
const SURE = new Map(COUNTRIES.map(({ iso }) => [iso, new Set([...spot(iso).near.filter(other => COUNTRY[other]), ...pairs(SHORT_BORDERS, iso)].filter(other => !pairs(ODD_BORDERS, iso).includes(other)))]))
/** Those and the ones that somebody could defend */
const ANY = new Map(COUNTRIES.map(({ iso }) => [iso, new Set([...SURE.get(iso)!, ...pairs(ODD_BORDERS, iso)])]))
export const neighbours = (iso: string, sure = true) => [...(sure ? SURE : ANY).get(iso) ?? []]
export const touch = (a: string, b: string) => !!ANY.get(a)?.has(b)

/** How many borders it takes from here to everywhere */
export function steps(from: string, sure = true) {
  const far = new Map([[from, 0]]), queue = [from]
  for (const iso of queue) {
    for (const next of neighbours(iso, sure)) {
      if (far.has(next)) continue
      far.set(next, far.get(iso)! + 1)
      queue.push(next)
    }
  }
  return far
}
/** One of the shortest ways, both ends included */
export function way(from: string, to: string) {
  const far = steps(to), path = [from]
  while (path.at(-1) !== to) {
    const next = neighbours(path.at(-1)!).find(iso => far.get(iso) === far.get(path.at(-1)!)! - 1)
    if (!next) return
    path.push(next)
  }
  return path
}

export const VIEWS: Record<Part, Box> = { europe: [-24, 34, 46, 71], africa: [-20, -36, 56, 38], asia: [28, -47, 180, 55], america: [-128, -56, -34, 62] }
/** A piece of the map with this place in it, but never right in the middle */
export function around(iso: string, [lon, lat]: Place, reach: number, random: () => number): Box {
  const half = Math.max(reach, spot(iso).size * 0.9), dx = (random() - 0.5) * half, dy = (random() - 0.5) * half * 0.7
  return [lon + dx - half, Math.max(-56, lat + dy - half * 0.6), lon + dx + half, Math.min(80, lat + dy + half * 0.6)]
}
