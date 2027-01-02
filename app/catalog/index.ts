import { GAMES } from './games'
import { CATEGORIES, type Game } from './types'

export { CATEGORIES, GAMES }
export type { Category, CategorySlug, Game, Room } from './types'

type Sized = Pick<Game, 'minPlayers' | 'maxPlayers'>

export const gameBySlug = (slug: string | undefined) => GAMES.find(game => game.slug === slug)
export const categoryBySlug = (slug: string) => CATEGORIES.find(category => category.slug === slug)
/** Games with rooms, so the ones a game night can choose from. Midnight Fever has its own kind of room. */
export const nightGames = () => GAMES.filter(game => !game.world)

export const gamePath = ({ slug }: Pick<Game, 'slug'>) => slug === 'party' ? '/party' : `/games/${slug}`
/** Opens a room for friends, or walks straight into a world. */
export const roomPathOf = (game: Game) => game.slug === 'party' ? '/party' : `${gamePath(game)}?${game.world ? 'play=1' : 'create=1'}`
/** The flat picture of the game, 320x180 */
export const artOf = ({ slug }: Pick<Game, 'slug'>) => `/games/${slug}/thumbnail.svg`
/** The same for its card: with room for the name above it and its floor running on below. `scripts/labels.mjs` draws both. */
export const cardOf = ({ slug }: Pick<Game, 'slug'>) => `/games/${slug}/card.svg`
/** What it looks like while it is being played. `scripts/pictures.ts` makes them. */
export const picturesOf = ({ slug }: Pick<Game, 'slug'>) => [1, 2, 3].map(n => `/games/${slug}/play-${n}.webp`)

/** Whoever stops has played it to the end. */
export const endless = (game: Pick<Game, 'minutes'> | undefined) => !!game && !game.minutes
/** Can this many people play it? 5 stands for "five or more". */
export const seats = ({ minPlayers, maxPlayers }: Sized, people: number) => people >= minPlayers && people <= maxPlayers

export const playersOf = ({ minPlayers, maxPlayers, world }: Sized & Pick<Game, 'world'>) =>
  world ? 'Everybody at once' : maxPlayers === 1 ? '1 player' : minPlayers === maxPlayers ? `${maxPlayers} players` : `${minPlayers}–${maxPlayers} players`
const span = ([low, high]: [number, number], unit: string) => `${low === high ? low : `${low}–${high}`} ${unit}`
/** "10–20 min", or in hours when minutes stop helping */
export const timeOf = ({ minutes }: Pick<Game, 'minutes'>) =>
  !minutes ? 'No end' : minutes[0] >= 60 ? span([Math.round(minutes[0] / 60), Math.round(minutes[1] / 60)], 'h') : span(minutes, 'min')
