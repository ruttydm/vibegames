/** Can you rate now? Answered from memory, so it never waits for the database. */
export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  return { open: ratings.open }
})
