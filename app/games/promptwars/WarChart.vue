<script setup lang="ts">
import type { FieldView } from './view'
import { COLS, OPEN, ROWS, WATER, WOOD } from './land'
import { H, TEAMS, W } from './rules'

/** The small map: where everybody is, and where the camera looks. Tap it to go there. */
const props = defineProps<{ view: FieldView }>()
const emit = defineEmits<{ go: [x: number, y: number] }>()
const el = ref<HTMLCanvasElement>()
let ground: HTMLCanvasElement | undefined, timer: ReturnType<typeof setInterval>

function paint() {
  const { land } = props.view, c = document.createElement('canvas')
  c.width = COLS
  c.height = ROWS
  const g = c.getContext('2d')!, image = g.createImageData(COLS, ROWS)
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const at = y * (COLS + 1) + x, h = land.height[at]!, slope = h - land.height[at + COLS + 2]!, kind = land.cover[y * COLS + x]
      const ink = kind === WATER ? [84, 130, 178] : kind === WOOD ? [82, 112, 62] : [156 + h * 0.5, 162 + h * 0.3, 98 + h * 0.3], light = kind === WATER ? 0 : slope * 5
      image.data.set([ink[0]! + light, ink[1]! + light, ink[2]! + light, 255], (y * COLS + x) * 4)
      if (kind === OPEN && h < 3) image.data[(y * COLS + x) * 4 + 1]! -= 6
    }
  }
  g.putImageData(image, 0, 0)
  g.strokeStyle = '#e8d9a8'
  g.lineWidth = 1
  for (const { way } of land.roads) {
    g.beginPath()
    for (const [x, y] of way) g.lineTo(x / W * COLS, y / H * ROWS)
    g.stroke()
  }
  return c
}
function draw() {
  const c = el.value, { view } = props
  if (!c || !c.clientWidth) return
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * k), h = Math.round(w * H / W)
  if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h })
  const g = c.getContext('2d')!, s = w / W
  g.drawImage(ground ??= paint(), 0, 0, w, h)
  view.land.sites.forEach((t, i) => {
    const row = view.townRows[i], r = (4 + (row?.level ?? t.level)) * k
    g.fillStyle = '#151a2e'
    g.fillRect(t.x * s - r / 2 - k, t.y * s - r / 2 - k, r + 2 * k, r + 2 * k)
    g.fillStyle = row && row.team >= 0 ? TEAMS[row.team]!.coat : '#fdfaf0'
    g.fillRect(t.x * s - r / 2, t.y * s - r / 2, r, r)
    if (row?.alarm || row?.taking) {
      g.strokeStyle = '#ffcf21'
      g.lineWidth = 2 * k
      g.strokeRect(t.x * s - r, t.y * s - r, r * 2, r * 2)
    }
  })
  for (const { row } of view.list()) {
    g.fillStyle = '#151a2e'
    g.fillRect(row[3] * s - 2 * k, row[4] * s - 2 * k, 4 * k, 4 * k)
    g.fillStyle = TEAMS[row[1]]!.coat
    g.fillRect(row[3] * s - 1.4 * k, row[4] * s - 1.4 * k, 2.8 * k, 2.8 * k)
  }
  g.fillStyle = '#ffcf21'
  for (const m of view.marks) g.fillRect(m.x * s - 2 * k, m.y * s - 2 * k, 4 * k, 4 * k)
  const corners = view.frameOnMap()
  g.strokeStyle = '#fdfaf0'
  g.lineWidth = 1.5 * k
  g.beginPath()
  for (const [x, y] of corners) g.lineTo(x * s, y * s)
  g.closePath()
  g.stroke()
}
function go(event: PointerEvent) {
  if (event.type === 'pointermove' && !event.buttons) return
  const box = el.value!.getBoundingClientRect()
  if (event.type === 'pointerdown') el.value!.setPointerCapture(event.pointerId)
  emit('go', (event.clientX - box.left) / box.width * W, (event.clientY - box.top) / box.height * H)
}
watch(() => props.view, () => {
  ground = undefined
})
onMounted(() => {
  timer = setInterval(draw, 200)
  draw()
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <canvas ref="el" role="img" aria-label="Map of the whole country. Tap to look there." @pointerdown.prevent="go" @pointermove="go" />
</template>

<style scoped>
canvas {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  cursor: pointer;
  touch-action: none;
}
</style>
