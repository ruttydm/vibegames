<script setup lang="ts">
import { GAMES, categoryBySlug } from '~/catalog'
import GuideCrumbs from '~/components/guide/GuideCrumbs.vue'
import { CATEGORY_DESCRIPTIONS, breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const route = useRoute()
const category = categoryBySlug(String(route.params.slug))
if (!category) throw createError({ statusCode: 404, statusMessage: 'Category not found' })
const games = GAMES.filter(game => game.categories.includes(category.slug))
const filtered = computed(() => Object.keys(route.query).length > 0)
const description = CATEGORY_DESCRIPTIONS[category.slug]
const crumbs = [
  { name: 'Home', to: '/' },
  { name: 'All games', to: '/games' },
  { name: `${category.name} games` }
]

usePageTheme('table')
useSiteMeta(`${category.name} games`, description)
useHead(() => ({
  meta: filtered.value ? [{ name: 'robots', content: 'noindex, follow' }] : [],
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        itemListJsonLd(`${category.name} games`, games),
        breadcrumbJsonLd(crumbs, `/category/${category.slug}`)
      ]
    })
  }]
}))
</script>

<template>
  <div :key="category!.slug" class="wrap all">
    <GuideCrumbs :items="crumbs" />
    <h1>{{ category!.name }} games</h1>
    <p class="lead">{{ description }}</p>
    <GameFinder :kind="category!.slug" heading="h2" />
  </div>
</template>

<style scoped>
.all {
  padding-block: clamp(14px, 2.4vw, 32px) 80px;
}
h1 {
  margin-bottom: 10px;
  font-size: clamp(36px, 5.4vw, 72px);
}
.lead {
  max-width: 60ch;
  margin-bottom: 24px;
  font-size: 20px;
}
</style>
