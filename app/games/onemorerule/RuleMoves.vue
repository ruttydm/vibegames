<script setup lang="ts">
import { at, column, reach, row, type Laws, type Piece, type Type } from './moves'
import RulePiece from './RulePiece.vue'

/** How a piece moves, on a scrap of board: dots to go to, crosses to take. Worked out by the real rules. */
const props = defineProps<{ type: Type; laws: Laws }>()
const SCENES: Partial<Record<Type, [side: 0 | 1, x: number, y: number][]>> = {
  pawn: [[1, 2, 2], [1, 4, 2]], cannon: [[0, 3, 2], [1, 3, 1]], archer: [[1, 5, 3], [1, 1, 1]]
}
const scene = computed(() => {
  const cells: (Piece | null)[] = Array.from({ length: 64 }, () => null)
  const others = props.type === 'pawn' && props.laws.crooked ? [[1, 3, 2]] as const : SCENES[props.laws.like[props.type]] ?? []
  others.forEach(([side, x, y], i) => {
    cells[at(x, y)] = { id: i + 1, side, type: 'pawn' }
  })
  cells[at(3, 3)] = { id: 0, side: 0, type: props.type }
  const goes = reach({ cells, turn: 0, round: 0, last: [-1, -1] }, at(3, 3), { ...props.laws, big: true, around: false, water: [], doors: [] })
  const spot = (cell: number) => ({ x: (column(cell) - 1) * 40, y: (row(cell) - 1) * 40 })
  const near = (cell: number) => column(cell) > 0 && column(cell) < 6 && row(cell) > 0 && row(cell) < 6
  return {
    pieces: cells.flatMap((piece, cell) => piece ? [{ ...piece, ...spot(cell) }] : []),
    goes: goes.filter(near).map(cell => ({ ...spot(cell), take: !!cells[cell] }))
  }
})
</script>

<template>
  <figure>
    <svg viewBox="0 0 200 200" role="img" :aria-label="`How a ${type} moves`">
      <rect v-for="i in 25" :key="i" :x="(i - 1) % 5 * 40" :y="Math.floor((i - 1) / 5) * 40" width="40" height="40" :fill="i % 2 ? '#f4eeff' : '#a98ce6'" />
      <RulePiece v-for="piece in scene.pieces" :key="piece.id" :type="piece.type" :side="piece.side" :x="piece.x + 2" :y="piece.y + 2" width="36" height="36" />
      <template v-for="(go, i) in scene.goes" :key="i">
        <path v-if="go.take" :d="`M${go.x + 9} ${go.y + 9}l22 22m0-22l-22 22`" stroke="#d92b1e" stroke-width="5" />
        <circle v-else :cx="go.x + 20" :cy="go.y + 20" r="6.500" fill="#151a2e" />
      </template>
    </svg>
    <figcaption>{{ type }}</figcaption>
  </figure>
</template>

<style scoped>
figure > svg {
  display: block;
  width: 100%;
  border: 2px solid var(--color-ink);
}
figcaption {
  margin-top: 2px;
  font: 600 16px/1.3 var(--font-label);
  text-align: center;
}
figcaption::first-letter {
  text-transform: uppercase;
}
</style>
