import { BODIES, LANDERS } from './model'

/** x, y, vx, vy, angle, hull, power, score, lander */
export type Report = [number, number, number, number, number, number, number, number, number]
export type ShotReport = [number, number, number, number]

export interface MoonRoom {
  code: string
  you: number
  host: number
  body: string
  people: { id: number; name: string }[]
}
export type FromMoon =
  | { room: MoonRoom }
  | { at: Report; by: number }
  | { shot: ShotReport }
  | { error: string }

export const PILOTS = 8
const LIMITS = [20000, 20000, 2000, 2000, 7, 200, 1, 1e7, LANDERS.length - 1]

const numbers = (value: unknown, limits: number[]) =>
  Array.isArray(value) && value.length === limits.length && value.every((v, i) => Number.isFinite(v) && Math.abs(v) <= limits[i]!)

export const isReport = (value: unknown): value is Report =>
  numbers(value, LIMITS) && Number.isInteger((value as Report)[8]) && (value as Report)[8] >= 0
export const isShot = (value: unknown): value is ShotReport => numbers(value, LIMITS.slice(0, 4))
export const isBody = (value: unknown): value is string => BODIES.some(body => body.id === value)
