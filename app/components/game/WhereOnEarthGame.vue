<script setup lang="ts">
import QRCode from 'qrcode'
import SparkFuse from '~/games/brightspark/SparkFuse.vue'
import EarthMap, { type Aim } from '~/games/whereonearth/EarthMap.vue'
import EarthPicture from '~/games/whereonearth/EarthPicture.vue'
import EarthSetup from '~/games/whereonearth/EarthSetup.vue'
import { KINDS, ranking, seat, shrinks, STAKE, TICKETS, worthAt, type EarthMine, type EarthView, type Setup, type Told, type Traveller } from '~/games/whereonearth/kinds'
import type { Scene } from '~/games/whereonearth/map'
import { loadWorld, silhouette, type World } from '~/games/whereonearth/world'
import { PUBLIC } from '~/utils/matches'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const MEMO = 'vibegames.whereonearth.memo', SETUP = 'vibegames.whereonearth.setup', BEST = 'vibegames.whereonearth.best'
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { mark } = usePlays()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { view, mine, you, tv, leading, left, seconds, problem, lost, opening, open: stage, wait, code, create, join, resume, send } = useTable<EarthView, EarthMine>('/globe', 'whereonearth', ({ phase, people, solo, trip }, you) => {
  if (phase !== 'final') return
  const score = people.find(({ id }) => id === you)?.score ?? 0
  return solo ? { score, won: !!trip && (!!trip.round || trip.lap > 1) } : ranked(people.map(({ score }) => score), score)
})

/** With a TV in the room the phones stay quiet. */
const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
const world = shallowRef<World>()
const broken = ref(false)
const still = ref(false)
const map = ref<InstanceType<typeof EarthMap>>()
const root = ref<HTMLElement>()
const head = ref<HTMLElement>()
const panel = ref<HTMLElement>()

function stored(key: string) {
  try {
    return localStorage.getItem(key) ?? undefined
  } catch {
    return undefined
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Without storage it is forgotten.
  }
}
async function fetchWorld() {
  broken.value = false
  try {
    world.value = await loadWorld()
  } catch {
    broken.value = true
  }
}
function enter() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else create()
}
function begin() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (route.query.play === '1') return create({ solo: true })
  // Tonight's guests said who they are at the door.
  if (active.value || known.value || code.value === PUBLIC) return enter()
  asking.value = true
}
let measure: ResizeObserver | undefined
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  still.value = matchMedia('(prefers-reduced-motion: reduce)').matches
  best.value = Number(stored(BEST)) || 0
  void fetchWorld()
  resume(code.value, begin)
  window.addEventListener('keydown', keys)
  measure = new ResizeObserver(fit)
  measure.observe(root.value!)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', keys)
  measure?.disconnect()
  stopSong()
  emit('score', undefined)
})

// ---- What a browser remembers: the level, the atlas and the setup of last time
const count = (memo?: string) => {
  try {
    return Number(JSON.parse(memo ?? '').n) || 0
  } catch {
    return -1
  }
}
/** Each country of the atlas: 0 never right, up to 5, and a letter for the ones they missed last time */
const atlas = ref('')
const best = ref(0)
let asked = -1
watch(mine, (now) => {
  if (!now?.memo) return
  const before = stored(MEMO)
  // The server knows less than this browser: tell it, once at a time.
  if (count(before) > count(now.memo)) {
    if (asked !== view.value!.serial) send({ memo: before })
    asked = view.value!.serial
  } else if (count(now.memo)) store(MEMO, now.memo)
  try {
    atlas.value = JSON.parse(stored(MEMO) ?? now.memo).a
  } catch {
    atlas.value = ''
  }
})
const level = (i: number) => '012345'.includes(atlas.value[i] ?? '0') ? Number(atlas.value[i] ?? 0) : 'abcdef'.indexOf(atlas.value[i]!)
const inked = computed(() => [...atlas.value].filter((_, i) => level(i) > 0).length)
const due = computed(() => [...atlas.value].filter(mark => /[a-f]/.test(mark)).length)
let set = false
watch(() => view.value?.phase === 'lobby' && leading.value && !stage.value, (ready) => {
  if (!ready || set) return
  set = true
  try {
    const last = JSON.parse(stored(SETUP) ?? 'null')
    if (last) send({ setup: last })
  } catch {
    // The setup of last time is no good any more.
  }
}, { immediate: true })
function change(setup: Setup) {
  store(SETUP, JSON.stringify(setup))
  send({ setup })
}

