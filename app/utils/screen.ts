/** Minimal display geometry available from both window.screen and ScreenDetailed. */
export interface ScreenBox {
  availLeft: number
  availTop: number
  availWidth: number
  availHeight: number
  width: number
  height: number
  left?: number
  top?: number
}

/** A display returned by window.getScreenDetails(). */
export interface DetailedScreen extends ScreenBox {
  left: number
  top: number
  isInternal?: boolean
  isPrimary?: boolean
  label?: string
  devicePixelRatio?: number
}

/** Outer bounds of a browser window on the virtual desktop. */
export interface WindowBox {
  x: number
  y: number
  width: number
  height: number
}

const TV_LABEL = /\b(tv|television|airplay|chromecast|roku|projector|bravia)\b/i

/** Copy plain geometry off a browser Screen or ScreenDetailed object. */
export function snapshotScreen(screen: Partial<ScreenBox>): ScreenBox {
  const width = finite(screen.width), height = finite(screen.height)
  const box: ScreenBox = {
    availLeft: finite(screen.availLeft),
    availTop: finite(screen.availTop),
    availWidth: finite(screen.availWidth) || width,
    availHeight: finite(screen.availHeight) || height,
    width,
    height
  }
  if (typeof screen.left === 'number' && Number.isFinite(screen.left)) box.left = screen.left
  if (typeof screen.top === 'number' && Number.isFinite(screen.top)) box.top = screen.top
  return box
}

/** Parse a stored ScreenBox, returning undefined when malformed. */
export function parseScreenBox(raw: unknown): ScreenBox | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const box = snapshotScreen(raw as Partial<ScreenBox>)
  return box.width > 0 && box.height > 0 ? box : undefined
}

/**
 * Whether two screen snapshots describe the same physical display.
 * Allows OS dock/menubar shifts on the same display while separating identical side-by-side displays.
 */
export function sameScreen(a: ScreenBox, b: ScreenBox): boolean {
  if (a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return false
  if (Math.abs(a.width - b.width) > 2 || Math.abs(a.height - b.height) > 2) return false
  if (a.left !== undefined && a.top !== undefined && b.left !== undefined && b.top !== undefined) {
    return Math.abs(a.left - b.left) <= 2 && Math.abs(a.top - b.top) <= 2
  }
  const x0 = Math.max(a.availLeft, b.availLeft), y0 = Math.max(a.availTop, b.availTop)
  const x1 = Math.min(a.availLeft + a.availWidth, b.availLeft + b.availWidth)
  const y1 = Math.min(a.availTop + a.availHeight, b.availTop + b.availHeight)
  const overlap = Math.max(0, x1 - x0) * Math.max(0, y1 - y0)
  const smaller = Math.min(a.availWidth * a.availHeight, b.availWidth * b.availHeight)
  return smaller > 0 && overlap / smaller > 0.5
}

/** Whether a display label unmistakably names a TV, projector or casting target. */
export function isTvLabel(label?: string): boolean {
  return TV_LABEL.test(label ?? '')
}

/**
 * Candidate TV displays ranked best-first.
 * Excludes the laptop's home screen rather than blindly excluding whichever screen this window is currently on,
 * so dragging the window to the TV never makes the laptop look like the TV.
 */
export function tvCandidates<T extends DetailedScreen>(screens: readonly T[], currentScreen?: T, home?: ScreenBox): T[] {
  if (screens.length < 2) return []
  let pool = home ? screens.filter(one => !sameScreen(one, home)) : [...screens]
  if (!home || !pool.length) {
    const base = pool.length ? pool : [...screens]
    const external = base.filter(one => one.isInternal === false)
    const secondary = base.filter(one => one.isPrimary === false)
    if (external.length && base.some(one => one.isInternal === true)) pool = external
    else if (secondary.length && base.some(one => one.isPrimary === true)) pool = secondary
    else if (currentScreen) pool = base.filter(one => one !== currentScreen)
    else pool = base
  }
  return [...pool].sort((a, b) => rank(b, currentScreen) - rank(a, currentScreen))
}

/** Best single display to treat as the TV. */
export function pickTvScreen<T extends DetailedScreen>(screens: readonly T[], currentScreen?: T, home?: ScreenBox): T | undefined {
  return tvCandidates(screens, currentScreen, home)[0]
}

/** When multiple external displays could be the TV and none is uniquely named like a TV, let the player pick. */
export function shouldAskWhichScreen<T extends DetailedScreen>(candidates: readonly T[]): boolean {
  if (candidates.length <= 1) return false
  return candidates.filter(one => isTvLabel(one.label)).length !== 1
}

/** Readable button name for a connected display. */
export function screenLabel(screen: DetailedScreen, index: number): string {
  const name = screen.label?.trim()
  return name || `Screen ${index + 1}`
}

/**
 * Whether this TV window is already sitting on a display other than the laptop.
 * Works both with ScreenDetails (Window Management API) and without permission via screen/window geometry.
 */
export function isOnTvScreen(input: {
  current: ScreenBox
  win?: WindowBox
  home?: ScreenBox
  isExtended?: boolean
  details?: { screens: readonly DetailedScreen[]; currentScreen: DetailedScreen }
}): boolean {
  const { current, win, home, isExtended, details } = input
  if (details) {
    if (details.screens.length < 2) return false
    if (home) return !sameScreen(details.currentScreen, home)
    if (details.screens.some(one => one.isInternal === true) && details.currentScreen.isInternal === false) return true
    if (details.screens.some(one => one.isPrimary === true) && details.currentScreen.isPrimary === false) return true
    return false
  }
  if (isExtended === false) return false
  if (home) {
    if (!sameScreen(current, home)) return true
    if (win && win.width > 0 && win.height > 0) {
      const cx = win.x + win.width / 2, cy = win.y + win.height / 2
      const padX = Math.max(0, home.width - home.availWidth)
      const padY = Math.max(0, home.height - home.availHeight)
      const minX = home.left ?? (home.availLeft - padX)
      const maxX = (home.left ?? home.availLeft) + home.width
      const minY = home.top ?? (home.availTop - padY)
      const maxY = (home.top ?? home.availTop) + home.height
      if (cx < minX || cx > maxX || cy < minY || cy > maxY) return true
    }
    return false
  }
  if (current.width > 0 && current.height > 0) {
    if (current.availLeft < 0 || current.availLeft >= current.width / 2 || current.availTop < 0 || current.availTop >= current.height / 2) {
      return true
    }
  }
  return false
}

function finite(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function rank(screen: DetailedScreen, currentScreen?: DetailedScreen): number {
  let score = 0
  // External displays strongly beat built-in laptop panels.
  if (screen.isInternal === false) score += 1000
  else if (screen.isInternal === true) score -= 1000
  // Secondary displays usually hold the extended TV; primary holds the laptop or main desk monitor.
  if (screen.isPrimary === false) score += 300
  else if (screen.isPrimary === true) score -= 100
  // Explicit TV / AirPlay / Projector labels win over generic desk monitors.
  if (isTvLabel(screen.label)) score += 200
  // If the user already dragged the TV window onto one of several external displays, respect that choice.
  if (currentScreen && screen === currentScreen) score += 50
  // Tie-break gently toward higher pixel area.
  const dpr = screen.devicePixelRatio && screen.devicePixelRatio > 0 ? screen.devicePixelRatio : 1
  const area = (screen.width * dpr) * (screen.height * dpr)
  return score + Math.min(40, area / 1_000_000)
}
