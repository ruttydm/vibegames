<script setup lang="ts">
import { chair } from './look'
import PokerChip from './PokerChip.vue'

/** Somebody in a list: before the game with what you can do about them, and after it with how they did. */
defineProps<{ id: number; name: string; you?: boolean; first?: boolean }>()
</script>

<template>
  <li :class="{ first }">
    <slot name="before" />
    <PokerChip class="face" :ink="chair(id).ink" :on="chair(id).on" :name="name" /><b>{{ you ? 'You' : name }}</b><slot />
  </li>
</template>

<style scoped>
li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  padding: 4px 10px 4px 8px;
  font-size: clamp(16px, 1.3cqw, 25px);
  line-height: 1.2;
  background: var(--panel);
  border: 2px solid var(--edge);
  border-radius: 8px;
}
.first {
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-color: var(--color-ink);
}
.face {
  font-size: 1.95em;
}
b {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
