<script setup lang="ts">
import {
  Colony,
  HZ,
  biomes,
  resources,
  castes,
  chambers,
  branches,
  tools,
  colors,
  weather,
  clamp,
  dist,
  type Point,
  type Command
} from '~/games/antcolony/engine'
import { View, pigments } from '~/games/antcolony/view'
import { key, pack, unpack } from '~/games/antcolony/save'

defineProps<{ isFullscreen?: boolean }>()
const route = useRoute()
const tv = useTv()
const emit = defineEmits<{ fullscreen: []; score: [number]; 'game-over': [string | null] }>()
const canvas = ref<HTMLCanvasElement>(),
  overlay = ref<HTMLCanvasElement>()
const g = shallowRef(new Colony())
const { playSfx, startSong, stopSong, isMuted, toggleMute } = useAudio()
const tool = ref(0),
  panel = ref(''),
  below = ref(false),
  heat = ref(false),
  hidden = ref(false),
  following = ref(0)
const tabs = ['Nest', 'Castes', 'Evolve', 'Journal', 'Co-op']
const icons = [
  'sprout',
  'sword-cross',
  'home-import-outline',
  'compass-outline',
  'minus-circle-outline',
  'eraser',
  'hand-back-right-outline',
  'magnify'
]
const labels = [...tools, 'Pan', 'Follow']
const hints = [
  'Draw from a nest to food',
  'Rally soldiers at a target',
  'Mark ants to recall them',
  'Send scouts into the shade',
  'Mark a danger zone',
  'Sweep across trails to remove them',
  'Drag the map',
  'Tap an ant to track it',
  'Tap explored land away from the queen'
]
const resourceIcons = ['cube', 'food-drumstick', 'leaf', 'water', 'dna']
const code = ref(''),
  join = ref(''),
  count = ref(0),
  online = ref(false),
  error = ref(''),
  confirmed = ref(''),
  saveError = ref('')
let view: View,
  frame = 0,
  last = 0,
  elapsed = 0,
  lastUI = 0,
  lastSave = 0,
  lastAwards = 0
let socket: WebSocket | undefined,
  disposed = false,
  sound = false,
  playing = false,
  reported = false
