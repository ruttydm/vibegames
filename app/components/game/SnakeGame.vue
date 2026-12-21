<script setup lang="ts">
import { SnakeGame, type Direction, type GameState, type SnakeSnapshot } from '~/games/snake/engine'
import { SnakeRenderer } from '~/games/snake/renderer'

const { playSfx, startSong, stopSong } = useAudio()

interface Props {
  snapshot?: SnakeSnapshot | null
  mode?: 'singleplayer' | 'multiplayer'
  playerId?: string
  playerColor?: string
  players?: Array<{ id: string; color: string; name: string }>
}

const props = withDefaults(defineProps<Props>(), {
  snapshot: null,
  players: undefined,
  mode: 'singleplayer',
  playerId: 'player1',
  playerColor: '#8ed04b'
})

const emit = defineEmits<{
  (e: 'score', score: number): void
  (e: 'gameOver', winner: string | null): void
  (e: 'action', action: string, data: { direction: Direction }): void
  (e: 'exit'): void
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const game = ref<SnakeGame | null>(null)
const renderer = ref<SnakeRenderer | null>(null)
const gameState = ref<GameState | null>(null)
const isPaused = ref(false)
const isStarted = ref(false)
const countingDown = ref(false)
const lastScore = ref(0)
const count = ref(3)

const config = {
  gridWidth: 30,
  gridHeight: 20,
  cellSize: 40,
  initialSpeed: 150,
  speedIncrement: 2,
  maxSpeed: 60
}

const over = computed(() => !!gameState.value?.gameOver)
const winner = computed(() => props.players?.find(p => p.id === gameState.value?.winner))
const standings = computed(() => (props.players ?? [])
  .map(p => ({ ...p, score: gameState.value?.snakes.get(p.id)?.score ?? 0, alive: gameState.value?.snakes.get(p.id)?.alive ?? true })))

const canvasSize = computed(() => ({
  width: config.gridWidth * config.cellSize,
  height: config.gridHeight * config.cellSize
}))

const currentSnake = computed(() => {
  if (!gameState.value) return null
  return gameState.value.snakes.get(props.playerId)
})

const score = computed(() => currentSnake.value?.score ?? 0)

// Initialize game
onMounted(() => {
  if (!canvasRef.value) return

  game.value = new SnakeGame(config)
  renderer.value = new SnakeRenderer(canvasRef.value, config)

  // Set up callbacks
  game.value.setOnUpdate((state) => {
    gameState.value = state

    // Check for score changes
    const snake = state.snakes.get(props.playerId)
    if (snake && snake.score !== lastScore.value) {
      // Only play eat sound if score increased (not on initial state)
      if (lastScore.value > 0 || snake.score > 0) {
        playSfx('snake.eat')
      }
      lastScore.value = snake.score
      emit('score', snake.score)
    }

    // Render
    renderer.value?.render(state)
  })

  game.value.setOnGameOver((winner) => {
    stopSong()
    playSfx('snake.die')
    emit('gameOver', winner)
  })

  // Initial render
  initializeGame()
  // Arriving from the Play button counts as the go-ahead, and unlocks sound.
  if (props.mode === 'multiplayer' || navigator.userActivation?.hasBeenActive) startGame()
})

watch(() => props.snapshot, snapshot => {
  if (!snapshot || props.mode !== 'multiplayer') return
  const snakes = new Map(snapshot.snakes.map(snake => [snake.id, snake]))
  gameState.value = { ...snapshot, snakes }
  renderer.value?.render(gameState.value)
  emit('score', score.value)
  if (snapshot.gameOver) {
    stopSong()
    playSfx('snake.die')
  }
})

function initializeGame() {
  if (!game.value || !renderer.value) return

  game.value.reset()

  if (props.mode === 'singleplayer') {
    game.value.addSnake(props.playerId, props.playerColor)
  } else if (props.players) {
    // Multiplayer - add all players
    props.players.forEach(player => {
      game.value!.addSnake(player.id, player.color)
    })
  }

  if (props.mode === 'singleplayer') game.value.spawnFood(3)
  gameState.value = game.value.getState()
  renderer.value.render(gameState.value)
  isStarted.value = false
  isPaused.value = false
  lastScore.value = 0
  emit('score', 0)
}

async function startGame() {
  if (!game.value || isStarted.value || countingDown.value) return
  countingDown.value = true

  // Countdown with audio
  for (let i = 3; i >= 0; i--) {
    count.value = i

    // Play countdown sounds
    if (i > 0) {
      playSfx('countdown.beep')
    } else {
      playSfx('countdown.go')
    }

    await new Promise(resolve => setTimeout(resolve, 800))
    if (!game.value) return
  }

  countingDown.value = false
  if (gameState.value?.gameOver) return
  isStarted.value = true
  if (props.mode === 'singleplayer') game.value.start()

  // Start theme song
  startSong('snake')
}

function restartGame() {
  initializeGame()
  startGame()
}

function togglePause() {
  if (!game.value || !isStarted.value || gameState.value?.gameOver) return

  isPaused.value = !isPaused.value

  if (isPaused.value) {
    game.value.stop()
    stopSong()
  } else {
    game.value.start()
    startSong('snake')
  }
}

function turn(direction: Direction) {
  if (!game.value || !isStarted.value || isPaused.value || over.value) return false
  game.value.setDirection(props.playerId, direction)
  emit('action', 'direction', { direction })
  return true
}

// Swipe anywhere on the board; one drag can hold several turns.
let from: { x: number; y: number } | undefined
function swipeStart(e: PointerEvent) {
  if (e.pointerType !== 'mouse') from = { x: e.clientX, y: e.clientY }
}
function swipe(e: PointerEvent) {
  if (!from) return
  const dx = e.clientX - from.x, dy = e.clientY - from.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return
  turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
  from = { x: e.clientX, y: e.clientY }
}

function handleKeydown(e: KeyboardEvent) {
  if (!game.value) return

  // Handle direction keys
  const directionMap: Record<string, Direction> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    W: 'up',
    s: 'down',
    S: 'down',
    a: 'left',
    A: 'left',
    d: 'right',
    D: 'right'
  }

  const direction = directionMap[e.key]
  if (direction && turn(direction)) e.preventDefault()

  if (props.mode === 'multiplayer' || countingDown.value) return

  // Handle other keys. A focused button keeps its own Space and Enter.
  if ((e.key === ' ' || e.key === 'Enter') && !(e.target as HTMLElement).closest?.('button, a')) {
    e.preventDefault()
    if (gameState.value?.gameOver) {
      restartGame()
    } else if (!isStarted.value) {
      startGame()
    }
  }

  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    e.preventDefault()
    togglePause()
  }
}

