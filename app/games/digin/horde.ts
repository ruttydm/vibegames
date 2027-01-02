import { MIDDLE } from './land'
import type { Body, Dig } from './engine'
import { inside, NOWHERE } from './flow'
import { COS, far, floor, SIN, TURNS } from './math'
import {
  BANG, BLADE, BOARDS, brisk, BULLET, C, CLIMB, CONCRETE, DEAD, DRY, EARTHEN, fierce, flies, FUEL, FULL, G, HEAT, isBoss, M, MOST, OIL, P, PARTS, PLANK, RATE, ROCK, SCRAP, SEA, SHOCK, STAKES, STING, TRAPDOOR, TREE, W, WATER, WOOD, Z
} from './rules'

/** How the dead come up, walk, bite and fall. Everything about them that is not a number in `rules.ts` is here. */

const AROUND = [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]

/** The ones who still wait below come up, in clumps. */
export function rise(g: Dig) {
  if (!g.queue.length) return
  // The night swells: slow at first, most of them in the middle.
  const t = g.since / g.dark, first = g.night === 1, pace = first ? 1 : t < 0.25 ? 0.5 : t < 0.8 ? 1.35 : 1
  g.owed += pace * g.queue.length / Math.max(RATE * 3, g.dark - g.since)
  if (g.since < RATE * 2 || g.tick % 9) return
  let n = Math.min(floor(g.owed), 9, MOST - g.dead.length)
  if (n < 1) return
  g.owed -= n
  const from = g.grave(), grave = g.graves[from]!
  while (n-- > 0 && g.queue.length) {
    const k = g.queue.pop()!
    if (g.flooded(g.at(grave.x, grave.y))) {
      g.queue.unshift(k)
      continue
    }
    let x = grave.x - 1 + g.rnd() * 3, y = grave.y - 0.5 + g.rnd() * 2
    if (first) {
      // The first night nobody has to wait for them: they come up at the edge of the light.
      const d = far(x - MIDDLE, y - MIDDLE), near = 12.5 + g.rnd() * 2, ax = MIDDLE + (x - MIDDLE) * near / d, ay = MIDDLE + (y - MIDDLE) * near / d
      if (!g.thing[g.at(ax, ay)] && !g.hole[g.at(ax, ay)]) [x, y] = [ax, ay]
    }
    g.spawn(k, x, y, from)
    if (k === Z.huntsman) for (let d = 0; d < 5; d++) g.spawn(Z.dog!, grave.x - 1 + g.rnd() * 3, grave.y + g.rnd() * 2, from)
  }
}

/** One blow. Returns whether that was the end of it. */
export function fell(g: Dig, z: Body, much: number, by: number, how: number, gun: number): boolean {
  if (z.hp <= 0 || (z.under && how !== BANG) || z.asleep) return false
  const c = by >= 0 ? g.crew[by] : undefined, kind = DEAD[z.k]!
  if (z.k === Z.butcher && how === BULLET && c && (c.x - z.x) * z.way > 0) much *= 0.34
  if (z.k === Z.scarecrow) much *= how === BULLET ? 0.25 : how === HEAT ? 2.5 : how === BLADE ? 1.2 : 0.8
  if (z.k === Z.flock) much *= gun === G.shotgun || how === STING ? 2 : 1
  if (z.mark > 0) much *= 1.35
  if (z.wet > 0 && g.crew.some(o => g.is(o, 'plumber') && !o.down && far(o.x - z.x, o.y - z.y) < 8)) much *= 1.25
  if (c) {
    const still = g.habit(c, 'patient'), last = g.habit(c, 'last'), grudge = g.habit(c, 'grudge')
    if (still && c.still > RATE) {
      much *= 1 + 0.25 * still
      if (g.pair(c, 'patient', 'loud')) much *= 1.5
    }
    if (last && c.hp < c.max / 3) much *= last > 1 ? 2 : 1.5
    if (grudge && c.grudge === z.k) {
      much *= grudge > 1 ? 2 : 1.5
      if (grudge > 2) c.hp = Math.min(c.max, c.hp + 0.3)
    }
    if (g.habit(c, 'owl') > 2 && !g.lit[g.at(z.x, z.y)]) much *= 1.2
    if (how === HEAT && g.habit(c, 'pyro') > 1) much *= 1.5
  }
  // Frozen stiff: one hard blow breaks them.
  const breaks = (z.cold > 0 || (g.card === C.frost && g.phase === 'night')) && much >= 22 && !kind.heavy
  if (breaks) much = z.hp
  z.hp -= much
  if (z.k === Z.bride && !z.a) z.b = 1
  if (much >= 1) g.say('hit', z.x, z.y, Math.round(much), z.id, how)
  if (z.hp > 0) return false
  if (z.k === Z.pair && how !== BANG && !z.a) {
    // Down for three seconds. Then they get up, unless somebody hits them again.
    z.hp = 12
    z.stun = RATE * 3
    z.a = 1
    return false
  }
  z.hp = 0
  die(g, z, by, how, gun, breaks)
  return true
}

