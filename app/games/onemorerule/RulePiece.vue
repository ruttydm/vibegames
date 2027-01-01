<script setup lang="ts">
import type { Seen } from './engine'

/** One piece, in flat ink: paper or ink, or grey with soot. */
defineProps<{ type: Seen['type']; side: Seen['side'] }>()
const BODY: Partial<Record<Seen['type'], string>> = {
  pawn: 'M20 7a6.300 6.300 0 0 1 3.800 11.300L26.500 30H13.500L16.200 18.300A6.300 6.300 0 0 1 20 7Z',
  rook: 'M10 8h5v4h2.600V8h4.800v4H25V8h5v8.500l-3.500 3V30h-13V19.500L10 16.500Z',
  bishop: 'M20 3.500a2.800 2.800 0 0 1 2 4.700C26.500 12 29 16 27.800 20.500 27 23.500 25 25 25 25l1.300 5H13.700L15 25s-2-1.500-2.800-4.500C11 16 13.500 12 18 8.200a2.800 2.800 0 0 1 2-4.700Z',
  knight: 'M12.500 30C12.500 23 17.500 21.500 17.500 17.500 15.500 18 14 20 11.500 20.500L8 16.500 15 8.500 15.500 4.500 19.500 7C27 8 30.500 17 28.500 30Z',
  queen: 'M7 9.500 13 17l1.500-11L20 15l5.500-9L27 17l6-7.500L29 30H11Z',
  king: 'M18.300 3h3.400v3.300H25v3.400h-3.300v3.600c6.800-2.300 11.300 1.700 10.300 7.700-.5 3.500-3.500 6-3.500 9H11.500c0-3-3-5.500-3.500-9-1-6 3.500-10 10.300-7.700V9.700H15V6.300h3.300Z',
  bomb: 'M20 9.500a10.500 10.500 0 1 1-.1 0Z',
  cannon: 'M5.500 17.500 29 5.500l4.500 8.500L24 19.500a8.500 8.500 0 1 1-15.500 5Z',
  archer: 'M14.500 5a5 5 0 0 1 3.300 8.800C22 16 23 21 23 30H8.500c0-8 .5-13.500 3.200-16.200A5 5 0 0 1 14.500 5Z',
  mask: 'M10 30V17a10 11 0 0 1 20 0V30Z',
  cow: 'M12 10 6 7l2 6-3 2 4 3 2.500-.5L13 27q1 5 7 5t7-5l1.500-9.500L31 18l4-3-3-2 2-6-6 3Z'
}
</script>

<template>
  <svg viewBox="2.500 1.500 35 36" class="piece" :class="['white', 'black', 'nobody', 'sooty'][side]" aria-hidden="true">
    <g stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <rect v-if="type !== 'cow'" class="body" x="8" y="30" width="24" height="6" rx="1.500" />
      <path class="body" :d="BODY[type]" />
      <g class="line">
        <path v-if="type === 'bishop'" d="M20 12.500v8M16.500 16.200h7" />
        <path v-else-if="type === 'knight'" d="M18.200 11.800h.1M24 12c2 3 2.500 7 2.200 12" />
        <path v-else-if="type === 'queen'" d="M12.500 25h15" />
        <path v-else-if="type === 'king'" d="M13 25.500h14" />
        <path v-else-if="type === 'rook'" d="M14.500 20h11" />
        <path v-else-if="type === 'cannon'" d="M17 17.500v13M10.500 24h13" />
        <template v-else-if="type === 'bomb'"><path d="M14 18q1-3 4-4" /></template>
        <template v-else-if="type === 'mask'"><path class="hole" d="M12.500 16q3.500-2.500 7 1-1 4-4 3.500-2.500-.5-3-4.500ZM27.500 16q-3.500-2.500-7 1 1 4 4 3.500 2.500-.5 3-4.500Z" /></template>
        <path v-else-if="type === 'cow'" d="M16 16h.1M24 16h.1M14.500 24q5.500-3 11 0M17.500 28h.1M22.500 28h.1" />
      </g>
      <template v-if="type === 'archer'">
        <path class="bow" d="M26 7q9 10 0 21" /><path class="string" d="M26 7v21M19 17.500h14" />
      </template>
      <template v-if="type === 'bomb'">
        <path class="bow" d="M22 9.500q1-5 6-5" /><circle class="spark" cx="30" cy="5" r="3" />
      </template>
    </g>
  </svg>
</template>

<style scoped>
.piece {
  --fill: var(--color-paper);
  --edge: var(--color-ink);
  display: block;
  width: 100%;
  height: 100%;
}
.black {
  --fill: var(--color-ink);
  --edge: var(--color-paper);
}
.sooty {
  --fill: #6d6878;
  --edge: #2a2833;
}
.nobody {
  --fill: #c97f4a;
}
.body {
  fill: var(--fill);
  stroke: var(--color-ink);
}
.black .body {
  stroke: var(--color-paper);
  stroke-width: 1.400;
}
.line {
  fill: none;
  stroke: var(--edge);
}
.hole {
  fill: var(--edge);
}
.bow,
.string {
  fill: none;
  stroke: var(--color-ink);
}
.black :is(.bow, .string) {
  stroke: var(--color-ink);
}
.string {
  stroke-width: 1.400;
}
.spark {
  fill: var(--color-match);
  stroke: none;
}
</style>
