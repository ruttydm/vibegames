<script setup lang="ts">
import { createMotor } from '~/games/lunar/audio'
import { Flight, SOFT, STEP, type Happening, type Landing } from '~/games/lunar/engine'
import { BODIES, LANDERS } from '~/games/lunar/model'
import type { FromMoon, MoonRoom, Report } from '~/games/lunar/room'
import { FlightView, type Neighbour } from '~/games/lunar/view'

const emit = defineEmits<{ score: [points: number]; exit: [] }>()
const route = useRoute()
const tv = useTv()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong, ensureAudioReady } = useAudio()

const phase = ref<'setup' | 'flying' | 'paused' | 'landed' | 'crashed'>('setup')
const bodyId = ref('moon')
const landerAt = ref(1)
const body = computed(() => BODIES.find(b => b.id === bodyId.value)!)

const room = shallowRef<MoonRoom | null>(null)
const link = useGameRoom<FromMoon>('/moonroom', (message) => {
  if ('room' in message) {
    const moved = !!room.value && room.value.body !== message.room.body
    room.value = message.room
    useRatings().met(message.room.people.length)
    if (made) opened('lunar', message.room.code, tv)
    bodyId.value = message.room.body
    for (const id of others.keys()) if (!message.room.people.some(p => p.id === id)) others.delete(id)
    if (tv && !room.value.people.length) toSetup()
    if (moved) {
      others.clear()
      if (phase.value !== 'setup') fly()
    }
  } else if ('at' in message) {
    if (tv && phase.value === 'setup') void fly()
    others.set(message.by, { report: message.at, seen: performance.now() })
  } else if ('shot' in message) flight?.incoming(message.shot)
})
const { copied, invite } = useInvite()
const { opened, ticket } = useNight()
/** This screen opened the room, so it tells the game night about it. */
let made = false
const hosting = computed(() => !room.value || room.value.host === room.value.you)
const others = new Map<number, { report: Report; seen: number }>()

const canvas = ref<HTMLCanvasElement>()
const whole = ref(false)
const steady = ref(true)
const jets = ref(false)
const points = ref(0)
const landing = ref<Landing>()
const cause = ref('')
const notice = ref('')
/** Numbers on the dashboard, refreshed ten times a second */
const dash = shallowRef({ altitude: 0, fall: 0, side: 0, right: true, fuel: 1, hull: 1, power: 0, pad: '', bearing: 0, goal: 'land', orbit: 0, speed: 0 })
const table = shallowRef<{ id: number; name: string; score: number; ink: string }[]>([])

let flight: Flight | undefined, view: FlightView | undefined
let motor: ReturnType<typeof createMotor> = null
let frame = 0, last = 0, due = 0, shown = 0, told = 0
let noticeTimer: ReturnType<typeof setTimeout> | undefined
const held = reactive(new Set<string>())
const plays = usePlays()

onMounted(() => {
  initPlayer()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', letGo)
  document.addEventListener('visibilitychange', hidden)
  if (typeof route.query.join === 'string') link.open({ join: route.query.join.toUpperCase(), name: playerName.value })
  else if (route.query.create === '1') openRoom()
})
onBeforeUnmount(() => {
  plays.leave()
  opened('lunar')
  halt()
  flight = undefined
  motor?.dispose()
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', letGo)
  document.removeEventListener('visibilitychange', hidden)
})

function openRoom() {
  made = true
  link.open({ create: true, tv, name: playerName.value, body: bodyId.value })
}
watch(link.status, (status) => {
  if (status === 'closed') opened('lunar')
  if (status !== 'closed' || !room.value) return
  room.value = null
  others.clear()
  toSetup()
})
watch(bodyId, (id) => {
  if (room.value && hosting.value && room.value.body !== id) link.send({ body: id })
})

async function fly() {
  halt()
  letGo()
  whole.value = tv
  steady.value = true
  jets.value = false
  points.value = 0
  if (!tv) emit('score', 0)
  flight = new Flight(body.value, LANDERS[landerAt.value]!)
  phase.value = 'flying'
  await nextTick()
  if (!canvas.value) return
  view = new FlightView(canvas.value, flight)
  last = performance.now()
  due = 0
  refresh()
  frame = requestAnimationFrame(loop)
  if (tv) return
  plays.begin('lunar')
  startSong('lunar')
  if (await ensureAudioReady() && flight) motor ??= createMotor()
}
function halt() {
  cancelAnimationFrame(frame)
  motor?.set(0)
  stopSong()
}
function toSetup() {
  halt()
  flight = undefined
  phase.value = 'setup'
}
function relaunch() {
  if (phase.value !== 'landed') return
  letGo()
  flight?.launch()
  plays.begin('lunar')
  phase.value = 'flying'
  say('Climb into orbit for 250 points, or go straight for the next deck.')
}

