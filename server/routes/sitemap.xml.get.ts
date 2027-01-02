import { useGames } from '../../app/composables/useGames'
import { renderSitemapXml } from '../../app/guides/render'

/** XML sitemap built straight from the game catalog. */
export default defineEventHandler((event) => {
  const { getAllGames, getAllCategories } = useGames()
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  return renderSitemapXml(getAllGames(), getAllCategories())
})
