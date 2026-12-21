<script setup lang="ts">
import { Battle, RATE } from '~/games/liquidwar/battle'
import { CLASSIC, DOWN, LEFT, MAX_TEAMS, RIGHT, UP, type Rules } from '~/games/liquidwar/engine'
import { picture, plate, tilesOf } from '~/games/liquidwar/look'
import { floorOf, loadMaps, type BattleMap } from '~/games/liquidwar/maps'
import { rollCall, type Beat, type FromRoom, type RoomState, type RoundStart, type Setup } from '~/games/liquidwar/room'
import { BattleView, INKS, TEXTS } from '~/games/liquidwar/view'

const STICK = 60
const RULES: [keyof Rules, string][] = [
  ['attack', 'Attack'], ['defense', 'Defence'], ['health', 'New health'], ['influence', 'Number influence'], ['army', 'Army size'], ['speed', 'Cursor speed']
]

const emit = defineEmits<{ exit: [] }>()
const route = useRoute()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()

type Phase = 'setup' | 'count' | 'fight' | 'paused' | 'over'
const phase = ref<Phase>('setup')
const count = ref(3)
const maps = shallowRef<BattleMap[]>([])
const trouble = ref('')
const setup = reactive<Setup>({ map: '2d', bots: 1, rules: { ...CLASSIC } })
const showAll = ref(false)
const search = ref('')

const room = shallowRef<RoomState | null>(null)
const link = useGameRoom<FromRoom>('/liquidroom', (message) => {
  if ('room' in message) {
    if (room.value && message.room.people.length > room.value.people.length) playSfx('liquidwar.join')
    room.value = message.room
    const { map, bots, rules } = message.room
    Object.assign(setup, { map, bots, rules: { ...rules } })
  } else if ('start' in message) void begin(message.start)
  else if ('beat' in message) {
    beats.push(message.beat)
    if (document.hidden) while (beats.length) playBeat()
  }
})
const { copied, invite } = useInvite()
const hosting = computed(() => !room.value || room.value.host === room.value.you)
const classic = computed(() => RULES.every(([rule]) => setup.rules[rule] === CLASSIC[rule]))
const seats = computed(() => room.value?.people.length ?? 1)
const ready = computed(() => maps.value.length > 0 && seats.value + setup.bots > 1)

const canvas = ref<HTMLCanvasElement>()
const frameTile = ref<{ url: string; size: number }>()
const chosen = computed(() => maps.value.find(map => map.id === setup.map) ?? maps.value[0])
const arena = shallowRef<BattleMap>()
const shown = computed(() => {
  const wanted = search.value.trim().toLowerCase()
  if (wanted) return maps.value.filter(map => (map.name + ' ' + map.by).toLowerCase().includes(wanted))
  return showAll.value ? maps.value : maps.value.slice(0, 12)
})

/** What the bar shows; refreshed a few times a second. */
const armies = shallowRef<{ name: string; ink: string; share: number; you: boolean }[]>([])
const lost = ref(false)
const outcome = ref({ title: '', text: '' })
const online = ref(false)

let battle: Battle | undefined, view: BattleView | undefined
let beats: Beat[] = []
let me = 0, frame = 0, last = 0, due = 0, sent = 0, refreshed = 0
let alive: boolean[] = []
let counter: ReturnType<typeof setInterval> | undefined
const held = new Set<number>()
/** Where the mouse button or finger went down, and which way it was dragged from there. */
const stick = ref<{ x: number; y: number; dx: number; dy: number; touch: boolean }>()
let dragged = 0

onMounted(async () => {
  initPlayer()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', letGo)
  document.addEventListener('visibilitychange', hidden)
  try {
    maps.value = await loadMaps()
  } catch {
    trouble.value = 'The maps didn’t load. Check your connection and reload the page.'
    return
  }
  if (typeof route.query.join === 'string') link.open({ join: route.query.join.toUpperCase(), name: playerName.value })
  else if (route.query.create === '1') openRoom()
})
onBeforeUnmount(() => {
  halt()
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', letGo)
  document.removeEventListener('visibilitychange', hidden)
})

function openRoom() {
  link.open({ create: true, name: playerName.value, setup: { ...setup } })
}
watch(link.status, (status) => {
  if (status !== 'closed') return
  room.value = null
  if (online.value) toSetup()
})
watch(setup, ({ map, bots, rules }) => {
  const r = room.value
  if (r && hosting.value && (map !== r.map || bots !== r.bots || RULES.some(([rule]) => rules[rule] !== r.rules[rule]))) link.send({ setup })
})

