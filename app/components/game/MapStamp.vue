<script setup lang="ts">
import { floorOf, type BattleMap } from '~/games/liquidwar/maps'
import { stamp } from '~/games/liquidwar/view'

/** A Liquid War map as a small picture, drawn once it scrolls into view. */
const props = defineProps<{ map: BattleMap }>()
const canvas = ref<HTMLCanvasElement>()
let watcher: IntersectionObserver | undefined

const draw = async () => {
  const floor = await floorOf(props.map)
  if (canvas.value) stamp(canvas.value, floor)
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