// ---- What is going on
const phase = computed(() => view.value?.phase)
const kind = computed(() => view.value?.kind)
const look = computed(() => kind.value && KINDS[kind.value])
const input = computed(() => mine.value?.input)
const result = computed(() => view.value?.result)
const picture = computed(() => view.value?.picture)
const trip = computed(() => view.value?.trip)
const people = computed(() => view.value?.people ?? [])
const me = computed(() => people.value.find(({ id }) => id === you.value))
const standings = computed(() => ranking(people.value))
const winner = computed(() => standings.value[0])
const place = (person: Traveller) => standings.value.filter(({ score, land }) => score > person.score || (score === person.score && land > person.land)).length + 1
const paused = computed(() => view.value?.paused != null)
const open = computed(() => phase.value === 'ask' && !!input.value && !!me.value && !me.value.ready && !paused.value && !lost.value)
const answered = computed(() => people.value.filter(({ ready }) => ready).length)
const last = computed(() => !!view.value && !trip.value && view.value.round === view.value.rounds - 1)
const since = computed(() => view.value ? Math.max(0, view.value.duration - (left.value ?? view.value.duration)) / 1000 : 0)
const worth = computed(() => view.value && kind.value ? (phase.value === 'ask' ? worthAt(kind.value, since.value) : 100) * view.value.worth / 100 : 0)
const named = (id: number) => id === you.value ? 'You' : people.value.find(person => person.id === id)?.name ?? 'Somebody'
/** One letter for each player on the map, or two when they begin the same */
const letters = computed(() => {
  const first = (name: string) => [...name][0]!.toUpperCase()
  return new Map(people.value.map(({ id, name }) => [id, people.value.some(other => other.id !== id && first(other.name) === first(name)) ? first(name) + ([...name].at(-1) ?? '').toLowerCase() : first(name)]))
})
const chip = (id: number) => ({ 'data-on': seat(id).on, 'style': { background: seat(id).ink } })
/** The same for the canvas */
const paint = (id: number) => ({ ink: seat(id).ink, on: seat(id).on === 'ink' ? '#151a2e' : '#fdfaf0' })
const thousand = (n: number) => Math.round(n).toLocaleString('en-US')

/** The form, flag, plan or sizes. When the answer is out, the map takes over from a form and a flag. */
const print = computed(() => {
  const its = picture.value
  if (!its || its.t === 'map' || its.t === 'route' || (phase.value !== 'ask' && phase.value !== 'reveal')) return
  return result.value && (its.t === 'shape' || its.t === 'flag') ? undefined : its
})

// ---- What this player is about to say
const chosen = ref<{ shape?: number; lon: number; lat: number }>()
const path = ref<number[]>([])
const sure = ref(false)
const card = ref<number>()
const hint = ref('')
watch(() => view.value?.serial, () => {
  chosen.value = undefined
  card.value = undefined
  hint.value = ''
  sure.value = false
  path.value = picture.value?.t === 'route' ? [picture.value.from] : []
}, { immediate: true })
const arrived = computed(() => picture.value?.t === 'route' && path.value.at(-1) === picture.value.to)
function pick(at: { shape?: number; lon: number; lat: number }) {
  if (!open.value || !input.value || !world.value) return
  const { t } = input.value, country = at.shape !== undefined && world.value.shapes[at.shape]!.kind === 0 ? at.shape : undefined
  hint.value = ''
  if (t === 'route') {
    if (country === undefined) return
    const at = path.value.indexOf(country), near = world.value.shapes[path.value.at(-1)!]!.near
    if (at >= 0) path.value = path.value.slice(0, at + 1)
    else if (arrived.value) hint.value = 'You are there. Tap a country on your way to go back to it.'
    else if (near.includes(country)) path.value = [...path.value, country]
    else return hint.value = 'That one doesn’t touch the country where you are.'
    playSfx('earth.step')
  } else if (t === 'tap') {
    if (!input.value.exact && country === undefined) return hint.value = at.shape === undefined ? 'That is water.' : 'That one is never asked. Try another.'
    chosen.value = { ...at, shape: input.value.exact ? undefined : country }
    playSfx('earth.tap')
  }
}
const ready = computed(() => input.value?.t === 'tap' ? !!chosen.value : input.value?.t === 'route' && arrived.value)
function say(data: object) {
  if (!open.value) return
  send({ ...data, sure: sure.value || undefined })
  playSfx(sure.value ? 'earth.stamp' : 'earth.lock')
}
function confirm() {
  if (!ready.value) return
  if (input.value!.t === 'route') say({ path: path.value })
  else say({ at: [chosen.value!.lon, chosen.value!.lat], shape: chosen.value!.shape })
}
const choose = (i: number) => input.value?.t === 'choice' && !input.value.out?.includes(i) && say({ pick: i })
/** A stamp is for who is sure: twice as much, or a loss. */
const stampable = computed(() => open.value && !view.value?.solo && kind.value !== 'post' && (mine.value?.stamps ?? 0) > 0)
function post() {
  if (card.value === undefined || me.value?.ready || phase.value !== 'choose') return
  send({ send: card.value })
  playSfx('earth.stamp')
}
const skip = () => send({ skip: true })
/** One friendly line about the help somebody gets */
const fit = () => {
  const box = root.value?.getBoundingClientRect(), below = head.value?.getBoundingClientRect(), side = panel.value?.getBoundingClientRect()
  if (!box) return
  // The scores stand at the bottom of the map.
  const next = { top: below?.height ? below.bottom - box.top : 0, right: 0, bottom: below?.height && !view.value?.solo && !flat.value ? tv.value ? 76 : 46 : 0, left: 0 }
  if (side?.width) {
    if (side.width > box.width * 0.7) next.bottom += box.bottom - side.top
    else next.right = box.right - side.left
  }
  if (Object.entries(next).some(([key, value]) => Math.abs(value - pad.value[key as keyof typeof next]) > 2)) pad.value = next
  tall.value = box.height > box.width * 1.05
}
/** Flags to choose from take most of a screen, so the scores step aside. */
const flat = computed(() => kind.value === 'flags' && !result.value && !tv.value)
const pad = ref({ top: 0, right: 0, bottom: 0, left: 0 })
const tall = ref(false)
watch([head, panel, flat], ([head, panel], [oldHead, oldPanel]) => {
  for (const el of [oldHead, oldPanel]) if (el) measure?.unobserve(el)
  for (const el of [head, panel]) if (el) measure?.observe(el)
  fit()
}, { flush: 'post' })
const help = computed(() => {
  if (!view.value || !input.value || view.value.round > 2 || picture.value?.t === 'sizes') return ''
  if (input.value.t === 'choice') return `You choose from ${input.value.options.length}. The more you know, the more there are.`
  if (input.value.t === 'tap') return input.value.box ? 'We brought you close. The more you know, the further away you start.' : 'You start with the whole world, because you know a lot.'
  return ''
})

