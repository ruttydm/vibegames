<script setup lang="ts">
import type { Figure, Option } from './figures'
import SparkTile from './SparkTile.vue'

/** The picture that goes with a question. `solution` fills the question mark in. */
const props = defineProps<{ figure: Figure; solution?: Option }>()
const text = (term: string | null) => term ?? (typeof props.solution === 'string' ? props.solution : '?')
const found = computed(() => props.solution !== undefined)

/** Cubes seen from above and in front: the back corner is at the top. */
const faces = computed(() => {
  if (props.figure.kind !== 'cubes') return { list: [], box: '' }
  const { stacks } = props.figure, W = 26, H = 15, T = 30
  const list: { d: string; fill: string }[] = []
  let left = 0, right = 0, top = 0, low = 0
  stacks.forEach((row, y) => row.forEach((tall, x) => {
    for (let z = 0; z < tall; z++) {
      const cx = (x - y) * W, cy = (x + y) * H - z * T
      list.push(
        { d: `M${cx - W} ${cy}L${cx} ${cy + H}V${cy + H - T}L${cx - W} ${cy - T}Z`, fill: '#14508c' },
        { d: `M${cx + W} ${cy}L${cx} ${cy + H}V${cy + H - T}L${cx + W} ${cy - T}Z`, fill: '#2f74b5' },
        { d: `M${cx} ${cy - H - T}L${cx + W} ${cy - T}L${cx} ${cy + H - T}L${cx - W} ${cy - T}Z`, fill: '#a5cdea' }
      )
      left = Math.min(left, cx - W)
      right = Math.max(right, cx + W)
      top = Math.min(top, cy - H - T)
      low = Math.max(low, cy + H)
    }
  }))
  return { list, box: `${left - 3} ${top - 3} ${right - left + 6} ${low - top + 6}` }
})
const net = computed(() => {
  if (props.figure.kind !== 'net') return { cols: 1, rows: 1 }
  return { cols: Math.max(...props.figure.cells.map(({ x }) => x)) + 1, rows: Math.max(...props.figure.cells.map(({ y }) => y)) + 1 }
})
</script>

<template>
  <div v-if="figure.kind === 'tiles'" class="tiles" :style="{ '--cols': figure.cols, '--rows': Math.ceil(figure.tiles.length / figure.cols) }">
    <SparkTile v-for="(tile, i) in figure.tiles" :key="i" :tile="tile ?? (typeof solution === 'object' ? solution : null)" :class="{ found: !tile && found }" />
  </div>
  <div v-else-if="figure.kind === 'net'" class="tiles net" :style="{ '--cols': net.cols, '--rows': net.rows }">
    <SparkTile v-for="({ x, y, tile }, i) in figure.cells" :key="i" :tile="tile" :style="{ gridArea: `${y + 1} / ${x + 1}` }" />
  </div>
  <p v-else-if="figure.kind === 'series'" class="series" :style="{ '--n': figure.terms.length }">
    <b v-for="(term, i) in figure.terms" :key="i" :class="{ open: term === null, found: term === null && found }">{{ text(term) }}</b>
  </p>
  <div v-else-if="figure.kind === 'sums'" class="sums">
    <p v-for="(row, i) in figure.rows" :key="i">
      <template v-for="(part, j) in row" :key="j">
        <b v-if="typeof part === 'string'" :class="{ open: part === '?', found: part === '?' && found }">{{ part === '?' ? text(null) : part }}</b>
        <SparkTile v-else :tile="part" bare />
      </template>
    </p>
  </div>
  <div v-else-if="figure.kind === 'bricks'" class="bricks">
    <p v-for="(row, i) in figure.rows" :key="i"><b v-for="(brick, j) in row" :key="j" :class="{ open: brick === null, found: brick === null && found }">{{ text(brick) }}</b></p>
  </div>
  <svg v-else-if="figure.kind === 'cubes'" class="cubes" :viewBox="faces.box" role="img" aria-label="Stacks of cubes">
    <path v-for="(face, i) in faces.list" :key="i" :d="face.d" :fill="face.fill" stroke="#151a2e" stroke-width="1.600" stroke-linejoin="round" />
  </svg>
  <p v-else class="word" :style="{ '--n': figure.text.length }">{{ figure.text }}</p>
</template>

<style scoped>
/* The figure fills the box around it: as wide as it can be without getting too tall. */
.tiles {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: clamp(5px, 1.5cqmin, 12px);
  width: min(100cqw, 100cqh * var(--cols) / var(--rows), 150px * var(--cols) + 20cqmin);
}
.net {
  gap: 0;
  width: min(100cqw, 100cqh * var(--cols) / var(--rows), 130px * var(--cols));
}
.net .tile {
  border-radius: 0;
  margin: -1px;
  width: calc(100% + 2px);
}
.found {
  background: var(--color-sulphur);
}
.series {
  display: flex;
  justify-content: center;
  gap: 1.2cqw;
  font-size: clamp(15px, 40cqw / var(--n), 68px);
}
b {
  font: 400 1em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.series b,
.bricks b {
  display: grid;
  place-items: center;
  min-width: 1.75em;
  height: 1.9em;
  padding: 0 0.16em;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
b.open {
  background: var(--color-sulphur);
}
.series .open:not(.found),
.bricks .open:not(.found) {
  border-style: dashed;
}
.sums {
  display: grid;
  justify-items: center;
  gap: min(3cqh, 20px);
  font-size: min(9.5cqw, 15cqh, 76px);
}
.sums p {
  display: flex;
  align-items: center;
  gap: 0.22em;
}
.sums .tile {
  width: 1.25em;
}
.sums .open {
  padding: 0.12em 0.3em;
  border-radius: 4px;
}
.bricks {
  display: grid;
  gap: 4px;
}
.bricks p {
  display: flex;
  justify-content: center;
  gap: 4px;
}
.bricks b {
  width: 2.9em;
  font-size: min(8cqw, 12cqh, 60px);
}
.cubes {
  width: min(100cqw, 620px);
  height: 100cqh;
  max-height: 560px;
}
.word {
  font: 400 min(98cqw / var(--n), 60cqh, 150px) / 1.1 var(--font-display);
  letter-spacing: 0.04em;
  white-space: nowrap;
}
</style>
