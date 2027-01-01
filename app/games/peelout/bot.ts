import { WARN, WIDE, shows } from './cook'
import { FRIEND, MOVE, R, type Peel } from './engine'
import { GRAB, JUMP, ROLL } from './keys'
import { aim, clamp, DIRS, gap } from './maths'
import type { Place } from './rooms'
import { push, touch, topAt } from './solids'

/** Where a spot is now: some of them move. */
export function placeOf(p: Peel, at: Place | string): Place {
  if (typeof at !== 'string') return at
  const spot = p.room.spots[at] ?? at
  if (typeof spot !== 'string') return spot
  const o = p.mover(spot)
  return [o.x, o.hi, o.z]
}
const far = (x: number, y: number, z: number, [u, v, w]: Place) => gap(x, z, u, w) + Math.abs(y - v) * 3
/** The spots to walk by, from where you stand to where you want to be. */
export function route(p: Peel, x: number, y: number, z: number, to: Place | string, flying = false): Place[] {
  const { spots, ways } = p.room, names = Object.keys(spots).filter(name => typeof spots[name] !== 'string' || !p.mover(spots[name]).off), end = placeOf(p, to)
  if (!ways.length || (gap(x, z, end[0], end[2]) < 4 && Math.abs(end[1] - y) < (typeof to === 'string' ? 1.2 : 2))) return [end]
  const nearest = (u: number, v: number, w: number) => names.reduce((a, b) => far(u, v, w, placeOf(p, b)) < far(u, v, w, placeOf(p, a)) ? b : a)
  // In a jump you are above where you came from
  const high = flying ? y - 1.6 : y, from = nearest(x, high, z), last = typeof to === 'string' && spots[to] ? to : nearest(...end)
  if (from === last) return [end]
  const shut: string[] = []
  const walk = (all: boolean) => {
    const back: Record<string, string> = { [from]: from }, line = [from]
    for (let i = 0; i < line.length && !back[last]; i++) for (const [a, b, open] of ways) {
      const next = a === line[i] ? b : b === line[i] ? a : undefined
      if (!next || back[next] || !names.includes(next)) continue
      if (open && !open(p) && placeOf(p, next)[1] > placeOf(p, line[i]!)[1] - 2.5) {
        if (!all) continue
        shut.push(line[i] + '>' + next)
      }
      back[next] = line[i]!
      line.push(next)
    }
    if (!back[last]) return
    const path = [last]
    while (path[0] !== from) path.unshift(back[path[0]!]!)
    return path
  }
  let path = walk(false)
  if (!path) {
    // Shut for now: as far as it goes, and wait there
    path = walk(true) ?? [from]
    const stop = path.findIndex((name, i) => shut.includes(name + '>' + path![i + 1]))
    if (stop >= 0) path = path.slice(0, stop + 1)
    if (path.length === 1) return [placeOf(p, from)]
  }
  const all = path.map(name => placeOf(p, name))
  if (typeof to !== 'string') all.push(end)
  // Not back to a spot you already passed
  const [one, two] = all
  if (two) {
    // Already on the line to the next one
    const [ux, uy, uz] = [two[0] - one![0], two[1] - one![1], two[2] - one![2]], k = clamp(((x - one![0]) * ux + (y - one![1]) * uy + (z - one![2]) * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1)
    if (k > .05 && gap(x, z, one![0] + ux * k, one![2] + uz * k) < 1.1 && Math.abs(one![1] + uy * k - high) < (flying ? 2.2 : 1.2)) return all.slice(1)
  }
  if (two && ((gap(x, z, one![0], one![2]) < 1.5 && Math.abs(one![1] - y) < 1.2) || Math.abs(two[1] - y) < 1.2 && gap(x, z, two[0], two[2]) < gap(one![0], one![2], two[0], two[2]) - .2)) all.shift()
  return all
}

/** The keys a computer player holds now. It uses the same keys as you, and nothing else. */
export function think(p: Peel, i: 0 | 1): number {
  const { s } = p, o = s.spuds[i], friend = s.spuds[i ? 0 : 1], c = s.cook
  if (o.jail) return s.t % 40 < 4 ? JUMP : 0
  if (o.ice || o.held || o.gone || o.stun) return 0
  const go = (x: number, z: number) => aim(x, z)

  // Out from under a hand
  const { hit } = c
  if (hit.kind && hit.kind !== 'cloth' && !hit.done && hit.t > WARN[hit.kind] - 46) {
    const d = gap(o.x, o.z, hit.x, hit.z), wide = WIDE[hit.kind] + .9
    if (d < wide && o.on >= 0) {
      let best = 0, most = -1
      for (let k = 1; k <= 64; k += 4) {
        const [dx, dz] = DIRS[k]!, x = o.x + dx * 2.6, z = o.z + dz * 2.6
        if (p.under(x, o.y, z, .4).top < o.y - 1.2 || blocked(p, o.x, o.y, o.z, dx, dz)) continue
        const score = gap(x, z, hit.x, hit.z) + .2 * (dx * o.vx + dz * o.vz) / MOVE.run
        if (score > most) {
          most = score
          best = k
        }
      }
      return best | (hit.t > WARN[hit.kind] - 30 && !o.wait && !o.keys ? ROLL : 0)
    }
  }
  // Over the shock and the cloth
  if (hit.kind === 'masher' && hit.done) {
    const r = WIDE.masher + (hit.t - WARN.masher) * .15, d = gap(o.x, o.z, hit.x, hit.z)
    if (d > r - .2 && d < r + 1.1 && o.on >= 0) return JUMP
  }
  if (hit.kind === 'cloth' && hit.t > WARN.cloth && o.on >= 0 && o.y < (p.room.wipeAt ?? 0) + 1.1) {
    const d = (o.x - hit.x) * hit.way
    if (d > 0 && d < 4.2) return JUMP
  }
  if (!o.fly && o.on < 0 && hit.kind === 'cloth') return JUMP | go(-hit.way, 0)

  // Free a friend under the sieve
  if (friend.jail && friend.jail < 380 && Math.abs(friend.y - o.y) < 1.2 && gap(o.x, o.z, friend.x, friend.z) < 14) {
    const d = gap(o.x, o.z, friend.x, friend.z)
    return go(friend.x - o.x, friend.z - o.z) | (d < 4 && !o.wait && o.keys & 127 ? ROLL : 0) | (d > 4 && stepUp(p, i, friend.x, friend.z) ? JUMP : 0)
  }
  // An ordinary potato while he looks
  const shown = c.mode === 'search' && shows(p, i)
  if (o.on >= 0 && o.hands !== FRIEND && s.act !== 5 && ((shown && o.seen > .3) || (o.still > 8 && c.mode === 'search' && gap(o.x, o.z, c.gx, c.gz) < c.r + 1.4 && o.still < 300))) return ROLL

  const task = p.room.plan(p, i)
  if (!task) return 0
  // Changed its mind with a friend overhead
  if (o.hands === FRIEND && task.then !== 'toss' && !friend.ice) return press(p, o.keys, GRAB)
  const end = placeOf(p, task.at), to = task.straight ? end : route(p, o.x, o.y, o.z, task.at, o.on < 0 && !o.swim)[0]!
  const d = gap(o.x, o.z, to[0], to[2]), left = gap(o.x, o.z, end[0], end[2])
  const aimed = !!task.face && task.then === 'toss' && o.hands >= 0 && (task.face[0] * o.fx + task.face[1] * o.fz) / (gap(0, 0, ...task.face) || 1) > .9
  if (left < (task.near ?? .6) + (aimed && o.on >= 0 && left < 2.2 ? 1.6 : 0) + (task.then === 'toss' && o.hands >= 0 && o.on >= 0 && left < 1.1 ? .6 : 0) && Math.abs(end[1] - o.y) < 1.6) {
    const face = task.face, turned = face && (face[0] * o.fx + face[1] * o.fz) / (gap(0, 0, face[0], face[1]) || 1)
    switch (task.then) {
      case 'grab': return o.hands < 0 || (s.act === 4 && s.step === 2) ? press(p, o.keys, GRAB) : 0
      case 'lift': {
        const ahead = (friend.x - o.x) * o.fx + (friend.z - o.z) * o.fz
        return o.hands === FRIEND ? 0 : ahead < .2 ? go(friend.x - o.x, friend.z - o.z) : press(p, o.keys, GRAB)
      }
      case 'toss':
        if (turned! > .97 && o.on >= 0 && o.vx * o.vx + o.vz * o.vz < 9) return press(p, o.keys, GRAB)
        return turned! > .97 ? 0 : go(face![0], face![1])
      case 'roll': if (o.on >= 0 && blocked(p, o.x, o.y, o.z, o.fx, o.fz) && push.top - o.y < 2.7) return go(face![0] - o.x, face![1] - o.z) | press(p, o.keys, JUMP)
        return go(s.act === 4 ? task.face![0] - o.x : face![0] - o.x, face![1] - o.z) | (o.keys & 127 && !o.wait ? ROLL : 0)
      case 'push': return go(face![0], face![1])
      case 'hide': return ROLL
      case 'stay': return o.swim ? JUMP : 0
      default: break
    }
  }
  if (d < .12) return 0
  let x = to[0] - o.x, z = to[2] - o.z
  if (o.on < 0 && !o.swim) {
    // In the air: brake above the place to land
    const soon = .22
    if (d < 2.4) {
      x -= o.vx * soon
      z -= o.vz * soon
    }
    return (gap(0, 0, x, z) > .25 ? go(x, z) : 0) | (o.vy > 0 || to[1] > o.y + 1 ? JUMP : 0)
  }
  // Wait on the edge for something that is still too far or too high
  const long = d - 1.3, high = to[1] - o.y, [dx, dz] = DIRS[go(x, z)]!
  if (o.swim) return go(x, z) | (to[1] > p.room.water!.y && d < 3.4 ? press(p, o.keys, JUMP) : 0)
  const ramp = !!p.solid(p.under(o.x + dx * .9, o.y, o.z + dz * .9, 1.5).on)?.gx
  if (high > .45 && !ramp && d < 2.9 + high * .25 && high < 3.3 && stepUp(p, i, to[0], to[2])) return go(x, z) | press(p, o.keys, JUMP)
  const ahead = p.under(o.x + dx * .75, o.y, o.z + dz * .75, .9).top, { water } = p.room
  if (ahead < o.y - .7) {
    // Just down, onto the same floor or into the same water
    if (ahead > to[1] - 1 && ahead < to[1] + 1 || (water && to[1] < water.y && water.in(o.x + dx * 2, o.z + dz * 2))) return go(x, z)
    // The edge: jump when the other side is in reach, or step down when it is right below
    if (to[1] < o.y - .7 && d < 3) return go(x, z)
    if (long > 5 || (long > 3.6 && Math.abs(high) > 1)) return 0
    return go(x, z) | press(p, o.keys, JUMP)
  }
  // Around what stands in the way, or over it
  if (d > 1 && !ramp && blocked(p, o.x, o.y, o.z, dx, dz)) {
    if (push.top - o.y < 2.7) return go(x, z) | press(p, o.keys, JUMP)
    for (const turn of [8, -8, 13, -13, 19, -19]) {
      const k = (go(x, z) - 1 + turn + 64) % 64 + 1, [u, v] = DIRS[k]!
      if (!blocked(p, o.x, o.y, o.z, u, v) && p.under(o.x + u, o.y, o.z + v, .35).top > o.y - .7) return k
    }
  }
  return go(x, z)
}
/** Down for a moment, then up, as a finger does */
const press = (p: Peel, was: number, key: number) => was & key || p.s.t % 8 > 3 ? 0 : key
function blocked(p: Peel, x: number, y: number, z: number, dx: number, dz: number) {
  for (const list of [p.fixed, p.s.movers]) for (const w of list) {
    if (w.off || w.thin || y + 1 <= w.lo || y + .31 >= w.hi + Math.abs(w.gx) * w.a) continue
    if (touch(w, x + dx * .8, z + dz * .8, R) && push.top > y + .31 && push.nx * dx + push.nz * dz < -.2) return true
  }
  return false
}
function stepUp(p: Peel, i: 0 | 1, x: number, z: number) {
  const o = p.s.spuds[i], d = gap(o.x, o.z, x, z) || 1, here = p.solid(o.on)
  if (here && topAt(here, x, z) > -Infinity) return false
  return blocked(p, o.x, o.y, o.z, (x - o.x) / d, (z - o.z) / d) || d < 3.2
}
