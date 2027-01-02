<script setup lang="ts">
import { wingSound, createSky } from '~/games/wingit/audio'
import { BIRDS, bird, type BirdId } from '~/games/wingit/birds'
import type { Bubble, Hud, Play, Shout } from '~/games/wingit/play'
import type { FromTown } from '~/games/wingit/room'
import { BELLY, DEEDS, TRAITS, WARES } from '~/games/wingit/rules'
import { blank, keep, load, open as opens, type Saved } from '~/games/wingit/save'
import { PUBLIC } from '~/utils/matches'

const emit = defineEmits<{ exit: [] }>()
const route = useRoute()
const tv = useTv(true)
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { ensureAudioReady, startSong, stopSong } = useAudio()
const { opened, ticket, active } = useNight()
const { copied, invite } = useInvite()
const plays = usePlays()

const canvas = ref<HTMLCanvasElement>()
const box = ref<HTMLElement>()
const phase = ref<'loading' | 'choose' | 'fly' | 'failed'>('loading')
const paused = ref(false)
const list = ref(false)
const touch = ref(false)
const saved = reactive<Saved>(blank())
const picked = ref<BirdId>('pigeon')
const name = ref('')
const hud = shallowRef<Hud>()
const code = ref('')
const isPublic = ref(false)
const people = ref<{ id: number; name: string }[]>([])
const photo = ref('')
const aiming = ref(false)
/** What just happened, for a few seconds. Something from the list goes first. */
const toast = shallowRef<{ id: number; head?: string; text: string; big?: boolean; bird?: BirdId }>()
const headlines = ref<string[]>([])
const birdsOpen = computed(() => opens(saved.done.length))
const done = computed(() => saved.done.length)
const asked = computed(() => typeof route.query.join === 'string' ? route.query.join.toUpperCase() : undefined)
const inRoom = computed(() => !!asked.value || route.query.create === '1')
const current = computed(() => bird(picked.value))

let play: Play | undefined, sky: ReturnType<typeof createSky>, frame = 0, last = 0, toastTimer: ReturnType<typeof setTimeout> | undefined, photoTimer: ReturnType<typeof setTimeout> | undefined, again: ReturnType<typeof setTimeout> | undefined
let mine: { code: string; key: string } | undefined, tries = 0, made = false, gone = false
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const link = useGameRoom<FromTown | { moved: string }>('/wing', (m) => {
  if ('moved' in m) {
    link.close()
    return void navigateTo(publicPath(m.moved), { replace: true })
  }
  if (!play || 'error' in m) return
  if ('hello' in m) {
    const { hello } = m
    tries = 0
    code.value = hello.code
    isPublic.value = hello.open
    play.join(hello, hello.you ? picked.value : undefined)
    if (hello.you) {
      mine = { code: hello.code, key: hello.key }
      if (phase.value !== 'fly') began()
    }
    if (made) opened('wingit', hello.code, tv)
    count()
  } else {
    play.receive(m)
    if ('news' in m && m.news.some(n => n.what === 'in' || n.what === 'out' || n.what === 'away')) count()
  }
})
/** Who is in town, for the TV and the ratings */
function count() {
  const seats = play?.town.seats.filter(s => !s.bot && !s.away) ?? []
  people.value = seats.map(s => ({ id: s.id, name: s.name }))
  useRatings().met(Math.max(1, seats.length))
  useWorn().value = Object.fromEntries(seats.flatMap(s => s.worn ? [[s.id, s.worn]] : []))
}
watch(link.status, (status) => {
  if (status !== 'closed' || gone || !inRoom.value) return
  // The line broke. The bird flies on, and we ask for its place back.
  if ((mine || tv) && code.value && !link.refused.value && tries < 12) {
    again = setTimeout(() => {
      tries++
      link.open({ join: code.value, ...(mine && !tv ? { fly: picked.value, key: mine.key, name: playerName.value, nest: saved.nest } : {}) })
    }, 1200)
    return
  }
  opened('wingit')
})
const problem = computed(() => link.refused.value === 'elsewhere' ? 'You opened this town on another screen, so it stopped here.' : link.refused.value === 'full' ? 'This town is full of birds. Try again in a moment, or open a town of your own.' : link.status.value === 'closed' && inRoom.value && (!mine || link.refused.value) ? link.problem.value : '')