function start() {
  if (room.value) return link.send({ start: true })
  void begin({
    seed: Math.floor(Math.random() * 2 ** 31),
    names: rollCall([playerName.value], setup.bots),
    people: 1,
    rules: { ...setup.rules },
    map: chosen.value!.id,
    team: 0
  })
}

async function begin(orders: RoundStart) {
  halt()
  const map = maps.value.find(m => m.id === orders.map) ?? maps.value[0]
  if (!map) return
  beats = []
  online.value = !!room.value
  me = orders.team
  sent = 0
  lost.value = false
  letGo()
  arena.value = map
  trouble.value = ''
  phase.value = 'count'
  count.value = 3
  playSfx('liquidwar.count')
  counter = setInterval(() => {
    if (--count.value > 0) return
    clearInterval(counter)
    phase.value = 'fight'
    playSfx('liquidwar.go')
    startSong('liquidwar')
  }, 1000)
  let floor, bare, pointer, wall
  try {
    floor = await floorOf(map)
    ;[bare, pointer, wall] = await Promise.all([plate(map, floor), picture('cursor.png'), picture(tilesOf(map).wall)])
  } catch {
    trouble.value = 'The battlefield didn’t load. Check your connection and try again.'
    return toSetup()
  }
  await nextTick()
  if (!canvas.value || arena.value !== map) return
  battle = new Battle(floor, orders)
  alive = orders.names.map(() => true)
  view = new BattleView(canvas.value, battle, bare, pointer)
  // The wall texture carries on around the map, at the same scale.
  frameTile.value = { url: wall.src, size: wall.width / map.w }
  refresh()
  last = performance.now()
  due = 0
  frame = requestAnimationFrame(loop)
}

function halt() {
  battle = undefined
  cancelAnimationFrame(frame)
  clearInterval(counter)
  stopSong()
}

function loop(now: number) {
  if (!battle || !view) return
  frame = requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (phase.value === 'fight') {
    due += dt * RATE
    steer()
    if (online.value) {
      // Play what arrived at the normal pace, and hurry when a pile builds up.
      if (beats.length > 4) due += beats.length - 4
      for (; due >= 1 && beats.length; due--) playBeat()
      if (!beats.length) due = Math.min(due, 1)
    } else {
      for (; due >= 1; due--) battle.step()
    }
    if (now - refreshed > 150 || battle.won >= 0) {
      refreshed = now
      refresh()
    }
    if (battle.won >= 0) decide()
  }
  view.draw(me)
}

function playBeat() {
  const beat = beats.shift()
  if (!battle || !beat) return
  for (const [team, keys] of beat.keys) battle.cursors[team]!.keys = keys
  battle.step()
}

function steer() {
  if (!battle) return
  let keys = dragged
  for (const key of held) keys |= key
  if (!online.value) battle.cursors[me]!.keys = keys
  else if (keys !== sent) link.send({ keys: sent = keys })
}

function refresh() {
  if (!battle) return
  const { names } = battle.orders
  // The engine counts while it ticks, so before the first tick everyone is equal.
  const begun = battle.clock > 2, counts = begun ? battle.count : names.map(() => 1), size = begun ? battle.army : names.length
  armies.value = names.map((name, i) => ({ name, ink: INKS[i]!, share: counts[i]! / size, you: i === me }))
  names.forEach((_, i) => {
    if (!alive[i] || counts[i]) return
    alive[i] = false
    playSfx('liquidwar.lost')
  })
  lost.value = !alive[me]
}

function decide() {
  if (!battle || phase.value === 'over') return
  const { won } = battle
  phase.value = 'over'
  letGo()
  stopSong()
  playSfx('liquidwar.won')
  if (online.value) link.send({ done: true })
  outcome.value = won === me
    ? { title: 'The field is yours', text: 'Every last drop fights under your colour now.' }
    : { title: `${battle.orders.names[won]} wins`, text: 'Nobody fights for you any more. Next time, slip round behind them.' }
}

function toSetup() {
  halt()
  phase.value = 'setup'
}
function pause() {
  if (online.value || phase.value !== 'fight') return
  letGo()
  phase.value = 'paused'
  stopSong()
}
function resume() {
  if (battle) battle.rules.speed = setup.rules.speed
  phase.value = 'fight'
  startSong('liquidwar')
}
function hidden() {
  if (document.hidden) pause()
}
function letGo() {
  held.clear()
  drop()
}

