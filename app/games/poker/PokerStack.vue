<script setup lang="ts">
import { piles } from './look'

/** Chips as they lie on the felt: a pile for every colour. One chip is 1em wide. */
const props = defineProps<{ n: number }>()
const WIDE = 28, STEP = 6, FLAT = 6
const drawn = computed(() => {
  const all = piles(props.n), high = Math.max(0, ...all.map(({ count }) => count)) * STEP + FLAT * 2 + 2
  return { all, high, wide: all.length * WIDE + 2 }
})
</script>

<template>
  <svg class="pile" :viewBox="`-1 0 ${drawn.wide} ${drawn.high}`" :style="{ width: `${drawn.wide / WIDE}em`, height: `${drawn.high / WIDE}em` }" aria-hidden="true">
    <g v-for="(pile, x) in drawn.all" :key="x" :transform="`translate(${x * WIDE} ${drawn.high - FLAT - 1})`" stroke="#151a2e" stroke-width="1.600">
      <g v-for="i in pile.count" :key="i" :transform="`translate(${i % 2 ? 0 : 0.8} ${-i * STEP})`">
        <path :d="`M1 0v${STEP}a13 ${FLAT} 0 0 0 26 0v-${STEP}z`" :fill="pile.ink" />
        <path :d="`M4 3.500v${STEP}l4 1.500v-${STEP}zM12 6v${STEP}h4v-${STEP}zM20 5v${STEP}l4-1.500v-${STEP}z`" :fill="pile.edge" stroke="none" />
        <ellipse cx="14" cy="0" rx="13" :ry="FLAT" :fill="pile.ink" />
        <ellipse v-if="i === pile.count" cx="14" cy="0" rx="7.500" ry="3" fill="none" :stroke="pile.edge" stroke-width="1.800" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.pile {
  flex: none;
  overflow: visible;
}
</style>
