<script setup lang="ts">
/** The office from above, as a drawing. You build in it, post your guards, squash bugs and look for footprints. In court it shows what really happened. */
import { beside, DEEP, DOOR, fits, pair, pieceFor, planOf, roomOf, shapeOf, spot, turned, WIDE, without, type Floor, type Room, type Spot } from './floor'
import { CELL } from './heist'
import { FEATURE, type Feature } from './rules'
import { TEAM } from './view/inks'

const props = defineProps<{
  floor: Pick<Floor, 'bugs'> & { rooms: Pick<Room, 'cells'>[]; guards?: Floor['guards'] }
  side: 0 | 1
  /** What you hold, to put down */
  hand?: Feature
  /** Pick a room up again */
  moving?: Feature
  /** Footprints in the dark */
  prints?: [number, number][]
  /** Somebody's walk, and how much of it to show, from 0 to 1 */
  trail?: [number, number][]
  part?: number
  /** Your own, and you may change it now */
  live?: boolean
  picked?: Feature
}>()
const emit = defineEmits<{ place: [x: number, y: number, turns: number]; pick: [feature: Feature | undefined]; squash: [cell: number]; post: [guard: number, end: number, cell: number]; found: [print: number]; why: [reason: string | undefined] }>()

const U = 10, WIDTH = WIDE * U, HEIGHT = DEEP * U
const full = computed(() => props.floor as Floor)
const plan = computed(() => planOf(full.value))
const named = computed(() => props.floor.rooms.filter((room): room is Room => 'feature' in room))

/** Lines where you can't walk; a doorway leaves a gap. */
const walls = computed(() => {
  let path = ''
  const { owner, open, doorways } = plan.value, line = (ax: number, ay: number, bx: number, by: number) => (path += `M${ax} ${ay}L${bx} ${by}`)
  for (let cell = 0; cell < WIDE * DEEP; cell++) for (const next of beside(cell)) {
    if (next < cell || (owner[cell] === -1 && owner[next] === -1)) continue
    const edge = pair(cell, next), [x, y] = spot(next), down = next === cell + 1
    if (open.has(edge) && !doorways.has(edge)) continue
    const [ax, ay, bx, by] = down ? [x * U, y * U, x * U, y * U + U] : [x * U, y * U, x * U + U, y * U]
    if (!doorways.has(edge)) line(ax, ay, bx, by)
    else if (down) {
      line(ax, ay, bx, ay + 2.6)
      line(ax, ay + 7.4, bx, by)
    } else {
      line(ax, ay, ax + 2.6, by)
      line(ax + 7.4, ay, bx, by)
    }
  }
  return path
})
/** Where a room's name goes: the cell with the most of its own around it */
const heart = ({ cells }: Pick<Room, 'cells'>) => spot([...cells].sort((a, b) => beside(b).filter(cell => cells.includes(cell)).length - beside(a).filter(cell => cells.includes(cell)).length)[0]!)

// ---- A piece in your hand
const turns = ref(0)
const ghost = ref<{ x: number; y: number }>()
const held = computed(() => props.hand ?? props.moving)
const base = computed(() => props.moving ? without(full.value, props.moving) : full.value)
const shape = computed<readonly Spot[] | undefined>(() => props.hand ? pieceFor(full.value, props.hand) : props.moving ? shapeOf(roomOf(full.value, props.moving)!) : undefined)
const turnedShape = computed(() => shape.value && turned(shape.value, turns.value))
const result = computed(() => {
  if (!held.value || !shape.value || !ghost.value) return
  const { x, y } = ghost.value
  return props.hand ? fits(base.value, props.hand, x, y, turns.value) : fits(base.value, held.value, x, y, turns.value, shape.value, false)
})
const good = computed(() => typeof result.value === 'object')
watch(result, now => emit('why', typeof now === 'string' ? now : undefined))
watch(held, (now) => {
  turns.value = 0
  ghost.value = now ? { x: 2, y: 1 } : undefined
  emit('why', undefined)
})
const piece = computed(() => (turnedShape.value && ghost.value ? turnedShape.value.map(([x, y]) => [x + ghost.value!.x, y + ghost.value!.y] as const) : []))
function inside(x: number, y: number) {
  const all = turnedShape.value!, wide = Math.max(...all.map(([x]) => x)), deep = Math.max(...all.map(([, y]) => y))
  ghost.value = { x: Math.min(WIDE - 1 - wide, Math.max(0, x)), y: Math.min(DEEP - 1 - deep, Math.max(0, y)) }
}
function turn() {
  if (!held.value) return
  turns.value = (turns.value + 1) % 4
  inside(ghost.value!.x, ghost.value!.y)
}
function put() {
  if (good.value) emit('place', ghost.value!.x, ghost.value!.y, turns.value)
}

