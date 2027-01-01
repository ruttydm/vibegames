<script setup lang="ts">
import { ART, PIANO, TRUCK_ART } from './art'

/** One piece of junk as a picture in the page */
const props = defineProps<{ of: keyof typeof ART | 'truck' | 'piano' }>()
const wide = computed(() => props.of === 'truck' || props.of === 'piano')
const inks = computed(() => props.of === 'truck' ? TRUCK_ART : props.of === 'piano' ? PIANO : ART[props.of as keyof typeof ART])
</script>

<template>
  <svg :viewBox="wide ? '-106 -68 212 136' : of === 'balloon' ? '-54 -54 108 146' : '-54 -54 108 108'" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
    <template v-for="(ink, i) in inks" :key="i">
      <path v-if="ink.line" :d="ink.d" fill="none" :stroke="ink.line" :stroke-width="ink.w" />
      <path v-if="ink.fill" :d="ink.d" :fill="ink.fill" />
    </template>
  </svg>
</template>
