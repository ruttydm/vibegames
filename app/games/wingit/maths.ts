/** Small sums that the whole game uses. North is -z, and a heading turns clockwise from there, as on a compass. */
export const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n))
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const smooth = (from: number, to: number, n: number) => {
  const k = clamp((n - from) / (to - from))
  return k * k * (3 - 2 * k)
}
/** An angle between -π and π */
export const turn = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2
/** Go to `to`, the same at any frame rate. `rate` is how much of the way in a second, roughly. */
export const ease = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt)
export const easeAngle = (from: number, to: number, rate: number, dt: number) => from + turn(to - from) * (1 - Math.exp(-rate * dt))

/** The same numbers for the same seed, in every browser and on the server */
export function dice(seed: number) {
  let s = (seed % 2147483646) + 1
  return (a = 0, b = 1) => {
    s = (s * 48271) % 2147483647
    return a + (b - a) * s / 2147483647
  }
}
export type Dice = ReturnType<typeof dice>
export const pick = <T>(list: readonly T[], roll: number) => list[Math.min(list.length - 1, Math.floor(roll * list.length))]!