// ---- The map
const owned = computed(() => Object.fromEntries(Object.entries(view.value?.owned ?? {}).map(([shape, id]) => [shape, { ...paint(id), letter: letters.value.get(id) ?? '' }])))
const middle = (shape: number): [number, number] => [world.value!.shapes[shape]!.lon, world.value!.shapes[shape]!.lat]
const label = (shape: number, text: string, strong = true) => ({ lon: middle(shape)[0], lat: middle(shape)[1], text, strong, of: shape })
const pins = computed(() => (result.value?.told ?? []).filter((told): told is Told & { at: [number, number] } => !!told.at).map(({ id, at }) => ({ lon: at[0], lat: at[1], ...paint(id), letter: letters.value.get(id) })))
const scene = computed<Scene>(() => {
  const its = picture.value, out = result.value, own = owned.value
  if (!view.value || !world.value) return {}
  const chart = () => ({ known: Object.fromEntries([...atlas.value].flatMap((_, i) => level(i) ? [[i, level(i) > 2 ? 2 : 1]] : [])) as Scene['known'], rings: true })
  if (phase.value === 'lobby') return view.value.solo && inked.value ? chart() : {}
  if (phase.value === 'final') return trip.value ? { ...chart(), trail: [{ ink: '#d92b1e', stops: trip.value.stops.map(({ at }) => at) }] } : { owned: own, rings: true }
  if (phase.value === 'choose') return { owned: own, lit: card.value === undefined ? undefined : [mine.value!.hand![card.value]!.shape] }
  if (phase.value === 'card') return { owned: own, trail: trip.value && trip.value.stops.length > 1 ? [{ ink: '#d92b1e', stops: trip.value.stops.map(({ at }) => at), fly: true }] : undefined }
  if (out) {
    if (out.cards) return { owned: own, lit: out.cards.map(({ shape }) => shape), labels: out.cards.map(({ shape, name }) => label(shape, name)), pins: pins.value }
    if (its?.t === 'route') {
      const road = out.told.filter(({ path }) => path).map(({ id, path }) => ({ ink: seat(id).ink, stops: path!.map(middle) }))
      return { owned: own, lit: [its.from, its.to], labels: its.names.map(({ at, text }) => ({ lon: at[0], lat: at[1], text })), trail: [{ ink: '#ffcf21', stops: its.names.map(({ at }) => at) }, ...view.value.people.length > 1 ? [] : road] }
    }
    const star = out.capital && (kind.value === 'capital' || kind.value === 'drop')
    return { owned: own, lit: [out.shape], labels: star ? [] : [label(out.shape, out.name)], pins: [...star ? [{ lon: out.capital!.at[0], lat: out.capital!.at[1], ink: '#ffcf21', star: true, label: out.capital!.name }] : [], ...pins.value] }
  }
  const ink = seat(you.value < 0 ? 0 : you.value).ink
  if (its?.t === 'route') {
    const road = Object.fromEntries(path.value.slice(1).map((shape, i) => [shape, { ink: '#ffcf21', on: '#151a2e', letter: shape === its.to ? '' : String(i + 1) }])), only = input.value?.t === 'route' ? input.value.only : undefined
    return { owned: road, lit: [its.from, its.to], rings: true, only, labels: its.names.map(({ at, text }) => ({ lon: at[0], lat: at[1], text })), trail: path.value.length > 1 ? [{ ink: '#fdfaf0', stops: path.value.map(middle), fly: true }] : undefined }
  }
  if (input.value?.t === 'tap') return { owned: own, rings: true, lit: input.value.lit, chosen: chosen.value && { ...chosen.value, ink } }
  if (its?.t === 'map') return { owned: own, lit: its.lit, missing: its.missing, labels: its.names?.map(({ at, text }) => ({ lon: at[0], lat: at[1], text })) }
  return { owned: own }
})
const aim = computed<Aim>(() => {
  const its = picture.value, out = result.value, key = view.value?.serial ?? 0, here = trip.value?.stops.at(-1)?.at[0]
  if (!view.value) return { key: 'door' }
  if (phase.value === 'lobby') return { key: 'lobby' }
  if (phase.value === 'final') return trip.value ? { key: 'final', near: trip.value.stops.map(({ shape }) => shape), air: 4 } : { key: 'final' }
  if (phase.value === 'choose') return card.value === undefined ? { key, lon: 12 } : { key: `${key}/${card.value}`, near: [mine.value!.hand![card.value]!.shape], air: 4 }
  if (phase.value === 'card') return { key, lon: here, large: tall.value }
  if (out?.cards) return { key, near: out.cards.map(({ shape }) => shape), with: pins.value.map(({ lon, lat }) => [lon, lat]), air: 3 }
  if (its?.t === 'route') return { key, near: [its.from, its.to], with: its.names.map(({ at }) => at), air: 1.5 }
  if (out) return { key, near: [out.shape], with: pins.value.map(({ lon, lat }) => [lon, lat]), air: kind.value === 'missing' ? 2.4 : 3.2 }
  const box = input.value?.t === 'tap' ? input.value.box : its?.t === 'map' ? its.box : undefined
  return { key, box, lon: here, large: tall.value }
})
const drifting = computed(() => !view.value || phase.value === 'lobby')

