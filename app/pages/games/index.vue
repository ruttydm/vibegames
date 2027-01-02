<script setup lang="ts">
import { artOf, GAMES as games } from '~/catalog'

usePageTheme('table')
useSiteMeta('All games', 'Every game on VibeGames with player counts and what you need to play. Free, in your browser.')
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      'name': 'All games',
      'numberOfItems': games.length,
      'itemListElement': games.map((game, i) => ({
        '@type': 'ListItem',
        'position': i + 1,
        'item': {
          '@type': 'VideoGame',
          'name': game.title,
          'description': game.description,
          'url': `${SITE}/games/${game.slug}`,
          'image': `${SITE}${artOf(game)}`
        }
      }))
    })
  }]
})
</script>

<template>
  <div class="wrap all">
    <h1>All games</h1>
    <GameFinder heading="h2" />
  </div>
</template>

<style scoped>
.all {
  padding-block: clamp(14px, 2.4vw, 32px) 80px;
}
h1 {
  margin-bottom: 22px;
  font-size: clamp(36px, 5.4vw, 72px);
}
</style>