let drag: { id: number; x: number; y: number; pan: boolean } | undefined
function enableSound() {
  sound = true
}
function sync() {
  triggerRef(g)
  following.value = view.follow
  if (g.value.awards.length > lastAwards && sound) void playSfx('countdown.go')
  lastAwards = g.value.awards.length
  if (!g.value.hp && !reported) {
    emit('game-over', null)
    reported = true
  }
  const active = !!(g.value.speed && g.value.hp && sound && !isMuted.value)
  if (active !== playing) {
    playing = active
    if (active) void startSong('antcolony')
    else stopSong()
  }
}
function command(op: string, i = 0, points?: Point[], value?: number) {
  const cmd: Command = { op, i, points, value }
  if (online.value && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ command: cmd }))
  else if (!online.value) g.value.command(cmd)
  if (sound && op !== 'weight') void playSfx(op === 'build' ? 'ui.select' : 'ui.click')
  sync()
}
function restore() {
  try {
    const raw = localStorage.getItem(key)
    g.value = raw ? unpack(raw) : new Colony(Math.floor(Math.random() * 1e9))
    if (raw) save()
  } catch {
    saveError.value = 'Save unavailable · Start fresh to replace it'
    g.value = new Colony()
  }
  reported = false
  lastAwards = g.value.awards.length
}
function save() {
  if (tv || online.value || saveError.value) return
  try {
    localStorage.setItem(key, pack(g.value))
  } catch {
    saveError.value = 'Cannot save in this browser'
  }
}
function loop(t: number) {
  const dt = last ? Math.min(250, t - last) : 0
  last = t
  view.compact = !view.batch && g.value.ants.length > 350
  if (!online.value && g.value.speed && g.value.hp) {
    elapsed = Math.min(500, elapsed + dt * g.value.speed)
    while (elapsed >= 1000 / HZ) {
      g.value.tick()
      elapsed -= 1000 / HZ
    }
  }
  view.render(
    g.value,
    canvas.value!,
    online.value || !g.value.speed || g.value.speed > 1 ? 1 : (elapsed * HZ) / 1000
  )
  if (t - lastUI > 150) {
    sync()
    lastUI = t
  }
  if (t - lastSave > 10000) {
    save()
    lastSave = t
    emit('score', g.value.collected)
  }
  frame = requestAnimationFrame(loop)
}
const { opened, ticket } = useNight()
const { met } = useRatings()
const plays = usePlays()
watch(() => !g.value.speed || !g.value.hp, still => plays.rest('speed', still), { immediate: true })
function connect(create: boolean) {
  if (socket) return
  error.value = ''
  const ws = (socket = new WebSocket(
    (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/colony'
  ))
  ws.onopen = () =>
    ws.send(JSON.stringify(create ? { create: true, tv } : { join: join.value.trim().toUpperCase() }))
  ws.onmessage = (e) => {
    if (socket !== ws) return
    const msg = JSON.parse(e.data)
    if (msg.error) {
      error.value = msg.error
      leave()
      return
    }
    if (msg.code) {
      code.value = msg.code
      if (create) opened('antcolony', msg.code, tv)
    }
    if (typeof msg.count === 'number') {
      count.value = msg.count
      met(msg.count)
      if (tv && !count.value) online.value = false
    }
    if (msg.seed) {
      save()
      online.value = true
      hidden.value = tv
      g.value = new Colony(msg.seed)
      reported = false
      resetView()
      panel.value = ''
    }
    if (msg.steps && online.value) {
      for (const cmd of msg.commands) g.value.command(cmd)
      for (let i = 0; i < msg.steps * g.value.speed; i++) g.value.tick()
    }
    sync()
  }
  ws.onclose = () => {
    if (socket === ws) {
      leave()
      error.value = 'Room disconnected · Solo colony restored'
      panel.value = 'Co-op'
    }
  }
}
function startRoom() {
  socket?.send(JSON.stringify({ start: true }))
}
function leave() {
  opened('antcolony')
  const old = socket
  socket = undefined
  old?.close()
  code.value = ''
  count.value = 0
  if (online.value) {
    online.value = false
    restore()
    resetView()
  }
}
function resetView() {
  view.lastFrame = ''
  below.value = view.below = false
  view.reset()
  tool.value = 0
  confirmed.value = ''
  view.draft = []
  drag = undefined
}
function toggle(name: string) {
  panel.value = panel.value === name ? '' : name
  confirmed.value = ''
  if (panel.value) below.value = view.below = panel.value === 'Nest'
}
function select(i: number) {
  tool.value = i
  view.tool = i
  view.follow = 0
  panel.value = ''
  below.value = view.below = false
}
function confirmAction(op: string) {
  if (confirmed.value !== op) {
    confirmed.value = op
    return
  }
  if (op === 'flight') command('flight')
  else {
    g.value = new Colony(Math.floor(Math.random() * 1e9))
    reported = false
    saveError.value = ''
    save()
  }
  resetView()
  panel.value = ''
}
function point(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  return view.point(e.clientX - rect.left, e.clientY - rect.top)
}
function down(e: PointerEvent) {
  if (drag || below.value || !g.value.hp) return
  const p = point(e)
  if (tool.value === 8) {
    command('outpost', 0, [p])
    select(0)
    return
  }
  if (tool.value === 7) {
    const ant = g.value.ants.reduce<(typeof g.value.ants)[number] | undefined>(
      (best, a) => (!best || dist(p, a) < dist(p, best) ? a : best),
      undefined
    )
    if (ant && dist(p, ant) < (40 / view.zoom) ** 2) {
      view.follow = ant.id
      view.zoom = 2.4
    }
    return
  }
  view.follow = 0
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    pan: e.button !== 0 || tool.value === 6 || e.shiftKey
  }
  canvas.value!.setPointerCapture(e.pointerId)
  if (!drag.pan) view.draft = [p]
}
function move(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  if (drag.pan) {
    view.x -= (e.clientX - drag.x) / view.zoom
    view.y -= (e.clientY - drag.y) / view.zoom
  } else if (view.draft.length < 120 && dist(point(e), view.draft.at(-1)!) > 64) view.draft.push(point(e))
  drag.x = e.clientX
  drag.y = e.clientY
}
function up(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  move(e)
  if (!drag.pan && e.type !== 'pointercancel') command('paint', tool.value, view.draft)
  view.draft = []
  drag = undefined
}
function zoom(f: number) {
  view.zoom = clamp(view.zoom * f, 0.24, 3.8)
}
function keys(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape' && (panel.value || hidden.value)) {
    hidden.value = false
    toggle('')
    below.value = view.below = false
    return
  }
  if (['Escape', 'p', 'P'].includes(e.key)) command('speed', g.value.speed ? 0 : 1)
  if (e.key.toLowerCase() === 'h') hidden.value = !hidden.value
  if (/^[1-6]$/.test(e.key)) select(Number(e.key) - 1)
}
onMounted(async () => {
  if (!tv) plays.begin('antcolony')
  view = new View(canvas.value!.getContext('2d')!)
  restore()
  if (route.query.create === '1' || typeof route.query.join === 'string') {
    panel.value = 'Co-op'
    join.value = String(route.query.join || '')
    connect(route.query.create === '1')
  }
  window.addEventListener('keydown', keys)
  window.addEventListener('pagehide', save)
  frame = requestAnimationFrame(loop)
  try {
    const { swarm } = await import('~/games/antcolony/swarm')
    const batch = await swarm(overlay.value!)
    if (disposed) batch.destroy()
    else view.batch = batch
  } catch {
    /* Canvas renderer remains active when WebGL is unavailable. */
  }
})
onBeforeUnmount(() => {
  plays.leave()
  plays.rest('speed', false)
  opened('antcolony')
  disposed = true
  save()
  socket?.close()
  socket = undefined
  cancelAnimationFrame(frame)
  view?.batch?.destroy()
  stopSong()
  window.removeEventListener('keydown', keys)
  window.removeEventListener('pagehide', save)
})
</script>
<template>
  <TvLobby v-if="tv && code && !online" :code="code" :count="count" tip="Share a nest. Paint trails and manage the colony from your phones.">
    <Button v-if="count" @click="startRoom">Start together</Button>
  </TvLobby>
  <section class="colony" :class="{ cinema: hidden }" @pointerdown="enableSound">
    <header v-show="!hidden">
      <div class="stock">
        <strong
          v-for="(r, i) in resources"
          :key="r"
          :title="r + ' / ' + g.stores"
          :style="{ color: pigments[i] }"
        >
          <Icon :name="'mdi:' + resourceIcons[i]" /><small>{{ r }}</small
          >{{ g.stock[i] }}
        </strong>
      </div>
      <div class="time">
        <span class="whitespace-nowrap">{{ g.ants.length }} / {{ g.capacity }} ants</span>
        <button
          v-for="v in [0, 1, 2, 5]"
          :key="v"
          :class="{ active: g.speed === v }"
          :aria-label="v ? v + '× speed' : 'Pause'"
          @click="command('speed', v)"
        >
          {{ v ? v + '×' : 'Ⅱ' }}
        </button>
        <button aria-label="Toggle audio" @click="toggleMute">
          <Icon :name="isMuted ? 'mdi:volume-off' : 'mdi:volume-high'" />
        </button>
      </div>
    </header>
    <div class="field">
      <div class="world">
        <canvas
          ref="canvas"
          class="map"
          aria-label="Ant colony surface"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="up"
          @pointercancel="up"
          @contextmenu.prevent
          @wheel.prevent="zoom($event.deltaY < 0 ? 1.12 : 0.89)"
        />
        <canvas v-show="!below" ref="overlay" class="swarm" />
        <template v-if="!hidden">
          <div class="status">
            <b
              >{{ online ? 'Co-op · ' + count + ' · ' : '' }}{{ biomes[g.biome] }} ·
              {{ g.night ? 'Night' : 'Day' }} {{ Math.floor(g.seconds / 240) + 1 }}</b
            >
            <span>{{ g.peaceful ? 'Peaceful' : weather[g.event] }} · ♥ {{ g.hp }} · +{{ g.income }}/min</span>
            <span v-if="!g.peaceful && g.nextRaid <= 30">Raid in {{ g.nextRaid }}s</span>
          </div>
          <div class="goal">
            {{
              saveError ||
              (g.speed === 0
                ? 'Paused · 1× to resume'
                : below
                  ? 'Underground'
                  : g.ticks < g.noticeUntil
                    ? g.message
                    : g.objective)
            }}
          </div>
          <div class="camera">
            <button title="Fullscreen" @click="emit('fullscreen')">
              <Icon :name="isFullscreen ? 'mdi:fullscreen-exit' : 'mdi:fullscreen'" />
            </button>
            <button
              title="Toggle underground"
              :class="{ active: below }"
              @click="view.below = below = !below"
            >
              <Icon name="mdi:layers-triple-outline" />
            </button>
            <button title="Zoom in" @click="zoom(1.25)">+</button
            ><button title="Zoom out" @click="zoom(0.8)">−</button>
            <button title="Center nest" @click="view.reset()"><Icon name="mdi:crosshairs-gps" /></button>
            <button title="Trail heatmap" :class="{ active: heat }" @click="view.heat = heat = !heat">
              <Icon name="mdi:fire" />
            </button>
            <button title="Cinema (H)" @click="hidden = true"><Icon name="mdi:eye-outline" /></button>
          </div>
          <div v-if="!below" class="hint">
            {{ following ? 'Following ant #' + following : hints[tool] }}
            <span v-if="tool < 6">· {{ Math.floor(g.energy) }}% scent</span>
          </div>
        </template>
        <button v-else class="restore" @click="hidden = false"><Icon name="mdi:eye-outline" /> HUD</button>
        <div v-if="!g.hp" class="lost">
          <b>The queen has fallen</b><span>{{ g.collected }} gathered · {{ g.kills }} enemies defeated</span>
          <button v-if="online" @click="leave">Return to solo</button>
          <button v-else @click="confirmAction('new')">
            {{ confirmed === 'new' ? 'Confirm restart' : 'New colony' }}
          </button>
        </div>
      </div>
      <aside v-if="panel && !hidden">
        <div class="row">
          <h3>{{ panel }}</h3>
          <button aria-label="Close panel" @click="toggle('')">✕</button>
        </div>
        <template v-if="panel === 'Nest'">
          <p>Engineers dig faster. One chamber at a time.</p>
          <button
            v-for="([name, desc, cost], i) in chambers"
            :key="name"
            class="card"
            :disabled="!!g.rooms[i] || g.construction !== -1 || g.stock[2] < cost"
            @click="command('build', i)"
          >
            <b
              >{{ name }} ·
              {{
                g.rooms[i]
                  ? 'Built'
                  : g.construction === i
                    ? Math.floor(g.progress * 100) + '%'
                    : cost + ' leaves'
              }}</b
            ><span>{{ desc }}</span>
          </button>
          <button :disabled="g.stock[2] < 45 || g.capacity >= 5000" @click="command('expand')">
            Double capacity · 45 leaves
          </button>
          <button :disabled="!g.rooms[5] || g.stock[2] < 60 || g.nests.length >= 5" @click="select(8)">
            Place outpost · 60 leaves
          </button>
        </template>
        <template v-else-if="panel === 'Castes'">
          <p>Set relative priorities. One idle ant retrains per second. Specialists need protein.</p>
          <label v-for="(name, i) in castes" :key="name">
            <b>{{ name }} · {{ g.counts[i] }} </b>
            <span>{{
              ['Harvest', 'Reveal terrain', 'Defend', 'Haul heavy food', 'Raise brood', 'Dig and bridge'][i]
            }}</span>
            <input
              v-if="g.unlocked(i)"
              type="range"
              min="0"
              max="100"
              step="5"
              :value="g.weights[i]"
              @input="command('weight', i, undefined, Number(($event.target as HTMLInputElement).value))"
            >
            <p v-else>Requires {{ i < 4 ? 'Barracks' : i === 4 ? 'Nursery' : 'Granary' }}</p>
          </label>
        </template>
        <template v-else-if="panel === 'Evolve'">
          <p>
            {{
              g.rooms[4] ? 'Choose one lineage per queen.' : 'Build a laboratory in Nest to unlock research.'
            }}
          </p>
          <button
            v-for="(name, i) in ['Farmers · +5 sugar / 4s', 'Army · Double damage']"
            :key="name"
            :class="{ active: g.specialty === i + 1 }"
            :disabled="!g.rooms[4] || !!g.specialty"
            @click="command('specialize', i + 1)"
          >
            {{ name }}
          </button>
          <button
            v-for="([name, desc], i) in branches"
            :key="name"
            class="card"
            :disabled="!g.rooms[4] || g.levels[i]! >= 3 || g.stock[4] < g.evolveCost(i)"
            @click="command('evolve', i)"
          >
            <b>{{ name }} {{ g.levels[i] }} · {{ g.levels[i]! >= 3 ? 'Max' : g.evolveCost(i) + ' DNA' }}</b
            ><span>{{ desc }}</span>
          </button>
          <p>
            Next biome · {{ biomes[(g.biome + 1) % biomes.length] }}. A flight starts over with +10% inherited
            speed. Requires a royal chamber, outpost, 100 ants and 10 DNA.
          </p>
          <button :disabled="!g.won" @click="confirmAction('flight')">
            {{ confirmed === 'flight' ? 'Confirm new queen' : 'Nuptial flight' }}
          </button>
        </template>
        <template v-else-if="panel === 'Journal'">
          <b>{{ g.objective }}</b>
          <p>
            {{ g.collected }} gathered · {{ g.high }} peak ants · {{ g.kills }} kills · Generation
            {{ g.genes + 1 }}
          </p>
          <h4>Achievements</h4>
          <p>{{ g.awards.join(' · ') || 'Bring back 30 resources for First harvest.' }}</p>
          <h4>Field guide</h4>
          <p>
            Drag a green path from the queen to a berry for sugar. Use leaves to dig chambers. Dew sustains
            the queen. Hunt insects for protein. Send several ants to drag a carcass.
          </p>
          <p>
            Use Explore to reveal dark areas. Soldiers defend automatically. Trained engineers spend 8 leaves
            to bridge water after Engineering research.
          </p>
          <p>
            Shift-drag to pan, scroll to zoom, P to pause, H for cinema. Solo autosaves every 10 seconds. Earn
            up to two hours of sugar while away.
          </p>
          <button @click="command('peace')">
            {{ g.peaceful ? 'Enable survival' : 'Switch to peaceful' }}
          </button>
          <button v-if="!online" @click="confirmAction('new')">
            {{ confirmed === 'new' ? 'Confirm erase and restart' : 'Start fresh' }}
          </button>
        </template>
        <template v-else>
          <p>
            Manage one colony together with up to four people. Everyone can paint, build and control time.
            Your solo save stays separate.
          </p>
          <p v-if="error">{{ error }}</p>
          <template v-if="!code">
            <button @click="connect(true)">Create room</button>
            <input
              v-model="join"
              aria-label="Room code"
              placeholder="Room code"
              maxlength="6"
              @keyup.enter="connect(false)"
            >
            <button :disabled="join.trim().length !== 6" @click="connect(false)">Join room</button>
          </template>
          <template v-else>
            <h3>{{ ticket(code).code }}</h3>
            <p>{{ count }} / 4 players · {{ online ? 'Playing' : 'Share this code before starting' }}</p>
            <button v-if="!online" @click="startRoom">Start together</button>
            <button @click="leave">Leave room</button>
            <p>Room progress lasts until everyone leaves.</p>
          </template>
        </template>
      </aside>
    </div>
    <footer v-show="!hidden">
      <div class="tools">
        <button
          v-for="(name, i) in labels"
          :key="name"
          :title="hints[i]"
          :class="{ selected: i === tool }"
          :style="{ '--ink': colors[i] || '#a9e36b' }"
          @click="select(i)"
        >
          <Icon :name="'mdi:' + icons[i]" />{{ name }}
        </button>
      </div>
      <nav>
        <button v-for="name in tabs" :key="name" :class="{ active: panel === name }" @click="toggle(name)">
          {{ name }}
        </button>
      </nav>
    </footer>
  </section>
