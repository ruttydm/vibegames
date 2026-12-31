/** Health check for the host. */
export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  return 'ok'
})
