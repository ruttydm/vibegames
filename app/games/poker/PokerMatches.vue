<script setup lang="ts">
/** A number of matches */
defineProps<{ n: number | string }>()
</script>

<template>
  <span class="matches"><svg viewBox="0 0 10 24" aria-hidden="true"><path d="M3.500 7h3v17h-3z" fill="#eec88c" stroke="#151a2e" stroke-width="1" /><ellipse cx="5" cy="5" rx="3.600" ry="4.500" fill="#d92b1e" stroke="#151a2e" stroke-width="1" /></svg>{{ n }}<span class="sr-only"> matches</span></span>
</template>

<style scoped>
.matches {
  display: inline-flex;
  align-items: center;
  gap: 0.22em;
  font: 400 1em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
svg {
  height: 1.15em;
  rotate: 18deg;
}
</style>
