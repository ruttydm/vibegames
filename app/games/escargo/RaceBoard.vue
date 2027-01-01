<script setup lang="ts">
import { beside, column, GARDENS, row, SIZE, WAYS, type Way } from './gardens'
import type { SnailView } from './engine'
import { GROUNDS, SHELLS } from './look'
import { crawls, current, fire, ITEMS, refusal, roll, slotAt, slotOf, useful, type Crawl, type ItemId } from './race'
import { middle, pose, rest, show, type Pose, type Show } from './show'
import SnailArt from './SnailArt.vue'

/** The garden as this player sees it: their snail starts at the bottom and races up. */
const props = defineProps<{ view: SnailView; you: number; playing: boolean; aim?: ItemId }>()
const emit = defineEmits<{ crawl: [to: number]; build: [slot: number]; target: [target: number]; ghost: [ghost: Ghost | undefined]; cancel: [] }>()
/** A fence that isn't there yet, or the one you point at with an item */
export interface Ghost { slot: number; why?: string; sure: boolean }

const race = computed(() => props.view.race!)
const garden = computed(() => GARDENS[race.value.garden]!)
const ink = (id: number) => props.view.racers.find(racer => racer.id === id)?.ink ?? 0
const me = computed(() => race.value.snails.find(({ id }) => id === props.you))
/** Quarter turns, clockwise */
const quarters = computed(() => me.value ? (4 - me.value.side) % 4 : 0)
const upright = (x: number, y: number) => `translate(${x} ${y}) rotate(${-90 * quarters.value})`

// ---- What doesn't move
const squares = Array.from({ length: SIZE * SIZE }, (_, cell) => cell)
const light = squares.filter(cell => (column(cell) + row(cell)) % 2).map(cell => `M${column(cell) * 100} ${row(cell) * 100}h100v100h-100z`).join('')
const checks = Array.from({ length: 36 }, (_, i) => `M${i * 25} ${i % 2 ? -18 : -32}h25v14h-25z`).join('')
const crossings = Array.from({ length: 64 }, (_, i) => `M${(i % 8 + 1) * 100} ${(Math.floor(i / 8) + 1) * 100}h.01`).join('')
const ponds = computed(() => garden.value.water.map(cell => `M${column(cell) * 100 + 6} ${row(cell) * 100 + 6}h88v88h-88z`).join(''))
const pipes = computed(() => Object.keys(garden.value.pipes).map((end) => {
  const cell = Number(end)
  return { cell, ...middle(cell), first: cell < garden.value.pipes[cell]! ? cell : garden.value.pipes[cell]! }
}))
const pairs = computed(() => [...new Set(pipes.value.map(({ first }) => first))])
/** The slime each snail leaves, as strokes from square to square */
const slime = computed(() => race.value.snails.map(({ id, trail, cell }) => ({
  id,
  d: trail.map((from, i) => {
    const a = middle(from), to = trail[i + 1] ?? cell, b = middle(to)
    return WAYS.some(way => beside(from, way) === to) ? `M${a.x} ${a.y}L${b.x} ${b.y}` : `M${a.x} ${a.y}h.01`
  }).join('')
})))
const boxes = computed(() => garden.value.boxes.filter((_, i) => !race.value.boxes[i]))
const stick = (slot: number) => {
  const { x, y, upright } = slotOf(slot)
  return `translate(${x * 100} ${y * 100}) rotate(${upright ? 90 : 0})`
}

