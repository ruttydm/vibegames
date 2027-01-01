<script setup lang="ts">
import { seenPosition, type RuleView } from './engine'
import { BELT, edge, hasKing, inDanger, moves, play, row, column, at, type Side } from './moves'
import { lawsOf } from './rules'
import RulePiece from './RulePiece.vue'

/** The board as this player sees it, turned to their side of the table. */
const props = defineProps<{ view: RuleView; side: Side; playing: boolean }>()
const emit = defineEmits<{ move: [from: number, to: number]; picked: [picked: boolean] }>()

const laws = computed(() => lawsOf(props.view.cards))
const bounds = computed(() => edge(laws.value))
const size = computed(() => bounds.value[1] - bounds.value[0] + 1)
/** Quarter turns, clockwise */
const quarters = computed(() => {
  const spin = props.view.cards.find(({ id }) => id === 'spin')
  return ((props.side ? 2 : 0) + (spin ? props.view.round - spin.round : 0)) % 4
})
function turn(x: number, y: number, times: number): [number, number] {
  for (let i = 0; i < times; i++) [x, y] = [7 - y, x]
  return [x, y]
}
/** In the order you read the screen */
const squares = computed(() => Array.from({ length: size.value ** 2 }, (_, i) => {
  const low = bounds.value[0], [x, y] = turn(low + i % size.value, low + Math.floor(i / size.value), (4 - quarters.value) % 4)
  return at(x, y)
}))
const place = (cell: number) => {
  const [x, y] = turn(column(cell), row(cell), quarters.value), low = bounds.value[0]
  // Not `transform`: TransitionGroup clears that after a move, and the piece would stand in the corner.
  return { translate: `${(x - low) * 100}% ${(y - low) * 100}%` }
}

const position = computed(() => seenPosition(props.view))
const picked = ref<number>()
// Two sources, not a list: news about other players must not drop the piece you hold.
watch([() => props.view.serial, () => props.playing], () => {
  picked.value = undefined
})
watch(picked, cell => emit('picked', cell !== undefined))

const dots = computed(() => {
  const from = picked.value
  if (from === undefined || !laws.value.dots) return new Map<number, string>()
  return new Map(moves(position.value, laws.value).filter(move => move.from === from).map((move) => {
    const next = play(position.value, move, laws.value)
    const risky = laws.value.warn && (!hasKing(next, props.side) || (hasKing(next, (1 - props.side) as Side) && inDanger(next, props.side, laws.value)))
    return [move.to, (props.view.cells[move.to] ? 'take' : 'go') + (risky ? ' risky' : '')]
  }))
})
const alarm = computed(() => {
  const { view } = props
  if (!laws.value.warn || laws.value.masked || view.phase !== 'move' || !inDanger(position.value, view.turn, laws.value)) return
  return view.cells.findIndex(piece => piece?.side === view.turn && piece.type === 'king')
})
defineExpose({ alarm })

function tap(cell: number) {
  if (!props.playing) return
  const piece = props.view.cells[cell], own = piece?.side === props.side
  if (picked.value === undefined) {
    if (own || piece?.side === 3) picked.value = cell
  } else if (cell === picked.value) picked.value = undefined
  else if (own) picked.value = cell
  else if (laws.value.dots && !dots.value.has(cell)) picked.value = undefined
  else emit('move', picked.value, cell)
}
const grid = ref<HTMLElement>()
function walk(event: KeyboardEvent, i: number) {
  const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -size.value, ArrowDown: size.value } as Record<string, number>)[event.key]
  if (!step) return
  event.preventDefault()
  grid.value?.querySelectorAll('button')[i + step]?.focus()
}
function name(cell: number) {
  const piece = props.view.cells[cell], spot = 'abcdefgh'[column(cell)]! + (8 - row(cell))
  const ground = laws.value.water.includes(cell) ? ', water' : laws.value.doors.includes(cell) ? ', tunnel' : ''
  return `${spot}${ground}${piece ? ', ' + ['white ', 'black ', '', 'sooty '][piece.side] + (piece.type === 'mask' ? 'masked piece' : piece.type) : ''}${dots.value.has(cell) ? ', can go here' : ''}`
}
const ground = (cell: number) => {
  const { view } = props, { happened, slip } = view
  return {
    dark: (column(cell) + row(cell)) % 2 === 1,
    water: laws.value.water.includes(cell),
    door: laws.value.doors.includes(cell),
    belt: laws.value.belt && BELT.includes(row(cell) as 3),
    coming: view.next?.cells?.includes(cell),
    last: !!happened && (happened.from === cell || happened.to === cell),
    wrong: !!slip && (slip.from === cell || slip.to === cell),
    picked: picked.value === cell,
    alarm: alarm.value === cell
  }
}
/** How often a piece left the board on one side and came back elsewhere: on the belt, through the tunnel, or as the cow */
const hops = new Map<number, number>()
const far = (a: number, b: number) => Math.max(Math.abs(column(a) - column(b)), Math.abs(row(a) - row(b)))
watch(() => props.view, ({ cells, happened }, before) => {
  const from = new Map(before.cells.flatMap((piece, cell) => piece ? [[piece.id, cell]] : []))
  cells.forEach((piece, cell) => {
    const was = piece ? from.get(piece.id) : undefined
    if (!piece || was === undefined || far(was, cell) < 2 || (happened?.from === was && far(happened.to, cell) < 2)) return
    hops.set(piece.id, (hops.get(piece.id) ?? 0) + 1)
  })
})
/** A piece that hopped gets a new key: it goes up in one place and comes down in the other, and doesn't fly over the board. */
const pieces = computed(() => props.view.cells.flatMap((piece, cell) => piece ? [{ ...piece, cell, key: `${piece.id}.${hops.get(piece.id) ?? 0}` }] : []))
</script>