const keyFor: Record<string, number> = {
  ArrowUp: UP, KeyW: UP, ArrowRight: RIGHT, KeyD: RIGHT, ArrowDown: DOWN, KeyS: DOWN, ArrowLeft: LEFT, KeyA: LEFT
}
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (phase.value === 'paused') resume()
    else pause()
    return
  }
  const key = keyFor[event.code]
  if (!key || phase.value === 'setup' || phase.value === 'over') return
  event.preventDefault()
  held.add(key)
}
function keyup(event: KeyboardEvent) {
  held.delete(keyFor[event.code] ?? 0)
}
/** Hold and drag, as in the original: 18 pixels off the spot for the mouse, a joystick under the finger for touch. */
function grab(event: PointerEvent) {
  if (phase.value !== 'fight' || event.button) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  stick.value = { x: event.clientX - box.left, y: event.clientY - box.top, dx: 0, dy: 0, touch: event.pointerType !== 'mouse' }
}
function drag(event: PointerEvent) {
  const from = stick.value
  if (!from) return
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const dx = event.clientX - box.left - from.x, dy = event.clientY - box.top - from.y, far = Math.hypot(dx, dy)
  const reach = Math.min(1, STICK / (far || 1))
  stick.value = { ...from, dx: dx * reach, dy: dy * reach }
  // Eight directions of 45 degrees each on the joystick; the mouse looks at each axis by itself.
  const [x, y, slack] = from.touch ? [dx / (far || 1), dy / (far || 1), far < STICK * 0.15 ? 1 : Math.sin(Math.PI / 8)] : [dx, dy, 18]
  dragged = (y < -slack ? UP : 0) | (y > slack ? DOWN : 0) | (x > slack ? RIGHT : 0) | (x < -slack ? LEFT : 0)
}
function drop() {
  stick.value = undefined
  dragged = 0
}
const url = () => `${location.origin}/games/liquidwar?join=${room.value?.code}`
</script>