// ---- What moves
const poses = ref<Record<number, Pose>>({})
const shell = ref<Pose>()
const bird = ref<Pose>()
const burning = ref<{ slot: number; by: number; after: number }[]>([])
const moving = ref(false)
let reel: Show | undefined, began = 0, frame = 0
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const still = () => Object.fromEntries(race.value.snails.map(snail => [snail.id, rest(snail)]))
function settle() {
  cancelAnimationFrame(frame)
  reel = undefined
  moving.value = false
  shell.value = bird.value = undefined
  burning.value = []
  poses.value = still()
}
function draw() {
  if (!reel) return
  const at = performance.now() - began
  if (at > reel.lasts + 100) return settle()
  const now = { ...poses.value }
  for (const [id, track] of Object.entries(reel.snails)) now[Number(id)] = pose(track, at)
  poses.value = now
  const from = (track: Show['shell']) => track && at >= track[0]!.at && at < track.at(-1)!.at ? pose(track, at) : undefined
  shell.value = from(reel.shell)
  bird.value = from(reel.bird)
  frame = requestAnimationFrame(draw)
}
onMounted(settle)
onBeforeUnmount(() => cancelAnimationFrame(frame))
watch([() => props.view.beat, () => props.view.heat, () => props.view.phase === 'grid'], ([beat, heat], [lastBeat, lastHeat]) => {
  // Still busy with the last news? Go on from where that would have ended.
  const was = { ...poses.value, ...Object.fromEntries(Object.entries(reel?.snails ?? {}).map(([id, track]) => [id, track.at(-1)!])) }
  settle()
  if (beat !== lastBeat + 1 || heat !== lastHeat || calm()) return
  const { news } = props.view
  reel = show(race.value, news, was)
  burning.value = news.flatMap(item => item.kind === 'burn' ? item.fences : [])
  poses.value = { ...poses.value, ...Object.fromEntries(Object.entries(reel.snails).map(([id, track]) => [id, track[0]!])) }
  if (!reel.lasts) return settle()
  moving.value = true
  began = performance.now()
  draw()
})
const fresh = computed(() => {
  const last = props.view.news.at(-1)
  return last?.kind === 'fence' ? last.slot : last?.kind === 'turn' ? last.to : undefined
})
const blown = computed(() => props.view.news.at(-1)?.kind === 'turn')

// ---- Your go
const ghost = ref<Ghost>()
const picked = ref<Crawl>()
/** What a finger or the keyboard has pointed at, waiting for a yes */
const clear = () => {
  ghost.value = undefined
  picked.value = undefined
  pressed = undefined
}
/** Yours to play, and everything on the board stands where it seems to stand */
const ready = computed(() => props.playing && !moving.value)
let pressed: { x: number; y: number; slot?: number; dragged: boolean } | undefined
watch([() => props.view.serial, ready, () => props.aim], clear)
watch(ghost, value => emit('ghost', value))
const options = computed(() => ready.value && !props.aim ? crawls(race.value, current(race.value)) : [])
const canBuild = computed(() => ready.value && !props.aim && !!me.value?.fences)
const shots = computed(() => ready.value && props.aim === 'shell'
  ? WAYS.map((way) => {
      const { path, hit, knocked } = roll(race.value, way), from = middle(path[0]!), next = beside(path[0]!, way)
      return { way, hit: hit?.id, knocked, line: 'M' + path.map(cell => Object.values(middle(cell)).join(' ')).join('L'), x: from.x + [0, 78, 0, -78][way]!, y: from.y + [-78, 0, 78, 0][way]!, open: next >= 0 }
    })
  : [])
const doomed = computed(() => props.aim === 'spark' && ghost.value ? fire(race.value, ghost.value.slot).map(({ slot }) => slot) : [])

