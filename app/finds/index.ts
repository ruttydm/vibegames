/** All pictures and their finds. It holds every drawing, so load it only on the server or where somebody looks at pictures. */
import { dress, type Baked } from './dress'
import type { Picture } from './ink'
import anthillBaked from './baked/anthill.json'
import garageBaked from './baked/garage.json'
import ordersBaked from './baked/orders.json'
import plotBaked from './baked/plot.json'
import shallowBaked from './baked/shallow.json'
import spudBaked from './baked/spud.json'
import tideBaked from './baked/tide.json'
import trenchBaked from './baked/trench.json'
import { anthill } from './anthill'
import { block } from './block'
import { chimney } from './chimney'
import { drawer } from './drawer'
import { exam } from './exam'
import { garage } from './garage'
import { garden } from './garden'
import { luggage } from './luggage'
import { market } from './market'
import { orbit } from './orbit'
import { orders } from './orders'
import { plot } from './plot'
import { room } from './room'
import { saturday } from './saturday'
import { shallow } from './shallow'
import { ship } from './ship'
import { spud } from './spud'
import { tent } from './tent'
import { tide } from './tide'
import { trench } from './trench'

export type { Find, Picture } from './ink'
export * from './paint'
/** As they are drawn, before a look */
export const DRAWN: Picture[] = [drawer, trench, ship, garden, orbit, room, block, market, spud, tent, orders, tide, anthill, shallow, garage, exam, saturday, plot, luggage, chimney]
const BAKED: Record<string, Baked | undefined> = { trench: trenchBaked, spud: spudBaked, orders: ordersBaked, tide: tideBaked, anthill: anthillBaked, shallow: shallowBaked, garage: garageBaked, plot: plotBaked }
export const PICTURES = DRAWN.map(picture => BAKED[picture.id] ? dress(picture, BAKED[picture.id]!) : picture)
export const pictureOf = (game: string) => PICTURES.find(({ games }) => games.includes(game))
