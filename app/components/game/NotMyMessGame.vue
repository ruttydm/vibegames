<script setup lang="ts">
import QRCode from 'qrcode'
import { truckX, WIDE } from '~/games/notmymess/air'
import { Den } from '~/games/notmymess/den'
import { ranking, type MessMine, type MessView, type Person } from '~/games/notmymess/engine'
import { INKS, NEWS, ROUNDS, SHADES, type Kind } from '~/games/notmymess/junk'
import JunkArt from '~/games/notmymess/JunkArt.vue'
import { Sky } from '~/games/notmymess/sky'
import { drawStreet, place } from '~/games/notmymess/street'

const emit = defineEmits<{ exit: [] }>()
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { fill } = useBigScreen()
const { view, mine, you, tv, leading, seconds, problem, lost, opening, open: stage, wait, code, create, join, resume, send, serverTime } = useTable<MessView, MessMine>('/mess', 'notmymess', ({ phase, people }, you) => phase === 'final' ? ranked(people.map(({ total }) => total), people.find(({ id }) => id === you)?.total ?? 0, true) : undefined)

const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
const phase = computed(() => view.value?.phase)
const paused = computed(() => view.value?.paused != null)
const people = computed(() => view.value?.people ?? [])
const me = computed(() => people.value.find(({ id }) => id === you.value))
const seat = computed(() => people.value.findIndex(({ id }) => id === you.value))
const light = (i: number) => i === 2 || i === 5 || i === 7
/** Without a TV, this screen shows the street too, right above the room. */
const alone = computed(() => !!view.value && !view.value.tv)
/** One screen plays the song; every phone makes its own noises. */
const loud = computed(() => tv.value || alone.value)
const playing = computed(() => phase.value === 'ready' || phase.value === 'play' || phase.value === 'bell' || phase.value === 'tally')
const order = computed(() => ranking(people.value))
const points = (n: number) => n > 0 ? `+${n}` : String(n).replace('-', '−')

function enter() {
  setPlayerName(name.value)
  if (!code.value) return create()
  fullGlass()
  join(code.value)
}
let filled = false
/** The top of the phone has to be the top of the game. Browsers want a tap for it, and it is asked only once. */
function fullGlass() {
  if (filled || tv.value || alone.value || !navigator.userActivation?.isActive || !document.fullscreenEnabled || !matchMedia('(pointer: coarse)').matches) return
  filled = true
  if (!document.fullscreenElement) void fill()
}
function begin() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (route.query.play === '1') return create({ solo: true })
  // Tonight's guests said who they are at the door, and a public match doesn't wait.
  if (active.value || known.value || code.value === PUBLIC) return enter()
  asking.value = true
}

// ---- Two pictures that touch: the street, and the room under it
const root = ref<HTMLElement>()
const streetCanvas = ref<HTMLCanvasElement>()
const denCanvas = ref<HTMLCanvasElement>()
const size = reactive({ w: 0, h: 0 })
const sky = new Sky()
const den = new Den({
  throw(id, x, vx, vy, after) {
    send({ throw: id, x, vx, vy, at: serverTime() + after + 60 })
    void playSfx('mess.throw')
  },
  slip(id, kind) {
    send({ slip: id })
    void playSfx(kind === 'cat' ? 'mess.meow' : 'mess.balloon')
  },
  stick(gum, to) {
    send({ stick: gum, to })
    void playSfx('mess.stick')
  },
  push: on => send({ push: on }),
  land(_, speed) {
    if (speed > 0.95) void playSfx('mess.land')
    navigator.vibrate?.(12)
  },
  purr() {
    void playSfx('mess.purr')
    navigator.vibrate?.(8)
  }
})