function die(g: Dig, z: Body, by: number, how: number, gun: number, broken: boolean) {
  const i = g.at(z.x, z.y), c = by >= 0 ? g.crew[by] : undefined, kind = DEAD[z.k]!, weapon = c?.guns.find(({ k }) => k === gun), deep = g.hole[i]! > 0
  g.say('die', z.x, z.y, z.k, z.way, how)
  g.count(`felled:${kind.id}`)
  g.count('felled')
  if (how === SHOCK) g.count('shocked')
  if (how === HEAT) g.count('burned')
  if (how === BLADE) g.count('spaded')
  if (c) c.kills++
  else g.count('trapped')
  if (g.heat[i]! < 240) for (const d of [0, ...AROUND]) g.heat[i + d] = Math.min(240, g.heat[i + d]! + (d ? 2 : 6))

  let teeth = kind.teeth ?? (kind.points > 3 ? 2 : flies(z.k) || z.k === Z.dog ? 0 : 1)
  const sixFeet = weapon?.gold && gun === G.spade
  if (sixFeet) teeth++
  if (gun === G.spade && g.card === C.quiet) teeth *= 2
  if (z.poor) teeth = 0
  for (let n = teeth; n > 0;) {
    const worth = Math.min(n, teeth > 4 ? 4 : 1)
    g.tooth(z.x + g.rnd() - 0.5, z.y + g.rnd() - 0.5, worth)
    n -= worth
  }
  g.leave(z)
  // A body stays, unless it burned, broke, or was never much of one.
  const gone = broken || how === HEAT || how === BANG && g.rnd() < 0.4 || sixFeet || flies(z.k) || z.k === Z.dog || z.k === Z.scarecrow || isBoss(z.k) || g.fire[i]! > 0
  if (!gone && g.bodies[i]! < (deep ? FULL : 4) && !g.kind[i] && g.ground[i] !== SEA) {
    g.bodies[i]!++
    g.fresh.add(i)
    if (deep && g.bodies[i] === FULL) g.say('full', z.x, z.y)
    if (weapon?.gold && gun === G.bees) g.zones.push({ k: 'queen', x: z.x, y: z.y, r: 2.2, left: RATE * 12, by, a: 0 })
  }

  if (z.k === Z.brewer) g.blast(z.x, z.y, 1.9, 45, -1, 130)
  if (z.k === Z.undertaker) for (let n = 0; n < 6; n++) g.spawn(Z.villager!, z.x + COS[n * 10]! * 0.8, z.y + SIN[n * 10]! * 0.8, z.from).stun = 12
  if (z.k === Z.taxman && z.a) [g.stock[WOOD], g.stock[SCRAP], g.stock[FUEL]] = [g.stock[WOOD]! + z.a * 2, g.stock[SCRAP]! + z.b * 2, g.stock[FUEL]! + z.c * 2]
  if (z.k === Z.friend) {
    // The gun goes back to whoever lost it, if there is a hand free.
    const owner = g.crew[z.a]
    if (owner && owner.guns.length < 5 && !owner.guns.some(({ k }) => k === z.b)) {
      const gun = g.gun(z.b)
      gun.rank = z.c % 10
      gun.side = floor(z.c / 10) % 10 - 1
      gun.gift = floor(z.c / 1000) - 1
      owner.guns.push(gun)
      g.tidy(owner)
    }
    g.count('friends')
  }
  if (z.k === Z.mayor) for (const other of g.dead) if (!isBoss(other.k)) other.stun = Math.max(other.stun, RATE * 4)
  if (isBoss(z.k)) {
    g.count('bosses')
    g.say('bossdown', z.x, z.y, z.k)
    if (z.k === Z.landlord) return g.victory()
    g.gifts(z.k)
  }

  if (!weapon) return
  // What hangs on the gun, and what the gun itself became
  if (weapon.gift === 0 && ++weapon.felled % 8 === 0 && !deep && !g.kind[i] && !g.plan[i] && g.ground[i] !== CONCRETE && !g.crew.some(o => far(o.x - z.x, o.y - z.y) < 1.1)) g.dig(i)
  if (weapon.gold && gun === G.spark) {
    let best = -1, close = 14
    for (const t of g.things) {
      const d = far(t % W - z.x, floor(t / W) - z.y)
      if (PARTS[g.kind[t]!]!.tab === 'turret' && d < close) [close, best] = [d, t]
    }
    if (best >= 0) {
      g.load[best] = Math.min(0, g.load[best]!) - 1
      g.say('charge', z.x, z.y, best % W + 0.5, floor(best / W) + 0.5)
    }
  }
}

/** Where a kind may step: climbers everywhere, flyers too, the rest not through what stands. */
const solid = (g: Dig, i: number) => g.thing[i]! > 0 || PARTS[g.kind[i]!]!.solid
const open = (g: Dig, i: number, z: Body) => DEAD[z.k]!.way === CLIMB ? g.thing[i] !== ROCK && g.thing[i] !== TREE && g.thing[i] !== EARTHEN || flies(z.k) : !solid(g, i)
/** A ditch that still swallows somebody */
export const deep = (g: Dig, i: number) => g.hole[i]! > 0 && g.hole[i] !== TRAPDOOR && g.bodies[i]! < FULL && !g.ice[i] && !g.bridge[i]

