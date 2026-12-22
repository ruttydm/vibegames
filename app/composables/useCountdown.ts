/** Whole seconds until a moment on this device's clock. */
export function useCountdown(until: Ref<number>) {
  const now = ref(0)
  let timer: ReturnType<typeof setInterval>
  const tick = () => {
    now.value = Date.now()
  }
  onMounted(() => {
    tick()
    timer = setInterval(tick, 250)
  })
  onBeforeUnmount(() => clearInterval(timer))
  watch(until, tick)
  return computed(() => Math.max(0, Math.ceil((until.value - now.value) / 1000)))
}
