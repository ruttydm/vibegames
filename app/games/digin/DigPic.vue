<script setup lang="ts">
import { image } from './kit'
/** A drawing of the game at a whole number of times its size */
const props = withDefaults(defineProps<{ of: string; size?: number; max?: number }>(), { size: 2, max: 0 })
const made = computed(() => image(props.of))
/** As big as asked, unless that is higher than there is room for */
const times = computed(() => props.max ? Math.max(1, Math.min(props.size, Math.floor(props.max / Math.max(made.value.high, made.value.wide / 1.6)))) : props.size)
</script>

<template>
  <img :src="made.src" alt="" :width="made.wide * times" :height="made.high * times">
</template>
