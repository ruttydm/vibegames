/** Everything you hear over town: wings, people, wind and sea. Each sound has a place, so a shout behind you comes from behind you. */
import { Tone, getAudioEngine } from '~/audio/engine'
import { stepSong } from '~/audio/steps'

const output = () => {
  const engine = getAudioEngine()
  return engine.isInitialized() ? engine.getMasterOutput() : undefined
}
/** A way out for one sound: how loud, and how far to the side */
function spot(k: number, pan: number, life: number) {
  const out = output()
  if (!out) return
  const gain = new Tone.Gain(k), side = new Tone.Panner(pan * .7)
  gain.connect(side)
  side.connect(out)
  setTimeout(() => {
    gain.dispose()
    side.dispose()
  }, life * 1000 + 900)
  return gain
}
type Out = NonNullable<ReturnType<typeof spot>>
type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth'
function glide(out: Out, type: Wave, from: number, to: number, long: number, volume: number, after = 0) {
  const synth = new Tone.Synth({ oscillator: { type }, envelope: { attack: .008, decay: .05, sustain: .75, release: .05 }, volume }).connect(out), now = Tone.now() + after
  synth.triggerAttackRelease(from, long, now)
  synth.frequency.exponentialRampToValueAtTime(to, now + long)
  setTimeout(() => synth.dispose(), (after + long) * 1000 + 500)
}
function hiss(out: Out, type: 'white' | 'pink' | 'brown', long: number, volume: number, cut: [from: number, to: number], after = 0, attack = .008) {
  const filter = new Tone.Filter(cut[0], 'bandpass').connect(out), noise = new Tone.NoiseSynth({ noise: { type }, envelope: { attack, decay: long, sustain: 0, release: .04 }, volume }).connect(filter), now = Tone.now() + after
  noise.triggerAttackRelease(long, now)
  filter.frequency.setValueAtTime(cut[0], now)
  filter.frequency.exponentialRampToValueAtTime(cut[1], now + long)
  setTimeout(() => {
    noise.dispose()
    filter.dispose()
  }, (after + long) * 1000 + 500)
}
function tock(out: Out, note: number, volume: number, after = 0) {
  const wood = new Tone.MembraneSynth({ pitchDecay: .012, octaves: 3, envelope: { attack: .001, decay: .1, sustain: 0, release: .03 }, volume }).connect(out)
  wood.triggerAttackRelease(note, .05, Tone.now() + after)
  setTimeout(() => wood.dispose(), after * 1000 + 700)
}
const tune = (out: Out, type: Wave, notes: number[], step: number, long: number, volume: number) => notes.forEach((n, i) => glide(out, type, n, n, long, volume, i * step))
const any = (a: number, b: number) => a + Math.random() * (b - a)
/** Somebody says something without words */
function voice(out: Out, notes: number[], step: number, volume: number) {
  const k = any(.8, 1.35)
  notes.forEach((n, i) => glide(out, 'sawtooth', n * k, n * k * any(.8, 1.12), step * .8, volume, i * step))
}

