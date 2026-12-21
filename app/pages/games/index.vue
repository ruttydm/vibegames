<script setup lang="ts">
const games = useGames().getAllGames()

usePageTheme('drawer')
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
          'url': `https://vibegames.io/games/${game.slug}`,
          'image': `https://vibegames.io${game.thumbnail}`
        }
      }))
    })
  }]
})
</script>

<template>
  <GameIndex />
</template>
