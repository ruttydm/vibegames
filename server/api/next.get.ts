import type { NextBattle } from '../../app/games/battle'
import { matches } from '../utils/publicGames'

/** The next public match that hasn't begun. */
export default defineEventHandler((event): NextBattle => {
  setHeader(event, 'Cache-Control', 'no-store')
  const { game, title, name, about, people, starts } = matches.board().matches.find(({ starts }) => starts !== null)!
  return { game, title, name, about, people, starts }
})
