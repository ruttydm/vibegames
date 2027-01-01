<script setup lang="ts">
import type { Rarity } from '~/utils/finds'

defineProps<{ kind: Rarity }>()
</script>

<template>
  <span class="kind" :class="kind">{{ kind[0]!.toUpperCase() + kind.slice(1) }}</span>
</template>

<style scoped>
.kind {
  display: inline-block;
  padding: 4px 8px 3px;
  font: 700 16px/1 var(--font-label);
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.uncommon {
  background: var(--color-tray);
}
.rare {
  color: var(--color-paper);
  background: var(--color-match);
}
</style>
