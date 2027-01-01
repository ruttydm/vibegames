<script setup lang="ts">
import { cardName, rankOf, RANKS, suitOf } from '../auldlangsea/cards'
import { PIPS } from './look'

/** One playing card, as wide as --card. Null shows its back. */
defineProps<{ card: number | null; lit?: boolean; dim?: boolean }>()
</script>

<template>
  <span v-if="card === null" class="card back" role="img" aria-label="Face-down card"><i /></span>
  <span v-else :key="card" class="card" :class="{ red: suitOf(card) % 3, lit, dim }" role="img" :aria-label="cardName(card)">
    <b :class="{ ten: rankOf(card) === 8 }">{{ RANKS[rankOf(card)] }}</b>
    <svg class="small" viewBox="0 0 24 24" aria-hidden="true"><path :d="PIPS[suitOf(card)]" /></svg>
    <svg class="large" viewBox="0 0 24 24" aria-hidden="true"><path :d="PIPS[suitOf(card)]" /></svg>
  </span>
</template>

<style scoped>
.card {
  position: relative;
  display: block;
  flex: none;
  width: var(--card, 52px);
  aspect-ratio: 5 / 7;
  font-size: var(--card, 52px);
  color: var(--color-ink);
  background: var(--color-paper);
  border: max(1.5px, 0.03em) solid var(--color-ink);
  border-radius: 4px;
  overflow: hidden;
  user-select: none;
  animation: turn 0.3s ease-out backwards;
}
@keyframes turn {
  from {
    transform: scaleX(0);
  }
}
b {
  position: absolute;
  left: 0.07em;
  top: 0.07em;
  font: 400 0.46em/1 var(--font-display);
}
.ten {
  letter-spacing: -0.14em;
}
svg {
  position: absolute;
  fill: currentColor;
}
.small {
  left: 0.09em;
  top: 0.55em;
  width: 0.3em;
}
.large {
  right: 0.07em;
  bottom: 0.07em;
  width: 0.5em;
}
.red {
  color: #c81f14;
}
.lit {
  background: var(--color-sulphur);
}
.dim > * {
  opacity: 0.35;
}
.dim {
  background: #d9d8d3;
}
.back {
  padding: 0.07em;
  animation: none;
}
.back i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background:
    linear-gradient(45deg, #0000 42%, var(--color-sulphur) 42% 58%, #0000 58%) 0 0 / 0.2em 0.2em,
    var(--color-match);
}
</style>
