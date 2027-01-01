<script setup lang="ts">
import { describe, type Mark, type Tile } from './figures'
import { PRINTS } from './look'

/** One printed tile. Without `tile` it is the question mark. */
defineProps<{ tile?: Tile | null; bare?: boolean }>()
const stripes = useId()

const star = (k: number, inner: number) => 'M' + Array.from({ length: k * 2 }, (_, i) => {
  const a = i * Math.PI / k - Math.PI / 2, q = i % 2 ? inner : 1
  return `${(Math.cos(a) * q).toFixed(3)} ${(Math.sin(a) * q).toFixed(3)}`
}).join('L') + 'Z'
/** Every sign on a field from -1 to 1 */
const PATHS: Record<string, string> = {
  circle: 'M-1 0A1 1 0 1 1 1 0A1 1 0 1 1-1 0Z',
  square: 'M-.9-.9H.9V.9H-.9Z',
  triangle: 'M0-1L1 .8H-1Z',
  star: star(5, 0.45),
  diamond: 'M0-1.05L.78 0L0 1.05L-.78 0Z',
  cross: 'M-.34-1H.34V-.34H1V.34H.34V1H-.34V.34H-1V-.34H-.34Z',
  moon: 'M.35-1A1 1 0 1 0 .35 1A1.25 1.25 0 0 1 .35-1Z',
  drop: 'M0-1.1C.3-.5.8-.1.8.35A.8.75 0 0 1-.8.35C-.8-.1-.3-.5 0-1.1Z',
  hexagon: 'M-.5-.87H.5L1 0L.5.87H-.5L-1 0Z',
  heart: 'M0 1C-.5.55-1.05.1-1.05-.4C-1.05-1.05-.25-1.1 0-.5C.25-1.1 1.05-1.05 1.05-.4C1.05.1.5.55 0 1Z'
}
const ink = (mark: Mark) => mark.c < 0 ? '#fdfaf0' : PRINTS[mark.c]!
const move = ({ x, y, r, a }: Mark) => `translate(${x} ${y})${a ? ` rotate(${a})` : ''} scale(${r})`
</script>

<template>
  <svg class="tile" :class="{ bare, open: !tile }" viewBox="0 0 100 100" role="img" :aria-label="tile ? describe(tile) : 'question mark'">
    <text v-if="!tile" x="50" y="69" text-anchor="middle">?</text>
    <template v-for="(mark, i) in tile" v-else :key="i">
      <path v-if="mark.s === 'grid'" d="M5 35H95M5 65H95M35 5V95M65 5V95" stroke="#151a2e" stroke-width="1" opacity=".4" />
      <path v-else-if="mark.s === 'bar'" :d="`M${-mark.r} 0H${mark.r}`" :transform="`translate(${mark.x} ${mark.y}) rotate(${mark.a ?? 0})`" :stroke="ink(mark)" stroke-width="7" stroke-linecap="round" />
      <g v-else-if="mark.s === 'arrow'" :transform="`translate(${mark.x} ${mark.y}) rotate(${mark.a ?? 0})`" fill="none" stroke="#151a2e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path :d="`M${-mark.r} 0H${mark.r}M${mark.r - 11}-11L${mark.r} 0L${mark.r - 11} 11`" /></g>
      <rect v-else-if="mark.s === 'rect'" :x="mark.x - mark.r" :y="mark.y - mark.h!" :width="mark.r * 2" :height="mark.h! * 2" :fill="mark.f === 3 ? 'none' : ink(mark)" stroke="#151a2e" stroke-width="2" :stroke-dasharray="mark.f === 3 ? '5 5' : undefined" />
      <g v-else :transform="move(mark)" stroke-linejoin="round">
        <template v-if="mark.f === 2">
          <clipPath :id="stripes + i"><path :d="PATHS[mark.s]" /></clipPath>
          <path d="M-1.100-.8H1.100M-1.100-.4H1.100M-1.100 0H1.100M-1.100.4H1.100M-1.100.8H1.100" :clip-path="`url(#${stripes + i})`" :stroke="ink(mark)" stroke-width=".2" />
          <path :d="PATHS[mark.s]" fill="none" :stroke="ink(mark)" :stroke-width="3 / mark.r" />
        </template>
        <path v-else-if="mark.f === 1" :d="PATHS[mark.s]" fill="none" :stroke="ink(mark)" :stroke-width="6 / mark.r" transform="scale(.94)" />
        <path v-else :d="PATHS[mark.s]" :fill="ink(mark)" stroke="#151a2e" :stroke-width="2.500 / mark.r" />
      </g>
    </template>
  </svg>
</template>

<style scoped>
.tile {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  overflow: hidden;
}
.bare {
  background: none;
  border: 0;
}
.open {
  border-style: dashed;
  background: var(--color-sulphur);
}
text {
  font: 400 52px/1 var(--font-display);
  fill: var(--color-ink);
}
</style>
