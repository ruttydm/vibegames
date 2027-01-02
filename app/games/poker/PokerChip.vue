<script setup lang="ts">
/** One chip from above. With a name on it, it is somebody's place at the table. */
withDefaults(defineProps<{ ink?: string; edge?: string; on?: string; name?: string }>(), { ink: '#d92b1e', edge: '#fdfaf0', on: 'paper', name: undefined })
</script>

<template>
  <svg class="poker-chip" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="14.700" :fill="ink" stroke="#151a2e" stroke-width="2.400" />
    <circle cx="16" cy="16" r="11.800" fill="none" :stroke="edge" stroke-width="3.400" stroke-dasharray="5 7.357" stroke-dashoffset="2.500" />
    <circle v-if="!name" cx="16" cy="16" r="6.500" fill="none" :stroke="edge" stroke-width="2" />
    <text v-else x="16" y="21" text-anchor="middle" font-size="14" :fill="`var(--color-${on})`">{{ [...name][0]!.toUpperCase() }}</text>
  </svg>
</template>

<style scoped>
.poker-chip {
  flex: none;
  width: 1em;
  height: 1em;
}
text {
  font-family: var(--font-display);
}
</style>
