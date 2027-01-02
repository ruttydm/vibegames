<script setup lang="ts">
import { cardName, rankOf, RANKS, suitOf } from '../auldlangsea/cards'
import { COURT, PIPS } from './look'

/** One playing card, as wide as --card. Null shows its back. */
defineProps<{ card: number | null; lit?: boolean; dim?: boolean }>()
</script>

<template>
  <span v-if="card === null" class="card back" role="img" aria-label="Face-down card"><i /></span>
  <span v-else :key="card" class="card" :class="{ red: suitOf(card) % 3, lit, dim }" role="img" :aria-label="cardName(card)">
    <b>{{ RANKS[rankOf(card)] }}</b>
    <svg class="small" viewBox="0 0 24 24" aria-hidden="true"><path :d="PIPS[suitOf(card)]" /></svg>
    <svg v-if="COURT[rankOf(card)]" class="large court" viewBox="0 0 24 24" aria-hidden="true">
      <path :d="COURT[rankOf(card)]" fill="#ffcf21" stroke="#151a2e" stroke-width="1.500" stroke-linejoin="round" /><path d="M3.500 17.500h17v4h-17z" stroke="#151a2e" stroke-width="1.500" stroke-linejoin="round" />
    </svg>
    <svg v-else class="large" viewBox="0 0 24 24" aria-hidden="true"><path :d="PIPS[suitOf(card)]" /></svg>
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
  border-radius: 0.12em;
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
  left: 0.05em;
  top: 0.05em;
  width: 0.88em;
  font: 800 0.58em/0.9 var(--font-label);
  letter-spacing: -0.03em;
  text-align: left;
  text-indent: 0.06em;
}
svg {
  position: absolute;
  fill: currentColor;
}
.small {
  left: 0.08em;
  top: 0.6em;
  width: 0.27em;
}
.large {
  right: 0.07em;
  bottom: 0.08em;
  width: 0.55em;
}
.red {
  color: #c81f14;
}
/* Part of the hand: a yellow edge, so the card itself stays easy to read */
.lit {
  outline: max(2.5px, 0.065em) solid var(--color-sulphur);
}
.dim {
  background: #b9b7b2;
}
.dim > * {
  opacity: 0.45;
}
.back {
  padding: 0.07em;
  animation: none;
}
.back i {
  display: block;
  height: 100%;
  border-radius: 0.06em;
  background:
    conic-gradient(from 45deg at 50% 50%, #0000 25%, #a91d12 0 50%, #0000 0 75%, #a91d12 0) 0 0 / 0.2em 0.2em,
    var(--color-match);
}
</style>
