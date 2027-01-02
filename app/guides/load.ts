import type { GameGuide } from './types'

/**
 * Guides load one game at a time so a game page never ships the text of every other game.
 * Both pages and server routes (Markdown, llms.txt) read from this map.
 */
const LOADERS: Record<string, () => Promise<{ default: GameGuide }>> = {
  snake: () => import('./snake'),
  notmymess: () => import('./notmymess'),
  promptwars: () => import('./promptwars')
}

export const GUIDE_SLUGS = Object.keys(LOADERS)
export const hasGuide = (slug: string) => slug in LOADERS

export async function loadGuide(slug: string): Promise<GameGuide | undefined> {
  const load = LOADERS[slug]
  if (!load) return undefined
  return (await load()).default
}
