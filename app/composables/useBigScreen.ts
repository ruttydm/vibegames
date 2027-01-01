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
  const route = useRoute(), evening = useNight()
  /** This is the window that a laptop opened for its TV, also after it went on to the next page. */
  const windowed = useState('windowed', () => false)
  if (route.query.window === '1') windowed.value = true
  onMounted(() => {
    roomy.value = matchMedia('(hover: hover) and (pointer: fine)').matches
  })

  /** Opens the TV's window. Without an opener it runs apart from this page, so neither slows the other down. */
  async function open() {
    // A room that just opened becomes a game night in a moment, and then the TV stays for the whole evening.
    for (let i = 0; i < 15 && evening.opening.value; i++) await new Promise(resolve => setTimeout(resolve, 100))
    const night = evening.night.value, battle = place.value
    const to = night && !night.tv ? `/tv?join=${night.code}` : battle && `/games/${battle.slug}?tv=1&join=${battle.code}`
    if (!to) return
    const wide = Math.min(1100, Math.round(screen.availWidth * 0.7)), high = Math.round(wide * 9 / 16) + 60
    window.open(to + '&window=1', '_blank', `popup,noopener,width=${wide},height=${high}`)
  }
  /** Play the sound here after all. */
  function listen() {
    insist = true
    hush(false)
  }
  /** Fill this screen, or the one you name. The whole document, so it stays that way while the games change. */
  async function fill(other?: Screen) {
    try {
      await document.documentElement.requestFullscreen(other ? { screen: other } as FullscreenOptions : undefined)
    } catch {
      // The browser wants another click for it; the window does go to the other screen.
      if (other) window.moveTo((other as Screen & { availLeft: number }).availLeft, (other as Screen & { availTop: number }).availTop)
    }
  }
  return { place, hushed: readonly(hushed), roomy: readonly(roomy), windowed: readonly(windowed), open, listen, fill }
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
