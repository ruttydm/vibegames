<script setup lang="ts">
import BrainPanel from './BrainPanel.vue'
import { inputs, outputs, N } from './neural'
import { organism, oval, ring } from './art'
import { template, traits, parts, clamp, validDNA, type DNA } from './genome'
import { World, C, S } from './engine'
import { read, write, download } from './vault'
const props = defineProps<{ dna: DNA; canRelease: boolean }>()
const emit = defineEmits<{ use: [DNA]; release: [DNA]; rival: [DNA] }>()
const d = ref<DNA>(structuredClone(toRaw(props.dna)))
const canvas = ref<HTMLCanvasElement>()
const library = ref<DNA[]>([])
const mirror = ref(false),
  selected = ref(0),
  msg = ref(''),
  testing = ref(false)
const gene = computed(() => d.value.cells[selected.value])
const body = computed(() => traits(d.value))
const wireIndex = ref(0)
const connection = computed(() => d.value.brain.wires[wireIndex.value])
const unit = (id: number) => inputs[id] ?? outputs[id - N - d.value.brain.hidden] ?? 'Hidden ' + (id - N + 1)
const orientation = computed({
  get: () => (gene.value ? Math.round((Math.atan2(gene.value.y, gene.value.x) * 180) / Math.PI) : 0),
  set(degrees: number) {
    const p = gene.value
    if (!p) return
    const radius = Math.max(9, Math.hypot(p.x, p.y)),
      a = (degrees * Math.PI) / 180
    p.x = Math.cos(a) * radius
    p.y = Math.sin(a) * radius
  }
})
let drag = -1,
  frame = 0,
  last = 0,
  test: World | undefined