<template>
  <div v-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="tent">
      <section class="orders" aria-label="Round settings">
        <template v-if="room">
          <p class="small">Room code</p>
          <p class="code">{{ room.code }}</p>
          <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="invite('Play Liquid War with me', url())">{{ copied ? 'Link copied' : 'Share invite link' }}</Button>
          <ul class="people">
            <li v-for="(person, i) in room.people" :key="person.id">
              <i :style="{ background: INKS[i] }" />
              {{ person.name }}{{ person.id === room.you ? ' (you)' : '' }}
              <span v-if="person.id === room.host">Host</span>
            </li>
          </ul>
        </template>
        <template v-else>
          <h2>Pick a battlefield</h2>
          <p class="tip">Your army runs to your cursor. Lead it round behind the others: it swallows whatever it surrounds.</p>
        </template>

        <fieldset :disabled="!hosting">
          <legend>Computer generals</legend>
          <label class="dial">
            <input v-model.number="setup.bots" type="range" min="0" :max="MAX_TEAMS - 1" aria-label="Computer generals">
            <output>{{ setup.bots }}</output>
          </label>
        </fieldset>
        <details class="rules">
          <summary>Rules: {{ classic ? 'classic' : 'your own' }}</summary>
          <fieldset :disabled="!hosting">
            <legend class="sr-only">Rules</legend>
            <label v-for="[rule, name] in RULES" :key="rule" class="dial">
              <span>{{ name }}</span>
              <input v-model.number="setup.rules[rule]" type="range" :min="rule === 'speed' ? 1 : 0" :max="rule === 'speed' ? 5 : 32">
              <output>{{ setup.rules[rule] }}</output>
            </label>
            <Button v-if="!classic && hosting" variant="line" @click="Object.assign(setup.rules, CLASSIC)">Classic rules</Button>
          </fieldset>
        </details>

        <div class="go">
          <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="!ready || room?.running" @click="start">Start the battle</Button>
          <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="!maps.length || link.status.value === 'opening'" @click="openRoom">
            {{ link.status.value === 'opening' ? 'Opening room…' : 'Open a room' }}
          </Button>
        </div>
        <p v-if="room?.running" role="status">A round is on. You’re in the next one.</p>
        <p v-else-if="room && !hosting" role="status">The host picks the map and starts the battle.</p>
        <p v-else-if="!ready && maps.length" role="status">You need an opponent. Add a general{{ room ? ' or wait for a friend' : '' }}.</p>
        <p v-if="link.problem.value || trouble" class="problem" role="alert">{{ link.problem.value || trouble }}</p>
      </section>

      <section class="atlas" aria-label="Maps">
        <div v-if="hosting" class="find">
          <input v-model="search" type="search" class="text-field" placeholder="Search maps" aria-label="Search maps">
          <button class="link" @click="showAll = !showAll, search = ''">{{ showAll ? 'Show fewer' : `All ${maps.length || ''} maps` }}</button>
        </div>
        <fieldset v-if="hosting" class="maps">
          <legend class="sr-only">Map</legend>
          <label v-for="map in shown" :key="map.id">
            <input v-model="setup.map" type="radio" name="map" :value="map.id" @change="playSfx('liquidwar.splash')">
            <span class="sheet"><MapStamp :map="map" /></span>
            <span class="name">{{ map.name }}</span>
          </label>
        </fieldset>
        <p v-if="hosting && maps.length && !shown.length">No map has that name.</p>
        <figure v-if="!hosting && chosen" class="chosen"><MapStamp :map="chosen" /></figure>
        <p v-if="chosen" class="by"><b>{{ chosen.name }}</b> by {{ chosen.by }}.</p>
        <p class="by">Liquid War 5 © 1998–2025 Christian Mauduit. Rules by Thomas Colcombet, music by Tim Chadburn, painted maps by Kasper Hviid and others. The game, its maps, textures, sounds and music are free software under the <a class="link" href="https://github.com/ruttydm/vibegames/blob/main/app/games/liquidwar/LICENSE.md" target="_blank" rel="noopener">GNU GPL</a>, without warranty.</p>
      </section>
    </div>
  </div>

  <div v-else class="field-of-war">
    <div
      class="board"
      :style="{ '--r': arena && arena.w / arena.h, '--wall': frameTile && `url(${frameTile.url})`, '--tile': frameTile?.size }"
      @pointerdown="grab"
      @pointermove="drag"
      @pointerup="drop"
      @pointercancel="drop"
    >
      <canvas
        ref="canvas"
        :style="arena && { aspectRatio: `${arena.w} / ${arena.h}` }"
        :aria-label="`Battlefield: ${arena?.name}`"
        role="img"
      />
      <span v-if="stick?.touch" class="stick" :style="{ left: `${stick.x}px`, top: `${stick.y}px` }"><i :style="{ translate: `${stick.dx}px ${stick.dy}px` }" /></span>
      <p v-if="lost && phase === 'fight'" class="lost" role="status">Your army is gone. The battle goes on until one is left.</p>
    </div>
    <div class="hud">
      <ul>
        <li v-for="(army, i) in armies" :key="i" :style="{ flexGrow: army.share, background: army.ink, color: TEXTS[i] }">
          <span>{{ army.you ? 'You' : army.name }}</span> <b>{{ Math.round(army.share * 100) }}%</b>
        </li>
      </ul>
      <button v-if="!online" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
    <CountIn v-if="phase === 'count'" :count="count">
      <p class="lead">You are <b :style="{ color: INKS[me] }">this colour</b>. Hold and drag, or use the arrow keys, to lead your army.</p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
      <label class="dial">
        <span>Cursor speed</span>
        <input v-model.number="setup.rules.speed" type="range" min="1" max="5">
        <output>{{ setup.rules.speed }}</output>
      </label>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep fighting</Button>
        <Button variant="line" @click="toSetup">Change map</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over'" :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <template #actions>
        <Button v-if="hosting" icon="mdi:restart" @click="start">Fight again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Change map' }}</Button>
        <Button v-if="!room" variant="line" @click="emit('exit')">Leave</Button>
      </template>
    </PlayCard>
  </div>
</template>

