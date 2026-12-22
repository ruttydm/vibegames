<script setup lang="ts">
import { Battle, RATE, type Order } from '~/games/liquidwar/battle'
import { CLASSIC, DOWN, LEFT, MAX_TEAMS, RIGHT, UP, type Rules } from '~/games/liquidwar/engine'
import { picture, plate, tilesOf } from '~/games/liquidwar/look'
import { loadEngine } from '~/games/liquidwar/load'
import { PUBLIC } from '~/games/liquidwar/lobby'
import { floorOf, loadMaps, type BattleMap } from '~/games/liquidwar/maps'
import { rollCall, type Beat, type FromRoom, type RoomState, type RoundStart, type Setup } from '~/games/liquidwar/room'
import { BattleView, INKS } from '~/games/liquidwar/view'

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
    if (message.room.open) starts.value = Date.now() + message.room.open.starts
    const { map, bots, rules } = message.room
    Object.assign(setup, { map, bots, rules: { ...rules } })
  } else if ('start' in message) {
    seat = { code: room.value!.code, key: message.start.key }
    remember()
    void begin(message.start, away.value)
  } else if ('missed' in message) {
    const { beats: count, log } = message.missed, from = beats.length
    for (let i = 0; i < count; i++) beats.push({ orders: [] })
    for (const [at, beat] of log) beats[from + at] = beat
    away.value = false
    heard = performance.now()
    sent = ''
    if (document.hidden) link.send({ away: true })
  } else if ('beat' in message) {
    heard = performance.now()
    beats.push(message.beat)
    if (document.hidden && beats.length < 50) while (beats.length) playBeat()
  }
})
const SEAT = 'vibegames.liquidwar.seat'
/** Your place in the running round, to come back to after a lost connection or a reload. */
let seat: { code: string; key: string } | undefined
const away = ref(false)
/** Beats still to play while catching up. */
const behind = ref(0)
/** The computer led your army while the tab was hidden. */
const relieved = ref(false)
let heard = 0, awaySince = 0
let retry: ReturnType<typeof setTimeout> | undefined, relief: ReturnType<typeof setTimeout> | undefined
const { copied, invite } = useInvite()
/** In the public match nobody is the host. */
const open = computed(() => room.value?.open)
const starts = ref(0)
const left = useCountdown(starts)
const hosting = computed(() => !room.value || (!open.value && room.value.host === room.value.you))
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
/** You first. When there are too many armies for one line, the biggest come next. */
const roll = computed(() => {
  const others = armies.value.filter(army => !army.you)
  if (others.length > 7) others.sort((a, b) => b.share - a.share)
  return [...armies.value.filter(army => army.you), ...others]
})
const outcome = ref({ title: '', text: '' })
const online = ref(false)

let battle: Battle | undefined, view: BattleView | undefined
let beats: Beat[] = []
let me = 0, frame = 0, last = 0, due = 0, sent = '0', refreshed = 0
let alive: boolean[] = []
let counter: ReturnType<typeof setInterval> | undefined
const held = new Set<number>()
/** The spot you sent your army to. */
let target: { x: number; y: number } | undefined
/** The joystick under a dragging finger, and the way it points. */
const stick = ref<{ x: number; y: number; dx: number; dy: number }>()
let pressed: { x: number; y: number } | undefined, dragged = 0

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
  seat = recall()
  const code = typeof route.query.join === 'string' && route.query.join.toUpperCase()
  if (seat && (code === PUBLIC || code === seat.code)) {
    lose()
    comeBack()
  } else enter()
})
onBeforeUnmount(() => {
  resign()
  halt()
  clearTimeout(relief)
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', letGo)
  document.removeEventListener('visibilitychange', hidden)
})

function enter() {
  if (typeof route.query.join === 'string') link.open({ join: route.query.join.toUpperCase(), name: playerName.value })
  else if (route.query.create === '1') openRoom()
}
function openRoom() {
  link.open({ create: true, name: playerName.value, setup: { ...setup } })
}
function joinPublic() {
  resign()
  halt()
  online.value = false
  phase.value = 'setup'
  room.value = null
  link.open({ join: PUBLIC, name: playerName.value })
}
watch(link.status, (status) => {
  if (status !== 'closed') return
  if (seat && link.refused.value) {
    // The round ended without us.
    seat = undefined
    remember()
    away.value = false
    if (phase.value === 'setup') return enter()
    trouble.value = 'That battle ended while you were away.'
  } else if (seat && phase.value !== 'over') {
    if (!away.value) lose()
    if (performance.now() - awaySince < 5 * 60000) {
      retry = setTimeout(comeBack, 1500)
      return
    }
    seat = undefined
    away.value = false
  }
  room.value = null
  if (online.value) toSetup()
})

