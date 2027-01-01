<script setup lang="ts">
import QRCode from 'qrcode'
import PivotPhone from '~/games/pivot/PivotPhone.vue'
import { mountPivot, mountPivotRoom, type PivotHandle, type PivotRoomHandle } from '~/games/pivot/director'
import type { Action, PlayerId } from '~/games/pivot/engine/engine'
import type { PivotView } from '~/games/pivot/room'

const props = defineProps<{ isFullscreen?: boolean }>()
const emit = defineEmits<{ fullscreen: []; score: [score: number | undefined]; exit: [] }>()

const route = useRoute()
const isRoom = computed(() => !!(route.query.create || route.query.join))

const { isMuted } = useAudio()
const { playerName, initPlayer, setPlayerName } = usePlayer()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()

// ---- Local single-screen mode (?play=1)
const localHost = ref<HTMLElement>()
let localHandle: PivotHandle | undefined

// ---- Room mode (?create=1 / ?join=PIV-XXXX)
const { view, you, tv, leading, problem, lost, opening, code, create, join, resume, send, serverTime } = useTable<PivotView, undefined>('/pivot', 'pivot')
const roomHost = ref<HTMLElement>()
let roomHandle: PivotRoomHandle | undefined

const asking = ref(false)
const name = ref('')
const startupInput = ref('')
const qr = ref('')
const address = ref('')

const me = computed(() => view.value?.people.find(p => p.id === you.value))
const mySide = computed<PlayerId | null>(() => me.value?.side ?? null)
const seatedCount = computed(() => view.value?.people.filter(p => p.side !== null).length ?? 0)
const canStart = computed(() => !!view.value && (view.value.tv || seatedCount.value >= 2))
const names = computed(() => view.value?.people.map(({ id, name }) => ({ id, name })) ?? [])
const inks = computed(() => view.value?.people.map(({ side }) => side === 0 ? '#e84838' : side === 1 ? '#2f77e0' : '#f5c400'))

const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})

watch(() => mySide.value !== null ? view.value?.names[mySide.value] : undefined, (current) => {
  if (current) startupInput.value = current
}, { immediate: true })

function enter() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else create()
}

function beginRoom() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (active.value) return enter()
  asking.value = true
}

function startRoom() {
  send({ start: true })
}
function pickSide(side: PlayerId | null) {
  send({ side })
}
function saveStartup() {
  if (startupInput.value.trim()) send({ startup: startupInput.value.trim() })
}
function rollStartup(side: PlayerId) {
  send({ random: side })
}
function sendAction(action: Action) {
  send({ action })
}
function sendPause(on: boolean) {
  send({ pause: on })
}
function sendRematch() {
  send({ rematch: true })
}
function sendLobby() {
  send({ lobby: true })
}
function share() {
  if (!pass.value) return
  void invite('Join my PIVOT! room', location.origin + pass.value.path)
}

function disposeRoomBoard() {
  roomHandle?.dispose()
  roomHandle = undefined
}

function ensureRoomBoard() {
  if (!tv.value || !view.value || view.value.phase === 'lobby' || !view.value.state) {
    disposeRoomBoard()
    return
  }
  if (!roomHost.value) return
  if (!roomHandle) {
    roomHandle = mountPivotRoom(roomHost.value, {
      muted: isMuted.value,
      requestFullscreen: () => {
        if (!props.isFullscreen) emit('fullscreen')
      },
      serverTime,
      onAction: sendAction,
      onPause: sendPause,
      onRematch: sendRematch,
      onLobby: sendLobby
    })
  }
  roomHandle.update(view.value)
}

watch(
  () => [tv.value, view.value?.phase, view.value?.serial, roomHost.value] as const,
  () => nextTick(ensureRoomBoard)
)

watch(isMuted, (muted) => {
  localHandle?.setMuted(muted)
  roomHandle?.setMuted(muted)
})

function onKeyDown(event: KeyboardEvent) {
  if (!isRoom.value || tv.value || !leading.value || view.value?.phase !== 'play') return
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  const key = event.key.toLowerCase()
  if (key === 'p' || key === 'escape') {
    event.preventDefault()
    sendPause(view.value.paused === null)
  }
}

onMounted(() => {
  emit('score', undefined)
  if (!isRoom.value) {
    if (!localHost.value) return
    localHandle = mountPivot(localHost.value, {
      muted: isMuted.value,
      requestFullscreen: () => {
        if (!props.isFullscreen) emit('fullscreen')
      }
    })
    return
  }
  initPlayer()
  name.value = playerName.value
  resume(code.value, beginRoom)
  window.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  localHandle?.dispose()
  localHandle = undefined
  disposeRoomBoard()
  emit('score', undefined)
})
</script>

