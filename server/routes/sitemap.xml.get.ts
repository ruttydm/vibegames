import { GAMES } from '../../app/catalog'
import { renderSitemapXml } from '../../app/guides/render'

/** XML sitemap built straight from the game catalog. */
export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  return renderSitemapXml(GAMES)
})
