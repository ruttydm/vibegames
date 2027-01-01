<script setup lang="ts">
import type { Candidate } from './engine'
import { seatLook } from './look'

/** Small name tiles: who chose this answer, and who struck a match on it. */
defineProps<{ people: Candidate[]; struck?: number[] }>()
</script>

<template>
  <span class="seats">
    <span v-for="{ id, name } in people" :key="id" :title="name" :data-on="seatLook(id).on" :style="{ background: seatLook(id).ink }">
      {{ name[0]!.toUpperCase() }}<span class="sr-only">{{ name.slice(1) }}</span><Icon v-if="struck?.includes(id)" name="mdi:fire" aria-label="struck a match" />
    </span>
  </span>
</template>

<style scoped>
.seats {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}
.seats > span {
  position: relative;
  display: grid;
  place-items: center;
  width: 1.55em;
  height: 1.55em;
  font: 400 clamp(13px, 1.35cqw, 22px)/1 var(--font-display);
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  animation: drop 0.3s ease-out backwards;
}
.iconify {
  position: absolute;
  top: -0.7em;
  right: -0.5em;
  font-size: 1.2em;
  color: var(--color-match);
}
@keyframes drop {
  from {
    transform: translateY(-14px);
    opacity: 0;
  }
}
</style>