/** Every one of the dead does one step. */
export function crowd(g: Dig) {
  const { dead } = g
  if (!dead.length) return
  const hot = g.crew.some(c => g.habit(c, 'pyro') > 1) ? 1.5 : 1
  const moon = g.card === C.moon && g.phase === 'night' ? 1.25 : 1, band = dead.filter(z => z.k === Z.conductor)
  const noises = g.zones.filter(({ k }) => k === 'alarm'), smoke = g.zones.filter(({ k }) => k === 'smoke'), music = g.things.filter(t => g.kind[t] === P.gram && !g.plan[t])
  const rain = g.card === C.rain && g.phase === 'night'
  for (let n = 0; n < dead.length; n++) {
    const z = dead[n]!, kind = DEAD[z.k]!
    if (z.hp <= 0) continue
    if (z.asleep) {
      if (g.near(z.x, z.y, 2.6)) z.asleep = false
      continue
    }
    const i = g.at(z.x, z.y)
    if (rain) z.wet = Math.max(z.wet, 20)
    if (z.wet > 0) z.wet--
    if (z.cold > 0) z.cold--
    if (z.glue > 0) z.glue--
    if (z.mark > 0) z.mark--
    if (z.chain > 0) z.chain--
    if (z.rage > 0) z.rage--
    if (z.cool > 0) z.cool--
    if (z.shock > 0) z.shock--
    if (z.burn > 0) {
      if (z.wet > 0 && z.k !== Z.scarecrow) {
        z.burn = 0
        g.say('steam', z.x, z.y)
      } else {
        z.burn--
        if (g.tick % 3 === 0 && g.hurt(z, 2.4 * hot, -1, HEAT)) continue
        if (g.tick % 20 === n % 20 && g.hole[i] === OIL) g.ignite(i, 110)
      }
    }
    if (g.fire[i]! > 0 && !flies(z.k)) {
      z.burn = Math.max(z.burn, 40)
      if (g.tick % 3 === 0 && g.hurt(z, 2.6 * hot, -1, HEAT)) continue
    }
    if (g.live[i] && !z.under && !flies(z.k) && g.tick % 5 === 0) {
      z.wet = 60
      z.shock = 6
      if (g.hurt(z, z.k === Z.fisherman ? 26 : 11, -1, SHOCK)) continue
    }
    if (g.trip[i]! > 0 && !flies(z.k) && g.tick % 6 === 0) {
      z.stun = Math.max(z.stun, 5)
      z.shock = 4
      if (g.hurt(z, 7, -1, SHOCK)) continue
    }
    z.free = band.some(one => far(one.x - z.x, one.y - z.y) < 4.5)
    if (z.free) z.stun = z.glue = z.cold = 0
    if (isBoss(z.k)) {
      lead(g, z)
      continue
    }
    if (z.stun > 0) {
      z.stun--
      if (!z.stun && z.k === Z.pair && z.a) {
        z.a = 0
        z.hp = z.max * 0.55
        g.say('rise', z.x, z.y, z.k)
      }
      continue
    }
    if (z.stuck > 0) {
      z.stuck--
      if (z.stuck % 15 === 0 && g.hole[i] === STAKES && g.hurt(z, 5, -1, BLADE)) continue
      // They still reach for whoever stands right next to the edge.
      bite(g, z, 0.9)
      continue
    }
    if (special(g, z, n)) continue
    if (z.hp <= 0) continue
    if (bite(g, z, kind.heavy ? 1.15 : 0.95)) continue

    // Where to?
    let tx = 0, ty = 0, near = 99, direct = flies(z.k)
    if (z.chain <= 0) {
      for (const noise of noises) if (far(noise.x - z.x, noise.y - z.y) < noise.r) [tx, ty, direct] = [noise.x, noise.y, true]
      for (const t of music) {
        const x = t % W + 0.5, y = floor(t / W) + 0.5, d = far(x - z.x, y - z.y)
        // Everybody listens to one song, and then remembers what they came for.
        if (d < PARTS[P.gram!]!.reach! && z.rage === 0 && z.shock === 0 && !direct && z.cool >= 0 && listen(g, z, t, d)) near = -1
      }
      // The ones that hunt whoever a chain hangs on
      if (!direct) for (let d = 0; d < 9; d++) {
        const first = g.first[i + (d < 8 ? AROUND[d]! : 0)]!
        if (first >= 0 && first !== n && dead[first]!.chain > 0) {
          const other = dead[first]!
          if (z.cool <= 0) {
            z.cool = 12
            g.hurt(other, kind.bite * 1.6, -1, BLADE)
          }
          near = -1
        }
      }
    }
    if (near < 0) continue
    if (smoke.some(one => far(one.x - z.x, one.y - z.y) < one.r)) {
      // Lost: a few steps this way, a few that way
      const turn = (z.id * 7 + floor(g.tick / 20) * 11) % TURNS
      tx = z.x + COS[turn]! * 3
      ty = z.y + SIN[turn]! * 3
      direct = true
    } else if (direct && !tx) {
      const c = g.near(z.x, z.y, 200)
      if (!c) continue
      tx = c.x
      ty = c.y
    } else if (!direct && z.k === Z.taxman && z.a) {
      const grave = g.graves[z.from] ?? g.graves[0]!
      tx = grave.x + 0.5
      ty = grave.y + 0.5
      direct = true
      if (far(tx - z.x, ty - z.y) < 1.4) {
        g.count('taxed')
        g.say('taxed', z.x, z.y)
        z.hp = 0
        continue
      }
    }
    const field = g.fields[kind.way]!
    if (!direct) {
      let best = i, low = field[i]!
      for (let q = 0; q < 8; q++) {
        const j = i + AROUND[q]!
        if (j < 0 || j >= field.length || field[j]! >= low) continue
        // Around a corner, not through it
        if (q > 3 && (!open(g, g.at(z.x + (q === 4 || q === 6 ? 1 : -1), z.y), z) || !open(g, g.at(z.x, z.y + (q < 6 ? 1 : -1)), z))) continue
        low = field[j]!
        best = j
      }
      if (best === i) {
        const c = low === NOWHERE || low === 0 ? g.near(z.x, z.y, 200) : undefined
        if (!c) continue
        tx = c.x
        ty = c.y
      } else {
        // Not all through the middle of a cell
        tx = best % W + 0.5 + (z.id % 7 - 3) * 0.09
        ty = floor(best / W) + 0.5 + (z.id % 5 - 2) * 0.11
      }
    }
    let dx = tx - z.x, dy = ty - z.y
    const d = far(dx, dy) || 1
    dx /= d
    dy /= d
    // Elbows
    for (let q = -1; q < 8; q++) {
      const cell = q < 0 ? i : i + AROUND[q]!
      let m = cell >= 0 && cell < g.first.length ? g.first[cell]! : -1
      for (let most = 0; m >= 0 && most < 5; m = g.next[m]!, most++) {
        if (m === n) continue
        const o = dead[m]!, ex = z.x - o.x, ey = z.y - o.y, e = ex * ex + ey * ey
        if (e < 0.42 && e > 0.0001) {
          dx += ex / e * 0.11
          dy += ey / e * 0.11
        }
      }
    }
    let v = kind.speed * moon * brisk(g.night) / RATE
    if (z.rage > 0) v *= 1.7
    if (!z.free) {
      if (z.cold > 0) v *= 0.35
      if (z.glue > 0) v *= 0.08
      if (!flies(z.k)) {
        if (g.ground[i] === SEA || g.flooded(i)) v *= z.k === Z.fisherman ? 1 : 0.5
        if (g.wet[i]! > 0 && !g.hole[i] && g.ground[i] !== CONCRETE) v *= 0.7
        if (g.bodies[i]! > 1 && !g.hole[i]) v *= 0.85
        if ((g.kind[i] === P.wire || g.kind[i] === P.hot)) v *= kind.heavy ? 0.8 : 0.3
        if (g.kind[i] === P.bank) v *= 0.34
      }
    }
    if (g.zones.length && g.zones.some(zone => zone.k === 'noon' && far(zone.x - z.x, zone.y - z.y) < zone.r)) continue
    const m = far(dx, dy) || 1, x = z.x + dx / m * v, y = z.y + dy / m * v
    if (dx > 0.15 * m) z.way = 1
    else if (dx < -0.15 * m) z.way = -1
    step(g, z, x, y, i)
  }
}
/** A song lasts six seconds for everybody who hears it. `c` counts them down. */
function listen(g: Dig, z: Body, _t: number, d: number) {
  if (z.k === Z.friend || z.c > RATE * 6) return false
  z.c++
  return d < 5.4 || g.tick % 2 === 0
}

