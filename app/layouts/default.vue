<script setup lang="ts">
const { onStage } = useStage()
await useCharts()
</script>

<template>
  <div class="page" :class="{ site: !onStage }">
    <AppHeader v-if="!onStage" />
    <main id="main" tabindex="-1">
      <slot />
    </main>
    <AppFooter v-if="!onStage" />
    <NightPill v-if="!onStage" />
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}
main {
  flex: 1;
  outline: none;
}
</style>
