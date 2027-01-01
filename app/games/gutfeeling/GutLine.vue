<script setup lang="ts">
import { seatLook } from '~/games/brightspark/look'
import type { Guest, Result } from './engine'
import { comma } from './question'

/** Every guess on one line, and where the truth is. */
const props = defineProps<{ people: Guest[]; result: Result; plain?: boolean; digits?: boolean }>()
const line = computed(() => {
  const { picks, answer } = props.result, values = [...Object.values(picks), answer], low = Math.min(...values), high = Math.max(...values)
  // One wild guess must not push all the others together.
  const wild = high > 40 && high / Math.max(1, low) > 12, turn = (value: number) => wild ? Math.log(Math.max(0.5, value)) : value
  const from = turn(low), size = turn(high) - from
  const sorted = props.people.filter(({ id }) => picks[id] !== undefined).map(person => ({ ...person, pick: picks[person.id]! })).sort((a, b) => a.pick - b.pick)
  // A full room stands in order, side by side, or the names pile up to the ceiling.
  const full = sorted.length > 5, below = sorted.filter(({ pick }) => pick < answer).length
  const at = (value: number, place: number) => full ? 8 + 84 * place / sorted.length : size ? 12 + 76 * (turn(value) - from) / size : 50
  const rows: number[] = []
  const guests = sorted.map((person, i) => ({ ...person, at: at(person.pick, i < below ? i : i + 1) })).map((person) => {
    let row = rows.findIndex(last => person.at - last > 11)
    if (row < 0) row = rows.length
    rows[row] = person.at
    return { ...person, row }
  })
  return { guests, truth: at(answer, below), rows: Math.max(1, rows.length) }
})
const show = (value: number) => props.digits ? value.toFixed(2) : props.plain ? String(value) : value > 999999 ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value) : comma(Math.round(value))
</script>

<template>
  <div class="line" :style="{ '--rows': line.rows }">
    <span v-for="{ id, name, pick, at, row } in line.guests" :key="id" class="guest" :class="{ near: result.closest.includes(id) }" :style="{ left: at + '%', bottom: `calc(0.8em + ${row} * 3.15em)` }">
      <i :data-on="seatLook(id).on" :style="{ background: seatLook(id).ink }" :title="name">{{ name.slice(0, 2) }}<span class="sr-only">{{ name.slice(2) }}</span></i><b>{{ show(pick) }}</b>
    </span>
    <span class="truth" :style="{ left: line.truth + '%' }"><b>{{ show(result.answer) }}</b></span>
  </div>
</template>

<style scoped>
.line {
  position: relative;
  width: 100%;
  height: calc(var(--rows) * 3.15em + 3.4em);
  font-size: clamp(13px, 1.15cqw, 22px);
}
.line::after {
  content: '';
  position: absolute;
  inset: auto 0 2.1em;
  height: 4px;
  background: var(--color-ink);
}
.guest {
  position: absolute;
  margin-bottom: 1.9em;
  display: grid;
  justify-items: center;
  translate: -50% 0;
  font-weight: 700;
  line-height: 1.1;
  animation: fall 0.5s cubic-bezier(0.3, 0.1, 0.4, 1.3) backwards;
}
.guest i {
  display: grid;
  place-items: center;
  min-width: 2em;
  height: 1.7em;
  padding: 0 0.3em;
  font: 400 1em/1 var(--font-display);
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.near i {
  box-shadow: 0 0 0 3px var(--color-sulphur);
}
.truth {
  position: absolute;
  bottom: 0;
  z-index: 1;
  translate: -50% 0;
  animation: fall 0.5s 0.7s ease-out backwards;
}
.truth::before {
  content: '';
  display: block;
  width: 4px;
  height: 1.5em;
  margin: 0 auto;
  background: var(--color-match);
}
.truth b {
  display: block;
  padding: 0.2em 0.5em;
  font: 400 1.05em/1.1 var(--font-display);
  color: var(--color-paper);
  background: var(--color-match);
  border-radius: 4px;
  white-space: nowrap;
}
@keyframes fall {
  from {
    transform: translateY(-40px);
    opacity: 0;
  }
}
</style>
