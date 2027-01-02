import { gameBySlug } from '../../app/catalog'
import { loadGuide } from '../../app/guides/load'
import { renderGameMarkdown } from '../../app/guides/render'
import { charts } from '../utils/charts'
import { PUBLIC_GAMES } from '../utils/publicGames'

/**
 * Plain Markdown version of any game page at /games/<slug>.md.
 * Handled in middleware so it never collides with the Nuxt /games/[slug] page route.
 */
export default defineEventHandler(async (event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return
  const pathname = getRequestURL(event).pathname
  const match = pathname.match(/^\/games\/([a-z0-9-]+)\.md$/)
  if (!match) return
  const slug = match[1]!
  if (slug === 'party') return sendRedirect(event, '/party.md', 301)
  const game = gameBySlug(slug)
  if (!game) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
  const guide = await loadGuide(slug)
  void charts.look()
  setHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  return renderGameMarkdown(game, guide, slug in PUBLIC_GAMES, charts.board.games[slug])
})
