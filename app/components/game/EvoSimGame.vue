<script setup lang="ts">
import {
  type State,
  type Point,
  type Mode,
  type Brush,
  type Start,
  HZ,
  W,
  H,
  tile,
  habitats,
  goals,
  tools,
  maps,
  modes,
  defaultSettings
} from '~/games/evosim/engine'
import { template, type DNA, traits, clamp } from '~/games/evosim/genome'
import type { Frame, Request } from '~/games/evosim/worker'
import { read, write, download, validWorld, validExperiment } from '~/games/evosim/vault'
import { Microscope } from '~/games/evosim/view'
import CreatureLab from '~/games/evosim/CreatureLab.vue'
import StrainPortrait from '~/games/evosim/StrainPortrait.vue'
import BrainPanel from '~/games/evosim/BrainPanel.vue'

defineProps<{ isFullscreen?: boolean }>()
const emit = defineEmits<{ fullscreen: []; score: [number] }>()
const route = useRoute()
const tv = useTv()
const { playSfx } = useAudio()
const canvas = ref<HTMLCanvasElement>(),
  mini = ref<HTMLCanvasElement>(),
  overlay = ref<HTMLCanvasElement>()
const s = shallowRef<State>(),
  speed = ref(1),
  selected = ref(0),
  signals = shallowRef<number[]>([])
const panel = ref(''),
  hidden = ref(false),
  tracking = ref(false),
  inherit = ref(true)
const active = ref(0),
  radius = ref(88),
  map = ref(0),
  location = ref('Sun lagoon'),
  zoom = ref(1)
const seed = ref(Math.floor(Math.random() * 1e8)),
  mode = ref<Mode>('Sandbox'),
  challenge = ref(0)
const design = shallowRef(template()),
  rival = shallowRef(template(3)),
  draft = shallowRef(design.value)
const settings = ref({ ...defaultSettings }),
  strainId = ref(0),
  query = ref(''),
  onlyAlive = ref(true)
const message = ref(''),
  fatal = ref(''),
  saveLabel = ref('Local')
const code = ref(''),
  room = ref(''),
  seat = ref(0),
  count = ref(0),
  online = ref(false),
  roomMode = ref(''),
  connecting = ref(false)
const remembered = ref<string[]>([]),
  replay = ref(false),
  background = ref(false)
const slots = ['Autosave', 'World 1', 'World 2', 'World 3', 'Checkpoint A', 'Checkpoint B', 'Checkpoint C']
const saved = ref<Record<string, string>>({})
const tabs = [
  ['Lab', 'flask-round-bottom-outline'],
  ['Life', 'family-tree'],
  ['World', 'earth'],
  ['Archive', 'archive-outline'],
  ['Play', 'controller-classic-outline']
]
const icons = [
  'cursor-default-outline',
  'sprout',
  'terrain',
  'fire',
  'snowflake',
  'waves',
  'radioactive',
  'dna',
  'virus-outline',
  'meteor',
  'shield-outline',
  'plus-circle-outline'
]
const hints = [
  'Tap a swimmer to inspect · Drag to pan',
  'Grow edible algae',
  'Toggle a rock barrier',
  'Heat the water',
  'Chill the water',
  'Drag to direct a current',
  'Raise local mutation rates',
  'Mutate swimmers now',
  'Spread an infection',
  'Strike the habitat',
  'Toggle protection',
  'Place your lab design'
]
const modeText = [
  'Paint habitats, experiment and release custom organisms.',
  'Raise one founder to generation 100 without intervention.',
  'Choose a goal. Habitat editing is disabled.',
  'Two lineages compete for 120 seconds. Most survivors win.'
]
const speeds = [0, 1, 2, 5, 10, 50]
const population = computed(() => s.value?.animals.length ?? 0)
const living = computed(() => s.value?.strains.filter((v) => v.pop > 0) ?? [])
const animal = computed(() => s.value?.animals.find((a) => a.id === selected.value))
const strain = computed(() => s.value?.strains[strainId.value])
const current = computed(() => s.value?.strains[animal.value?.group ?? -1])
const almanac = computed(() =>
  (onlyAlive.value ? living.value : (s.value?.strains ?? []))
    .filter((v) => v.name.toLowerCase().includes(query.value.toLowerCase()))
    .sort((a, b) => b.pop - a.pop || b.id - a.id)
    .slice(0, 100)
)
const editable = computed(() => s.value?.mode === 'Sandbox' && !replay.value)
const objective = computed(() => {
  const world = s.value
  if (!world) return 'Seeding the ocean…'
  if (world.result) return world.result
  if (world.mode === 'Arena') {
    const left = living.value.reduce((v, k) => v + (k.team === 0 ? k.pop : 0), 0)
    return (
      'A · ' +
      left +
      '   vs   B · ' +
      (world.animals.length - left) +
      '   /   ' +
      Math.ceil(120 - world.tick / HZ) +
      's'
    )
  }
  if (world.mode === 'Challenge') return goals[world.challenge]
  if (world.mode === 'Evolution')
    return (
      'Generation ' + world.record + ' / 100 · ' + (world.record >= 100 ? 'Goal reached' : 'One ancestor')
    )
  return world.events[0]
})
const ancestry = computed(() => {
  const all = s.value?.strains ?? [],
    chain = []
  let v = strain.value
  while (v && chain.length < 80) {
    chain.unshift(v)
    v = all[v.parent]
  }
  return chain
})
const personal = computed(() => {
  const w = s.value,
    items = []
  if (!w || !animal.value) return []
  let i = animal.value.id
  for (let k = 0; k < 32 && i; k++) {
    items.unshift(i)
    i = w.parents[i] ?? 0
  }
  return items
})
const elapsed = computed(() => {
  const seconds = Math.floor((s.value?.tick ?? 0) / HZ)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
})
let worker: Worker | undefined,
  scope: Microscope,
  frame = 0,
  lastPaint = 0,
  lastSave = 0,
  toastTimer: ReturnType<typeof setTimeout>,
  closed = false
