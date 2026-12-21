<script setup lang="ts">
const { getCategoryBySlug } = useGames()
const category = getCategoryBySlug(String(useRoute().params.slug))
if (!category) throw createError({ statusCode: 404, statusMessage: 'Category not found' })

usePageTheme('drawer')
useSiteMeta(`${category.name} games`, `Free ${category.name.toLowerCase()} games on VibeGames. Play in your browser, no download needed.`)
</script>

<template>
  <GameIndex :key="category!.slug" :category="category" />
</template>
