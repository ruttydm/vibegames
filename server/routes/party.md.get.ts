import { useGames } from '../../app/composables/useGames'
import { loadGuide } from '../../app/guides/load'
import { renderGameMarkdown } from '../../app/guides/render'

/** Plain Markdown version of Midnight Fever (/party). */
export default defineEventHandler(async (event) => {
  const { getGameBySlug, getAllCategories } = useGames()
  const game = getGameBySlug('party')
  if (!game) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
  const guide = await loadGuide('party')
  setHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  return renderGameMarkdown(game, guide, getAllCategories(), false)
})
