/** Three-second count-in shared by in-step battle games. */
export function useCountIn(sounds: { beep: string; go: string; each?: boolean } = { beep: 'countdown.beep', go: 'countdown.go', each: true }) {
  const { playSfx } = useAudio()
  const count = ref(3)
  let timer: ReturnType<typeof setInterval> | undefined

  function cancel() {
    clearInterval(timer)
    timer = undefined
  }
  function run(done: () => void, skip = false) {
    cancel()
    if (skip) return done()
    count.value = 3
    playSfx(sounds.beep)
    timer = setInterval(() => {
      if (--count.value > 0) {
        if (sounds.each !== false) playSfx(sounds.beep)
        return
      }
      cancel()
      playSfx(sounds.go)
      done()
    }, 1000)
  }
  onBeforeUnmount(cancel)
  return { count, run, cancel }
}

/** Fixed-rate animation-frame driver shared by in-step battle games. */
export function useStepLoop(
  rate: number,
  draw: (now: number, step: (online: boolean, advance: (now: number, ticks: number) => void, tick: () => void, mult?: number) => void, leftover: () => number) => void
) {
  let raf = 0, last = 0, due = 0
  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
  }
  function start() {
    stop()
    last = performance.now()
    due = 0
    raf = requestAnimationFrame(loop)
  }
  function loop(now: number) {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    draw(now, (online, advance, tick, mult = 1) => {
      if (online) advance(now, dt * rate * mult)
      else for (due += dt * rate * mult; due >= 1; due--) tick()
    }, () => due)
  }
  onBeforeUnmount(stop)
  return { start, stop }
}
