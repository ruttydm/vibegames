import { along, landsAt } from './air'
import type { Flight } from './engine'

interface Known { flight: Flight; /** How late this screen heard of it, and when */ late: number; heard: number; landed: boolean }

/** What this screen knows is in the air. A flight it heard of late still starts at the start, and catches up on the way. */
export class Sky {
  known = new Map<number, Known>()

  /** Returns the flights that are new. */
  learn(flights: Flight[], now: number) {
    const fresh: Flight[] = []
    for (const flight of flights) {
      const old = this.known.get(flight.id), late = now - flight.legs[0]!.at
      if (old && old.flight.from === flight.from && Math.abs(old.flight.x - flight.x) < 1e-9) {
        old.flight = flight
        continue
      }
      this.known.set(flight.id, { flight, late: late > 0 && late < 600 ? late : 0, heard: now, landed: false })
      fresh.push(flight)
    }
    return fresh
  }
  forget(now: number) {
    for (const [id, { flight }] of this.known) if (now > landsAt(flight) + 1500) this.known.delete(id)
  }
  clear() {
    this.known.clear()
  }
  at({ flight, late, heard }: Known, now: number) {
    const half = (landsAt(flight) - heard) / 2, time = now - late * Math.max(0, 1 - (now - heard) / Math.max(half, 1))
    return { ...along(flight.legs, time), up: time >= flight.legs[0]!.at && time < landsAt(flight) }
  }
}
