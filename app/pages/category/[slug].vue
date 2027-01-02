<script setup lang="ts">
import { GAMES, categoryBySlug } from '~/catalog'
import { CATEGORY_DESCRIPTIONS, breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const route = useRoute()
const category = categoryBySlug(String(route.params.slug))
if (!category) throw createError({ statusCode: 404, statusMessage: 'Category not found' })
const games = GAMES.filter(game => game.categories.includes(category.slug))
const filtered = computed(() => Boolean(route.query.q || route.query.players))
const description = CATEGORY_DESCRIPTIONS[category.slug]

usePageTheme('drawer')
useSiteMeta(`${category.name} games`, description)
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