function step(g: Dig, z: Body, x: number, y: number, i: number) {
  const kind = DEAD[z.k]!, to = g.at(x, y)
  if (to !== i) {
    if (!inside(floor(x), floor(y))) return
    if (g.fear[to]! > 0 && !z.rage && g.rnd() < 0.93) return
    if (!open(g, to, z)) {
      // Sideways along it, or else through it
      const a = g.at(x, z.y), b = g.at(z.x, y)
      if (g.kind[to] || g.thing[to]) chew(g, z, to)
      if (a !== to && open(g, a, z)) z.x = x
      else if (b !== to && open(g, b, z)) z.y = y
      return
    }
    if (kind.way === CLIMB && !flies(z.k) && solid(g, to)) {
      z.stuck = 11
      if ([1, -1, W, -W].some(d => g.kind[to + d] === P.wire)) {
        z.stuck = 30
        if (g.hurt(z, 12, -1, BLADE)) return
      }
    }
    if (!flies(z.k) && !z.under && deep(g, to) && !deep(g, i)) {
      // A dog jumps over one cell of ditch, but not over two.
      const over = g.at(x + (x - z.x) * 12, y + (y - z.y) * 12)
      if (z.k === Z.dog && !deep(g, over) && open(g, over, z)) {
        z.x = over % W + 0.5
        z.y = floor(over / W) + 0.5
        return
      }
      if (z.k === Z.carpenter) {
        z.stuck = RATE * 2
        g.bridge[to] = 1
        g.fresh.add(to)
        g.say('plank', x, y)
        return
      }
      z.x = x
      z.y = y
      return tumble(g, z, to)
    }
    if (!flies(z.k) && g.hole[to] === TRAPDOOR && g.bodies[to]! < FULL) {
      z.x = x
      z.y = y
      g.say('trapdoor', x, y)
      if (--g.load[to]! <= 0) {
        g.hole[to] = DRY
        g.fresh.add(to)
      }
      z.stun = RATE * 2
      z.stuck = RATE * 2
      g.hurt(z, 16, -1, BLADE)
      return
    }
  }
  z.x = x
  z.y = y
  if ((g.kind[i] === P.wire || g.kind[i] === P.hot) && !flies(z.k)) {
    if (kind.heavy) g.batter(i, 1.5)
    else {
      if (g.tick % 4 === 0) g.batter(i, 0.5)
      if (g.tick % 8 === 0) g.hurt(z, 2, -1, BLADE)
    }
  }
}
/** Into the ditch */
function tumble(g: Dig, z: Body, i: number) {
  const hole = g.hole[i]!, share = (FULL + 2 - g.bodies[i]!) / (FULL + 2), plumber = g.crew.some(c => g.habit(c, 'plumber') > 2)
  const long = hole === WATER ? (plumber ? 62 : 46) : hole === STAKES ? 36 : hole === BOARDS ? 14 : hole === PLANK ? 30 : 32
  if (z.k === Z.fisherman && hole === WATER) return
  z.stuck = floor(long * share * (DEAD[z.k]!.heavy ? 1.25 : 1) / (z.free ? 2 : 1))
  if (hole === WATER) z.wet = RATE * 8
  if (hole === OIL && g.fire[i]! > 0) z.burn = 60
  g.say('tumble', z.x, z.y, hole)
  if (hole === STAKES) {
    g.hurt(z, 15, -1, BLADE)
    // Stakes wear out.
    if (g.rnd() < 0.05) {
      g.hole[i] = DRY
      g.fresh.add(i)
    }
  }
}
function chew(g: Dig, z: Body, i: number) {
  const kind = DEAD[z.k]!
  if (g.kind[i]) {
    g.batter(i, kind.chew * (z.rage > 0 ? 1.6 : 1) * 0.62)
    if (g.tick % 8 === z.id % 8) g.say('chew', i % W + 0.5, floor(i / W) + 0.5, g.kind[i]!)
    if (g.kind[i] === P.hot && g.powered(i) && g.tick % 5 === 0) {
      z.shock = 6
      g.hurt(z, 9, -1, SHOCK)
    }
  } else if (g.thing[i] !== ROCK && g.thing[i] !== TREE && g.tick % 12 === z.id % 12 && --g.left[i]! <= 0) {
    g.thing[i] = 0
    g.fresh.add(i)
  }
}
/** Teeth in whoever is close enough. Returns whether it stays where it is for that. */
function bite(g: Dig, z: Body, reach: number) {
  const kind = DEAD[z.k]!, c = g.near(z.x, z.y, reach + 0.1)
  if (!c || !kind.bite || z.k === Z.taxman) return false
  // He only has eyes for the light, as long as there is any.
  if (z.k === Z.lamplighter && g.things.some(t => g.kind[t] === P.lamp && g.load[t]! >= 0)) return false
  // One of them: villagers leave him alone until he bites.
  if (g.is(c, 'gerald') && z.k === Z.villager && c.grudge < 0 && !c.kills) return false
  if (z.cool > 0) return true
  z.cool = z.rage > 0 ? 9 : 15
  const trench = g.hole[g.at(c.x, c.y)] === BOARDS && !z.stuck ? 0.6 : 1
  g.harm(c, kind.bite * fierce(g.night) * trench * (z.stuck ? 0.5 : 1), z.k)
  g.say('bite', c.x, c.y, z.k, g.crew.indexOf(c))
  // A bird is gone after a few pecks.
  return !flies(z.k)
}

