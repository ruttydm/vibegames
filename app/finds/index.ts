/** All pictures and their finds. It holds every drawing, so load it only on the server or where somebody looks at pictures. */
import type { Picture } from './ink'
import { block } from './block'
import { drawer } from './drawer'
import { garden } from './garden'
import { market } from './market'
import { orbit } from './orbit'
import { room } from './room'
import { saturday } from './saturday'
import { ship } from './ship'
import { spud } from './spud'
import { trench } from './trench'

export type { Find, Picture } from './ink'
export * from './paint'
export const PICTURES: Picture[] = [drawer, trench, ship, garden, orbit, room, block, market, spud, saturday]
export const pictureOf = (game: string) => PICTURES.find(({ games }) => games.includes(game))
