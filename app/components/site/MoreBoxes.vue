<script setup lang="ts">
import { gamePath } from '~/composables/useGames'

/** Four other games, the ones that share a category first. */
const { slug } = defineProps<{ slug: string }>()
const { getAllGames, getGameBySlug } = useGames()
const mine = getGameBySlug(slug)?.categories ?? []
const others = getAllGames().filter(g => g.slug !== slug)
const near = others.filter(g => g.categories.some(c => mine.includes(c)))
const more = [...near, ...others.filter(g => !near.includes(g))].slice(0, 4)
</script>

<template>
  <div class="wrap">
    <h2>More boxes</h2>
    <div class="more">
      <MatchBox v-for="(game, i) in more" :key="gamePath(game)" :game="game" heading="h3" :style="{ '--i': i }" />
    </div>
  </div>
</template>

<style scoped>
h2 {
  font-size: clamp(26px, 2.4vw, 36px);
  margin-bottom: 20px;
}
.more {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 28px clamp(18px, 2.2vw, 32px);
}
@media (max-width: 1100px) {
  .more {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 600px) {
  .more {
    grid-template-columns: 1fr;
  }
}
</style>