const svg = ref<SVGSVGElement>()
const plot = ref<SVGGElement>()
function point(event: PointerEvent) {
  const matrix = plot.value?.getScreenCTM()
  return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
}
const reach = (x: number, y: number) => {
  const inside = x >= 0 && y >= 0 && x < 900 && y < 900, cell = inside ? Math.floor(y / 100) * SIZE + Math.floor(x / 100) : -1
  // Going somewhere by ants or slime, people also tap the square in between.
  return { cell, go: options.value.find(({ to }) => to === cell) ?? options.value.find(({ path }) => path.at(-2) === cell && !race.value.snails.some(snail => snail.cell === cell)) }
}
/** The line closest to this point, as a fence */
function nearest(x: number, y: number) {
  const line = (value: number) => Math.min(8, Math.max(1, Math.round(value / 100))), dx = Math.abs(x - line(x) * 100), dy = Math.abs(y - line(y) * 100)
  return { slot: slotAt(line(x), line(y), dx < dy), off: Math.min(dx, dy) }
}
/** The fence that lies closest to this point */
function standing(x: number, y: number) {
  const list = race.value.fences.filter(({ slot }) => useful(race.value, props.aim!, slot)).map(({ slot }) => {
    const spot = slotOf(slot), dx = x - spot.x * 100, dy = y - spot.y * 100, [along, across] = spot.upright ? [dy, dx] : [dx, dy]
    return { slot, off: Math.hypot(Math.max(0, Math.abs(along) - 90), across) }
  }).sort((a, b) => a.off - b.off)
  return list[0] && list[0].off < 70 ? list[0].slot : undefined
}
const put = (slot: number | undefined, sure: boolean) => {
  if (ghost.value?.slot === slot && ghost.value?.sure === sure) return
  ghost.value = slot === undefined ? undefined : { slot, sure, why: props.aim ? undefined : refusal(race.value, slot) }
}
function aimAt(event: PointerEvent, sure: boolean) {
  const spot = point(event)
  if (!spot || !ready.value || props.aim === 'shell') return
  if (props.aim) return put(standing(spot.x, spot.y), sure)
  const { slot, off } = nearest(spot.x, spot.y), { go } = reach(spot.x, spot.y)
  const mouse = event.pointerType === 'mouse', far = mouse ? 24 : pressed?.dragged ? 99 : go ? 16 : 99
  picked.value = off > (go ? far : 99) ? go : undefined
  put(canBuild.value && !picked.value && (!mouse || off < 30) ? slot : undefined, sure)
}
function down(event: PointerEvent) {
  if (!ready.value || event.button) return
  pressed = { x: event.clientX, y: event.clientY, slot: ghost.value?.sure ? ghost.value.slot : undefined, dragged: false }
  if (event.pointerType !== 'mouse') {
    svg.value?.setPointerCapture(event.pointerId)
    aimAt(event, false)
  }
}
function move(event: PointerEvent) {
  if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 12) pressed.dragged = true
  if (event.pointerType === 'mouse' || pressed) aimAt(event, false)
}
function up(event: PointerEvent) {
  if (!pressed || !ready.value) return
  const { slot, dragged } = pressed, mouse = event.pointerType === 'mouse'
  pressed = undefined
  aimAt(event, !mouse)
  if (picked.value && !dragged) return emit('crawl', picked.value.to)
  picked.value = undefined
  // A mouse shows where the fence goes before you click. A finger has to say it twice.
  if (ghost.value && (mouse || (slot === ghost.value.slot && !dragged))) confirm()
}
function leave(event: PointerEvent) {
  if (event.pointerType === 'mouse' && !ghost.value?.sure) clear()
}
function confirm() {
  const { slot, why } = ghost.value ?? {}
  if (slot === undefined || why) return
  if (props.aim) emit('target', slot)
  else emit('build', slot)
}
function spin() {
  if (!ghost.value || props.aim) return
  put(ghost.value.slot ^ 1, true)
}
/** Arrow keys choose, Enter does it. True when the key was for the board. */
function key(event: KeyboardEvent) {
  if (!ready.value) return false
  const name = event.key.toLowerCase(), arrow = ['arrowup', 'arrowright', 'arrowdown', 'arrowleft'].indexOf(name)
  const way = arrow < 0 ? undefined : (arrow - quarters.value + 4) % 4 as Way
  if (name === 'escape' && (ghost.value || picked.value || props.aim)) {
    clear()
    emit('cancel')
  } else if (props.aim === 'shell') {
    if (way === undefined) return false
    emit('target', way)
  } else if (props.aim) {
    const list = race.value.fences.map(({ slot }) => slot).filter(slot => useful(race.value, props.aim!, slot)), i = list.indexOf(ghost.value?.slot ?? -1)
    if (way !== undefined && list.length) put(list[(i + (arrow === 1 || arrow === 2 ? 1 : list.length - Number(i >= 0))) % list.length], true)
    else if (name === 'enter') confirm()
    else return false
  } else if (name === 'f' && canBuild.value) {
    if (ghost.value?.sure) clear()
    else {
      picked.value = undefined
      const { x, y } = middle(me.value!.cell)
      put(slotAt(Math.min(8, Math.max(1, Math.round(x / 100))), Math.min(8, Math.max(1, Math.round(y / 100))), false), true)
    }
  } else if ((name === 'r' || name === ' ') && ghost.value?.sure) spin()
  else if (name === 'enter') {
    if (ghost.value?.sure) confirm()
    else if (picked.value) emit('crawl', picked.value.to)
    else return false
  } else if (way === undefined) return false
  else if (ghost.value?.sure) {
    const { x, y, upright } = slotOf(ghost.value.slot), hold = (value: number) => Math.min(8, Math.max(1, value))
    put(slotAt(hold(x + [0, 1, 0, -1][way]!), hold(y + [-1, 0, 1, 0][way]!), upright), true)
  } else {
    const from = me.value!.cell, list = options.value.filter(({ path }) => path[0] === beside(from, way))
    picked.value = list[(list.findIndex(({ to }) => to === picked.value?.to) + 1) % list.length]
  }
  return true
}
defineExpose({ key, confirm, spin, clear, moving })