/** What only one kind does. Returns whether that was all for now. */
function special(g: Dig, z: Body, n: number): boolean {
  const beat = (every: number) => (g.tick + n * 5) % every === 0
  switch (z.k) {
    case Z.gravedigger: {
      if (!z.under) return false
      const c = g.near(z.x, z.y, 200)
      const x = c?.x ?? 48, y = c?.y ?? 48, d = far(x - z.x, y - z.y) || 1, i = g.at(z.x, z.y)
      const heard = g.things.some(t => g.kind[t] === P.ear && far(t % W - z.x, floor(t / W) - z.y) < PARTS[P.ear!]!.reach! * 0.5)
      z.a++
      if (((d < 2.4 || heard) && !g.paved[i] && !solid(g, i) && !g.hole[i]) || (z.a > RATE * 60 && !solid(g, i))) {
        z.under = 0
        z.stun = heard ? RATE * 2 : 8
        g.say('burrow', z.x, z.y)
        return true
      }
      const v = DEAD[z.k]!.speed / RATE * (d < 2.4 ? 0.4 : 1), turn = d < 2.4 ? 20 : 0, dx = (x - z.x) / d, dy = (y - z.y) / d
      z.x += (dx * COS[turn]! - dy * SIN[turn]!) * v
      z.y += (dx * SIN[turn]! + dy * COS[turn]!) * v
      if (beat(10)) g.say('mound', z.x, z.y)
      return true
    }
    case Z.milkman: {
      if (z.cool > 0) return false
      for (const c of g.crew) {
        const i = g.at(c.x, c.y)
        if (c.down || c.under >= 0 || c.still < 12 || g.roof[i] || g.hole[i] === BOARDS || far(c.x - z.x, c.y - z.y) > 6.5) continue
        z.cool = RATE * 4
        g.shots.push({ k: 'milk', x: z.x, y: z.y, dx: (c.x - z.x) / 13, dy: (c.y - z.y) / 13, left: 13, harm: 13, by: -1, gun: -1, a: 13, b: 0, hit: [] })
        g.say('milk', z.x, z.y)
        return true
      }
      return false
    }
    case Z.lamplighter: {
      for (const t of g.things) if (g.kind[t] === P.lamp && g.load[t]! >= 0 && far(t % W + 0.5 - z.x, floor(t / W) + 0.5 - z.y) < 1.7) {
        g.load[t] = -RATE * 40
        z.stun = RATE
        g.light()
        g.say('lampout', t % W + 0.5, floor(t / W) + 0.5)
        return true
      }
      return false
    }
    case Z.pigeons: {
      if (beat(RATE * 4) && g.dead.filter(o => o.k === Z.bird && o.from === -z.id).length < 4) g.spawn(Z.bird!, z.x, z.y - 0.5, -z.id)
      return false
    }
    case Z.bird: {
      if (beat(6)) {
        const i = g.at(z.x, z.y)
        if (g.roof[i] && g.near(z.x, z.y, 1.5)) return true
      }
      return false
    }
    case Z.nurse: {
      if (!beat(RATE * 3)) return false
      const i = g.at(z.x, z.y)
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
        const j = i + y * W + x
        if (!g.bodies[j] || g.fire[j]! > 0) continue
        g.bodies[j]!--
        g.fresh.add(j)
        const up = g.spawn(Z.villager!, j % W + 0.5, floor(j / W) + 0.5, z.from)
        up.hp *= 0.6
        up.stun = 12
        g.say('nurse', up.x, up.y)
        return false
      }
      return false
    }
    case Z.bride: {
      if (z.cool > 0 || z.a > 2 || !(z.b || g.near(z.x, z.y, 7))) return false
      z.a++
      z.b = 0
      z.cool = RATE * 5
      for (const o of g.dead) if (far(o.x - z.x, o.y - z.y) < 8) o.rage = RATE * 6
      g.say('scream', z.x, z.y)
      return true
    }
    case Z.taxman: {
      if (z.a) return false
      for (const t of g.things) if (g.kind[t] === P.store && far(t % W + 0.5 - z.x, floor(t / W) + 0.5 - z.y) < 1.7) {
        const [wood, scrap, fuel] = [WOOD, SCRAP, FUEL].map(s => Math.ceil(g.stock[s]! * 0.35)) as [number, number, number]
        g.stock[WOOD]! -= wood
        g.stock[SCRAP]! -= scrap
        g.stock[FUEL]! -= fuel
        z.a = wood || 1
        z.b = scrap
        z.c = fuel
        g.say('tax', z.x, z.y)
        return true
      }
      return false
    }
    case Z.fisherman: {
      if (z.cool > 0) return false
      const c = g.near(z.x, z.y, 5)
      if (!c || (c.still > 5 && g.habit(c, 'patient') > 2)) return false
      z.cool = RATE * 5
      const d = far(c.x - z.x, c.y - z.y) || 1, pull = Math.min(2.6, d - 0.8)
      const x = c.x + (z.x - c.x) / d * pull, y = c.y + (z.y - c.y) / d * pull
      if (g.free(g.at(x, y))) {
        c.x = x
        c.y = y
      }
      g.harm(c, 6, z.k)
      g.say('hook', z.x, z.y, c.x, c.y)
      return true
    }
    case Z.friend: {
      if (z.cool > 0) return false
      const c = g.near(z.x, z.y, 6.5)
      if (!c || !clear(g, z.x, z.y, c.x, c.y)) return false
      z.cool = 24
      g.harm(c, 7, z.k)
      g.say('shot', z.b, z.x, z.y, c.x, c.y, -1)
      return true
    }
    default: return false
  }
}
/** Is the way free for a bullet? It goes over low things, and over what stands right next to whoever shoots. */
export function clear(g: Dig, x0: number, y0: number, x1: number, y1: number, through = false) {
  const dx = x1 - x0, dy = y1 - y0, d = far(dx, dy), steps = Math.ceil(d * 2)
  for (let n = 1; n < steps; n++) {
    const i = g.at(x0 + dx * n / steps, y0 + dy * n / steps), k = g.kind[i]!
    if (g.thing[i] && g.thing[i] !== TREE && g.thing[i] !== TREE + 1) return false
    if (!through && k && PARTS[k]!.solid && !PARTS[k]!.low && n > 2) return false
  }
  return true
}