// ---- The answer in words
const verdict = computed(() => {
  const out = result.value
  if (!out || !me.value) return
  if (out.cards) {
    const sent = out.cards.find(({ from }) => from === you.value), got = out.cards.find(({ to }) => to === you.value), { gain } = me.value
    const title = got?.knew ? 'You found it!' : sent && !sent.knew ? 'They didn’t know!' : 'Return to sender'
    return { title, good: gain > 0, said: got?.knew && sent?.knew ? 'But yours was found as well.' : undefined, gain }
  }
  const told = out.told.find(({ id }) => id === you.value), part = told?.part ?? 0, good = part >= (kind.value === 'drop' ? 0.7 : 1)
  if (trip.value) {
    const title = good ? trip.value.round ? 'Home again!' : 'On to the next!' : told && part >= 0.4 ? 'So close' : told ? 'Wrong way' : 'Missed the train'
    return { title, good, said: good ? kind.value === 'drop' ? told?.said : undefined : told?.said && (kind.value === 'drop' || kind.value === 'route' ? told.said : `You said ${told.said}.`), gain: undefined, cost: good ? undefined : told && part >= 0.4 ? 'Costs no ticket' : 'Costs a ticket' }
  }
  const title = !told ? 'Too late' : good ? kind.value === 'drop' ? 'Right there!' : 'Right!' : part >= 0.4 ? kind.value === 'find' ? 'Right next door' : 'Not bad' : 'Nope'
  return { title, good, said: told && !(good && kind.value !== 'drop') ? kind.value === 'drop' || kind.value === 'route' ? told.said : `You said ${told.said}` : undefined, gain: told?.gain ?? 0 }
})
const headline = computed(() => {
  const out = result.value
  if (!out) return
  if (kind.value === 'capital' || kind.value === 'drop') return { big: out.truth!, small: out.name }
  if (kind.value === 'plan') return { big: out.truth!, small: out.name }
  if (kind.value === 'route') {
    const least = picture.value?.t === 'route' ? picture.value.least ?? 1 : 1
    return { big: `${least === 1 ? 'One country' : `${least} countries`} in between`, small: `The shortest way goes through ${out.truth}.` }
  }
  return { big: out.name, small: kind.value === 'bigger' ? 'Really the biggest of the three' : out.capital ? `Capital: ${out.capital.name}` : '' }
})
const told = computed(() => (result.value?.told ?? []).filter(({ id }) => people.value.some(person => person.id === id)).sort((a, b) => b.gain - a.gain))

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})
watch(() => phase.value && phase.value !== 'lobby' ? me.value?.score : undefined, score => emit('score', score))
watch(phase, (now) => {
  const stops = me.value?.score ?? 0
  if (now !== 'final' || !trip.value || stops <= best.value) return
  best.value = stops
  store(BEST, String(stops))
})
watch(() => trip.value?.round, round => round && mark('lap'))