// ---- Mouse and finger
const svg = ref<SVGSVGElement>()
const torch = ref<[number, number]>([WIDTH / 2, HEIGHT / 2])
const drag = ref<{ guard: number; end: number; cell: number }>()
function at(event: PointerEvent): [number, number] {
  // The plan is smaller than its box on a low screen.
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.value!.getScreenCTM()!.inverse())
  return [x, y]
}
const cellAt = ([x, y]: [number, number]) => x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT ? undefined : Math.floor(y / U) * WIDE + Math.floor(x / U)
function aim(point: [number, number]) {
  const all = turnedShape.value!, wide = Math.max(...all.map(([x]) => x)) + 1, deep = Math.max(...all.map(([, y]) => y)) + 1
  inside(Math.round(point[0] / U - wide / 2), Math.round(point[1] / U - deep / 2))
}
function move(event: PointerEvent) {
  if (!props.live) return
  const point = at(event), cell = cellAt(point)
  torch.value = point
  if (drag.value) {
    if (cell !== undefined && plan.value.far[cell]! < Infinity) drag.value.cell = cell
  } else if (held.value && event.pointerType === 'mouse') aim(point)
}
function down(event: PointerEvent) {
  if (!props.live || event.button) return
  const point = at(event), cell = cellAt(point)
  torch.value = point
  if (props.prints) return
  if (held.value) {
    // A mouse puts it down. A finger first shows where it would go.
    aim(point)
    if (event.pointerType === 'mouse') put()
    return
  }
  const post = posts.value.find(({ x, y }) => Math.hypot(x - point[0], y - point[1]) < 3)
  if (post) {
    drag.value = { guard: post.guard, end: post.end, cell: post.cell }
    svg.value!.setPointerCapture(event.pointerId)
    return
  }
  if (cell === undefined) return emit('pick', undefined)
  if (props.floor.bugs.includes(cell)) return emit('squash', cell)
  const room = named.value.find(({ cells }) => cells.includes(cell))
  emit('pick', room && room.feature !== props.picked ? room.feature : undefined)
}
function up(event: PointerEvent) {
  if (drag.value) {
    emit('post', drag.value.guard, drag.value.end, drag.value.cell)
    drag.value = undefined
  }
  if (!props.live || !props.prints) return
  const [x, y] = at(event), found = props.prints.findIndex(print => Math.hypot(print[0] / CELL * U - x, print[1] / CELL * U - y) < 4.5)
  if (found >= 0) emit('found', found)
}
/** Nudge the piece, for the keyboard. */
function nudge(x: number, y: number) {
  if (held.value) inside(ghost.value!.x + x, ghost.value!.y + y)
}
defineExpose({ turn, put, nudge, good })

// ---- Guards
const posts = computed(() => (props.floor.guards ?? []).flatMap((ends, guard) => ends.map((own, end) => {
  const cell = drag.value?.guard === guard && drag.value.end === end ? drag.value.cell : own, [x, y] = spot(cell)
  // Two guards can share a place, so each has its own corner of it.
  return { guard, end, cell, x: x * U + (guard ? 7.3 : 2.7), y: y * U + (end ? 7.4 : 2.6) }
})))

