<script setup lang="ts">
import { GAMES as games } from '~/catalog'
import { breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const route = useRoute()
const filtered = computed(() => Object.keys(route.query).length > 0)

usePageTheme('table')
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