function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return
  const key = event.key.toLowerCase(), button = event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement, press = key === 'enter' || key === ' '
  if (press && button) return
  const walks = open.value && input.value?.t !== 'choice'
  if (!event.repeat && (key === 'p' || key === 'escape') && leading.value && view.value?.end) send({ pause: !paused.value })
  else if (paused.value) return
  else if (walks && map.value?.press(key)) hint.value = ''
  else if (event.repeat) return
  else if (press && walks) confirm()
  else if (key === 'backspace' && walks && path.value.length > 1) path.value = path.value.slice(0, -1)
  else if (key === 's' && stampable.value) sure.value = !sure.value
  else if (press && phase.value === 'choose') post()
  else if (press && leading.value && !stage.value && (phase.value === 'reveal' || phase.value === 'card')) skip()
  else if (/^[1-9]$/.test(key) && open.value && input.value?.t === 'choice' && Number(key) <= input.value.options.length) choose(Number(key) - 1)
  else if (/^[1-4]$/.test(key) && phase.value === 'choose' && !me.value?.ready && mine.value?.hand?.[Number(key) - 1]) card.value = Number(key) - 1
  else return
  event.preventDefault()
}

// ---- Sound
watch(() => [loud.value, phase.value, view.value?.serial, paused.value] as const, ([on, phase, serial, paused], before) => {
  if (!on || paused) return stopSong()
  if (serial === before?.[2] && !before?.[3]) return
  if (phase === 'ask' || phase === 'choose' || phase === 'card') void startSong('whereonearth')
  else stopSong()
  if (serial === before?.[2]) return
  if (phase === 'card') playSfx('earth.card')
  else if (phase === 'ask') playSfx('earth.fly')
  else if (phase === 'reveal') playSfx(tv.value || !verdict.value ? 'earth.reveal' : verdict.value.good ? 'earth.right' : 'earth.wrong')
  else if (phase === 'final') playSfx('earth.final')
})
watch(() => paused.value || phase.value !== 'ask' ? 9 : seconds.value ?? 9, (seconds) => {
  if (loud.value && seconds > 0 && seconds <= 3) playSfx('countdown.beep')
})
</script>

