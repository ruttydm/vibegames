<script setup lang="ts">
import { AsteroidsEngine, type GameState } from '~/games/asteroids/engine'
import { AsteroidsRenderer } from '~/games/asteroids/renderer'

const { playSfx } = useAudio()

interface Props {
  mode?: 'singleplayer' | 'multiplayer'
  playerId?: string
  playerColor?: string
  players?: Array<{ id: string; color: string; name: string }>
}

const props = withDefaults(defineProps<Props>(), {
  players: undefined,
  mode: 'singleplayer',
  playerId: 'player1',
  playerColor: '#ff5a45'
})

const emit = defineEmits<{
  (e: 'score', score: number): void
  (e: 'gameOver', winner: string | null): void
  (e: 'exit'): void
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const game = ref<AsteroidsEngine | null>(null)
const renderer = ref<AsteroidsRenderer | null>(null)
const gameState = ref<GameState | null>(null)
const isPaused = ref(false)
const plays = usePlays()
onBeforeUnmount(plays.leave)
const isStarted = ref(false)
const countingDown = ref(false)
const lastScore = ref(0)
const count = ref(3)
const animationId = ref<number | null>(null)

const config = {
  width: 800,
  height: 600
}

// Draw at twice the world size so lines stay sharp on a large stage
const sharp = 2

const score = computed(() => gameState.value?.score ?? 0)
const lives = computed(() => gameState.value?.lives ?? 3)
const level = computed(() => gameState.value?.level ?? 1)

// Input state
const keys = reactive({
  left: false,
  right: false,
  up: false,
  space: false
})

// Initialize game
onMounted(() => {
  if (!canvasRef.value) return

  const ctx = canvasRef.value.getContext('2d')
  if (!ctx) return
  ctx.scale(sharp, sharp)

  game.value = new AsteroidsEngine(config)
  renderer.value = new AsteroidsRenderer(ctx, {
    shipColor: props.playerColor
  })

  // Set up callbacks
  game.value.setOnUpdate((state) => {
    gameState.value = state

    // Check for score changes
    if (state.score !== lastScore.value) {
      lastScore.value = state.score
      emit('score', state.score)
    }

    // Render
    renderer.value?.render(state)
  })

  game.value.setOnGameOver(() => {
    plays.end({ score: lastScore.value })
    playSfx('game.over')
    emit('gameOver', null)
  })

  game.value.setOnSound((sound) => {
    playSfx(sound)
  })

  // Initial render
  initializeGame()
  // Arriving from the Play button counts as the go-ahead, and unlocks sound.
  if (navigator.userActivation?.hasBeenActive) startGame()
})

function initializeGame() {
  if (!game.value || !renderer.value) return

  gameState.value = game.value.getState()
  renderer.value.render(gameState.value)
  isStarted.value = false
  isPaused.value = false
  lastScore.value = 0
  emit('score', 0)
}

async function startGame() {
  if (!game.value || !renderer.value || isStarted.value || countingDown.value) return
  countingDown.value = true

  // Countdown
  for (let i = 3; i >= 0; i--) {
    renderer.value.render(game.value.getState())
    count.value = i

    if (i > 0) {
      playSfx('countdown.beep')
    } else {
      playSfx('countdown.go')
    }

    await new Promise(resolve => setTimeout(resolve, 800))
    if (!game.value) return
  }

  countingDown.value = false
  isStarted.value = true
  plays.begin('asteroids')
  game.value.start()

  // Start game loop for input handling
  startInputLoop()

}

function startInputLoop() {
  const handleInput = () => {
    if (!game.value || isPaused.value || gameState.value?.isGameOver) {
      animationId.value = requestAnimationFrame(handleInput)
      return
    }

    // Handle rotation
    if (keys.left && !keys.right) {
      game.value.setRotation(-1)
    } else if (keys.right && !keys.left) {
      game.value.setRotation(1)
    } else {
      game.value.setRotation(0)
    }

    // Handle thrust
    game.value.setThrust(keys.up)

    // Handle firing
    if (keys.space) {
      game.value.fire()
    }

    animationId.value = requestAnimationFrame(handleInput)
  }

  animationId.value = requestAnimationFrame(handleInput)
}

function restartGame() {
  if (!game.value || countingDown.value) return
  if (animationId.value !== null) cancelAnimationFrame(animationId.value)
  game.value.stop()
  initializeGame()
  startGame()
}

function togglePause() {
  if (!game.value || !isStarted.value || gameState.value?.isGameOver) return

  isPaused.value = !isPaused.value

  if (isPaused.value) {
    game.value.pause()
    if (renderer.value && gameState.value) {
      renderer.value.render(gameState.value)
    }
  } else {
    game.value.resume()
  }
}

function handleKeydown(e: KeyboardEvent) {
  const onButton = !!(e.target as HTMLElement).closest?.('button, a')
  // Prevent default for game keys
  if (!(onButton && e.key === ' ') && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
    e.preventDefault()
  }

  // Update key state
  switch (e.key) {
    case 'ArrowLeft':
    case 'a':
    case 'A':
      keys.left = true
      break
    case 'ArrowRight':
    case 'd':
    case 'D':
      keys.right = true
      break
    case 'ArrowUp':
    case 'w':
    case 'W':
      keys.up = true
      break
    case ' ':
      keys.space = true
      break
  }

  // Handle other keys. A focused button keeps its own Space and Enter.
  if ((e.key === ' ' || e.key === 'Enter') && !onButton) {
    if (gameState.value?.isGameOver) {
      restartGame()
    } else if (!isStarted.value) {
      startGame()
    }
  }

  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    togglePause()
  }
}

