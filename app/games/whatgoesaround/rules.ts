import { BODIES } from './worlds'

export type Ship = 'raider' | 'lander' | 'tug'
export type Crew = Record<Ship, number>
export type Kind = 'mine' | 'still' | 'yard' | 'battery' | 'slinger' | 'workshop'
export type Tech = 'engines' | 'guns' | 'shields'

export const PLAYERS = 6
export const SHIPS: Ship[] = ['raider', 'lander', 'tug']
export const KINDS: Kind[] = ['mine', 'still', 'yard', 'battery', 'slinger', 'workshop']
/** Ships one player can have */
export const MOST = 40
export const ROCKS = 20

/** Masses in tons, so a ton of fuel really moves what it says. */
export const SHIP: Record<Ship, { name: string; many: string; about: string; dry: number; tank: number; metal: number; seconds: number; /** How easily a shot finds it */ soft: number }> = {
  raider: { name: 'Raider', many: 'raiders', about: 'Has the guns', dry: 10, tank: 16, metal: 45, seconds: 9, soft: 1 },
  lander: { name: 'Lander', many: 'landers', about: 'Takes worlds', dry: 13, tank: 18, metal: 60, seconds: 12, soft: 1.3 },
  tug: { name: 'Tug', many: 'tugs', about: 'Pushes rocks, carries fuel', dry: 10, tank: 40, metal: 50, seconds: 10, soft: 1 }
}
export const BUILD: Record<Kind, { name: string; about: string; metal: number; seconds: number; icon: string }> = {
  mine: { name: 'Mine', about: 'More metal', metal: 60, seconds: 12, icon: 'mdi:pickaxe' },
  still: { name: 'Still', about: 'More fuel', metal: 60, seconds: 12, icon: 'mdi:flask' },
  yard: { name: 'Yard', about: 'Builds ships', metal: 100, seconds: 18, icon: 'mdi:hammer-wrench' },
  battery: { name: 'Battery', about: 'Guards the sky, and one more guard', metal: 90, seconds: 16, icon: 'mdi:shield' },
  slinger: { name: 'Slinger', about: 'Throws rocks at other worlds', metal: 160, seconds: 24, icon: 'mdi:meteor' },
  workshop: { name: 'Workshop', about: 'Better engines, guns and heat shields', metal: 140, seconds: 20, icon: 'mdi:cog' }
}
export const TECH: Record<Tech, { name: string; about: string[]; cost: [metal: number, fuel: number][]; seconds: number }> = {
  engines: { name: 'Engines', about: ['A third more range', 'Half as much again'], cost: [[150, 150], [350, 350]], seconds: 40 },
  guns: { name: 'Guns', about: ['Hit a third more often', 'And a third more again'], cost: [[150, 80], [350, 200]], seconds: 40 },
  shields: { name: 'Heat shields', about: ['Brake in the air at any speed'], cost: [[120, 120]], seconds: 30 }
}

/** How fast the exhaust leaves, km/s, for each level of engines */
export const EXHAUST = [3.4, 4.6, 6.8]
export const AIM = [1, 1.35, 1.8]
/** The most a slinger can throw with, km/s */
export const SLING = [2.4, 3.4, 5]
export const THROW = { metal: 40, fuel: 30, reload: 40 }
/** A rock in tons: a tug that pushes one moves this as well. */
export const HEAVY = 60
/** What one world gives by itself, and what one building adds, each second */
export const BASE = 0.3, DIG = { metal: 0.85, fuel: 0.45 }
/** An extra tank for the way out that you throw away when it is empty, per ton of ship */
export const BOOST = { fuel: 1, shell: 0.12, metal: 0.6 }

/** Chance to hit per gun and second */
export const SHOT = 0.055
export const BATTERY = { guns: 2.5, tough: 0.4 }
/** Seconds between two landers, and for one more guard */
export const LANDING = 2, TRAINING = 18
/** Tons of fuel that go up to waiting ships each second, per world */
export const PUMP = 10

export const nobody = (): Crew => ({ raider: 0, lander: 0, tug: 0 })
export const heads = (crew: Crew) => crew.raider + crew.lander + crew.tug
export const dryOf = (crew: Crew) => crew.raider * SHIP.raider.dry + crew.lander * SHIP.lander.dry + crew.tug * SHIP.tug.dry
export const tankOf = (crew: Crew) => crew.raider * SHIP.raider.tank + crew.lander * SHIP.lander.tank + crew.tug * SHIP.tug.tank
export const boostOf = (crew: Crew) => ({ fuel: Math.round(dryOf(crew) * BOOST.fuel), metal: Math.round(dryOf(crew) * BOOST.metal) })

export interface Tank { fuel: number; /** Fuel in the extra tank */ stage?: number; /** What that tank weighs empty */ shell?: number }
/** The rocket equation: how much a fleet can change its speed, km/s. `cargo` is what it pushes. */
export function range(crew: Crew, { fuel, stage = 0, shell = 0 }: Tank, level: number, cargo = 0) {
  const dry = dryOf(crew) + cargo
  return dry ? EXHAUST[level]! * (Math.log((dry + fuel + shell + stage) / (dry + fuel + shell)) + Math.log((dry + fuel) / dry)) : 0
}
/** The tank after a burn. The extra tank goes first and is dropped when it is empty. */
export function spend(crew: Crew, tank: Tank, level: number, speed: number, cargo = 0): Tank {
  const exhaust = EXHAUST[level]!, dry = dryOf(crew) + cargo, { stage = 0, shell = 0 } = tank
  if (stage > 0) {
    const rest = dry + tank.fuel + shell, first = exhaust * Math.log((rest + stage) / rest)
    if (speed < first) return { fuel: tank.fuel, shell, stage: (rest + stage) / Math.exp(speed / exhaust) - rest }
    speed -= first
  }
  return { fuel: Math.max(0, (dry + tank.fuel) / Math.exp(speed / exhaust) - dry) }
}

/** Until this many seconds into a war a newcomer can take over from a computer. Gentle computers leave homes alone for longer than that. */
export const LATE = 600

export const COMPUTERS = ['Captain Yaw', 'Aunt Gravity', 'The Comet Brothers', 'Old Perigee', 'Miss Burn', 'Uncle Drift']
/** Six inks that stay apart on the dark stage */
export const INKS = ['#ffcf21', '#ff5a45', '#a5cdea', '#8ed04b', '#ff8fc0', '#c9a6ff']
export const WILDINK = '#8d93ad'
export const worldName = (key: string) => BODIES[key]!.name

export const PACES = { calm: 0.7, normal: 1, quick: 1.6 } as const
export type Pace = keyof typeof PACES
export const LEVELS = ['easy', 'normal', 'hard'] as const
export type Level = typeof LEVELS[number]
/** How much faster it goes while everybody holds Hurry */
export const HURRY = 3
