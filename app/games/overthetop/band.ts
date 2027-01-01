import { getAudioEngine, Tone } from '~/audio/engine'
import { record, SAMPLES, type Instrument, type Recorded } from './instruments'
import { open } from './noise'
import { arrange, length, midi, type Sound } from './score'
import { TUNES, type TuneName } from './tunes'

/** A small brass band that plays what people sang and whistled in those years. The notes come from tunes.ts, by way of score.ts, and the sound of each instrument from instruments.ts. */

/** Where everybody sits: how loud, how far to the left or right, how much of the hall, and how long a note lingers. */
const CHAIRS: Record<Instrument, [volume: number, pan: number, far: number, after: number]> = {
  cornet: [0.5, -0.14, 0.5, 0.09], softcornet: [0.5, -0.14, 0.7, 0.13], bugle: [0.55, 0, 1, 0.3], trombone: [0.42, 0.32, 0.5, 0.1], softtrombone: [0.42, 0.32, 0.7, 0.16],
  clarinet: [0.36, 0.2, 0.5, 0.08], piccolo: [0.15, 0.42, 0.7, 0.07], whistler: [0.4, -0.16, 0.9, 0.12], friend: [0.38, 0.3, 0.9, 0.14], harmonica: [0.38, -0.1, 0.9, 0.2],
  tuba: [0.55, 0.12, 0.25, 0.09], strings: [0.7, -0.34, 0.45, 0.05], basses: [0.75, 0.3, 0.4, 0.05],
  horns: [0.2, 0.36, 0.5, 0.06], choir: [0.17, 0, 1.2, 0.6], guitar: [0.34, -0.34, 0.5, 0.25], bells: [0.2, 0.22, 1, 2],
  bass: [0.3, 0, 0.3, 0], snare: [0.27, -0.22, 0.4, 0], timpani: [0.34, 0.2, 0.6, 0], crash: [0.18, 0.26, 0.7, 0]
}
const DRUMS = ['bass', 'snare', 'timpani', 'crash', 'bells']
/** Which recorded note a sound is played with. There is one for every third key; the two next to it just run a bit slower or faster. */
function taken({ who, note, loud }: Sound): [key: string, who: Instrument, key: number, rate: number] {
  const mine: Instrument = who === 'ghost' || who === 'roll' ? 'snare' : who === 'cornet' && loud < 0.55 ? 'softcornet' : who === 'trombone' && loud < 0.5 ? 'softtrombone' : who
  if (mine === 'snare' || mine === 'bass' || mine === 'crash') return [mine, mine, 36, 1]
  const wanted = midi(note), near = Math.round(wanted / 3) * 3
  return [mine + near, mine, near, 2 ** ((wanted - near) / 12)]
}

const shelf = new Map<string, { buffer: AudioBuffer; loop?: [number, number] }>(), asked = new Set<string>(), ready: Partial<Record<TuneName, ReturnType<typeof arrange>>> = {}
const sheetOf = (name: TuneName) => ready[name] ??= arrange(TUNES[name])
function store(key: string, { data, loop }: Recorded) {
  const buffer = Tone.getContext().createBuffer(1, data.length, SAMPLES)
  buffer.copyToChannel(data, 0)
  shelf.set(key, { buffer, loop })
}
let maker: Worker | undefined
/** Has everything made that a tune needs, and says whether it is all there. */
export function learn(name: TuneName) {
  let all = true
  for (const sound of sheetOf(name).sounds) {
    const [key, who, note] = taken(sound)
    if (shelf.has(key)) continue
    all = false
    if (asked.has(key)) continue
    asked.add(key)
    if (!maker) {
      maker = new Worker(new URL('./instruments.worker.ts', import.meta.url), { type: 'module' })
      maker.onmessage = ({ data: [key, made] }: MessageEvent<[string, Recorded]>) => store(key, made)
    }
    maker.postMessage([key, who, note])
  }
  return all
}

/** The players take their seats. */
export function seat(out: Tone.InputNode) {
  const { room } = open(out), bus = new Tone.Gain(0.68).connect(out), hall = new Tone.Gain(0.28).connect(room), parts: { dispose: () => unknown }[] = [bus, hall], chairs: Partial<Record<Instrument, Tone.Gain>> = {}
  const chair = (who: Instrument) => {
    if (chairs[who]) return chairs[who]
    const [volume, pan, far] = CHAIRS[who], gain = new Tone.Gain(volume), side = new Tone.Panner(pan).connect(bus), send = new Tone.Gain(far).connect(hall)
    gain.connect(side)
    gain.connect(send)
    parts.push(gain, side, send)
    return chairs[who] = gain
  }
  const hit = (sound: Sound, at: number, long: number, loud: number) => {
    const [key, who, note, rate] = taken(sound)
    if (!shelf.has(key)) store(key, record(who, note))
    const { buffer, loop } = shelf.get(key)!, rings = DRUMS.includes(who), after = CHAIRS[who][3]
    const source = new Tone.ToneBufferSource({ url: buffer, playbackRate: rate * (rings && who !== 'bells' ? 0.985 + Math.random() * 0.03 : 1), loop: !!loop, loopStart: loop?.[0] ?? 0, loopEnd: loop?.[1] ?? 0, fadeIn: 0, fadeOut: rings ? 0.01 : after, curve: 'exponential' }).connect(chair(who))
    source.start(at, 0, rings ? undefined : long + after, loud ** 1.25)
  }
  return {
    bus,
    /** Nobody in a band is ever exactly on time, or plays two notes equally loud. */
    sound(sound: Sound, at: number, long: number) {
      const { who, loud } = sound, late = who === 'bass' || who === 'timpani' ? 0.003 : 0.012
      if (who !== 'roll') return hit(sound, at + Math.random() * late, long, loud * (0.92 + Math.random() * 0.12))
      // Two sticks that bounce
      for (let i = 0, count = Math.max(1, Math.round(long / 0.046)); i < count; i++) hit(sound, at + (i + Math.random() * 0.2) * long / count, 0, loud * (i % 2 ? 0.62 : 0.8) * (0.85 + Math.random() * 0.2))
    },
    dispose: () => parts.forEach(part => part.dispose())
  }
}

