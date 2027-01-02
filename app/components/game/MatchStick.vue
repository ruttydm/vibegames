<script setup lang="ts">
withDefaults(defineProps<{ color?: string; lit?: boolean }>(), { color: 'var(--color-match)', lit: false })
</script>

<template>
  <svg class="match" :class="{ lit }" viewBox="0 0 16 72" aria-hidden="true" :style="{ '--head': color }">
    <path v-if="lit" class="flame" d="M8-26C17-13 20-4 15 7Q8 16 1 7C-4-3 5-10 8-26Z" fill="#ffcf21" stroke="#151a2e" stroke-width="1.500" />
    <path v-if="lit" class="flame" d="M8-9C13-2 13 4 11 8Q8 12 5 8C2 4 6-1 8-9Z" fill="#fdfaf0" />
    <path d="M5 12h6v60H5z" fill="#eec88c" /><path d="M9 12h2v60H9z" fill="#c9985a" />
    <path d="M8 1C13 1 15 6 15 10.500C15 16 12 20 8 20S1 16 1 10.500C1 6 3 1 8 1Z" fill="var(--head)" />
    <path d="M4.500 9Q4.500 5.500 7 4.500" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".8" />
  </svg>
</template>

<style scoped>
.match {
  height: 100%;
  overflow: visible;
  flex: none;
}
.flame {
  transform-origin: 8px 12px;
  animation: burn 0.9s ease-in-out infinite alternate;
}
.flame + .flame {
  animation-duration: 0.6s;
}
@keyframes burn {
  from {
    transform: scale(0.94, 0.9) rotate(-4deg);
  }
  to {
    transform: scale(1.05, 1.08) rotate(4deg);
  }
}
</style>
