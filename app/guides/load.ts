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
  deepfurrow: () => import('./deepfurrow'),
  digin: () => import('./digin'),
  overthetop: () => import('./overthetop'),
  auralis: () => import('./auralis'),
  wingit: () => import('./wingit'),
  whatgoesaround: () => import('./whatgoesaround'),
  promptwars: () => import('./promptwars'),
  auldlangsea: () => import('./auldlangsea'),
  brightspark: () => import('./brightspark'),
  gutfeeling: () => import('./gutfeeling'),
  whereonearth: () => import('./whereonearth'),
  onemorerule: () => import('./onemorerule'),
  bumpercrop: () => import('./bumpercrop'),
  mindthestep: () => import('./mindthestep'),
  escargo: () => import('./escargo'),
  pivot: () => import('./pivot'),
  peelout: () => import('./peelout'),
  poker: () => import('./poker'),
  notmymess: () => import('./notmymess'),
  treadlightly: () => import('./treadlightly'),
  heavystarch: () => import('./heavystarch'),
  suepeople: () => import('./suepeople'),
  party: () => import('./party')
}

export const GUIDE_SLUGS = Object.keys(LOADERS)
export const hasGuide = (slug: string) => slug in LOADERS

export async function loadGuide(slug: string): Promise<GameGuide | undefined> {
  const load = LOADERS[slug]
  if (!load) return undefined
  return (await load()).default
}
