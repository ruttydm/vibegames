<script setup lang="ts">
import { Battle, heading, RATE } from '~/games/liquidwar/battle'
import { DOWN, LEFT, RIGHT, UP } from '~/games/liquidwar/engine'
import { floorOf, loadMaps, type BattleMap } from '~/games/liquidwar/maps'
import { BEAT, MINUTES, rollCall, type Beat, type FromRoom, type RoomState, type RoundStart, type Setup } from '~/games/liquidwar/room'
import { BattleView, INKS } from '~/games/liquidwar/view'

const emit = defineEmits<{ exit: [] }>()
const route = useRoute()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()

type Phase = 'setup' | 'count' | 'fight' | 'paused' | 'over'
const phase = ref<Phase>('setup')
const count = ref(3)
const maps = shallowRef<BattleMap[]>([])
const trouble = ref('')
const setup = reactive<Setup>({ map: '2d', bots: 3, minutes: 3 })
const showAll = ref(false)
const search = ref('')

const room = shallowRef<RoomState | null>(null)
const link = useGameRoom<FromRoom>('/liquidroom', (message) => {
  if ('room' in message) {
    room.value = message.room
    Object.assign(setup, { map: message.room.map, bots: message.room.bots, minutes: message.room.minutes })
  } else if ('start' in message) void begin(message.start)
  else if ('beat' in message) {
    beats.push(message.beat)
    if (document.hidden) while (beats.length) playBeat()
  }
})
const { copied, invite } = useInvite()
const hosting = computed(() => !room.value || room.value.host === room.value.you)
const seats = computed(() => room.value?.people.length ?? 1)
const ready = computed(() => maps.value.length > 0 && seats.value + setup.bots > 1)

const canvas = ref<HTMLCanvasElement>()
const chosen = computed(() => maps.value.find(map => map.id === setup.map) ?? maps.value[0])
const arena = shallowRef<BattleMap>()
const shown = computed(() => {
  const wanted = search.value.trim().toLowerCase()
  if (wanted) return maps.value.filter(map => (map.name + ' ' + map.by).toLowerCase().includes(wanted))
  return showAll.value ? maps.value : maps.value.slice(0, 12)
})

/** What the bars show; refreshed a few times a second. */
const armies = shallowRef<{ name: string; ink: string; share: number; you: boolean; out: boolean }[]>([])
const left = ref(0)
const outcome = ref({ title: '', text: '' })
const online = ref(false)

let battle: Battle | undefined, view: BattleView | undefined
let beats: Beat[] = []
let me = 0, frame = 0, last = 0, due = 0, sent = 0, refreshed = 0
let alive: boolean[] = []
let counter: ReturnType<typeof setInterval> | undefined
let target: { x: number; y: number } | null = null
const held = new Set<number>()

const clock = computed(() => `${Math.floor(left.value / 60)}:${String(left.value % 60).padStart(2, '0')}`)
const ranked = computed(() => [...armies.value].sort((a, b) => b.share - a.share))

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
watch(() => ({ ...setup }), (now) => {
  const r = room.value
  if (r && hosting.value && (now.map !== r.map || now.bots !== r.bots || now.minutes !== r.minutes)) link.send({ setup: now })
})

function start() {
  if (room.value) return link.send({ start: true })
  void begin({
    seed: Math.floor(Math.random() * 2 ** 31),
    names: rollCall([playerName.value], setup.bots, 8),
    people: 1,
    minutes: setup.minutes,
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
  target = null
  held.clear()
  arena.value = map
  phase.value = 'count'
  count.value = 3
  const floor = await floorOf(map)
  battle = new Battle(floor, orders)
  alive = orders.names.map(() => true)
  await nextTick()
  if (!canvas.value) return
  view = new BattleView(canvas.value, battle)
  refresh()
  playSfx('countdown.beep')
  counter = setInterval(() => {
    count.value--
    playSfx(count.value ? 'countdown.beep' : 'countdown.go')
    if (count.value) return
    clearInterval(counter)
    phase.value = 'fight'
    startSong('liquidwar')
  }, 1000)
  last = performance.now()
  due = 0
  frame = requestAnimationFrame(loop)
}

function halt() {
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
      while (due >= BEAT && beats.length) {
        playBeat()
        due -= BEAT
      }
      if (!beats.length) due = Math.min(due, BEAT)
    } else {
      for (; due >= 1; due--) battle.step()
    }
    if (now - refreshed > 150 || battle.won >= 0) {
      refreshed = now
      refresh()
    }
    if (battle.won >= 0) decide()
  }
  view.draw(me, phase.value === 'fight' ? target : null)
}

