<script setup lang="ts">
import { beastOf } from '../content/beasts'
import { itemOf, SHELVES } from '../content/items'
import { CHARTS, type Spot } from '../content/places'
import { folkOf } from '../content/story'
import { ZONES, zoneOf } from '../content/zones'
import { markOf, stonesLit } from '../errands'
import { clock, errands, useAuralis } from '../play'
import type { At } from '../roads'
import { PHRASES, MOODS } from '../talk'
import type { Other } from '../talk'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** The painted map: you walk over it, the camera comes along, and what you haven't seen yet lies under clouds. */
const game = useAuralis(), desk = useDesk(), { hero, state, walk, others, says, you } = game, { place, person, now } = desk
const props = defineProps<{ /** What lies over the edges: top and bottom, in pixels */ over: [top: number, bottom: number] }>()
const view = ref<HTMLElement>(), land = ref<HTMLElement>(), air = ref<HTMLElement>(), me = ref<HTMLElement>(), fog = ref<HTMLCanvasElement>()
const size = reactive({ w: 0, h: 0 })
const wide = computed(() => Math.max(Math.min(size.w, 1500), size.h / 1.5, 720))
const chart = computed(() => CHARTS[hero.value.zone])
const zone = computed(() => zoneOf(hero.value.zone))
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

const spots = computed(() => (chart.value?.places ?? []).filter(({ kind }) => kind !== 'rare' || hero.value.rare && hero.value.rare.zone === hero.value.zone && hero.value.rare.until > now.value))
const goals = computed(() => new Set(errands(hero.value).filter(one => one.zone === hero.value.zone && one.place).map(one => one.place!)))
const back = (id: string) => Math.max(0, (hero.value.back[id] ?? 0) - now.value)
const shelf = computed(() => SHELVES[hero.value.zone]?.materials)
const stuff = (kind: string) => shelf.value?.find(([,,, node]) => node === kind)?.[0]
/** How a level feels next to yours */
const tone = (level: number) => level > hero.value.level + 2 ? 'hard' : level < hero.value.level - 4 ? 'easy' : 'fair'
const nameOf = (spot: Spot) => spot.kind === 'folk' ? folkOf(spot.who!)!.name : spot.kind === 'road' ? hero.value.zone === 'town' ? 'To the other lands' : 'The road' : spot.kind === 'hall' ? 'Clan hall' : spot.kind === 'board' ? 'Notice board' : spot.kind === 'tower' ? 'Watchtower' : spot.kind === 'sight' ? 'Something odd' : spot.kind === 'herb' || spot.kind === 'ore' ? itemOf(stuff(spot.kind)!)?.name ?? '' : beastOf(spot.who!)!.name
/** The stones on the hill in town, one for each land. They burn when you have lit them. */
const STONES: At[] = [[0.61, 0.12], [0.504, 0.146], [0.548, 0.13], [0.673, 0.135], [0.708, 0.173], [0.654, 0.198], [0.606, 0.204], [0.558, 0.2], [0.506, 0.19]]
const burning = computed(() => hero.value.zone === 'town' ? STONES.filter((_, i) => i === 0 || stonesLit(hero.value).includes(ZONES[i]!.id)) : [])
const ICONS: Record<string, string> = { road: 'mdi:sign-direction', hall: 'mdi:shield-home', board: 'mdi:bulletin-board', tower: 'mdi:telescope', sight: 'mdi:eye' }

