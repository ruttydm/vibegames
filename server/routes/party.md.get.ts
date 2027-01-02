import { gameBySlug } from '../../app/catalog'
import { loadGuide } from '../../app/guides/load'
import { renderGameMarkdown } from '../../app/guides/render'
import { charts } from '../utils/charts'

/** Plain Markdown version of Midnight Fever (/party). */
export default defineEventHandler(async (event) => {
  const game = gameBySlug('party')
  if (!game) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
  const guide = await loadGuide('party')
  void charts.look()
  setHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  return renderGameMarkdown(game, guide, false, charts.board.games.party)
})
