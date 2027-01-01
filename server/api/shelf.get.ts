/** Your own page: what you played and what you got. Only for who is logged in. */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const account = await player(getHeader(event, 'cookie'))
  if (!account) throw createError({ statusCode: accounts.open ? 401 : 503 })
  const shelf = await database.ask(sql => shelfOf(sql, account.id))
  if (!shelf) throw createError({ statusCode: 503 })
  return shelf
})