let socket: WebSocket | undefined,
  wasRunning = 0
let drag: { id: number; x: number; y: number; start: Point; moved: boolean; pan: boolean } | undefined
let solo: State | undefined
const history: State[] = []
const playIndex = ref(0), playing = ref(false)
let present: State | undefined, playback: ReturnType<typeof setInterval> | undefined
let lastChange = 0, keepHistory = false
function send(m: Request) {
  worker?.postMessage(m)
}
function notify(t: string) {
  message.value = t
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (message.value = ''), 4400)
}
function toggle(name: string) {
  if (replay.value) {
    resumePresent()
    if (!name || name === 'Archive') return
  }
  panel.value = panel.value === name ? '' : name
  if (name === 'Lab') draft.value = design.value
  if (name === 'Life') strainId.value = animal.value?.group ?? living.value[0]?.id ?? 0
  if (name) void playSfx('ui.click')
}
function choose(id: number, follow = false) {
  selected.value = id
  tracking.value = follow
  send({ op: 'select', id, follow: inherit.value })
  if (id) {
    panel.value = 'Inspect'
    active.value = 0
  }
}
function switchTool(i: number) {
  active.value = i
  if (i !== 0) {
    tracking.value = false
    panel.value = ''
  }
}
function findLife(id: number) {
  const a = s.value?.animals.find((v) => v.group === id)
  if (a) {
    choose(a.id, true)
    scope.z = Math.max(scope.z, 2)
  }
}
function edit(dna: DNA) {
  draft.value = dna
  panel.value = 'Lab'
}
function founder(d: DNA) {
  design.value = d
  panel.value = 'Play'
  notify(d.name + ' chosen for the next world')
}
function release(d: DNA) {
  design.value = d
  switchTool(11)
  notify('Tap the water to release ' + d.name)
}
function frameReceived(f: Frame) {
  const w = f.state
  if (!f.reset && s.value) {
    const before = s.value
    for (const v of f.updates) {
      before.strains[v.id] = { ...v, dna: before.strains[v.id]!.dna }
    }
    before.strains.push(...w.strains)
    w.strains = before.strains
    before.parents.push(...w.parents)
    w.parents = before.parents
  } else {
    if (!keepHistory) history.length = 0
    keepHistory = false
    lastSave = w.tick
    lastChange = w.tick
    tracking.value = false
    strainId.value = 0
    active.value = 0
    settings.value = { ...w.settings }
    seed.value = w.seed
    mode.value = w.mode
    challenge.value = w.challenge
    if (!online.value && w.strains[0]) {
      design.value = w.strains[0].dna
      if (w.mode === 'Arena' && w.strains[1]) rival.value = w.strains[1].dna
    }
  }
  if (f.selected !== selected.value && !f.selected && panel.value === 'Inspect') panel.value = 'Life'
  selected.value = f.selected
  signals.value = f.signals
  speed.value = f.speed
  s.value = w
  scope.update(w, f.reset)
  if (!online.value) {
    if (w.tick - lastChange >= HZ * 12 || !history.length) {
      lastChange = w.tick
      // Each frame replaces whole strain records. DNA and previous frames stay immutable.
      history.push({ ...w, strains: w.strains.slice(), parents: w.parents.slice() })
      if (history.length > 10) history.shift()
    }
    if (w.tick - lastSave >= HZ * 20 || (w.result && lastSave !== w.tick)) {
      lastSave = w.tick
      persist('Autosave')
    }
    const awards = w.awards.filter((a) => !remembered.value.includes(a))
    if (awards.length) {
      remembered.value.push(...awards)
      void write('discoveries', [...remembered.value]).catch(() => {})
      notify('Discovery · ' + awards[0])
      void playSfx('countdown.go')
    }
  }
  emit('score', w.record)
}
async function persist(slot: string, world = s.value) {
  if (tv || !world || online.value) return
  const label = world.mode + ' · Gen ' + world.record + ' · ' + world.animals.length + ' alive'
  try {
    // Strain and ancestry arrays are appended to in place on subsequent frames.
    const snapshot = structuredClone(world)
    await write(slot, snapshot)
    saved.value[slot] = label
    await write('slots', { ...saved.value })
    saveLabel.value = 'Saved'
    if (slot !== 'Autosave') notify('Saved ' + slot)
  } catch {
    saveLabel.value = 'Save failed'
    notify('Storage unavailable · export the world to keep it')
  }
}
function autosave() {
  void persist('Autosave', present ?? s.value)
}
function restore(world: State) {
  if (!validWorld(world)) {
    notify('Invalid EvoSim world')
    return
  }
  stopPlayback()
  present = undefined
  replay.value = false
  panel.value = ''
  active.value = 0
  send({ op: 'restore', state: world })
  notify('Restored paused · press 1× to continue')
}
async function load(slot: string) {
  try {
    const world = await read<State>(slot)
    if (world) {
      if (s.value) await persist('Checkpoint C')
      restore(world)
    }
  } catch {
    notify('Could not read that save')
  }
}
function stopPlayback() {
  clearInterval(playback)
  playing.value = false
}
function preview(n: number) {
  const snapshot = history[n]
  if (!snapshot || online.value || socket) return
  if (!replay.value) {
    send({ op: 'speed', speed: 0 })
    present = s.value
  }
  playIndex.value = n
  replay.value = true
  s.value = snapshot
  scope.update(snapshot, false)
  selected.value = 0
  tracking.value = false
}
function timeLapse() {
  if (playing.value) return stopPlayback()
  if (!replay.value || playIndex.value === history.length - 1) preview(0)
  playing.value = true
  playback = setInterval(() => {
    if (playIndex.value + 1 < history.length) preview(playIndex.value + 1)
    if (playIndex.value + 1 >= history.length) stopPlayback()
  }, 750)
}
function resumePresent() {
  if (!present) return
  keepHistory = true
  restore(present)
}
function branch() {
  if (!present || !s.value) return
  void persist('Checkpoint C', present)
  restore(s.value)
}
function experiment(): Start {
  return {
    seed: Math.floor(clamp(Number(seed.value) || 1, 1, 2147483647)),
    mode: mode.value,
    challenge: challenge.value,
    dna: design.value,
    rival: rival.value,
    settings: mode.value === 'Sandbox' ? { ...settings.value } : { ...defaultSettings }
  }
}
async function start() {
  if (online.value || replay.value) return
  if (s.value) await persist('Checkpoint C')
  send({ op: 'start', options: experiment() })
  panel.value = ''
  map.value = 0
  notify('New ' + mode.value + ' · previous world in Checkpoint C')
}
async function importFile(e: Event) {
  const input = e.target as HTMLInputElement,
    f = input.files?.[0]
  if (!f) return
  try {
    if (f.size > 50000000) throw Error()
    const data = JSON.parse(await f.text())
    if (validWorld(data)) {
      await persist('Checkpoint C')
      restore(data)
    } else if (validExperiment(data)) {
      seed.value = data.seed
      mode.value = data.mode
      challenge.value = clamp(Math.trunc(data.challenge ?? 0), 0, goals.length - 1)
      design.value = data.dna ?? template()
      rival.value = data.rival ?? template(3)
      settings.value = data.settings ?? { ...defaultSettings }
      panel.value = 'Play'
      notify('Experiment loaded · start when ready')
    } else throw Error()
  } catch {
    notify('Choose a valid EvoSim world or experiment')
  }
  input.value = ''
}
function configure() {
  if (!online.value && editable.value) send({ op: 'settings', settings: { ...settings.value } })
}
function rate(n: number) {
  if (!online.value && !replay.value) send({ op: 'speed', speed: n })
}
const { opened, ticket } = useNight()
const { met } = useRatings()
function connect(create?: 'Arena' | 'Sandbox') {
  if (socket) return
  connecting.value = true
  const ws = (socket = new WebSocket(
    (window.location.protocol === 'https:' ? 'wss://' : 'ws://') + window.location.host + '/evoroom'
  ))
  ws.onopen = () =>
    ws.send(JSON.stringify({ create, tv, join: room.value.trim().toUpperCase(), dna: design.value }))
  ws.onmessage = (e) => {
    if (socket !== ws) return
    const m = JSON.parse(e.data)
    if (m.error) {
      notify(m.error)
      leave()
      return
    }
    if (m.code) {
      code.value = m.code
      if (create) opened('evosim', m.code, tv)
      roomMode.value = m.mode
      seat.value = m.seat
      connecting.value = false
    }
    if (typeof m.count === 'number') {
      count.value = m.count
      met(m.count)
      if (tv && !count.value) online.value = false
    }
    if (m.start) {
      solo = s.value
      autosave()
      online.value = true
      hidden.value = tv
      panel.value = ''
      send({ op: 'start', options: m.start, online: true })
    }
    if (m.steps && online.value) send({ op: 'steps', steps: m.steps, brushes: m.brushes })
  }
  ws.onclose = () => {
    if (ws === socket) {
      leave()
      notify('Room disconnected')
    }
  }
}
function startRoom() {
  socket?.send(JSON.stringify({ start: true }))
}
function leave() {
  opened('evosim')
  const ws = socket
  socket = undefined
  ws?.close()
  code.value = ''
  connecting.value = false
  if (online.value && solo) {
    restore(solo)
    solo = undefined
  }
  online.value = false
}
function point(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  return scope.point(e.clientX - r.left, e.clientY - r.top)
}
function paint(p: Point, angle = 0) {
  if (!editable.value || !active.value) return
  const brush: Brush = {
    ...p,
    angle,
    tool: active.value,
    radius: radius.value,
    dna: active.value === 11 ? design.value : undefined
  }
  if (online.value) socket?.send(JSON.stringify({ brush }))
  else send({ op: 'paint', brush })
}
function down(e: PointerEvent) {
  if (drag || !s.value || replay.value) return
  const p = point(e)
  if (e.button === 2) {
    choose(scope.nearest(p)?.id ?? 0)
    return
  }
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    start: p,
    moved: false,
    pan: e.shiftKey || !active.value || e.button === 1
  }
  canvas.value!.setPointerCapture(e.pointerId)
  if (!drag.pan && active.value !== 5) paint(p)
}
function move(e: PointerEvent) {
  const p = point(e)
  scope.cursor = p
  if (!drag || drag.id !== e.pointerId) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 4) return
  drag.moved = true
  if (drag.pan) {
    tracking.value = false
    scope.x -= dx / scope.z
    scope.y -= dy / scope.z
  } else if ([1, 3, 4, 5, 6].includes(active.value) && performance.now() - lastPaint > 75) {
    paint(p, Math.atan2(dy, dx))
    lastPaint = performance.now()
  }
  drag.x = e.clientX
  drag.y = e.clientY
}
function up(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const p = point(e)
  if (!drag.moved && drag.pan) {
    const a = scope.nearest(p)
    if (a) choose(a.id)
    else {
      choose(0)
      panel.value = ''
    }
  }
  if (!drag.pan && active.value === 5) paint(drag.start, Math.atan2(p.y - drag.start.y, p.x - drag.start.x))
  drag = undefined
}
function scroll(e: WheelEvent) {
  const r = canvas.value!.getBoundingClientRect()
  scope.zoom(e.deltaY < 0 ? 1.15 : 0.87, e.clientX - r.left, e.clientY - r.top)
}
function jump(e: PointerEvent) {
  const r = mini.value!.getBoundingClientRect()
  tracking.value = false
  scope.x = ((e.clientX - r.left) * W) / r.width
  scope.y = ((e.clientY - r.top) * H) / r.height
}
function key(e: KeyboardEvent) {
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLSelectElement ||
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return
  if (e.key === 'Escape' && (panel.value || hidden.value)) {
    hidden.value = false
    toggle('')
    return
  }
  if (['p', 'P', 'Escape'].includes(e.key)) rate(speed.value ? 0 : 1)
  if (e.key.toLowerCase() === 'h') hidden.value = !hidden.value
  if (e.key === '.' && !online.value && !replay.value) send({ op: 'step' })
}
function visibility() {
  if (document.hidden) {
    autosave()
    if (!background.value && !online.value && !replay.value) {
      wasRunning = speed.value
      rate(0)
    }
  } else if (wasRunning) {
    rate(wasRunning)
    wasRunning = 0
  }
}
function render(t: number) {
  if (s.value) {
    scope.draw(
      s.value,
      selected.value,
      tracking.value,
      map.value,
      radius.value,
      active.value,
      t,
      hidden.value
    )
    location.value = habitats[s.value.land[tile(scope.x, scope.y)]!.zone]![0]
    zoom.value = scope.z
  }
  frame = requestAnimationFrame(render)
}
const plays = usePlays()
watch(() => !speed.value && !online.value, still => plays.rest('speed', still))
onMounted(async () => {
  if (!tv) plays.begin('evosim')
  scope = new Microscope(canvas.value!.getContext('2d')!, mini.value!.getContext('2d')!)
  worker = new Worker(new URL('../../games/evosim/worker.ts', import.meta.url), { type: 'module' })
  worker.onerror = () => {
    fatal.value = 'The simulation stopped. Reload to restore your last save.'
  }
  worker.onmessage = ({ data: f }: MessageEvent<Frame>) => {
    if (!replay.value) frameReceived(f)
  }
  let existing: State | undefined
  try {
    existing = await read<State>('Autosave')
    saved.value = (await read<Record<string, string>>('slots')) ?? {}
    remembered.value = (await read<string[]>('discoveries')) ?? []
  } catch {
    notify('Local storage unavailable')
  }
  if (closed) return
  if (existing && validWorld(existing)) restore(existing)
  else send({ op: 'start', options: experiment() })
  frame = requestAnimationFrame(render)
  window.addEventListener('keydown', key)
  window.addEventListener('pagehide', autosave)
  document.addEventListener('visibilitychange', visibility)
  if (route.query.create || typeof route.query.join === 'string') {
    panel.value = 'Play'
    if (typeof route.query.join === 'string') {
      room.value = route.query.join
      connect()
    } else if (tv) connect(route.query.arena === '1' ? 'Arena' : 'Sandbox')
  }
  try {
    const { makeSprites } = await import('~/games/evosim/sprites')
    if (closed) return
    const renderer = await makeSprites(overlay.value!)
    if (closed) renderer.destroy()
    else scope.sprites = renderer
  } catch {
    /* Canvas draws the same genomes if WebGL is unavailable. */
  }
})
onBeforeUnmount(() => {
  plays.leave()
  plays.rest('speed', false)
  opened('evosim')
  closed = true
  stopPlayback()
  autosave()
  worker?.terminate()
  socket?.close()
  socket = undefined
  cancelAnimationFrame(frame)
  clearTimeout(toastTimer)
  scope?.sprites?.destroy()
  window.removeEventListener('keydown', key)
  window.removeEventListener('pagehide', autosave)
  document.removeEventListener('visibilitychange', visibility)
})
</script>
<template>
  <TvLobby v-if="tv && code && !online" :code="code" :count="count" :tip="roomMode === 'Arena' ? 'Two phones, two swimmers. Race your designs.' : 'Share one ocean with two to four phones. Change the habitat together.'">
    <Button v-if="count >= 2" @click="startRoom">Start room</Button>
    <Button v-else-if="!count" @click="leave(); connect(roomMode === 'Arena' ? 'Sandbox' : 'Arena')">Switch to {{ roomMode === 'Arena' ? 'sandbox' : 'arena' }}</Button>
  </TvLobby>
  <section class="evo">
    <header v-show="!hidden">
      <div class="row brand">
        <Icon name="mdi:atom-variant" /><b>EvoSim</b><small>{{ online ? 'Live' : s?.mode }}</small>
      </div>
      <div class="counters">
        <span
          ><b>{{ population }}</b> alive</span
        ><span
          ><b>{{ living.length }}</b> strains</span
        ><span
          >Gen <b>{{ s?.record }}</b></span
        ><span>{{ elapsed }}</span>
      </div>
      <div v-if="!online && !replay" class="row clock">
        <button
          v-for="n in speeds"
          :key="n"
          :aria-label="n ? n + '× speed' : 'Pause'"
          :class="{ on: speed === n }"
          @click="rate(n)"
        >
          {{ n ? n + '×' : 'Ⅱ' }}
        </button>
        <button title="Single step (.)" @click="send({ op: 'step' })">
          <Icon name="mdi:step-forward" />
        </button>
      </div>
      <button v-else-if="online" @click="leave">Leave · {{ count }} {{ count === 1 ? 'player' : 'players' }}</button>
      <button v-else @click="branch">Branch here</button>
    </header>
    <div class="field">
      <div class="water">
        <canvas
          ref="canvas"
          class="map"
          aria-label="EvoSim ocean"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="up"
          @pointercancel="drag = undefined"
          @pointerleave="scope.cursor = undefined"
          @wheel.prevent="scroll"
          @contextmenu.prevent
        />
        <canvas ref="overlay" class="sprites" />
        <div v-show="!hidden" class="hud">
          <div class="badge">
            {{ location }} <span>· {{ zoom.toFixed(1) }}×</span>
          </div>
          <div class="notice" :class="{ alert: !!s?.result }">
            {{
              fatal ||
              message ||
              (replay ? 'History preview' : s?.result || (!speed ? 'Paused · 1× to resume' : objective))
            }}
          </div>
          <div class="camera">
            <button title="Fullscreen" @click="emit('fullscreen')">
              <Icon :name="isFullscreen ? 'mdi:fullscreen-exit' : 'mdi:fullscreen'" />
            </button>
            <button title="Zoom in" @click="scope.zoom(1.3)">+</button>
            <button title="Zoom out" @click="scope.zoom(0.77)">−</button>
            <button
              title="Center habitat"
              @click="tracking = false; scope.reset()"
            >
              <Icon name="mdi:crosshairs-gps" />
            </button>
            <button title="Cinema (H)" @click="hidden = true"><Icon name="mdi:eye-outline" /></button>
          </div>
          <canvas ref="mini" width="192" height="128" class="mini" aria-label="Minimap" @pointerdown="jump" />
          <div class="hint">{{ hints[active] }}</div>
          <select v-model.number="map" class="layer" aria-label="Map overlay">
            <option v-for="(label, i) in maps" :key="label" :value="i">{{ label }}</option>
          </select>
        </div>
        <button v-if="hidden" class="back" @click="hidden = false">Show HUD</button>
      </div>
      <aside v-if="panel && !hidden && s" :key="panel">
        <div class="row spread">
          <h3>{{ panel === 'Life' ? 'Tree of life' : panel === 'Lab' ? 'Creature lab' : panel }}</h3>
          <button aria-label="Close panel" @click="toggle('')">✕</button>
        </div>
        <CreatureLab
          v-if="panel === 'Lab'"
          :dna="draft"
          :can-release="editable"
          @use="founder"
          @release="release"
          @rival="rival = $event; panel = 'Play'; notify('Rival selected')"
        />
        <div v-if="panel === 'Inspect' && animal && current" class="stack">
          <h2 :style="{ color: 'hsl(' + current.dna.hue + ' 80% 75%)' }">
            {{ current.name }} #{{ animal.id }}
          </h2>
          <div class="row spread">
            <strong>{{ animal.behavior }}</strong
            ><span>Gen {{ animal.gen }} · {{ (animal.age / HZ).toFixed(1) }}s</span>
          </div>
          <progress :value="animal.energy" :max="traits(current.dna).max" />
          <small>{{ animal.energy.toFixed(1) }} energy · −{{ (animal.cost * HZ).toFixed(1) }}/s upkeep</small>
          <div class="row metrics">
            <span>{{ animal.kids }} children</span><span>{{ animal.meals }} meals</span
            ><span>{{ animal.kills }} kills</span>
          </div>
          <div class="row">
            <button :class="{ on: tracking }" @click="tracking = !tracking">Track</button
            ><button @click="edit(current.dna)">Edit copy</button
            ><button @click="toggle('Life')">Lineage</button>
          </div>
          <label
            ><input
              v-model="inherit"
              type="checkbox"
              @change="send({ op: 'select', id: selected, follow: inherit })"
            >
            Follow descendants</label
          >
          <small
            >Target ·
            {{
              animal.target > 0
                ? '#' + animal.target
                : animal.target < 0
                  ? 'Algae patch ' + (-animal.target - 1)
                  : 'None'
            }}
            · {{ current.change }}</small
          >
          <h4>Neural activity</h4>
          <BrainPanel :brain="current.dna.brain" :signals="signals" />
          <small>Mint excites · coral inhibits · larger nodes show stronger signals.</small>
          <h4>Direct ancestors</h4>
          <small>{{ personal.map((i) => '#' + i).join(' → ') }}</small>
        </div>
        <div v-if="panel === 'Life'" class="stack">
          <template v-if="strain">
            <div class="path">
              <button
                v-for="v in ancestry"
                :key="v.id"
                :class="{ on: v.id === strainId }"
                @click="strainId = v.id"
              >
                {{ v.name }}
              </button>
            </div>
            <div class="row"><StrainPortrait :dna="strain.dna" /><h2>{{ strain.name }}</h2></div>
            <small
              >{{ strain.change }} · {{ strain.dna.cells.length }} cells ·
              {{ strain.dna.brain.wires.length }} connections</small
            >
            <div class="row metrics">
              <span>{{ strain.pop }} alive</span><span>{{ strain.peak }} peak</span
              ><span>Gen {{ strain.record }}</span>
            </div>
            <p>
              {{ strain.births }} births · {{ strain.deaths }} deaths ·
              {{
                strain.deaths
                  ? (strain.lifetime / HZ / strain.deaths).toFixed(1) + 's mean lifespan'
                  : 'No deaths yet'
              }}
            </p>
            <p>
              {{ habitats[strain.zone]![0] }} ·
              {{
                traits(strain.dna).spike ? 'Hunter' : traits(strain.dna).leaf ? 'Photosynthetic' : 'Grazer'
              }}
              · since {{ Math.floor(strain.born / HZ) }}s
            </p>
            <strong v-if="strain.extinct >= 0"
              >Extinct at {{ Math.floor(strain.extinct / HZ) }}s · {{ strain.cause }}</strong
            >
            <div class="row">
              <button v-if="strain.pop" @click="findLife(strain.id)">Find</button>
              <button @click="edit(strain.dna)">Clone to lab</button>
              <button v-if="editable" @click="release(strain.dna)">
                {{ strain.pop ? 'Release' : 'Revive' }}
              </button>
            </div>
            <div class="path">
              <button
                v-for="v in s.strains.filter((v) => v.parent === strainId)"
                :key="v.id"
                @click="strainId = v.id"
              >
                ↳ {{ v.name }}
              </button>
            </div>
          </template>
          <h4>Encyclopedia · {{ s.strains.length }} strains</h4>
          <input v-model="query" placeholder="Find a strain" aria-label="Search tree" >
          <label><input v-model="onlyAlive" type="checkbox" > Living only · top 100 matches</label>
          <button
            v-for="v in almanac"
            :key="v.id"
            class="row spread"
            :class="{ on: v.id === strainId }"
            @click="strainId = v.id"
          >
            <span :style="{ color: 'hsl(' + v.dna.hue + ' 80% 75%)' }">{{ v.name }}</span><small>{{
              v.pop || 'Extinct'
            }}</small>
          </button>
        </div>
        <div v-if="panel === 'World'" class="stack">
          <h4>Population · last {{ s.history.length }} samples</h4>
          <svg viewBox="0 0 300 94" class="history" aria-label="Population and hunters over time">
            <polyline
              v-for="series in ['pop', 'hunters'] as const"
              :key="series"
              fill="none"
              stroke-width="2"
              :stroke="series === 'pop' ? '#65f6cd' : '#ff967a'"
              :points="
                s.history
                  .map((v, i) =>
                    [
                      (i * 300) / Math.max(1, s!.history.length - 1),
                      90 - (v[series] * 85) / Math.max(50, ...s!.history.map((p) => p.pop))
                    ].join(',')
                  )
                  .join(' ')
              "
            />
          </svg>
          <small>Mint · all swimmers &nbsp; Coral · hunters</small>
          <div class="row metrics">
            <span>{{ s.births }} births</span><span>{{ s.deaths }} deaths</span
            ><span>{{ s.shares }} gifts</span>
          </div>
          <template v-if="editable && !online">
            <h4>Experiment settings</h4>
            <label
              v-for="[k, min, max, step] in [
                ['mutation', 0, 1, 0.01],
                ['metabolism', 0.1, 4, 0.1],
                ['growth', 0, 6, 0.1],
                ['nutrition', 0.1, 4, 0.1],
                ['capacity', 50, 5000, 50]
              ] as const"
              :key="k"
            >
              {{ k }}
              <input
                v-model.number="settings[k]"
                type="range"
                :min="min"
                :max="max"
                :step="step"
                @input="configure"
              ><b>{{ settings[k] }}</b>
            </label>
          </template>
          <label v-if="!online"
            ><input v-model="background" type="checkbox" > Keep running in background</label
          >
          <h4>Discoveries · {{ remembered.length }}</h4>
          <small>{{ remembered.join(' · ') || 'Let a founder divide to unlock the first discovery.' }}</small>
          <h4>Event log</h4>
          <small v-for="(event, i) in s.events" :key="i">{{ event }}</small>
        </div>
        <div v-if="panel === 'Archive'" class="stack">
          <template v-if="!online">
            <h4>Time machine</h4>
            <small
              >Last ten snapshots, about 12 simulation seconds apart. Preview pauses play. Branch to keep a
              past state.</small
            >
            <input
              :value="replay ? playIndex : history.length - 1"
              :max="Math.max(0, history.length - 1)"
              type="range"
              min="0"
              aria-label="History preview"
              :disabled="!!code || connecting"
              @input="preview(Number(($event.target as HTMLInputElement).value))"
            >
            <div class="row">
              <button :disabled="!!code || connecting || history.length < 2" @click="timeLapse">
                {{ playing ? 'Stop' : 'Time-lapse' }}
              </button>
              <button v-if="replay" @click="resumePresent">Return to present</button>
            </div>
            <small v-if="replay">Branch here to continue from {{ elapsed }}. The present moves to Checkpoint C.</small>
            <h4>{{ saveLabel }} · local worlds</h4>
            <small
              >Auto saves every 20 simulated seconds. Starting or loading a world backs up the current one in
              Checkpoint C.</small
            >
            <div v-for="slot in slots" :key="slot" class="row spread">
              <div>
                <b>{{ slot }}</b
                ><small>{{ saved[slot] || 'Empty' }}</small>
              </div>
              <button v-if="slot !== 'Autosave'" :disabled="replay" @click="persist(slot)">Save</button>
              <button v-if="saved[slot]" :disabled="replay" @click="load(slot)">Load</button>
            </div>
            <button @click="download('evosim-' + s.seed, s)">Export current world</button>
            <button @click="download('experiment-' + seed, experiment())">Export new-world settings</button>
            <label class="file"
              >Import world or experiment<input hidden type="file" :disabled="replay" accept=".json" @change="importFile"
            ></label>
          </template>
          <p v-else>Rooms are temporary. Clone a swimmer to your local genome library to keep it.</p>
        </div>
        <div v-if="panel === 'Play'" class="stack">
          <template v-if="!online && !code && !connecting">
            <h4>New world</h4>
            <div class="grid2">
              <button v-for="name in modes" :key="name" :class="{ on: mode === name }" @click="mode = name">
                {{ name }}
              </button>
            </div>
            <p>{{ modeText[modes.indexOf(mode)] }}</p>
            <select v-if="mode === 'Challenge'" v-model.number="challenge" aria-label="Challenge">
              <option v-for="(g, i) in goals" :key="g" :value="i">{{ g }}</option>
            </select>
            <label
              >Seed <input v-model.number="seed" type="number" min="1" max="2147483647" ><button
                @click="seed = Math.floor(Math.random() * 1e8)"
              >
                Roll
              </button></label
            >
            <button @click="edit(design)">Founder · {{ design.name }} → Lab</button>
            <button v-if="mode === 'Arena'" @click="edit(rival)">Rival · {{ rival.name }} → Lab</button>
            <button class="primary" :disabled="replay" @click="start">Start {{ mode }}</button>
            <small>Current world moves to Checkpoint C.</small>
            <h4>Multiplayer</h4>
            <p>
              Bring your founder into a shared sandbox for 2–4 people, or race another player's genome in a
              two-minute arena.
            </p>
            <div class="row">
              <button :disabled="replay" @click="connect('Sandbox')">Host sandbox</button
              ><button :disabled="replay" @click="connect('Arena')">Host arena</button>
            </div>
            <div class="row">
              <input v-model="room" aria-label="Room code" placeholder="EVO-12345" maxlength="9" ><button
                :disabled="replay || room.length !== 9"
                @click="connect()"
              >
                Join
              </button>
            </div>
          </template>
          <template v-else>
            <h3>{{ code ? ticket(code).code : 'Connecting…' }}</h3>
            <p>{{ roomMode }} · {{ count }} joined · Seat {{ seat + 1 }}</p>
            <small>Share your code before starting. Leaving restores solo play.</small>
            <button v-if="!online && seat === 0" :disabled="count < 2" @click="startRoom">Start room</button>
            <button @click="leave">Leave room</button>
          </template>
        </div>
      </aside>
    </div>
    <footer v-show="!hidden">
      <div v-if="editable" class="tools">
        <button
          v-for="(name, i) in tools"
          :key="name"
          :aria-label="name"
          :title="name + ' · ' + hints[i]"
          :class="{ on: active === i }"
          @click="switchTool(i)"
        >
          <Icon :name="'mdi:' + icons[i]" /><span>{{ name }}</span>
        </button>
      </div>
      <label v-if="active && editable && active !== 11" class="size"
        >Radius<input v-model.number="radius" type="range" min="24" max="260" aria-label="Brush radius"
      ></label>
      <small v-if="!editable">{{ objective }}</small>
      <nav>
        <button
          v-for="[name, icon] in tabs"
          :key="name"
          :class="{ on: panel === name }"
          @click="toggle(name!)"
        >
          <Icon :name="'mdi:' + icon" />{{ name }}
        </button>
      </nav>
    </footer>
  </section>
