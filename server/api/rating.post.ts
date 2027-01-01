/** Stars from one player. The address is only used to count, in memory, and is never kept. */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  // JSON only, so another website can't send ratings from its visitors.
  if (!/^application\/json\b/i.test(getHeader(event, 'content-type') ?? '')) throw createError({ statusCode: 415 })
  const size = Number(getHeader(event, 'content-length'))
  if (!(size > 0 && size <= 4096)) throw createError({ statusCode: 413 })
  if (!ratingLimit.allow(addressKey(getRequestIP(event, { xForwardedFor: true })))) throw createError({ statusCode: 429 })
  let data: unknown
  try {
    data = JSON.parse(await readRawBody(event) ?? '')
  } catch {
    // Not JSON after all.
  }
  const rating = readRating(data)
  if (!rating) throw createError({ statusCode: 400 })
  if (!await ratings.save(rating)) throw createError({ statusCode: 503 })
  return { saved: true }
})