<style scoped>
.setup {
  height: 100%;
  overflow-y: auto;
  color: var(--color-stage-text);
}
.tent {
  display: grid;
  grid-template-columns: minmax(300px, 380px) 1fr;
  gap: 32px clamp(28px, 4vw, 64px);
  max-width: 1360px;
  margin-inline: auto;
  padding: clamp(18px, 3vw, 40px) max(16px, env(safe-area-inset-right)) 40px max(16px, env(safe-area-inset-left));
}
.orders {
  position: sticky;
  top: clamp(18px, 3vw, 40px);
  align-self: start;
}
h2 {
  font-size: clamp(28px, 3vw, 42px);
}
.tip {
  margin-top: 10px;
  color: var(--color-stage-dim);
}
.small {
  color: var(--color-stage-dim);
}
.code {
  font: 400 46px/1.1 var(--font-display);
  margin-bottom: 14px;
  white-space: nowrap;
  user-select: all;
}
.people {
  margin-top: 16px;
}
.people li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-block: 7px;
  border-top: 1px solid var(--color-stage-line);
  overflow-wrap: anywhere;
}
.people span {
  margin-left: auto;
  color: var(--color-stage-dim);
}
.people i {
  flex: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
.orders fieldset {
  margin-top: 20px;
}
legend {
  font-weight: 700;
  margin-bottom: 8px;
}
.dial {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 44px;
}
.dial span {
  flex: 0 0 9.5em;
  text-align: left;
}
.dial input {
  flex: 1;
  min-width: 0;
  height: 44px;
  accent-color: var(--color-sulphur);
}
.dial output {
  min-width: 2ch;
  text-align: right;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.rules {
  margin-top: 14px;
}
summary {
  padding-block: 10px;
  font-weight: 700;
  cursor: pointer;
}
.rules fieldset {
  margin-top: 0;
}
input[type="radio"] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.maps input:focus-visible + .sheet {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
.go {
  display: grid;
  gap: 10px;
  margin: 24px 0 12px;
}
.problem {
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 10px 14px;
}
.find {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 18px;
}
.find .text-field {
  max-width: 340px;
}
.find .link {
  min-height: 44px;
  font-weight: 700;
  white-space: nowrap;
}
.maps {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 18px 16px;
}
.maps label {
  position: relative;
  min-width: 0;
}
.sheet {
  display: grid;
  place-items: center;
  height: 112px;
  background: #39415f;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
  overflow: hidden;
}
.sheet canvas {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.maps label:hover .sheet {
  border-color: var(--color-stage-dim);
}
.maps input:checked + .sheet {
  border-color: var(--color-sulphur);
}
.maps input:checked ~ .name {
  color: var(--color-sulphur);
}
.name {
  display: block;
  margin-top: 6px;
  font-weight: 700;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chosen canvas {
  max-width: 100%;
  max-height: 60vh;
  border-radius: 4px;
}
.by {
  margin-top: 22px;
  max-width: 62ch;
  font-size: 16px;
  color: var(--color-stage-dim);
}

.field-of-war {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.board {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  container-type: size;
  touch-action: none;
  user-select: none;
  cursor: none;
}
.board::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--wall, none);
  background-size: calc(min(100cqw, 100cqh * var(--r)) * var(--tile)) auto;
  image-rendering: pixelated;
}
.board canvas {
  position: relative;
  width: min(100cqw, 100cqh * var(--r));
}
.stick {
  position: absolute;
  width: 120px;
  height: 120px;
  margin: -60px;
  border: 3px solid #fdfaf0;
  border-radius: 50%;
  background: #10131f66;
  pointer-events: none;
}
.stick i {
  position: absolute;
  inset: 30px;
  border-radius: 50%;
  background: #fdfaf0;
}
.lost {
  position: absolute;
  top: 10px;
  max-width: calc(100% - 20px);
  padding: 8px 14px;
  background: var(--color-stage);
  border-radius: 4px;
}
.hud {
  display: flex;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--color-stage);
}
.hud ul {
  flex: 1;
  display: flex;
  min-width: 0;
  height: 40px;
}
.hud li {
  flex: 0 0 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  overflow: hidden;
  container-type: inline-size;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: flex-grow 0.15s linear;
}
.hud span {
  overflow: hidden;
  text-overflow: ellipsis;
}
@container (max-width: 110px) {
  .hud span {
    display: none;
  }
}
@container (max-width: 38px) {
  .hud b {
    display: none;
  }
}
.hud button {
  display: grid;
  place-items: center;
  width: 48px;
  height: 40px;
  font-size: 26px;
}
.hud button:hover {
  background: var(--color-stage-panel);
  color: var(--color-sulphur);
}
.lead {
  max-width: 34ch;
  padding-inline: 16px;
}
@media (max-width: 760px) {
  .tent {
    grid-template-columns: minmax(0, 1fr);
  }
  .orders {
    position: static;
  }
  .maps {
    grid-template-columns: repeat(3, 1fr);
    gap: 12px 10px;
  }
  .sheet {
    height: 76px;
  }
}
@media (max-height: 480px) {
  .hud ul,
  .hud button {
    height: 30px;
  }
}
</style>
