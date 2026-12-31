<script setup lang="ts">
import { fireworks } from './view'

/** A sky full of fireworks, for the real midnight. */
const canvas = ref<HTMLCanvasElement>()
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
let frame = 0
function draw(time: number) {
  frame = requestAnimationFrame(draw)
  const el = canvas.value!, { clientWidth: width, clientHeight: height } = el
  if (el.width !== width) el.width = width
  if (el.height !== height) el.height = height
  const ctx = el.getContext('2d')!
  ctx.fillStyle = '#14508c'
  ctx.fillRect(0, 0, width, height)
  fireworks(ctx, width, height, time * 1.6, still)
}
onMounted(() => {
  frame = requestAnimationFrame(draw)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template><canvas ref="canvas" aria-hidden="true" /></template>

<style scoped>
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
