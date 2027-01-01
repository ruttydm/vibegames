import { getAudioEngine, Tone } from './engine'

/** How loud the music is while somebody talks */
const QUIET = .24

/** The spoken lines of a game: recordings in `folder`, one voice at a time, and music that steps back for it. */
export function speech(folder: string) {
  /** Music goes through here, so it can step back while somebody talks. */
  let band: Tone.Gain | undefined, quiet = false
  function hush(on: boolean) {
    quiet = on
    band?.gain.rampTo(on ? QUIET : 1, on ? .12 : .5)
  }
  /** Recordings as they came in: small. They become sound only when somebody says them. */
  const tapes = new Map<string, Promise<ArrayBuffer | undefined>>()
  const fetchTape = (file: string) => {
    let tape = tapes.get(file)
    if (!tape) tapes.set(file, tape = fetch(`${folder}/${file}`).then(r => r.ok ? r.arrayBuffer() : undefined).catch(() => undefined).then((data) => {
      // The connection was gone for a moment: ask again next time.
      if (!data) tapes.delete(file)
      return data
    }))
    return tape
  }
  let speaking: { stop: () => void } | undefined, turn = 0
  return {
    /** Gets recordings in before somebody needs them, a few at a time and in this order. */
    rehearse(files: string[]) {
      const todo = [...files]
      for (let i = 0; i < 4; i++) void (async () => {
        for (let file = todo.shift(); file; file = todo.shift()) await fetchTape(file)
      })()
    },
    /** One voice at a time: a new one cuts the old one short. */
    say(file: string, seconds: number) {
      const engine = getAudioEngine(), out = engine.getMasterOutput(), asked = performance.now(), mine = ++turn
      speaking?.stop()
      if (!out || !engine.isInitialized()) return
      void fetchTape(file).then(async (tape) => {
        if (!tape || mine !== turn) return
        // The browser takes the data away when it reads it, so it gets a copy.
        const sound = await Tone.getContext().decodeAudioData(tape.slice(0)), late = (performance.now() - asked) / 1000
        if (mine !== turn || late > seconds * .5 || !engine.sounding()) return
        const player = new Tone.Player(new Tone.ToneAudioBuffer(sound)).connect(out)
        // Any louder, and a loud voice over the music distorts.
        player.volume.value = 1.5
        player.fadeOut = .05
        hush(true)
        const end = () => {
          clearTimeout(over)
          if (speaking !== me) return
          speaking = undefined
          hush(false)
          player.stop()
          setTimeout(() => player.dispose(), 200)
        }, over = setTimeout(end, sound.duration * 1000 + 60), me = speaking = { stop: end }
        // A little late is fine; much later it starts where the speaker would be.
        player.start(Tone.now() + .01, late > .35 ? late : 0)
      }).catch(() => {})
    },
    silence() {
      turn++
      speaking?.stop()
    },
    /** Where a song plays. Throw it away with the song, and say so with `drop`. */
    band(out: Tone.InputNode) {
      return band = new Tone.Gain(quiet ? QUIET : 1).connect(out)
    },
    drop(one: unknown) {
      if (band === one) band = undefined
    }
  }
}