<template>
  <!-- Local single-screen mode (?play=1) -->
  <div v-if="!isRoom" ref="localHost" class="pivot-stage" />

  <!-- Networked room mode (?create=1 / ?join=PIV-XXXX) -->
  <div v-else class="pivot-room" data-on="paper">
    <!-- Connecting / name prompt -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Join PIVOT!' : 'Open a PIVOT! room' }}</h2>
        <label for="pivot-guest">Your name</label>
        <input id="pivot-guest" v-model.trim="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:microphone" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <TvLobby v-else-if="route.query.tv === '1'" :count="0" :problem="problem" />
      <div v-else class="sheet">
        <p role="status">{{ problem || 'Connecting to the room…' }}</p>
        <Button v-if="problem" variant="line" icon="mdi:arrow-left" @click="emit('exit')">Back</Button>
      </div>
    </div>

    <!-- Lobby on TV -->
    <TvLobby
      v-else-if="view.phase === 'lobby' && tv"
      :code="view.code"
      :count="view.people.length"
      :people="names"
      :inks="inks"
      tip="Play by voice from the couch, or scan the code so each founder can tap commands on their phone. Start anytime."
    >
      <div class="tv-start">
        <Button size="lg" icon="mdi:play" @click="startRoom">Start PIVOT!</Button>
      </div>
    </TvLobby>

    <!-- Lobby on Phone / Browser -->
    <div v-else-if="view.phase === 'lobby'" class="lobby">
      <div class="lobby-card">
        <header class="lobby-head">
          <div>
            <p class="eyebrow">Room code</p>
            <h2>{{ pass?.code ?? view.code }}</h2>
          </div>
          <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="share">{{ copied ? 'Copied' : 'Invite' }}</Button>
        </header>

        <img v-if="qr && !view.tv" :src="qr" class="lobby-qr" alt="Scan to join this PIVOT! room" width="200" height="200">

        <div class="seats">
          <div v-for="side in ([0, 1] as const)" :key="side" class="seat" :class="side === 0 ? 'red' : 'blue'">
            <div class="seat-top">
              <strong>{{ side === 0 ? 'Red startup' : 'Blue startup' }}</strong>
              <span>{{ view.people.find(p => p.side === side)?.name ?? (view.tv ? 'Voice on TV' : 'Open seat') }}</span>
            </div>
            <p class="startup-name">{{ view.names[side] }}</p>
            <Button
              v-if="mySide !== side && !view.people.some(p => p.side === side)"
              variant="line"
              @click="pickSide(side)"
            >
              Take this seat
            </Button>
          </div>
        </div>

        <form v-if="mySide !== null" class="rename" @submit.prevent="saveStartup">
          <label for="startup-name">Startup name</label>
          <div class="rename-row">
            <input id="startup-name" v-model.trim="startupInput" class="text-field" maxlength="16" autocomplete="off">
            <Button type="submit" variant="line">Set</Button>
            <Button type="button" variant="line" icon="mdi:dice-multiple" @click="rollStartup(mySide)">Random</Button>
          </div>
        </form>

        <div class="lobby-foot">
          <Button v-if="leading" size="lg" icon="mdi:play" :disabled="!canStart" @click="startRoom">
            {{ canStart ? 'Start game' : 'Waiting for a second founder…' }}
          </Button>
          <p v-else role="status">Waiting for the host to start…</p>
        </div>
      </div>
    </div>

    <!-- Playing / Game Over on TV -->
    <div v-else-if="tv" class="tv-stage">
      <div ref="roomHost" class="pivot-stage" />
      <div v-if="view.phase === 'over'" class="tv-night-next">
        <NightNext big />
      </div>
    </div>

    <!-- Playing / Game Over on Phone / Browser -->
    <PivotPhone
      v-else
      :view="view"
      :you="you"
      :leading="leading"
      :server-time="serverTime"
      @action="sendAction"
      @pause="sendPause"
      @rematch="sendRematch"
      @lobby="sendLobby"
    />

    <p v-if="lost" class="lost-banner" role="alert">Connection lost — reconnecting…</p>
  </div>
</template>

<style scoped>
.pivot-stage,
.pivot-room,
.tv-stage {
  position: relative;
  width: 100%;
  height: 100%;
}
.pivot-room {
  background: #0d4a3b;
  color: var(--color-paper);
}
.door,
.lobby {
  height: 100%;
  overflow: auto;
  display: grid;
  place-items: center;
  padding: 20px;
}
.sheet,
.lobby-card {
  width: min(100%, 520px);
  background: #082820;
  border: 4px solid var(--color-paper);
  border-radius: 4px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.sheet h2,
.lobby-head h2 {
  font-size: clamp(24px, 5vw, 34px);
}
.sheet label,
.rename label {
  font-weight: 700;
  font-size: 16px;
}
.problem {
  color: #ffb3aa;
  font-weight: 700;
}
.tv-start {
  margin-top: 2vh;
}
.lobby-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.eyebrow {
  font-family: var(--font-label);
  font-weight: 700;
  text-transform: uppercase;
  opacity: 0.8;
}
.lobby-qr {
  display: block;
  margin-inline: auto;
  background: white;
  padding: 8px;
  border: 3px solid var(--color-ink);
  border-radius: 4px;
}
.seats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.seat {
  background: #0d3a2f;
  border: 3px solid #195e4c;
  border-radius: 4px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.seat.red { border-color: #e84838; }
.seat.blue { border-color: #2f77e0; }
.seat-top {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.seat-top span {
  font-size: 14px;
  opacity: 0.85;
}
.startup-name {
  font-family: var(--font-display);
  font-size: 18px;
  color: #f5c400;
}
.rename {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rename-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rename-row .text-field {
  flex: 1;
  min-width: 140px;
}
.lobby-foot {
  display: flex;
  justify-content: center;
  padding-top: 6px;
}
.tv-night-next {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 60;
}
.lost-banner {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 70;
  background: var(--color-match);
  color: var(--color-paper);
  padding: 6px 14px;
  border-radius: 4px;
  font-weight: 700;
}
@media (max-width: 520px) {
  .seats {
    grid-template-columns: 1fr;
  }
}
</style>