// The camera
const cam = { x: 0.5, y: 0.7, free: false, fresh: true }
const roaming = ref(false)
let frame = 0
const tokens = new Map<string, HTMLElement>()
const token = (id: string) => (el: unknown) => void (el ? tokens.set(id, el as HTMLElement) : tokens.delete(id))
const aside = new WeakMap<HTMLElement, [x: number, y: number]>()
/** Whoever stands still next to somebody or something steps in front of it, so both can be seen. */
/** The place you stand at: you are in front of its name */
const stood = ref<string>()
function put(el: HTMLElement | undefined, [x, y]: At, walking: boolean, spread = 0) {
  if (!el) return
  const spot = walking ? undefined : spots.value.find(({ at, kind }) => kind !== 'sight' && Math.hypot(at[0] - x, at[1] - y) < 0.022), near = !!spot, step = aside.get(el) ?? [0, 0], k = calm ? 1 : 0.14
  step[0] += ((near ? spread : 0) - step[0]) * k
  step[1] += ((near ? 47 : 0) - step[1]) * k
  aside.set(el, step)
  el.style.transform = `translate3d(${x * wide.value + step[0]}px,${y * wide.value + step[1]}px,0)`
  el.style.zIndex = String(100 + Math.round(y * 200))
  el.classList.toggle('walks', walking)
  return spot?.id
}
function draw() {
  frame = requestAnimationFrame(draw)
  if (!size.w || !land.value) return
  const at = game.here(), w = wide.value, [top, bottom] = props.over
  const here = put(me.value, at, !!walk.value && game.serverNow() < walk.value.since + walk.value.long)
  if (here !== stood.value) stood.value = here
  for (const other of others.values()) put(tokens.get(other.id), game.where(other), !!other.walk && game.serverNow() < other.walk.since + other.walk.long, [-46, 46, -92, 92][(other.id.charCodeAt(0) + other.id.length) % 4])
  const half = [size.w / 2 / w, size.h / 2 / w] as const, shift = (bottom - top) / 2 / w
  if (!cam.free) {
    const k = cam.fresh ? 1 : 0.07
    cam.x += (at[0] - cam.x) * k
    cam.y += (at[1] + shift - cam.y) * k
    cam.fresh = false
  }
  const x = half[0] >= 0.5 ? 0.5 : Math.min(1 - half[0], Math.max(half[0], cam.x)), y = Math.min(1.5 - half[1] + bottom / w, Math.max(half[1] - top / w, cam.y))
  if (cam.free) [cam.x, cam.y] = [x, y]
  land.value.style.transform = `translate3d(${size.w / 2 - x * w}px,${size.h / 2 - y * w}px,0)`
  if (air.value) air.value.style.transform = `translate3d(${(size.w / 2 - x * w) * 1.18}px,${(size.h / 2 - y * w) * 1.18}px,0)`
}
let grip: { x: number; y: number; camX: number; camY: number; moved: boolean; id: number } | undefined
function down(event: PointerEvent) {
  grip = { x: event.clientX, y: event.clientY, camX: cam.x, camY: cam.y, moved: false, id: event.pointerId }
}
function move(event: PointerEvent) {
  if (!grip || grip.id !== event.pointerId) return
  const dx = event.clientX - grip.x, dy = event.clientY - grip.y
  if (!grip.moved && Math.hypot(dx, dy) < 9) return
  if (!grip.moved) view.value?.setPointerCapture(event.pointerId)
  grip.moved = cam.free = roaming.value = true
  cam.x = grip.camX - dx / wide.value
  cam.y = grip.camY - dy / wide.value
}
let dragged = false
function up() {
  dragged = !!grip?.moved
  grip = undefined
}
function tap(event: MouseEvent) {
  if (dragged) return void (dragged = false)
  if (place.value || person.value) return void (place.value = person.value = undefined)
  const { left, top } = land.value!.getBoundingClientRect(), at: At = [(event.clientX - left) / wide.value, (event.clientY - top) / wide.value]
  if (at[0] < 0 || at[1] < 0 || at[0] > 1 || at[1] > 1.5) return
  centre()
  game.say({ do: 'go', at })
}
const choose = (spot: Spot) => {
  if (dragged) return void (dragged = false)
  person.value = undefined
  place.value = place.value === spot.id ? undefined : spot.id
}
const meet = (other: Other) => {
  place.value = undefined
  person.value = person.value === other.id ? undefined : other.id
}
function centre() {
  cam.free = roaming.value = false
}
watch(() => hero.value.zone, () => {
  cam.fresh = true
  place.value = person.value = undefined
  centre()
})
watch(walk, one => one && centre())
/** Shows where a place is. */
watch(place, (id) => {
  const spot = id && chart.value && chart.value.places.find(one => one.id === id)
  if (!spot) return
  const w = wide.value, [top, bottom] = [props.over[0], props.over[1] + 190], y = (spot.at[1] - cam.y) * w + size.h / 2
  if (y < top + 70 || y > size.h - bottom) {
    cam.free = roaming.value = true
    cam.y = spot.at[1] + (bottom - top) / 2 / w
  }
})