function copy() {
  return structuredClone(toRaw(d.value))
}
function replace(v: DNA) {
  d.value = structuredClone(toRaw(v))
  selected.value = 0
  wireIndex.value = 0
  msg.value = ''
  testing.value = false
}
function add(type: number) {
  const n = d.value.cells.length
  if (n + (mirror.value ? 2 : 1) > 18) return
  const angle = n * 2.4 + 0.65,
    x = Math.cos(angle) * 28,
    y = Math.sin(angle) * 28
  d.value.cells.push({ type, x, y, size: 6 })
  selected.value = n
  if (mirror.value) d.value.cells.push({ type, x, y: -y, size: 6 })
}
function pointer(e: PointerEvent) {
  if (testing.value) return
  const c = canvas.value!,
    r = c.getBoundingClientRect()
  const x = ((e.clientX - r.left) / r.width - 0.5) * 150,
    y = ((e.clientY - r.top) / r.height - 0.5) * 104
  if (e.type === 'pointerdown') {
    let best = 12
    drag = -1
    d.value.cells.forEach((v, i) => {
      const len = Math.hypot(x - v.x, y - v.y)
      if (len < best) {
        best = len
        drag = i
      }
    })
    if (drag < 0) return
    selected.value = drag
    c.setPointerCapture(e.pointerId)
  }
  if (drag < 0) return
  const p = d.value.cells[drag]!,
    a = Math.atan2(y, x),
    l = clamp(Math.hypot(x, y), 9, 48)
  const partner = mirror.value
    ? d.value.cells.find((v) => v !== p && v.type === p.type && Math.hypot(v.x - p.x, v.y + p.y) < 1)
    : undefined
  p.x = Math.cos(a) * l
  p.y = Math.sin(a) * l
  if (partner) {
    partner.x = p.x
    partner.y = -p.y
  }
}
function toggleTest() {
  testing.value = !testing.value
  if (testing.value) test = new World({ mode: 'Evolution', seed: 42, dna: copy() })
  else msg.value = ''
}
function render(t: number) {
  const c = canvas.value!.getContext('2d')!
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, 600, 416)
  if (testing.value && test) {
    if (t - last > 65) {
      test.step()
      last = t
    }
    const a = test.s.animals[0]
    msg.value = a
      ? a.behavior + ' · ' + Math.round(a.energy) + ' energy · ' + test.s.births + ' births'
      : 'Extinct · adjust the design'
    if (a) {
      c.translate(300, 208)
      c.scale(2, 2)
      c.translate(-a.x, -a.y)
      for (let j = 0; j < test.s.land.length; j++) {
        const p = test.s.land[j]!,
          x = ((j % C) + 0.5) * S,
          y = (Math.floor(j / C) + 0.5) * S
        if (p.plants && Math.abs(x - a.x) < 180 && Math.abs(y - a.y) < 150) oval(c, x, y, 5, '#c2ff81')
      }
      for (const v of test.s.animals) {
        c.save()
        c.translate(v.x, v.y)
        c.rotate(v.angle)
        organism(c, test.s.strains[v.group]!.dna, t / 280)
        c.restore()
      }
    }
  } else {
    c.translate(300, 208)
    c.scale(4, 4)
    for (const r of [16, 32, 48]) ring(c, 0, 0, r, '#77c3ca33', 0.4)
    organism(c, d.value, t / 280, selected.value)
  }
  frame = requestAnimationFrame(render)
}
async function save() {
  if (!validDNA(d.value)) return
  const items = [copy(), ...toRaw(library.value)].slice(0, 40)
  try {
    await write('library', items)
    library.value = items
    msg.value = 'Genome saved'
  } catch {
    msg.value = 'Storage unavailable · export JSON instead'
  }
}
async function importGenome(e: Event) {
  const input = e.target as HTMLInputElement,
    f = input.files?.[0]
  if (!f) return
  try {
    if (f.size > 50000) throw Error()
    const data = JSON.parse(await f.text())
    if (!validDNA(data)) throw Error()
    replace(data)
  } catch {
    msg.value = 'Choose a valid EvoSim genome'
  }
  input.value = ''
}
onMounted(async () => {
  frame = requestAnimationFrame(render)
  try {
    library.value = (await read<DNA[]>('library')) ?? []
  } catch {
    msg.value = 'Local library unavailable'
  }
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>
<template>
  <div class="stack">
    <div class="row">
      <input v-model="d.name" maxlength="28" aria-label="Creature name" ><button @click="toggleTest">
        {{ testing ? 'Edit' : 'Test swim' }}
      </button>
    </div>
    <canvas
      ref="canvas"
      class="dish"
      width="600"
      height="416"
      aria-label="Drag cells to change their position"
      @pointerdown="pointer"
      @pointermove="pointer"
      @lostpointercapture="drag = -1"
    />
    <small>{{ msg || 'Drag a cell to position it. Tap a part below to add it.' }}</small>
    <div class="row metrics">
      <span>{{ body.mass.toFixed(1) }} mass</span><span>{{ body.speed.toFixed(1) }} speed</span
      ><span>{{ body.cost.toFixed(2) }} upkeep</span>
    </div>
    <div class="row">
      <button class="primary" :disabled="!validDNA(d)" @click="emit('use', copy())">Use as founder</button>
      <button v-if="canRelease" :disabled="!validDNA(d)" @click="emit('release', copy())">Release</button>
      <button :disabled="!validDNA(d)" @click="emit('rival', copy())">Rival</button>
    </div>
    <template v-if="!testing">
      <label>Color<input v-model.number="d.hue" aria-label="Color" type="range" min="0" max="359" ></label>
      <template v-if="gene">
        <div class="row">
          <b>{{ parts[gene.type]![0] }}</b
          ><button
            :disabled="d.cells.length < 2"
            @click="d.cells.splice(selected, 1); selected = 0"
          >
            Remove
          </button>
        </div>
        <small>{{ parts[gene.type]![2] }} · {{ parts[gene.type]![3] }} base mass</small>
        <label>Size<input v-model.number="gene.size" type="range" min="3" max="10" step=".25" ></label>
        <label>Angle<input v-model.number="orientation" type="range" min="-180" max="180" ></label>
      </template>
      <div class="row">
        <b>Cells · {{ d.cells.length }} / 18</b
        ><label><input v-model="mirror" type="checkbox" > Mirror pairs</label>
      </div>
      <div class="grid3">
        <button
          v-for="([name, color, desc], i) in parts"
          :key="name"
          :title="desc"
          :style="{ color }"
          :disabled="d.cells.length + (mirror ? 2 : 1) > 18"
          @click="add(i)"
        >
          + {{ name }}
        </button>
      </div>
      <details v-if="connection">
        <summary>Neural wiring · {{ d.brain.wires.length }} connections</summary>
        <div class="stack">
          <BrainPanel :brain="d.brain" :signals="[]" />
          <select v-model.number="wireIndex" aria-label="Neural connection">
            <option v-for="([from, to], i) in d.brain.wires" :key="i" :value="i">
              {{ unit(from) }} → {{ unit(to) }}
            </option>
          </select>
          <label>
            Weight
            <input v-model.number="connection[2]" type="range" min="-5" max="5" step=".05" >
            {{ connection[2].toFixed(2) }}
          </label>
          <small>Positive weights encourage a response. Negative weights inhibit it. Test swim to see the effect.</small>
        </div>
      </details>
      <h4>Templates</h4>
      <div class="grid3">
        <button v-for="i in 5" :key="i" @click="replace(template(i - 1))">{{ template(i - 1).name }}</button>
      </div>
    </template>
    <h4>Genome library</h4>
    <div class="row">
      <button :disabled="!validDNA(d)" @click="save">Save</button
      ><button :disabled="!validDNA(d)" @click="download(d.name, d)">Export</button
      ><label class="file">Import<input type="file" accept=".json" hidden @change="importGenome" ></label>
    </div>
    <button v-for="(v, i) in library" :key="i" @click="replace(v)">
      {{ v.name }} · {{ v.cells.length }} cells
    </button>
  </div>
</template>
<style scoped>
summary {
  color: #73f5cf;
  cursor: pointer;
}
.dish {
  width: 100%;
  touch-action: none;
  border-radius: 12px;
  background: radial-gradient(ellipse, #163a50, #051523);
  cursor: grab;
}
</style>
