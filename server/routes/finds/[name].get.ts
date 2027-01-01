import { findSvg } from '../../../app/finds'

/** One find as a picture: in a list, in a box, or as a stamp beside a name */
export default defineEventHandler((event) => {
  const found = findById(getRouterParam(event, 'name')?.match(/^([a-z]+)\.svg$/)?.[1])
  if (!found) throw createError({ statusCode: 404 })
  setHeader(event, 'Content-Type', 'image/svg+xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=604800')
  return findSvg(found.find)
})