function lose() {
  away.value = true
  awaySince = performance.now()
  letGo()
}
function comeBack() {
  if (seat) link.open({ join: seat.code, back: seat.key, at: battle ? battle.clock - 2 + beats.length : undefined })
}
/** Leave the round for good; the computer keeps the army. */
function resign() {
  clearTimeout(retry)
  if (seat) link.send({ quit: true })
  seat = undefined
  away.value = false
  remember()
}
function remember() {
  try {
    if (seat) sessionStorage.setItem(SEAT, JSON.stringify(seat))
    else sessionStorage.removeItem(SEAT)
  } catch {
    // Storage is blocked; a reload then means a lost seat.
  }
}
function recall() {
  try {
    return JSON.parse(sessionStorage.getItem(SEAT) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}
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
    team: 0,
    key: ''
  })
}

async function begin(orders: RoundStart, returning = false) {
  halt()
  const map = maps.value.find(m => m.id === orders.map) ?? maps.value[0]
  if (!map) return
  beats = []
  online.value = !!room.value
  me = orders.team
  sent = '0'
  lost.value = false
  letGo()
  arena.value = map
  trouble.value = ''
  const fight = () => {
    phase.value = 'fight'
    heard = performance.now()
    startSong('liquidwar')
  }
  if (returning) fight()
  else {
    phase.value = 'count'
    count.value = 3
    playSfx('liquidwar.count')
    counter = setInterval(() => {
      if (--count.value > 0) return
      clearInterval(counter)
      playSfx('liquidwar.go')
      fight()
    }, 1000)
  }
  let opened, bare, wall
  try {
    const [floor, engine] = await Promise.all([floorOf(map), loadEngine()])
    ;[opened, bare, wall] = await Promise.all([Battle.open(engine, floor, orders), plate(map, floor), picture(tilesOf(map).wall)])
  } catch {
    trouble.value = 'The battlefield didn’t load. Check your connection and try again.'
    return toSetup()
  }
  await nextTick()
  if (!canvas.value || arena.value !== map) return
  battle = opened
  alive = orders.names.map(() => true)
  view = new BattleView(canvas.value, battle, bare)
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
      // Play what arrived at the normal pace, and hurry when a pile builds up. A long absence takes a few frames.
      const until = performance.now() + 14
      for (; beats.length && (due >= 1 || (beats.length > 4 && performance.now() < until)); due = Math.max(0, due - 1)) playBeat()
      if (!beats.length) due = Math.min(due, 1)
      behind.value = beats.length > 60 ? beats.length : 0
      // A phone that was locked may still think it is connected.
      if (seat && !away.value && now - heard > 5000) {
        lose()
        comeBack()
      }
    } else {
      for (; due >= 1; due--) battle.step()
    }
    if (now - refreshed > 150 || battle.won >= 0) {
      refreshed = now
      refresh()
    }
    if (battle.won >= 0) decide()
  }
  view.draw(me, target)
}

function playBeat() {
  const beat = beats.shift()
  if (!battle || !beat) return
  for (const [team, computer] of beat.hands ?? []) battle.hand(team, computer)
  for (const [team, order] of beat.orders) battle.lead(team, order)
  battle.step()
}

const way = (dx: number, dy: number, slack: number) =>
  (dy < -slack ? UP : 0) | (dy > slack ? DOWN : 0) | (dx > slack ? RIGHT : 0) | (dx < -slack ? LEFT : 0)

