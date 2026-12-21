<script setup lang="ts">
const emit = defineEmits<{ submit: [image: string] }>()
const el = ref<HTMLCanvasElement>()
const colors = ['#221342', '#e82577', '#0074e8', '#ff9717', '#24a367', '#ffffff']
const color = ref(colors[0]!)
const history: ImageData[] = []
const count = ref(0)
let pointer: number | undefined
function context() {
  return el.value!.getContext('2d')!
}
function clear() {
  const c = context()
  c.fillStyle = 'white'
  c.fillRect(0, 0, 480, 320)
  history.length = count.value = 0
}
onMounted(clear)
function undo() {
  const last = history.pop()
  if (last) {
    context().putImageData(last, 0, 0)
    count.value--
  }
}
function move(e: PointerEvent) {
  if (e.pointerId !== pointer) return
  const c = context()
  const rect = el.value!.getBoundingClientRect()
  const x = ((e.clientX - rect.left) * 480) / rect.width,
    y = ((e.clientY - rect.top) * 320) / rect.height
  c.lineTo(x, y)
  c.stroke()
  c.beginPath()
  c.moveTo(x, y)
}
function down(e: PointerEvent) {
  if (pointer !== undefined) return
  el.value!.setPointerCapture(e.pointerId)
  pointer = e.pointerId
  const c = context()
  history.push(c.getImageData(0, 0, 480, 320))
  if (history.length > 20) history.shift()
  count.value++
  c.strokeStyle = color.value
  c.lineWidth = color.value === '#ffffff' ? 24 : 7
  c.lineCap = 'round'
  c.beginPath()
  move(e)
  move(e)
}
function submit() {
  if (count.value) emit('submit', el.value!.toDataURL('image/png'))
}
defineExpose({ submit })
</script>
<template>
  <div class="pad">
    <canvas
      ref="el"
      width="480"
      height="320"
      aria-label="Drawing area"
      @pointerdown="down"
      @pointermove="move"
      @lostpointercapture="pointer = undefined"
    />
    <div class="swatches">
      <button
        v-for="(ink, i) in colors"
        :key="ink"
        :aria-label="['Black', 'Pink', 'Blue', 'Orange', 'Green', 'Eraser'][i]"
        :aria-pressed="color === ink"
        :style="{ background: ink }"
        @click="color = ink"
      >
        <Icon v-if="i === 5" name="mdi:eraser" />
      </button>
    </div>
    <div class="actions">
      <button class="soft" @click="undo">Undo</button>
      <button class="soft" @click="clear">Clear</button>
      <button class="hot" :disabled="!count" @click="submit">Send art</button>
    </div>
  </div>
</template>
