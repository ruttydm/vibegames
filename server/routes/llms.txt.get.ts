import { GAMES } from '../../app/catalog'
import { loadGuide } from '../../app/guides/load'
import { renderLlmsTxt } from '../../app/guides/render'
import { PUBLIC_GAMES } from '../utils/publicGames'

/** Plain-text index of every game, its Markdown guide, room links and Prompt Wars agent endpoints. */
export default defineEventHandler(async (event) => {
  const entries = await Promise.all(GAMES.map(async game => [game.slug, await loadGuide(game.slug)] as const))
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  return renderLlmsTxt(GAMES, Object.fromEntries(entries), new Set(Object.keys(PUBLIC_GAMES)))
})
