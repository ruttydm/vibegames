<script setup lang="ts">
import { GAMES as games } from '~/catalog'
import { breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const route = useRoute()
const filtered = computed(() => Boolean(route.query.q || route.query.players))

usePageTheme('drawer')
useSiteMeta('All games', `All ${games.length} free browser games on VibeGames with player counts and what you need to play. No account, no download.`)
useHead(() => ({
  meta: filtered.value ? [{ name: 'robots', content: 'noindex, follow' }] : [],
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        itemListJsonLd('All games', games),
        breadcrumbJsonLd([{ name: 'Home', to: '/' }, { name: 'All games' }], '/games')
      ]
    })
  }]
}))
</script>

<template>
  <GameIndex />
</template>
