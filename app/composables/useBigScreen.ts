import { getAudioEngine } from '~/audio/engine'
import { isOnTvScreen, parseScreenBox, pickTvScreen, snapshotScreen, tvCandidates, type DetailedScreen, type ScreenBox } from '~/utils/screen'

/** The room on this screen, while others can still add a TV to it. */
interface Place { slug: string; code: string; screens: number; tv: boolean }
interface ScreenDetailsLike extends EventTarget {
  screens: DetailedScreen[]
  currentScreen: DetailedScreen
}
type WideWindow = Window & { getScreenDetails?: () => Promise<ScreenDetailsLike> }

const HOME_KEY = 'vibegames.tv.home'

const place = shallowRef<Place>()
/** A TV window of this browser plays the sound, so this one keeps quiet. */
const hushed = ref(false)
/** Only a screen with a mouse has room for a second window. */
const roomy = ref(false)
/** Whether placement has been measured on the client yet (avoids SSR/initial flash). */
const checked = ref(false)
/** Whether the window fills its screen via DOM or browser full screen. */
const filling = ref(false)
/** Whether the TV window is already sitting on a screen other than the laptop. */
const onTv = ref(false)
/** The player hid the TV guide for this window. */
const dismissed = ref(false)
/** Whether the browser reports more than one connected display. */
const extended = ref<boolean>()
/** Connected displays when Window Management permission has been granted. */
const screens = shallowRef<DetailedScreen[]>([])
const currentScreen = shallowRef<DetailedScreen>()
const home = shallowRef<ScreenBox>()

let insist = false
let mounted = 0
let details: ScreenDetailsLike | undefined
let lastTarget: DetailedScreen | undefined
let probing = false
let displayMode: MediaQueryList | undefined
let drift: ReturnType<typeof setInterval> | undefined

function readHome(): ScreenBox | undefined {
  for (const store of ['sessionStorage', 'localStorage'] as const) {
    try {
      const parsed = parseScreenBox(JSON.parse(window[store].getItem(HOME_KEY) ?? 'null'))
      if (parsed) return parsed
    } catch {
      // Storage may be unavailable.
    }
  }
  return undefined
}

function writeHome(box: ScreenBox, store: 'sessionStorage' | 'localStorage') {
  try {
    window[store].setItem(HOME_KEY, JSON.stringify(box))
  } catch {
    // Storage may be unavailable.
  }
}

function saveHome() {
  if (!import.meta.client) return
  const current = details?.currentScreen ? snapshotScreen(details.currentScreen) : snapshotScreen(screen as Screen & Partial<ScreenBox>)
  writeHome(current, 'localStorage')
}

function syncDetails() {
  screens.value = details ? [...details.screens] : []
  currentScreen.value = details?.currentScreen
  checkPlacement()
}

function attachDetails(found: ScreenDetailsLike) {
  if (details === found) return
  detachDetails()
  details = found
  details.addEventListener?.('screenschange', syncDetails)
  details.addEventListener?.('currentscreenchange', syncDetails)
  syncDetails()
}

function detachDetails() {
  if (!details) return
  details.removeEventListener?.('screenschange', syncDetails)
  details.removeEventListener?.('currentscreenchange', syncDetails)
  details = undefined
}

async function probeDetails() {
  if (probing || details || !import.meta.client || !('getScreenDetails' in window)) return
  probing = true
  try {
    // Only read screen details automatically if permission was already granted; never prompt unasked.
    const status = await navigator.permissions?.query?.({ name: 'window-management' as PermissionName }).catch(() => undefined)
    if (status?.state === 'granted') {
      const found = await (window as WideWindow).getScreenDetails!()
      if (mounted > 0) attachDetails(found)
    }
  } catch {
    // Browser does not support querying window-management permission.
  } finally {
    probing = false
  }
}

function checkPlacement() {
  if (!import.meta.client) return
  const ext = (screen as Screen & { isExtended?: boolean }).isExtended
  extended.value = details ? details.screens.length > 1 : ext
  filling.value = !!document.fullscreenElement || !!displayMode?.matches
  onTv.value = isOnTvScreen({
    current: snapshotScreen(screen as Screen & Partial<ScreenBox>),
    win: { x: window.screenX, y: window.screenY, width: window.outerWidth, height: window.outerHeight },
    home: home.value,
    isExtended: ext,
    details: details ? { screens: details.screens, currentScreen: details.currentScreen } : undefined
  })
  checked.value = true
}

function placeOn(target: ScreenBox) {
  try {
    window.moveTo(target.availLeft, target.availTop)
    window.resizeTo(target.availWidth, target.availHeight)
  } catch {
    // Multi-tab windows ignore move/resize; requestFullscreen still moves the view.
  }
}

function onFullscreenChange() {
  const wasFull = filling.value
  checkPlacement()
  // On macOS some browsers exit DOM fullscreen when the laptop window is clicked and may restore old bounds.
  // Keep the TV popup placed on the screen it was sent to instead of snapping back to the laptop.
  if (wasFull && !document.fullscreenElement && lastTarget && !onTv.value) {
    placeOn(lastTarget)
    checkPlacement()
    setTimeout(checkPlacement, 150)
  }
}