function loop(now: number) {
  if (!flight || !view) return
  frame = requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (tv) {
    const lead = neighbours(now)[0]
    if (lead) Object.assign(flight.craft, { x: lead.x, y: lead.y })
    for (due += dt; due >= STEP; due -= STEP) flight.step(STEP, true)
    view.look(dt, whole.value)
  } else if (phase.value !== 'paused') {
    steer(dt)
    for (due += dt; due >= STEP; due -= STEP) flight.step(STEP)
    for (const item of flight.news.splice(0)) heard(item)
    view.look(dt, whole.value)
    motor?.set(flight.burn)
    if (room.value && now - told > 66) {
      told = now
      const { x, y, vx, vy, angle, hull } = flight.craft
      const report: Report = [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(vx * 10) / 10, Math.round(vy * 10) / 10, Math.round(angle * 1000) / 1000, Math.round(hull), Math.round(flight.burn * 100) / 100, flight.score, landerAt.value]
      link.send({ at: report })
    }
  }
  view.draw(neighbours(now), whole.value, tv)
  if (now - shown > 100) {
    shown = now
    refresh()
  }
}

function neighbours(now: number): Neighbour[] {
  const list: Neighbour[] = []
  for (const person of room.value?.people ?? []) {
    const other = others.get(person.id)
    // A report with an empty hull is a wreck; an old one is someone who looked away.
    if (!other || now - other.seen > 4000 || !other.report[5]) continue
    const [x, y, vx, vy, angle, , power, , lander] = other.report, late = Math.min(0.25, (now - other.seen) / 1000)
    list.push({ name: person.name, x: x + vx * late, y: y + vy * late, angle, power, lander })
  }
  return list
}

const has = (...keys: string[]) => keys.some(key => held.has(key))

function steer(dt: number) {
  if (!flight) return
  const { controls } = flight
  const left = has('KeyA', 'ArrowLeft', 'left'), right = has('KeyD', 'ArrowRight', 'right')
  const push = (right ? 1 : 0) - (left ? 1 : 0)
  controls.turn = (jets.value ? 0 : push) + (has('KeyE') ? 1 : 0) - (has('KeyQ') ? 1 : 0)
  controls.slide = jets.value ? push : 0
  controls.thrust = has('KeyW', 'ArrowUp', 'thrust')
  controls.brake = has('KeyS', 'ArrowDown', 'KeyB', 'brake')
  controls.boost = has('Space')
  controls.fire = has('KeyF', 'fire')
  controls.steady = steady.value
  if (has('ShiftLeft', 'ShiftRight')) controls.throttle = Math.min(1, controls.throttle + dt)
  if (has('KeyC')) controls.throttle = Math.max(0, controls.throttle - dt)
}

function heard(item: Happening) {
  if (item.type === 'alarm' || item.type === 'thud') playSfx('lunar.' + item.type)
  else if (item.type === 'shot') {
    playSfx('lunar.shot')
    if (room.value) link.send({ shot: item.shot })
  } else if (item.type === 'orbit') {
    playSfx('score.up')
    say(`In orbit: 250 points. Now land at ${flight!.pad.name}.`)
  } else if (item.type === 'landed') {
    playSfx('lunar.touchdown')
    landing.value = item.landing
    plays.mark(body.value.id)
    plays.end({ won: true, score: flight!.score })
    phase.value = 'landed'
  } else {
    playSfx('lunar.thud')
    cause.value = item.cause
    plays.end({ won: false, score: flight!.score })
    phase.value = 'crashed'
  }
  if (points.value !== flight!.score) emit('score', points.value = flight!.score)
}

function say(text: string) {
  notice.value = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = ''
  }, 6000)
}

