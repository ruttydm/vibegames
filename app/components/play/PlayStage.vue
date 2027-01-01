<script setup lang="ts">
/** The dark room a game is played in: one slim bar, everything else belongs to the game. */
const route = useRoute()
defineProps<{ title: string; score?: number; /** The bar goes under the game, so the game reaches the top of the glass. */ low?: boolean }>()
const emit = defineEmits<{ exit: [] }>()

const { isMuted, toggleMute, ensureAudioReady } = useAudio()
const { place, hushed, roomy, windowed, open, listen, fill } = useBigScreen()
const { night, tv, active, ticket } = useNight()
useOneSound()
/** The TV's window, before it is on the TV */
const loose = computed(() => windowed.value && !isFullscreen.value)
/** What the TV shows to people who want in */
const code = computed(() => place.value?.tv ? ticket(place.value.code).code : tv.value && route.query.tv ? night.value?.code : undefined)
const isFullscreen = ref(false)
const canFullscreen = ref(false)
const spark = useState<{ x: number; y: number }>('spark', () => ({ x: 50, y: 50 }))

let lock: WakeLockSentinel | undefined
let closed = false
async function keepAwake() {
  if (document.hidden || !navigator.wakeLock || (lock && !lock.released)) return
  const screen = await navigator.wakeLock.request('screen').catch(() => undefined)
  if (closed) void screen?.release()
  else lock = screen
}
const sync = () => {
  isFullscreen.value = !!document.fullscreenElement
}
/** A TV has nothing else to click before its sound may start. */
const wake = () => place.value?.tv && void ensureAudioReady()
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    // Browsers may refuse; the stage already fills the window.
  }
}
/** After a mouse click the bar gives focus back, so Space goes to the game. */
function pressed(event: MouseEvent, action: () => unknown) {
  if (event.detail) (event.currentTarget as HTMLElement).blur()
  action()
}
onMounted(() => {
  void keepAwake()
  document.addEventListener('visibilitychange', keepAwake)
  canFullscreen.value = !!document.fullscreenEnabled
  // The last game of the evening may have left the screen full.
  sync()
  document.addEventListener('fullscreenchange', sync)
})
onBeforeUnmount(() => {
  closed = true
  void lock?.release()
  document.removeEventListener('visibilitychange', keepAwake)
  document.removeEventListener('fullscreenchange', sync)
  // A game night goes on to the next game on a full screen.
  if (document.fullscreenElement && !active.value) void document.exitFullscreen()
})
</script>

<template>
  <section class="stage" :class="{ low }" :aria-label="title" :style="{ '--x': spark.x + '%', '--y': spark.y + '%' }" @click.capture="wake">
    <div class="bar">
      <button class="exit" @click="emit('exit')"><Icon name="mdi:arrow-left" /> <span>Leave<span class="sr-only"> game</span></span></button>
      <h1>{{ title }}</h1>
      <div class="right">
        <span v-if="score !== undefined" class="score"><span class="what">Score</span> <b>{{ score }}</b></span>
        <span v-if="code" class="score"><span class="what">Join with</span> <b>{{ code }}</b></span>
        <button v-else-if="place && !place.tv && roomy" class="add" :title="place.screens ? 'The TV is on. Add another one' : 'Show this battle on a TV'" @click="pressed($event, open)">
          <Icon :name="place.screens ? 'mdi:television-play' : 'mdi:television'" /> <span>{{ place.screens ? 'TV is on' : 'Add a TV' }}</span>
        </button>
        <NightNext />
        <button v-if="hushed" aria-label="Play the sound here too" title="The TV plays the sound. Click to play it here too" @click="pressed($event, listen)">
          <Icon name="mdi:volume-off" />
        </button>
        <button v-else :aria-label="isMuted ? 'Turn sound on' : 'Turn sound off'" @click="pressed($event, toggleMute)">
          <Icon :name="isMuted ? 'mdi:volume-off' : 'mdi:volume-high'" />
        </button>
        <button v-if="canFullscreen" :aria-label="isFullscreen ? 'Exit full screen' : 'Full screen'" @click="pressed($event, toggleFullscreen)">
          <Icon :name="isFullscreen ? 'mdi:fullscreen-exit' : 'mdi:fullscreen'" />
        </button>
      </div>
    </div>
    <TvGuide v-if="loose" @full="fill" />
    <div class="game">
      <ClientOnly>
        <slot :is-fullscreen="isFullscreen" :toggle-fullscreen="toggleFullscreen" />
        <template #fallback><p class="wait">Opening the box…</p></template>
      </ClientOnly>
    </div>
  </section>
</template>

<style scoped>
.stage {
  position: fixed;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  background: var(--color-stage);
  color: var(--color-stage-text);
  animation: catch 0.55s cubic-bezier(0.3, 0, 0.2, 1) backwards;
}
.stage::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at var(--x) var(--y), var(--color-sulphur) 0 12vmax, var(--color-match) 20vmax, transparent 34vmax);
  opacity: 0;
  animation: flare 0.55s ease-out;
}
@keyframes catch {
  from {
    clip-path: circle(0 at var(--x) var(--y));
  }
  to {
    clip-path: circle(150vmax at var(--x) var(--y));
  }
}
@keyframes flare {
  from {
    opacity: 1;
  }
}
.bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
  height: 52px;
  flex: none;
  padding-inline: max(10px, env(safe-area-inset-left)) max(10px, env(safe-area-inset-right));
  border-bottom: 1px solid var(--color-stage-line);
}
h1 {
  font-size: 17px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.low .bar {
  order: 1;
  border-block: 1px solid var(--color-stage-line) 0;
  height: calc(52px + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
}
.bar button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 44px;
  height: 44px;
  font-weight: 700;
  border-radius: 4px;
}
.bar button:hover {
  background: var(--color-stage-panel);
  color: var(--color-sulphur);
}
.bar .iconify {
  font-size: 24px;
}
.exit {
  justify-self: start;
  padding-inline: 8px 14px;
}
.add {
  padding-inline: 10px 12px;
  white-space: nowrap;
}
.right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
}
.score {
  white-space: nowrap;
  margin-right: 12px;
  color: var(--color-stage-dim);
  font-variant-numeric: tabular-nums;
}
.score b {
  color: var(--color-stage-text);
}
.game {
  flex: 1;
  min-height: 0;
  position: relative;
}
.wait {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--color-stage-dim);
}
@media (max-width: 600px) {
  .exit span {
    font-size: 0;
  }
  .add {
    font-size: 0;
  }
  .what {
    position: absolute;
    clip-path: inset(50%);
  }
  .score {
    margin-right: 4px;
    font-size: 20px;
  }
}
@media (max-height: 480px) {
  .bar {
    height: 44px;
  }
}
</style>
