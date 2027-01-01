/** Small frame-driven tweens; the scene ticks them, UI code awaits them. */
type Live = { t: number; ms: number; fn: (k: number) => void; done: () => void }
const live = new Set<Live>()

/** Raised by tests to play whole games quickly. */
export const pace = { speed: 1 }

export const ease = {
  out: (k: number) => 1 - (1 - k) ** 3,
  inOut: (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
  back: (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  drop: (k: number) => {
    if (k < 0.55) return (k / 0.55) ** 2
    const b = (k - 0.55) / 0.45
    return 1 - Math.sin(b * Math.PI) * 0.12 * (1 - b)
  }
}

export const tween = (ms: number, fn: (k: number) => void) =>
  new Promise<void>(done => live.add({ t: 0, ms, fn, done }))

export function tick(dt: number) {
  for (const l of live) {
    l.t += dt * pace.speed
    const k = Math.min(1, l.t / l.ms)
    l.fn(k)
    if (k === 1) {
      live.delete(l)
      l.done()
    }
  }
}

export const wait = (ms: number) => tween(ms, () => {})

export function clearTweens() {
  live.clear()
}
