import { playing } from '../utils/rooms'

/** For the release: may this copy be replaced? Only for who asks the server itself, not through the router. */
export default defineEventHandler((event) => {
  if (getHeader(event, 'x-forwarded-for')) throw createError({ statusCode: 404 })
  const { copy, version } = useRuntimeConfig(event).public
  return { copy, version, playing: playing() }
})
