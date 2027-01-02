<script setup lang="ts">
import { playersOf, timeOf, type Game } from '~/catalog'

/** The facts of a game next to each other, as on the side of its box: how many, how long, and what players think. */
const { game } = defineProps<{ game: Game }>()
const { data: charts } = useCharts()
const chart = computed(() => charts.value.games[game.slug])
/** "15–30 min" as a number with its unit under it */
const split = (text: string) => text.split(' ') as [string, string]
const [count, players] = game.world ? ['∞', 'at once'] : split(playersOf(game))
const [time, unit] = game.minutes ? split(timeOf(game)) : ['∞', 'no end']
</script>

<template>
  <dl class="game-facts" data-on="sheet">
    <div>
      <dt><Icon :name="game.minPlayers > 1 ? 'mdi:account-multiple' : 'mdi:account'" /><span class="sr-only">Players</span></dt>
      <dd>{{ count }}<small>{{ players }}</small></dd>
    </div>
    <div>
      <dt><Icon name="mdi:clock-outline" /><span class="sr-only">Time</span></dt>
      <dd>{{ time }}<small>{{ unit }}</small></dd>
    </div>
    <div v-if="charts.liked.length">
      <dt><Icon name="mdi:star" /><span class="sr-only">Stars</span></dt>
      <dd v-if="chart?.stars">{{ chart.stars.toFixed(1) }}<small>{{ chart.ratings }} {{ chart.ratings === 1 ? 'rating' : 'ratings' }}</small></dd>
      <dd v-else>New<small>no ratings yet</small></dd>
    </div>
  </dl>
</template>

<style scoped>
.game-facts {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  width: fit-content;
  min-width: min(100%, 360px);
  color: var(--on);
  background: var(--sheet);
  border: 2px solid var(--line);
  border-radius: 12px;
}
.game-facts > div {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 14px 11px;
  text-align: center;
}
.game-facts > div + div {
  border-left: 2px solid var(--line);
}
dt {
  font-size: 24px;
  line-height: 1;
}
dd {
  font: 400 23px/1.25 var(--font-display);
  white-space: nowrap;
}
small {
  display: block;
  font: 600 16px/1.2 var(--font-label);
}
</style>