const about = computed(() => `${garden.value.name}. ` + race.value.snails.map(({ id, cell }) => `${props.view.racers.find(racer => racer.id === id)?.name} in column ${column(cell) + 1}, row ${row(cell) + 1}`).join('. ') + `. ${race.value.fences.length} fences.`
  + (options.value.length ? ` You can crawl to ${options.value.map(({ to }) => `column ${column(to) + 1}, row ${row(to) + 1}`).join('; ')}.` : ''))
const wanted = computed(() => props.aim && ITEMS[props.aim].aim === 'fence')
</script>

<template>
  <svg
    ref="svg" class="board" :class="{ playing: ready }" viewBox="-38 -38 976 976" role="img" :aria-label="about"
    @pointerdown="down" @pointermove="move" @pointerup="up" @pointerleave="leave" @pointercancel="clear"
  >
    <rect x="-38" y="-38" width="976" height="976" rx="8" fill="#151a2e" />
    <g :transform="`rotate(${quarters * 90} 450 450)`">
      <g ref="plot">
        <path d="M0 0H900V900H0Z" :fill="GROUNDS[race.garden]![0]" /><path :d="light" :fill="GROUNDS[race.garden]![1]" />
        <g v-for="{ id, side } in race.snails" :key="id" :transform="`rotate(${side * 90} 450 450)`">
          <path d="M0-32H900V-4H0Z" :fill="SHELLS[ink(id)]" /><path :d="checks" fill="#151a2e" opacity=".8" />
        </g>

        <!-- The garden -->
        <g v-if="ponds"><path :d="ponds" fill="#151a2e" stroke="#151a2e" stroke-width="24" stroke-linejoin="round" /><path :d="ponds" fill="#4aa8dc" stroke="#4aa8dc" stroke-width="14" stroke-linejoin="round" /></g>
        <path v-for="cell in garden.water" :key="cell" :transform="upright(middle(cell).x, middle(cell).y)" d="M-26-8q9-9 18 0t18 0M-6 16q9-9 18 0t18 0" fill="none" stroke="#fdfaf0" stroke-width="5" stroke-linecap="round" />
        <g v-for="(way, cell) in garden.ants" :key="cell" :transform="`translate(${middle(Number(cell)).x} ${middle(Number(cell)).y}) rotate(${way * 90})`">
          <path d="M-36-50H36V50H-36Z" fill="#b9854f" opacity=".55" />
          <g class="march" fill="#151a2e"><g v-for="y in [-36, 0, 36]" :key="y" :transform="`translate(0 ${y})`"><circle cy="-8" r="4.500" /><circle r="4" /><ellipse cy="9" rx="5" ry="7" /><path d="M-11-6L11 6M-11 6L11-6M-12 0H12" stroke="#151a2e" stroke-width="2" /></g></g>
        </g>
        <g v-for="{ cell, x, y, first } in pipes" :key="cell" :transform="upright(x, y)">
          <circle r="42" fill="#151a2e" /><circle r="37" :fill="first === pairs[0] ? '#ff7d6b' : '#7fd8be'" /><circle r="25" fill="#151a2e" />
          <path v-if="first === pairs[0]" d="M0-34v9M0 34v-9M-34 0h9M34 0h-9" stroke="#151a2e" stroke-width="5" />
        </g>
        <g v-for="cell in garden.cabbages" :key="cell" :transform="upright(middle(cell).x, middle(cell).y)" stroke="#151a2e" stroke-width="4" stroke-linejoin="round">
          <path d="M0-44Q18-48 24-32Q44-30 42-10Q50 8 36 20Q34 40 14 38Q0 50-14 38Q-34 40-36 20Q-50 8-42-10Q-44-30-24-32Q-18-48 0-44Z" fill="#3f9a4a" />
          <path d="M0-28Q24-30 27-6Q32 18 8 26Q-16 32-26 12Q-34-16-12-24Q-6-29 0-28Z" fill="#8ed04b" /><path d="M-2-12Q14-14 14 2Q8 16-6 12Q-16 2-2-12ZM-12-24Q-8-16-2-12M27-6Q20-2 14 2M8 26Q0 20-6 12" fill="none" />
        </g>
        <path :d="crossings" stroke="#151a2e" stroke-width="9" stroke-linecap="round" opacity=".28" />

        <g v-for="{ id, d } in slime" :key="id" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path :d="d" :stroke="SHELLS[ink(id)]" stroke-width="40" opacity=".38" /><path :d="d" stroke="#fdfaf0" stroke-width="24" opacity=".62" />
        </g>

        <!-- Matchboxes -->
        <g v-for="cell in boxes" :key="cell" :transform="upright(middle(cell).x, middle(cell).y)"><g class="box">
          <path d="M-30-20H30V24H-30Z" fill="#151a2e" transform="translate(0 5)" /><path d="M-30-20H30V24H-30Z" fill="#ffcf21" stroke="#151a2e" stroke-width="4" /><path d="M-28 15H28V22H-28Z" fill="#3b1d28" />
          <path d="M-8-5Q-8-14 1-14T10-6Q10 0 1 3V6" fill="none" stroke="#d92b1e" stroke-width="6" stroke-linecap="round" /><circle cx="1" cy="12" r="3.500" fill="#d92b1e" />
        </g></g>

        <!-- Where you can go -->
        <template v-for="option in options" :key="option.to">
          <g :transform="`translate(${middle(option.to).x} ${middle(option.to).y})`">
            <circle v-if="picked?.to === option.to" r="44" :fill="SHELLS[ink(you)]" stroke="#151a2e" stroke-width="5" />
            <circle r="17" :class="{ dot: !picked }" fill="#fdfaf0" stroke="#151a2e" stroke-width="5" />
          </g>
        </template>

        <!-- Fences are matches -->
        <g v-for="{ slot, by } in race.fences" :key="slot" :transform="stick(slot)">
          <g :class="{ fresh: fresh === slot, blown: fresh === slot && blown }">
            <path v-if="doomed.includes(slot) || (wanted && ghost?.slot === slot)" d="M-98-17H98V17H-98Z" fill="#fdfaf0" stroke="#d92b1e" stroke-width="5" />
            <path d="M-90-8H90V8H-90Z" fill="#eec88c" stroke="#151a2e" stroke-width="4" /><path d="M-88 3H88V6H-88Z" fill="#c9985a" />
            <ellipse cx="-80" rx="17" ry="13" :fill="SHELLS[ink(by)]" stroke="#151a2e" stroke-width="4" /><circle cx="-85" cy="-4" r="3" fill="#fdfaf0" />
          </g>
        </g>
        <g v-for="{ slot, after } in burning" :key="`fire${slot}`" :transform="stick(slot)"><g class="burning" :style="{ '--after': after * 160 + 250 + 'ms' }">
          <path class="wood" d="M-90-8H90V8H-90Z" stroke="#151a2e" stroke-width="4" />
          <g v-for="x in [-80, -40, 0, 40, 80]" :key="x" :transform="`translate(${x} 0) rotate(${-90 * quarters - (slot % 2 ? 90 : 0)})`"><path class="flame" d="M0-52C18-26 24-10 15 6Q0 18-15 6C-24-8-8-24 0-52Z" fill="#ffcf21" stroke="#d92b1e" stroke-width="7" /></g>
        </g></g>
        <g v-if="ghost && !aim" :transform="stick(ghost.slot)" class="ghost">
          <path d="M-96-15H96V15H-96Z" :fill="ghost.why ? '#d92b1e' : '#fdfaf0'" stroke="#151a2e" stroke-width="5" :stroke-dasharray="ghost.why ? '12 9' : undefined" />
          <ellipse v-if="!ghost.why" cx="-80" rx="17" ry="13" :fill="SHELLS[ink(you)]" stroke="#151a2e" stroke-width="4" />
        </g>
        <g v-else-if="ghost && aim === 'gust'" :transform="stick(ghost.slot ^ 1)" class="ghost"><path d="M-94-12H94V12H-94Z" fill="#fdfaf0" stroke="#151a2e" stroke-width="5" stroke-dasharray="12 9" /></g>

        <!-- The snails -->
        <g v-for="{ id } in race.snails" :key="id">
          <g v-if="poses[id]" :transform="`translate(${poses[id].x} ${poses[id].y}) rotate(${poses[id].turn}) scale(${poses[id].size * .96})`">
            <circle v-if="view.phase === 'turn' && !moving && current(race).id === id" class="ring" r="49" fill="none" stroke="#fdfaf0" stroke-width="6" />
            <SnailArt :ink="ink(id)" />
          </g>
        </g>

        <!-- Shooting -->
        <template v-for="{ way, line, x, y, hit, knocked } in shots" :key="way">
          <path :d="line" fill="none" :stroke="hit === undefined ? '#fdfaf0' : '#d92b1e'" :stroke-width="hit === undefined ? 5 : 9" stroke-dasharray="4 18" stroke-linecap="round" />
          <circle v-if="knocked.length" :cx="middle(knocked.at(-1)!).x" :cy="middle(knocked.at(-1)!).y" r="38" fill="none" stroke="#d92b1e" stroke-width="7" stroke-dasharray="14 10" />
          <g class="arrow" role="button" :aria-label="['Up', 'Right', 'Down', 'Left'][(way + quarters) % 4]" :transform="`translate(${x} ${y}) rotate(${way * 90})`" @pointerdown.stop @pointerup.stop @click="emit('target', way)">
            <circle r="42" fill="transparent" /><path d="M0-30L27 2H11V24H-11V2H-27Z" :fill="hit === undefined ? '#fdfaf0' : '#ffcf21'" stroke="#151a2e" stroke-width="5" stroke-linejoin="round" />
          </g>
        </template>
        <g v-if="shell" :transform="`translate(${shell.x} ${shell.y}) rotate(${shell.turn}) scale(${shell.size})`" stroke="#151a2e" stroke-width="4" stroke-linecap="round"><circle r="26" fill="#c97f4a" /><path d="M0 1Q4-4 8 2Q9 12-2 12Q-14 10-13-3Q-10-17 6-16Q17-13 18-2" fill="none" /></g>
        <g v-if="bird" :transform="`translate(${bird.x} ${bird.y}) rotate(${bird.turn}) scale(${bird.size})`" stroke="#151a2e" stroke-width="5" stroke-linejoin="round">
          <g class="wings"><path d="M-10-20Q-80-70-150-20Q-100-10-90 14Q-50 10-10 24ZM10-20Q80-70 150-20Q100-10 90 14Q50 10 10 24Z" fill="#8a5a34" /></g>
          <path d="M0-78L10-62Q28-44 22-10Q20 24 10 40L22 78H-22L-10 40Q-20 24-22-10Q-28-44-10-62Z" fill="#a9713f" /><path d="M0-82L8-64H-8Z" fill="#ffcf21" /><g fill="#fdfaf0" stroke="none"><circle cx="-8" cy="-10" r="4" /><circle cx="8" cy="-2" r="4" /><circle cx="-4" cy="12" r="4" /><circle cx="6" cy="26" r="4" /></g><g fill="#151a2e" stroke="none"><circle cx="-11" cy="-48" r="4" /><circle cx="11" cy="-48" r="4" /></g>
        </g>
      </g>
    </g>
    <g v-if="race.rain" class="rain" stroke="#fdfaf0" stroke-width="5" stroke-linecap="round" opacity=".8">
      <path v-for="i in 26" :key="i" :d="`M${i * 137 % 900} ${i * 211 % 900}l-8 34`" :style="{ animationDelay: `${-(i * 0.13) % 0.9}s` }" />
    </g>
  </svg>
