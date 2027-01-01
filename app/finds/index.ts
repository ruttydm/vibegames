/** All pictures and their finds. It holds every drawing, so load it only on the server or where somebody looks at pictures. */
import { INK, type Find, type Picture } from './ink'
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
export const PICTURES: Picture[] = [drawer, trench, ship, garden, orbit, room, block, market, spud, saturday]
export const pictureOf = (game: string) => PICTURES.find(({ games }) => games.includes(game))


export type Rarity = 'common' | 'uncommon' | 'rare'
/** A picture starts with its six common finds, then four uncommon ones and two rare ones. */
export const rarity = (place: number): Rarity => place < 6 ? 'common' : place < 10 ? 'uncommon' : 'rare'

/** The same drawing in one ink, so a missing find leaves its own shape */
export const hole = (art: string, ink: string = INK) => art.replace(/(fill|stroke)="#[0-9a-f]+"/g, `$1="${ink}"`)
export const findSvg = ({ art }: Find) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120">${art}</svg>`

/** What goes inside the svg of a picture, 960 by 600: these finds in their places, and a hole for each of the others. */
export function paint({ back, finds, hole: [ink, strong] }: Picture, have: (id: string) => boolean) {
  const all = finds.every(({ id }) => have(id))
  return back + finds.map(({ id, art, at: [x, y, size, turn = 0], move }) => {
    const on = have(id), inside = on ? art : hole(art, ink)
    return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"${on ? ` data-find="${id}"` : ` opacity="${strong}"`}>${all && move ? `<g class="mv-on mv-${move}" style="transform-origin:0 45px">${inside}</g>` : inside}</g>`
  }).join('')
}
