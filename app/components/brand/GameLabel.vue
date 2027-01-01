<script lang="ts">
import type { Game } from '~/types/game'
import { gamePictures } from '~/composables/useGames'

/** One box at a time shows its pictures without a pointer on it. */
let quiet: (() => void) | undefined
</script>

<script setup lang="ts">
/**
 * The printed picture on a box. While somebody points at the box or reaches it with the keyboard, pictures of the game while it is
 * being played take its place, one after the other. Nothing loads before that.
 * `drifts`: on a phone, where nobody can point, the box that rests in the middle of the screen shows them once.
 */
const props = defineProps<{ game: Game; drifts?: boolean }>()
/** Long enough to pass by without a picture, and to look at each one */
const WAIT = 260, REST = 1000, EACH = 1500
const root = ref<HTMLElement>()
const shown = ref<string>()
/** The one before stays under it until the new one is there. */
const before = ref<string>()
let timer: ReturnType<typeof setTimeout> | undefined
let turn = 0

function stop() {
  clearTimeout(timer)
  turn++
  shown.value = before.value = undefined
  if (quiet === stop) quiet = undefined
}
function begin(wait: number, once = false) {
  stop()
  const mine = turn, pictures = gamePictures(props.game), still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const load = async (n: number) => {
    const image = new Image()
    image.src = pictures[n % pictures.length]!
    await image.decode()
    return image.src
  }
  async function show(n: number, ready: Promise<string>) {
    // Offline or not there: then it stays the label, or the picture that was there.
    const picture = await ready.catch(() => undefined)
    if (mine !== turn || !picture) return
    before.value = shown.value
    shown.value = picture
    if (still) return
    const last = once && n + 1 === pictures.length, next = last ? undefined : load(n + 1)
    next?.catch(() => undefined)
    timer = setTimeout(() => next ? void show(n + 1, next) : stop(), EACH)
  }
  timer = setTimeout(() => void show(0, load(0)), wait)
}

onMounted(() => {
  const box = root.value!.closest<HTMLElement>('a') ?? root.value!.parentElement!
  let pointed = false, focused = false
  const look = () => {
    if (!pointed && !focused) stop()
    else if (!shown.value) begin(WAIT)
  }
  const on = {
    pointerenter: (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      pointed = true
      look()
    },
    pointerleave: () => {
      if (!pointed) return
      pointed = false
      look()
    },
    focusin: (event: FocusEvent) => {
      focused = (event.target as HTMLElement).matches(':focus-visible')
      if (focused) look()
    },
    focusout: () => {
      if (!focused) return
      focused = false
      look()
    }
  }
  for (const [name, act] of Object.entries(on)) box.addEventListener(name, act as EventListener)

  const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  const middle = props.drifts && !saves && matchMedia('(hover: none) and (prefers-reduced-motion: no-preference)').matches
    ? new IntersectionObserver(([entry]) => {
      if (entry!.isIntersecting) {
        quiet?.()
        begin(REST, true)
        quiet = stop
      } else if (quiet === stop) stop()
    }, { rootMargin: '-48% 0px -48% 0px' })
    : undefined
  middle?.observe(root.value!)
  onBeforeUnmount(() => {
    middle?.disconnect()
    for (const [name, act] of Object.entries(on)) box.removeEventListener(name, act as EventListener)
    stop()
  })
})
</script>

<template>
  <span ref="root" class="game-label">
    <img :src="game.thumbnail" alt="" width="320" height="180">
    <Transition name="play">
      <span v-if="shown" class="play">
        <img v-if="before" :src="before" alt="">
        <img :key="shown" :src="shown" alt="" class="now">
      </span>
    </Transition>
  </span>
</template>

<style scoped>
.game-label {
  position: relative;
  display: block;
  overflow: hidden;
  aspect-ratio: 16 / 9;
}
img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.play,
.play img {
  position: absolute;
  inset: 0;
}
.now {
  animation: come 0.3s;
}
.play-enter-active,
.play-leave-active {
  transition: opacity 0.25s;
}
.play-enter-from,
.play-leave-to {
  opacity: 0;
}
@keyframes come {
  from {
    opacity: 0;
  }
}
</style>
