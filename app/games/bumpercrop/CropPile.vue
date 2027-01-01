<script setup lang="ts">
import { FRUITS, rosette } from './art'
import type { Point } from './field'

/** What somebody ate this round, the last one on top: that's the one a bump takes. */
const props = defineProps<{ pile: readonly Point[] }>()
const PRIZE = rosette(17)
/** Newest first. Older ones may fall off the far end. */
const points = computed(() => props.pile.map((point, i) => ({ point, i })).reverse().slice(0, 40))
</script>

<template>
  <div class="pile" aria-hidden="true">
    <span v-for="{ point, i } in points" :key="i + point" :class="point">
      <svg viewBox="-21 -21 42 42"><path v-for="[ink, d] in point === 'rosette' ? PRIZE : FRUITS[point]" :key="ink + d" :d="d" :fill="ink" /></svg>
    </span>
  </div>
</template>

<style scoped>
.pile {
  display: flex;
  flex-direction: row-reverse;
  overflow: hidden;
  min-width: 0;
  min-height: 0;
  padding: 3px 6px;
  background: #262c44;
  border: 2px solid #3b4362;
  border-radius: 4px;
}
/* Packs them at the start, and lets the oldest slide out when there is no more room. */
.pile span:first-child {
  margin-right: auto;
}
.pile span {
  flex: none;
  width: 19px;
  height: 26px;
  animation: land 0.22s backwards;
}
.pile svg {
  display: block;
  width: 28px;
  height: 28px;
  margin: -1px -4px;
}
@keyframes land {
  from {
    transform: scale(2);
    opacity: 0;
  }
}
</style>