/** What the war sounds like now. The band finishes its bar before it changes. */
export type Mood = 'early' | 'trench' | 'late' | 'night' | 'battle' | 'christmas'
/** What the band can choose from in every mood. Some of it is a march, and some of it somebody whistles. */
const BOOK: Record<Mood, TuneName[]> = {
  early: ['tipperary', 'mademoiselle'],
  trench: ['packup', 'mademoiselle', 'tipperary'],
  late: ['bogey', 'overthere', 'packup', 'tipperary'],
  night: ['homefires'],
  battle: ['mars'],
  christmas: ['silent']
}
let mood: Mood = 'early'
/** The game says how things are; the band does the rest. */
export const setMood = (next: Mood) => void (mood = next)

let band: ReturnType<typeof seat> | undefined, leaving: ReturnType<typeof setTimeout> | undefined
function seated() {
  clearTimeout(leaving)
  const out = getAudioEngine().getMasterOutput()
  return out ? band ??= seat(out) : undefined
}
/** When nobody plays any more they pack up. */
function leave(after: number) {
  clearTimeout(leaving)
  leaving = setTimeout(() => {
    band?.dispose()
    band = undefined
  }, after)
}

/** Plays tune after tune, and always looks half a second ahead. */
export function createTopSong() {
  let timer: ReturnType<typeof setInterval> | undefined, name: TuneName | undefined, started = 0, next = 0, turn = 0, quietUntil = 0
  const perBeat = () => 60 / TUNES[name!].bpm
  const pick = (at: number, now: Mood) => {
    const list = BOOK[now]
    name = list[turn++ % list.length]!
    started = at
    next = 0
  }
  let playing: Mood | undefined
  function look() {
    const group = seated(), now = Tone.now()
    if (!group) return
    if (!name) {
      playing = mood
      pick(now + 0.15, mood)
    }
    // The first time, the instruments still have to be made.
    if (!next && !learn(name!)) started = Math.max(started, now + 0.25)
    const { sounds, beats } = sheetOf(name!), tune = TUNES[name!]
    // The page slept: go on from here instead of playing everything at once.
    if (next < sounds.length && started + sounds[next]!.at * perBeat() < now - 0.4) started = now - sounds[next]!.at * perBeat() + 0.1
    // A battle or a truce starts with the next bar, a quiet night after eight of them, and anything else when the tune is over.
    // After a truce the last lines of the carol go on while the guns start again.
    const sudden = mood === 'battle' || mood === 'christmas'
    if (mood !== playing && (sudden || mood === 'night' || playing === 'christmas')) {
      const beat = (now + 0.3 - started) / perBeat(), unit = sudden ? tune.beats : playing === 'christmas' ? length(tune.lines.song!) : tune.beats * 8, end = Math.ceil((beat - tune.pickup) / unit) * unit + tune.pickup, at = started + end * perBeat()
      if (at - now < 0.55) {
        for (; next < sounds.length && sounds[next]!.at < end - 0.01; next++) group.sound(sounds[next]!, Math.max(now, started + sounds[next]!.at * perBeat()), sounds[next]!.long * perBeat())
        playing = mood
        pick(Math.max(now + 0.05, at), mood)
        quietUntil = 0
        return
      }
    }
    for (; next < sounds.length && started + sounds[next]!.at * perBeat() < now + 0.5; next++) {
      const one = sounds[next]!
      group.sound(one, Math.max(now, started + one.at * perBeat()), one.long * perBeat())
    }
    if (next >= sounds.length) {
      // A pause between two tunes, so the guns can be heard. The battle does not wait.
      const over = started + beats * perBeat()
      quietUntil ||= over + (playing === 'battle' || playing === 'christmas' ? 0 : 5 + Math.random() * 6)
      if (now > quietUntil - 0.3) {
        playing = mood
        pick(quietUntil, mood)
        quietUntil = 0
      }
    }
  }
  const stop = () => {
    clearInterval(timer)
    timer = undefined
    if (band) {
      const { bus } = band, now = Tone.now()
      bus.gain.cancelScheduledValues(now).setTargetAtTime(0, now, 0.08)
    }
    leave(700)
  }
  return {
    start() {
      if (timer) return
      band?.dispose()
      band = undefined
      turn = Math.floor(Math.random() * 3)
      look()
      // And after this one the rest, in the order that it may be needed
      for (const other of ['mars', 'silent', 'victory', 'defeat', ...Object.values(BOOK).flat()] as TuneName[]) learn(other)
      timer = setInterval(look, 110)
    },
    stop,
    dispose: stop
  }
}

/** The last bars, after the war: a cheer, or a bugle on its own. */
export function endTune(name: 'victory' | 'defeat') {
  band?.dispose()
  band = undefined
  const group = seated()
  if (!group) return
  const { sounds, beats } = sheetOf(name), beat = 60 / TUNES[name].bpm, at = Tone.now() + 0.5
  for (const one of sounds) group.sound(one, at + one.at * beat, one.long * beat)
  leave((beats * beat + 5) * 1000)
}
