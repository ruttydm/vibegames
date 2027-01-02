<script setup lang="ts">
import { categoryBySlug } from '~/catalog'

const category = categoryBySlug(String(useRoute().params.slug))
if (!category) throw createError({ statusCode: 404, statusMessage: 'Category not found' })

usePageTheme('table')
useSiteMeta(`${category.name} games`, `Free ${category.name.toLowerCase()} games on VibeGames. Play in your browser, no download needed.`)
</script>

<template>
  <div :key="category!.slug" class="wrap all">
    <h1>{{ category!.name }} games</h1>
    <GameFinder :kind="category!.slug" heading="h2" />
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