</template>

<style scoped>
.board {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  user-select: none;
  touch-action: none;
}
.playing {
  cursor: pointer;
}
.arrow {
  cursor: pointer;
}
.arrow:hover path {
  fill: var(--color-sulphur);
}
.ghost {
  opacity: 0.9;
  pointer-events: none;
}
.dot {
  animation: dot 1.1s ease-in-out infinite alternate;
}
@keyframes dot {
  to {
    r: 22px;
  }
}
.ring {
  stroke-dasharray: 22 16;
  animation: ring 9s linear infinite;
}
@keyframes ring {
  to {
    transform: rotate(360deg);
  }
}
.box {
  animation: box 1.6s ease-in-out infinite alternate;
}
@keyframes box {
  from {
    transform: rotate(-6deg);
  }
  to {
    transform: rotate(6deg);
  }
}
.march {
  clip-path: polygon(-36px -50px, 36px -50px, 36px 50px, -36px 50px);
}
.fresh {
  animation: drop 0.3s cubic-bezier(0.3, 1.6, 0.6, 1);
}
.blown {
  animation: blow 0.6s cubic-bezier(0.3, 1.4, 0.6, 1);
}
@keyframes drop {
  from {
    transform: scale(1.5);
    opacity: 0;
  }
}
@keyframes blow {
  from {
    transform: rotate(-270deg) scale(1.2);
  }
}
.wood {
  fill: #eec88c;
  animation: char 0.9s var(--after) both;
}
@keyframes char {
  40% {
    fill: #151a2e;
    opacity: 1;
  }
  to {
    fill: #151a2e;
    opacity: 0;
    transform: scaleY(0.2);
  }
}
.flame {
  transform: scale(0);
  animation: flame 0.9s var(--after) both;
}
@keyframes flame {
  from {
    transform: scale(0);
  }
  25% {
    transform: scale(1.15) rotate(-6deg);
  }
  50% {
    transform: scale(0.9) rotate(6deg);
  }
  70% {
    transform: scale(1.1) rotate(-5deg);
  }
  to {
    transform: scale(0);
  }
}
.wings {
  animation: flap 0.16s ease-in-out infinite alternate;
}
@keyframes flap {
  to {
    transform: scaleX(0.55);
  }
}
.rain path {
  animation: fall 0.9s linear infinite;
}
@keyframes fall {
  from {
    transform: translate(20px, -90px);
    opacity: 0;
  }
  30% {
    opacity: 1;
  }
  to {
    transform: translate(-10px, 60px);
    opacity: 0;
  }
}
</style>