const layout = computed(() => {
  const { w, h } = size
  if (tv.value) return { street: { w, h }, room: { x: 0, y: 0, w: 0, h: 0 }, funnel: '' }
  if (!alone.value) return { street: { w: 0, h: 0 }, room: { x: 0, y: 0, w, h }, funnel: '' }
  const high = Math.round(Math.min(h * 0.46, w / 1.6)), gap = Math.round(Math.min(36, h * 0.05))
  const deep = h - high - gap, room = Math.min(w, Math.max(deep * 0.95, 300)), spot = place(w, high, Math.max(0, seat.value), Math.max(1, people.value.length))
  const left = spot.x, x = Math.min(w - room, Math.max(0, left - room / 2))
  return {
    street: { w, h: high },
    room: { x, y: high + gap, w: room, h: deep },
    funnel: `M${left - spot.wide / 2} ${high - 1}H${left + spot.wide / 2}L${x + room} ${high + gap + 1}H${x}Z`
  }
})
/** Words that hang above a room */
function above(i: number) {
  const { x, lane, ground } = place(size.w, size.h, i, people.value.length)
  return { left: `${x}px`, top: `${ground}px`, width: `${lane}px` }
}

let frame = 0, last = 0, still = false
const ratio = () => Math.min(2, devicePixelRatio || 1)
/** The time everything moves by. It stands still in a pause. */
const gameTime = () => view.value?.paused != null ? view.value.end - view.value.paused : serverTime()
function canvas(el: HTMLCanvasElement | undefined, w: number, h: number) {
  if (!el || !w || !h) return undefined
  const k = ratio(), wide = Math.round(w * k), high = Math.round(h * k)
  if (el.width !== wide || el.height !== high) Object.assign(el, { width: wide, height: high })
  const ctx = el.getContext('2d')!
  ctx.setTransform(k, 0, 0, k, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return ctx
}
function draw(time: number) {
  frame = requestAnimationFrame(draw)
  const seconds = Math.min(0.1, (time - last) / 1000)
  last = time
  if (!view.value || phase.value === 'lobby') return
  const now = gameTime(), { street, room } = layout.value
  sky.forget(now)
  const above = canvas(streetCanvas.value, street.w, street.h)
  if (above) drawStreet(above, street.w, street.h, now, view.value, sky, you.value, still)
  if (tv.value || !room.w) return
  den.high = room.h / room.w
  den.arrive(you.value, sky, now)
  if (!paused.value) den.step(seconds, now)
  const inside = canvas(denCanvas.value, room.w, room.h)
  if (inside) den.draw(inside, room.w, now, still)
}
const spot = (event: PointerEvent) => {
  const box = denCanvas.value!.getBoundingClientRect()
  return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.width] as const
}
function down(event: PointerEvent) {
  if (paused.value || phase.value !== 'play') return
  denCanvas.value!.setPointerCapture(event.pointerId)
  den.down(event.pointerId, ...spot(event), serverTime())
}
const drag = (event: PointerEvent) => {
  for (const part of event.getCoalescedEvents?.().length ? event.getCoalescedEvents() : [event]) den.drag(event.pointerId, ...spot(part), serverTime() - (event.timeStamp - part.timeStamp))
}
const up = (event: PointerEvent) => den.up(event.pointerId, serverTime())

