<script setup lang="ts">
import { gameBySlug } from '~/catalog'
import QRCode from 'qrcode'
import { capacity, faces, titles, reactions } from '~/games/party/protocol'
import { createScore, type Cue } from '~/games/party/score'
import FeverStage from './FeverStage.vue'
import SketchPad from './SketchPad.vue'
import '~/games/party/fever.css'

const props = defineProps<{ host?: boolean }>()
const code = String(useRoute().params.room).toUpperCase()
usePageTheme(gameBySlug('party')!)
useSeoMeta({ title: `Room ${code}: Midnight Fever | VibeGames`, robots: 'noindex' })
const {
  show: s,
  cheers,
  me,
  leaders,
  clock,
  remaining,
  status,
  error,
  mine,
  join,
  act,
} = usePartyGame(code, !!props.host)
const { active, ticket, opened } = useNight()
const { look, met } = useRatings()
onMounted(look)
const plays = usePlays()
/** The phones play; the TV only shows. */
watch(() => s.value?.phase, (phase) => {
  if (props.host || !phase || !me.value) return
  if (phase === 'lobby') plays.leave()
  else if (phase === 'final') plays.end(ranked(s.value!.guests.map(({ score }) => score), me.value?.score ?? 0))
  else plays.begin('party', code)
})
watch(() => s.value?.paused !== null, still => plays.rest('table', still))
onBeforeUnmount(() => {
  plays.leave()
  plays.rest('table', false)
})
watch(() => s.value?.guests.length, (guests) => met(guests ?? 1))
const { playerName, known, initPlayer } = usePlayer()
const pass = computed(() => ticket(code))
const name = ref('')
const face = ref(faces[Math.floor(Math.random() * faces.length)]!)
const qr = ref('')
const url = ref('')
const text = ref('')
const pad = ref<InstanceType<typeof SketchPad>>()
const card = computed(() => s.value?.card)
const guest = (id?: string) => s.value?.guests.find((g) => g.id === id)
const star = computed(() => guest(card.value?.star))
const held = ref<number>()
const blocked = computed(() => s.value?.paused !== null || s.value?.celebrating || !!status.value)
const seconds = computed(() => Math.ceil(remaining.value / 1000))
const nye = computed(() => Math.ceil(((s.value?.midnight || 0) - clock.value) / 1000))
const until = computed(() => {
  const t = nye.value
  if (t <= 0) return 'Happy New Year!'
  return (
    (t >= 86400 ? Math.floor(t / 86400) + 'd ' : '') +
    [Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
  )
})
const creative = computed(() => ['write', 'toast', 'draw'].includes(card.value?.act || ''))
const rule = computed(() => {
  if (!s.value || !card.value) return ''
  if (s.value.phase === 'vote') return 'Vote for your favourite. Authors revealed next.'
  if (card.value.act === 'read')
    return me.value?.id === card.value.star
      ? 'Pick your real answer. Everyone else is guessing!'
      : 'Guess what ' + star.value?.name + ' will pick. +2 if you’re right.'
  if (card.value.act === 'drop')
    return 'Hold the button, then release after ' + card.value.target + ' seconds. Closest wins 4 points.'
  const task = card.value.act === 'draw' ? 'Draw this on your phone.' : 'Fill the blank. Make it funny.'
  return task + (s.value.guests.length === 2 ? ' Both earn points for sending.' : ' Then everyone votes!')
})
const muted = ref(true)
let score: ReturnType<typeof createScore> | undefined
const cue = computed<Cue>(() => {
  if (s.value?.celebrating) return nye.value > 0 ? 'count' : 'cheers'
  if (blocked.value || (card.value?.act === 'drop' && s.value?.phase === 'play')) return 'quiet'
  return s.value?.phase || 'lobby'
})
function toggleMusic() {
  audioTouched.value = true
  music()
}
function music() {
  if (score) {
    score.stop()
    score = undefined
    muted.value = true
  } else {
    score = createScore()
    score.cue(cue.value)
    muted.value = false
  }
}
watch(cue, (v) => score?.cue(v))
watch(nye, (v) => {
  if (s.value?.celebrating && v > 0) score?.bell(v === 1)
})
watch(seconds, (v) => {
  if (v === 2 && !blocked.value && !me.value?.ready && s.value?.phase === 'play') {
    if (card.value?.act === 'draw') pad.value?.submit()
    else if (creative.value && text.value.trim()) submit(text.value)
  }
  if (v <= 3 && v > 0 && cue.value === 'play') score?.bell(v === 1)
})
watch(
  () => s.value?.serial,
  () => {
    held.value = undefined
    text.value = ''
    if (!props.host && navigator.userActivation?.hasBeenActive && s.value?.phase === 'play')
      navigator.vibrate?.(45)
  },
)
watch(blocked, (v) => {
  if (v) held.value = undefined
})
onMounted(() => {
  if (props.host) {
    watch(() => pass.value.path, async (path) => {
      url.value = location.host + (path.startsWith('/night') ? '/multiplayer' : '/party')
      qr.value = await QRCode.toDataURL(location.origin + path, { width: 400, margin: 3 })
    }, { immediate: true })
  } else if (active.value) {
    // Tonight's guests said who they are at the door.
    initPlayer()
    if (!sessionStorage.getItem('fever-' + code + '-player')) join(playerName.value.slice(0, 16), face.value)
  } else {
    initPlayer()
    if (known.value) name.value = playerName.value
  }
})
if (props.host) {
  watch(() => s.value?.code, (room) => {
    if (room) opened('party', room, true)
  })
  onBeforeUnmount(() => opened('party'))
}
let wakeLock: WakeLockSentinel | undefined
let disposed = false
async function keepAwake() {
  if (document.visibilityState !== 'visible' || !navigator.wakeLock || (wakeLock && !wakeLock.released)) return
  const lock=await navigator.wakeLock.request('screen').catch(()=>undefined)
  if (disposed) void lock?.release()
  else wakeLock=lock
}
onMounted(()=>{
  void keepAwake()
  document.addEventListener('visibilitychange', keepAwake)
})
onBeforeUnmount(() => {
  disposed=true
  document.removeEventListener('visibilitychange', keepAwake)
  void wakeLock?.release()
  score?.stop()
})
function start() {
  if (!score && !audioTouched.value && window.AudioContext) music()
  void score?.resume()
  act('start')
}
const audioTouched = ref(false)
function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.()
}
function submit(value: string) {
  if (!blocked.value && value.trim()) act('submit', value)
}
function hold(e: PointerEvent) {
  if (held.value !== undefined) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  held.value = performance.now()
}
function keyHold() {
  held.value ??= performance.now()
}
function release() {
  if (held.value === undefined) return
  submit(String(Math.round(performance.now() - held.value)))
  held.value = undefined
}
</script>
<template>
  <div class="fever" :class="host ? 'tv' : 'remote'">
    <FeverStage :compact="!host" :burst="s?.celebrating || s?.phase === 'final' || s?.phase === 'reveal'" />
    <header class="rail">
      <NuxtLink to="/party" class="brand">Midnight Fever</NuxtLink>
      <div v-if="host" class="tools">
        <span v-if="s" class="stamp">{{ until }}</span>
        <button
          class="soft"
          :aria-label="muted ? 'Play music' : 'Mute'"
          @click="toggleMusic"
        >
          <Icon :name="muted ? 'mdi:volume-off' : 'mdi:volume-high'" />
        </button>
        <button class="soft" aria-label="Fullscreen" @click="fullscreen">
          <Icon name="mdi:fullscreen" />
        </button>
        <NightNext />
      </div>
      <div v-else class="tools">
        <strong>{{ me ? me.face + ' ' + me.score + ' pts' : code }}</strong>
        <NightNext />
      </div>
    </header>
    <div v-if="status" class="notice">{{ status }}</div>
    <main v-if="!s && !status" class="center">
      <form v-if="!host" class="stack" @submit.prevent="join(name, face)">
        <span class="kicker">Room {{ code }}</span>
        <h1>Who’s in?</h1>
        <input
          v-model.trim="name"
          maxlength="16"
          placeholder="Your nickname"
          aria-label="Nickname"
          autocomplete="off"
          required
        >
        <div class="faces">
          <button v-for="f in faces" :key="f" type="button" :aria-pressed="face === f" @click="face = f">
            {{ f }}
          </button>
        </div>
        <button class="hot" :disabled="!name">Join the party</button>
      </form>
      <p v-if="error" role="alert">{{ error }}</p>
      <NuxtLink to="/party" class="sub">Back to party</NuxtLink>
    </main>
    <template v-if="s">
      <main v-if="s.phase === 'lobby' && host" class="lobby">
        <div class="ticket">
          <span class="kicker">Scan to join</span>
          <img v-if="qr" :src="qr" alt="Scan to play" >
          <span>or open {{ url }}</span>
          <h1>{{ pass.code }}</h1>
        </div>
        <div class="stack">
          <span class="kicker">New Year’s Eve • {{ s.guests.length }}/{{ capacity }} in</span>
          <h1>Roll call!</h1>
          <p>Grab your phone, even if you’re hosting.</p>
          <div class="roster">
            <button
              v-for="g in s.guests"
              :key="g.id"
              class="pill"
              :title="'Remove ' + g.name"
              @click="act('remove', g.id)"
            >
              {{ g.face }} {{ g.name }} {{ g.online ? '' : ' · offline' }} ×
            </button>
          </div>
          <button
            class="hot"
            :disabled="s.guests.length < 2 || s.guests.some((g) => !g.online)"
            @click="start"
          >
            {{
              s.guests.some((g) => !g.online)
                ? 'Reconnect or remove offline players'
                : s.guests.length < 2
                  ? 'Waiting for ' + (2 - s.guests.length) + ' more'
                  : 'Start the show'
            }}
          </button>
          <span class="sub">Guess • Write • Time • Draw • Toast</span>
        </div>
      </main>
      <main v-else-if="s.phase === 'lobby'" class="center">
        <span class="giant">{{ me?.face }}</span>
        <h1>{{ me?.name }}</h1>
        <p>You’re in! Look up at the TV.</p>
        <div class="roster">
          <span v-for="g in s.guests" :key="g.id" class="pill">{{ g.face }} {{ g.name }}</span>
        </div>
        <button class="soft" @click="act('leave')">Leave room</button>
      </main>
      <main v-else-if="s.phase === 'final'" class="center">
        <span class="kicker">Midnight royalty</span>
        <h1>
          {{
            leaders
              .filter((g) => g.score === leaders[0]?.score)
              .map((g) => g.name)
              .join(' & ')
          }}
        </h1>
        <div class="ranking">
          <div v-for="(g, i) in leaders" :key="g.id" class="pill">
            {{ ['🥇', '🥈', '🥉'][leaders.findIndex((p) => p.score === g.score)] || i + 1 }} {{ g.face }}
            {{ g.name }} <b>{{ g.score }}</b>
          </div>
        </div>
        <p v-if="card && s.entries[0]">“{{ card.prompt.replace('___', () => s!.entries[0]!.value) }}”</p>
        <button v-if="host" class="hot" @click="act('back')">Play again</button>
        <template v-else>
          <p>Cheers! Look up for the next show.</p>
          <PlayHaul center />
          <RateGame game="party" center />
        </template>
      </main>
      <main v-else-if="card" :key="'round-' + s.serial" class="center round">
        <div class="kicker">
          {{ s.round }}/{{ s.rounds }} • {{ titles[card.act] }}
          {{ card.act === 'toast' ? ' • 2× points' : '' }}
        </div>
        <div
          v-if="s.phase !== 'reveal' && card.act !== 'drop'"
          class="time"
          :class="{ urgent: seconds <= 5 }"
        >
          <div><i :style="{ width: (100 * remaining) / s.duration + '%' }" /></div>
          {{ seconds }}s
        </div>
        <template v-if="s.phase === 'reveal'">
          <h2>{{ s.result }}</h2>
          <p v-if="creative || card.act === 'read'">{{ card.prompt }}</p>
          <div v-if="s.entries.length" class="gallery" :class="{ crowd: s.entries.length > 6 }">
            <div
              v-for="entry in s.entries"
              :key="entry.key"
              class="entry"
              :class="{ best: entry.votes && entry.votes === s.entries[0]?.votes }"
            >
              <img v-if="card.act === 'draw'" :src="entry.value" alt="Guest sketch" >
              <strong v-else>{{ entry.value }}</strong>
              <small
                >{{ guest(entry.author)?.face }} {{ guest(entry.author)?.name }}
                {{ entry.votes ? ' • ♥ ' + entry.votes : '' }}</small
              >
            </div>
          </div>
          <p v-if="me" class="kicker">{{ me.gain ? '+' + me.gain + ' points' : 'Next round coming up' }}</p>
          <div v-if="host" class="roster">
            <span v-for="g in leaders" :key="g.id" class="pill"
              >{{ g.face }} {{ g.name }} · {{ g.score }} <b v-if="g.gain">+{{ g.gain }}</b></span
            >
          </div>
        </template>
        <template v-else>
          <span v-if="star" class="star">{{ star.face }} {{ star.name }}</span>
          <h2>{{ card.act === 'drop' ? 'Hit ' + card.target + ' seconds' : card.prompt }}</h2>
          <template v-if="!host && me?.ready">
            <span class="giant">✓</span>
            <p>Locked in. Eyes on the TV!</p>
          </template>
          <template v-else>
            <p>{{ rule }}</p>
            <small v-if="s.phase === 'vote'">1 point for entering • 1 per vote • 2 bonus for winning</small>
            <div v-if="s.phase === 'vote'" class="gallery" :class="{ crowd: s.entries.length > 6 }">
              <button
                v-for="entry in s.entries"
                :key="entry.key"
                class="entry"
                :disabled="host || mine === entry.key"
                @click="submit(entry.key)"
              >
                <img v-if="card.act === 'draw'" :src="entry.value" alt="Guest sketch" >
                <strong v-else>{{ entry.value }}</strong>
                <small v-if="mine === entry.key">Yours</small>
              </button>
            </div>
            <div v-else-if="card.choices" class="choices">
              <button
                v-for="(answer, i) in card.choices"
                :key="i"
                :class="i ? 'ice' : 'hot'"
                :disabled="host"
                @click="submit(String(i))"
              >
                {{ answer }}
              </button>
            </div>
            <template v-else-if="!host">
              <SketchPad v-if="card.act === 'draw'" ref="pad" @submit="submit" />
              <button
                v-else-if="card.act === 'drop'"
                class="drop"
                :class="{ held: held !== undefined }"
                @pointerdown="hold"
                @pointerup="release"
                @pointercancel="held = undefined"
                @contextmenu.prevent
                @keydown.space.prevent="keyHold"
                @keyup.space.prevent="release"
              >
                {{ held !== undefined ? 'Release!' : 'Hold' }}
              </button>
              <form v-else class="stack" @submit.prevent="submit(text)">
                <input
                  v-model="text"
                  maxlength="64"
                  placeholder="Finish the line…"
                  aria-label="Finish the line"
                  required
                >
                <button class="hot" :disabled="!text.trim()">Send it</button>
                <small>Drafts send automatically with 2 seconds left.</small>
              </form>
            </template>
          </template>
          <div v-if="host" class="roster">
            <span v-for="g in s.guests" :key="g.id" class="pill" :class="{ done: g.ready }"
              >{{ g.face }} {{ g.name }} {{ g.ready ? '✓' : !g.online ? 'offline' : '…' }}</span
            >
          </div>
        </template>
      </main>
      <div
        v-if="!host && (me?.ready || ['lobby', 'reveal', 'final'].includes(s.phase))"
        class="swatches cheers"
        aria-label="React on TV"
      >
        <button v-for="emoji in reactions" :key="emoji" @click="act('react', emoji)">{{ emoji }}</button>
      </div>
      <span v-for="cheer in cheers" :key="cheer.key" class="cheer" :style="{ left: cheer.x + '%' }">{{
        cheer.emoji
      }}</span>
      <div v-if="s.paused !== null" class="curtain">
        <h1>Intermission</h1>
        <p>Grab a drink. We’ll wait.</p>
      </div>
      <footer v-if="host && s.card && s.phase !== 'final'" class="tools">
        <button class="soft" @click="act('pause')">{{ s.paused === null ? 'Pause' : 'Resume' }}</button>
        <button v-if="s.paused === null" class="soft" @click="act('next')">
          {{ s.phase === 'reveal' ? 'Next' : 'End early' }} →
        </button>
        <button v-else class="soft" @click="act('back')">End show</button>
      </footer>
      <div v-if="s.celebrating" class="curtain celebration">
        <FeverStage burst />
        <span class="kicker">Midnight Fever</span>
        <h1 :key="nye > 0 ? nye : 0">{{ nye > 0 ? nye : 'Happy New Year!' }}</h1>
      </div>
    </template>
  </div>
</template>
