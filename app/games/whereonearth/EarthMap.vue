<script setup lang="ts">
import { Atlas, type Box, type Scene } from './map'
import type { World } from './world'

/** Where the map should look: a box, around a few countries, or at all of it */
export interface Aim { key: string | number; box?: Box; near?: number[]; with?: [number, number][]; air?: number; lon?: number; large?: boolean }
const props = defineProps<{
  world: World
  scene: Scene
  aim: Aim
  /** What the panels cover */
  pad: { top: number; right: number; bottom: number; left: number }
  /** A tap means something now. */
  open?: boolean
  /** Turns slowly by itself */
  drift?: boolean
  /** For whoever asked for less movement */
  still?: boolean
  label: string
}>()
const emit = defineEmits<{ pick: [at: { shape?: number; lon: number; lat: number }] }>()
const canvas = ref<HTMLCanvasElement>()
let atlas: Atlas | undefined, frame = 0, dirty = true, last = 0, count = 0, watcher: ResizeObserver | undefined
/** With keys you aim with the middle of the map. */
const aiming = ref(false)
let moved = false

function look(seconds?: number) {
  if (!atlas?.w) return
  const { box, near, lon, large, air } = props.aim
  atlas.fly(near?.length ? atlas.near(near, props.aim.with, air) : box ? atlas.frame(box) : atlas.whole(lon, large), seconds)
  dirty = true
}
function size() {
  const { clientWidth: w, clientHeight: h } = canvas.value!, density = Math.min(2, devicePixelRatio || 1)
  if (!w || !h) return
  const first = !atlas!.w
  canvas.value!.width = Math.round(w * density)
  canvas.value!.height = Math.round(h * density)
  canvas.value!.getContext('2d')!.setTransform(density, 0, 0, density, 0, 0)
  atlas!.size(w, h, density, props.pad)
  look(first ? 0.01 : 0.3)
}
function loop(now: number) {
  frame = requestAnimationFrame(loop)
  const since = Math.min(100, now - last)
  last = now
  if (!atlas?.w) return
  if (props.drift && !props.still && !touches.size) atlas.drift(since * 0.0022)
  // A map that only pulses a little doesn't need every frame.
  if (!dirty && !props.drift && !atlas.flying && (!atlas.lively || count++ % 3)) return
  dirty = false
  atlas.draw(now)
}
onMounted(() => {
  atlas = new Atlas(canvas.value!.getContext('2d')!, props.world)
  atlas.still = props.still
  atlas.show(props.scene)
  watcher = new ResizeObserver(size)
  watcher.observe(canvas.value!)
  size()
  void document.fonts?.ready.then(() => dirty = true)
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  watcher?.disconnect()
})
watch(() => props.scene, (scene) => {
  atlas?.show({ ...scene, cross: aiming.value && props.open })
  dirty = true
})
watch([aiming, () => props.open], () => {
  if (atlas) atlas.scene = { ...atlas.scene, cross: aiming.value && props.open }
  dirty = true
})
watch(() => props.aim.key, () => {
  moved = false
  look()
})
watch(() => props.pad, (pad) => {
  if (!atlas?.w) return
  const { top, right, bottom, left } = atlas.pad
  if (Math.abs(top - pad.top) + Math.abs(right - pad.right) + Math.abs(bottom - pad.bottom) + Math.abs(left - pad.left) < 3) return
  atlas.size(atlas.w, atlas.h, Math.min(2, devicePixelRatio || 1), pad)
  // Whoever is looking around keeps their place.
  if (!moved) look()
  dirty = true
})
watch(() => props.still, value => atlas && (atlas.still = value))

// ---- Fingers, mouse and keys
const touches = new Map<number, { x: number; y: number }>()
let far = 0, pinched = false
const at = (event: PointerEvent | WheelEvent) => {
  const { left, top } = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - left, y: event.clientY - top }
}
function down(event: PointerEvent) {
  if (event.button) return
  canvas.value!.setPointerCapture(event.pointerId)
  touches.set(event.pointerId, at(event))
  if (touches.size === 1) [far, pinched] = [0, false]
  else pinched = true
  aiming.value = false
}
function move(event: PointerEvent) {
  const was = touches.get(event.pointerId), now = at(event)
  if (!was || !atlas) return
  if (touches.size === 1) {
    far += Math.hypot(now.x - was.x, now.y - was.y)
    if (far < 7 && !pinched) return
    atlas.drag(now.x - was.x, now.y - was.y)
  } else {
    const other = [...touches].find(([id]) => id !== event.pointerId)![1]
    atlas.zoom(Math.max(20, Math.hypot(now.x - other.x, now.y - other.y)) / Math.max(20, Math.hypot(was.x - other.x, was.y - other.y)), other.x, other.y)
  }
  touches.set(event.pointerId, now)
  dirty = moved = true
}
function up(event: PointerEvent) {
  const was = touches.get(event.pointerId)
  touches.delete(event.pointerId)
  if (!was || !atlas || pinched || far >= 7 || event.type !== 'pointerup' || !props.open) return
  const { x, y } = at(event)
  emit('pick', atlas.pick(x, y))
}
function wheel(event: WheelEvent) {
  const { x, y } = at(event)
  atlas?.zoom(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0018)), x, y)
  dirty = moved = true
}
function zoom(factor: number) {
  atlas?.zoom(factor)
  dirty = moved = true
}
function home() {
  atlas?.fly(atlas.whole(atlas.cam.lon))
  moved = true
}
const STEPS: Record<string, [number, number]> = { arrowleft: [1, 0], arrowright: [-1, 0], arrowup: [0, 1], arrowdown: [0, -1] }
/** True when it was for the map. Enter takes what is in the middle, once for each move. */
let aimed = false
function press(key: string) {
  if (!atlas) return false
  const step = STEPS[key]
  if (step) {
    const by = Math.min(atlas.w, atlas.h) * 0.07
    atlas.drag(step[0] * by, step[1] * by)
    aiming.value = aimed = true
  } else if (key === '+' || key === '=') zoom(1.35)
  else if (key === '-') zoom(1 / 1.35)
  else if (key === 'enter' && aiming.value && aimed && props.open) {
    const { x, y } = atlas.middle
    aimed = false
    emit('pick', atlas.pick(x, y))
  } else return false
  dirty = moved = true
  return true
}
defineExpose({ press })
</script>

<template>
  <div class="map">
    <canvas ref="canvas" role="img" :aria-label="label" :class="{ open }" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @wheel.prevent="wheel" />
    <div class="tools" :style="{ top: `${pad.top + 8}px` }">
      <button aria-label="Closer" @click="zoom(1.6)"><Icon name="mdi:plus" /></button>
      <button aria-label="Further away" @click="zoom(1 / 1.6)"><Icon name="mdi:minus" /></button>
      <button aria-label="The whole world" @click="home"><Icon name="mdi:earth" /></button>
    </div>
  </div>
</template>

<style scoped>
.map {
  position: absolute;
  inset: 0;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
}
canvas.open {
  cursor: crosshair;
}
.tools {
  position: absolute;
  left: 10px;
  display: grid;
  gap: 5px;
}
.tools button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 24px;
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.tools button:active {
  background: var(--color-sulphur);
}
</style>
