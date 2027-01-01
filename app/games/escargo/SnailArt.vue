<script setup lang="ts">
import { SHELLS } from './look'

/** A snail from above, looking up, about 90 high around 0,0. */
defineProps<{ ink: number }>()
</script>

<template>
  <g stroke="#151a2e" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-7-26L-14-43M7-26L14-43" fill="none" stroke-width="9" /><path d="M-7-26L-14-43M7-26L14-43" fill="none" stroke="#f0d3a8" stroke-width="4" />
    <path d="M0 46C-9 38-16 24-16 4C-16-16-13-34 0-34S16-16 16 4C16 24 9 38 0 46Z" fill="#f0d3a8" stroke-width="4" />
    <circle cx="0" cy="8" r="25" :fill="SHELLS[ink]" stroke-width="4" />
    <path v-if="ink === 0" d="M0 9Q4 4 8 10Q9 20-2 20Q-14 18-13 5Q-10-9 6-8Q17-5 18 6" fill="none" stroke-width="4" />
    <g v-else-if="ink === 1" fill="none"><circle cx="0" cy="8" r="14.500" stroke="#fdfaf0" stroke-width="5" /><circle cx="0" cy="8" r="4" fill="#fdfaf0" stroke="none" /></g>
    <g v-else-if="ink === 2" fill="#151a2e" stroke="none"><circle cx="0" cy="8" r="5" /><circle cx="-11" cy="-1" r="4" /><circle cx="11" cy="-1" r="4" /><circle cx="-11" cy="17" r="4" /><circle cx="11" cy="17" r="4" /></g>
    <path v-else d="M0-9L5 2L17 3L8 11L11 23L0 16L-11 23L-8 11L-17 3L-5 2Z" fill="#fdfaf0" stroke="none" />
    <g fill="#fdfaf0" stroke-width="3"><circle cx="-14" cy="-44" r="7" /><circle cx="14" cy="-44" r="7" /></g>
    <g fill="#151a2e" stroke="none"><circle cx="-13" cy="-46" r="3" /><circle cx="13" cy="-46" r="3" /></g>
  </g>
</template>