</template>
<style scoped>
.evo {
  --panel: #0a1a29;
  --line: #20384a;
  --ink: #d7e8f4;
  --dim: #94b1c7;
  --mint: #73f5cf;
  --coral: #ffb38f;
  position: relative;
  display: flex;
  flex-direction: column;
  container-type: inline-size;
  height: 100%;
  background: #05121e;
  color: var(--ink);
  font: 500 15px/1.42 var(--font-body);
  isolation: isolate;
  font-variant-numeric: tabular-nums;
}
header,
footer,
.evo :deep(.row),
.counters,
.tools,
nav,
.evo :deep(label) {
  display: flex;
  align-items: center;
  gap: 6px;
}
header,
footer {
  padding: 10px 12px;
  justify-content: space-between;
  background: var(--panel);
  flex-wrap: wrap;
}
header {
  border-bottom: 1px solid var(--line);
}
footer {
  border-top: 1px solid var(--line);
}
.brand {
  font-size: 19px;
  color: var(--mint);
  letter-spacing: -0.4px;
}
.brand small {
  border-radius: 16px;
  background: #1a3849;
  padding: 3px 9px;
  margin-left: 4px;
  letter-spacing: 0;
}
.counters {
  gap: 20px;
  color: var(--dim);
}
.counters b {
  color: var(--ink);
  font-size: 16px;
}
.evo :deep(button),
.evo :deep(input:not([type='range'], [type='checkbox'], [type='file'])),
.evo :deep(select),
.evo :deep(.file) {
  background: #102537;
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  min-height: 36px;
  padding: 7px 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}