function playBeat() {
  const beat = beats.shift()
  if (!battle || !beat) return
  for (const [team, keys] of beat.keys) battle.cursors[team]!.keys = keys
  for (const team of beat.gone) battle.enlist(team)
  for (let i = 0; i < BEAT; i++) battle.step()
}

/** Turn held keys or the pointed-at spot into the four directions the engine knows. */
function steer() {
  const cursor = battle?.cursors[me]
  if (!cursor) return
  let keys = 0
  if (target) {
    keys = heading(target.x - cursor.x, target.y - cursor.y, online.value ? 6 : 0)
    if (!keys) target = null
  } else for (const key of held) keys |= key
  if (!online.value) cursor.keys = keys
  else if (keys !== sent) link.send({ keys: sent = keys })
}

function refresh() {
  if (!battle) return
  const { names } = battle.orders
  // The engine counts while it ticks, so before the first tick everyone is equal.
  const size = battle.army, counts = battle.played ? battle.count : names.map(() => size / names.length)
  armies.value = names.map((name, i) => ({ name, ink: INKS[i]!, share: counts[i]! / size, you: i === me, out: !counts[i] }))
  left.value = Math.max(0, Math.ceil((battle.limit - battle.played) / RATE))
  names.forEach((_, i) => {
    if (!alive[i] || counts[i]) return
    alive[i] = false
    playSfx('liquidwar.gulp')
  })
  // Alone against the computer there is nothing left to wait for.
  if (!online.value && !alive[me] && battle.won < 0) decide()
}

function decide() {
  if (!battle || phase.value === 'over') return
  const { won } = battle
  const byClock = battle.winner() < 0
  phase.value = 'over'
  stopSong()
  if (room.value && hosting.value) link.send({ done: true })
  const mine = Math.round((armies.value[me]?.share ?? 0) * 100)
  if (won === me) {
    playSfx('victory')
    outcome.value = {
      title: 'The field is yours',
      text: byClock ? `Time ran out and your army was the biggest, with ${mine}% of all fighters.` : 'Every last drop fights under your colour now.'
    }
  } else {
    playSfx('game.over')
    outcome.value = {
      title: won < 0 ? 'Swallowed whole' : `${battle.orders.names[won]} wins`,
      text: won < 0 || !alive[me] ? 'Nobody fights for you any more. Next time, slip round behind them.' : `Time ran out. You held on to ${mine}% of all fighters.`
    }
  }
}

