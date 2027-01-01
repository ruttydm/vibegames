import type { Game } from '~/types/game'

/** A game night: one code for the whole evening, while the games change. */
export interface Guest { id: number; name: string; on: boolean; vote?: string; done: boolean }
export interface NightView {
  code: string
  /** Voting, the winner is on show, or a game is on */
  phase: 'vote' | 'next' | 'play'
  /** Goes up with every new phase */
  serial: number
  guests: Guest[]
  /** A TV is connected */
  tv: boolean
  /** Who opens the game's room: the TV, or the first guest without one */
  maker: number
  game?: string
  /** The code of the game's own room, as soon as it is open */
  room?: string
  /** When this phase ends by itself, on the server's clock; 0 when it waits */
  end: number
  /** What you played tonight, the last one at the end */
  played: string[]
}
export interface NightNews { night: NightView; you: number; ticket: string; now: number }
export const TV_SEAT = -1

/** The fewest people a room of this game needs; computer players fill the rest. */
export const fewest = (slug: string) => ['asteroids', 'evosim', 'party', 'pivot'].includes(slug) ? 2 : 1
/** Why this group can't play it now, or nothing. */
export function misfit({ slug, maxPlayers = 1, sharedScreen }: Pick<Game, 'slug' | 'maxPlayers' | 'sharedScreen'>, people: number, tv: boolean) {
  if ((slug === 'party' || sharedScreen) && !tv) return 'Needs a TV'
  if (sharedScreen) return ''
  if (people > maxPlayers) return `Up to ${maxPlayers} players`
  if (people < fewest(slug)) return `From ${fewest(slug)} players`
  return ''
}
/** So many have to call for the next game: more than half. */
export const enough = (people: number) => Math.floor(people / 2) + 1