function handleKeyup(e: KeyboardEvent) {
  switch (e.key) {
    case 'ArrowLeft':
    case 'a':
    case 'A':
      keys.left = false
      break
    case 'ArrowRight':
    case 'd':
    case 'D':
      keys.right = false
      break
    case 'ArrowUp':
    case 'w':
    case 'W':
      keys.up = false
      break
    case ' ':
      keys.space = false
      break
  }
}

// Keyboard event handling
onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('keyup', handleKeyup)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('keyup', handleKeyup)
  if (animationId.value) {
    cancelAnimationFrame(animationId.value)
  }
  game.value?.stop()
  game.value = null
})

function hold(key: keyof typeof keys, on: boolean) {
  keys[key] = on
}

// Expose methods for external control
defineExpose({
  game,
  startGame,
  restartGame
})
</script>

<template>
  <div class="asteroids-game">
    <div class="hud">
      <span class="ships" role="img" :aria-label="lives + ' ships left'"><Icon v-for="i in lives" :key="i" name="mdi:navigation" /></span>
      <span>Level <b>{{ level }}</b></span>
      <button v-if="isStarted && !gameState?.isGameOver" class="key small" :aria-label="isPaused ? 'Resume' : 'Pause'" @click="togglePause">
        <Icon :name="isPaused ? 'mdi:play' : 'mdi:pause'" />
      </button>
    </div>

    <div class="board">
      <canvas ref="canvasRef" :width="config.width * sharp" :height="config.height * sharp" role="img" aria-label="Asteroid field" />

      <CountIn v-if="countingDown" :count="count"><p class="keys">Arrow keys or WASD to fly, Space to fire</p></CountIn>
      <PlayCard v-else-if="gameState?.isGameOver" over title="Out of ships">
        <p>You scored {{ score }} and reached level {{ level }}.</p>
        <template #actions>
          <Button icon="mdi:replay" @click="restartGame">Play again</Button>
          <Button variant="line" @click="emit('exit')">Leave</Button>
        </template>
      </PlayCard>
      <PlayCard v-else-if="isPaused" title="Paused">
        <template #actions><Button icon="mdi:play" @click="togglePause">Resume</Button></template>
      </PlayCard>
      <PlayCard v-else-if="!isStarted" title="Ready?">
        <p class="keys">Fly with the arrow keys or WASD. Space fires.</p>
        <template #actions><Button icon="mdi:play" @click="startGame">Start</Button></template>
      </PlayCard>
    </div>

    <div class="pad" aria-label="Flight controls" @contextmenu.prevent>
      <button
        v-for="[key, icon, label] in ([['left', 'rotate-left', 'Turn left'], ['right', 'rotate-right', 'Turn right'], ['up', 'fire', 'Thrust'], ['space', 'target', 'Fire']] as const)"
        :key="key"
        class="key"
        :class="[key, { held: keys[key] }]"
        :aria-label="label"
        @pointerdown.prevent="hold(key, true)"
        @pointerup="hold(key, false)"
        @pointercancel="hold(key, false)"
        @pointerleave="hold(key, false)"
      >
        <Icon :name="'mdi:' + icon" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.asteroids-game {
  --extra: 52px;
  container-type: size;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.hud,
.board {
  width: min(100cqw - 24px, (100cqh - 24px - var(--extra)) * 4 / 3);
}
.hud {
  display: flex;
  align-items: center;
  gap: 24px;
  min-height: 44px;
  color: var(--color-stage-dim);
}
.hud b {
  color: var(--color-stage-text);
}
.ships {
  display: flex;
  gap: 4px;
  font-size: 24px;
  color: #ff5a45;
}
.small {
  margin-left: auto;
  width: 44px;
  height: 40px;
  font-size: 22px;
}
.board {
  position: relative;
  container-type: inline-size;
  border-radius: 4px;
  overflow: hidden;
  outline: 2px solid var(--color-stage-line);
}
canvas {
  display: block;
  width: 100%;
}
.pad {
  display: none;
}
@media (pointer: coarse) {
  .keys {
    display: none;
  }
  .asteroids-game {
    --extra: 150px;
  }
  .pad {
    display: grid;
    grid-template-columns: 72px 72px 1fr 72px 72px;
    gap: 6px;
    width: 100%;
    padding-inline: 12px;
  }
  .pad .key {
    height: 72px;
  }
  .up {
    grid-column: 4;
  }
}
@media (pointer: coarse) and (orientation: landscape) {
  .asteroids-game {
    --extra: 44px;
    gap: 0;
  }
  .hud,
  .board {
    width: min(100cqw - 340px, (100cqh - 8px - var(--extra)) * 4 / 3);
  }
  .pad {
    position: absolute;
    bottom: 12px;
  }
}
</style>
