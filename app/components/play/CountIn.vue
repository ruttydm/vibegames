<script setup lang="ts">
defineProps<{ count: number }>()
</script>

<template>
  <div class="veil" role="status">
    <span :key="count">{{ count || 'Go!' }}</span>
    <slot />
  </div>
</template>

<style scoped>
.veil {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: #10131f99;
  color: var(--color-stage-text);
  text-align: center;
}
span {
  font: 400 clamp(72px, 20cqw, 180px)/1 var(--font-display);
  color: var(--color-sulphur);
  animation: beat 0.8s cubic-bezier(0.2, 0.9, 0.3, 1);
}
@keyframes beat {
  from {
    transform: scale(1.5);
    opacity: 0;
  }
}
</style>