<template>
  <div ref="root" class="earth" data-on="ink">
    <EarthMap v-if="world" ref="map" :world="world" :scene="scene" :aim="aim" :pad="pad" :open="open && input?.t !== 'choice'" :drift="drifting" :still="still" :class="{ bare: !open || input?.t === 'choice' }" label="Map of the world" @pick="pick" />

    <!-- At the door -->
    <div v-if="!view || !world" class="door">
      <form v-if="asking && !view" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Come in' : 'Open a room' }}</h2>
        <label for="traveller">What should we call you?</label>
        <input id="traveller" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:door-open" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem || broken" class="problem" role="alert">{{ problem || 'The map didn’t arrive.' }}</p>
        <p v-else>Unfolding the map…</p>
        <Button v-if="broken" @click="fetchWorld">Try again</Button>
        <Button v-else-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the game -->
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="people.length" :people="people" :inks="people.map(({ id }) => seat(id).ink)" tip="The map is on the TV, your answers are on your phone.">
      <EarthSetup :setup="view.setup" :solo="false" @change="change" />
      <div class="row tv">
        <Button size="lg" icon="mdi:play" :disabled="!people.some(({ bot }) => !bot)" @click="send({ start: true })">Start</Button>
        <Button variant="line" icon="mdi:robot-happy" :disabled="people.length > 7" @click="send({ bot: true })">Add a computer player</Button>
      </div>
    </TvLobby>
    <MatchLobby v-else-if="phase === 'lobby' && stage" class="public" hall slug="whereonearth" title="Where on Earth" :open="stage" :left="wait" :people="people" :you="you" :inks="people.map(({ id }) => seat(id).ink)" rule="Eight rounds of countries, flags and cities. What you know first takes your colour." />
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="sheet" :class="{ wide: !view.solo }">
        <section>
          <h2>{{ view.solo ? 'Once around the world' : `Room ${pass?.code}` }}</h2>
          <p v-if="view.solo">Every right answer is a stop, always further east. You have {{ TICKETS }} tickets, and a mistake costs one. Get home before they run out.</p>
          <ul v-else class="list">
            <li v-for="person in people" :key="person.id" v-bind="chip(person.id)" :class="{ away: !person.online }">
              <b>{{ person.name }}</b><WornBy :id="person.id" /><span v-if="person.id === you">you</span><span v-else-if="person.bot">computer</span>
              <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
            </li>
          </ul>
          <template v-if="leading">
            <div class="row">
              <Button size="lg" icon="mdi:play" @click="send({ start: true })">{{ view.solo ? 'Set off' : 'Start' }}</Button>
              <Button v-if="!view.solo && people.length < 8" variant="line" icon="mdi:robot-happy" @click="send({ bot: true })">Add a computer player</Button>
            </div>
            <EarthSetup :setup="view.setup" :solo="view.solo" @change="change" />
          </template>
          <p v-else>The first one in the room starts the game{{ view.tv ? ', or the TV does' : '' }}.</p>
          <p v-if="view.solo && inked" class="atlas"><b>Your atlas: {{ inked }} of 195</b>{{ due ? `${due === 1 ? 'One country' : `${due} countries`} you missed will come back.` : 'Countries you get right are coloured in for good.' }}<template v-if="best"> Your longest trip: {{ best }} stops.</template></p>
          <p v-else>{{ view.solo ? 'The questions' : 'Everybody gets the same country, but not the same help. It' }} {{ view.solo ? 'follow what you know: after a few stops they fit you.' : 'follows what you know, so a beginner can beat a teacher.' }}</p>
        </section>
        <div v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button variant="line" icon="mdi:share-variant" @click="invite('Where on Earth', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </div>
        <p class="source">We follow the United Nations: 193 members and two observers. Places that countries disagree about are hatched, and never asked. Map: Natural Earth. City plans: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>.</p>
      </div>
    </div>

    <!-- What kind of round comes now -->
    <div v-else-if="phase === 'card' && look" :key="`card${view.serial}`" class="card">
      <div :data-on="look.on" :style="{ background: look.ground }">
        <p v-if="trip" class="small">{{ trip.done ? `Stop ${trip.done + 1} of ${view.setup.length}` : `From ${trip.home}, going east` }}</p>
        <p v-else class="small">Round {{ view.round + 1 }} of {{ view.rounds }}<b v-if="last">Counts double</b></p>
        <Icon :name="look.icon" class="sign" />
        <h2>{{ look.title }}</h2>
        <p v-if="view.fresh" class="how">{{ look.how }}{{ shrinks(kind!) && !view.solo ? ' The sooner you know it, the more you get.' : '' }}</p>
      </div>
      <Button v-if="leading && view.solo" icon="mdi:arrow-right" @click="skip">Go</Button>
    </div>

    <!-- The result -->
    <div v-else-if="phase === 'final'" class="final">
      <div ref="panel" class="panel">
        <template v-if="trip">
          <h2>{{ trip.round ? trip.lap > 1 ? `${trip.lap} times around!` : 'Around the world!' : 'Out of tickets' }}</h2>
          <p v-if="!me?.score">You are still in {{ trip.home }}. Every traveller starts somewhere, and three new tickets are ready for you.</p>
          <p v-else>{{ trip.round ? `You are back in ${trip.home}` : `You got ${me?.score === 1 ? 'one stop' : `${me?.score} stops`} away from ${trip.home}` }}, after {{ thousand(trip.km) }} km.<template v-if="best && best === me?.score"> Your longest trip so far.</template></p>
          <p v-if="mine?.learned"><b>{{ mine.learned === 1 ? 'One more country' : `${mine.learned} more countries` }}</b> in your atlas: {{ inked }} of 195.</p>
        </template>
        <template v-else-if="winner">
          <h2>{{ winner.id === you ? 'You know' : `${winner.name} knows` }} the way</h2>
          <ol>
            <li v-for="person in standings" :key="person.id" v-bind="chip(person.id)">
              <span class="n">{{ place(person) }}</span>
              <p><b>{{ person.id === you ? 'You' : person.name }}</b><span>{{ [person.award, person.land ? person.land === 1 ? '1 country' : `${person.land} countries` : ''].filter(Boolean).join(' · ') }}</span></p>
              <span class="n">{{ person.score }}</span>
            </li>
          </ol>
        </template>
        <p v-if="mine?.again?.length" class="again"><b>These will come back:</b> {{ mine.again.join(', ') }}.</p>
        <PlayHaul />
        <div class="row">
          <Button v-if="leading && trip?.round" icon="mdi:arrow-right" @click="send({ on: true })">Once more around</Button>
          <Button v-if="leading && !stage" :variant="trip?.round ? 'line' : 'solid'" icon="mdi:replay" @click="send({ again: true })">{{ trip ? 'New trip' : 'Play again' }}</Button>
          <NightNext big />
          <NextUp v-if="stage" />
          <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
        </div>
        <RateGame />
      </div>
    </div>

    <!-- A round -->
    <div v-else-if="look" class="round" :class="{ shared: tv, flat }">
      <header ref="head">
        <p class="tab" :data-on="look.on" :style="{ background: look.ground }">{{ look.title }}</p>
        <template v-if="trip">
          <p>{{ trip.done }}<span class="sr-only"> of </span><span aria-hidden="true">/</span>{{ view.setup.length }}</p>
          <p class="tickets" :aria-label="`${trip.tickets} tickets left`"><Icon v-for="i in Math.max(TICKETS, trip.tickets)" :key="i" :name="i <= trip.tickets ? 'mdi:ticket-confirmation' : 'mdi:ticket-outline'" :class="{ gone: i > trip.tickets }" /></p>
          <p class="worth">{{ thousand(trip.km) }} km</p>
        </template>
        <template v-else>
          <p>{{ view.round + 1 }}<span class="sr-only"> of </span><span aria-hidden="true">/</span>{{ view.rounds }}</p>
          <p v-if="kind !== 'post'" class="worth" :class="{ falls: shrinks(kind!) && phase === 'ask' }">{{ last ? 'Double: ' : '' }}{{ worth }} points</p>
          <p v-else class="worth" />
        </template>
        <button v-if="leading && view.end && !tv" class="hold" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
        <SparkFuse v-if="view.end && phase !== 'reveal'" :key="view.serial" :left="left ?? 0" :duration="view.duration" :still="paused || still" />
      </header>

      <div v-if="print && !paused" class="print" :style="{ background: look.ground }">
        <EarthPicture :key="`${view.round}`" :picture="print" :world="world" :since="since" :over="!!result" :still="still" />
      </div>

      <section v-if="!paused" ref="panel" class="panel" :class="{ done: !!result }">
        <!-- A postcard to write -->
        <template v-if="phase === 'choose'">
          <template v-if="mine?.hand && me && !me.ready">
            <h2>Which one doesn’t {{ named(mine.target ?? -1) }} know?</h2>
            <p>They find it on the map: the points are theirs. They don’t: they are yours, and so is the country.</p>
            <ul class="hand">
              <li v-for="(one, i) in mine.hand" :key="one.shape">
                <button :class="{ on: card === i }" :aria-pressed="card === i" @click="card = i">
                  <svg viewBox="-3 -3 106 106" aria-hidden="true"><path :d="silhouette(world.shapes[one.shape]!).d" /></svg>
                  <b>{{ one.name }}</b><span>+{{ one.win }}<small>or {{ one.lose }} for them</small></span>
                </button>
              </li>
            </ul>
            <Button icon="mdi:postage-stamp" :disabled="card === undefined" @click="post">Send it</Button>
          </template>
          <template v-else>
            <h2>{{ me ? 'In the letterbox' : 'Everybody is writing a postcard' }}</h2>
            <p>{{ me ? 'Yours comes when everybody has sent one.' : 'You send a country to somebody ahead of you. Do they know where it is?' }}</p>
          </template>
        </template>

        <!-- The answer -->
        <template v-else-if="result">
          <p v-if="verdict" class="verdict" :class="{ good: verdict.good }" role="status"><b>{{ verdict.title }}</b><span v-if="verdict.said">{{ verdict.said }}</span><b v-if="verdict.gain !== undefined">{{ verdict.gain > 0 ? '+' : '' }}{{ verdict.gain }}</b><span v-else-if="verdict.cost">{{ verdict.cost }}</span></p>
          <ul v-if="result.cards" class="told">
            <li v-for="its in result.cards" :key="its.from" class="mail"><i v-bind="chip(its.from)">{{ letters.get(its.from) }}</i><Icon name="mdi:arrow-right" /><i v-bind="chip(its.to)">{{ letters.get(its.to) }}</i><p><b>{{ its.name }}</b> {{ its.knew ? `${named(its.to)} found it` : `${named(its.to)} didn’t find it` }}</p><b class="n">+{{ its.gain }}</b></li>
          </ul>
          <template v-else-if="headline">
            <div class="answer">
              <div><h2>{{ headline.big }}</h2><p v-if="headline.small">{{ headline.small }}</p></div>
              <img v-if="result.flag ?? (picture?.t === 'flag' ? picture.src : undefined)" :src="ownUrl(`/api/whereonearth/${result.flag ?? (picture as { src: string }).src}`)" :alt="`The flag of ${result.name}`" width="160" height="120">
            </div>
            <p class="fact"><b v-if="kind === 'route'">{{ result.name }}:</b> {{ result.fact }}</p>
            <ul v-if="people.length > 1 && told.length" class="told">
              <li v-for="its in told" :key="its.id"><i v-bind="chip(its.id)">{{ letters.get(its.id) }}</i><p><b>{{ named(its.id) }}</b> {{ its.said }}</p><Icon v-if="its.sure" name="mdi:postage-stamp" aria-label="with a stamp" /><Icon v-if="result.owner === its.id" name="mdi:flag" aria-label="takes the country" /><b class="n">{{ its.gain > 0 ? '+' : '' }}{{ its.gain }}</b></li>
            </ul>
          </template>
          <p v-if="result.cards" class="fact"><b>{{ result.name }}:</b> {{ result.fact }}</p>
          <Button v-if="leading && !stage && !tv" class="next" icon="mdi:arrow-right" @click="skip">{{ last || trip?.round || trip?.tickets === 0 ? 'Result' : 'Next' }}</Button>
        </template>

        <!-- The question -->
        <template v-else>
          <p v-if="mine?.sender !== undefined" class="sender"><i v-bind="chip(mine.sender)">{{ letters.get(mine.sender) }}</i> A postcard from {{ named(mine.sender) }}</p>
          <h2>{{ mine?.ask ?? view.ask }}</h2>
          <template v-if="input && me">
            <div v-if="input.t === 'choice'" class="options" :class="{ flags: !!input.flags, three: input.options.length === 3, four: input.options.length === 4 }">
              <button v-for="(option, i) in input.options" :key="i" class="option" :disabled="!open || input.out?.includes(i)" :class="{ mine: mine?.pick === i, out: input.out?.includes(i) }" @click="choose(i)">
                <template v-if="input.flags"><img :src="ownUrl(`/api/whereonearth/${input.flags[i]!.src}`)" :alt="option" width="160" height="120"><small>{{ input.flags[i]!.inks.join(', ') }}</small></template>
                <b v-else>{{ option }}</b>
              </button>
            </div>
            <p v-if="hint" class="hint" role="status">{{ hint }}</p>
            <p v-if="me.ready" role="status"><b>Your answer is in.</b> {{ people.length > 1 ? `${answered} of ${people.length} are done.` : '' }}</p>
            <div v-else-if="input.t !== 'choice' || stampable" class="row">
              <Button v-if="input.t !== 'choice'" icon="mdi:check-bold" :disabled="!ready || !open" @click="confirm">{{ input.t === 'route' ? path.length > 1 ? arrived ? `Arrived, ${path.length - 2} in between` : `${path.length - 1} so far` : 'Tap the first country' : chosen ? 'Here it is' : 'Tap the map' }}</Button>
              <Button v-if="input.t === 'route' && path.length > 1" variant="line" icon="mdi:undo" @click="path = path.slice(0, -1)">Back</Button>
              <button v-if="stampable" class="stamp" :class="{ on: sure }" :aria-pressed="sure" @click="sure = !sure"><Icon name="mdi:postage-stamp" /><span><b>{{ sure ? 'Stamped!' : 'Sure? Stamp it' }}</b>Right: double. Wrong: −{{ STAKE }}. {{ mine!.stamps }} left</span></button>
            </div>
            <p v-if="help && !me.ready && !hint" class="help">{{ help }}</p>
          </template>
          <p v-else-if="tv">Answer on your phone. {{ answered }} of {{ people.length }} are done.</p>
        </template>
      </section>

      <footer v-if="!view.solo && !flat">
        <ol>
          <li v-for="person in people" :key="person.id" v-bind="chip(person.id)" :class="{ away: !person.online, done: person.ready && !result }"><b>{{ tv ? person.name : letters.get(person.id) }}</b><Icon v-if="person.ready && !result" name="mdi:check-bold" aria-label="is done" /><span class="n">{{ person.score }}</span></li>
        </ol>
        <template v-if="tv"><Button v-if="result" icon="mdi:arrow-right" @click="skip">{{ last ? 'Result' : 'Next' }}</Button><Button v-else class="quiet" icon="mdi:pause" @click="send({ pause: true })">Pause</Button></template>
      </footer>
    </div>

    <PlayCard v-if="paused" title="A stop on the way">
      <p>The game is paused.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="offline" role="status">Lost the connection. Finding your seat again…</p>
  </div>
</template>

<style scoped src="~/games/whereonearth/earth.css"></style>
