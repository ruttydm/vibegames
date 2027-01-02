/** Which copy of the site is for new visitors. A page of an older one asks before it starts a new game. */
export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const { copy, version } = useRuntimeConfig(event).public
  // `world`: this version has Auralis, so its people can come here. After a rollback the newest copy may be one without.
  return { copy, version, world: 'auralis' }
})
