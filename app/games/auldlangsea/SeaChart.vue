<script setup lang="ts">
import { ISLES } from './chart'
import type { Sail, SeaView, Water } from './engine'
import { look } from './room'
import { drawSea, spot } from './view'

const props = defineProps<{
  sea: SeaView
  waters: Water[]
  me: number
  sails?: Sail[]
  /** Islands that can be tapped now */
  open?: number[]
  marked?: number[]
  selected?: number
  names?: boolean
  party?: boolean
}>()
const emit = defineEmits<{ pick: [isle: number] }>()

const box = ref<HTMLElement>(), canvas = ref<HTMLCanvasElement>()
const upright = ref(false)
let width = 0, height = 0, frame = 0, sailed = 0, drawn = 0
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

function draw(time: number) {
  frame = requestAnimationFrame(draw)
  if (time - drawn < (still ? 250 : 30) || !width) return
  drawn = time
  drawSea(canvas.value!.getContext('2d')!, {
    width, height, ratio: canvas.value!.width / width, upright: upright.value, time, still, sailed, me: props.me,
    waters: props.waters, battles: props.sea.battles, current: props.sea.current, sails: props.sails ?? [], names: !!props.names, party: !!props.party
  })
}
watch(() => props.sea.battles.length ? props.sea.round : 0, () => {
  sailed = performance.now()
}, { immediate: true })

let watcher: ResizeObserver
onMounted(() => {
  watcher = new ResizeObserver(([entry]) => {
    ({ width, height } = entry!.contentRect)
    // A taller order sheet makes the chart lower; that must not turn it on its side.
    upright.value = height > width * (upright.value ? 0.6 : 0.95)
    const ratio = Math.min(2, devicePixelRatio || 1)
    canvas.value!.width = Math.round(width * ratio)
    canvas.value!.height = Math.round(height * ratio)
    drawn = 0
  })
  watcher.observe(box.value!)
  frame = requestAnimationFrame(draw)
})
onBeforeUnmount(() => {
  watcher.disconnect()
  cancelAnimationFrame(frame)
})

const places = computed(() => ISLES.map((isle, i) => {
  const [x, y] = spot(i, upright.value), { owner, ships } = props.waters[i]!
  const holder = props.sea.captains.find(({ id }) => id === owner)?.name ?? 'the mermaids'
  return { isle, i, owner, ships, look: look(owner), style: { left: x * 100 + '%', top: y * 100 + '%' }, says: `${isle.name}, ${ships} ${ships === 1 ? 'ship' : 'ships'} of ${owner === props.me ? 'yours' : holder}` }
}))
</script>

<template>
  <div ref="box" class="chart">
    <canvas ref="canvas" role="img" aria-label="Sea chart with twenty islands" />
    <component
      :is="open ? 'button' : 'span'"
      v-for="place in places"
      :key="place.i"
      class="isle"
      :class="{ open: open?.includes(place.i), marked: marked?.includes(place.i), selected: selected === place.i }"
      :style="place.style"
      :aria-label="open ? place.says : undefined"
      :disabled="open ? !open.includes(place.i) : undefined"
      @click="open && emit('pick', place.i)"
    >
      <span class="count" :data-on="place.look.on" :style="{ background: place.look.ink }"><Icon :name="place.look.icon" />{{ place.ships }}</span>
    </component>
  </div>
</template>

<style scoped>
.chart {
  position: relative;
  container-type: size;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #14508c;
}
canvas {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.isle {
  position: absolute;
  display: grid;
  place-items: end center;
  width: clamp(54px, 14.5cqmin, 180px);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border: 4px solid transparent;
  border-radius: 50%;
  touch-action: manipulation;
}
.isle.open {
  cursor: pointer;
}
.isle.marked {
  border: 4px dashed var(--color-sulphur);
}
.isle.selected {
  border: 5px solid var(--color-paper);
}
.count {
  display: flex;
  align-items: center;
  gap: 0.2em;
  margin-bottom: 4%;
  padding: 0.12em 0.45em 0.12em 0.3em;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  color: var(--on);
  font: 400 clamp(14px, 3cqmin, 32px)/1.15 var(--font-display);
}
</style>
