---
name: create-game
description: Add a new game to VibeGames, from the catalog entry and the engine to the art, rooms, public matches, sound and stars. Use when building a new game in this repository or wiring an existing one into the site.
---

# Create a game

Complete guide for adding a new game to VibeGames.

## Overview

Adding a new game involves:
1. Its file in `app/catalog/games/`
2. Game engine in `app/games/[slug]/`
3. Vue component in `app/components/game/`
4. Art in `public/games/[slug]/`
5. Wiring in the game page

---

## Step 1: Add Game Metadata

Make `app/catalog/games/your-game.ts` and add it to the list in `app/catalog/games/index.ts`. `app/catalog/types.ts` explains every field:

```typescript
import type { Game } from '../types'

export const yourgame: Game = {
  slug: 'yourgame',
  since: '2027-01-02',
  title: 'Your Game',
  label: 'Your Game',                // 14 characters at most
  what: 'Snail race board game',     // what it is, in plain words; people choose by it
  tagline: 'One short line with some character',
  description: 'Two or three sentences.',
  together: 'What it is like with others.',
  categories: ['arcade'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: [5, 10],                  // one normal game alone; null when it has no end
  company: 'Solo or online',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'YOUR' },          // its codes are YOUR-XXXX
  controls: [
    { key: 'Arrow Keys', action: 'Move' }
  ],
  ground: '#0b6f78',                 // equal to the art's background
  on: 'paper'                        // 'ink' or 'paper': the text colour that reads on it
}
```

That is enough for its card, the filters, room codes, the Play together page and the vote of a game night.

---

## Step 2: Create Game Engine

Create `app/games/[slug]/engine.ts`:

```typescript
export interface GameConfig {
  width: number
  height: number
  // Game-specific config
}

export interface GameState {
  score: number
  gameOver: boolean
  winner: string | null
  // Game-specific state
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
    return {
      score: 0,
      gameOver: false,
      winner: null
    }
  }

  setOnUpdate(callback: (state: GameState) => void) {
    this.onUpdate = callback
  }

  setOnGameOver(callback: (winner: string | null) => void) {
    this.onGameOver = callback
  }

  reset() {
    this.state = this.createInitialState()
  }

  start() {
    const loop = () => {
      this.update()
      this.onUpdate?.(this.state)

      if (!this.state.gameOver) {
        this.animationId = requestAnimationFrame(loop)
      }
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
    // Game logic here
    // Call this.endGame(winner) when game ends
  }

  private endGame(winner: string | null) {
    this.state.gameOver = true
    this.state.winner = winner
    this.stop()
    this.onGameOver?.(winner)
  }

  getState(): GameState {
    return { ...this.state }
  }

  // For multiplayer sync
  applyState(state: Partial<GameState>) {
    Object.assign(this.state, state)
  }
}
```

---

## Step 3: Create Renderer (if using canvas)

Create `app/games/[slug]/renderer.ts`:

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
    this.clear()
    this.drawGame(state)
  }

  private clear() {
    this.ctx.fillStyle = '#171c30'
    this.ctx.fillRect(0, 0, this.config.width, this.config.height)
  }

  private drawGame(state: GameState) {
    // Render game elements
  }
}
```

Draw only the world. Score, countdown, pause and game over are DOM (step 4).

---

## Step 4: Create Vue Component

Create `app/components/game/YourGame.vue`:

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
/** Plays give points: say when one starts, how it ended, and when somebody leaves. */
const plays = usePlays()

const config = {
  width: 600,
  height: 400
}

// Initialize game
onMounted(() => {
  if (!canvasRef.value) return

  game.value = new YourGame(config)
  renderer.value = new YourRenderer(canvasRef.value, config)

  game.value.setOnUpdate((state) => {
    gameState.value = state

    // Emit score changes
    if (state.score !== lastScore.value) {
      lastScore.value = state.score
      emit('score', state.score)
    }

    renderer.value?.render(state)
  })
  game.value.setOnGameOver(() => plays.end({ score: lastScore.value }))

  initializeGame()
})

function initializeGame() {
  game.value?.reset()
  gameState.value = game.value?.getState() ?? null
  renderer.value?.render(gameState.value!)
  isStarted.value = false
}

async function startGame() {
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

  if (isPaused.value) {
    game.value.stop()
  } else {
    game.value.start()
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (!game.value) return

  // Game-specific controls
  if (isStarted.value && !isPaused.value && !gameState.value?.gameOver) {
    // Handle game input
    e.preventDefault()
  }

  // Start/Restart
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    if (gameState.value?.gameOver) {
      restartGame()
    } else if (!isStarted.value) {
      startGame()
    }
  }

  // Pause
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    e.preventDefault()
    togglePause()
  }
}

onMounted(() => {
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
.your-game {
  container-type: size;
  height: 100%;
  display: grid;
  place-items: center;
}
.board {
  position: relative;
  container-type: inline-size;
  width: min(100cqw - 24px, (100cqh - 32px) * 1.5);
}
canvas {
  display: block;
  width: 100%;
}
</style>
```

`SnakeGame.vue` shows the count-in (`CountIn`), swipes and on-screen keys (`.key`) for phones.

