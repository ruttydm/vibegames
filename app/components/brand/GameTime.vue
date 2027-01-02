<script setup lang="ts">
import { timeOf, type Game } from '~/catalog'

/** How long a game takes: a clock that is as full as the game is long, where all the way round is an hour. */
const props = defineProps<{ game: Pick<Game, 'minutes'> }>()
const slice = computed(() => {
  const { minutes } = props.game
  if (!minutes) return
  const turn = Math.min(minutes[1], 59.9) / 60 * 2 * Math.PI
  return `M12 12V4A8 8 0 ${turn > Math.PI ? 1 : 0} 1 ${(12 + 8 * Math.sin(turn)).toFixed(2)} ${(12 - 8 * Math.cos(turn)).toFixed(2)}Z`
})
</script>

<template>
  <span class="time">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.800" class="face" />
      <path v-if="slice" :d="slice" class="slice" />
      <path v-else d="M12 12c-1.600-2.200-2.800-3-4-3a3 3 0 0 0 0 6c1.200 0 2.400-.8 4-3s2.800-3 4-3a3 3 0 0 1 0 6c-1.200 0-2.400-.8-4-3Z" class="loop" />
    </svg>
    {{ timeOf(game) }}
  </span>
</template>

<style scoped>
.time {
  display: inline-flex;
  align-items: center;
  gap: 0.32em;
  padding: 0.1em 0.6em 0.1em 0.1em;
  font: 700 1em/1 var(--font-label);
  white-space: nowrap;
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 99px;
}
svg {
  flex: none;
  width: 1.6em;
  height: 1.6em;
}
.face {
  fill: none;
  stroke: var(--color-ink);
  stroke-width: 2.2;
}
.slice {
  fill: var(--color-match);
}
.loop {
  fill: none;
  stroke: var(--color-match);
  stroke-width: 2.2;
}
</style>
