import { expect, test } from 'bun:test'
import { AsteroidsEngine } from '../app/games/asteroids/engine'
import { asteroids } from '../app/games/asteroids/room'

test('pilots steer and fire independently while sharing lives and points', () => {
  const match = new AsteroidsEngine()
  match.launchFleet(17, 2)
  const [pilot, wing] = match.fleet
  const state = match.getState()
  expect(state.lives).toBe(6)
  expect(pilot!.x).not.toBe(wing!.x)
  match.stepFleet([[0, 5], [1, 8]])
  expect(pilot!.vy).toBeLessThan(0)
  expect(wing!.vy).toBe(0)
  expect(state.bullets).toHaveLength(1)
  expect(state.bullets[0]!.x).toBe(wing!.x)
  Object.assign(state.asteroids[0]!, { x: wing!.x, y: wing!.y - 50, vx: 0, vy: 0 })
  match.stepFleet([], [[0, true]])
  expect(pilot!.thrusting).toBe(false)
  expect(state.score).toBe(20)
  pilot!.invulnerable = false
  Object.assign(state.asteroids[0]!, { x: pilot!.x, y: pilot!.y, vx: 0, vy: 0 })
  match.stepFleet([])
  expect(state.lives).toBe(6)
  match.stepFleet([], [[0, false]])
  expect(pilot!.invulnerable).toBe(true)
  wing!.invulnerable = false
  Object.assign(state.asteroids[0]!, { x: wing!.x, y: wing!.y, vx: 0, vy: 0 })
  match.stepFleet([])
  expect(state.lives).toBe(5)
  expect(match.fleet[0]).toBe(pilot!)
  expect(match.fleet[1]).not.toBe(wing!)
})

test('TV and phone can replay the same fleet from the server beat log', () => {
  const run = () => {
    const engine = new AsteroidsEngine()
    engine.launchFleet(8754, 4)
    for (let t = 0; t < 900; t++) engine.stepFleet([[t % 4, (t * 13) % 16]])
    return [engine.fleet, engine.getState()]
  }
  expect(run()).toEqual(run())
  expect(asteroids.validOrder(15)).toBe(true)
  for (const bad of [16, -1, 1.5, '4', null]) expect(asteroids.validOrder(bad)).toBe(false)
})
