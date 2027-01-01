import type { Picture } from './ink'

/** One picture at a time, for a browser: all drawings together are far too much to send for one of them. */
const FILES: Record<string, () => Promise<Picture>> = {
  drawer: () => import('./drawer').then(file => file.drawer),
  trench: () => import('./trench').then(file => file.trench),
  ship: () => import('./ship').then(file => file.ship),
  garden: () => import('./garden').then(file => file.garden),
  orbit: () => import('./orbit').then(file => file.orbit),
  room: () => import('./room').then(file => file.room),
  block: () => import('./block').then(file => file.block),
  market: () => import('./market').then(file => file.market),
  spud: () => import('./spud').then(file => file.spud),
  saturday: () => import('./saturday').then(file => file.saturday)
}
export const loadPicture = async (id: string) => FILES[id]?.()
