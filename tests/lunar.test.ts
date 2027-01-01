import { describe, expect, test } from 'bun:test'
import { Flight, STEP } from '../app/games/lunar/engine'
import { angleOf, nose, shotVelocity, speeds, toWorld, uprightAt, wrap } from '../app/games/lunar/flight'
import { BODIES, LANDERS, METRES } from '../app/games/lunar/model'
import { isReport, isShot } from '../app/games/lunar/room'
import { Terrain } from '../app/games/lunar/terrain'

const dice = (seed: number) => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1 >>> 0) / 2 ** 32

/** A careful pilot who uses only what a player has: turn and thrust. */
function autopilot(flight: Flight) {
  const { craft, controls, pad, gravity, body, lander, rating, orbitSpeed } = flight
  const { climb, drift } = speeds(craft)
  const best = rating * lander.power
  const gap = wrap(pad.angle - angleOf(craft)) * body.radius, height = Math.max(0, flight.altitude / METRES)
  const spare = Math.max(best - gravity, best * 0.3)
  const wantDrift = Math.sign(gap) * Math.min(Math.sqrt(Math.abs(gap) * best * 0.25), orbitSpeed * 0.7)
  const wantClimb = Math.abs(gap) > pad.half * 0.8 && height < 260 ? (260 - height) * 0.4 : -Math.min(6 + Math.sqrt(2 * height * spare * 0.2), 60)
  const within = (v: number, most: number) => Math.max(-most, Math.min(most, v))
  const ay = within((wantClimb - climb) * 1.5 + gravity, best * 0.9), ax = within((wantDrift - drift) * 1.2, best * 0.6)
  // Leaning clockwise pushes against the counter-clockwise drift.
  const limit = height < 60 ? 0.2 : 1.3
  const lean = within(Math.atan2(-ax, Math.max(ay, best * 0.05)), limit), now = wrap(craft.angle - uprightAt(craft))
  controls.turn = within((lean - now) * 6 - craft.spin * 3, 1)
  controls.throttle = Math.abs(lean - now) < 0.5 ? Math.max(0, Math.min(1, (Math.cos(now) * ay - Math.sin(now) * ax) / best)) : 0
}

describe('Lunar flight', () => {
  test('the drawn nose, the thrust and the world agree', () => {
    const top = toWorld({ x: 0, y: -10 }, { x: 5, y: 5, angle: Math.PI / 2 })
    expect(top.x).toBeCloseTo(15)
    expect(top.y).toBeCloseTo(5)
    expect(nose(Math.PI / 2).x).toBeCloseTo(1)
    expect(uprightAt({ x: 0, y: 9 })).toBe(0)
    expect(wrap(Math.PI * 3)).toBeCloseTo(Math.PI)
  })

  test('shots keep the lander’s speed and stay in orbit', () => {
    const v = shotVelocity({ x: 4500, y: 0 }, { x: 10, y: -2 }, { x: 0, y: 1 }, 6.5)
    expect(v.x).toBeCloseTo(10)
    expect(v.y).toBeGreaterThan(32)
    const slow = shotVelocity({ x: 1600, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, 0.45)
    expect(Math.hypot(slow.x, slow.y)).toBeLessThan(Math.sqrt(2 * 0.45 * 1600))
  })

  test('every deck is flat and above the hills', () => {
    for (const body of BODIES) {
      const terrain = new Terrain(body)
      for (const pad of terrain.pads) {
        for (const t of [-1, -0.5, 0, 0.5, 1]) expect(terrain.height(pad.angle + t * pad.half / body.radius)).toBeCloseTo(pad.deck, 1)
        expect(terrain.padAt(pad)).toBe(pad)
      }
    }
  })

  test('braking never speeds you up or throws you back', () => {
    const flight = new Flight(BODIES[0]!, LANDERS[1]!, dice(3))
    flight.controls.brake = true
    let speed = Infinity
    for (let i = 0; i < 120 * 12 && flight.state === 'flying'; i++) {
      flight.step(STEP)
      speed = Math.hypot(flight.craft.vx, flight.craft.vy)
    }
    expect(speed).toBeLessThan(25)
  })

  test('falling without an engine ends in a crash', () => {
    const flight = new Flight(BODIES[1]!, LANDERS[1]!, dice(1))
    for (let i = 0; i < 120 * 120 && flight.state === 'flying'; i++) flight.step(STEP)
    expect(flight.state).toBe('crashed')
    expect(flight.news.at(-1)?.type).toBe('crashed')
  })

  test('a circular orbit counts, and only while it is the goal', () => {
    const flight = new Flight(BODIES[0]!, LANDERS[1]!, dice(2))
    const { craft } = flight
    const far = flight.body.radius * 1.2
    Object.assign(craft, { x: far, y: 0, vx: 0 })
    craft.vy = Math.sqrt(flight.gravity * far)
    flight.step(STEP)
    expect(flight.score).toBe(0)
    flight.goal = 'orbit'
    flight.step(STEP)
    expect(flight.score).toBe(250)
    expect(flight.goal).toBe('land')
  })

  test('a careful pilot lands every lander on every world, and takes off again', () => {
    const failed: string[] = []
    for (const body of BODIES) for (const lander of LANDERS) {
      const flight = new Flight(body, lander, dice(7))
      for (let leg = 0; leg < 2; leg++) {
        let t = 0
        for (; t < 120 * 400 && flight.state === 'flying'; t++) {
          autopilot(flight)
          flight.step(STEP)
        }
        if (flight.state !== 'landed') {
          failed.push(`${body.name} ${lander.name} leg ${leg} ${flight.state} fuel ${flight.craft.fuel.toFixed(0)} t ${(t * STEP).toFixed(0)} ${JSON.stringify(flight.news.at(-1))}`)
          break
        }
        flight.launch()
      }
    }
    expect(failed).toEqual([])
  }, 20000)
})

test('room messages are checked', () => {
  expect(isReport([0, 1, 2, 3, 0, 100, 1, 500, 3])).toBe(true)
  expect(isReport([0, 1, 2, 3, 0, 100, 1, 500, 9])).toBe(false)
  expect(isReport([0, 1, 2, 3, 0, 100, 1, 500, 0.5])).toBe(false)
  expect(isReport([0, 1, 2, null, 0, 100, 1, 500, 1])).toBe(false)
  expect(isShot([1, 2, 3, 4])).toBe(true)
  expect(isShot([1, 2, 3])).toBe(false)
})
