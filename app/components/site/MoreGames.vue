<script setup lang="ts">
import { GAMES, gameBySlug } from '~/catalog'

/** Five other games: a row on a laptop, and two rows of two on a phone, the ones that share a category first. */
const { slug } = defineProps<{ slug: string }>()
const mine = gameBySlug(slug)?.categories ?? []
const others = GAMES.filter(g => g.slug !== slug)
const near = others.filter(g => g.categories.some(c => mine.includes(c)))
const more = [...near, ...others.filter(g => !near.includes(g))].slice(0, 5)
</script>

<template>
  <div class="wrap">
    <h2>More games</h2>
    <div class="cards"><GameCard v-for="game in more" :key="game.slug" :game="game" /></div>
  </div>
</template>

<style scoped>
/* Five would leave one alone on a phone. */
@media (max-width: 560px) {
  .game-card:nth-child(5) {
    display: none;
  }
}
h2 {
  font-size: clamp(26px, 2.4vw, 36px);
  margin-bottom: 20px;
}
</style>
