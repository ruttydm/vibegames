import { matches } from '../utils/publicGames'

/** One answer for everybody, a moment old at most. */
let answer = '', made = 0

export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  setHeader(event, 'Content-Type', 'application/json')
  const now = Date.now()
  if (!answer || now - made > 500 || now < made) {
    answer = JSON.stringify(matches.board())
    made = now
  }
  return answer
})