onMounted(async () => {
  initPlayer()
  name.value = playerName.value
  touch.value = matchMedia('(pointer: coarse)').matches
  Object.assign(saved, load(touch.value))
  picked.value = saved.bird
  const { Play } = await import('~/games/wingit/play')
  // Signs over the shops need the letters to be there.
  await document.fonts?.load('42px "Dela Gothic One"').catch(() => {})
  if (gone || !canvas.value) return
  try {
    const strong = (navigator.hardwareConcurrency ?? 4) > 4
    play = new Play({
      canvas: canvas.value, saved, touch: touch.value, calm: still(), tv, level: touch.value ? strong ? 2 : 1 : strong ? 3 : 2,
      hud: h => hud.value = h,
      shout,
      sound: wingSound,
      air: (...now) => sky?.set(...now),
      bubbles: draw,
      send: m => link.send(m)
    })
  } catch (error) {
    console.error(error)
    phase.value = 'failed'
    return
  }
  if (import.meta.dev) Object.assign(window, { wing: play })
  size()
  watchSize = new ResizeObserver(size)
  watchSize.observe(box.value!)
  play.pick = picked.value
  phase.value = 'choose'
  last = performance.now()
  frame = requestAnimationFrame(loop)
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', letGo)
  document.addEventListener('visibilitychange', hidden)
  document.addEventListener('pointerlockchange', locked)
  if (asked.value === PUBLIC) fly()
  else if (asked.value) link.open({ join: asked.value })
  else if (inRoom.value) {
    made = true
    link.open({ create: true })
  }
  if (tv) void ensureAudioReady().then(() => {
    if (!gone) sky ??= createSky()
  })
})
let watchSize: ResizeObserver | undefined
onBeforeUnmount(() => {
  gone = true
  cancelAnimationFrame(frame)
  plays.leave()
  plays.rest('wing', false)
  opened('wingit')
  link.send({ bye: true })
  for (const timer of [toastTimer, photoTimer, again, freshTimer]) clearTimeout(timer)
  watchSize?.disconnect()
  if (document.pointerLockElement) document.exitPointerLock()
  stopSong()
  sky?.dispose()
  play?.dispose()
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', letGo)
  document.removeEventListener('visibilitychange', hidden)
  document.removeEventListener('pointerlockchange', locked)
})
function size() {
  if (box.value && play) play.size(box.value.clientWidth, box.value.clientHeight, devicePixelRatio)
}
function loop(now: number) {
  frame = requestAnimationFrame(loop)
  play?.frame(now - last)
  last = now
}

watch(picked, (id) => {
  if (play) play.pick = id
})
/** Off the tower */
function fly() {
  if (!play || phase.value === 'fly') return
  if (!known.value && name.value.trim()) setPlayerName(name.value)
  if (!birdsOpen.value.includes(picked.value)) picked.value = birdsOpen.value[0]!
  if (inRoom.value) {
    const hello = { fly: picked.value, name: playerName.value, nest: saved.nest }
    if (link.status.value === 'open') link.send(hello)
    else link.open({ join: code.value || asked.value, fresh: wantsFresh() || undefined, ...hello })
    return
  }
  play.alone(picked.value)
  began()
}
function began() {
  phase.value = 'fly'
  plays.begin('wingit', code.value || undefined)
  void ensureAudioReady().then((ready) => {
    if (!ready || gone) return
    sky ??= createSky()
    void startSong('wingit')
  })
}
function choose(id: BirdId) {
  if (!birdsOpen.value.includes(id)) return
  picked.value = id
  if (phase.value === 'fly') {
    play?.become(id)
    close()
  }
}

let toasts = 0
const queue: NonNullable<typeof toast.value>[] = []
function shout(s: Shout) {
  if (s.kind === 'flown') return plays.mark('flown')
  if (s.kind === 'photo') {
    photo.value = s.url
    clearTimeout(photoTimer)
    photoTimer = setTimeout(() => photo.value = '', 5200)
    return
  }
  if (s.kind === 'news') {
    headlines.value = [...headlines.value, s.text].slice(-2)
    if (tv) return
  }
  if (s.kind === 'deed') {
    const d = DEEDS.find(x => x.id === s.id)!
    queue.push({ id: ++toasts, head: d.name, text: s.bird ? `${s.done} of ${DEEDS.length}. And the ${bird(s.bird).name.toLowerCase()} comes along: pick it in your list.` : `${s.done} of ${DEEDS.length} on your list`, big: true, bird: s.bird })
  } else if (s.kind === 'job') {
    queue.push({ id: ++toasts, head: 'Well done, everybody', text: s.text, big: true })
    headlines.value = [...headlines.value, s.text].slice(-2)
  } else if (toast.value?.big || queue.length) {
    // Small talk doesn't wait in line.
    return
  } else queue.push({ id: ++toasts, text: s.text })
  if (!toast.value?.big) next()
}
function next() {
  clearTimeout(toastTimer)
  toast.value = queue.shift()
  if (toast.value) toastTimer = setTimeout(next, toast.value.big ? 4300 : 3200)
}