/** A laptop to play on and a TV to watch: the same room in a window of its own. */
export function useBigScreen() {
  const route = useRoute(), evening = useNight()
  /** This is the window that a laptop opened for its TV, also after it went on to the next page. */
  const windowed = useState('windowed', () => false)
  if (route.query.window === '1') windowed.value = true

  /** Whether the TV setup banner should be shown in this window. */
  const guide = computed(() => checked.value && windowed.value && !dismissed.value && !filling.value && !onTv.value)
  /** Candidate TV displays when screen details have been loaded. */
  const candidates = computed(() => tvCandidates(screens.value, currentScreen.value, home.value))

  let stopDrift: (() => void) | undefined

  onMounted(() => {
    roomy.value = matchMedia('(hover: hover) and (pointer: fine)').matches
    if (windowed.value && !home.value) {
      const remembered = readHome()
      if (remembered) {
        home.value = remembered
        writeHome(remembered, 'sessionStorage')
        if (mounted > 0) checkPlacement()
      }
    }
    if (mounted++ === 0) {
      displayMode = matchMedia('(display-mode: fullscreen)')
      displayMode.addEventListener?.('change', checkPlacement)
      document.addEventListener('fullscreenchange', onFullscreenChange)
      window.addEventListener('resize', checkPlacement)
      window.addEventListener('focus', checkPlacement)
      window.addEventListener('blur', checkPlacement)
      ;(screen as unknown as EventTarget).addEventListener?.('change', checkPlacement)
      checkPlacement()
      void probeDetails()
    }
    // Browsers don't emit a window-move event; only poll gently while the setup guide is actually visible.
    stopDrift = watch(guide, (visible) => {
      if (visible && !drift) drift = setInterval(checkPlacement, 750)
      else if (!visible && drift) {
        clearInterval(drift)
        drift = undefined
      }
    }, { immediate: true })
  })

  onBeforeUnmount(() => {
    stopDrift?.()
    if (--mounted === 0) {
      if (drift) {
        clearInterval(drift)
        drift = undefined
      }
      displayMode?.removeEventListener?.('change', checkPlacement)
      displayMode = undefined
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      window.removeEventListener('resize', checkPlacement)
      window.removeEventListener('focus', checkPlacement)
      window.removeEventListener('blur', checkPlacement)
      ;(screen as unknown as EventTarget).removeEventListener?.('change', checkPlacement)
      detachDetails()
    }
  })

  /** Opens the TV's window. Without an opener it runs apart from this page, so neither slows the other down. */
  async function open() {
    saveHome()
    // A room that just opened becomes a game night in a moment, and then the TV stays for the whole evening.
    for (let i = 0; i < 15 && evening.opening.value; i++) await new Promise(resolve => setTimeout(resolve, 100))
    const night = evening.night.value, battle = place.value
    const to = night && !night.tv ? `/tv?join=${night.code}` : battle && `/games/${battle.slug}?tv=1&join=${battle.code}`
    if (!to) return
    const target = details ? pickTvScreen(details.screens, details.currentScreen, details.currentScreen) : undefined
    const features = target
      ? `popup,noopener,left=${target.availLeft},top=${target.availTop},width=${target.availWidth},height=${target.availHeight}`
      : (() => {
          const wide = Math.min(1100, Math.round(screen.availWidth * 0.7)), high = Math.round(wide * 9 / 16) + 60
          return `popup,noopener,width=${wide},height=${high}`
        })()
    window.open(to + '&window=1', '_blank', features)
  }

  /** Ask the browser for all connected displays (prompts once if needed). */
  async function requestScreens(): Promise<DetailedScreen[] | undefined> {
    if (!import.meta.client || !('getScreenDetails' in window)) return undefined
    const found = details ?? await (window as WideWindow).getScreenDetails!()
    attachDetails(found)
    return tvCandidates(found.screens, found.currentScreen, home.value)
  }

  /** Play the sound here after all. */
  function listen() {
    insist = true
    hush(false)
  }

  /** Hide the TV setup guide for this window. */
  function dismiss() {
    dismissed.value = true
  }

  /** Fill this screen, or the one you name. The whole document, so it stays that way while the games change. */
  async function fill(other?: DetailedScreen) {
    if (other) {
      lastTarget = other
      placeOn(other)
    }
    try {
      await document.documentElement.requestFullscreen(other ? { screen: other } as FullscreenOptions : undefined)
    } catch {
      // Fullscreen may require another click (e.g. after a permission prompt); the window is already placed on the TV.
      if (other) placeOn(other)
    }
    checkPlacement()
    if (other) setTimeout(checkPlacement, 150)
  }

  return {
    place,
    hushed: readonly(hushed),
    roomy: readonly(roomy),
    windowed: readonly(windowed),
    guide,
    extended: readonly(extended),
    candidates,
    open,
    requestScreens,
    listen,
    dismiss,
    fill
  }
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