.evo :deep(input),
.evo :deep(select) {
  min-width: 0;
  max-width: 100%;
  accent-color: var(--mint);
}
.evo :deep(input:not([type='checkbox'])),
.evo :deep(label input[type='range']) {
  flex: 1;
}
.evo :deep(button:hover:not(:disabled)),
.evo :deep(button.on),
.evo :deep(.file:hover) {
  color: var(--mint);
  border-color: #57bfa9;
  background: #123d40;
}
.evo :deep(button:disabled) {
  opacity: 0.42;
  cursor: default;
}
.evo :deep(button.primary) {
  color: #062725;
  background: var(--mint);
}
.evo :deep(.iconify) {
  font-size: 19px;
  flex-shrink: 0;
}
.brand .iconify {
  font-size: 27px;
}
.evo :deep(small) {
  color: var(--dim);
  font-size: 12px;
  display: block;
}
.field {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
}
.water {
  position: relative;
  overflow: hidden;
  flex: 1;
  min-width: 0;
}
.map,
.sprites,
.hud {
  width: 100%;
  height: 100%;
  position: absolute;
  inset: 0;
  touch-action: none;
}
.map {
  cursor: crosshair;
}
.sprites,
.hud {
  pointer-events: none;
}
.hud > * {
  position: absolute;
  pointer-events: auto;
}
.back,
.hud .badge,
.hud .notice,
.hint,
.camera,
.mini,
.layer {
  background: #04131ed9;
  border: 1px solid #649cb53d;
  border-radius: 10px;
  backdrop-filter: blur(8px);
}
.hud .badge,
.hud .notice,
.hint {
  padding: 8px 13px;
  font-size: 13px;
  pointer-events: none;
}
.badge {
  top: 14px;
  left: 14px;
  color: var(--mint);
}
.badge span {
  color: var(--dim);
}
.hud .notice,
.hint {
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  max-width: 85%;
  width: max-content;
}
.hud .notice {
  top: 14px;
  color: var(--coral);
  max-width: 52%;
}
.hint {
  bottom: 14px;
}
.camera {
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px;
}
.camera button {
  width: 35px;
  font-size: 18px;
}
.mini {
  width: 142px;
  bottom: 14px;
  left: 14px;
  cursor: crosshair;
}
.layer,
.back {
  right: 14px;
  bottom: 14px;
  position: absolute;
}
.tools button,
nav button {
  flex-direction: column;
  padding: 6px 5px;
  gap: 3px;
  font-size: 11px;
  min-width: 42px;
}
.tools button {
  color: #abd2df;
  background: #0b1c2a;
  border-color: transparent;
}
nav button {
  min-width: 55px;
}
.size {
  max-width: 130px;
  font-size: 12px;
}
aside {
  background: var(--panel);
  overflow-y: auto;
  overscroll-behavior: contain;
  border-left: 1px solid var(--line);
  width: 340px;
  padding: 16px;
}
.evo :deep(.stack) {
  display: flex;
  flex-direction: column;
  gap: 11px;
  margin-top: 12px;
}
.evo :deep(.spread) {
  justify-content: space-between;
}
.evo :deep(.metrics) {
  background: #061523;
  border-radius: 10px;
  padding: 10px;
  font-size: 12px;
  color: var(--mint);
  justify-content: space-between;
}
.evo :deep(h3) {
  font-size: 18px;
}
.evo :deep(h2) {
  font-size: 19px;
}
.evo :deep(h4) {
  color: var(--mint);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 1.6px;
  margin-top: 9px;
}
.evo :deep(.grid3),
.grid2 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
}
.evo :deep(.grid3 button) {
  font-size: 12px;
  padding: 4px;
}
.grid2 {
  grid-template-columns: 1fr 1fr;
}
aside p {
  font-size: 13px;
  color: var(--dim);
}
progress {
  width: 100%;
  accent-color: var(--mint);
}
.path {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  max-height: 120px;
  overflow: auto;
}
.path button {
  font-size: 11px;
}
.history {
  background: #071521;
  border-radius: 8px;
}
@container (max-width:1100px) {
  .tools,
  nav {
    flex: 1 0 100%;
    gap: 3px;
  }
  .tools button,
  nav button {
    flex: 1;
    min-width: 0;
  }
  nav button {
    flex-direction: row;
  }
  .hud .notice {
    top: 60px;
    max-width: 80%;
  }
  .hint {
    bottom: 60px;
    max-width: 50%;
  }
  .mini {
    width: 105px;
  }
}
@container (max-width:760px) {
  header,
  footer {
    padding: 6px;
    gap: 5px;
  }
  .brand {
    font-size: 15px;
  }
  .brand small,
  .brand .iconify {
    display: none;
  }
  .counters {
    font-size: 11px;
    gap: 7px;
  }
  .counters b {
    font-size: 12px;
  }
  .clock {
    width: 100%;
    justify-content: space-between;
  }
  .clock button {
    padding: 3px 7px;
    flex: 1;
  }
  .tools {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
  }
  .tools button {
    padding: 3px 0;
    font-size: 10px;
  }
  nav button {
    font-size: 11px;
    padding: 3px;
    flex-direction: column;
  }
  aside {
    position: absolute;
    inset-block: 0;
    right: 0;
    width: min(345px, 100%);
    padding: 11px;
    z-index: 2;
  }
  .mini {
    width: 80px;
    bottom: 5px;
    left: 5px;
  }
  .hud .badge,
  .hud .notice,
  .hint {
    font-size: 11px;
    padding: 6px 9px;
  }
  .hud .notice {
    top: 47px;
  }
  .hint {
    bottom: 65px;
    max-width: 75%;
  }
  .camera {
    right: 6px;
  }
  .layer {
    right: 5px;
    bottom: 5px;
  }
  .size {
    position: absolute;
    bottom: 154px;
    left: 8px;
    background: var(--panel);
    padding: 4px;
  }
}
@media (max-height: 540px) {
  .evo header,
  .evo footer {
    padding: 2px;
  }
  .evo .tools button span:not(.iconify),
  .evo .hint,
  .evo .badge,
  .evo .mini {
    display: none;
  }
  .evo .camera {
    flex-direction: row;
    bottom: 3px;
    top: auto;
    transform: none;
  }
  .evo .layer {
    left: 4px;
    right: auto;
    bottom: 3px;
  }
  .evo .hud .notice {
    top: 4px;
  }
}
</style>