function toSetup() {
  halt()
  battle = undefined
  phase.value = 'setup'
}
function pause() {
  if (online.value || phase.value !== 'fight') return
  letGo()
  phase.value = 'paused'
  stopSong()
}
function resume() {
  phase.value = 'fight'
  startSong('liquidwar')
}
function hidden() {
  if (document.hidden) pause()
}
function letGo() {
  held.clear()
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
  target = null
}
function keyup(event: KeyboardEvent) {
  held.delete(keyFor[event.code] ?? 0)
}
function point(event: PointerEvent) {
  if (!battle || !canvas.value || (event.type === 'pointermove' && !event.buttons)) return
  const box = canvas.value.getBoundingClientRect()
  // An army can't gather inside a wall, so a tap on one means the floor beside it.
  const [x, y] = battle.near(
    Math.min(battle.w - 2, Math.max(1, Math.floor((event.clientX - box.left) / box.width * battle.w))),
    Math.min(battle.h - 2, Math.max(1, Math.floor((event.clientY - box.top) / box.height * battle.h)))
  )
  target = { x, y }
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
          <div class="picks">
            <label v-for="n in 8" :key="n">
              <input v-model="setup.bots" type="radio" name="bots" :value="n - 1">
              <span>{{ n - 1 }}</span>
            </label>
          </div>
        </fieldset>
        <fieldset :disabled="!hosting">
          <legend>Round length</legend>
          <div class="picks">
            <label v-for="n in MINUTES" :key="n">
              <input v-model="setup.minutes" type="radio" name="minutes" :value="n">
              <span>{{ n }} min</span>
            </label>
          </div>
        </fieldset>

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
            <input v-model="setup.map" type="radio" name="map" :value="map.id">
            <span class="sheet"><MapStamp :map="map" /></span>
            <span class="name">{{ map.name }}</span>
          </label>
        </fieldset>
        <p v-if="hosting && maps.length && !shown.length">No map has that name.</p>
        <figure v-if="!hosting && chosen" class="chosen"><MapStamp :map="chosen" /></figure>
        <p v-if="chosen" class="by"><b>{{ chosen.name }}</b> by {{ chosen.by }}. Liquid War 5 was made by Thomas Colcombet and Christian Mauduit; this version is free software under the GPL.</p>
      </section>
    </div>
  </div>

  <div v-else class="field-of-war">
    <div class="hud">
      <div class="bar" aria-hidden="true">
        <i v-for="army in armies" :key="army.name" :style="{ flexGrow: army.share, background: army.ink }" />
      </div>
      <ul>
        <li v-for="army in armies" :key="army.name" :class="{ out: army.out, you: army.you }">
          <i :style="{ background: army.ink }" /><span class="who">{{ army.you ? 'You' : army.name }}</span> <b>{{ Math.round(army.share * 100) }}%</b>
        </li>
      </ul>
      <time :class="{ late: left <= 20 }">{{ clock }}</time>
      <button v-if="!online" class="hold" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
    <div class="board">
      <canvas
        ref="canvas"
        :style="arena && { aspectRatio: `${arena.w} / ${arena.h}`, '--r': arena.w / arena.h }"
        :aria-label="`Battlefield: ${arena?.name}`"
        role="img"
        @pointerdown="point"
        @pointermove="point"
      />
    </div>
    <CountIn v-if="phase === 'count'" :count="count">
      <p class="lead">You are <b :style="{ color: INKS[me] }">this colour</b>. Tap, click or use the arrow keys to lead your army.</p>
    </CountIn>
    <PlayCard v-if="phase === 'paused'" title="Paused">
      <template #actions>
        <Button icon="mdi:play" @click="resume">Keep fighting</Button>
        <Button variant="line" @click="toSetup">Change map</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over'" :title="outcome.title">
      <p>{{ outcome.text }}</p>
      <ol class="ranks">
        <li v-for="army in ranked" :key="army.name"><i :style="{ background: army.ink }" />{{ army.you ? 'You' : army.name }} <b>{{ Math.round(army.share * 100) }}%</b></li>
      </ol>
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
.people i,
.ranks i,
.hud li i {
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
.picks {
  display: flex;
  gap: 4px;
}
.picks label {
  flex: 1;
  position: relative;
}
input[type="radio"] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.picks span {
  display: grid;
  place-items: center;
  height: 44px;
  font-weight: 700;
  background: var(--color-stage-panel);
  border: 1px solid var(--color-stage-line);
  border-radius: 4px;
}
.picks input:checked + span {
  background: var(--color-paper);
  color: var(--color-ink);
}
.picks input:focus-visible + span,
.maps input:focus-visible + .sheet {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
fieldset:disabled input {
  cursor: default;
}
fieldset:disabled input:not(:checked) + span {
  opacity: 0.45;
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
.hud {
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: 8px 16px;
  padding: 10px max(12px, env(safe-area-inset-right)) 10px max(12px, env(safe-area-inset-left));
}
.bar {
  grid-column: 1 / -1;
  display: flex;
  height: 16px;
  border-radius: 4px;
  overflow: hidden;
}
.bar i {
  flex: 0 0 0;
  transition: flex-grow 0.15s linear;
}
.hud ul {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 18px;
}
.hud li {
  display: flex;
  align-items: center;
  gap: 7px;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.hud li.you .who {
  font-weight: 700;
}
.hud li.out {
  color: var(--color-stage-dim);
  text-decoration: line-through;
}
time {
  font: 400 26px/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
time.late {
  color: var(--color-sulphur);
}
.hold {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 26px;
  border-radius: 4px;
}
.hold:hover {
  background: var(--color-stage-panel);
  color: var(--color-sulphur);
}
.board {
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  margin: 0 max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
  container-type: size;
}
.board canvas {
  width: min(100cqw, 100cqh * var(--r));
  border-radius: 4px;
  touch-action: none;
  cursor: crosshair;
}
.lead {
  max-width: 34ch;
  padding-inline: 16px;
}
.ranks {
  display: inline-grid;
  gap: 2px;
  margin-top: 14px;
  text-align: left;
}
.ranks li {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ranks b {
  margin-left: auto;
  padding-left: 20px;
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
  .hud ul {
    gap: 0 12px;
  }
  .hud li {
    font-size: 16px;
  }
}
@media (max-height: 480px) {
  .hud {
    padding-block: 4px;
    gap: 2px 14px;
  }
  .bar {
    height: 8px;
  }
  .hold {
    height: 34px;
  }
  time {
    font-size: 20px;
  }
}
</style>