// ---------------------------------------------------------------- words over heads

const clouds = ref<HTMLElement[]>([])
const said = Array.from({ length: 9 }, () => '')
/** Straight into the page: they move with every frame. */
function draw(bubbles: Bubble[]) {
  for (const [i, el] of clouds.value.entries()) {
    const b = bubbles[i], now = b ? b.text + b.loud + b.bird + b.name : ''
    if (said[i] !== now) {
      said[i] = now
      el.textContent = b?.text ?? ''
      el.className = b ? `cloud${b.loud ? ' loud' : ''}${b.bird ? ' bird' : ''}${b.name ? ' name' : ''}` : 'cloud off'
    }
    if (b) el.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px) translate(-50%, -100%) scale(${b.size.toFixed(2)})`
  }
}

// ---------------------------------------------------------------- keys, mouse and thumbs

const MOVES: Record<string, 'left' | 'right' | 'up' | 'down' | 'flap' | 'do'> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'flap', KeyE: 'do', Enter: 'do' }
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || !play || phase.value !== 'fly' || tv) return
  const { code: key } = event
  if (key === 'Tab' || key === 'KeyL') {
    event.preventDefault()
    if (!event.repeat) toggleList()
    return
  }
  if (key === 'KeyP' || key === 'Escape') {
    if (list.value) return close()
    return pause(!paused.value)
  }
  if (paused.value || list.value) return
  const move = MOVES[key]
  if (move) {
    event.preventDefault()
    if (event.repeat) return
    play.keys[move] = true
    if (move === 'left' || move === 'right') play.tap(move)
    if (move === 'do') play.press()
    return
  }
  if (event.repeat) return
  if (key === 'KeyF') play.poop()
  if (key === 'KeyC' || key === 'KeyQ') play.call()
  if (key === 'KeyR') play.roll()
}
function keyup(event: KeyboardEvent) {
  const move = MOVES[event.code]
  if (move && play) play.keys[move] = false
}
function letGo() {
  if (!play) return
  Object.assign(play.keys, { left: false, right: false, up: false, down: false, flap: false, do: false, stick: undefined })
  stick.value = undefined
}
function pause(on: boolean) {
  if (phase.value !== 'fly' || tv) return
  paused.value = on
  hold()
  if (on && document.pointerLockElement) document.exitPointerLock()
}
function toggleList() {
  if (list.value) return close()
  list.value = true
  hold()
  if (document.pointerLockElement) document.exitPointerLock()
}
function close() {
  list.value = false
  hold()
  box.value?.focus()
}
/** In a town of your own everything waits. In a shared one it goes on, and your bird glides. */
function hold() {
  letGo()
  const on = paused.value || list.value
  if (play) play.paused = on
  plays.rest('wing', on)
  if (on) stopSong()
  else if (phase.value === 'fly') void startSong('wingit')
}
function hidden() {
  if (document.hidden && phase.value === 'fly' && !tv) {
    letGo()
    if (!inRoom.value) pause(true)
  }
}
function locked() {
  const was = aiming.value
  aiming.value = document.pointerLockElement === canvas.value
  if (was && !aiming.value && !list.value && !paused.value) pause(true)
}

const stick = ref<{ x: number; y: number; dx: number; dy: number }>()
let thumb = -1, finger = -1, from = { x: 0, y: 0 }
const REACH = 54
function down(event: PointerEvent) {
  if (!play || phase.value !== 'fly' || tv || paused.value || list.value) return
  if (event.pointerType === 'mouse') {
    if (!aiming.value) {
      // Some browsers won't, and then the keys do everything.
      try {
        void (canvas.value?.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {})
      } catch {
        // No mouse, then.
      }
      return
    }
    if (event.button === 0) play.poop()
    else if (event.button === 2) play.press()
    return
  }
  const r = box.value!.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  if (x < r.width * .5 && thumb < 0) {
    thumb = event.pointerId
    stick.value = { x, y, dx: 0, dy: 0 }
  } else if (finger < 0) {
    finger = event.pointerId
    from = { x, y }
  }
}
function move(event: PointerEvent) {
  if (!play) return
  if (event.pointerType === 'mouse') {
    if (aiming.value && !paused.value) play.turnHead(event.movementX * .0026, event.movementY * .0026)
    return
  }
  const r = box.value!.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top
  if (event.pointerId === thumb && stick.value) {
    const s = stick.value, dx = x - s.x, dy = y - s.y, far = Math.hypot(dx, dy), k = far > REACH ? REACH / far : 1
    stick.value = { ...s, dx: dx * k, dy: dy * k }
    const soft = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - .12) / .88
    play.keys.stick = [soft(dx * k / REACH), soft(-dy * k / REACH)]
  } else if (event.pointerId === finger) {
    play.turnHead((x - from.x) * .006, (y - from.y) * .006)
    from = { x, y }
  }
}
function up(event: PointerEvent) {
  if (event.pointerId === thumb) {
    thumb = -1
    stick.value = undefined
    if (play) play.keys.stick = undefined
  }
  if (event.pointerId === finger) finger = -1
}
const press = (key: 'flap' | 'do', on: boolean) => {
  if (!play) return
  play.keys[key] = on
  if (on && key === 'do') play.press()
}
function flip() {
  saved.flip = !saved.flip
  keep(saved)
}
const url = () => location.origin + ticket(code.value).path
const told = (id: string) => {
  const d = DEEDS.find(x => x.id === id)!, n = play?.progress(id) ?? 0
  return d.n && !saved.done.includes(id) && n ? ` ${Math.min(n, d.n)} of ${d.n}.` : ''
}
/** A phone has no room for the job of the town, so there it only shows when something about it changes. */
const fresh = ref(false)
let freshTimer: ReturnType<typeof setTimeout> | undefined
watch(() => hud.value && hud.value.job.name + hud.value.job.done, () => {
  fresh.value = true
  clearTimeout(freshTimer)
  freshTimer = setTimeout(() => fresh.value = false, 6000)
})
const label = computed(() => hud.value?.act ?? (hud.value?.carries ? `Carrying ${WARES[hud.value.carries].name}` : ''))
</script>

<template>
  <div ref="box" class="wing" :class="{ touch, tv }" tabindex="-1" @contextmenu.prevent>
    <canvas ref="canvas" :class="{ aiming }" aria-label="Little Crumbing, seen from behind your bird" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" />
    <div class="clouds" aria-hidden="true"><span v-for="n in 9" :key="n" ref="clouds" class="cloud off" /></div>

    <p v-if="phase === 'loading'" class="wait">Waking up the town…</p>
    <PlayCard v-else-if="phase === 'failed'" title="This town needs 3D">
      <p>Your browser didn’t give us a 3D picture. Turn on hardware acceleration in its settings, or try another browser.</p>
      <template #actions><Button icon="mdi:arrow-left" @click="emit('exit')">Back</Button></template>
    </PlayCard>

    <template v-else-if="tv">
      <TvLobby v-if="!people.length || problem" :code="problem ? undefined : code" :people="people" :count="people.length" :problem="problem" tip="Everybody flies on their own phone or laptop, in the same town. This screen shows what the local news sees." />
      <div v-else class="live">
        <p class="onair"><b>Live</b> Crumbing Tonight</p>
        <div class="crawl">
          <p v-if="hud" class="star">{{ hud.job.name }}<small>{{ hud.job.what }}: {{ hud.job.done }} of {{ hud.job.n }}</small></p>
          <p class="line" aria-live="polite">{{ headlines.at(-1) ?? 'Good morning, Little Crumbing. Hats are advised.' }}</p>
        </div>
      </div>
    </template>

    <form v-else-if="phase === 'choose'" class="choose" data-on="ink" @submit.prevent="fly">
      <p v-if="code" class="room">Town <b>{{ ticket(code).code }}</b> <button type="button" @click="invite('Be a bird with me', url())">{{ copied ? 'Link copied' : 'Share the link' }}</button></p>
      <h2>{{ current.name }}</h2>
      <p>{{ current.about }}</p>
      <p class="perk">{{ current.perk }}</p>
      <div class="birds" role="radiogroup" aria-label="Your bird">
        <label v-for="b in BIRDS" :key="b.id" :class="{ shut: !birdsOpen.includes(b.id) }">
          <input v-model="picked" type="radio" name="bird" :value="b.id">
          <span>{{ b.name }}<small v-if="!birdsOpen.includes(b.id)">after {{ b.from }}</small></span>
        </label>
      </div>
      <p v-if="!birdsOpen.includes(picked)" class="perk">Comes along when {{ current.from }} things on your list are done. You have {{ done }}.</p>
      <label v-if="inRoom && !known && !active" class="who">Your name <input v-model="name" class="text-field" maxlength="20" autocomplete="off"></label>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <div class="go">
        <Button v-if="birdsOpen.includes(picked)" size="lg" icon="mdi:bird" type="submit">Fly</Button>
        <Button v-else size="lg" icon="mdi:bird" @click="picked = birdsOpen[0]!">Take the {{ bird(birdsOpen[0]!).name.toLowerCase() }}</Button>
      </div>
    </form>

    <template v-else>
      <div class="top">
        <div class="left">
          <div class="chip belly" :aria-label="`${hud?.belly ?? 0} of ${BELLY} in your belly`">
            <i v-for="n in BELLY" :key="n" :style="{ background: n <= (hud?.belly ?? 0) ? hud?.ink : undefined }" />
          </div>
          <p v-if="hud?.nest" class="chip small">{{ hud.nest }}</p>
          <p v-if="hud?.warm" class="chip small warm"><Icon name="mdi:arrow-up-bold" /> Warm air</p>
        </div>
        <div class="right">
          <p v-if="code && !isPublic" class="chip small code">{{ ticket(code).code }}</p>
          <p v-else-if="isPublic" class="chip small code">{{ people.length > 1 ? `${people.length} people here` : 'Public town' }}</p>
          <button class="chip tool" title="Your list (Tab)" @click="toggleList"><Icon name="mdi:format-list-checks" /><span>List</span><b>{{ done }}</b></button>
          <button class="chip tool" title="Pause (P)" aria-label="Pause" @click="pause(true)"><Icon name="mdi:pause" /></button>
        </div>
      </div>
      <p v-if="hud && !hud.job.rest && (!touch || fresh)" class="job"><b>{{ hud.job.name }}</b> {{ hud.job.what }}: {{ hud.job.done }} of {{ hud.job.n }}</p>

      <Transition name="pop">
        <div v-if="toast" :key="toast.id" class="toast" :class="{ big: toast.big }" role="status">
          <b v-if="toast.head">{{ toast.head }}</b><span>{{ toast.text }}</span>
        </div>
      </Transition>
      <Transition name="pop">
        <figure v-if="photo" class="photo"><img :src="photo" alt="A picture of your bird, very close"><figcaption>Sent to everybody in its contacts</figcaption></figure>
      </Transition>

      <div class="low">
        <p v-if="hud?.tip" class="tip">{{ hud.tip }}</p>
        <p v-if="label && !touch" class="act" :class="{ plain: !hud?.act }"><kbd v-if="hud?.act">E</kbd>{{ label }}<template v-if="hud?.carries && !hud?.act"> <kbd>F</kbd>drop</template></p>
      </div>
      <p v-if="link.status.value !== 'open' && inRoom && !problem" class="tip lost">The line broke. Flying on until it is back…</p>

      <template v-if="touch">
        <div v-if="stick" class="stick" :style="{ left: stick.x + 'px', top: stick.y + 'px' }"><i :style="{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }" /></div>
        <div class="keys">
          <button v-if="hud?.act" class="key do" @pointerdown.prevent="press('do', true)" @pointerup="press('do', false)" @pointercancel="press('do', false)">{{ hud.act }}</button>
          <button class="key call" aria-label="Call" @pointerdown.prevent="play?.call()"><Icon name="mdi:bullhorn" /></button>
          <button class="key drop" :aria-label="hud?.carries ? 'Drop it' : 'Drop'" @pointerdown.prevent="play?.poop()"><Icon :name="hud?.carries ? 'mdi:arrow-down-bold' : 'mdi:water'" /><small>Drop</small></button>
          <button class="key flap" @pointerdown.prevent="press('flap', true)" @pointerup="press('flap', false)" @pointercancel="press('flap', false)"><Icon name="mdi:feather" /><small>Flap</small></button>
        </div>
      </template>

      <section v-if="list" class="list" data-on="ink" aria-label="Your list">
        <header>
          <h2>{{ done }} of {{ DEEDS.length }}</h2>
          <Button icon="mdi:close" variant="line" @click="close">Close</Button>
        </header>
        <div class="scroll">
          <p v-if="hud" class="town"><b>{{ hud.job.name }}</b> {{ hud.job.what }}, all of you together: {{ hud.job.done }} of {{ hud.job.n }}.</p>
          <h3>Your bird</h3>
          <div class="birds">
            <label v-for="b in BIRDS" :key="b.id" :class="{ shut: !birdsOpen.includes(b.id) }" :title="b.perk">
              <input type="radio" name="bird2" :checked="picked === b.id" :disabled="!birdsOpen.includes(b.id)" @change="choose(b.id)">
              <span>{{ b.name }}<small v-if="!birdsOpen.includes(b.id)">after {{ b.from }}</small></span>
            </label>
          </div>
          <h3>Things to do. Or don’t.</h3>
          <ul class="deeds">
            <li v-for="d in DEEDS" :key="d.id" :class="{ done: saved.done.includes(d.id) }"><Icon :name="saved.done.includes(d.id) ? 'mdi:check-bold' : 'mdi:square-outline'" /><p><b>{{ d.name }}</b> {{ d.what }}{{ told(d.id) }}</p></li>
          </ul>
          <template v-if="saved.family.length">
            <h3>Flew off</h3>
            <ul class="family"><li v-for="([who, trait], i) in saved.family" :key="i"><b>{{ who }}</b> {{ TRAITS[trait] }}</li></ul>
          </template>
        </div>
      </section>

      <PlayCard v-else-if="problem" title="The town is out of reach">
        <p>{{ problem }}</p>
        <template #actions><Button icon="mdi:arrow-left" @click="emit('exit')">Back</Button></template>
      </PlayCard>
      <PlayCard v-else-if="paused" :title="inRoom ? 'Sitting this one out' : 'Paused'">
        <p v-if="inRoom">The town goes on without you. Your bird glides down by itself.</p>
        <table v-if="!touch" class="help">
          <tbody>
            <tr><td><kbd>Space</kbd></td><td>Flap. Let go to glide.</td></tr>
            <tr><td><kbd>W</kbd> <kbd>S</kbd></td><td>{{ saved.flip ? 'Climb, dive' : 'Dive, climb and slow down' }}</td></tr>
            <tr><td><kbd>A</kbd> <kbd>D</kbd></td><td>Turn. Twice for a barrel roll.</td></tr>
            <tr><td>Mouse</td><td>Click, then fly where you look</td></tr>
            <tr><td><kbd>F</kbd></td><td>Drop something on somebody</td></tr>
            <tr><td><kbd>E</kbd></td><td>Take, eat, build, feed. Hold it in a dive.</td></tr>
            <tr><td><kbd>C</kbd></td><td>Call</td></tr>
          </tbody>
        </table>
        <template #actions>
          <Button icon="mdi:play" @click="pause(false)">Fly on</Button>
          <Button variant="line" icon="mdi:swap-vertical" @click="flip">{{ saved.flip ? 'Up is up' : 'Forward is down' }}</Button>
          <Button v-if="code && !isPublic" variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="invite('Be a bird with me', url())">{{ copied ? 'Link copied' : 'Invite somebody' }}</Button>
        </template>
      </PlayCard>
    </template>
  </div>
</template>

<style scoped>
.wing {
  position: relative;
  height: 100%;
  overflow: hidden;
  background: #9ecbd6;
  color: var(--color-ink);
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  outline: none;
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.aiming {
  cursor: none;
}
.wait {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font: 400 24px var(--font-display);
}
.clouds {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.cloud {
  position: absolute;
  left: 0;
  top: 0;
  padding: 3px 10px 4px;
  white-space: nowrap;
  font: 700 17px/1.2 var(--font-body);
  background: var(--color-paper);
  color: var(--color-ink);
  border-radius: 4px;
  transform-origin: 50% 100%;
}
.cloud.loud {
  border: 2px solid var(--color-ink);
  font-size: 19px;
}
.cloud.bird {
  background: var(--color-sulphur);
}
.cloud.name {
  background: var(--color-ink);
  color: var(--color-paper);
  font-size: 15px;
}
.cloud.off {
  visibility: hidden;
}

/* Choosing a bird */
.choose {
  position: absolute;
  left: max(20px, env(safe-area-inset-left));
  top: 50%;
  translate: 0 -50%;
  width: min(430px, 46%);
  max-height: calc(100% - 24px);
  overflow-y: auto;
  padding: 24px;
  background: var(--color-paper);
  border-radius: 4px;
  line-height: 1.35;
}
.choose h2 {
  font-size: clamp(30px, 3.6vw, 50px);
  line-height: 1.05;
  margin-bottom: 10px;
}
.perk {
  margin-top: 8px;
  font-weight: 700;
}
.room {
  margin-bottom: 14px;
}
.room button {
  text-decoration: underline;
  text-underline-offset: 3px;
  font-weight: 700;
  margin-left: 8px;
  min-height: 32px;
}
.birds {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}
.birds input {
  position: absolute;
  opacity: 0;
}
.birds span {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-height: 44px;
  padding: 9px 14px;
  font-weight: 700;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  cursor: pointer;
}
.birds small {
  font-size: 15px;
  font-weight: 500;
}
.birds .shut span {
  border-style: dashed;
  opacity: .7;
}
.birds input:checked + span {
  background: var(--color-ink);
  color: var(--color-paper);
}
.birds input:focus-visible + span {
  outline: 3px solid var(--color-match);
  outline-offset: 2px;
}
.who {
  display: block;
  margin-top: 16px;
  font-weight: 700;
}
.go {
  margin-top: 20px;
}

/* While you fly */
.top {
  position: absolute;
  inset: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) auto max(10px, env(safe-area-inset-left));
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  pointer-events: none;
}
.left,
.right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.right {
  justify-content: flex-end;
}
.chip {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 4px 12px;
  background: var(--color-paper);
  border-radius: 4px;
  font-weight: 700;
  line-height: 1.15;
}
.small {
  font-size: 16px;
}
.warm {
  background: var(--color-sulphur);
}
.belly {
  background: var(--color-ink);
}
.belly i {
  width: 15px;
  height: 19px;
  border: 2px solid var(--color-paper);
  border-radius: 50% 50% 50% 50% / 68% 68% 40% 40%;
}
.tool {
  min-height: 44px;
  pointer-events: auto;
}
.tool:hover {
  background: var(--color-sulphur);
}
.tool .iconify {
  font-size: 24px;
}
.job {
  position: absolute;
  top: calc(max(10px, env(safe-area-inset-top)) + 50px);
  right: max(10px, env(safe-area-inset-right));
  max-width: 300px;
  padding: 6px 12px;
  font-size: 16px;
  line-height: 1.25;
  background: var(--color-ink);
  color: var(--color-paper);
  border-radius: 4px;
}
.job b {
  display: block;
}
.toast {
  position: absolute;
  top: 17%;
  left: 50%;
  translate: -50% 0;
  display: grid;
  gap: 2px;
  justify-items: center;
  width: max-content;
  max-width: min(560px, calc(100% - 32px));
  padding: 8px 18px 9px;
  text-align: center;
  font-weight: 700;
  line-height: 1.25;
  background: var(--color-paper);
  border-radius: 4px;
  pointer-events: none;
}
/* Below the town's job, where they would meet */
@media (max-width: 1150px) {
  .wing:not(.touch) .toast {
    top: max(17%, 132px);
  }
}
.toast.big {
  background: var(--color-sulphur);
  padding: 12px 24px 14px;
}
.toast b {
  font: 400 clamp(22px, 3vw, 34px)/1.1 var(--font-display);
}
.photo {
  position: absolute;
  right: max(18px, env(safe-area-inset-right));
  top: 26%;
  width: min(210px, 34%);
  padding: 9px 9px 7px;
  rotate: 4deg;
  background: white;
  text-align: center;
  font: 600 16px/1.2 var(--font-label);
  pointer-events: none;
}
.photo img {
  display: block;
  width: 100%;
  margin-bottom: 6px;
}
.pop-enter-active {
  transition: opacity .12s, scale .18s cubic-bezier(.2, 1.6, .5, 1);
}
.pop-leave-active {
  transition: opacity .2s;
}
.pop-enter-from {
  opacity: 0;
  scale: .8;
}
.pop-leave-to {
  opacity: 0;
}
.low {
  position: absolute;
  inset: auto 12px max(22px, env(safe-area-inset-bottom));
  display: grid;
  justify-items: center;
  gap: 8px;
  pointer-events: none;
}
.tip,
.act {
  max-width: 620px;
  padding: 7px 16px;
  text-align: center;
  font-weight: 700;
  line-height: 1.3;
  background: var(--color-ink);
  color: var(--color-paper);
  border-radius: 4px;
}
.act {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--color-sulphur);
  color: var(--color-ink);
}
.act.plain {
  background: var(--color-paper);
}
.lost {
  position: absolute;
  left: 50%;
  top: 40%;
  translate: -50% 0;
}
kbd {
  display: inline-grid;
  place-items: center;
  min-width: 28px;
  height: 28px;
  padding-inline: 7px;
  font: 700 16px/1 var(--font-body);
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.help {
  margin: 10px auto 0;
  text-align: left;
  font-size: 17px;
}
.help td {
  padding: 3px 12px 3px 0;
}

/* Thumbs */
.stick {
  position: absolute;
  width: 124px;
  height: 124px;
  margin: -62px 0 0 -62px;
  border: 3px solid var(--color-paper);
  border-radius: 50%;
  pointer-events: none;
}
.stick i {
  position: absolute;
  inset: 33px;
  background: var(--color-paper);
  border-radius: 50%;
}
.keys {
  position: absolute;
  right: max(14px, env(safe-area-inset-right));
  bottom: max(16px, env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: 62px 74px 92px;
  align-items: end;
  justify-items: stretch;
  gap: 10px;
}
.keys .key {
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  align-content: center;
  line-height: 1;
}
.keys .key:active {
  background: var(--color-sulphur);
  color: var(--color-ink);
}
.keys small {
  font: 700 16px/1.1 var(--font-body);
}
.keys .call {
  height: 62px;
  font-size: 28px;
}
.keys .drop {
  height: 74px;
}
.keys .flap {
  height: 104px;
  font-size: 40px;
}
.keys .do {
  grid-column: 1 / -1;
  min-height: 54px;
  padding: 8px 12px;
  font: 700 18px/1.15 var(--font-body);
  background: var(--color-sulphur);
}
.touch .low {
  bottom: calc(max(16px, env(safe-area-inset-bottom)) + 122px);
}
.touch .job {
  top: calc(max(10px, env(safe-area-inset-top)) + 50px);
  right: auto;
  left: max(10px, env(safe-area-inset-left));
}

/* The list */
.list {
  position: absolute;
  inset: 0 0 0 auto;
  width: min(560px, 100%);
  display: flex;
  flex-direction: column;
  background: var(--color-paper);
  z-index: 3;
}
.list header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px max(20px, env(safe-area-inset-right)) 12px 20px;
  border-bottom: 2px solid var(--color-ink);
}
.list h2 {
  font-size: 34px;
}
.list h3 {
  font-size: 20px;
  margin-top: 22px;
}
.list .scroll {
  flex: 1;
  overflow-y: auto;
  padding: 0 max(20px, env(safe-area-inset-right)) 28px 20px;
}
.town {
  margin-top: 16px;
}
.list .birds {
  margin-top: 10px;
}
.deeds {
  margin-top: 8px;
}
.deeds li {
  display: flex;
  gap: 10px;
  padding: 7px 0;
  line-height: 1.3;
}
.deeds .iconify {
  flex: none;
  font-size: 22px;
}
.deeds .done .iconify {
  color: var(--color-match);
}
.family li {
  padding: 4px 0;
}

/* The shared screen */
.live {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.onair {
  position: absolute;
  left: 3vw;
  top: 3vh;
  display: flex;
  align-items: center;
  gap: .6em;
  padding-right: .8em;
  font: 400 clamp(20px, 2vw, 40px)/1 var(--font-display);
  background: var(--color-paper);
  border-radius: 4px;
  overflow: hidden;
}
.onair b {
  padding: .5em .7em;
  font-weight: 400;
  background: var(--color-match);
  color: var(--color-paper);
}
.crawl {
  position: absolute;
  inset: auto 3vw 4vh;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: stretch;
  border-radius: 4px;
  overflow: hidden;
}
.crawl p {
  padding: .5em .9em;
  font-size: clamp(20px, 2.1vw, 42px);
  font-weight: 700;
  line-height: 1.15;
}
.crawl .star {
  background: var(--color-sulphur);
}
.crawl small {
  display: block;
  font-size: .68em;
  font-weight: 500;
}
.crawl .line {
  display: flex;
  align-items: center;
  background: var(--color-ink);
  color: var(--color-paper);
}

@media (max-width: 760px) {
  .tool span:not(.iconify) {
    position: absolute;
    clip-path: inset(50%);
  }
  .job {
    font-size: 15px;
    max-width: 210px;
  }
}
@media (max-width: 760px) and (orientation: portrait) {
  .choose {
    left: 10px;
    right: 10px;
    top: auto;
    bottom: max(10px, env(safe-area-inset-bottom));
    translate: 0 0;
    width: auto;
    max-height: 62%;
    padding: 18px;
  }
  .birds {
    margin-top: 12px;
    gap: 6px;
  }
  .birds span {
    padding: 9px 11px;
  }
  .go {
    margin-top: 14px;
  }
  .photo {
    top: 30%;
  }
}
@media (max-height: 460px) {
  .choose {
    padding: 14px 18px;
  }
  .choose h2 {
    font-size: 28px;
    margin-bottom: 4px;
  }
  .choose h2,
  .choose h2 + p {
    padding-right: 152px;
  }
  .birds {
    margin-top: 8px;
    gap: 5px;
  }
  .birds span {
    min-height: 40px;
    padding: 6px 10px;
    font-size: 16px;
  }
  .go {
    position: absolute;
    top: 10px;
    right: 14px;
    margin: 0;
  }
  .toast {
    top: 14%;
  }
  .keys .flap {
    height: 92px;
  }
  .touch .low {
    bottom: auto;
    top: max(10px, env(safe-area-inset-top));
    inset-inline: 200px;
  }
  /* A tip needs the room of the code for a moment */
  .touch:has(.low .tip) .code {
    display: none;
  }
  .touch .toast {
    top: 64px;
  }
}
</style>