const SOUNDS: Record<string, [life: number, play: (out: Out) => void]> = {
  'flap': [.3, out => hiss(out, 'pink', .13, -15, [any(500, 650), 260])],
  'poop': [.3, (out) => {
    glide(out, 'sine', 300, 720, .07, -16)
    hiss(out, 'white', .05, -24, [900, 600], .05)
  }],
  'squeak': [.3, out => glide(out, 'sine', 900, 1500, .09, -20)],
  'drop': [.4, out => glide(out, 'sine', 900, 380, .24, -28)],
  'splat': [.5, (out) => {
    hiss(out, 'pink', .16, -7, [1500, 300])
    glide(out, 'sine', 210, 90, .1, -9)
  }],
  'plop': [.4, out => glide(out, 'sine', 260, 620, .09, -14)],
  'clang': [.7, (out) => {
    for (const n of [421, 1130, 1790]) glide(out, 'triangle', n, n * .98, .3, -22)
    hiss(out, 'pink', .1, -14, [1400, 400])
  }],
  'pock': [.3, out => tock(out, 240, -8)],
  'honk': [.9, (out) => {
    for (const a of [0, .24]) for (const n of [350, 440]) glide(out, 'square', n, n, .17, -25, a)
  }],
  'grumble': [1.1, out => voice(out, [190, 230, 170, 210, 150].slice(0, 3 + Math.floor(Math.random() * 3)), .12, -23)],
  'yelp': [.7, out => voice(out, [420, 560], .17, -24)],
  'laugh': [1, out => voice(out, [330, 300, 280, 260, 240], .11, -27)],
  'hiss': [.7, out => hiss(out, 'white', .5, -17, [3000, 2200], 0, .05)],
  'peck': [.3, (out) => {
    tock(out, 420, -14)
    tock(out, 380, -16, .07)
  }],
  'ting': [1, out => tune(out, 'sine', [1568, 2093], .07, .3, -22)],
  'gulp': [.5, out => glide(out, 'sine', 420, 130, .17, -12)],
  'twig': [.3, (out) => {
    hiss(out, 'white', .05, -18, [2600, 1900])
    tock(out, 300, -16, .05)
  }],
  'chick': [.8, (out) => {
    for (const a of [0, .15, .28]) glide(out, 'sine', any(2500, 2900), 3300, .06, -23, a)
  }],
  'thud': [.4, out => tock(out, 95, -6)],
  'perch': [.3, (out) => {
    tock(out, 300, -19)
    tock(out, 340, -21, .05)
  }],
  'land': [.3, out => hiss(out, 'brown', .09, -9, [420, 200])],
  'splash': [1, (out) => {
    hiss(out, 'white', .5, -13, [1900, 500])
    glide(out, 'sine', 160, 70, .2, -12)
  }],
  'bonk': [.8, (out) => {
    tock(out, 140, -4)
    glide(out, 'triangle', 880, 330, .35, -19, .05)
  }],
  'brush': [.3, out => hiss(out, 'pink', .1, -20, [1300, 700])],
  'whoosh': [.9, out => hiss(out, 'pink', .55, -11, [400, 1500], 0, .18)],
  'tick': [.4, out => tune(out, 'triangle', [880, 1175], .07, .09, -20)],
  'deed': [1.4, out => tune(out, 'triangle', [659, 784, 988, 1319], .09, .2, -16)],
  'fanfare': [2.2, (out) => {
    tune(out, 'triangle', [523, 659, 784, 1047, 784, 1047], .12, .2, -15)
    tune(out, 'square', [262, 330, 392, 523, 392, 523], .12, .2, -30)
  }],
  'click': [.3, (out) => {
    hiss(out, 'white', .03, -14, [3000, 2600])
    hiss(out, 'white', .05, -16, [1800, 1500], .09)
  }],
  'call.pigeon': [1.2, (out) => {
    for (const [a, f] of [[0, 300], [.28, 350], [.62, 300]] as const) glide(out, 'triangle', f, f * .88, .24, -14, a)
  }],
  'call.sparrow': [.7, (out) => {
    for (const a of [0, .13, .26]) glide(out, 'sine', 3300, 4300, .07, -20, a)
  }],
  'call.gull': [1.9, (out) => {
    for (const [a, l] of [[0, .4], [.45, .2], [.7, .2], [.95, .2], [1.2, .3]] as const) glide(out, 'sawtooth', 1180, 820, l, -25, a)
  }],
  'call.magpie': [.8, (out) => {
    for (let i = 0; i < 6; i++) hiss(out, 'white', .05, -10, [2100, 1500], i * .085)
  }],
  'call.swift': [1.1, (out) => {
    glide(out, 'sawtooth', 4700, 5300, .25, -33)
    glide(out, 'sawtooth', 5300, 4100, .6, -33, .25)
  }],
  'call.goose': [.8, (out) => {
    glide(out, 'sawtooth', 330, 470, .1, -15)
    glide(out, 'sawtooth', 470, 360, .28, -14, .1)
    glide(out, 'square', 235, 180, .34, -23, .06)
  }],
  'call.owl': [1.8, (out) => {
    glide(out, 'sine', 430, 405, .3, -11)
    glide(out, 'sine', 415, 360, .75, -11, .55)
  }],
  'call.parrot': [1.2, out => voice(out, [620, 480, 700, 560, 830], .15, -20)]
}
/** `k` is how near it is, 0 to 1, and `pan` which side, -1 to 1 */
export function wingSound(name: string, k = 1, pan = 0) {
  const it = SOUNDS[name]
  if (!it || k < .03) return
  const out = spot(k, pan, it[0])
  if (out) it[1](out)
}
export const wingNames = Object.keys(SOUNDS)

