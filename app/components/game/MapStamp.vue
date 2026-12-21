<script setup lang="ts">
import { plate } from '~/games/liquidwar/look'
import { floorOf, type BattleMap } from '~/games/liquidwar/maps'

/** A Liquid War map as a small picture, drawn once it scrolls into view. */
const props = defineProps<{ map: BattleMap }>()
const canvas = ref<HTMLCanvasElement>()
let watcher: IntersectionObserver | undefined

const draw = async () => {
  const { map } = props
  const pixels = await plate(map, await floorOf(map)).catch(() => undefined)
  if (!pixels || !canvas.value || map !== props.map) return
  canvas.value.width = map.w
  canvas.value.height = map.h
  canvas.value.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer as ArrayBuffer), map.w, map.h), 0, 0)
}
onMounted(() => {
  watcher = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    watcher?.disconnect()
    void draw()
  }, { rootMargin: '200px' })
  watcher.observe(canvas.value!)
})
watch(() => props.map, draw)
onBeforeUnmount(() => watcher?.disconnect())
</script>

<template>
  <canvas ref="canvas" :width="map.w" :height="map.h" aria-hidden="true" />
</template>
