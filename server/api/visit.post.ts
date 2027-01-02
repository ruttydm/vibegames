/** Somebody has played a game for half a minute. We count it and keep nothing about them; the address only counts, in memory. */
export default defineEventHandler(async (event) => {
  const visit = readVisit(await posted(event))
  if (!visit) throw createError({ statusCode: 400 })
  if (!visitLimit.allow(sender(event))) throw createError({ statusCode: 429 })
  if (!await charts.count(visit)) throw createError({ statusCode: 503 })
  return { counted: true }
})
