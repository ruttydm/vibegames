# Starter Templates for a New Game

## 1. Catalog Metadata (`app/catalog/games/your-game.ts`)

Add the export to `app/catalog/games/index.ts`:

```typescript
import type { Game } from '../types'

export const yourgame: Game = {
  slug: 'yourgame',
  since: '2027-01-02',
  title: 'Your Game',
  label: 'Your Game',                // 14 characters at most
  what: 'Snail race board game',     // plain words; people choose by it
  tagline: 'One short line with some character',
  description: 'Two or three sentences.',
  together: 'What it is like with others.',
  categories: ['arcade'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: [5, 10],                  // one normal solo game; null if endless
  company: 'Solo or online',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'YOUR' },          // codes are YOUR-XXXX
  controls: [
    { key: 'Arrow Keys', action: 'Move' }
  ],
  ground: '#0b6f78',                 // matches art background
  on: 'paper'                        // 'ink' or 'paper'
}
```

## 2. Game Engine (`app/games/your-game/engine.ts`)

```typescript
export interface GameConfig {
  width: number
  height: number
}

export interface GameState {
  score: number
  gameOver: boolean
  winner: string | null
}

export class YourGame {
  private config: GameConfig
  private state: GameState
  private animationId: number | null = null
  private onUpdate: ((state: GameState) => void) | null = null
  private onGameOver: ((winner: string | null) => void) | null = null

  constructor(config: GameConfig) {
    this.config = config
    this.state = this.createInitialState()
  }

  private createInitialState(): GameState {
    return { score: 0, gameOver: false, winner: null }
  }

  setOnUpdate(callback: (state: GameState) => void) { this.onUpdate = callback }
  setOnGameOver(callback: (winner: string | null) => void) { this.onGameOver = callback }
  reset() { this.state = this.createInitialState() }

  start() {
    const loop = () => {
      this.update()
      this.onUpdate?.(this.state)
      if (!this.state.gameOver) this.animationId = requestAnimationFrame(loop)
    }
    loop()
  }

  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId)
      this.animationId = null
    }
  }

  private update() {
    // Advance simulation and call this.endGame(winner) when done
  }

  private endGame(winner: string | null) {
    this.state.gameOver = true
    this.state.winner = winner
    this.stop()
    this.onGameOver?.(winner)
  }

  getState(): GameState { return { ...this.state } }
}
```

## 3. Canvas Renderer (`app/games/your-game/renderer.ts`)

Draw only the world; keep HUD, pause, countdown, and game over in DOM overlays:

```typescript
import type { GameState, GameConfig } from './engine'

export class YourRenderer {
  private ctx: CanvasRenderingContext2D
  private config: GameConfig

  constructor(canvas: HTMLCanvasElement, config: GameConfig) {
    this.ctx = canvas.getContext('2d')!
    this.config = config
  }

  render(state: GameState) {
    this.ctx.fillStyle = '#171c30'
    this.ctx.fillRect(0, 0, this.config.width, this.config.height)
    this.drawGame(state)
  }

  private drawGame(_state: GameState) {
    // Draw world entities
  }
}
```

## 4. Vue Component (`app/components/game/YourGame.vue`)

See `app/components/game/SnakeGame.vue` for `CountIn`, touch swipes, and `.key` on-screen controls:

```vue
<script setup lang="ts">
import { YourGame, type GameState } from '~/games/your-game/engine'
import { YourRenderer } from '~/games/your-game/renderer'

const emit = defineEmits<{ score: [points: number | undefined]; exit: [] }>()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const game = ref<YourGame | null>(null)
const renderer = ref<YourRenderer | null>(null)
const gameState = ref<GameState | null>(null)
const isPaused = ref(false)
const isStarted = ref(false)
const lastScore = ref(0)
const plays = usePlays()
const config = { width: 600, height: 400 }

function initializeGame() {
  game.value?.reset()
  gameState.value = game.value?.getState() ?? null
  if (gameState.value) renderer.value?.render(gameState.value)
  isStarted.value = false
}

function startGame() {
  if (!game.value || isStarted.value) return
  isStarted.value = true
  plays.begin('your-game')
  game.value.start()
}

function restartGame() {
  initializeGame()
  startGame()
}

function togglePause() {
  if (!game.value || !isStarted.value || gameState.value?.gameOver) return
  isPaused.value = !isPaused.value
  if (isPaused.value) game.value.stop()
  else game.value.start()
}

function handleKeydown(e: KeyboardEvent) {
  if (!game.value) return
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    if (gameState.value?.gameOver) restartGame()
    else if (!isStarted.value) startGame()
  }
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    e.preventDefault()
    togglePause()
  }
}

onMounted(() => {
  if (!canvasRef.value) return
  game.value = new YourGame(config)
  renderer.value = new YourRenderer(canvasRef.value, config)
  game.value.setOnUpdate((state) => {
    gameState.value = state
    if (state.score !== lastScore.value) {
      lastScore.value = state.score
      emit('score', state.score)
    }
    renderer.value?.render(state)
  })
  game.value.setOnGameOver(() => plays.end({ score: lastScore.value }))
  initializeGame()
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  plays.leave()
  game.value?.stop()
})
</script>

<template>
  <div class="your-game">
    <div class="board">
      <canvas ref="canvasRef" :width="config.width" :height="config.height" role="img" aria-label="Your Game board" />
      <PlayCard v-if="gameState?.gameOver" over title="Game over">
        <p>You scored {{ gameState.score }}.</p>
        <template #actions>
          <Button icon="mdi:replay" @click="restartGame">Play again</Button>
          <Button variant="line" @click="emit('exit')">Leave</Button>
        </template>
      </PlayCard>
      <PlayCard v-else-if="isPaused" title="Paused">
        <template #actions><Button icon="mdi:play" @click="togglePause">Resume</Button></template>
      </PlayCard>
      <PlayCard v-else-if="!isStarted" title="Ready?">
        <p>One line about the controls.</p>
        <template #actions><Button icon="mdi:play" @click="startGame">Start</Button></template>
      </PlayCard>
    </div>
  </div>
</template>

<style scoped>
.your-game { container-type: size; height: 100%; display: grid; place-items: center; }
.board { position: relative; container-type: inline-size; width: min(100cqw - 24px, (100cqh - 32px) * 1.5); }
canvas { display: block; width: 100%; }
</style>
```

## 5. Wire into `app/pages/games/[slug].vue`

```vue
<LazyYourGame v-else-if="slug === 'your-game'" @score="score = $event" @exit="leave" />
```