function refresh() {
  if (!flight || !view) return
  const { readings, craft, lander, pad, goal } = flight
  const side = view.sideways() * 0.25
  dash.value = {
    altitude: Math.round(flight.altitude),
    fall: -readings.climb,
    side: Math.abs(side),
    right: side > 0,
    fuel: craft.fuel / lander.fuel,
    hull: craft.hull / lander.hull,
    power: flight.burn,
    pad: pad.name,
    bearing: view.bearing(),
    goal,
    orbit: Math.round(flight.orbitSpeed * 0.25),
    speed: Math.round(Math.hypot(craft.vx, craft.vy) * 0.25)
  }
  if (room.value) {
    table.value = room.value.people.map(({ id, name }) => {
      const mine = id === room.value!.you, report = others.get(id)?.report
      return { id, name: mine ? 'You' : name, score: mine ? flight!.score : report?.[7] ?? 0, ink: LANDERS[mine ? landerAt.value : report?.[8] ?? 1]!.ink }
    }).sort((a, b) => b.score - a.score)
  }
}

function pause() {
  if (room.value || phase.value !== 'flying') return
  letGo()
  phase.value = 'paused'
  halt()
  frame = requestAnimationFrame(loop)
}
function resume() {
  phase.value = 'flying'
  startSong('lunar')
}
function hidden() {
  if (document.hidden) pause()
}
function letGo() {
  held.clear()
}

const flightKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyB', 'KeyC', 'KeyF', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space'])
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || !flight) return
  const { code } = event
  if (code === 'KeyP' || code === 'Escape') {
    if (phase.value === 'paused') resume()
    else pause()
    return
  }
  if (phase.value !== 'flying') return
  if (flightKeys.has(code)) {
    if (code === 'Space' && (event.target as HTMLElement).closest?.('button')) return
    event.preventDefault()
    held.add(code)
  }
  if (event.repeat) return
  if (code === 'KeyZ') flight.controls.throttle = 1
  if (code === 'KeyX') flight.controls.throttle = 0
  if (code === 'KeyT') steady.value = !steady.value
  if (code === 'KeyR') jets.value = !jets.value
  if (code === 'KeyM') whole.value = !whole.value
  if (code === 'KeyN') flight.nextPad()
}
function keyup(event: KeyboardEvent) {
  held.delete(event.code)
}
function hold(key: string, on: boolean) {
  if (on) held.add(key)
  else held.delete(key)
}
const one = (value: number) => value.toFixed(1)
const url = () => location.origin + ticket(room.value!.code).path
const buttons = [['left', 'rotate-left', 'Turn left'], ['right', 'rotate-right', 'Turn right'], ['fire', 'target', 'Fire'], ['brake', 'arrow-collapse-down', 'Brake'], ['thrust', 'fire', 'Thrust']] as const
</script>

