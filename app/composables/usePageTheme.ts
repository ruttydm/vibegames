import type { Game } from '~/types/game'

/** By day, the words on it, and with the lights off */
const grounds = {
  drawer: ['#a5cdea', 'ink', '#142132'],
  sulphur: ['#ffcf21', 'ink', '#2e230c'],
  match: ['#d92b1e', 'paper', '#36140f'],
  tray: ['#6ba3cf', 'ink', '#142132']
} as const

/** The same ground with the lights off: its own hue, so dark that paper-white words read on any of them. */
export function atNight(ground: string) {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(ground.slice(at, at + 2), 16) / 255) as [number, number, number]
  const top = Math.max(r, g, b), colour = top - Math.min(r, g, b), light = 0.125
  let turn = !colour ? 0 : top === r ? (g - b) / colour : top === g ? (b - r) / colour + 2 : (r - g) / colour + 4
  // So dark, yellow looks green and sky blue looks like a pond.
  if (turn > 0.5 && turn < 1.1) turn -= 0.15
  else if (turn > 3 && turn < 3.7) turn += 0.2
  const spread = light * Math.min(0.55, 0.12 + colour * 0.9)
  return '#' + [0, 4, 2].map((n) => {
    const k = (turn + n + 6) % 6
    return Math.round((light + spread * Math.max(-1, Math.min(1, Math.abs(k - 3) - 1, 1))) * 255).toString(16).padStart(2, '0')
  }).join('')
}

/** Paints the whole page, header included, in one flat ground. Main.css takes the dark one when the system is dark. */
export function usePageTheme(theme: keyof typeof grounds | Pick<Game, 'ground' | 'on'>) {
  const [ground, on, night] = typeof theme === 'string' ? grounds[theme] : [theme.ground, theme.on, atNight(theme.ground)]
  useHead({
    bodyAttrs: { 'data-on': on, 'style': `--day:${ground};--night:${night}` },
    meta: [
      { name: 'theme-color', content: ground, media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: night, media: '(prefers-color-scheme: dark)' }
    ]
  })
}