/** What is always there: the wind past your ears, the sea when it is near, and now and then somebody in a tree */
export function createSky() {
  const out = output()
  if (!out) return
  const rush = new Tone.Gain(0).connect(out), cut = new Tone.Filter(500, 'bandpass').connect(rush), wind = new Tone.Noise('pink').connect(cut).start()
  const shore = new Tone.Gain(0).connect(out), low = new Tone.Filter(520, 'lowpass').connect(shore), sea = new Tone.Noise('brown').connect(low).start()
  let next = 4
  return {
    /** Speed and lift from 0 to 1, how near the sea is, how dark it is */
    set(fast: number, lift: number, water: number, night: number, t: number) {
      rush.gain.rampTo(fast * fast * .34 + lift * .05 + .006, .12)
      cut.frequency.rampTo(340 + fast * 1500 + lift * 260, .15)
      shore.gain.rampTo(water * (.16 + .09 * Math.sin(t * .8)), .3)
      next -= 1 / 60
      if (next > 0) return
      next = 3 + Math.random() * 9
      const gain = spot(.16, Math.random() * 2 - 1, 1.6)
      if (!gain) return
      if (night > .6) {
        for (const a of [0, .12, .24]) glide(gain, 'sine', 4200, 4200, .05, -22, a)
      } else {
        const f = any(2200, 3600)
        for (let i = 0; i < 2 + Math.random() * 4; i++) glide(gain, 'sine', f * any(.85, 1.1), f * any(.9, 1.25), .08, -17, i * .13)
      }
    },
    dispose() {
      for (const part of [wind, sea, cut, low, rush, shore]) part.dispose()
    }
  }
}

/** For a bird that isn't in a hurry. Long rests, so the town can be heard too. */
export const createWingSong = () => stepSong({
  bpm: 66,
  tone: 'triangle',
  volume: -9,
  lead: `
    - - - - G4 - B4 - D5 - - - B4 - - - - - - - - - - - - - - - - - - -
    - - - - E4 - G4 - C5 - - - B4 - - - A4 - - - - - - - - - - - - - - -
    - - - - F#4 - A4 - D5 - - - E5 - D5 - B4 - - - - - - - - - - - - - - -
    - - - - G4 - A4 - B4 - - - A4 - - - G4 - - - - - - - - - - - - - - -`,
  bass: `
    G2 - - - D3 - - - B3 - - - D3 - - - G2 - - - D3 - - - B3 - - - - - - -
    C3 - - - G3 - - - E4 - - - G3 - - - A2 - - - E3 - - - C4 - - - - - - -
    D3 - - - A3 - - - F#4 - - - A3 - - - G2 - - - D3 - - - B3 - - - - - - -
    C3 - - - G3 - - - D3 - - - A3 - - - G2 - - - D3 - - - B3 - - - - - - -`,
  drums: '- - - - - - - - - - - - - - - -'
})