// What you haven't seen
function clouds() {
  const canvas = fog.value, seen = hero.value.seen[hero.value.zone]
  if (!canvas || hero.value.zone === 'town') return
  const pen = canvas.getContext('2d')!, k = 24
  canvas.width = 10 * k
  canvas.height = 15 * k
  pen.fillStyle = '#131a25'
  pen.globalAlpha = 0.84
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.globalAlpha = 1
  pen.globalCompositeOperation = 'destination-out'
  for (const cell of seen ?? []) {
    const x = (cell % 10 + 0.5) * k, y = (Math.floor(cell / 10) + 0.5) * k, hole = pen.createRadialGradient(x, y, k * 0.5, x, y, k * 1.75)
    hole.addColorStop(0, '#000f')
    hole.addColorStop(0.55, '#000a')
    hole.addColorStop(1, '#0000')
    pen.fillStyle = hole
    pen.fillRect(x - 2 * k, y - 2 * k, 4 * k, 4 * k)
  }
}
watch([() => hero.value.seen[hero.value.zone]?.length, () => hero.value.zone, fog], () => nextTick(clouds))

/** Shadows of clouds that drift over the land, a bit closer to you than the ground */
const sky = ref('')
function weather() {
  const canvas = document.createElement('canvas'), n = canvas.width = canvas.height = 320, pen = canvas.getContext('2d')!
  let seed = 7
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 16; i++) {
    const x = roll() * n, y = roll() * n, r = 34 + roll() * 52
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      const blob = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
      blob.addColorStop(0, 'rgba(12,16,30,.5)')
      blob.addColorStop(1, 'rgba(12,16,30,0)')
      pen.fillStyle = blob
      pen.fillRect(0, 0, n, n)
    }
  }
  sky.value = `url(${canvas.toDataURL()})`
}
const path = computed(() => walk.value?.path.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' '))

const chosen = computed(() => spots.value.find(one => one.id === place.value))
const beast = computed(() => chosen.value?.who && chosen.value.kind !== 'folk' ? beastOf(chosen.value.who) : undefined)
const met = computed(() => person.value ? others.get(person.value) : undefined)
const wins = computed(() => beast.value ? hero.value.won[beast.value.id] ?? 0 : 0)
const friend = computed(() => beast.value && hero.value.friends[beast.value.id])
const sayable = ref(false)
watch(person, () => sayable.value = false)
const words = (id: string) => {
  const said = says.get(id)
  return said && (said.n !== undefined ? { text: PHRASES[said.n] } : { icon: MOODS[said.mood!] })
}