function steer() {
  if (!battle) return
  const cursor = battle.cursors[me]!
  if (target && (!cursor.active || (target.x === cursor.x && target.y === cursor.y))) target = undefined
  let order: Order = dragged
  if (target) order = [target.x, target.y]
  else for (const key of held) order |= key
  if (!online.value) battle.lead(me, order)
  else if (String(order) !== sent) {
    sent = String(order)
    link.send({ order })
  }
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
  seat = undefined
  clearTimeout(retry)
  away.value = false
  remember()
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
  if (battle) battle.speed = setup.rules.speed
  phase.value = 'fight'
  startSong('liquidwar')
}
function hidden() {
  if (document.hidden) pause()
  if (!seat || phase.value === 'over') return
  link.send({ away: document.hidden })
  if (document.hidden) return letGo()
  sent = ''
  heard = Math.max(heard, performance.now() - 3500)
  relieved.value = !lost.value && phase.value === 'fight'
  clearTimeout(relief)
  relief = setTimeout(() => {
    relieved.value = false
  }, 5000)
}
function letGo() {
  held.clear()
  target = undefined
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
  target = undefined
}
function keyup(event: KeyboardEvent) {
  held.delete(keyFor[event.code] ?? 0)
}
/** Press a spot and the army goes there. A held mouse keeps leading it; a dragged finger becomes a joystick. */
function grab(event: PointerEvent) {
  if (phase.value !== 'fight' || event.button || !event.isPrimary) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  pressed = { x: event.clientX, y: event.clientY }
  aim(event)
}
function drag(event: PointerEvent) {
  if (!pressed || !event.isPrimary) return
  if (event.pointerType === 'mouse') return aim(event)
  const dx = event.clientX - pressed.x, dy = event.clientY - pressed.y, far = Math.hypot(dx, dy)
  if (!stick.value && far < 12) return
  target = undefined
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect(), reach = Math.min(1, STICK / (far || 1))
  stick.value = { x: pressed.x - box.left, y: pressed.y - box.top, dx: dx * reach, dy: dy * reach }
  // Eight directions of 45 degrees each, and a small dead spot in the middle.
  dragged = far < STICK * 0.15 ? 0 : way(dx / far, dy / far, Math.sin(Math.PI / 8))
}
function aim(event: PointerEvent) {
  if (!battle || !canvas.value) return
  const box = canvas.value.getBoundingClientRect()
  const place = (at: number, size: number) => Math.min(size - 2, Math.max(1, Math.floor(at * size)))
  // An army can't gather inside a wall, so that means the floor beside it.
  const [x, y] = battle.near(place((event.clientX - box.left) / box.width, battle.w), place((event.clientY - box.top) / box.height, battle.h))
  target = { x, y }
}
function drop() {
  pressed = stick.value = undefined
  dragged = 0
}
const url = () => `${location.origin}/games/liquidwar?join=${room.value?.code}`
</script>

