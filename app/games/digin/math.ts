/** Sums that come out the same in every browser: only + - * / and square roots. */

/** 64 directions, clockwise from the right. Halving angles needs nothing but a square root. */
export const TURNS = 64
export const COS: number[] = [1], SIN: number[] = [0]
{
  let c = 0, s = 1
  // From a quarter turn down to one step of 64
  for (let n = TURNS / 4; n > 1; n /= 2) [c, s] = [Math.sqrt((1 + c) / 2), Math.sqrt((1 - c) / 2)]
  for (let i = 1; i < TURNS; i++) {
    COS.push(COS[i - 1]! * c - SIN[i - 1]! * s)
    SIN.push(SIN[i - 1]! * c + COS[i - 1]! * s)
  }
}
/** The direction that points closest to (x, y) */
export function facing(x: number, y: number) {
  let best = 0, most = -Infinity
  // A coarse look first, then around the best one
  for (let i = 0; i < TURNS; i += 8) {
    const v = COS[i]! * x + SIN[i]! * y
    if (v > most) [most, best] = [v, i]
  }
  const around = best
  for (let d = -7; d < 8; d++) {
    const i = (around + d + TURNS) % TURNS, v = COS[i]! * x + SIN[i]! * y
    if (v > most) [most, best] = [v, i]
  }
  return best
}
/** How many steps lie between two directions, at most half a turn */
export const apart = (a: number, b: number) => {
  const d = Math.abs(a - b) % TURNS
  return d > TURNS / 2 ? TURNS - d : d
}
export const far = (x: number, y: number) => Math.sqrt(x * x + y * y)
export const floor = Math.floor
export const clamp = (v: number, least: number, most: number) => v < least ? least : v > most ? most : v

/** A list of small numbers as text: each value with how often it comes in a row. */
export function pack(list: ArrayLike<number>) {
  const out: string[] = []
  for (let i = 0; i < list.length;) {
    const v = list[i]!
    let n = 1
    while (i + n < list.length && list[i + n] === v) n++
    out.push(n > 1 ? `${v.toString(36)}*${n.toString(36)}` : v.toString(36))
    i += n
  }
  return out.join(' ')
}
export function unpack(text: string, into: { [i: number]: number; length: number }) {
  let i = 0
  for (const word of text.split(' ')) {
    const [v, n = '1'] = word.split('*'), value = parseInt(v!, 36)
    for (let left = parseInt(n, 36); left > 0 && i < into.length; left--) into[i++] = value
  }
}
