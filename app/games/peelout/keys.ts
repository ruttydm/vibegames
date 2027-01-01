/** What a player sends, and how fast the clock runs. The server needs nothing more. */

/** Beats a second from the server, and ticks of the game in each of them */
export const RATE = 30, SUBS = 2, FPS = RATE * SUBS, DT = 1 / FPS
/** So many directions fit in an order. 0 is standing still, 1 is +x and they turn toward +z. */
export const TURNS = 64
/** Bits above the direction */
export const JUMP = 128, GRAB = 256, ROLL = 512, PAUSE = 1024, KEYS = JUMP | GRAB | ROLL | PAUSE
/** An order: from which tick it counts, and the keys that are down. */
export type Order = [at: number, keys: number]
