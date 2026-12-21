<script setup lang="ts">
import { inputs, outputs, N, type Brain } from './neural'
const props = defineProps<{ brain: Brain; signals: number[] }>()
const units = computed(() => [
  ...inputs,
  ...Array.from({ length: props.brain.hidden }, (_, i) => 'H' + (i + 1)),
  ...outputs
])
function point(i: number) {
  const k = props.brain.hidden
  if (i < N) return { x: 93, y: 10 + i * 15 }
  if (i < N + k) return { x: 151, y: (220 * (i - N + 1)) / (k + 1) }
  return { x: 207, y: 15 + (i - N - k) * 26 }
}
</script>
<template>
  <svg viewBox="0 0 300 232" aria-label="Live neural network">
    <line
      v-for="([a, b, w], i) in brain.wires"
      :key="i"
      :x1="point(a).x"
      :y1="point(a).y"
      :x2="point(b).x"
      :y2="point(b).y"
      :stroke="w > 0 ? '#64e8ca' : '#ff967c'"
      :stroke-width="Math.min(Math.abs(w), 2.6)"
      :opacity="0.18 + Math.min(0.8, Math.abs(signals[a] ?? 0))"
    />
    <g v-for="(name, i) in units" :key="i" :transform="'translate(' + point(i).x + ' ' + point(i).y + ')'">
      <circle
        :r="2 + Math.min(4, Math.abs(signals[i] ?? 0) * 4)"
        :fill="(signals[i] ?? 0) < 0 ? '#ff967c' : '#64e8ca'"
      />
      <text
        v-if="i < N || i >= N + brain.hidden"
        :x="i < N ? -9 : 9"
        y="3"
        :text-anchor="i < N ? 'end' : 'start'"
        fill="#ccdeed"
        font-size="10"
      >
        {{ name }}
      </text>
      <title>{{ name }} · {{ (signals[i] ?? 0).toFixed(2) }}</title>
    </g>
  </svg>
</template>