<template>
  <div class="board" :class="{ playing, joined: laws.around, upright: quarters % 2 }" :style="{ '--n': size }">
    <div ref="grid" class="squares">
      <button v-for="(cell, i) in squares" :key="i" class="square" :class="ground(cell)" :aria-label="name(cell)" :aria-pressed="picked === cell" @click="tap(cell)" @keydown="walk($event, i)">
        <Icon v-if="laws.water.includes(cell)" name="mdi:waves" />
        <i v-else-if="laws.doors.includes(cell)" class="arch" />
        <Icon v-else-if="laws.belt && BELT.includes(row(cell) as 3)" name="mdi:chevron-right" :style="{ rotate: quarters * 90 + (row(cell) === BELT[1] ? 180 : 0) + 'deg' }" />
      </button>
    </div>
    <TransitionGroup tag="div" name="gone" class="pieces" :duration="260">
      <div v-for="piece in pieces" :key="piece.key" class="man" :class="{ up: picked === piece.cell }" :style="place(piece.cell)"><RulePiece :type="piece.type" :side="piece.side" /></div>
    </TransitionGroup>
    <div class="marks">
      <span v-for="[cell, kind] in dots" :key="cell" class="man" :style="place(cell)"><i :class="kind" /></span>
      <span v-if="view.happened?.bang" :key="view.happened.n" class="man" :style="place(view.happened.to)"><b class="bang" /></span>
    </div>
  </div>
</template>

<style scoped>
.board {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  container-type: inline-size;
  border: clamp(3px, 0.7cqmin, 7px) solid var(--color-ink);
  background: var(--color-ink);
  user-select: none;
  touch-action: manipulation;
}
.joined {
  border-width: clamp(5px, 1cqmin, 10px);
  border-inline: clamp(5px, 1cqmin, 10px) dashed var(--color-match);
}
.joined.upright {
  border-inline: clamp(5px, 1cqmin, 10px) solid var(--color-ink);
  border-block: clamp(5px, 1cqmin, 10px) dashed var(--color-match);
}
.squares {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template: repeat(var(--n), minmax(0, 1fr)) / repeat(var(--n), minmax(0, 1fr));
}
.square {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  background: #f4eeff;
  color: #8462c9;
  font-size: calc(58cqw / var(--n));
  cursor: default;
}
.playing .square {
  cursor: pointer;
}
.square:focus-visible {
  z-index: 1;
  outline-offset: -4px;
}
.dark {
  background: #a98ce6;
  color: #e6dbff;
}
.last {
  background: #ffe68a;
}
.last.dark {
  background: #e3bf45;
}
.water {
  background: #2f8fc4;
  color: #bfe8ff;
}
.door {
  background: #7b5f45;
}
.arch {
  width: 76%;
  height: 76%;
  background: var(--color-ink);
  border-radius: 50% 50% 0 0;
}
.coming {
  box-shadow: inset 0 0 0 clamp(3px, 1cqw, 8px) var(--color-match);
}
.picked {
  background: var(--color-sulphur);
}
.wrong {
  background: #f0897f;
}
.alarm {
  background: var(--color-match);
}
.pieces,
.marks {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.man {
  position: absolute;
  display: grid;
  place-items: center;
  width: calc(100% / var(--n));
  height: calc(100% / var(--n));
}
.pieces .man {
  transition: translate 0.28s cubic-bezier(0.3, 0, 0.2, 1);
}
.man .piece {
  width: 88%;
  height: 88%;
  transition: scale 0.2s, translate 0.15s;
}
.up {
  z-index: 1;
}
.up .piece {
  translate: 0 -7%;
  scale: 1.1;
}
.gone-enter-from .piece,
.gone-leave-to .piece {
  scale: 0;
}
.go {
  width: 30%;
  height: 30%;
  background: var(--color-ink);
  border-radius: 50%;
}
.take {
  width: 92%;
  height: 92%;
  border: clamp(4px, 1.1cqw, 9px) solid var(--color-ink);
  border-radius: 50%;
}
.go.risky {
  background: var(--color-match);
}
.take.risky {
  border-color: var(--color-match);
}
.bang {
  width: 300%;
  height: 300%;
  background: var(--color-sulphur);
  clip-path: polygon(50% 0, 60% 30%, 85% 12%, 72% 40%, 100% 50%, 72% 60%, 88% 88%, 60% 72%, 50% 100%, 40% 72%, 12% 88%, 28% 60%, 0 50%, 28% 40%, 15% 12%, 40% 30%);
  animation: bang 0.7s ease-out forwards;
}
@keyframes bang {
  from {
    scale: 0.1;
  }
  40% {
    scale: 1;
    opacity: 1;
  }
  to {
    scale: 1.05;
    opacity: 0;
  }
}
</style>
