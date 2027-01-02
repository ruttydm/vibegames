<script setup lang="ts">
withDefaults(defineProps<{
  lost: boolean
  text?: string
}>(), {
  text: 'Lost the connection. Finding your seat again…'
})
</script>

<template>
  <p v-if="lost" class="lost" role="status">{{ text }}</p>
</template>

<style scoped>
.lost {
  position: absolute;
  z-index: 9;
  inset: 0 0 auto;
  padding: 10px 16px;
  color: var(--color-ink);
  background: var(--color-sulphur);
  font-weight: 700;
  text-align: center;
}
</style>
