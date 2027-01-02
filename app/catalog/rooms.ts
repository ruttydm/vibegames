import { GAMES } from './games'
import type { Game } from './types'

const shape = ({ prefix, code }: NonNullable<Game['room']>) => code ?? new RegExp(`^${prefix}-[A-Z0-9]{4}$`)
/** What a code of this game looks like */
export const exampleOf = ({ room }: Pick<Game, 'room'>) => room && (room.example ?? `${room.prefix}-7Q2B`)

/** Every game has its own code shape, so one field can open any room. */
export function roomPath(input: string): string | null {
  const code = input.trim().toUpperCase()
  if (/^PLAY-[A-Z0-9]{4}$/.test(code)) return `/night/${code}`
  const game = GAMES.find(({ room }) => room && shape(room).test(code))
  if (game) return `/games/${game.slug}?join=${code}`
  const party = code.match(/^(?:PRTY-)?([A-Z0-9]{4})$/)
  return party ? `/party/${party[1]}/play` : null
}
