<script setup lang="ts">
/** An open drawer: one match per place, lit for every real person who is in. */
const props = defineProps<{ size: number; people: number }>()
const places = computed(() => Math.max(props.size, props.people))
</script>

<template>
  <span class="tray" role="img" :aria-label="`${people} of ${places} places taken by people`" :style="{ '--n': places }">
    <MatchStick v-for="i in places" :key="i" :lit="i <= people" />
  </span>
</template>

<style scoped>
.tray {
  display: flex;
  justify-content: center;
  height: var(--deep, 72px);
  padding: 24px 12px 0;
  overflow: hidden;
  background: linear-gradient(#0000004d, #0000 12px), var(--color-tray);
  border: solid #fdfaf0;
  border-width: 0 5px 6px;
}
/* Few matches stand apart; many lie against each other. */
.tray :deep(.match) {
  flex: 0 1 16px;
  min-width: 0;
  width: auto;
  height: 72px;
}
.tray :deep(.match:not(.lit)) {
  opacity: 0.72;
}
</style>
