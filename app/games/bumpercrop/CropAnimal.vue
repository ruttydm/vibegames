<script setup lang="ts">
import { animal, INK } from './art'

/** One of the animals, as round as on the field. */
const props = defineProps<{ look: string }>()
const shapes = computed(() => animal(props.look).shapes)
</script>

<template>
  <svg viewBox="-43 -43 86 86" aria-hidden="true">
    <path v-for="[, d] in shapes" :key="'o' + d" :d="d" fill="none" :stroke="INK" stroke-width="5" stroke-linejoin="round" />
    <path v-for="[ink, d] in shapes" :key="d" :d="d" :fill="ink" />
  </svg>
</template>
