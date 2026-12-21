import { Tone, getAudioEngine } from '~/audio/engine'

// The original sounds and music. See LICENSE.md in this folder.
const FILES = '/games/liquidwar/'
const TRACKS = ['clarity', 'fodder', 'headless', 'marauder', 'return', 'thmoov', 'torqued']
const WATER = [
  'amb3', 'amb4', 'bath1', 'bath2', 'bubble', 'flush', 'forest1', 'kitch4', 'lavaflow', 'niagara', 'shower1', 'sodapor',
  'thundr2', 'thundr3', 'tidal', 'water'
]
const LOUD = { music: 0.7, effects: 0.5, water: 0.15 }

const samples = new Map<string, Promise<Tone.ToneAudioBuffer>>()

/** Loads on first use. `seconds` cuts a long recording short. */
const effect = (file: string, seconds?: number) => async () => {
  const output = getAudioEngine().getMasterOutput()
  if (!output) return
  let sample = samples.get(file)
  if (!sample) samples.set(file, sample = Tone.ToneAudioBuffer.fromUrl(`${FILES}sfx/${file}.wav`))
  try {
    const player = new Tone.Player({ url: await sample, volume: Tone.gainToDb(LOUD.effects), onstop: () => player.dispose() }).connect(output)
    player.start(undefined, 0, seconds)
  } catch {
    samples.delete(file)
  }
}

export const liquidWarSfx = {
  'liquidwar.count': effect('clock1', 3),
  'liquidwar.go': effect('war'),
  'liquidwar.lost': effect('foghorn'),
  'liquidwar.won': effect('crowd1'),
  'liquidwar.splash': effect('splash1'),
  'liquidwar.join': effect('cuckoo')
}

const any = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!
let playing = ''

/** One water recording runs underneath while the seven tracks follow each other in random order. */
export function createLiquidWarSong() {
  const output = getAudioEngine().getMasterOutput()
  if (!output) return { start() {}, stop() {}, dispose() {} }
  const music = new Audio(), water = new Audio()
  water.loop = true
  const gains = ([[music, LOUD.music], [water, LOUD.water]] as const).map(([element, level]) => {
    const gain = new Tone.Gain(level).connect(output)
    Tone.connect(Tone.getContext().createMediaElementSource(element), gain)
    return gain
  })
  let pause: ReturnType<typeof setTimeout> | undefined
  let over = false
  // Loaded whole, because Safari only streams from servers that can send a part of a file.
  const play = async (element: HTMLAudioElement, file: string) => {
    try {
      const response = await fetch(FILES + file)
      if (!response.ok) return
      const url = URL.createObjectURL(await response.blob())
      URL.revokeObjectURL(element.src)
      element.src = url
      if (!over) await element.play()
    } catch {
      // The battle goes on without music.
    }
  }
  const next = () => {
    playing = any(TRACKS.filter(track => track !== playing))
    void play(music, `music/${playing}.mp3`)
  }
  music.onended = () => {
    pause = setTimeout(next, 1000)
  }
  return {
    start() {
      next()
      void play(water, `water/${any(WATER)}.wav`)
    },
    stop() {
      over = true
      clearTimeout(pause)
      music.pause()
      water.pause()
    },
    dispose() {
      for (const element of [music, water]) URL.revokeObjectURL(element.src)
      for (const gain of gains) gain.dispose()
    }
  }
}
