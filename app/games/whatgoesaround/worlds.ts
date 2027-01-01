import { circle, CLOCK, SUN, TAU, type State } from './orbit'

export interface Body {
  key: string
  name: string
  /** Distance from the sun, km */
  far: number
  /** Pull, km³/s² */
  mu: number
  radius: number
  /** Height of the orbit that ships wait in, from the middle */
  park: number
  /** Where the air begins, from the middle */
  air?: number
  /** Places to build */
  spots: number
  /** Guards it can have */
  guards: number
  metal: number
  fuel: number
  about: string
}

/** A star system small enough to cross in minutes. A year takes from one to eight of them. */
export const BODIES: Record<string, Body> = {
  cinder: { key: 'cinder', name: 'Cinder', far: 62e3, mu: 900, radius: 320, park: 1200, spots: 3, guards: 1, metal: 2, fuel: 0.4, about: 'Small, hot and full of metal' },
  ochre: { key: 'ochre', name: 'Ochre', far: 88e3, mu: 6000, radius: 740, park: 2800, air: 800, spots: 6, guards: 3, metal: 1, fuel: 1, about: 'Warm, and quick round the sun' },
  umber: { key: 'umber', name: 'Umber', far: 88e3, mu: 6000, radius: 740, park: 2800, air: 800, spots: 6, guards: 3, metal: 1, fuel: 1, about: 'Warm, and quick round the sun' },
  tarn: { key: 'tarn', name: 'Tarn', far: 118e3, mu: 7000, radius: 800, park: 3000, air: 880, spots: 6, guards: 3, metal: 1, fuel: 1, about: 'Lakes and thick air' },
  mere: { key: 'mere', name: 'Mere', far: 118e3, mu: 7000, radius: 800, park: 3000, air: 880, spots: 6, guards: 3, metal: 1, fuel: 1, about: 'Lakes and thick air' },
  brine: { key: 'brine', name: 'Brine', far: 156e3, mu: 6200, radius: 760, park: 2900, air: 830, spots: 6, guards: 3, metal: 1.15, fuel: 1, about: 'Cold and slow, with rich mines' },
  dune: { key: 'dune', name: 'Dune', far: 156e3, mu: 6200, radius: 760, park: 2900, air: 830, spots: 6, guards: 3, metal: 1.15, fuel: 1, about: 'Cold and slow, with rich mines' },
  bellow: { key: 'bellow', name: 'Bellow', far: 205e3, mu: 60000, radius: 2600, park: 3600, air: 2800, spots: 4, guards: 2, metal: 0.3, fuel: 3, about: 'A giant of gas. Brake in its air, or you need all your fuel' },
  nib: { key: 'nib', name: 'Nib', far: 205e3, mu: 600, radius: 260, park: 1000, spots: 3, guards: 1, metal: 1.6, fuel: 0.6, about: 'A crumb that flies ahead of Bellow' },
  tuck: { key: 'tuck', name: 'Tuck', far: 205e3, mu: 600, radius: 260, park: 1000, spots: 3, guards: 1, metal: 1.6, fuel: 0.6, about: 'A crumb that follows Bellow' }
}

/** Who lives where, for two to six players. Two homes that share an orbit are always across the sun from each other. */
export const HOMES: Record<number, string[]> = {
  2: ['tarn', 'brine'],
  3: ['ochre', 'tarn', 'brine'],
  4: ['tarn', 'brine', 'mere', 'dune'],
  5: ['ochre', 'tarn', 'brine', 'mere', 'dune'],
  6: ['ochre', 'tarn', 'brine', 'umber', 'mere', 'dune']
}
export const WILD: Record<number, string[]> = {
  2: ['cinder', 'ochre', 'bellow', 'nib', 'tuck'],
  3: ['cinder', 'bellow', 'nib', 'tuck'],
  4: ['cinder', 'ochre', 'bellow', 'nib', 'tuck'],
  5: ['cinder', 'umber', 'bellow', 'nib', 'tuck'],
  6: ['cinder', 'bellow', 'nib', 'tuck']
}
/** With three homes around them, strangers fight a whole war in about twenty-five minutes. */
export const SMALL = ['cinder', 'mere']

/** Somewhere to be: where it was at time 0 is all there is to know, because worlds run on rails. */
export interface Spot { key: string; angle: number }

/** Seconds on the clock in a year */
export const year = (body: Body) => TAU * Math.sqrt(body.far ** 3 / SUN) / CLOCK
const YEARS = Object.fromEntries(Object.values(BODIES).map(body => [body.key, year(body)])) as Record<string, number>
export const angleAt = ({ key, angle }: Spot, t: number) => angle + TAU * (t / YEARS[key]! % 1)
export const worldAt = (spot: Spot, t: number): State => circle(BODIES[spot.key]!.far, angleAt(spot, t))

/** How far its own pull counts for more than the sun's */
export const reach = (body: Body) => body.far * (body.mu / SUN) ** 0.4
/** A rock that comes this close goes down. */
export const grab = (body: Body) => reach(body) / 2
/** One round in the waiting orbit, in seconds on the clock */
export const lap = (body: Body) => TAU * Math.sqrt(body.park ** 3 / body.mu) / CLOCK