// ---- News from the server
const { mark } = usePlays()
let heard = -1, horn = 0
const pops = ref<{ n: number; text: string; what: string; x: number; y: number }[]>([])
watch(mine, (now) => {
  const { value } = view
  if (!value || !now) return
  const time = gameTime(), fresh = sky.learn(value.flights, time)
  if (loud.value && phase.value === 'play') {
    for (const { kind } of fresh.filter(({ from }) => from !== you.value && from >= 0).slice(0, 2)) void playSfx(kind === 'cat' ? 'mess.meow' : kind === 'balloon' ? 'mess.balloon' : 'mess.fly')
    if (value.truck && value.truck.at !== horn) {
      if (value.truck.at > horn) void playSfx('mess.horn')
      horn = value.truck.at
    }
  }
  if (!tv.value) {
    const { piano } = value
    den.piano = piano && (piano.left === you.value || piano.right === you.value) ? { piano, side: piano.left === you.value ? 1 : -1 } : undefined
    den.sync(now.items, you.value, sky, time)
  }
  const sounds = new Set<string>()
  for (const { n, who, what, points: change, at } of value.events) {
    if (n <= heard) continue
    heard = n
    const own = who === you.value
    if (own || loud.value) sounds.add({ truck: 'mess.truck', ring: 'mess.ring', lift: 'mess.lift', smash: 'mess.piano' }[what])
    if (own && (what === 'ring' || what === 'smash')) {
      den.jolt()
      navigator.vibrate?.([80, 40, 80, 40, 160])
    }
    if (own || loud.value) pop(n, who, what, change, at)
  }
  for (const sound of sounds) void playSfx(sound)
})
/** The points, where they were won or lost */
function pop(n: number, who: number, what: string, change: number, at: number) {
  const { street } = layout.value, i = Math.max(0, people.value.findIndex(({ id }) => id === who)), { truck } = view.value!
  let x = size.w / 2, y = size.h * 0.4
  if (loud.value) {
    const box = place(street.w, street.h, i, people.value.length), all = place(street.w, street.h, 0, 1)
    x = what === 'truck' && truck ? all.x + (truckX(truck, at) - WIDE / 2) * all.lane / WIDE : box.x
    y = box.ground * (what === 'truck' ? 0.62 : 0.97)
  }
  pops.value.push({ n, what, x, y, text: (what === 'ring' ? 'Ring! ' : what === 'smash' ? 'Crash! ' : '') + points(change) })
  setTimeout(() => {
    pops.value = pops.value.filter(other => other.n !== n)
  }, 1500)
}
watch(phase, (now, before) => {
  if (now === 'ready' || now === 'lobby') {
    sky.clear()
    den.clear()
  }
  if (now === 'bell' && before === 'play') {
    if (!tv.value && mine.value && !mine.value.items.length) mark('empty')
    void playSfx('mess.bell')
    navigator.vibrate?.(300)
  }
  if (now === 'play' && before === 'ready') void playSfx('countdown.go')
  if (now === 'final' && loud.value) void playSfx('victory')
})
watch(() => loud.value && phase.value === 'play' && !paused.value, on => on ? void startSong('notmymess') : stopSong())
watch(() => (phase.value === 'ready' || phase.value === 'play') && !paused.value ? seconds.value ?? 9 : 9, (left) => {
  if (loud.value && left > 0 && left <= (phase.value === 'play' ? 5 : 3)) void playSfx('countdown.beep')
})

// ---- One line of help, the first times something new lands on you
const TIPS: Partial<Record<Kind, string>> = { clock: 'Get rid of that clock!', cat: 'Stroke the cat until it leaves', gum: 'Roll junk onto the gum', balloon: 'Hold the balloon. It’s worth keeping' }
const learned = reactive(new Map<Kind, number>())
watch(() => mine.value?.items.map(({ kind }) => kind).join(), () => {
  for (const { kind, id } of mine.value?.items ?? []) if (TIPS[kind] && !learned.has(kind)) learned.set(kind, id)
})
const tip = computed(() => {
  const { piano } = view.value ?? {}
  if (piano && !piano.done && (piano.left === you.value || piano.right === you.value)) {
    const other = people.value.find(({ id }) => id === (piano.left === you.value ? piano.right : piano.left))?.name
    return piano.pushing.includes(you.value) ? `Keep pushing! Shout for ${other}` : `Hold the piano, together with ${other}`
  }
  const item = mine.value?.items.find(({ id, kind }) => TIPS[kind] && (kind === 'clock' || learned.get(kind) === id))
  if (item) return TIPS[item.kind]
  return view.value?.round === 1 && (seconds.value ?? 0) > 48 ? 'Flick it up and out' : ''
})
const rank = (person: Person) => 1 + people.value.filter(({ total }) => total < person.total).length
const winners = computed(() => order.value.filter(person => rank(person) === 1))
const dishes = computed(() => order.value.at(-1))

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})
function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  if (!['p', 'escape'].includes(event.key.toLowerCase()) || !leading.value || !view.value?.end) return
  send({ pause: !paused.value })
  event.preventDefault()
}
let watcher: ResizeObserver | undefined
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  still = matchMedia('(prefers-reduced-motion: reduce)').matches
  watcher = new ResizeObserver(([entry]) => Object.assign(size, { w: entry!.contentRect.width, h: entry!.contentRect.height }))
  watcher.observe(root.value!)
  window.addEventListener('keydown', keys)
  frame = requestAnimationFrame(draw)
  resume(code.value, begin)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  watcher?.disconnect()
  window.removeEventListener('keydown', keys)
  stopSong()
})
</script>

