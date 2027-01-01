<script setup lang="ts">
import { draw } from './art'
import { WIDE } from './cast'
import { paint, TRACKS, walking } from './pictures'
import type { Picture } from './question'

export interface Pin { id: number; at: number; ink: string; name: string }
/** One picture: a scene, a parade, something to measure, or something to put in its place. */
const props = defineProps<{
  picture: Picture
  marks?: number[]
  count?: boolean
  /** The answer is out */
  over?: boolean
  /** Milliseconds since it came on */
  since?: number
  still?: boolean
  /** You may move it */
  open?: boolean
  pins?: Pin[]
}>()
const at = defineModel<number>()
const calm = ref(false)
const svg = ref<SVGSVGElement>()

const track = computed(() => props.picture.t === 'glass' || props.picture.t === 'bread' || props.picture.t === 'rope' ? TRACKS[props.picture.t] : undefined)
const upright = computed(() => props.picture.t === 'glass')
const art = computed(() => paint(props.picture, { at: at.value, marks: props.marks, count: props.count, over: props.over }))
const spot = (value: number) => track.value![0] + (track.value![1] - track.value![0]) * value / 100

// ---- What moves: the parade, and numbers that lie
const moving = ref('')
let frame = 0, began = 0, flash = -1
function step(now: number) {
  frame = requestAnimationFrame(step)
  if (props.still) return
  const time = (now - began) / 1000, { picture } = props
  // Without motion they appear, stand still and make room for the next ones.
  if (picture.t === 'parade') moving.value = walking(picture, calm.value ? Math.floor(time) : time).map(draw).join('')
  else if (picture.t === 'noise' && picture.on && Math.floor(time / 0.85) !== flash) {
    flash = Math.floor(time / 0.85)
    const size = 50 + Math.random() * 90
    moving.value = `<text x="${(70 + Math.random() * 180).toFixed()}" y="${(100 + Math.random() * 90).toFixed()}" text-anchor="middle" font-family="Dela Gothic One, sans-serif" font-size="${size.toFixed()}" fill="${['#d92b1e', '#14508c', '#4a1c9c', '#0f7a46'][flash % 4]}">${1 + Math.floor(Math.random() * 19)}</text>`
  }
}
watch(() => props.still, (still) => {
  if (!still) began = performance.now() - (props.since ?? 0)
}, { immediate: true })
onMounted(() => {
  calm.value = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!props.over && (props.picture.t === 'parade' || props.picture.t === 'noise')) frame = requestAnimationFrame(step)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))

// ---- Put it in its place
function drag(event: PointerEvent) {
  if (!props.open || !track.value || (event.type === 'pointermove' && !event.buttons)) return
  const { left, top, width } = svg.value!.getBoundingClientRect(), scale = WIDE / width
  const here = (upright.value ? event.clientY - top : event.clientX - left) * scale
  at.value = Math.min(100, Math.max(0, (here - track.value[0]) / (track.value[1] - track.value[0]) * 100))
  if (event.type === 'pointerdown') svg.value!.setPointerCapture(event.pointerId)
}
function nudge(event: KeyboardEvent) {
  const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key]
  if (!by || !props.open) return
  event.preventDefault()
  at.value = Math.min(100, Math.max(0, (at.value ?? 50) + by))
}
</script>

<template>
  <!-- eslint-disable vue/no-v-html -- our own drawings, without a word from a player -->
  <svg
    ref="svg" class="picture" :class="{ open }" viewBox="0 0 320 240" v-bind="track && !over ? { role: 'slider', tabindex: open ? 0 : -1, 'aria-label': 'Drag to put it in its place', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(at ?? 50) } : { 'role': 'img', 'aria-label': 'The picture' }"
    @pointerdown="drag" @pointermove="drag" @keydown="nudge"
  >
    <g v-html="art" />
    <g v-html="moving" />
    <g v-if="track" class="pins">
      <g v-for="({ id, at: value, ink, name }, i) in pins" :key="id" :transform="upright ? `translate(${i % 2 ? 222 : 98} ${spot(value)})${i % 2 ? '' : ' scale(-1 1)'}` : `translate(${spot(value)} ${picture.t === 'bread' ? 86 : 190}) rotate(${picture.t === 'bread' ? -90 : 90})`">
        <path d="M0 0L9 -6H30V6H9Z" :fill="ink" stroke="#151a2e" stroke-width="1.500" /><title>{{ name }}</title>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.picture {
  display: block;
  width: min(100cqw, 100cqh * 4 / 3);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  user-select: none;
}
.open {
  cursor: grab;
  touch-action: none;
}
.open:active {
  cursor: grabbing;
}
</style>
