import type { War } from './engine'
import { FACTORY, HIGHEST, MAKES, SITES, STATION } from './rules'

/** Where this kind of building goes when nobody picked a place: close to home, and a station as close to the front as is safe. -1 when it is full. */
export function roomFor(w: War, side: number, kind: number) {
  const free: number[] = []
  for (let slot = w.home(side) + w.way(side); slot >= 0 && slot < w.slots; slot += w.way(side)) if (w.hasPlace(side, slot) && !w.sites[slot]) free.push(slot)
  return (kind === STATION ? free[Math.max(0, free.length - 2)] : free[0]) ?? -1
}
/** The one that is cheapest to make bigger, or -1. */
export const lowest = (w: War, side: number, kind: number) => w.sites.reduce((best, site, slot) => site?.side === side && site.kind === kind && !site.work && site.level < HIGHEST && (best < 0 || site.level < w.sites[best]!.level) ? slot : best, -1)

/** The town for the build list. A place somebody picked goes first. */
export function town(w: War, side: number, chosen: number) {
  const more = (from: number) => (w.makes(side, MAKES[from + 1]! - MAKES[from]!) - w.makes(side)) / w.crew(side)
  return SITES.map((site, kind) => {
    const own = w.sites.filter(one => one?.side === side && one.kind === kind), fits = chosen >= 0 && !w.sites[chosen] && w.canBuild(side, chosen, kind), place = fits ? chosen : roomFor(w, side, kind), better = w.sites[chosen]?.side === side && w.sites[chosen]!.kind === kind && w.canBuild(side, chosen, kind) ? chosen : lowest(w, side, kind)
    return {
      // What a factory really adds, now that the others have taken most of the hands
      gain: kind === FACTORY && place >= 0 ? more(0) : 0, upGain: kind === FACTORY && better >= 0 ? more(w.sites[better]!.level) : 0,
      kind, ...site, steps: w.steps(side, kind), count: own.length, top: own.reduce((top, one) => Math.max(top, one!.level), 0), busy: own.filter(one => one!.work).length,
      locked: site.idea !== undefined && !w.knows(side, site.idea), place, cost: place < 0 ? 0 : w.siteCost(side, place, kind),
      better, next: better < 0 ? 0 : w.sites[better]!.level + 1, upCost: better < 0 ? 0 : w.siteCost(side, better, kind)
    }
  })
}
