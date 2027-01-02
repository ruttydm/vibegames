<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <div class="choice" role="group" :aria-label="label">
    <slot />
  </div>
</template>

<style scoped>
.choice {
  display: flex;
  gap: 8px;
  width: 100%;
  margin-bottom: 4px;
}
.choice :deep(button) {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 48px;
  padding: 4px 8px;
  font-weight: 700;
  line-height: 1.15;
  border: 2px solid var(--on, var(--color-ink));
  border-radius: 4px;
}
.choice :deep([aria-pressed='true']) {
  color: var(--color-ink);
  background: var(--color-sulphur);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}
.choice :deep(:disabled) {
  opacity: 0.45;
}
</style>
