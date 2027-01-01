/**
 * The inside of a machine, as both the rules and the pictures know it.
 * `x` runs from the curved hull (0) to the sawn side (WIDE); blue's screen shows it mirrored, so both hatches face each other.
 */
export const RATE = 30
export const WIDE = 16
/** Just past the sawn side: in the last fight this is the edge of the screen. */
export const HATCH_X = 16.75
export const DECKS = [0, 3.6, 7.2] as const
export const LADDER = 7.4
/** Trapdoors: press down to drop one deck. */
export const TRAPS: Record<number, number> = { 1: 13, 2: 5 }

/** Shells, then the other things a potato can carry */
export const FRY = 0, MASH = 1, TOTS = 2, COAL = 3, STARCH = 4
export type Shell = 0 | 1 | 2
export type Thing = 0 | 1 | 2 | 3 | 4

export type StationId = 'rack0' | 'rack1' | 'rack2' | 'cannon' | 'boiler' | 'coal' | 'shield' | 'pad' | 'whistle' | 'hatch'
export interface Station { id: StationId; deck: number; x: number; reach: number }
const at = (id: StationId, deck: number, x: number, reach = 1) => ({ id, deck, x, reach })
export const STATIONS: Record<StationId, Station> = {
  coal: at('coal', 0, 1.7), boiler: at('boiler', 0, 4.5, 1.15), pad: at('pad', 0, 11.4, 1.2),
  rack0: at('rack0', 1, 1.3, .8), rack1: at('rack1', 1, 2.9, .8), rack2: at('rack2', 1, 4.5, .8), cannon: at('cannon', 1, 10.4, 1.25), hatch: at('hatch', 1, 15, 1.1),
  shield: at('shield', 2, 2.5, 1.1), whistle: at('whistle', 2, 12.2, 1.1)
}
export const ALL = Object.values(STATIONS)
export const RACKS = ['rack0', 'rack1', 'rack2'] as const

/** How long a shot takes, in ticks: first the wind-up that only the TV shows, then the flight */
export const SHELLS = [
  { wind: 52, flight: 36, harm: 2 },
  { wind: 46, flight: 104, harm: 3 },
  { wind: 46, flight: 84, harm: 1 }
] as const
/** What stops each shell */
export const ANSWER: [StationId, StationId, StationId] = ['shield', 'pad', 'whistle']

export const PARTS = ['double', 'springs', 'magnet', 'pressure', 'belt', 'sprinkler'] as const
export type Part = typeof PARTS[number]
/** What lies on the workbench after the first and the second duel */
export const BENCH: [Part[], Part[]] = [['double', 'springs', 'magnet'], ['pressure', 'belt', 'sprinkler']]

/** Keys, as bits of one number */
export const LEFT = 1, RIGHT = 2, UP = 4, DOWN = 8, USE = 16, JUMP = 32, THROW = 64, PAUSE = 128

export interface Body {
  x: number
  y: number
  vx: number
  vy: number
  /** 1 toward the sawn side */
  face: 1 | -1
  ground: boolean
  ladder: boolean
  /** Ticks on the floor after a knock */
  stun: number
  /** Falls through this deck */
  through: number
}
export const newBody = (x = 8.8, deck = 1): Body => ({ x, y: DECKS[deck]!, vx: 0, vy: 0, face: 1, ground: true, ladder: false, stun: 0, through: -1 })
export const deckOf = (y: number) => y >= DECKS[2] - .3 ? 2 : y >= DECKS[1] - .3 ? 1 : 0

const SPEED = 7.4, CLIMB = 6.2, LEAP = 9.4, PULL = 27, MOST = WIDE - .7
/** One tick of running, climbing and falling. The browser runs it too, ahead of the server, so your potato answers at once. */
export function move(b: Body, keys: number, fresh: number, slow: (x: number, deck: number) => boolean) {
  const dt = 1 / RATE
  if (b.stun > 0) {
    b.stun--
    keys = fresh = 0
  }
  const side = (keys & RIGHT ? 1 : 0) - (keys & LEFT ? 1 : 0), climb = (keys & UP ? 1 : 0) - (keys & DOWN ? 1 : 0), deck = deckOf(b.y)
  if (b.ladder) {
    const before = b.y
    b.y += climb * CLIMB * dt
    b.vx = b.vy = 0
    if (side) b.face = side as 1 | -1
    for (const floor of DECKS) {
      // Hold a direction on the ladder and you step off at the next deck.
      const passed = (before < floor && b.y >= floor) || (before > floor && b.y <= floor)
      if ((passed && (side || floor === DECKS[2] || floor === DECKS[0])) || (!climb && side && Math.abs(b.y - floor) < .8)) {
        b.y = floor
        b.ladder = false
        b.ground = true
        return
      }
    }
    b.y = Math.max(DECKS[0], Math.min(DECKS[2], b.y))
    if (fresh & JUMP) {
      b.ladder = false
      b.ground = false
      b.vy = 4
      b.vx = side * SPEED
    }
    return
  }
  const pace = SPEED * (b.ground && slow(b.x, deck) ? .45 : 1), want = side * pace, grip = b.ground ? 1.9 : 1
  b.vx = b.vx < want ? Math.min(want, b.vx + grip) : Math.max(want, b.vx - grip)
  if (side) b.face = side as 1 | -1
  b.x = Math.max(.7, Math.min(MOST, b.x + b.vx * dt))
  if (Math.abs(b.x - LADDER) < .75 && ((climb > 0 && b.y < DECKS[2] - .05) || (climb < 0 && b.ground && b.y > .05)) && b.vy <= 3) {
    b.ladder = true
    b.ground = false
    b.x = LADDER
    b.y += climb * .12
    return
  }
  if (b.ground) {
    if (fresh & JUMP) {
      b.vy = LEAP
      b.ground = false
    } else if (climb < 0 && deck > 0 && Math.abs(b.x - TRAPS[deck]!) < .95) {
      b.ground = false
      b.through = deck
      b.vy = -3
    } else return
  }
  const before = b.y
  b.vy = Math.max(-15, b.vy - PULL * dt)
  b.y += b.vy * dt
  for (let i = 2; i >= 0; i--) {
    const floor = DECKS[i]!
    if (i !== b.through && b.vy <= 0 && before >= floor - .001 && b.y <= floor) {
      b.y = floor
      b.vy = 0
      b.ground = true
      b.through = -1
      return
    }
  }
  // A low ceiling above every deck
  const top = DECKS[deckOf(before)]! + 3.3
  if (b.vy > 0 && b.y > top) b.vy = 0
}
