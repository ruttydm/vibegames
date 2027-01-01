/** Stars from one player. The address is only used to count, in memory, and is never kept. */
export default defineEventHandler(async (event) => {
  const data = await posted(event)
  if (!ratingLimit.allow(sender(event))) throw createError({ statusCode: 429 })
  const rating = readRating(data)
  if (!rating) throw createError({ statusCode: 400 })
  if (!await ratings.save(rating)) throw createError({ statusCode: 503 })
  return { saved: true }
})
