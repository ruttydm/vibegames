<script setup lang="ts">
import { cardName, rankOf, RANKS, SUITS, suitOf } from './cards'

/** One playing card. Without a card it shows its back. */
defineProps<{ card?: number; lit?: boolean; dim?: boolean }>()
</script>

<template>
  <span v-if="card === undefined" class="card back" role="img" aria-label="Face-down card"><Icon name="mdi:anchor" /></span>
  <span v-else class="card" :class="{ red: suitOf(card) % 3, lit, dim }" role="img" :aria-label="cardName(card)">
    <b>{{ RANKS[rankOf(card)] }}</b><i>{{ SUITS[suitOf(card)] }}</i>
  </span>
</template>

<style scoped>
.card {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--card, 52px);
  aspect-ratio: 5 / 7;
  font-size: var(--card, 52px);
  background: var(--color-paper);
  color: var(--color-ink);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  animation: deal 0.35s cubic-bezier(0.2, 0.9, 0.3, 1) backwards;
  user-select: none;
}
@keyframes deal {
  from {
    transform: translateY(-40%) rotate(-12deg);
    opacity: 0;
  }
}
.card b {
  font: 400 0.52em/1 var(--font-display);
  letter-spacing: -0.06em;
}
.card i {
  font: 0.6em/0.95 Arial, 'DejaVu Sans', sans-serif;
  font-variant-emoji: text;
}
.red {
  color: #c81f14;
}
.lit {
  background: var(--color-sulphur);
}
.dim {
  opacity: 0.45;
}
.back {
  background: var(--color-match);
  color: var(--color-paper);
  box-shadow: inset 0 0 0 3px var(--color-paper), inset 0 0 0 5px var(--color-match);
}
.back .iconify {
  font-size: 0.5em;
}
</style>
