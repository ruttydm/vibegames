import { dress, type Baked } from './dress'
import type { Picture } from './ink'

const baked = async (drawn: Promise<Picture>, look: Promise<{ default: Baked }>) => dress(await drawn, (await look).default)
/** One picture at a time, for a browser: all drawings together are far too much to send for one of them. */
const FILES: Record<string, () => Promise<Picture>> = {
  drawer: () => import('./drawer').then(file => file.drawer),
  trench: () => baked(import('./trench').then(file => file.trench), import('./baked/trench.json')),
  ship: () => import('./ship').then(file => file.ship),
  garden: () => import('./garden').then(file => file.garden),
  orbit: () => import('./orbit').then(file => file.orbit),
  room: () => import('./room').then(file => file.room),
  chimney: () => import('./chimney').then(file => file.chimney),
  block: () => import('./block').then(file => file.block),
  market: () => import('./market').then(file => file.market),
  spud: () => baked(import('./spud').then(file => file.spud), import('./baked/spud.json')),
  tent: () => import('./tent').then(file => file.tent),
  orders: () => baked(import('./orders').then(file => file.orders), import('./baked/orders.json')),
  tide: () => baked(import('./tide').then(file => file.tide), import('./baked/tide.json')),
  anthill: () => baked(import('./anthill').then(file => file.anthill), import('./baked/anthill.json')),
  shallow: () => baked(import('./shallow').then(file => file.shallow), import('./baked/shallow.json')),
  garage: () => baked(import('./garage').then(file => file.garage), import('./baked/garage.json')),
  cupboard: () => baked(import('./cupboard').then(file => file.cupboard), import('./baked/cupboard.json')),
  exam: () => import('./exam').then(file => file.exam),
  luggage: () => import('./luggage').then(file => file.luggage),
  saturday: () => import('./saturday').then(file => file.saturday),
  plot: () => baked(import('./plot').then(file => file.plot), import('./baked/plot.json'))
}
export const loadPicture = async (id: string) => FILES[id]?.()
