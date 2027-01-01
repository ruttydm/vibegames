<script setup lang="ts">
import { CLANS } from '~/games/deepfurrow/room'

/** A troop as a small picture, for the buttons of Deep Furrow. */
defineProps<{ kind: number; team: number }>()
const DARK = ['#9c2a1c', '#b47d0e']
</script>

<template>
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M17 41l-2 5M31 41l2 5" stroke="#1b1210" stroke-width="4" stroke-linecap="round" />
    <path d="M24 6c9 0 15 9 15 20 0 10-6 17-15 17S9 36 9 26C9 15 15 6 24 6Z" :fill="CLANS[team]" stroke="#1b1210" stroke-width="2.5" />
    <path d="M12 31c2 7 6 10 12 10s10-3 12-10c-1 8-5 12-12 12s-11-4-12-12Z" :fill="DARK[team]" />
    <g v-if="kind === 0"><path d="M39 40 43 15" stroke="#6b4a30" stroke-width="3" stroke-linecap="round" /><path d="M39 8h9l-3 9h-4Z" fill="#dfe4ea" stroke="#1b1210" stroke-width="2" /><path d="M15 12c3-5 15-5 18 0l-9 3Z" :fill="DARK[team]" stroke="#1b1210" stroke-width="2" /></g>
    <g v-else-if="kind === 1"><path d="M8 20c5-3 9-4 16-4s12 1 16 4c1 12-4 20-16 24C12 40 7 32 8 20Z" fill="#cfd8e2" stroke="#1b1210" stroke-width="2.5" /><path d="M12 25l10-5-3 10 9-8-3 12 9-10M24 18v22" fill="none" stroke="#8f9cab" stroke-width="2" /></g>
    <g v-else-if="kind === 2"><path d="M10 20c4-3 5 2 9 0s5-3 8 0 7-2 11 1c1 4 1 8 0 11-5 3-6-2-10 0s-6 2-9 0-6 2-9-1c-1-4-1-7 0-11Z" fill="#7f9a3c" opacity=".9" /><path d="M9 7c-3-3 2-4-1-7M24 3c-3-2 2-2 0-5M39 7c3-3-2-4 1-7" fill="none" stroke="#a8c84a" stroke-width="3" stroke-linecap="round" /></g>
    <g v-else><path d="M14 9c2-6 18-6 20 0l4 3H10Z" fill="#f28ab0" stroke="#1b1210" stroke-width="2" /><path d="M34 22c5-3 11-1 13 3-1 5-7 6-11 4l-4 3Z" fill="#fff6dc" stroke="#1b1210" stroke-width="2" /></g>
    <g v-if="kind !== 1"><circle cx="18.5" cy="23" r="4.4" fill="#fff" /><circle cx="29.5" cy="23" r="4.4" fill="#fff" /><circle cx="19.5" cy="23.6" r="2.1" fill="#1b1210" /><circle cx="28.5" cy="23.6" r="2.1" fill="#1b1210" /></g>
    <g v-else><circle cx="18.5" cy="12.5" r="3.6" fill="#fff" /><circle cx="29.5" cy="12.5" r="3.6" fill="#fff" /><circle cx="19.3" cy="13" r="1.8" fill="#1b1210" /><circle cx="28.7" cy="13" r="1.8" fill="#1b1210" /></g>
    <path v-if="kind === 3" d="M19 31c3 4 7 4 10 0" fill="none" stroke="#1b1210" stroke-width="2.5" stroke-linecap="round" />
    <path v-else-if="kind !== 1" d="M19 32h10" stroke="#1b1210" stroke-width="2.5" stroke-linecap="round" />
  </svg>
</template>
