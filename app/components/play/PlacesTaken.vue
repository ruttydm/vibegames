<script setup lang="ts">
/** The places of a match: one person for each, filled in for everybody who is there. */
const props = defineProps<{ size: number; people: number }>()
const places = computed(() => Math.max(props.size, props.people))
</script>

<template>
  <span class="places" role="img" :aria-label="`${people} of ${places} places taken by people`"><Icon v-for="i in places" :key="i" :name="i <= people ? 'mdi:account' : 'mdi:account-outline'" :class="{ in: i <= people }" /></span>
</template>

<style scoped>
.places {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  font-size: 30px;
  color: var(--color-stage-dim);
}
.in {
  color: var(--color-sulphur);
}
</style>