// ---- What happened that night
const walk = computed(() => (props.trail ?? []).slice(0, Math.max(1, Math.ceil((props.part ?? 1) * (props.trail?.length ?? 0)))).map(([x, y]) => [x / CELL * U, y / CELL * U] as const))
</script>

<template>
  <svg
    ref="svg" class="plan" :class="{ live, holding: held, dark: prints }" :viewBox="`-2 -2 ${WIDTH + 4} ${HEIGHT + 8}`" role="img" :aria-label="`The office from above, with ${floor.rooms.length} rooms and ${floor.bugs.length} bugs`"
    @pointermove="move" @pointerdown="down" @pointerup="up" @pointercancel="drag = undefined" @contextmenu.prevent="turn"
  >
    <defs>
      <radialGradient id="sue-torch" gradientUnits="userSpaceOnUse" :cx="torch[0]" :cy="torch[1]" r="11"><stop offset="0.86" stop-color="#000" /><stop offset="0.87" stop-color="#fff" /></radialGradient>
      <mask id="sue-dark"><rect x="-2" y="-2" :width="WIDTH + 4" :height="HEIGHT + 8" fill="url(#sue-torch)" /></mask>
    </defs>
    <rect :width="WIDTH" :height="HEIGHT" fill="#1b3f9c" />
    <path class="grid" :d="Array.from({ length: WIDE - 1 }, (_, i) => `M${(i + 1) * U} 0V${HEIGHT}`).join('') + Array.from({ length: DEEP - 1 }, (_, i) => `M0 ${(i + 1) * U}H${WIDTH}`).join('')" />
    <g v-for="(room, i) in floor.rooms" :key="i" :opacity="moving && 'feature' in room && room.feature === moving ? 0.25 : 1">
      <rect v-for="cell in room.cells" :key="cell" :x="spot(cell)[0] * U" :y="spot(cell)[1] * U" :width="U + 0.1" :height="U + 0.1" :fill="'feature' in room ? FEATURE[(room as Room).feature].ink : '#3f64c4'" />
    </g>
    <g v-for="room in named" :key="room.feature" class="name" :transform="`translate(${heart(room)[0] * U + U / 2} ${heart(room)[1] * U + U / 2})`">
      <text y="0.4" :fill="room.feature === 'ai' ? '#151a2e' : '#fff'">{{ FEATURE[room.feature].name }}</text>
      <text v-if="room.version > 1" y="3.6" class="two" :fill="room.feature === 'ai' ? '#151a2e' : '#fff'">version 2</text>
    </g>
    <g v-for="bug in floor.bugs" :key="bug" class="bug" :transform="`translate(${spot(bug)[0] * U + 5} ${spot(bug)[1] * U + 5})`">
      <circle r="3.9" fill="#0a1230" />
      <path d="M-2.6 -1.6 -1 -.6M2.6 -1.6 1 -.6M-3 .5H-1M3 .5H1M-2.6 2.5 -1 1.4M2.6 2.5 1 1.4M-.8 -1.9-1.5 -3M.8 -1.9 1.5 -3" stroke="#ff5a3c" stroke-width="0.6" />
      <ellipse rx="1.5" ry="2.1" cy="0.4" fill="#ff5a3c" />
    </g>
    <path class="wall" :d="walls" />
    <path class="wall outer" :d="`M${spot(DOOR)[0] * U + 1.6} ${HEIGHT}H0V0H${WIDTH}V${HEIGHT}H${spot(DOOR)[0] * U + 8.4}`" />
    <text :x="spot(DOOR)[0] * U + 5" :y="HEIGHT + 4.4" class="entry">Front door</text>
    <path v-if="live && !held && !prints && floor.rooms.length" class="guide" :d="`M${spot(DOOR)[0] * U + 5} ${HEIGHT - 0.5}v-4m-1.5 1.5 1.5 -1.5 1.5 1.5`" />

    <template v-if="floor.guards && !held && !prints && !trail">
      <g v-for="guard in [0, 1]" :key="guard">
        <line class="beat" :x1="posts[guard * 2]!.x" :y1="posts[guard * 2]!.y" :x2="posts[guard * 2 + 1]!.x" :y2="posts[guard * 2 + 1]!.y" />
        <g v-for="post in posts.filter(post => post.guard === guard)" :key="post.end" class="post" :transform="`translate(${post.x} ${post.y})`">
          <circle r="2" :fill="TEAM[side]" /><path d="M-1.5 -.5H1.5M-.9 -.7V-1.5H.9V-.7" /><title>A guard walks to this place and back. Drag it somewhere else.</title>
        </g>
      </g>
    </template>

    <g v-if="held && ghost" class="ghost" :class="{ good }">
      <rect v-for="([x, y], i) in piece" :key="i" :x="x * U + 0.4" :y="y * U + 0.4" :width="U - 0.8" :height="U - 0.8" :fill="FEATURE[held].ink" />
      <path v-if="!good" :d="piece.map(([x, y]) => `M${x * U + 2.5} ${y * U + 2.5}l5 5m0 -5l-5 5`).join('')" />
    </g>

    <g v-if="trail">
      <polyline class="trail" :points="walk.map(point => point.join()).join(' ')" />
      <circle v-if="walk.length" :cx="walk.at(-1)![0]" :cy="walk.at(-1)![1]" r="1.8" fill="#fff" stroke="#151a2e" stroke-width="0.7" />
    </g>
    <g v-if="prints">
      <g v-for="([x, y], i) in prints" :key="i" :transform="`translate(${x / CELL * U} ${y / CELL * U}) rotate(${i * 50 - 20})`" fill="#ffcf21"><ellipse rx="0.9" ry="1.5" cy="-0.8" /><ellipse rx="0.7" ry="0.7" cy="1.6" /></g>
      <rect v-if="!trail" x="-2" y="-2" :width="WIDTH + 4" :height="HEIGHT + 8" fill="#050a1c" mask="url(#sue-dark)" />
    </g>
  </svg>
