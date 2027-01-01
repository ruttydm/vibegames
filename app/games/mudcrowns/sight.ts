import type { Building, Feud, Unit } from './engine'
import { BUILDINGS, STORE, UNITS, VILLAGER } from './rules'

/**
 * What a screen may show. A player sees what their side sees. A TV sees what the people see when they stand together;
 * when they fight each other it shows the land and the towns, and keeps every army hidden until another side sees it.
 */
export class Sight {
  /** Tiles in view now, and tiles that were ever in view */
  readonly seen: Uint8Array
  readonly known: Uint8Array
  /** The side this screen looks with, or -1 when it stands between people who fight each other */
  readonly side: number
  /** Buildings of others that came into view */
  private readonly met = new Set<number>()
  /** One bit for every side that sees a tile; only kept between rivals */
  private readonly eyes: Uint8Array
  private lit = -99

  /** `me` is your town, or -1 for a TV. */
  constructor(private readonly feud: Feud, private readonly me: number, people: number) {
    const count = feud.size * feud.size, sides = new Set(feud.towns.slice(0, people).map(town => town.side))
    this.side = me >= 0 ? feud.sideOf(me) : sides.size === 1 ? [...sides][0]! : -1
    const open = this.side < 0 ? 1 : 0
    this.seen = new Uint8Array(count).fill(open)
    this.known = new Uint8Array(count).fill(open)
    this.eyes = new Uint8Array(open ? count : 0)
  }

  /** Look around again; true when something may have changed. */
  look() {
    const { feud, seen, known, eyes, side } = this
    if (feud.tick - this.lit < 3) return false
    this.lit = feud.tick
    if (side < 0) {
      eyes.fill(0)
      for (const u of feud.units) this.light(u.x, u.y, UNITS[u.kind]!.sight, t => void (eyes[t]! |= 1 << feud.sideOf(u.team)))
      for (const b of feud.buildings) this.light(b.x, b.y, this.reach(b), t => void (eyes[t]! |= 1 << feud.sideOf(b.team)))
      for (const b of feud.buildings) if (!this.met.has(b.id) && this.covers(b, t => this.spied(t, b.team))) this.met.add(b.id)
      return true
    }
    const beaten = this.me >= 0 ? feud.towns[this.me]!.gone : feud.towns.every(town => town.side !== side || town.gone)
    if (beaten) {
      seen.fill(1)
      known.fill(1)
    } else {
      seen.fill(0)
      const see = (t: number) => {
        seen[t] = known[t] = 1
      }
      for (const u of feud.units) if (feud.sideOf(u.team) === side) this.light(u.x, u.y, UNITS[u.kind]!.sight, see)
      for (const b of feud.buildings) if (feud.sideOf(b.team) === side) this.light(b.x, b.y, this.reach(b), see)
    }
    for (const b of feud.buildings) if (!this.met.has(b.id) && this.covers(b, t => !!seen[t])) this.met.add(b.id)
    return true
  }
  private reach(b: Building) {
    return b.built < 1 ? 2 : BUILDINGS[b.kind]!.sight
  }
  private light(x: number, y: number, r: number, see: (tile: number) => void) {
    const { size } = this.feud
    const x1 = Math.max(0, Math.floor(x - r)), x2 = Math.min(size - 1, Math.floor(x + r)), y2 = Math.min(size - 1, Math.floor(y + r))
    for (let ty = Math.max(0, Math.floor(y - r)); ty <= y2; ty++) {
      for (let tx = x1; tx <= x2; tx++) {
        const dx = tx + 0.5 - x, dy = ty + 0.5 - y
        if (dx * dx + dy * dy <= r * r) see(ty * size + tx)
      }
    }
  }
  private covers({ x, y, size }: Building, test: (tile: number) => boolean) {
    const half = size / 2 - 0.5
    for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) if (test(this.feud.tileAt(x + dx, y + dy))) return true
    return false
  }
  /** Does any other side see this tile? */
  private spied(tile: number, team: number) {
    return !!(this.eyes[tile]! & ~(1 << this.feud.sideOf(team)))
  }

  /** A place on the map. */
  sees(x: number, y: number) {
    return !!this.seen[this.feud.tileAt(x, y)]
  }
  /** Somebody at this place. */
  spots({ kind, team }: Unit, x: number, y: number) {
    return this.side < 0 ? kind === VILLAGER || this.spied(this.feud.tileAt(x, y), team) : this.sees(x, y)
  }
  /** A building: the last you saw of it stays on the map. Between rivals, homes and farms are no secret. */
  shows(b: Building) {
    return this.met.has(b.id) || (this.side < 0 ? b.kind <= STORE : this.feud.sideOf(b.team) === this.side)
  }
  /** News of a team that this screen stands with. */
  ours(team: number) {
    return this.me >= 0 ? team === this.me : this.side >= 0 && this.feud.sideOf(team) === this.side
  }
}
