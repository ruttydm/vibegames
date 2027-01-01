<script setup lang="ts">
import type { Candidate } from './engine'
import { seatLook } from './look'

/** The bell curve, laid out in matches. Everyone lights the one at their own IQ. */
const props = defineProps<{ people: Candidate[]; me?: number }>()
const LOW = 52.5, STEP = 2.5, N = 44, W = 1000 / N, FLOOR = 472
const bars = Array.from({ length: N }, (_, i) => {
  const iq = LOW + STEP * i
  return { iq, x: W * (i + 0.5), h: 34 + 300 * Math.exp(-(((iq - 100) / 15) ** 2) / 2) }
})
const spot = (iq: number) => bars[Math.min(N - 1, Math.max(0, Math.round((iq - LOW) / STEP)))]!
const flags = computed(() => {
  const placed: { id: number; name: string; iq: number; x: number; y: number; bar: number }[] = []
  for (const { id, name, iq = 100 } of [...props.people].sort((a, b) => a.iq! - b.iq!)) {
    const bar = spot(iq)
    let y = FLOOR - bar.h - 62
    // Two flags never cover each other.
    while (placed.some(flag => Math.abs(flag.x - bar.x) < 46 && Math.abs(flag.y - y) < 46)) y -= 46
    placed.push({ id, name, iq, x: bar.x, y, bar: bar.iq })
  }
  return placed
})
const lit = computed(() => new Set(flags.value.map(({ bar }) => bar)))
const top = computed(() => Math.min(40, ...flags.value.map(({ y }) => y - 30)))
</script>

<template>
  <svg class="curve" :viewBox="`0 ${top} 1000 ${520 - top}`" role="img" :aria-label="people.map(({ name, iq }) => `${name}: ${iq}`).join(', ')">
    <g v-for="({ iq, x, h }, i) in bars" :key="iq" class="bar" :style="{ animationDelay: i * 18 + 'ms' }">
      <rect :x="x - 4" :y="FLOOR - h" width="8" :height="h" fill="#eec88c" /><rect :x="x + 1" :y="FLOOR - h" width="3" :height="h" fill="#c9985a" />
      <ellipse :cx="x" :cy="FLOOR - h" rx="8" ry="11" :fill="lit.has(iq) ? '#151a2e' : '#d92b1e'" />
      <g v-if="lit.has(iq)" :transform="`translate(${x} ${FLOOR - h})`"><path class="flame" d="M0-38C11-20 14-9 9 1Q0 12-9 1C-14-10-3-18 0-38Z" fill="#ffcf21" stroke="#151a2e" stroke-width="2" /></g>
    </g>
    <path :d="`M0 ${FLOOR}H1000`" stroke="#151a2e" stroke-width="5" />
    <g class="scale"><text v-for="iq in [70, 85, 100, 115, 130, 145]" :key="iq" :x="spot(iq).x" y="508" text-anchor="middle">{{ iq }}</text></g>
    <g v-for="flag in flags" :key="flag.id" class="flag">
      <rect :x="flag.x - 20" :y="flag.y - 22" width="40" height="40" rx="4" :fill="seatLook(flag.id).ink" stroke="#151a2e" :stroke-width="flag.id === me ? 6 : 2.500" />
      <text :x="flag.x" :y="flag.y + 7" text-anchor="middle" :fill="seatLook(flag.id).on === 'ink' ? '#151a2e' : '#fdfaf0'">{{ flag.name[0]!.toUpperCase() }}</text>
    </g>
  </svg>
</template>

<style scoped>
.curve {
  display: block;
  width: 100%;
  max-height: 100%;
  overflow: visible;
}
.bar {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  animation: rise 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.15) backwards;
}
.flag {
  animation: land 0.5s 1.1s ease-out backwards;
}
.flame {
  animation: lick 0.5s ease-in-out infinite alternate;
}
.scale text {
  font: 700 26px/1 var(--font-body);
  fill: var(--color-ink);
}
.flag text {
  font: 400 24px/1 var(--font-display);
}
@keyframes rise {
  from {
    transform: scaleY(0);
  }
}
@keyframes land {
  from {
    transform: translateY(-60px);
    opacity: 0;
  }
}
@keyframes lick {
  from {
    transform: scale(0.92, 0.88) rotate(-4deg);
  }
  to {
    transform: scale(1.05, 1.08) rotate(4deg);
  }
}
</style>
