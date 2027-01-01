import { expect, test } from 'bun:test'
import { isOnTvScreen, isTvLabel, parseScreenBox, pickTvScreen, sameScreen, screenLabel, shouldAskWhichScreen, snapshotScreen, tvCandidates, type DetailedScreen, type ScreenBox } from '../app/utils/screen'

const macbook: DetailedScreen = {
  left: 0,
  top: 0,
  availLeft: 0,
  availTop: 25,
  availWidth: 1512,
  availHeight: 957,
  width: 1512,
  height: 982,
  isInternal: true,
  isPrimary: true,
  devicePixelRatio: 2,
  label: 'Built-in Retina Display'
}

const tv: DetailedScreen = {
  left: 1512,
  top: 0,
  availLeft: 1512,
  availTop: 0,
  availWidth: 1920,
  availHeight: 1080,
  width: 1920,
  height: 1080,
  isInternal: false,
  isPrimary: false,
  devicePixelRatio: 2,
  label: 'LG TV'
}

const deskMonitor: DetailedScreen = {
  left: -2560,
  top: 0,
  availLeft: -2560,
  availTop: 25,
  availWidth: 2560,
  availHeight: 1415,
  width: 2560,
  height: 1440,
  isInternal: false,
  isPrimary: false,
  devicePixelRatio: 2,
  label: 'DELL U2720Q'
}

test('sameScreen tolerates dock/menubar shifts on one display and separates distinct displays', () => {
  const dockHidden: ScreenBox = { availLeft: 0, availTop: 25, availWidth: 1512, availHeight: 957, width: 1512, height: 982 }
  const dockShown: ScreenBox = { availLeft: 0, availTop: 25, availWidth: 1512, availHeight: 880, width: 1512, height: 982 }
  expect(sameScreen(dockHidden, dockShown)).toBe(true)
  expect(sameScreen(dockHidden, macbook)).toBe(true)
  expect(sameScreen(dockHidden, tv)).toBe(false)

  // Two identical-resolution displays side by side are distinct.
  const left1080: ScreenBox = { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1040, width: 1920, height: 1080 }
  const right1080: ScreenBox = { availLeft: 1920, availTop: 0, availWidth: 1920, availHeight: 1080, width: 1920, height: 1080 }
  expect(sameScreen(left1080, right1080)).toBe(false)

  // Different resolutions never match even if a browser hides availLeft/availTop.
  const spoofedTv: ScreenBox = { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1080, width: 1920, height: 1080 }
  expect(sameScreen(dockHidden, spoofedTv)).toBe(false)
})

test('pickTvScreen picks the TV even after the window has already been dragged onto the TV', () => {
  const home = snapshotScreen({ availLeft: 0, availTop: 25, availWidth: 1512, availHeight: 957, width: 1512, height: 982 })

  // Still on the laptop: picks the TV.
  expect(pickTvScreen([macbook, tv], macbook, home)).toBe(tv)

  // Already dragged onto the TV: still picks the TV, never flips back to the MacBook.
  expect(pickTvScreen([macbook, tv], tv, home)).toBe(tv)

  // Even without a saved home screen, internal display is excluded in favor of external TV.
  expect(pickTvScreen([macbook, tv], tv)).toBe(tv)
  expect(pickTvScreen([macbook, tv], macbook)).toBe(tv)
})

test('pickTvScreen prefers TV/AirPlay labels over generic desk monitors, and flags ambiguous setups', () => {
  const home = snapshotScreen(macbook)

  // MacBook + desk monitor + labeled TV: picks the TV directly without asking.
  const ranked = tvCandidates([macbook, deskMonitor, tv], macbook, home)
  expect(ranked).toEqual([tv, deskMonitor])
  expect(shouldAskWhichScreen(ranked)).toBe(false)

  // Two generic external monitors (neither labeled as a TV): asks the player which screen is the TV.
  const samsung: DetailedScreen = { ...tv, label: 'SAMSUNG' }
  const ambiguous = tvCandidates([macbook, deskMonitor, samsung], macbook, home)
  expect(ambiguous.length).toBe(2)
  expect(shouldAskWhichScreen(ambiguous)).toBe(true)

  // If the user already dragged the window onto one of two generic external displays, it ranks first.
  expect(tvCandidates([macbook, deskMonitor, samsung], samsung, home)[0]).toBe(samsung)

  // Desktop setup (no internal panel): excludes primary/home screen.
  const primaryDesk: DetailedScreen = { ...deskMonitor, left: 0, availLeft: 0, isPrimary: true }
  expect(pickTvScreen([primaryDesk, samsung], primaryDesk)).toBe(samsung)
  expect(pickTvScreen([primaryDesk, samsung], samsung)).toBe(samsung)

  // Laptop playing on an external desk monitor with a TV attached: passing home=currentScreen excludes the desk monitor.
  expect(pickTvScreen([macbook, deskMonitor, samsung], deskMonitor, deskMonitor)).toBe(samsung)
})

