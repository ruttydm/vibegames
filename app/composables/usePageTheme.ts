import type { Game } from '~/types/game'

const grounds = {
  drawer: ['#a5cdea', 'ink'],
  sulphur: ['#ffcf21', 'ink'],
  match: ['#d92b1e', 'paper'],
  tray: ['#6ba3cf', 'ink']
} as const

/** Paints the whole page, header included, in one flat ground. */
export function usePageTheme(theme: keyof typeof grounds | Pick<Game, 'ground' | 'on'>) {
  const [ground, on] = typeof theme === 'string' ? grounds[theme] : [theme.ground, theme.on]
  useHead({
    bodyAttrs: { 'data-on': on, 'style': `--ground:${ground}` },
    meta: [{ name: 'theme-color', content: ground }]
  })
}