---

## Step 5: Draw the art

Add the game to `scripts/labels.mjs` and run `bun scripts/labels.mjs`. It writes these files:

- `thumbnail.svg`, 320x180: one big, funny, recognisable subject in flat inks. The background equals `ground`.
  An ink copy of the main shape, printed about 6 units lower, gives it weight.
- `hero.svg`: the same art with empty ground on the left, used behind the title on wide screens. Groups marked
  `data-label` appear only on the thumbnail, `data-hero` only on the hero. Let ground lines run far to the left.
- `card.svg`: the same art for the game's card, with room for the name above and its floor running on below. Add the colour of the floor to
  `FLOOR`, and a line to `CROP` when the picture runs into the name. Look at the card on the home page, at a laptop's and a phone's size.

No text, gradients or filters in the art.

Then run `bun scripts/share.ts your-game`. It draws `og.png`, the picture that shows when somebody shares a link.

Later, when the game plays well, make the three pictures that show when somebody points at its card. Say in
`scripts/pictures/games.ts` how the game is played (`solo()` presses a button and plays along, `battle()` lets computers fight while a TV
watches, `lab()` takes moments from a 3D lab) and run `bun scripts/pictures.ts $(dev url) your-game`. It writes a numbered sheet.
`bun scripts/pictures.ts keep your-game 2 5 9` keeps three: different moments, full of action, readable at 300 pixels wide. No menus,
no room codes, and only made-up names.

Also keep two or three larger 960×540 walkthrough pictures from the same sheet with `bun scripts/pictures.ts guide your-game 2 5 9`
(writing `guide-1.webp` to `guide-3.webp`, under 140 KB each), add `app/guides/your-game.ts` and register it in `app/guides/load.ts`.
Page text, JSON-LD, `/games/your-game.md`, `/llms.txt` and `/sitemap.xml` all read from the catalog and that guide file, and
`tests/guides.test.ts` checks that every catalog game has its guide and screenshots on disk.

---

## Step 6: Wire Up in Game Page

Add the component to the `PlayStage` slot in `app/pages/games/[slug].vue`:

```vue
<LazyYourGame v-else-if="slug === 'your-game'" @score="score = $event" @exit="leave" />
```

`@score` shows the score in the bar; emit `undefined` to hide it.

---

## Checklist

- [ ] Its file in `app/catalog/games/`, with a playing time you measured or worked out
- [ ] Game engine created at `app/games/[slug]/engine.ts`
- [ ] Renderer created at `app/games/[slug]/renderer.ts` (if canvas-based)
- [ ] Vue component created at `app/components/game/[Name]Game.vue`
- [ ] `thumbnail.svg`, `hero.svg` and `og.png` in `public/games/[slug]/`
- [ ] `play-1.webp` to `play-3.webp` there too: the game while it is being played (`scripts/pictures.ts`)
- [ ] `guide-1.webp` to `guide-3.webp` (960×540, via `bun scripts/pictures.ts guide`) and `app/guides/[slug].ts` registered in `app/guides/load.ts` (`tests/guides.test.ts` checks this)
- [ ] Component wired in game page template
- [ ] Keyboard controls work (arrows, WASD, Space, P/Escape)
- [ ] Score emits correctly
- [ ] Pause/resume works
- [ ] Restart works
- [ ] It counts as a play: see "Plays, points and levels" in AGENTS.md. `done({ won, place, of, score })` with `useBattle()`, the third argument of
      `useTable()`, or `begin`, `end` and `leave` of `usePlays()`. `<PlayHaul />` above the buttons of a last screen of your own
- [ ] One achievement in `app/utils/achievements.ts`, for a moment that people will talk about. Every game has exactly one; the tests ask for it
- [ ] The stars show on the result: `over` on the last `PlayCard`, or `<RateGame />` on a last screen of your own
- [ ] Playable by touch on a phone, upright and sideways
- [ ] Audio: useAudio composable integrated
- [ ] Audio: Countdown sounds play (countdown.beep, countdown.go)
- [ ] Audio: Theme song starts after countdown, stops on pause/game over
- [ ] Audio: SFX play on game events (eat, die, score, etc.)
- [ ] Audio: stopSong() called in onUnmounted

---

## Multiplayer

Three ways, each with examples in the repository:

1. **In step** (Snake, Liquid War): the server sends a seed and everybody's orders, and every browser runs the same battle.
   Use whole numbers and a seeded random in the engine. Describe the game in `app/games/[slug]/room.ts` (`BattleGame`, taking `title`, `prefix` and `seats` from `app/catalog/` via `catalogRoom()`), add it
   to `GAMES` in `server/routes/battle.ts` (for public matches, see "A public game needs" in AGENTS.md), and use `useBattle()`, `useCountIn()`, `useStepLoop()`, `BattleSetup`, `BattleOver`, `BattleLobby` and
   `BattleNotes` in the component. Rooms, rejoining and the computer taking over then work by themselves.
