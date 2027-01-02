<script setup lang="ts">
import PokerChip from './PokerChip.vue'

/** A number of chips */
defineProps<{ n: number | string }>()
</script>

<template>
  <span class="chips"><PokerChip />{{ n }}<span class="sr-only"> chips</span></span>
</template>

<style scoped>
.chips {
  display: inline-flex;
  align-items: center;
  gap: 0.28em;
  font: 400 1em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
