/** Which copy of the site is for new visitors. A page of an older one asks before it starts a new game. */
export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const { copy, version } = useRuntimeConfig(event).public
  return { copy, version }
})