<template>
  <TvLobby v-if="tv && room && phase === 'setup'" :code="room.code" :people="room.people" :count="room.people.length" tip="The first pilot picks the world. Start the descent on each phone to appear on the TV." />
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="hangar">
      <section v-if="room" class="crew" aria-label="Room">
        <div>
          <p>Room code</p>
          <p class="code">{{ ticket(room.code).code }}</p>
        </div>
        <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="invite('Fly Lunar with me', url())">{{ copied ? 'Link copied' : 'Share invite link' }}</Button>
        <ul>
          <li v-for="person in room.people" :key="person.id">{{ person.name }}{{ person.id === room.you ? ' (you)' : '' }}</li>
        </ul>
      </section>

      <fieldset class="worlds" :disabled="!hosting">
        <legend>{{ hosting ? 'Where to?' : 'The host picks the world' }}</legend>
        <label v-for="world in BODIES" :key="world.id">
          <input v-model="bodyId" type="radio" name="body" :value="world.id">
          <span class="view" :style="{ background: world.sky }">
            <i :style="{ background: world.ground, borderColor: world.line, width: 74 + world.radius / 50 + 'px' }" />
          </span>
          <b>{{ world.name }}</b>
          <small>{{ world.gravity.toFixed(2) }} m/s²</small>
        </label>
      </fieldset>

      <fieldset class="landers">
        <legend>Your lander</legend>
        <label v-for="(craft, i) in LANDERS" :key="craft.name">
          <input v-model="landerAt" type="radio" name="lander" :value="i">
          <span class="card">
            <svg viewBox="-42 -46 84 84" aria-hidden="true">
              <path d="M-14 9-28 30M14 9 28 30M-36 30h14M22 30h14" fill="none" stroke="#c9cede" stroke-width="4" stroke-linecap="round" />
              <path d="M-7 12h14l4 10h-22z" fill="#5b6484" />
              <path d="M-24-3h48v16h-48z" fill="#e08a2a" />
              <path d="M-15-4-19-14-10-30h20l9 16-4 10z" :fill="craft.ink" />
              <circle cy="-16" r="6" fill="#8fd8ff" stroke="#151a2e" stroke-width="3" />
            </svg>
            <span><b>{{ craft.name }}</b><small>{{ craft.about }}</small></span>
          </span>
        </label>
      </fieldset>

      <div class="go">
        <Button size="lg" icon="mdi:rocket-launch" @click="fly">Start the descent</Button>
        <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="link.status.value === 'opening'" @click="openRoom">
          {{ link.status.value === 'opening' ? 'Opening room…' : 'Open a room' }}
        </Button>
      </div>
      <p v-if="link.problem.value" class="problem" role="alert">{{ link.problem.value }}</p>
      <p class="tip">Land upright on a flat deck: slower than {{ SOFT.fall }} m/s down and {{ SOFT.drift }} m/s sideways. Hold brake to turn the engine against your flight.</p>
    </div>
  </div>

  <div v-else class="flight">
    <canvas ref="canvas" role="img" :aria-label="`Flying over ${body.name}`" />

    <dl v-if="!tv" class="dash">
      <div><dt>Height</dt><dd>{{ dash.altitude }} m</dd></div>
      <div :class="{ hot: dash.fall > SOFT.fall }"><dt>{{ dash.fall < 0 ? 'Climbing' : 'Falling' }}</dt><dd>{{ one(Math.abs(dash.fall)) }}</dd></div>
      <div :class="{ hot: dash.side > SOFT.drift }"><dt>Sideways</dt><dd><Icon v-if="dash.side >= 0.1" :name="dash.right ? 'mdi:arrow-right' : 'mdi:arrow-left'" />{{ one(dash.side) }}</dd></div>
      <div v-for="[name, value] in ([['Fuel', dash.fuel], ['Hull', dash.hull]] as const)" :key="name" class="gauge" :class="{ hot: value < 0.25 }">
        <dt>{{ name }}</dt>
        <dd><span class="sr-only">{{ Math.round(value * 100) }}%</span><i :style="{ width: value * 100 + '%' }" /></dd>
      </div>
    </dl>

    <p v-if="!tv" class="goal">
      <Icon v-if="dash.bearing" :name="dash.bearing > 0 ? 'mdi:arrow-right-bold' : 'mdi:arrow-left-bold'" />
      <Icon v-else name="mdi:arrow-down-bold" />
      <span v-if="dash.goal === 'orbit'">Orbit at {{ dash.orbit }} m/s (now {{ dash.speed }}), or land at {{ dash.pad }}</span>
      <span v-else>Land at {{ dash.pad }}</span>
    </p>
    <p class="notice" role="status">{{ notice }}</p>

    <ol v-if="room" class="table" aria-label="Pilots">
      <li v-for="pilot in table" :key="pilot.id"><i :style="{ background: pilot.ink }" />{{ pilot.name }} <b>{{ pilot.score }}</b></li>
    </ol>

    <div class="tools">
      <button class="key" :class="{ held: whole }" aria-label="Map" :aria-pressed="whole" @click="whole = !whole"><Icon name="mdi:map" /></button>
      <span v-if="tv && room">{{ ticket(room.code).code }}</span>
      <button v-else class="key" aria-label="Next deck" @click="flight?.nextPad()"><Icon name="mdi:flag" /></button>
      <button v-if="!room" class="key" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
    <p v-if="jets || !steady" class="modes">{{ jets ? 'Side jets on (R)' : '' }} {{ steady ? '' : 'Steady off (T)' }}</p>

    <div v-if="!tv" class="pad" aria-label="Flight controls" @contextmenu.prevent>
      <button
        v-for="[key, icon, label] in buttons"
        :key="key"
        class="key"
        :class="[key, { held: held.has(key) }]"
        :aria-label="label"
        @pointerdown.prevent="hold(key, true)"
        @pointerup="hold(key, false)"
        @pointercancel="hold(key, false)"
        @pointerleave="hold(key, false)"
      >
        <Icon :name="'mdi:' + icon" />
      </button>
    </div>

    <PlayCard v-if="phase === 'paused'" title="Paused">
      <dl class="help">
        <div><dt><kbd>A</kbd> <kbd>D</kbd></dt><dd>Turn</dd></div>
        <div><dt><kbd>W</kbd></dt><dd>Thrust</dd></div>
        <div><dt><kbd>S</kbd></dt><dd>Brake</dd></div>
        <div><dt><kbd>Shift</kbd> <kbd>C</kbd></dt><dd>Steady power up, down</dd></div>
        <div><dt><kbd>Z</kbd> <kbd>X</kbd></dt><dd>Full power, engine off</dd></div>
        <div><dt><kbd>Space</kbd></dt><dd>Boost</dd></div>
        <div><dt><kbd>F</kbd></dt><dd>Fire</dd></div>
        <div><dt><kbd>M</kbd> <kbd>N</kbd></dt><dd>Map, next deck</dd></div>
        <div><dt><kbd>R</kbd> <kbd>T</kbd></dt><dd>Side jets, steadying</dd></div>
      </dl>
      <template #actions>
        <Button icon="mdi:play" @click="resume">Fly on</Button>
        <Button variant="line" @click="toSetup">Change world</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'landed' && landing" earned :title="`${landing.pad}, down safely`">
      <p><b class="points">+{{ landing.points }}</b></p>
      <p>{{ landing.off < 3 ? 'Dead centre' : `${Math.round(landing.off)} m from the middle` }}, touching down at {{ one(landing.fall) }} m/s. The tank is topped up for the next hop.</p>
      <template #actions>
        <Button icon="mdi:rocket-launch" @click="relaunch">Lift off</Button>
        <Button variant="line" @click="toSetup">Change world</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'crashed'" earned title="Lander lost">
      <p>{{ cause }} You scored {{ points }}.</p>
      <template #actions>
        <Button icon="mdi:restart" @click="fly">Fly again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Change world' }}</Button>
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
.hangar {
  max-width: 1180px;
  margin-inline: auto;
  padding: clamp(18px, 3vw, 40px) max(16px, env(safe-area-inset-right)) 32px max(16px, env(safe-area-inset-left));
  display: grid;
  gap: 28px;
}
legend {
  font: 400 clamp(24px, 2.6vw, 36px)/1.1 var(--font-display);
  margin-bottom: 14px;
}
label {
  position: relative;
  display: block;
  min-width: 0;
}
input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  z-index: 1;
}
small {
  display: block;
  font-size: 16px;
  line-height: 1.25;
  color: var(--color-stage-dim);
}
.worlds {
  display: grid;
  grid-template-columns: repeat(9, 1fr);
  gap: 12px;
}
.view {
  position: relative;
  display: block;
  height: 116px;
  margin-bottom: 8px;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
  overflow: hidden;
}
.view i {
  position: absolute;
  left: 50%;
  top: 46%;
  aspect-ratio: 1;
  border: 4px solid;
  border-radius: 50%;
  transform: translateX(-50%);
}
label:hover .view,
label:hover .card {
  border-color: var(--color-stage-dim);
}
input:checked + .view,
input:checked + .card {
  border-color: var(--color-sulphur);
}
input:checked ~ b {
  color: var(--color-sulphur);
}
input:focus-visible + span {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
fieldset:disabled input {
  cursor: default;
}
fieldset:disabled label:not(:has(:checked)) {
  opacity: 0.35;
}
.landers {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.card {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 100%;
  padding: 12px;
  background: var(--color-stage-panel);
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
}
.card svg {
  flex: none;
  width: 62px;
}
.go {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.tip {
  max-width: 66ch;
  color: var(--color-stage-dim);
}
.problem {
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 10px 14px;
}
.crew {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 14px 32px;
}
.code {
  font: 400 46px/1.1 var(--font-display);
  user-select: all;
  white-space: nowrap;
}
.crew ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  font-weight: 700;
}

.flight {
  position: relative;
  height: 100%;
  overflow: hidden;
}
.flight > canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.dash,
.goal,
.table,
.modes {
  position: absolute;
  z-index: 1;
  background: #10131fd9;
  border-radius: 4px;
}
.dash {
  top: 12px;
  left: max(12px, env(safe-area-inset-left));
  display: grid;
  grid-template-columns: 1fr;
  gap: 2px;
  width: 218px;
  padding: 10px 14px;
  font-variant-numeric: tabular-nums;
}
.dash div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  line-height: 1.45;
}
.dash dt {
  color: var(--color-stage-dim);
}
.dash dd {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: 700;
}
.hot dd {
  color: #ff8a7a;
}
.gauge dd {
  width: 104px;
  height: 12px;
  background: var(--color-stage-line);
  border-radius: 2px;
  overflow: hidden;
}
.gauge i {
  align-self: stretch;
  background: var(--color-sulphur);
}
.gauge.hot i {
  background: var(--color-match);
}
.goal {
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-weight: 700;
  line-height: 1.25;
}
.goal .iconify {
  flex: none;
  font-size: 24px;
  color: var(--color-sulphur);
}
.notice {
  position: absolute;
  z-index: 1;
  top: 66px;
  left: 50%;
  width: min(420px, 90%);
  transform: translateX(-50%);
  text-align: center;
  font-weight: 700;
  color: var(--color-ink);
}
.notice:not(:empty) {
  background: var(--color-sulphur);
  border-radius: 4px;
  padding: 8px 14px;
}
.tools {
  position: absolute;
  z-index: 1;
  top: 12px;
  right: max(12px, env(safe-area-inset-right));
  display: flex;
  gap: 6px;
}
.tools .key {
  width: 46px;
  height: 46px;
  font-size: 24px;
}
.table {
  top: 70px;
  right: max(12px, env(safe-area-inset-right));
  padding: 8px 12px;
  max-width: 210px;
}
.table li {
  display: flex;
  align-items: center;
  gap: 8px;
  line-height: 1.5;
}
.table i {
  flex: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
}
.table b {
  margin-left: auto;
  padding-left: 12px;
  font-variant-numeric: tabular-nums;
}
.modes {
  bottom: 14px;
  left: 14px;
  padding: 6px 12px;
}
.pad {
  display: none;
}
.points {
  font: 400 44px/1.1 var(--font-display);
  color: var(--color-sulphur);
}
.help {
  display: grid;
  grid-template-columns: auto auto;
  gap: 8px 28px;
  text-align: left;
}
.help div {
  display: flex;
  align-items: center;
  gap: 10px;
}
.help dt {
  white-space: nowrap;
}
.help kbd {
  font-size: 16px;
}
@media (max-width: 1000px) {
  .worlds {
    grid-template-columns: repeat(3, 1fr);
  }
  .landers {
    grid-template-columns: 1fr 1fr;
  }
  .view {
    height: 88px;
  }
}
@media (max-width: 600px) {
  .landers {
    grid-template-columns: 1fr;
  }
  .card {
    padding-block: 6px;
  }
  .card svg {
    width: 48px;
  }
  .go .btn {
    width: 100%;
  }
}
@media (pointer: coarse) {
  .help {
    display: none;
  }
  .pad {
    position: absolute;
    z-index: 1;
    inset: auto max(12px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
    display: grid;
    grid-template-columns: 68px 68px 1fr 68px 68px;
    gap: 8px;
    pointer-events: none;
  }
  .pad .key {
    height: 72px;
    pointer-events: auto;
  }
  .pad .fire {
    grid-area: 1 / 4;
    height: 52px;
    align-self: end;
  }
  .pad .left {
    grid-area: 2 / 1;
  }
  .pad .right {
    grid-area: 2 / 2;
  }
  .pad .brake {
    grid-area: 2 / 4;
  }
  .pad .thrust {
    grid-area: 1 / 5 / 3 / 5;
    height: auto;
  }
}
@media (max-width: 760px) {
  .dash {
    top: 8px;
    left: 8px;
    width: 170px;
    padding: 6px 10px;
    font-size: 16px;
  }
  .gauge dd {
    width: 76px;
  }
  .goal {
    top: auto;
    bottom: 168px;
    width: max-content;
    max-width: calc(100% - 24px);
  }
  .notice {
    top: 180px;
  }
  .tools {
    top: 8px;
    right: 8px;
  }
  .table {
    top: 62px;
    right: 8px;
    font-size: 16px;
  }
}
@media (max-height: 480px) {
  .dash {
    font-size: 16px;
    padding: 4px 10px;
    width: 180px;
  }
  .dash div {
    line-height: 1.3;
  }
}
</style>
