<script setup lang="ts">
import { AsteroidsEngine } from '~/games/asteroids/engine'
import { AsteroidsRenderer } from '~/games/asteroids/renderer'
import { fleetColors } from '~/games/asteroids/room'
import type { BattleSetup } from '~/games/battle'

const emit = defineEmits<{ score: [number] }>()
const { initPlayer } = usePlayer()
const { playSfx } = useAudio()
const canvas = ref<HTMLCanvasElement>()
const names = ref<string[]>([])
const mine = ref(0)
const lives = ref(0)
const level = ref(1)
const score = ref(0)
const count = ref(0)
const over = ref(false)
const held = ref(0)
const keys = new Map([['ArrowLeft', 1], ['KeyA', 1], ['ArrowRight', 2], ['KeyD', 2], ['KeyW', 4], ['ArrowUp', 4], ['Space', 8]])
const controls = [[1, 'Turn left', 'rotate-left'], [2, 'Turn right', 'rotate-right'], [4, 'Thrust', 'fire'], [8, 'Fire', 'target']] as const
const game = new AsteroidsEngine()
let view: AsteroidsRenderer, frame = 0, last = 0, readyAt = 0
const { tv, room, hosting, online, problem, enter, advance, order, done, start, away, behind } = useBattle<BattleSetup, number>('asteroids', {
  begin(round, returning) {
    game.launchFleet(round.seed, round.people)
    mine.value = round.team
    names.value = round.names
    over.value = false
    held.value = score.value = 0
    emit('score', 0)
    readyAt = performance.now() + (returning ? 0 : 3000)
    cancelAnimationFrame(frame)
    last = performance.now()
    frame = requestAnimationFrame(draw)
  },
  play(beat) { game.stepFleet(beat.orders, beat.hands) },
  played: () => game.ticks,
  stop() {
    cancelAnimationFrame(frame)
    emit('score', 0)
  }
})

function draw(now: number) {
  count.value = Math.max(0, Math.ceil((readyAt - now) / 1000))
  if (!count.value) advance(now, Math.min(3, (now - last) * .03))
  last = now
  const state = game.getState()
  view.render(state, game.fleet, fleetColors)
  lives.value = state.lives
  level.value = state.level
  if (score.value !== state.score) {
    score.value = state.score
    emit('score', score.value)
  }
  if (state.isGameOver) {
    over.value = true
    done({ score: score.value })
    playSfx('game.over')
  } else frame = requestAnimationFrame(draw)
}
function hold(bit: number, on: boolean) {
  if (tv || !online.value || over.value || away.value) return
  held.value = on ? held.value | bit : held.value & ~bit
  order(held.value)
}
function key(event: KeyboardEvent) {
  const bit = keys.get(event.code)
  if (!tv && bit && online.value && !over.value) {
    event.preventDefault()
    hold(bit, event.type === 'keydown')
  }
}
function release() { hold(15, false) }
onMounted(() => {
  initPlayer()
  const ctx = canvas.value!.getContext('2d')!
  ctx.scale(2, 2)
  view = new AsteroidsRenderer(ctx)
  game.setOnSound(sound => { if (!behind.value) playSfx(sound) })
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', key)
  window.addEventListener('blur', release)
  enter(() => ({ bots: 0 }))
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', key)
  window.removeEventListener('keyup', key)
  window.removeEventListener('blur', release)
})
</script>
<template>
  <div class="fleet" data-on="paper">
    <TvLobby v-if="tv && !online" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="fleetColors" tip="Two to four pilots. Each phone steers a ship. Share your lives and score.">
      <Button v-if="room && room.people.length >= 2 && !room.running" @click="start">Launch fleet</Button>
    </TvLobby>
    <div v-else-if="!online" class="wait">
      <template v-if="room">
        <BattleLobby :room="room" slug="asteroids" title="Asteroids" :left="0" :inks="fleetColors" rule="Keep the fleet alive." />
        <p>Two to four pilots share one score. Turn, thrust and fire. Hold the controls or use arrows and Space.</p>
        <p v-if="room.running">Join the next flight when this one ends.</p>
        <Button v-else-if="hosting" :disabled="room.people.length < 2" @click="start">Launch fleet</Button>
        <p v-else>Waiting for launch…</p>
      </template>
      <p v-else>{{ problem || 'Opening the hangar…' }}</p>
    </div>
    <div v-show="online" class="flight">
      <div class="strip">
        <b>♥ {{ lives }} · Wave {{ level }}</b>
        <span v-for="(name,i) in names" :key="i" :style="{color:fleetColors[i]}">{{ i===mine && !tv ? '▲ You' : name }}</span>
      </div>
      <div class="field"><canvas ref="canvas" width="1600" height="1200" aria-label="Fleet and asteroid field" /></div>
      <div v-if="!tv" class="buttons" @contextmenu.prevent>
        <button
          v-for="[bit,label,icon] in controls" :key="bit" :aria-label="label" :aria-pressed="!!(held & bit)"
          @pointerdown.prevent="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId); hold(bit,true)"
          @pointerup="hold(bit,false)" @lostpointercapture="hold(bit,false)">
          <Icon :name="'mdi:'+icon" />
        </button>
      </div>
      <CountIn v-if="count" :count="count">Keep the fleet alive!</CountIn>
      <p v-if="away" class="lost">Reconnecting…</p>
      <PlayCard v-if="over" over title="Out of ships">
        <p>The fleet scored {{ score }} in {{ level }} waves.</p>
        <template #actions>
          <Button v-if="hosting || tv" :disabled="(room?.people.length ?? 0)<2" @click="start">Fly again</Button>
          <p v-else>Waiting for the next flight…</p>
        </template>
      </PlayCard>
    </div>
  </div>
</template>
<style scoped>
.fleet,.flight {height:100%;display:flex;flex-direction:column;justify-content:center;overflow:auto}
.wait {width:min(90%,490px);margin:auto;padding:20px 0}
.wait p {margin:20px 0}
.strip,.buttons {display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:min(2vw,12px);padding:10px;font-weight:700}
.field {flex:1;min-height:0}
canvas {width:100%;height:100%;object-fit:contain}
.buttons {touch-action:none;user-select:none;padding-bottom:max(12px,env(safe-area-inset-bottom))}
.buttons button {display:grid;place-items:center;width:min(19vw,100px);height:clamp(54px,13vh,100px);border:2px solid;border-radius:20px;font-size:34px}
.buttons button:nth-child(3){margin-left:4vw}
.buttons button:last-child {color:var(--color-sulphur)}
.buttons button[aria-pressed=true]{background:var(--color-paper);color:var(--color-ink)}
.lost {position:absolute;inset:40% 0 auto;text-align:center}
</style>
