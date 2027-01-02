<script setup lang="ts">
/** How far something is, from 0 to 1. What just came is red. */
defineProps<{ have: number; /** Of which this much is new */ fresh?: number }>()
</script>

<template>
  <span class="level-bar" aria-hidden="true"><i :style="{ width: `${Math.min(1, have) * 100}%` }"><i v-if="fresh" :style="{ width: `${Math.min(1, fresh / (have || 1)) * 100}%` }" /></i></span>
</template>

<style scoped>
.level-bar {
  display: block;
  height: var(--bar, 18px);
  overflow: hidden;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 99px;
}
i {
  display: flex;
  justify-content: flex-end;
  height: 100%;
  background: var(--color-sulphur);
}
i i {
  background: var(--color-match);
  transform-origin: left;
  animation: grow 0.7s cubic-bezier(0.2, 0.9, 0.3, 1) 0.2s backwards;
}
@keyframes grow {
  from {
    transform: scaleX(0);
  }
}
</style>
