<script setup lang="ts">
import { breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const route = useRoute()
const { getCategoryBySlug, getGamesByCategory } = useGames()
const category = getCategoryBySlug(String(route.params.slug))
if (!category) throw createError({ statusCode: 404, statusMessage: 'Category not found' })
const games = getGamesByCategory(category.slug)
const filtered = computed(() => Boolean(route.query.q || route.query.players))

usePageTheme('drawer')
useSiteMeta(
  `${category.name} games`,
  category.description ?? `Free ${category.name.toLowerCase()} games on VibeGames. Play in your browser, no download needed.`
)
useHead(() => ({
  meta: filtered.value ? [{ name: 'robots', content: 'noindex, follow' }] : [],
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        itemListJsonLd(`${category.name} games`, games),
        breadcrumbJsonLd([
          { name: 'Home', to: '/' },
          { name: 'All games', to: '/games' },
          { name: `${category.name} games` }
        ], `/category/${category.slug}`)
      ]
    })
  }]
}))
</script>

<template>
  <GameIndex :key="category!.slug" :category="category" />
</template>
