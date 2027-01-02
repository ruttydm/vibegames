<script setup lang="ts">
import type { Crumb } from '~/guides/render'

defineProps<{ items: Crumb[] }>()
</script>

<template>
  <nav class="crumbs" aria-label="Breadcrumb">
    <ol>
      <li v-for="(item, index) in items" :key="item.name">
        <span v-if="index > 0" class="sep" aria-hidden="true">/</span>
        <NuxtLink v-if="item.to" :to="item.to" class="link">{{ item.name }}</NuxtLink>
        <span v-else aria-current="page">{{ item.name }}</span>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.crumbs {
  margin-bottom: 14px;
}
ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font: 600 16px/1.3 var(--font-label);
}
li {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.sep {
  opacity: 0.65;
}
</style>
