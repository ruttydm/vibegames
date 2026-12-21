<script setup lang="ts">
import { organism } from './art'
import type { DNA } from './genome'
const props = defineProps<{ dna: DNA }>()
const canvas = ref<HTMLCanvasElement>()
watchEffect(() => {
  const c = canvas.value?.getContext('2d')
  if (!c) return
  c.clearRect(0, 0, 150, 150)
  c.save()
  c.translate(75, 75)
  const scale = 66 / Math.max(34, ...props.dna.cells.map((p) => Math.hypot(p.x, p.y) + p.size + 5))
  c.scale(scale, scale)
  organism(c, props.dna, 0)
  c.restore()
})
</script>
<template>
  <canvas ref="canvas" width="150" height="150" style="width: 68px" :aria-label="dna.name" />
</template>