test('isOnTvScreen detects dragging the window onto the TV without Window Management permission', () => {
  const home: ScreenBox = { availLeft: 0, availTop: 25, availWidth: 1512, availHeight: 957, width: 1512, height: 982 }

  // Window sitting on the MacBook: not on the TV yet.
  expect(isOnTvScreen({
    current: home,
    win: { x: 180, y: 100, width: 1058, height: 655 },
    home,
    isExtended: true
  })).toBe(false)

  // User dragged the window onto the TV (extended right): immediately detected as on the TV, even when not fullscreen.
  expect(isOnTvScreen({
    current: { availLeft: 1512, availTop: 0, availWidth: 1920, availHeight: 1080, width: 1920, height: 1080 },
    win: { x: 1600, y: 60, width: 1058, height: 655 },
    home,
    isExtended: true
  })).toBe(true)

  // Even if window.screen hasn't updated yet, window center outside home screen detects the move.
  expect(isOnTvScreen({
    current: home,
    win: { x: 1600, y: 80, width: 1058, height: 655 },
    home,
    isExtended: true
  })).toBe(true)

  // Single display (no TV connected): never reports on TV.
  expect(isOnTvScreen({
    current: home,
    win: { x: 100, y: 100, width: 1000, height: 600 },
    home,
    isExtended: false
  })).toBe(false)

  // Without saved home, a negative or far-offset screen origin still identifies an extended display.
  expect(isOnTvScreen({
    current: { availLeft: 1512, availTop: 0, availWidth: 1920, availHeight: 1080, width: 1920, height: 1080 },
    isExtended: true
  })).toBe(true)
  // A primary display with an 80px left dock is NOT mistaken for a TV.
  expect(isOnTvScreen({
    current: { availLeft: 80, availTop: 25, availWidth: 1432, availHeight: 957, width: 1512, height: 982 },
    isExtended: true
  })).toBe(false)
})

test('isOnTvScreen uses ScreenDetails when permission is granted', () => {
  const home = snapshotScreen(macbook)
  expect(isOnTvScreen({ current: macbook, home, details: { screens: [macbook, tv], currentScreen: macbook } })).toBe(false)
  expect(isOnTvScreen({ current: tv, home, details: { screens: [macbook, tv], currentScreen: tv } })).toBe(true)
  expect(isOnTvScreen({ current: tv, details: { screens: [macbook, tv], currentScreen: tv } })).toBe(true)
  expect(isOnTvScreen({ current: macbook, details: { screens: [macbook], currentScreen: macbook } })).toBe(false)
})

test('label and parsing helpers handle edge cases cleanly', () => {
  expect(isTvLabel('Living Room Apple TV')).toBe(true)
  expect(isTvLabel('AirPlay Display')).toBe(true)
  expect(isTvLabel('DELL U2720Q')).toBe(false)
  expect(screenLabel(tv, 0)).toBe('LG TV')
  expect(screenLabel({ ...tv, label: '   ' }, 1)).toBe('Screen 2')
  expect(parseScreenBox(null)).toBeUndefined()
  expect(parseScreenBox({ width: 0, height: 0 })).toBeUndefined()
  expect(parseScreenBox({ width: 1920, height: 1080, availLeft: 1512, availTop: 0 })).toEqual({
    availLeft: 1512,
    availTop: 0,
    availWidth: 1920,
    availHeight: 1080,
    width: 1920,
    height: 1080
  })
})
