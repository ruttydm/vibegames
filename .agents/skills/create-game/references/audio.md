# Audio Integration

VibeGames synthesizes SFX and theme songs with Tone.js through `useAudio()`, `app/audio/kit.ts`, and `app/audio/steps.ts`.

## 1. Component Wiring

```typescript
const { playSfx, startSong, stopSong } = useAudio()

// Countdown -> start theme song
playSfx('countdown.beep') // 3, 2, 1
playSfx('countdown.go')   // GO!
startSong('yourgame')

// Pause / resume / game over / unmount
stopSong() // on pause, game over, and onUnmounted()
playSfx('game.over')
```

## 2. Game Audio File (`app/games/yourgame/audio.ts`)

Build SFX and theme songs on `~/audio/kit` (`audioOut`, `playNotes`, `cooldownPlayer`, `transportSong`) and `~/audio/steps` (`stepSong`). See `app/games/escargo/audio.ts` or `app/games/poker/audio.ts` for live examples:

```typescript
import { playNotes } from '~/audio/kit'
import { stepSong } from '~/audio/steps'

export const yourGameSfx = {
  'yourgame.score': () => playNotes('square', [['C5', 0, 0.08], ['E5', 0.08, 0.12]], -12)
}

export const createYourGameSong = () => stepSong({
  bpm: 120,
  lead: 'C5 - E5 - G5 - E5 -',
  bass: 'C3 - G2 -',
  drums: 'k - h - s - h -'
})
```

For custom Tone.Transport arrangements, use `transportSong(bpm, build)` from `~/audio/kit`. Register the song in `app/audio/songs/index.ts` and custom SFX in `app/audio/sfx.ts`.

## 3. Built-in SFX Names

| Name | Usage |
|------|-------|
| `countdown.beep` | Countdown 3, 2, 1 |
| `countdown.go` | "GO!" moment |
| `ui.click` | Button press |
| `game.over` | Generic game over |
| `score.up` | Score increase |
| `powerup` | Power-up collected |
| `victory` | Win state |
