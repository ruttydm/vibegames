<script lang="ts">
const seal = 'M' + Array.from({ length: 24 }, (_, i) => {
  const r = i % 2 ? 19.8 : 22.8, turn = i / 12 * Math.PI
  return `${(24 + r * Math.sin(turn)).toFixed(1)} ${(24 - r * Math.cos(turn)).toFixed(1)}`
}).join('L') + 'Z'
</script>

<script setup lang="ts">
/** What players think of a game, as the seal on a box that won a prize. Without an answer from the server there is no seal. */
const { slug } = defineProps<{ slug: string }>()
const { data: charts } = useCharts()
const chart = computed(() => charts.value.games[slug])
</script>

<template>
  <span v-if="charts.liked.length" class="stars">
    <svg viewBox="0 0 48 48" aria-hidden="true"><path :d="seal" /></svg>
    <span v-if="chart?.stars" class="score"><Icon name="mdi:star" /><b>{{ chart.stars.toFixed(1) }}</b><span class="sr-only"> of 5 stars, {{ chart.ratings }} {{ chart.ratings === 1 ? 'rating' : 'ratings' }}</span></span>
    <b v-else class="new">New</b>
  </span>
</template>

<style scoped>
.stars {
  position: relative;
  display: grid;
  place-items: center;
  width: 3.4em;
  aspect-ratio: 1;
  color: var(--color-ink);
  transform: rotate(9deg);
}
.stars > * {
  grid-area: 1 / 1;
}
svg {
  width: 100%;
  height: 100%;
}
path {
  fill: var(--color-sulphur);
  stroke: var(--color-ink);
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.score {
  display: grid;
  justify-items: center;
}
.iconify {
  font-size: 0.9em;
  margin-bottom: -0.1em;
}
b {
  font: 400 1em/1 var(--font-display);
}
.new {
  font-size: 0.86em;
}
</style>
