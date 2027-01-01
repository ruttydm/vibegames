<script setup lang="ts">
import { SHIP, SHIPS, type Crew } from './rules'
import ShipIcon from './ShipIcon.vue'

/** How many of each ship, in one line */
defineProps<{ crew: Crew; ink?: string }>()
const many = (n: number, ship: typeof SHIPS[number]) => `${n} ${n === 1 ? SHIP[ship].name.toLowerCase() : SHIP[ship].many}`
</script>

<template>
  <span class="crew">
    <span v-for="ship in SHIPS.filter(ship => crew[ship])" :key="ship" :title="many(crew[ship], ship)"><ShipIcon :of="ship" :style="{ color: ink }" /><b>{{ crew[ship] }}</b><span class="sr-only"> {{ many(crew[ship], ship).replace(/^\d+ /, '') }}</span></span>
  </span>
</template>

<style scoped>
.crew {
  display: inline-flex;
  gap: 0.7em;
  white-space: nowrap;
}
.crew > span {
  display: inline-flex;
  align-items: center;
  gap: 0.2em;
}
b {
  font-variant-numeric: tabular-nums;
}
</style>