let watcher: ResizeObserver | undefined
onMounted(() => {
  watcher = new ResizeObserver(([entry]) => {
    size.w = entry!.contentRect.width
    size.h = entry!.contentRect.height
  })
  watcher.observe(view.value!)
  if (!calm) weather()
  clouds()
  frame = requestAnimationFrame(draw)
})
onBeforeUnmount(() => {
  watcher?.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<template>
  <div ref="view" class="map" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @click="tap">
    <div class="far" :style="{ backgroundImage: `url(/games/auralis/art/small/map-${zone.id}.webp)` }" />
    <div ref="land" class="land" :style="{ width: wide + 'px', height: wide * 1.5 + 'px' }">
      <img :key="zone.id" :src="`/games/auralis/art/maps/${zone.id}.webp`" alt="" draggable="false">
      <i v-for="(at, i) in burning" :key="i" class="burns" :style="{ left: at[0] * 100 + '%', top: at[1] / 1.5 * 100 + '%', animationDelay: -i * 0.7 + 's' }" />
      <svg v-if="path" viewBox="0 0 1000 1500" aria-hidden="true"><polyline :points="path" /></svg>
      <canvas v-show="zone.id !== 'town'" ref="fog" />
      <button
        v-for="spot in spots" :key="spot.id" class="spot" :class="[spot.kind, { on: place === spot.id, stood: stood === spot.id, goal: goals.has(spot.id), away: back(spot.kind === 'champion' ? spot.who! : spot.id) > 0 }]"
        :style="{ left: spot.at[0] * 100 + '%', top: spot.at[1] / 1.5 * 100 + '%', zIndex: 20 + Math.round(spot.at[1] * 40) }" @click.stop="choose(spot)"
      >
        <span v-if="goals.has(spot.id)" class="here" aria-hidden="true" />
        <template v-if="spot.kind === 'folk'">
          <span class="medal"><img :src="`/games/auralis/art/folk/${spot.who}.webp`" alt="" draggable="false"><em v-if="markOf(hero, spot.who!)">{{ markOf(hero, spot.who!) }}</em></span>
          <span class="tag">{{ nameOf(spot) }}</span>
        </template>
        <template v-else-if="spot.kind === 'herb' || spot.kind === 'ore'">
          <span class="node"><ItemBox :id="stuff(spot.kind)!" as="span" /></span>
          <span v-if="back(spot.id)" class="tag dim">{{ clock(back(spot.id)) }}</span>
          <span v-else class="sr-only">{{ nameOf(spot) }}</span>
        </template>
        <template v-else-if="beastOf(spot.who ?? '')">
          <img class="beast" :src="`/games/auralis/art/small/${spot.who}.webp`" alt="" draggable="false" :style="{ animationDelay: -spot.at[0] * 7 + 's' }">
          <span class="tag" :class="tone(beastOf(spot.who!)!.level)"><Icon v-if="spot.kind === 'champion'" name="mdi:crown" /><Icon v-if="spot.kind === 'rare'" name="mdi:star-four-points" /><span class="sr-only">{{ nameOf(spot) }}, level </span>{{ beastOf(spot.who!)!.level }}</span>
        </template>
        <template v-else>
          <span class="post"><Icon :name="ICONS[spot.kind]!" /></span>
          <span v-if="spot.kind !== 'sight'" class="tag">{{ nameOf(spot) }}</span><span v-else class="sr-only">{{ nameOf(spot) }}</span>
        </template>
      </button>
      <button v-for="other in others.values()" :key="other.id" :ref="token(other.id)" class="token" :class="{ on: person === other.id, mate: game.party.value.some(mate => mate.id === other.id), fights: other.fight }" @click.stop="meet(other)">
        <span v-if="words(other.id)" class="said"><Icon v-if="words(other.id)!.icon" :name="words(other.id)!.icon!" />{{ words(other.id)!.text }}</span>
        <span class="medal"><img :src="`/games/auralis/art/faces/${other.who}-${other.look}.webp`" alt="" draggable="false"><Icon v-if="other.fight" name="mdi:sword-cross" class="busy" /></span>
        <span class="tag">{{ other.name }}</span>
      </button>
      <div ref="me" class="token mine">
        <span v-if="words(you)" class="said"><Icon v-if="words(you)!.icon" :name="words(you)!.icon!" />{{ words(you)!.text }}</span>
        <img v-if="hero.side[0]" class="pet" :src="`/games/auralis/art/small/${hero.side[0]}.webp`" alt="" draggable="false">
        <span class="medal"><img :src="`/games/auralis/art/faces/${hero.who}-${hero.look}.webp`" alt="" draggable="false"></span>
        <span class="tag">{{ state.doing === 'gather' ? 'Picking…' : state.doing === 'rest' ? 'Resting' : hero.name }}</span>
      </div>
    </div>
    <div ref="air" class="air" :style="{ width: wide * 1.3 + 'px', height: wide * 1.9 + 'px' }"><i :style="{ backgroundImage: sky }" /></div>
    <button v-if="roaming" class="b slim centre" :style="{ top: over[0] + 10 + 'px' }" @click.stop="centre"><Icon name="mdi:crosshairs-gps" /> Back to me</button>

    <Transition name="rise">
      <div v-if="chosen" :key="chosen.id" class="sheet" :style="{ bottom: over[1] + 'px' }" @click.stop @pointerdown.stop>
        <template v-if="beast">
          <div class="top">
            <div class="grow">
              <h3>{{ beast.name }}</h3>
              <p class="small dim">Level {{ beast.level }}<template v-if="beast.rank === 'rare'">, rare</template><template v-if="beast.rank === 'champion'">, champion of {{ zone.name }}</template><template v-if="wins">. Beaten {{ wins === 1 ? 'once' : wins + ' times' }}</template></p>
            </div>
            <button class="shut" aria-label="Close" @click="place = undefined"><Icon name="mdi:close" /></button>
          </div>
          <p class="small about">{{ beast.about }}</p>
          <div class="drops">
            <span v-for="id in beast.drops" :key="id" class="drop"><ItemBox :id="id" as="span" /></span>
            <span v-if="friend?.mine" class="small good"><Icon name="mdi:paw" /> Follows you</span>
            <span v-else-if="beast.rank !== 'champion' || friend" class="trust small dim">Trust<span class="meter tame"><i :style="{ width: (friend?.tame ?? 0) * 100 + '%' }" /></span></span>
            <span v-else class="small dim">Follows who has beaten everybody here</span>
          </div>
          <div v-if="beast.rank === 'common'" class="row"><button class="b go wide" @click="desk.hunt(beast.id)">Hunt here</button><button class="b" @click="desk.hunt(beast.id, true)">One fight</button></div>
          <button v-else-if="beast.rank === 'champion' && back(beast.id)" class="b" disabled>Back in {{ clock(back(beast.id)) }}</button>
          <button v-else class="b go" @click="desk.hunt(beast.id, true)">{{ beast.rank === 'rare' ? `Catch it, it leaves in ${clock((hero.rare?.until ?? 0) - now)}` : 'Challenge' }}</button>
        </template>
        <template v-else>
          <div class="top">
            <div class="grow">
              <h3>{{ nameOf(chosen) }}</h3>
              <p class="small dim">{{ chosen.kind === 'folk' ? folkOf(chosen.who!)!.role : chosen.kind === 'sight' ? hero.places.includes(chosen.id) ? 'You have been here' : 'You can’t quite see it from here' : chosen.kind === 'road' ? 'Travel to another land' : chosen.kind === 'hall' ? 'Hunt together under one crest' : chosen.kind === 'board' ? 'Who is here, and what is going on' : chosen.kind === 'tower' ? 'See all the lands from up here' : itemOf(stuff(chosen.kind)!) && (itemOf(stuff(chosen.kind)!) as { about: string }).about }}</p>
            </div>
            <button class="shut" aria-label="Close" @click="place = undefined"><Icon name="mdi:close" /></button>
          </div>
          <button v-if="(chosen.kind === 'herb' || chosen.kind === 'ore') && back(chosen.id)" class="b" disabled>{{ chosen.kind === 'herb' ? 'Grows again in' : 'More in' }} {{ clock(back(chosen.id)) }}</button>
          <button v-else class="b go" @click="desk.walk(chosen.id)">{{ chosen.kind === 'folk' ? 'Talk' : chosen.kind === 'herb' ? 'Pick it' : chosen.kind === 'ore' ? 'Mine it' : chosen.kind === 'sight' ? 'Have a look' : 'Go there' }}</button>
        </template>
      </div>
      <div v-else-if="met" :key="met.id" class="sheet" :style="{ bottom: over[1] + 'px' }" @click.stop @pointerdown.stop>
        <div class="top">
          <img class="face" width="46" height="46" :src="`/games/auralis/art/faces/${met.who}-${met.look}.webp`" alt="">
          <div class="grow">
            <h3>{{ met.name }}<template v-if="met.title"> {{ met.title }}</template></h3>
            <p class="small dim">Level {{ met.level }}<template v-if="met.clan">, {{ met.clan }}</template></p>
          </div>
          <button class="shut" aria-label="Close" @click="person = undefined"><Icon name="mdi:close" /></button>
        </div>
        <div v-if="sayable" class="phrases">
          <button v-for="(phrase, i) in PHRASES" :key="phrase" class="b slim" @click="game.say({ do: 'say', n: i }); sayable = false">{{ phrase }}</button>
        </div>
        <div v-else class="row">
          <button v-if="met.fight" class="b go wide" @click="game.say({ do: 'help', fight: met.fight! }); person = undefined">Help them fight</button>
          <button v-if="!game.party.value.some(mate => mate.id === met!.id)" class="b wide" :class="{ go: !met.fight }" @click="game.say({ do: 'invite', id: met.id })">Ask along</button>
          <button v-if="hero.zone === 'arena'" class="b" @click="game.say({ do: 'dare', id: met.id })">Challenge</button>
          <button class="b" @click="sayable = true">Say something</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.map {
  position: absolute;
  inset: 0;
  overflow: hidden;
  cursor: grab;
  touch-action: none;
  background: #10151c;
}
.map:active {
  cursor: grabbing;
}
.far {
  position: absolute;
  inset: -40px;
  background-size: cover;
  background-position: center;
  filter: blur(22px) brightness(0.4);
}
.land {
  position: absolute;
  left: 0;
  top: 0;
  will-change: transform;
}
.land > img, .land > svg, .land > canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.land > img, .land > canvas {
  mask-image: linear-gradient(#0000, #000 4%, #000 97%, #0000);
}
.land > canvas {
  z-index: 90;
}
.burns {
  position: absolute;
  width: 9%;
  aspect-ratio: 1;
  border-radius: 50%;
  transform: translate(-50%, -58%);
  background: radial-gradient(#d9f4ff 0, #7cc8ffb0 18%, #4aa0ff50 42%, #4aa0ff00 70%);
  mix-blend-mode: screen;
  pointer-events: none;
  animation: burn 3.2s ease-in-out infinite;
}
@keyframes burn {
  50% {
    opacity: 0.6;
  }
}
polyline {
  fill: none;
  stroke: #ffeebb;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-dasharray: 1 15;
  opacity: 0.85;
}
.air {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
  will-change: transform;
  z-index: 3;
}
.air i {
  position: absolute;
  inset: -640px 0 0 -640px;
  background-size: 640px 640px;
  opacity: 0.6;
  animation: drift 70s linear infinite;
}
@keyframes drift {
  to {
    transform: translate(640px, 640px);
  }
}
.spot, .token {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.spot {
  transform: translate(-50%, -100%);
  min-width: 44px;
  padding: 4px 3px 0;
}
.token {
  left: 0;
  top: 0;
  width: 0;
  overflow: visible;
  will-change: transform;
}
.token > * {
  flex: none;
}
.token.mine {
  pointer-events: none;
}
.token .medal {
  width: 42px;
  height: 42px;
  margin-top: -58px;
}
.token.mine .medal {
  border-color: #fff0cf;
  box-shadow: 0 0 0 2px var(--blood), 0 4px 9px #000b;
}
.token.mate .medal {
  border-color: var(--good);
}
.walks .medal {
  animation: step 0.5s ease-in-out infinite;
}
@keyframes step {
  50% {
    transform: translateY(-5px) rotate(4deg);
  }
}
.pet {
  position: absolute;
  top: -34px;
  left: 17px;
  height: 32px;
  filter: drop-shadow(0 2px 2px #000a);
}
.medal {
  position: relative;
  display: block;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 2.5px solid var(--gold);
  background: #3a2417;
  box-shadow: 0 3px 8px #000a;
}
.medal img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}
.medal em {
  position: absolute;
  right: -9px;
  top: -9px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--bright);
  color: #3a1a08;
  font: 700 19px/1 Almendra, serif;
  box-shadow: 0 2px 5px #0009;
  animation: hop 1.6s ease-in-out infinite;
}
@keyframes hop {
  50% {
    transform: translateY(-4px);
  }
}
.busy {
  position: absolute;
  right: -7px;
  bottom: -5px;
  padding: 2px;
  border-radius: 50%;
  background: var(--blood);
  font-size: 19px;
}
.tag {
  margin-top: 3px;
  padding: 1px 7px 2px;
  border-radius: 3px;
  background: #160e08d9;
  font-size: 13.5px;
  line-height: 1.2;
  font-weight: 700;
  white-space: nowrap;
}
.spot.stood .tag {
  visibility: hidden;
}
.tag.hard {
  color: #ff9b7c;
}
.tag.easy {
  color: #b9b0a0;
}
.tag.fair {
  color: #ffe2a0;
}
.tag :deep(svg), .tag .iconify {
  vertical-align: -2px;
  margin-right: 2px;
}
.beast {
  height: 54px;
  max-width: 84px;
  object-fit: contain;
  object-position: 50% 100%;
  filter: drop-shadow(0 4px 3px #0009);
  transform-origin: 50% 100%;
  animation: breathe 3.4s ease-in-out infinite;
}
.champion .beast {
  height: 88px;
  max-width: 120px;
}
.rare .beast {
  filter: drop-shadow(0 0 7px #ffe08a) drop-shadow(0 4px 3px #0009);
}
.away .beast, .away .node {
  opacity: 0.45;
}
@keyframes breathe {
  50% {
    transform: scale(1.03, 0.97);
  }
}
.spot.on .beast, .spot.on .medal, .spot.on .post, .spot.on .node {
  filter: drop-shadow(0 0 2px #fff3c8) drop-shadow(0 0 6px #ffdb7a);
}
.node {
  width: 34px;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid #e6d3a4;
  box-shadow: 0 3px 6px #0009;
}
.node :deep(.thing) {
  border: 0;
  border-radius: 0;
}
.post {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 2px solid var(--gold);
  background: #2b1c12;
  color: var(--bright);
  font-size: 21px;
  box-shadow: 0 3px 7px #000a;
}
.here {
  width: 15px;
  height: 15px;
  margin-bottom: 7px;
  background: var(--bright);
  border: 2px solid #6b2a10;
  transform: rotate(45deg);
  animation: point 1.2s ease-in-out infinite;
}
@keyframes point {
  50% {
    transform: translateY(5px) rotate(45deg);
  }
}
.said {
  position: absolute;
  bottom: 48px;
  padding: 5px 10px;
  border-radius: 7px;
  background: #f3e6cb;
  color: #2d1d10;
  font-weight: 700;
  font-size: 15px;
  white-space: nowrap;
  z-index: 2;
}
.said::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  border: 6px solid transparent;
  border-top-color: #f3e6cb;
  transform: translateX(-50%);
}
/* What somebody says lies over everybody who stands beside them. */
.token:has(.said) {
  z-index: 1;
}
.token .said + .medal, .token .said + .pet + .medal {
  margin-top: -58px;
}
.centre {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  z-index: 5;
}
.sheet {
  position: absolute;
  left: 10px;
  right: 10px;
  max-width: 460px;
  margin-inline: auto;
  padding: 12px 14px 14px;
  background: #1b120cf5;
  border: 2px solid var(--edge);
  border-radius: 8px;
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: default;
}
.top {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.grow {
  flex: 1;
  min-width: 0;
}
.shut {
  width: 40px;
  height: 40px;
  margin: -8px -8px 0 0;
  font-size: 22px;
  color: var(--dim);
}
.drops {
  display: flex;
  align-items: center;
  gap: 6px;
}
.drop {
  width: 36px;
}
.trust {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-left: auto;
}
.trust .meter {
  width: 84px;
}
.drops .good {
  margin-left: auto;
}
.phrases {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@container aur (max-height: 480px) {
  .about {
    display: none;
  }
  .sheet {
    gap: 7px;
    padding: 9px 12px 11px;
  }
}
</style>
