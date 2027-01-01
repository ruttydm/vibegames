import type { Shelf } from '../../../app/utils/finds'

/** What the person in front of this browser collected */
export default defineEventHandler(async (event): Promise<Shelf> => {
  setHeader(event, 'Cache-Control', 'no-store')
  const account = await player(getHeader(event, 'cookie'))
  if (!account) throw createError({ statusCode: accounts.open ? 401 : 503 })
  const shelf = await finds.shelf(account)
  if (!shelf) throw createError({ statusCode: 503 })
  return shelf
})
