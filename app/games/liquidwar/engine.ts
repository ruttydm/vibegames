export const UP = 1, RIGHT = 2, DOWN = 4, LEFT = 8
export const MAX_TEAMS = 32
export const FULL = 16384

/** Liquid War 5's settings. Each runs from 0 to 32, and the cursor from 1 to 5 pixels a tick. */
export interface Rules {
  attack: number
  defense: number
  health: number
  influence: number
  army: number
  speed: number
}
export const CLASSIC: Rules = { attack: 8, defense: 8, health: 8, influence: 8, army: 16, speed: 1 }

export interface Floor {
  w: number
  h: number
  /** 1 where fighters can walk, 0 for wall. The outer edge is always wall. */
  open: Uint8Array
}

/** What rust/src/lib.rs offers. Every function but the first three takes the battle that `open` returned. */
export interface Engine {
  memory: WebAssembly.Memory
  floor(pixels: number): number
  open(floor: number, w: number, h: number, teams: number, people: number, seed: number, ...rules: number[]): number
  cursor_size(): number
  step(battle: number): number
  lead(battle: number, team: number, keys: number, x: number, y: number): void
  hand(battle: number, team: number, computer: boolean): void
  speed(battle: number, speed: number): void
  near(battle: number, x: number, y: number): number
  army(battle: number): number
  checksum(battle: number): number
  fx(battle: number): number
  fy(battle: number): number
  health(battle: number): number
  sides(battle: number): number
  count(battle: number): number
  cursors(battle: number): number
}
