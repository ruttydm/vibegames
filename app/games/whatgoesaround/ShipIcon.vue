<script setup lang="ts">
import type { Ship } from './rules'

defineProps<{ of: Ship }>()
const SHAPES: Record<Ship, string> = { raider: 'M0-9L6 5L0 2.500L-6 5Z', lander: 'M0-7C4-7 6-3 6 0V6H-6V0C-6-3-4-7 0-7Z', tug: 'M-5-7L-1.500-3V0H-5V7H5V0H1.500V-3L5-7L0-5Z' }
</script>

<template>
  <svg viewBox="-9 -10 18 18" aria-hidden="true"><path :d="SHAPES[of]" fill="currentColor" /></svg>
</template>

<style scoped>
svg {
  display: inline-block;
  flex: none;
  width: 1.15em;
  height: 1.15em;
  vertical-align: -0.2em;
}
</style>
