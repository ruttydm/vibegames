import { Colony, SIZE } from './engine'
export const key = 'vibegames.antcolony.v1'
export function pack(g: Colony, time = Date.now()) {
  return JSON.stringify({
    version: 1,
    time,
    state: { ...g, index: undefined, trails: Array.from(g.trails), explored: Array.from(g.explored) }
  })
}
export function unpack(raw: string, now = Date.now()) {
  const { version, time, state: s } = JSON.parse(raw)
  if (
    version !== 1 ||
    !Number.isFinite(time) ||
    s.explored.length !== SIZE ||
    s.trails.length !== SIZE ||
    !Array.isArray(s.ants) ||
    s.ants.length > 5000 ||
    !Array.isArray(s.food) ||
    !Array.isArray(s.stock)
  )
    throw Error('Invalid save')
  const g = Object.assign(new Colony(), s) as Colony
  g.trails = new Float32Array(s.trails)
  g.explored = new Uint8Array(s.explored)
  g.reindex()
  const seconds = Math.min(7200, Math.max(0, Math.floor((now - time) / 1000)))
  if (g.speed && g.hp && seconds >= 60) {
    const gain = Math.min(
      g.stores - g.stock[0],
      Math.floor(seconds * Math.min(g.income / 120, g.ants.length / 20))
    )
    g.credit(0, gain)
    g.say('While away · +' + gain + ' sugar')
  }
  return g
}