<template>
  <div v-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="tent">
      <section class="orders" aria-label="Round settings">
        <h2 v-if="away">Getting you back into your battle…</h2>
        <template v-else-if="room && open">
          <h2>{{ chosen?.name }}</h2>
          <p class="tip">{{ open.armies }} armies, {{ open.mode.toLowerCase() }}. The last army standing wins, however long it takes. Computer generals fill the empty places.</p>
          <p class="clock" role="timer">Starts in <b>{{ left }}</b> s</p>
          <h3>{{ seats }} {{ seats === 1 ? 'player' : 'players' }} in</h3>
          <ul class="people">
            <li v-for="(person, i) in room.people" :key="person.id">
              <i :style="{ background: INKS[i] }" />
              {{ person.name }}{{ person.id === room.you ? ' (you)' : '' }}
            </li>
          </ul>
          <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="invite('Join my Liquid War battle', url())">{{ copied ? 'Link copied' : 'Bring a friend' }}</Button>
        </template>
        <template v-else-if="room">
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

        <fieldset v-if="!open && !away" :disabled="!hosting">
          <legend>Computer generals</legend>
          <label class="dial">
            <input v-model.number="setup.bots" type="range" min="0" :max="MAX_TEAMS - 1" aria-label="Computer generals">
            <output>{{ setup.bots }}</output>
          </label>
        </fieldset>
        <details v-if="!open && !away" class="rules">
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

        <div v-if="!open && !away" class="go">
          <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="!ready || room?.running" @click="start">Start the battle</Button>
          <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="!maps.length || link.status.value === 'opening'" @click="openRoom">
            {{ link.status.value === 'opening' ? 'Opening room…' : 'Open a room' }}
          </Button>
          <Button v-if="!room" variant="line" icon="mdi:sword-cross" :disabled="!maps.length || link.status.value === 'opening'" @click="joinPublic">Join the public battle</Button>
        </div>
        <p v-if="open" class="tip">You lead the army in your colour. Tap or click a spot, or use the arrow keys.</p>
        <p v-else-if="room?.running" role="status">A round is on. You’re in the next one.</p>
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
    <div class="hud">
      <div class="bar" aria-hidden="true">
        <i v-for="(army, i) in armies" :key="i" :style="{ flexGrow: army.share, background: army.ink }" />
      </div>
      <ul>
        <li v-for="army in roll" :key="army.ink" :class="{ out: !army.share, you: army.you }">
          <i :style="{ background: army.ink }" /><span>{{ army.you ? 'You' : army.name }}</span> <b>{{ Math.round(army.share * 100) }}%</b>
        </li>
      </ul>
      <button v-if="!online" aria-label="Pause" @click="pause"><Icon name="mdi:pause" /></button>
    </div>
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
      <span v-if="stick" class="stick" :style="{ left: `${stick.x}px`, top: `${stick.y}px` }"><i :style="{ translate: `${stick.dx}px ${stick.dy}px` }" /></span>
      <p v-if="phase === 'fight' && away" class="lost" role="status">The connection dropped. The computer leads your army while we get you back in…</p>
      <p v-else-if="phase === 'fight' && behind" class="lost" role="status">Catching up with the battle…</p>
      <div v-else-if="phase === 'fight' && lost" class="lost" data-on="paper" @pointerdown.stop>
        <p role="status">Your army is gone. {{ open ? 'Watch how it ends, or join the next battle.' : 'The battle goes on until one is left.' }}</p>
        <Button v-if="open" icon="mdi:sword-cross" @click="joinPublic">Next battle</Button>
      </div>
      <p v-else-if="phase === 'fight' && relieved" class="lost" role="status">The computer led your army while you were away. It’s yours again.</p>
    </div>
    <CountIn v-if="phase === 'count'" :count="count">
      <p class="lead">You are <b :style="{ color: INKS[me] }">this colour</b>. Tap or click a spot, or use the arrow keys, to lead your army.</p>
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
      <template v-if="open" #actions>
        <Button icon="mdi:sword-cross" @click="joinPublic">Next battle</Button>
        <Button variant="line" @click="emit('exit')">Leave</Button>
      </template>
      <template v-else #actions>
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
h3 {
  font-size: 20px;
}
.clock {
  margin-block: 18px;
  font-size: 22px;
}
.clock b {
  display: inline-block;
  min-width: 2ch;
  text-align: right;
  font: 400 46px/1.1 var(--font-display);
  font-variant-numeric: tabular-nums;
  color: var(--color-sulphur);
}
.people + .btn {
  margin-top: 16px;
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
  width: min(100%, 720px);
  height: auto;
  image-rendering: pixelated;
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
  cursor: crosshair;
}
.board::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--wall, none);
  background-size: calc(min(100cqw, 100cqh * var(--r)) * var(--tile)) auto;
  image-rendering: pixelated;
  filter: brightness(0.4);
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  padding: 8px 14px;
  background: var(--color-stage);
  border-radius: 4px;
  cursor: default;
}
.hud {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  column-gap: 16px;
  min-height: 60px;
  padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));
}
.bar {
  grid-column: 1 / -1;
  display: flex;
  height: 14px;
  margin-top: 10px;
  border-radius: 4px;
  overflow: hidden;
}
.bar i {
  flex: 0 0 0;
  transition: flex-grow 0.15s linear;
}
/* One line, or two on a phone: whoever doesn't fit wraps out of sight. */
.hud ul {
  display: flex;
  flex-wrap: wrap;
  column-gap: 18px;
  height: 44px;
  overflow: hidden;
}
.hud li {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 44px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.hud li i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
.hud li b {
  min-width: 3.4ch;
}
.hud .you span {
  font-weight: 700;
}
.hud .out {
  color: var(--color-stage-dim);
  text-decoration: line-through;
}
.hud button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 26px;
  border-radius: 4px;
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
@media (max-width: 760px) and (min-height: 481px) {
  .hud ul {
    height: 56px;
  }
  .hud li {
    height: 28px;
  }
}
@media (max-height: 480px) {
  .hud {
    min-height: 0;
  }
  .bar {
    height: 8px;
    margin-top: 6px;
  }
  .hud ul,
  .hud li,
  .hud button {
    height: 32px;
  }
}
</style>
