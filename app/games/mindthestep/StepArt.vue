<script setup lang="ts">
import { INK, type Shape } from './art'

/** Drawings of this game outside the canvas */
defineProps<{ parts: { at: [number, number]; shapes: readonly Shape[] }[]; box: string }>()
</script>

<template>
  <svg :viewBox="box" aria-hidden="true">
    <g v-for="({ at, shapes }, i) in parts" :key="i" :transform="`translate(${at[0]} ${at[1]})`" stroke-linejoin="round" stroke-linecap="round">
      <path v-for="([d, fill, line = 4], n) in shapes" :key="n" :d="d" :fill="line < 0 ? 'none' : fill" :stroke="line < 0 ? fill : line ? INK : 'none'" :stroke-width="Math.abs(line)" />
    </g>
  </svg>
</template>
