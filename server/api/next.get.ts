import { nextBattle } from '../routes/battle'

export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  return nextBattle()
})