2. **The server runs it** (Matchstick Poker, Escargo!, Gut Feeling): for a game with secrets, or with turns and questions. Call
   `defineTable(slug, ...)` from `server/utils/table.ts` in a route of its own (it takes the room prefix from `app/catalog/`), share seat/clock/quiz helpers from `app/games/table.ts`, and use `useTable()` with `useTableShell()`, `TableDoor`, `TableLobby`, `TableTicket`, `TableChoice` and `TableLost` in the component. `view` is what everybody may
   see, `mine` is for one player only.
3. **Reported positions** (Lunar): each browser runs its own player and tells the others where it is. See `server/routes/moonroom.ts`.

For browser storage (`localStorage`), use `readStorage`, `writeStorage` and `removeStorage` from `app/games/storage.ts`, or `useBestScore(key)` from `app/composables/useTableShell.ts`.

A game with rooms also needs:

- [ ] `room` in its catalog file, with the prefix that the server uses for its codes
- [ ] A place in `README.md`
- [ ] Game night: `<NightNext big />` on its result, and `ticket(code)` instead of its own code (see "Game night" in AGENTS.md)
- [ ] A TV that gives no secrets away, when it has one
- [ ] Public matches, when it has computer players and is fun with strangers: a line in `PUBLIC_GAMES`
- [ ] A test in `tests/` of the rules, and its room in `tests/smoke.mjs`

---

## Finds

Every game has finds in its own art style; the tests ask for it. Packs after a game hold finds that belong in a picture (`app/finds/`).

- [ ] When a picture has the same subject and looks like your game, add the slug to its `games`. Otherwise draw a new picture: twelve finds
  and a background, in a file of its own. Three at most share one
- [ ] The slug in `PICTURE_OF` (`app/utils/finds.ts`), and a new picture also in `app/finds/index.ts` and `app/finds/load.ts`
- [ ] A game that isn't flat ink gives its picture a `look` (`clay`, `toy`, `pixel`, `liquid`, `glow`, `soil`): draw it flat, then run
  `bun scripts/finds-bake.ts <picture>` and commit the JSON. A new look goes in `scripts/finds-looks.ts`
- [ ] Look at it with `bun scripts/finds.ts <picture>`: the holes, 48 pixels, and what it measures at the bottom

---

## Audio Integration

### Step 1: Add useAudio composable

```typescript
const { playSfx, startSong, stopSong } = useAudio()
```

### Step 2: Add countdown sounds

```typescript
async function startGame() {
  for (let i = 3; i >= 0; i--) {
    if (i > 0) {
      playSfx('countdown.beep')
    } else {
      playSfx('countdown.go')
    }
    await new Promise(resolve => setTimeout(resolve, 800))
  }

  // Start theme song after countdown
  startSong('your-game')
  game.value.start()
}
```

### Step 3: Handle pause/game over

```typescript
function togglePause() {
  isPaused.value = !isPaused.value

  if (isPaused.value) {
    game.value.stop()
    stopSong()
  } else {
    game.value.start()
    startSong('your-game')
  }
}

game.value.setOnGameOver((winner) => {
  stopSong()
  playSfx('game.over')  // or custom SFX
})
```

### Step 4: Add game event SFX

```typescript
// Play SFX on score changes
if (score > lastScore) {
  playSfx('your-game.score')  // Define in app/audio/sfx.ts
}
```

### Step 5: Stop song on unmount

```typescript
onUnmounted(() => {
  game.value?.stop()
  stopSong()
})
```

### Step 6: Create game-specific audio file

Create `app/games/your-game/audio.ts` using the shared primitives in `~/audio/kit` (`audioOut`, `playNotes`, `cooldownPlayer`, `transportSong`) and `~/audio/steps` (`stepSong`):

```typescript
import { playNotes, transportSong } from '~/audio/kit'
import { stepSong } from '~/audio/steps'

// =============================================================================
// Your Game Sound Effects
// =============================================================================

export const yourGameSfx = {
  'your-game.score': () => playNotes('square', [['C5', 0, 0.08], ['E5', 0.08, 0.12]], -12)
}

// =============================================================================
// Your Game Theme Song
// =============================================================================

export const createYourGameSong = () => stepSong({
  bpm: 120,
  // See app/games/poker/audio.ts or app/games/snake/audio.ts for full examples
  voices: []
})
// Or use transportSong(bpm, build) for Tone.Transport-based songs.
```

Register song in `app/audio/songs/index.ts`:

```typescript
import { createYourGameSong } from '~/games/your-game/audio'

const songs = {
  snake: createSnakeSong,
  'your-game': createYourGameSong  // Add your song
}
```

Register SFX in `app/audio/sfx.ts`:

```typescript
import { playYourGameScore } from '~/games/your-game/audio'

// In sfxRegistry:
'your-game.score': playYourGameScore
```

### Available SFX

| Name | Usage |
|------|-------|
| `countdown.beep` | Countdown 3, 2, 1 |
| `countdown.go` | "GO!" moment |
| `ui.click` | Button press |
| `game.over` | Generic game over |
| `score.up` | Score increase |
| `powerup` | Power-up collected |
| `victory` | Win state |

Add game-specific SFX in `app/audio/sfx.ts` following the existing patterns