// Keyboard event handling
onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  game.value?.stop()
  game.value = null
  stopSong()
})

</script>

<template>
  <div class="snake-game" :class="{ many: standings.length > 1 }">
    <ol v-if="standings.length > 1" class="scores" aria-label="Scores">
      <li v-for="player in standings" :key="player.id" :class="{ out: !player.alive }">
        <i :style="{ background: player.color }" />
        <span>{{ player.name }}{{ player.id === playerId ? ' (you)' : '' }}</span>
        <b>{{ player.score }}</b>
      </li>
    </ol>

    <div class="board" @pointerdown="swipeStart" @pointermove="swipe" @pointerup="from = undefined" @pointercancel="from = undefined">
      <canvas ref="canvasRef" :width="canvasSize.width" :height="canvasSize.height" role="img" aria-label="Snake board" />

      <CountIn v-if="countingDown" :count="count"><p class="keys">Arrow keys or WASD to steer</p></CountIn>
      <PlayCard v-else-if="over && mode === 'multiplayer'" :title="winner ? winner.name + ' wins' : 'Nobody made it'">
        <p>You scored {{ score }}.</p>
        <template #actions><Button icon="mdi:arrow-left" @click="emit('exit')">Back to Snake</Button></template>
      </PlayCard>
      <PlayCard v-else-if="over" title="Game over">
        <p>You scored {{ score }}.</p>
        <template #actions>
          <Button icon="mdi:replay" @click="restartGame">Play again</Button>
          <Button variant="line" @click="emit('exit')">Leave</Button>
        </template>
      </PlayCard>
      <PlayCard v-else-if="isPaused" title="Paused">
        <template #actions><Button icon="mdi:play" @click="togglePause">Resume</Button></template>
      </PlayCard>
      <PlayCard v-else-if="!isStarted" title="Ready?">
        <p class="keys">Steer with the arrow keys or WASD.</p>
        <template #actions><Button icon="mdi:play" @click="startGame">Start</Button></template>
      </PlayCard>
    </div>

    <div class="pad" aria-label="Steering">
      <button v-for="d in (['up', 'left', 'down', 'right'] as const)" :key="d" class="key" :class="d" :aria-label="d" @pointerdown.prevent="turn(d)">
        <Icon :name="'mdi:arrow-' + d + '-bold'" />
      </button>
      <button v-if="mode === 'singleplayer'" class="key pause" :aria-label="isPaused ? 'Resume' : 'Pause'" @click="togglePause"><Icon :name="isPaused ? 'mdi:play' : 'mdi:pause'" /></button>
    </div>
  </div>
</template>

<style scoped>
.snake-game {
  --extra: 0px;
  container-type: size;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  touch-action: none;
}
.board {
  position: relative;
  width: min(100cqw - 24px, (100cqh - 32px - var(--extra)) * 1.5);
  container-type: inline-size;
  border-radius: 4px;
  overflow: hidden;
  outline: 2px solid var(--color-stage-line);
}
canvas {
  display: block;
  width: 100%;
}
.many {
  --extra: 56px;
}
.scores {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 26px;
}
.scores li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.scores i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
.out {
  opacity: 0.55;
  text-decoration: line-through;
}
.pad {
  display: none;
}
@media (pointer: coarse) {
  .keys {
    display: none;
  }
  .snake-game {
    --extra: 220px;
  }
  .many {
    --extra: 280px;
  }
  .pad {
    display: grid;
    grid-template: 'a up b' 'left pause right' 'c down d' / 68px 68px 68px;
    gap: 4px;
  }
  .key {
    height: 62px;
  }
  .up { grid-area: up; }
  .left { grid-area: left; }
  .down { grid-area: down; }
  .right { grid-area: right; }
  .pause { grid-area: pause; }
}
@media (pointer: coarse) and (orientation: landscape) {
  .snake-game {
    --extra: 0px;
    flex-direction: row;
  }
  .many {
    --extra: 0px;
  }
  .board {
    width: min(100cqw - 240px, (100cqh - 16px) * 1.5);
  }
  .scores {
    position: absolute;
    top: 4px;
    z-index: 2;
  }
}
</style>