// ---- The big ones

/** Straight towards somewhere, breaking what it meets. Returns the cell it met. */
function plough(g: Dig, z: Body, v: number, break_: number) {
  const x = z.x + COS[z.a]! * v, y = z.y + SIN[z.a]! * v, i = g.at(x, y)
  z.way = COS[z.a]! < 0 ? -1 : 1
  if (!inside(floor(x), floor(y)) || floor(x) < 3 || floor(y) < 3 || floor(x) > W - 4 || floor(y) > W - 4) return -1
  for (const d of [0, 1, -1, W, -W]) {
    const j = i + d
    if (g.thing[j] && g.thing[j] !== ROCK) {
      g.thing[j] = 0
      g.fresh.add(j)
    }
    if (g.kind[j] && !d) g.batter(j, PARTS[g.kind[j]!]!.hp ? break_ : 0)
    if (!d && g.kind[j] === P.bank) g.remove(j)
  }
  if (PARTS[g.kind[i]!]!.solid) return i
  z.x = x
  z.y = y
  return i
}
/** Turns a little towards something. */
function steer(z: Body, x: number, y: number, most: number) {
  const dx = x - z.x, dy = y - z.y, side = COS[z.a]! * dy - SIN[z.a]! * dx, ahead = COS[z.a]! * dx + SIN[z.a]! * dy
  if (Math.abs(side) < 0.15 * far(dx, dy) && ahead > 0) return
  z.a = (z.a + (side > 0 ? most : -most) + TURNS) % TURNS
}
const run = (g: Dig, z: Body, harm: number, reach: number) => {
  if (z.cool > 0) return
  for (const c of g.crew) if (!c.down && c.under < 0 && far(c.x - z.x, c.y - z.y) < reach) {
    z.cool = RATE
    g.harm(c, harm, z.k)
    g.say('bite', c.x, c.y, z.k, g.crew.indexOf(c))
  }
}
/** One tick for a boss */
function lead(g: Dig, z: Body) {
  const kind = DEAD[z.k]!, i = g.at(z.x, z.y), target = g.near(z.x, z.y, 200), x = target?.x ?? 48, y = target?.y ?? 48
  let v = kind.speed / RATE
  // Nothing stops them for long.
  if (z.stun > 0) {
    z.stun -= 3
    return
  }
  if (z.glue > 0 || z.cold > 0) v *= 0.55
  if (z.wet > 0 && z.k === Z.roller) v *= 0.6
  if (deep(g, i) && !flies(z.k)) v *= z.k === Z.roller || z.k === Z.wheel ? 0.25 : 0.45
  if (g.kind[i] === P.jaws && g.load[i] === 0) {
    g.load[i] = RATE * 30
    z.stuck = RATE * 4
    g.say('jaws', z.x, z.y)
  }
  if (z.stuck > 0) {
    z.stuck--
    if (!z.under) run(g, z, kind.bite, 1.3)
    return
  }
  const walk = (reach: number) => {
    const field = g.fields[kind.way]!
    let best = i
    for (const d of AROUND) if (field[i + d]! < field[best]!) best = i + d
    const tx = best === i ? x : best % W + 0.5, ty = best === i ? y : floor(best / W) + 0.5, d = far(tx - z.x, ty - z.y) || 1
    if (far(x - z.x, y - z.y) < reach) return
    const nx = z.x + (tx - z.x) / d * v, ny = z.y + (ty - z.y) / d * v, j = g.at(nx, ny)
    z.way = tx < z.x ? -1 : 1
    if (j !== i && solid(g, j)) {
      if (g.kind[j]) g.batter(j, kind.chew)
      else if (g.thing[j] !== ROCK) {
        g.thing[j] = 0
        g.fresh.add(j)
      }
      return
    }
    z.x = nx
    z.y = ny
  }
  switch (z.k) {
    case Z.ploughman: {
      // Long straight runs. At the end he turns, and that is where you want him.
      if (!z.b) {
        z.b = RATE * 11
        const d = far(x - z.x, y - z.y) || 1
        let most = -2
        for (let n = 0; n < TURNS; n++) {
          const on = (COS[n]! * (x - z.x) + SIN[n]! * (y - z.y)) / d
          if (on > most) [most, z.a] = [on, n]
        }
      }
      z.b--
      const before = i, met = plough(g, z, v * 1.25, kind.chew)
      if (met < 0) z.b = 0
      if (g.at(z.x, z.y) !== before && !g.kind[before] && !g.hole[before] && g.ground[before] !== CONCRETE && g.ground[before] !== SEA && !g.plan[before]) g.dig(before)
      run(g, z, kind.bite, 1.25)
      break
    }
    case Z.organist: {
      // Nobody has to go out there: once the others are gone he comes himself.
      walk(g.queue.length || g.dead.some(o => o !== z && !o.poor && !o.asleep && o.hp > 0) ? 11 : 4)
      if (g.tick % (RATE * 5) === 0 && far(x - z.x, y - z.y) < 22) {
        let up = 0
        g.say('organ', z.x, z.y)
        for (let j = 0; j < g.bodies.length && up < 5; j++) if (g.bodies[j] && !g.fire[j] && g.rnd() < 0.3 && far(j % W - z.x, floor(j / W) - z.y) < 20) {
          g.bodies[j]!--
          g.fresh.add(j)
          const one = g.call(Z.villager!, j % W + 0.5, floor(j / W) + 0.5)
          one.stun = 15
          up++
        }
        // Without bodies he makes do with fresh ones.
        for (; up < 2; up++) g.call(Z.villager!, z.x + up - 0.5, z.y + 1)
      }
      run(g, z, kind.bite, 1.3)
      break
    }
    case Z.roller: case Z.wheel: {
      if (!z.b) {
        z.b = 1
        z.a = z.x > x ? TURNS / 2 : 0
      }
      const wheel = z.k === Z.wheel
      if (g.tick % (wheel ? 3 : 2) === 0) steer(z, x, y, 1)
      const met = plough(g, z, v, kind.chew)
      if (met < 0) z.a = (z.a + TURNS / 2) % TURNS
      if (wheel && g.tick % (RATE * 5) === 0) g.call(g.rnd() < 0.3 ? Z.butcher! : Z.villager!, z.x, z.y + 0.6)
      run(g, z, kind.bite, 1.35)
      for (const o of g.dead) if (!isBoss(o.k) && !o.under && far(o.x - z.x, o.y - z.y) < 0.9) g.hurt(o, 30, -1, BANG)
      break
    }
    case Z.mole: {
      z.b++
      if (z.under) {
        const d = far(x - z.x, y - z.y) || 1
        z.x += (x - z.x) / d * v * 1.3
        z.y += (y - z.y) / d * v * 1.3
        if (g.tick % 8 === 0) g.say('mound', z.x, z.y)
        // The ground above him sinks.
        if (g.lit[i] && g.tick % 16 === 0) for (const e of [0, AROUND[g.any(8)]!]) {
          if (g.kind[i + e]) g.batter(i + e, 45)
          else if (!g.hole[i + e] && !g.plan[i + e] && !g.paved[i + e] && g.ground[i + e] !== CONCRETE) g.dig(i + e)
        }
        const heard = g.things.some(t => g.kind[t] === P.ear && far(t % W - z.x, floor(t / W) - z.y) < 6)
        if (((d < 1.5 && z.b > RATE * 5) || (heard && z.b > RATE * 3)) && !g.paved[i]) {
          z.under = 0
          z.b = 0
          if (heard) z.stuck = RATE * 3
          for (const c of g.crew) if (far(c.x - z.x, c.y - z.y) < 1.8) g.harm(c, kind.bite, z.k)
          g.say('burrow', z.x, z.y)
          g.say('boom', z.x, z.y, 1.4)
        }
      } else {
        walk(0.9)
        run(g, z, kind.bite * 0.7, 1.4)
        if (z.b > RATE * 9) {
          z.under = 1
          z.b = 0
          g.say('burrow', z.x, z.y)
        }
      }
      break
    }
    case Z.flock: {
      // Over everything, past whoever it pecks, and round again
      z.b++
      const turn = (floor(z.b / 2) + z.id * 9) % TURNS, tx = x + COS[turn]! * 2.6, ty = y + SIN[turn]! * 2.2, d = far(tx - z.x, ty - z.y) || 1
      z.x += (tx - z.x) / d * Math.min(d, v * 1.25)
      z.y += (ty - z.y) / d * Math.min(d, v * 1.25)
      z.way = tx < z.x ? -1 : 1
      for (const c of g.crew) if (!c.down && !g.roof[g.at(c.x, c.y)] && g.tick % 9 === 0 && far(c.x - z.x, c.y - z.y) < 2) {
        g.harm(c, kind.bite, z.k)
        g.say('bite', c.x, c.y, z.k, g.crew.indexOf(c))
      }
      // It takes teeth along.
      if (g.tick % (RATE * 3) === 0) {
        const tooth = g.teeth.find(tooth => tooth[2] && far(tooth[0]! - z.x, tooth[1]! - z.y) < 5)
        if (tooth) {
          g.say('crow', tooth[0]!, tooth[1]!)
          tooth[2] = 0
        }
      }
      break
    }
    case Z.mayor: {
      walk(5)
      if (g.tick % (RATE * 6) === 0) {
        g.say('speech', z.x, z.y)
        for (const o of g.dead) if (!isBoss(o.k) && far(o.x - z.x, o.y - z.y) < 13) o.rage = RATE * 4
      }
      if (g.tick % (RATE * 7) === 30) g.call(Z.butcher!, z.x + 1, z.y)
      run(g, z, kind.bite, 1.2)
      break
    }
    default: {
      // The Landlord
      walk(1)
      run(g, z, kind.bite, 1.6)
      const angry = z.hp < z.max / 2
      if (g.tick % (RATE * (angry ? 2 : 3)) === 0) {
        // A hand out of every hole somebody stands near
        for (const c of g.crew) if (!c.down) {
          const at = g.at(c.x, c.y)
          for (let n = 0; n < 24; n++) {
            const j = at + (g.any(9) - 4) * W + g.any(9) - 4
            if (!(g.hole[j]! > 0) || g.bodies[j]! >= FULL || g.fire[j]! > 0 || g.live[j] || g.hole[j] === TRAPDOOR) continue
            g.say('hand', j % W + 0.5, floor(j / W) + 0.5)
            if (far(j % W + 0.5 - c.x, floor(j / W) + 0.5 - c.y) < 2.3) g.harm(c, 15, z.k)
            else g.call(Z.villager!, j % W + 0.5, floor(j / W) + 0.5).stun = 10
            break
          }
        }
      }
      if (g.tick % (RATE * (angry ? 6 : 9)) === 0) {
        const kinds = [Z.butcher, Z.paperboy, Z.mason, Z.brewer, Z.huntsman], grave = g.graves[g.any(g.graves.length)]!
        for (let n = 0; n < 2 + floor(g.heads); n++) g.call(n % 3 ? Z.villager! : kinds[g.any(kinds.length)]!, grave.x + n * 0.3, grave.y + 1)
      }
      if (g.setup.map !== M.fair && g.tick % (RATE * 5) === 40 && !g.hole[i] && !g.kind[i]) g.dig(i)
    }
  }
}