</template>
<style scoped>
.colony {
  --panel: var(--color-stage-panel);
  --edge: var(--color-stage-line);
  --accent: #a9e36b;
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-stage);
  color: var(--color-stage-text);
  font: 500 15px/1.35 var(--font-body);
  isolation: isolate;
  user-select: none;
  container-type: inline-size;
}
header,
footer,
.stock,
.time,
.tools,
nav,
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
header,
footer {
  padding: 10px 12px;
  background: var(--panel);
  flex-wrap: wrap;
}
.stock {
  flex: 1;
  justify-content: flex-start;
  gap: clamp(8px, 2cqw, 26px);
}
strong,
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
small {
  font-size: 12px;
  color: var(--color-stage-dim);
}
.iconify {
  font-size: 20px;
  flex-shrink: 0;
}
button,
input {
  padding: 7px 10px;
  min-height: 36px;
  border-radius: 8px;
  border: 1px solid var(--edge);
  background: var(--color-stage);
  cursor: pointer;
  transition: background 0.15s;
}
button:hover:not(:disabled),
button:focus-visible,
button.active {
  border-color: var(--accent);
  color: var(--accent);
}
button:disabled {
  cursor: default;
  color: var(--color-stage-dim);
}
.field {
  display: flex;
  position: relative;
  min-height: 0;
  flex: 1;
}
.world {
  flex: 1;
  position: relative;
  min-width: 0;
  overflow: hidden;
}
canvas {
  position: absolute;
  width: 100%;
  height: 100%;
  inset: 0;
  touch-action: none;
  cursor: crosshair;
}
.swarm,
.status,
.goal,
.hint {
  pointer-events: none;
}
.status,
.goal,
.hint,
.camera,
.restore,
.lost {
  position: absolute;
  display: flex;
  gap: 3px;
  flex-direction: column;
  background: color-mix(in srgb, var(--color-stage) 85%, transparent);
  border-radius: 11px;
  padding: 9px 13px;
  font-size: 13px;
}
.status {
  top: 12px;
  left: 12px;
}
.goal,
.hint {
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  max-width: 90%;
  width: max-content;
}
.goal {
  color: var(--color-sulphur);
  top: 12px;
  font-weight: bold;
}
.hint {
  bottom: 12px;
  display: block;
}
.hint span {
  color: var(--accent);
}
.camera {
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  padding: 4px;
}
.camera button {
  font-size: 18px;
  padding: 6px;
  width: 36px;
}
.restore {
  right: 10px;
  bottom: 10px;
  opacity: 0.65;
}
.lost {
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 24px;
  gap: 14px;
}
.tools button {
  flex-direction: column;
  gap: 2px;
  color: var(--ink);
  font-size: 12px;
  min-width: 58px;
  padding: 6px;
}
.selected {
  border-color: var(--ink);
  background: color-mix(in srgb, var(--ink) 15%, var(--panel));
}
aside {
  width: 306px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 9px;
  background: var(--panel);
  padding: 12px;
  border-left: 1px solid var(--edge);
  overscroll-behavior: contain;
}
aside > * {
  flex-shrink: 0;
}
aside .card,
aside label {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: left;
  gap: 4px;
}
aside p,
aside span {
  color: var(--color-stage-dim);
  font-size: 13px;
}
aside h3,
h4 {
  font: 400 16px/1.2 var(--font-display);
  color: var(--accent);
}
aside input {
  accent-color: var(--accent);
  width: 100%;
}
@container (max-width:980px) {
  .tools,
  nav,
  .stock,
  .time {
    width: 100%;
    justify-content: space-between;
  }
  .stock {
    flex: auto;
  }
  .tools button,
  nav button {
    min-width: 0;
    flex: 1;
    padding: 5px 1px;
  }
  .goal {
    top: 73px;
  }
}
@container (max-width:640px) {
  header,
  footer {
    padding: 6px;
  }
  small {
    display: none;
  }
  .stock,
  .tools,
  nav {
    gap: 2px;
  }
  .tools button {
    font-size: 10px;
  }
  .iconify {
    font-size: 17px;
  }
  .time button {
    padding: 4px 8px;
  }
  .camera {
    right: 4px;
  }
  .status,
  .goal,
  .hint {
    font-size: 11px;
    padding: 5px 8px;
  }
  .goal {
    top: 58px;
  }
  .status {
    top: 5px;
    left: 5px;
  }
  aside {
    position: absolute;
    right: 0;
    inset-block: 0;
    max-width: 90%;
  }
  .hint {
    bottom: 5px;
  }
}
@media (max-height: 550px) {
  .colony header,
  .colony footer {
    padding: 2px;
    flex-wrap: nowrap;
  }
  .stock small,
  .hint {
    display: none;
  }
  .tools button {
    font-size: 0;
  }
  .tools {
    width: 40%;
  }
  nav {
    width: 55%;
  }
  .camera {
    flex-direction: row;
    bottom: 2px;
    top: auto;
    transform: none;
  }
  .time {
    width: auto;
  }
  .goal {
    top: auto;
    bottom: 4px;
    left: 4px;
    transform: none;
    max-width: 50%;
  }
}
</style>
