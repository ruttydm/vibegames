import type { GameGuide } from './types'

/**
 * Guides load one game at a time so a game page never ships the text of every other game.
 * Both pages and server routes (Markdown, llms.txt) read from this map.
 */
const LOADERS: Record<string, () => Promise<{ default: GameGuide }>> = {
  snake: () => import('./snake'),
  asteroids: () => import('./asteroids'),
  evosim: () => import('./evosim'),
  antcolony: () => import('./antcolony'),
  liquidwar: () => import('./liquidwar'),
  lunar: () => import('./lunar'),
  waterloo: () => import('./waterloo'),
  mudcrowns: () => import('./mudcrowns'),
  digin: () => import('./digin'),
  overthetop: () => import('./overthetop'),
  onemorerule: () => import('./onemorerule'),
  escargo: () => import('./escargo'),
  mindthestep: () => import('./mindthestep'),
  auralis: () => import('./auralis'),
  pivot: () => import('./pivot'),
  bumpercrop: () => import('./bumpercrop'),
  treadlightly: () => import('./treadlightly'),
  wingit: () => import('./wingit'),
  whatgoesaround: () => import('./whatgoesaround'),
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
