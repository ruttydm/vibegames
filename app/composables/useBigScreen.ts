import { getAudioEngine } from '~/audio/engine'

/** The room on this screen, while others can still add a TV to it. */
interface Place { slug: string; code: string; screens: number; tv: boolean }

const place = shallowRef<Place>()
/** A TV window of this browser plays the sound, so this one keeps quiet. */
const hushed = ref(false)
/** Only a screen with a mouse has room for a second window. */
const roomy = ref(false)
let insist = false

/** A laptop to play on and a TV to watch: the same room in a window of its own. */
export function useBigScreen() {
  /** Opens the TV's window. Without an opener it runs apart from this page, so neither slows the other down. */
  function open() {
    if (!place.value) return
    const { slug, code } = place.value, wide = Math.min(1100, Math.round(screen.availWidth * 0.7)), high = Math.round(wide * 9 / 16) + 60
    window.open(`/games/${slug}?tv=1&join=${code}&window=1`, '_blank', `popup,noopener,width=${wide},height=${high}`)
  }
  /** Play the sound here after all. */
  function listen() {
    insist = true
    hush(false)
  }
  return { place, hushed: readonly(hushed), roomy: readonly(roomy), open, listen }
}

function hush(quiet: boolean) {
  hushed.value = quiet
  getAudioEngine().hush(quiet)
}

interface Word { code: string; loud: boolean }
/** Keeps the windows of one browser from playing the same sound twice. Call it once, on the stage. */
export function useOneSound() {
  let channel: BroadcastChannel | undefined, heard = 0
  let timer: ReturnType<typeof setInterval> | undefined
  const say = (loud: boolean) => place.value?.tv && channel?.postMessage({ code: place.value.code, loud } satisfies Word)
  const bye = () => void say(false)

  onMounted(() => {
    roomy.value = matchMedia('(hover: hover) and (pointer: fine)').matches
    if (!('BroadcastChannel' in window)) return
    channel = new BroadcastChannel('vibegames.tv')
    channel.onmessage = ({ data }: MessageEvent<Word>) => {
      if (!place.value || place.value.tv || data.code !== place.value.code) return
      heard = data.loud ? performance.now() : 0
      if (!data.loud) insist = false
      if (!insist && hushed.value !== data.loud) hush(data.loud)
    }
    timer = setInterval(() => {
      // Sound that the browser still holds back doesn't count: then the laptop keeps playing it.
      if (place.value?.tv) say(getAudioEngine().sounding())
      else if (hushed.value && performance.now() - heard > 5000) hush(false)
    }, 1000)
    window.addEventListener('pagehide', bye)
  })
  onBeforeUnmount(() => {
    bye()
    clearInterval(timer)
    channel?.close()
    window.removeEventListener('pagehide', bye)
    insist = false
    hush(false)
  })
}