<template>
  <div ref="root" class="mess" :class="{ under: alone && phase !== 'lobby' }" data-on="ink" @click="fullGlass">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Move in' : 'Open a room' }}</h2>
        <label for="guest">What’s your name?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:home" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Looking for a street…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the game -->
    <MatchLobby v-else-if="phase === 'lobby' && stage" hall slug="notmymess" title="Not My Mess" :open="stage" :left="wait" :people="people" :you="you" :inks="[...INKS]" rule="Flick the junk out of your room. The least mess after three rounds wins." />
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="people.length" :people="people" :inks="[...INKS]" tip="Your phone is a room under this street. Sit in the order of your names, from left to right, and point your phone at the TV.">
      <Button size="lg" icon="mdi:home-group" :disabled="!people.length" @click="send({ start: true })">Start the game</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section v-if="!view.solo">
          <h2>{{ view.tv ? 'Where do you sit?' : `Room ${pass?.code}` }}</h2>
          <p v-if="view.tv">Put your name in the same place as you on the sofa. Then your room is right under your part of the TV.</p>
          <ol class="sofa">
            <li v-for="(person, i) in people" :key="person.id" :style="{ background: INKS[i], color: light(i) ? 'var(--color-ink)' : 'var(--color-paper)' }" :class="{ own: person.id === you, away: !person.online }">
              <b>{{ person.id === you ? 'You' : person.name }}</b><WornBy :id="person.id" />
              <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
            </li>
          </ol>
          <div v-if="people.length > 1" class="row">
            <Button variant="line" icon="mdi:arrow-left" :disabled="seat === 0" @click="send({ shift: -1 })">Move left</Button>
            <Button variant="line" icon="mdi:arrow-right" :disabled="seat === people.length - 1" @click="send({ shift: 1 })">Move right</Button>
          </div>
          <Button v-if="leading" size="lg" icon="mdi:home-group" @click="send({ start: true })">Start the game</Button>
          <p v-else>The first one in the room starts the game{{ view.tv ? ', or the TV does' : '' }}.</p>
        </section>
        <section>
          <h2 v-if="view.solo">You live under this street</h2>
          <ul class="news">
            <li v-for="{ icon, title, text } in NEWS[0]" :key="title"><JunkArt :of="icon" /><p><b>{{ title }}</b>{{ text }}</p></li>
          </ul>
          <p>{{ ROUNDS }} rounds of a minute. After each bell you count what’s in your room, and the one with the least mess wins.</p>
          <Button v-if="view.solo" size="lg" icon="mdi:home-group" @click="send({ start: true })">Start the game</Button>
        </section>
        <section v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button variant="line" icon="mdi:share-variant" @click="invite('Not My Mess', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </section>
      </div>
    </div>

    <!-- The game -->
    <template v-else>
      <canvas v-show="layout.street.w" ref="streetCanvas" class="street" :style="{ width: `${layout.street.w}px`, height: `${layout.street.h}px` }" role="img" aria-label="The street, with everybody’s room under it" />
      <svg v-if="layout.funnel" class="funnel" aria-hidden="true"><path :d="layout.funnel" :fill="SHADES[Math.max(0, seat)]" /></svg>
      <div
        v-if="!tv"
        class="room"
        :class="{ dark: light(seat) }"
        :style="{ left: `${layout.room.x}px`, top: `${layout.room.y}px`, width: `${layout.room.w}px`, height: `${layout.room.h}px`, '--ink': INKS[seat], '--shade': SHADES[seat] }"
      >
        <div v-if="me" class="wall">
          <template v-if="phase === 'ready' && view.tv">
            <Icon name="mdi:arrow-up-bold" class="point" />
            <p class="who">{{ me.name }}</p>
            <p class="say">This is your room. Point the top of your phone at your name on the TV.</p>
          </template>
          <template v-else-if="phase === 'tally' || phase === 'final'">
            <p class="count">{{ phase === 'tally' ? points(me.last ?? 0) : me.total }}</p>
            <p v-if="phase === 'tally'" class="say">{{ me.extra ? `${me.mess} in your room, ${points(me.extra)} on the street. ` : '' }}{{ me.total }} in total</p>
            <p v-else class="say">{{ rank(me) === 1 ? 'The cleanest room in the street!' : dishes?.id === me.id ? 'You do the dishes.' : `Number ${rank(me)} of ${people.length}` }}</p>
          </template>
          <template v-else-if="phase !== 'ready'">
            <p class="count" :aria-label="`${me.mess + me.extra} mess`">{{ String(me.mess + me.extra).replace('-', '−') }}</p>
            <p class="say" role="status">{{ phase === 'bell' ? 'Hands off!' : tip }}</p>
          </template>
        </div>
        <canvas ref="denCanvas" role="img" aria-label="Your room. Flick junk up to throw it out." @pointerdown="down" @pointermove="drag" @pointerup="up" @pointercancel="up" @contextmenu.prevent />
      </div>

      <div v-if="loud && playing && phase !== 'tally'" class="clock" :class="{ late: phase === 'play' && (seconds ?? 9) <= 10 }">
        <b role="timer">{{ phase === 'bell' ? 'Bell!' : seconds }}</b><span>Round {{ view.round }} of {{ ROUNDS }}</span>
      </div>
      <TransitionGroup name="pop">
        <b v-for="word in pops" :key="word.n" class="pop" :class="{ big: tv }" :style="{ left: `${word.x}px`, top: `${word.y}px`, '--ink': word.what === 'truck' || word.what === 'lift' ? 'var(--color-paper)' : 'var(--color-sulphur)' }">{{ word.text }}</b>
      </TransitionGroup>

      <div v-if="loud && phase === 'ready' && !paused" class="card" :class="{ small: alone }">
        <h2>{{ view.round === 1 ? 'Not my mess!' : view.round === ROUNDS ? 'Last round' : 'New in the street' }}</h2>
        <ul class="news">
          <li v-for="{ icon, title, text } in NEWS[view.round - 1]" :key="title"><JunkArt :of="icon" /><p><b>{{ title }}</b>{{ text }}</p></li>
        </ul>
      </div>
      <template v-if="tv && phase === 'tally'">
        <p v-for="(person, i) in people" :key="person.id" class="bill" :style="above(i)"><b>{{ points(person.last ?? 0) }}</b><span>{{ person.total }} in total</span></p>
      </template>
      <div v-if="loud && phase === 'final'" class="card final" :class="{ small: alone }">
        <h2>{{ winners.length > 1 ? `${winners.map(({ name }) => name).join(' and ')} win` : winners[0]?.id === you ? 'You win' : `${winners[0]?.name} wins` }}</h2>
        <ol class="ranks">
          <li v-for="person in order" :key="person.id"><i :style="{ background: INKS[people.indexOf(person)] }" /><span>{{ person.id === you ? 'You' : person.name }}</span><b>{{ person.total }}</b></li>
        </ol>
        <p v-if="dishes && rank(dishes) > 1">{{ dishes.id === you ? 'You do' : `${dishes.name} does` }} the dishes.</p>
        <PlayHaul />
        <div class="row">
          <Button v-if="leading" icon="mdi:replay" @click="send({ again: true })">Play again</Button>
          <NightNext big /><NextUp v-if="stage" />
          <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
        </div>
        <RateGame />
      </div>
      <div v-else-if="phase === 'final'" class="foot"><PlayHaul /><Button v-if="leading" icon="mdi:replay" @click="send({ again: true })">Play again</Button><NightNext big /><NextUp v-if="stage" /><RateGame /></div>
      <button v-if="loud && leading && view.end && !paused" class="stop" :class="{ small: alone }" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
    </template>

    <PlayCard v-if="paused" title="Paused">
      <p>Everything hangs in the air.</p>
      <template v-if="leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your room again…</p>
  </div>
