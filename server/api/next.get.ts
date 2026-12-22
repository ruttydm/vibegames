import { nextMatch } from '../routes/liquidroom'

export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  return nextMatch()
})