</template>

<style scoped>
.plan {
  display: block;
  width: 100%;
  background: #122c70;
  border-radius: 4px;
  user-select: none;
  -webkit-user-select: none;
}
.live {
  touch-action: none;
  cursor: pointer;
}
.holding {
  cursor: grabbing;
}
.dark {
  cursor: none;
}
.grid {
  fill: none;
  stroke: #ffffff2e;
  stroke-width: 0.2;
  stroke-dasharray: 0.8 0.8;
}
.wall {
  fill: none;
  stroke: #fdfaf0;
  stroke-width: 0.9;
  stroke-linecap: square;
  pointer-events: none;
}
.outer {
  stroke-width: 1.3;
}
text {
  font: 400 2.5px/1 var(--font-display);
  text-anchor: middle;
  pointer-events: none;
}
.two {
  font: 700 2.3px/1 var(--font-label);
}
.entry {
  fill: #fdfaf0;
  font: 700 3px/1 var(--font-label);
}
.guide {
  fill: none;
  stroke: #ffcf21;
  stroke-width: 0.7;
}
.beat {
  stroke: #fdfaf0;
  stroke-width: 0.4;
  stroke-dasharray: 1 1;
  pointer-events: none;
}
.post {
  cursor: grab;
}
.post circle {
  stroke: #fdfaf0;
  stroke-width: 0.5;
}
.post path {
  fill: none;
  stroke: #fdfaf0;
  stroke-width: 0.6;
}
.ghost {
  pointer-events: none;
}
.ghost rect {
  opacity: 0.55;
  stroke: #ff5a3c;
  stroke-width: 0.8;
}
.ghost.good rect {
  opacity: 0.9;
  stroke: #fff;
}
.ghost path {
  fill: none;
  stroke: #fff;
  stroke-width: 0.8;
}
.trail {
  fill: none;
  stroke: #ffcf21;
  stroke-width: 0.9;
  stroke-linejoin: round;
  stroke-dasharray: 1.6 0.9;
}
</style>