</template>

<style scoped>
.mess {
  position: relative;
  container-type: size;
  height: 100%;
  overflow: hidden;
  color: var(--color-ink);
  background: #ffc59e;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.mess.under {
  background: var(--color-ink);
}
.mess :focus-visible {
  outline-color: var(--color-ink);
}
.door {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 16px;
}
.door .sheet {
  display: grid;
  gap: 14px;
  width: min(100%, 420px);
}
.door h2 {
  font-size: clamp(32px, 9cqw, 48px);
}
.problem {
  padding: 12px 16px;
  background: var(--color-paper);
}
.away {
  opacity: 0.55;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

/* ---- Before the game */
.lobby {
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: max(16px, env(safe-area-inset-top)) clamp(16px, 3cqw, 56px) 24px;
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 32px clamp(24px, 4cqw, 64px);
  width: min(100%, 1120px);
  margin: auto;
}
.inner section {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 18px;
}
.inner h2 {
  font-size: clamp(28px, 3cqw, 44px);
}
.sofa {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  width: 100%;
  border: 3px solid var(--color-ink);
  border-radius: 4px;
}
.sofa li {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 92px;
  padding: 8px 4px;
  font-size: clamp(14px, 4cqw, 18px);
  line-height: 1.1;
  text-align: center;
  overflow-wrap: anywhere;
}
.sofa li + li {
  border-left: 3px solid var(--color-ink);
}
.sofa .own {
  box-shadow: inset 0 0 0 5px var(--color-paper);
}
.sofa button {
  position: absolute;
  inset: 0 0 auto auto;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
}
.news {
  display: grid;
  gap: 14px;
}
.news li {
  display: flex;
  align-items: center;
  gap: 14px;
  line-height: 1.25;
}
.news svg {
  flex: none;
  width: 64px;
  height: 56px;
}
.news b {
  display: block;
}
.ticket img {
  width: min(100%, 260px);
  height: auto;
}
.ticket .code {
  font: 400 32px/1 var(--font-display);
  user-select: all;
}

/* ---- The pictures */
.street {
  position: absolute;
  top: 0;
  left: 0;
}
.funnel {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.room {
  position: absolute;
  color: var(--color-paper);
  background:
    linear-gradient(90deg, var(--shade) 0 2.5%, #0000 2.5% 97.5%, var(--shade) 97.5%),
    linear-gradient(#0000 0 calc(100% - 10px), var(--color-ink) calc(100% - 10px)),
    repeating-linear-gradient(90deg, #00000012 0 6.25%, #0000 6.25% 12.5%),
    var(--ink);
}
.room.dark {
  color: var(--color-ink);
}
.room canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.wall {
  position: absolute;
  inset: max(10px, env(safe-area-inset-top)) 6% auto;
  container-type: inline-size;
  display: grid;
  justify-items: center;
  text-align: center;
}
.count {
  font: 400 clamp(64px, 42cqw, 190px)/1 var(--font-display);
}
.who {
  font: 400 clamp(32px, 14cqw, 64px)/1.1 var(--font-display);
  overflow-wrap: anywhere;
}
.say {
  min-height: 2.4em;
  margin-top: 6px;
  font-size: clamp(18px, 6cqw, 26px);
  font-weight: 700;
  line-height: 1.2;
  text-wrap: balance;
}
.point {
  font-size: 30cqw;
  animation: point 0.9s ease-in-out infinite alternate;
}
@keyframes point {
  from {
    transform: translateY(14px);
  }
}

/* ---- Words over the street */
.clock {
  position: absolute;
  top: 1.5cqh;
  left: 50%;
  display: grid;
  justify-items: center;
  padding: 0.3em 0.8em 0.4em;
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  font-size: clamp(14px, 1.9cqw, 26px);
  line-height: 1.15;
  transform: translateX(-50%);
}
.clock b {
  font: 400 2.1em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.clock.late {
  background: var(--color-match);
  color: var(--color-paper);
}
.pop {
  position: absolute;
  z-index: 2;
  padding: 0.1em 0.45em;
  background: var(--ink);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  font: 400 20px/1.3 var(--font-display);
  white-space: nowrap;
  transform: translate(-50%, -100%);
  pointer-events: none;
}
.pop.big {
  font-size: clamp(22px, 2.8cqw, 48px);
}
.pop-enter-active {
  transition: transform 0.25s cubic-bezier(0.2, 1.8, 0.5, 1);
}
.pop-enter-from {
  transform: translate(-50%, -20%) scale(0.4);
}
.pop-leave-active {
  transition: opacity 0.2s;
}
.pop-leave-to {
  opacity: 0;
}
.card {
  position: absolute;
  top: 46%;
  left: 50%;
  display: grid;
  gap: 1em;
  width: max-content;
  max-width: 88cqw;
  padding: 1.2em 1.6em 1.4em;
  background: var(--color-paper);
  border: 4px solid var(--color-ink);
  border-radius: 4px;
  box-shadow: 8px 9px 0 var(--color-ink);
  font-size: clamp(17px, 1.9cqw, 30px);
  transform: translate(-50%, -50%);
}
.card h2 {
  font-size: 2em;
}
.card .news {
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 13em);
  gap: 1.6em;
}
.card .news li {
  flex-direction: column;
  align-items: flex-start;
}
.card .news svg {
  width: auto;
  height: 4.4em;
}
.card.small {
  top: 50%;
  gap: 12px;
  width: min(92cqw, 440px);
  padding: 16px 18px 18px;
  font-size: 17px;
}
.card.small .news {
  grid-auto-flow: row;
  grid-auto-columns: auto;
  gap: 12px;
}
.card.small .news li {
  flex-direction: row;
  align-items: center;
}
.card.small .news svg {
  width: 64px;
  height: 52px;
}
.ranks {
  display: grid;
  gap: 0.3em;
}
.ranks li {
  display: flex;
  align-items: center;
  gap: 0.6em;
  min-width: 12em;
}
.ranks i {
  width: 1.1em;
  height: 1.1em;
  border: 2px solid var(--color-ink);
}
.ranks span {
  flex: 1;
  overflow-wrap: anywhere;
}
.bill {
  position: absolute;
  display: grid;
  justify-items: center;
  padding-bottom: 1.5cqh;
  transform: translate(-50%, -100%);
}
.bill b {
  padding: 0.05em 0.35em;
  background: var(--color-paper);
  border: 4px solid var(--color-ink);
  border-radius: 4px;
  font: 400 clamp(36px, 6cqw, 110px)/1.15 var(--font-display);
}
.bill span {
  margin-top: 0.3em;
  padding: 0.1em 0.5em;
  background: var(--color-ink);
  color: var(--color-paper);
  border-radius: 4px;
  font-size: clamp(14px, 1.5cqw, 26px);
  font-weight: 700;
  white-space: nowrap;
}
.foot {
  position: absolute;
  right: 0;
  bottom: 24px;
  left: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}
.stop {
  position: absolute;
  top: 1.5cqh;
  right: 1.5cqh;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  font-size: 28px;
}
.stop.small {
  width: 44px;
  height: 44px;
  font-size: 22px;
}
.lost {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 4;
  padding: 10px 16px;
  background: var(--color-ink);
  color: var(--color-paper);
  text-align: center;
}
</style>
