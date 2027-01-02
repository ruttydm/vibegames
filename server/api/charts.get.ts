/** Stars and plays of every game, from memory. The pages sort with it. */
export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'public, max-age=60')
  void charts.look()
  return charts.board
})
