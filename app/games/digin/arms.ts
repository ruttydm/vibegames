import type { Body, Crew, Dig, Shot, Weapon } from './engine'
import { inside } from './flow'
import { clear, deep } from './horde'
import { apart, clamp, COS, facing, far, floor, SIN, TURNS } from './math'
import {
  BANG, BLADE, BOARDS, BULLET, C, COLD, CONCRETE, DEAD, DRY, flies, FUEL, G, GUNS, HEAT, isBoss, OIL, P, PARTS, ranked, RATE, ROCK, SEA, SHOCK, STING, STONE, TRAPDOOR, W, WATER, Z
} from './rules'

/** Everything that hurts the dead: guns, turrets, traps, and what flies and burns. */

const fogged = (g: Dig) => g.phase === 'night' && (g.card === C.fog || (g.setup.map === 5 && g.night % 2 === 0))
/** Can you see it? A librarian only in the light. */
export const seen = (g: Dig, z: Body) => z.hp > 0 && !z.under && !z.asleep && !(z.k === Z.librarian && !z.mark && !g.lit[g.at(z.x, z.y)] && !g.near(z.x, z.y, 2))

/** The closest one to shoot at. With an aim only those in front, within `wide` steps of it. */
function target(g: Dig, x: number, y: number, reach: number, aim: number, wide: number, through = false, skip?: (z: Body) => boolean) {
  let best: Body | undefined, close = reach
  for (const z of g.dead) {
    const dx = z.x - x, dy = z.y - y
    if (dx > close || dx < -close || dy > close || dy < -close) continue
    const d = far(dx, dy)
    if (d >= close || !seen(g, z) || skip?.(z)) continue
    if (aim >= 0 && d > 0.9 && apart(facing(dx, dy), aim) > wide) continue
    if (!clear(g, x, y, z.x, z.y, through)) continue
    close = d
    best = z
  }
  return best
}

/** Everybody's guns go off by themselves, each at its own pace, at whoever comes in front of them. */
export function fire(g: Dig, c: Crew, me: number) {
  const working = c.doing === 1 || c.doing === 2 || c.doing === 5, slow = working && !g.habit(c, 'left') ? 0.55 : 1
  const quick = slow * (c.run > RATE && g.habit(c, 'restless') > 2 ? 1.3 : 1)
  const x = c.x, y = c.y, aim = c.aim ? c.aim - 1 : -1
  let more = g.habit(c, 'owl')
  if (g.close(P.tower!, x, y, PARTS[P.tower!]!.reach!)) more += 4
  if (g.card === C.wind && g.phase === 'night') more -= 1
  if (aim >= 0) c.look = aim
  else if (c.walk) c.look = c.walk - 1
  while (c.echo.length && g.tick >= c.echo[0]![0]) {
    // The other Twin does the same, a second later and half as hard.
    const [, k, dir] = c.echo.shift()!, gun = c.guns.find(gun => gun.k === k)
    if (gun && !c.down) pull(g, c, me, gun, { x: x + COS[dir]! * 4, y: y + SIN[dir]! * 4 }, dir, more, 0.5)
  }
  for (const gun of c.guns) {
    const it = GUNS[gun.k]!
    if (gun.cool > 0) gun.cool -= quick
    if (gun.cool > 0 || (c.down && gun.k !== G.handgun)) continue
    if (it.ammo && gun.ammo < 1) continue
    let reach = it.reach + (gun.k === G.spade ? 0 : more) + (gun.rank > 3 ? 0.6 : 0)
    if (gun.side === 0 && (gun.k === G.shotgun || gun.k === G.burner)) reach *= 1.4
    if (gun.side === 1 && gun.k === G.harpoon) reach += 4
    if (fogged(g)) reach = Math.min(reach, 6)
    const through = gun.k === G.rifle && gun.side === 0 || gun.k === G.harpoon, wide = gun.k === G.spade ? 12 : 7
    const z = target(g, x, y, reach, c.down ? -1 : aim, wide, through)
      // At rank three a handgun can also look after your back.
      ?? (aim >= 0 && gun.k === G.handgun && gun.side === 0 ? target(g, x, y, reach, -1, 0, false) : undefined)
    if (!z) continue
    const dir = facing(z.x - x, z.y - y)
    if (aim < 0 && !c.walk) c.look = dir
    gun.cool += it.every * (1 - 0.06 * (gun.rank - 1)) * (gun.k === G.rifle && gun.side === 1 ? 0.6 : gun.k === G.elephant && gun.side === 0 ? 0.62 : 1) * (c.down ? 1.5 : 1)
    if (gun.cool < 0) gun.cool = 0
    gun.hot = g.tick
    if (it.ammo) spend(g, c, gun)
    gun.count++
    pull(g, c, me, gun, z, dir, more)
    if (g.is(c, 'twins')) c.echo.push([g.tick + RATE, gun.k, dir])
    if (g.card === C.quiet && !it.quiet && g.phase === 'night' && !g.is(c, 'ringer')) for (const o of g.dead) if (!o.rage && far(o.x - x, o.y - y) < 12) o.rage = 20
  }
}
function spend(g: Dig, c: Crew, gun: Weapon) {
  // A belt to the store
  if (gun.k === G.tommy && gun.gold && g.close(P.store!, c.x, c.y, 15)) return
  gun.ammo--
}

/** What sticks to somebody who is hit, whatever the gun */
function touched(g: Dig, c: Crew, me: number, gun: Weapon, z: Body, harm: number) {
  // The slow guns need fewer shots for it.
  const n = gun.count, { every } = GUNS[gun.k]!, now = (ticks: number, most: number) => n % clamp(floor(ticks / every), 1, most) === 0
  if (gun.gift === 1 && now(60, 6)) {
    g.say('organ', z.x, z.y)
    for (const o of g.dead) if (far(o.x - z.x, o.y - z.y) < 1.9) o.stun = Math.max(o.stun, 18)
  } else if (gun.gift === 2 && now(40, 3)) {
    g.say('steam', z.x, z.y)
    for (const o of g.dead) if (far(o.x - z.x, o.y - z.y) < 1.6) {
      o.wet = Math.max(o.wet, RATE * 4)
      o.cold = Math.max(o.cold, 12)
    }
  } else if (gun.gift === 3) {
    for (const o of g.dead) {
      const d = far(o.x - z.x, o.y - z.y)
      if (o !== z && d < 2.6 && d > 0.5 && !DEAD[o.k]!.heavy && !o.under) {
        o.x += (z.x - o.x) / d * 0.3
        o.y += (z.y - o.y) / d * 0.3
      }
    }
  } else if (gun.gift === 4) {
    const other = target(g, z.x, z.y, 3.4, -1, 0, true, o => o === z)
    if (other) {
      g.say('spark', z.x, z.y, other.x, other.y)
      g.hurt(other, harm * 0.65, me, BULLET, gun.k)
    }
  } else if (gun.gift === 5 && !isBoss(z.k)) z.chain = RATE * 3
  else if (gun.gift === 6) z.mark = Math.max(z.mark, RATE * 4)
}
const shove = (g: Dig, z: Body, dx: number, dy: number, much: number) => {
  if (z.under || isBoss(z.k)) return
  if (DEAD[z.k]!.heavy) much *= 0.3
  const x = z.x + dx * much, y = z.y + dy * much, i = g.at(x, y)
  if (!inside(floor(x), floor(y)) || g.thing[i] || (PARTS[g.kind[i]!]!.solid && !flies(z.k))) return
  const was = g.at(z.x, z.y)
  z.x = x
  z.y = y
  // Pushed over the edge
  if (i !== was && deep(g, i) && !deep(g, was) && !flies(z.k)) {
    z.stuck = Math.max(z.stuck, 30)
    if (g.hole[i] === WATER) z.wet = RATE * 8
    g.say('tumble', z.x, z.y, g.hole[i]!)
  }
}

/** One gun goes off. */
function pull(g: Dig, c: Crew, me: number, gun: Weapon, z: { x: number; y: number }, dir: number, more: number, part = 1) {
  const it = GUNS[gun.k]!, harm = part * it.harm * ranked(gun.rank) * (gun.gold ? 1.25 : 1), { x, y } = c
  const dx = COS[dir]!, dy = SIN[dir]!, reach = Math.min(it.reach + more, fogged(g) ? 6 : 99) + 0.8
  /** Along a line: everybody on it, the closest first */
  const line = (way: number, far_: number, most: number, hurt: (o: Body, n: number) => void, through = false) => {
    // What is aimed at somebody goes right at them: far away the directions lie further apart than a body is wide.
    const d = far(z.x - x, z.y - y), ax = way === dir && d > 0.5 ? (z.x - x) / d : COS[way]!, ay = way === dir && d > 0.5 ? (z.y - y) / d : SIN[way]!, hit: [number, Body][] = []
    for (const o of g.dead) {
      const ex = o.x - x, ey = o.y - y, along = ex * ax + ey * ay, side = ex * ay - ey * ax, fat = DEAD[o.k]!.heavy ? 0.65 : 0.45
      if (along > 0 && along < far_ && side < fat && side > -fat && seen(g, o)) hit.push([along, o])
    }
    hit.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id)
    let end = far_, n = 0
    for (const [along, o] of hit) {
      if (n >= most) break
      if (!clear(g, x, y, o.x, o.y, through)) break
      hurt(o, n++)
      end = along
    }
    if (n < most) end = far_
    g.say('shot', gun.k, x, y, x + ax * end, y + ay * end, me)
    return hit.slice(0, n).map(([, o]) => o)
  }
  const fly = (k: string, v: number, left: number, a = 0, b = 0, at = dir) => {
    g.say('sent', x, y, gun.k, me)
    g.shots.push({ k, x: x + COS[at]! * 0.4, y: y + SIN[at]! * 0.4, dx: COS[at]! * v, dy: SIN[at]! * v, left, harm, by: me, gun: gun.k, a, b, hit: [] })
  }

  switch (it.id) {
    case 'handgun':
      line(dir, reach, 1, (o) => {
        if (gun.side === 1 && gun.count % 6 === 0 && !DEAD[o.k]!.heavy) o.stun = Math.max(o.stun, 24)
        touched(g, c, me, gun, o, harm)
        g.hurt(o, harm, me, BULLET, gun.k)
      })
      break
    case 'spade': {
      const much = harm * (g.is(c, 'gardener') ? 2 : 1)
      g.say('swing', x, y, dir, gun.side === 0 ? 1 : 0, me)
      for (const o of g.dead) {
        const d = far(o.x - x, o.y - y)
        if (d > it.reach + 0.25 || !seen(g, o) || (gun.side !== 0 && d > 0.7 && apart(facing(o.x - x, o.y - y), dir) > 13)) continue
        touched(g, c, me, gun, o, much)
        shove(g, o, (o.x - x) / (d || 1), (o.y - y) / (d || 1), 0.45)
        g.hurt(o, much, me, BLADE, gun.k)
        const i = g.at(o.x, o.y)
        if (gun.side === 1 && g.rnd() < 0.2 && !g.hole[i] && !g.kind[i] && !g.plan[i] && g.ground[i] !== STONE && g.ground[i] !== CONCRETE) g.dig(i, true)
      }
      break
    }
    case 'shotgun': {
      const wide = gun.side === 1 ? 9 : gun.side === 0 ? 3 : 5, long = reach * (gun.side === 0 ? 1.4 : 1), push = new Set<Body>()
      for (let n = -3; n <= 3; n++) line((dir + floor(n * wide / 3) + TURNS) % TURNS, long, gun.rank > 3 ? 2 : 1, (o) => {
        if (!n) touched(g, c, me, gun, o, harm)
        push.add(o)
        g.hurt(o, harm, me, BULLET, gun.k)
      })
      for (const o of push) {
        const d = far(o.x - x, o.y - y) || 1, ax = (o.x - x) / d, ay = (o.y - y) / d
        if (gun.gold) for (const e of g.dead) if (e !== o && !push.has(e) && far(e.x - o.x - ax * 0.8, e.y - o.y - ay * 0.8) < 0.8) {
          shove(g, e, ax, ay, 1)
          g.hurt(e, harm * 2, me, BULLET, gun.k)
        }
        for (let n = 0; n < 3; n++) shove(g, o, ax, ay, 0.42 * (1.3 - d / (long * 1.3)))
      }
      break
    }
    case 'rifle': {
      const hit = line(dir, reach, 5 + gun.rank, (o, n) => {
        if (!n) touched(g, c, me, gun, o, harm)
        g.hurt(o, harm * (1 + 0.2 * n), me, BULLET, gun.k)
      }, gun.side === 0)
      if (gun.gold) for (const [n, o] of hit.reverse().entries()) g.hurt(o, harm * (1 + 0.2 * n), me, BULLET, gun.k)
      break
    }
    case 'tommy': {
      if (gun.side === 0) gun.cool -= Math.min(0.9, gun.count % 90 * 0.01)
      const off = g.any(5) - 2
      line((dir + off + TURNS) % TURNS, reach, 1, (o) => {
        touched(g, c, me, gun, o, harm)
        if (gun.side === 1 && gun.count % 4 === 0) {
          o.stun = Math.max(o.stun, 7)
          shove(g, o, dx, dy, 0.16)
        }
        g.hurt(o, harm, me, BULLET, gun.k)
      })
      break
    }
    case 'crossbow': fly('bolt', 1, Math.ceil(reach), 2 + floor(gun.rank / 2), gun.side + 1); break
    case 'flare': {
      // To where most of them are
      let best = z, most = 0
      for (const o of g.dead) if (seen(g, o) && far(o.x - x, o.y - y) < reach) {
        let n = 0
        for (const e of g.dead) if (far(e.x - o.x, e.y - o.y) < 2.5) n++
        if (n > most) [most, best] = [n, o]
      }
      const ticks = 10
      g.shots.push({ k: 'flare', x, y, dx: (best.x - x) / ticks, dy: (best.y - y) / ticks, left: ticks, harm, by: me, gun: gun.k, a: gun.side, b: gun.gold ? 1 : 0, hit: [] })
      g.say('pop', x, y)
      break
    }
    case 'burner': {
      const wide = gun.side === 1 ? 12 : 7, long = (it.reach + 0.3) * (gun.side === 0 ? 1.4 : 1)
      if (gun.count % 2 === 0) g.say('flames', x, y, dir, long, wide)
      for (const o of g.dead) {
        const d = far(o.x - x, o.y - y)
        if (d > long || !seen(g, o) || (d > 0.6 && apart(facing(o.x - x, o.y - y), dir) > wide)) continue
        if (!o.wet || o.k === Z.scarecrow) o.burn = Math.max(o.burn, gun.gold ? 120 : 45)
        if (gun.count % 12 === 0) touched(g, c, me, gun, o, harm)
        g.hurt(o, o.wet ? harm * 0.4 : harm, me, HEAT, gun.k)
        if (gun.gold) for (const e of g.dead) if (!e.burn && !e.wet && far(e.x - o.x, e.y - o.y) < 1.2 && g.rnd() < 0.1) e.burn = 90
      }
      for (let n = 1; n < long; n++) {
        const i = g.at(x + dx * n, y + dy * n)
        if (g.hole[i] === OIL || g.bodies[i]! > 0) g.ignite(i, g.hole[i] === OIL ? 110 : 30)
      }
      break
    }
    case 'hose': {
      const rain = gun.side === 1, strong = (gun.side === 0 ? 0.3 : 0.17) * (1 + 0.15 * (gun.rank - 1))
      if (gun.count % 2 === 0) g.say('spray', x, y, dir, reach, rain ? 1 : 0)
      for (const o of g.dead) {
        const ex = o.x - x, ey = o.y - y, d = far(ex, ey) || 1
        if (d > (rain ? 4.2 : reach) || !seen(g, o)) continue
        const along = ex * dx + ey * dy, side = Math.abs(ex * dy - ey * dx)
        if (!rain && (along < 0 || side > 0.75)) continue
        o.wet = RATE * 7
        o.burn = 0
        if (gun.count % 12 === 0) touched(g, c, me, gun, o, harm)
        if (!o.free) shove(g, o, rain ? ex / d : dx, rain ? ey / d : dy, strong)
        g.hurt(o, harm, me, BULLET, gun.k)
      }
      for (let n = 1; n < reach; n++) {
        const i = g.at(x + dx * n, y + dy * n)
        g.fire[i] = 0
        if (g.hole[i] === DRY && gun.count % 12 === 0) {
          g.hole[i] = WATER
          g.count('water')
          g.fresh.add(i)
        }
        if (gun.gold && g.bodies[i]! > 0 && g.hole[i] && gun.count % 20 === 0) {
          g.bodies[i] = 0
          g.fresh.add(i)
          g.say('splash', i % W + 0.5, floor(i / W) + 0.5)
        }
        if (!g.hole[i]) g.wet[i] = Math.max(g.wet[i]!, RATE * 4)
      }
      break
    }
    case 'spark': {
      let from: { x: number; y: number } = c, o = target(g, x, y, reach, dir, 9), jumps = 2 + floor(gun.rank / 2) + (gun.side === 0 ? 3 : 0)
      const done: Body[] = []
      while (o && jumps-- > 0) {
        g.say('zap', from.x, from.y, o.x, o.y)
        done.push(o)
        const wet = o.wet > 0
        o.shock = 6
        if (!o.free) o.stun = Math.max(o.stun, DEAD[o.k]!.heavy ? 4 : gun.side === 1 ? 26 : 10)
        if (done.length === 1) touched(g, c, me, gun, o, harm)
        from = { x: o.x, y: o.y }
        g.hurt(o, harm * (wet ? 1.5 : 1), me, SHOCK, gun.k)
        // Far through the wet ones, hardly at all through dry air
        o = target(g, from.x, from.y, 3.6, -1, 0, true, e => done.includes(e) || (!e.wet && far(e.x - from.x, e.y - from.y) > 1.6))
      }
      break
    }
    case 'thumper': {
      const d = Math.min(far(z.x - x, z.y - y), reach), ticks = Math.max(4, floor(d * 1.5))
      g.shots.push({ k: 'grenade', x, y, dx: dx * d / ticks, dy: dy * d / ticks, left: ticks, harm, by: me, gun: gun.k, a: ticks, b: gun.side === 0 ? 1 : 0, hit: [] })
      g.say('pop', x, y)
      break
    }
    case 'harpoon': {
      const hooked: Body[] = [], most = gun.gold ? 5 : gun.side === 0 ? 2 : 1
      line(dir, reach + (gun.side === 1 ? 4 : 0), most, o => void hooked.push(o), true)
      for (const o of hooked) {
        touched(g, c, me, gun, o, harm)
        g.say('hook', x, y, o.x, o.y)
        if (isBoss(o.k)) o.stuck = Math.max(o.stuck, 20)
        else {
          const d = far(o.x - x, o.y - y), step = Math.max(0, d - 1.5) * (DEAD[o.k]!.heavy ? 0.5 : 1)
          // Step by step, so a ditch on the way catches them
          for (let n = 0; n < 10 && !o.stuck; n++) shove(g, o, (x - o.x) / (far(o.x - x, o.y - y) || 1), (y - o.y) / (far(o.x - x, o.y - y) || 1), step / 10 * (DEAD[o.k]!.heavy ? 3.3 : 1))
          o.stun = Math.max(o.stun, 14)
        }
        g.hurt(o, harm, me, BLADE, gun.k)
      }
      break
    }
    case 'nails':
      line((dir + g.any(3) - 1 + TURNS) % TURNS, reach, 1, (o) => {
        touched(g, c, me, gun, o, harm)
        if (gun.side === 1 && !o.free) o.glue = Math.max(o.glue, 20)
        g.hurt(o, harm, me, BULLET, gun.k)
        let best = -1, worst = 1
        for (const t of g.things) {
          const part = PARTS[g.kind[t]!]!
          if (part.hp && g.hp[t]! < part.hp && g.hp[t]! / part.hp < worst && far(t % W - o.x, floor(t / W) - o.y) < 4) [worst, best] = [g.hp[t]! / part.hp, t]
        }
        if (best >= 0) {
          g.hp[best] = Math.min(PARTS[g.kind[best]!]!.hp, g.hp[best]! + (gun.side === 0 ? 9 : 4) + gun.rank)
          if (gun.count % 5 === 0) g.say('mend', best % W + 0.5, floor(best / W) + 0.5)
        }
        if (gun.gold && gun.count % 14 === 0) {
          const i = g.at(x + dx * 2.2, y + dy * 2.2)
          if (!g.hole[i] && !g.kind[i] && !g.thing[i] && !g.plan[i] && g.ground[i] !== SEA && g.first[i]! < 0 && !g.crew.some(o => g.at(o.x, o.y) === i)) g.place(i, P.fence!, dir, me)
        }
      })
      break
    case 'elephant': {
      line(dir, reach, 3, (o, n) => {
        if (!n) touched(g, c, me, gun, o, harm)
        o.stun = Math.max(o.stun, isBoss(o.k) ? 45 : 20)
        for (let k = 0; k < 3; k++) shove(g, o, dx, dy, gun.side === 1 ? 1.4 : 0.8)
        g.hurt(o, harm * (gun.side === 1 ? 1.3 : 1), me, BULLET, gun.k)
      })
      if (gun.gold) for (let n = 1; n < reach; n++) g.fear[g.at(x + dx * n, y + dy * n)] = RATE * 5
      const bx = x - dx * 0.8, by = y - dy * 0.8
      if (g.habit(c, 'patient') < 3 && g.free(g.at(bx, by))) {
        c.x = bx
        c.y = by
      }
      break
    }
    case 'bees': {
      const many = 3 + floor(gun.rank / 2) + (gun.side === 0 ? 3 : 0)
      for (let n = 0; n < many; n++) fly('bee', 0.42, RATE * 5, gun.side === 1 ? 7 : 4, 0, (dir + n * 5 - many * 2 + TURNS * 2) % TURNS)
      g.say('buzz', x, y)
      break
    }
    default: fly('record', 0.72, RATE * 5, (gun.side === 1 ? 9 : 4) + gun.rank, gun.side === 0 ? 1 : 0)
  }
}

/** What flies: bolts, grenades, bottles, bees, records, milk. */
export function shots(g: Dig) {
  if (!g.shots.length) return
  for (const s of g.shots) {
    s.left--
    const c = g.crew[s.by], gun = c?.guns.find(({ k }) => k === s.gun)
    if (s.k === 'bee') {
      let best: Body | undefined, most = -99
      for (const z of g.dead) if (!z.under && !z.asleep && z.hp > 0 && !s.hit.includes(z.id)) {
        const d = far(z.x - s.x, z.y - s.y), smell = (z.k === Z.milkman ? 5 : 0) + (z.wet ? 2 : 0) + (flies(z.k) ? 6 : 0) - d
        if (d < 8 && smell > most) [most, best] = [smell, z]
      }
      if (best) {
        const d = far(best.x - s.x, best.y - s.y) || 1
        s.dx = s.dx * 0.7 + (best.x - s.x) / d * 0.15
        s.dy = s.dy * 0.7 + (best.y - s.y) / d * 0.15
        if (d < 0.5) {
          g.hurt(best, s.harm * (gun?.side === 1 ? 1.7 : 1), s.by, STING, s.gun)
          if (c && gun && s.a % 4 === 0) touched(g, c, s.by, gun, best, s.harm)
          s.hit = [best.id]
          if (--s.a <= 0) s.left = 0
        }
      }
      s.x += s.dx
      s.y += s.dy
      continue
    }
    if (s.k === 'record') {
      const i = g.at(s.x + s.dx, s.y), j = g.at(s.x, s.y + s.dy), wall = (q: number) => g.thing[q]! > 0 || PARTS[g.kind[q]!]!.solid || !inside(q % W, floor(q / W)) || (g.hole[g.at(s.x, s.y)]! > 0 && !g.hole[q])
      const before = s.a
      if (wall(i)) {
        s.dx = -s.dx
        s.a--
      }
      if (wall(j)) {
        s.dy = -s.dy
        s.a--
      }
      if (s.a < before) {
        s.hit = []
        g.say('clack', s.x, s.y)
        if (gun?.gold && g.hole[g.at(s.x, s.y)]) {
          s.a = before
          s.left = Math.max(s.left, RATE * 2)
        }
      }
      if (s.a <= 0) s.left = 0
      s.x += s.dx
      s.y += s.dy
      strike(g, s, 0.55, c, gun, s.b ? 1.6 : 1, 99)
      continue
    }
    s.x += s.dx
    s.y += s.dy
    const i = g.at(s.x, s.y)
    if (s.k === 'bolt' || s.k === 'nail') {
      if (strike(g, s, 0.55, c, gun, 1, s.a) || (g.thing[i] && g.thing[i]! > 1) || (PARTS[g.kind[i]!]!.solid && !PARTS[g.kind[i]!]!.low)) s.left = 0
      if (s.left <= 0 && gun?.gold) {
        // A line from the last bolt to this one
        const last = g.zones.find(zone => zone.k === 'bolt' && zone.by === s.by)
        if (last && far(last.x - s.x, last.y - s.y) < 12) {
          const d = far(last.x - s.x, last.y - s.y), n = Math.ceil(d * 1.5)
          for (let q = 0; q <= n; q++) g.trip[g.at(s.x + (last.x - s.x) * q / n, s.y + (last.y - s.y) * q / n)] = RATE * 9
          g.say('wire', s.x, s.y, last.x, last.y)
        }
        g.zones = g.zones.filter(zone => zone !== last)
        g.zones.push({ k: 'bolt', x: s.x, y: s.y, r: 0, left: RATE * 9, by: s.by, a: 0 })
      }
      continue
    }
    if (s.left <= 0) land(g, s, c, gun)
  }
  g.shots = g.shots.filter(({ left }) => left > 0)
}
/** Hits whoever it touches, each of them once. Returns true when it has had enough. */
function strike(g: Dig, s: Shot, wide: number, c: Crew | undefined, gun: Weapon | undefined, times: number, most: number) {
  const i = g.at(s.x, s.y)
  for (const d of [0, 1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]) {
    for (let n = g.first[i + d] ?? -1; n >= 0; n = g.next[n]!) {
      const z = g.dead[n]
      if (!z || z.hp <= 0 || z.under || z.asleep || s.hit.includes(z.id) || far(z.x - s.x, z.y - s.y) > wide + (DEAD[z.k]!.heavy ? 0.3 : 0)) continue
      s.hit.push(z.id)
      if (c && gun) touched(g, c, s.by, gun, z, s.harm)
      if (s.k === 'bolt') {
        if (s.b === 1 && !z.free) z.glue = Math.max(z.glue, 45)
        if (s.b === 2 && !z.wet) z.burn = Math.max(z.burn, 60)
      }
      g.hurt(z, s.harm * times, s.by, s.k === 'record' ? BLADE : BULLET, s.gun)
      if (s.hit.length >= most) return true
    }
  }
  return false
}
/** Something thrown comes down. */
function land(g: Dig, s: Shot, c: Crew | undefined, gun: Weapon | undefined) {
  const { x, y } = s, i = g.at(x, y), pyro = c ? g.habit(c, 'pyro') : 0, zone = (k: string, r: number, left: number, a = 0) => void g.zones.push({ k, x, y, r, left, by: s.by, a })
  const burn = (r: number, ticks: number, kind = false) => {
    for (let b = -Math.ceil(r); b <= r; b++) for (let a = -Math.ceil(r); a <= r; a++) if (far(a, b) <= r) {
      const j = g.at(x + a, y + b)
      if (!(kind && g.kind[j])) g.ignite(j, ticks - g.any(20), pyro)
    }
  }
  switch (s.k) {
    case 'grenade':
      g.blast(x, y, 1.7 + (gun && gun.rank > 3 ? 0.4 : 0), s.harm * (gun?.side === 1 ? 1.45 : 1), s.by, 0, s.gun)
      for (const z of g.dead) if (c && gun && z.hp > 0 && far(z.x - x, z.y - y) < 1.6) {
        touched(g, c, s.by, gun, z, s.harm)
        break
      }
      if (gun?.gold) for (const d of [0, 1, W]) {
        const j = i + d
        if (!g.kind[j] && !g.plan[j] && g.ground[j] !== CONCRETE && g.ground[j] !== STONE && !g.crew.some(o => far(o.x - j % W - 0.5, o.y - floor(j / W) - 0.5) < 1.5)) g.dig(j)
      }
      if (s.b) g.shots.push({ ...s, b: 0, left: 7, dx: s.dx * 0.7, dy: s.dy * 0.7, a: 7, hit: [] })
      break
    case 'petrol': burn(1.6, 100); g.say('smash', x, y); break
    case 'dropped': burn(c && g.pair(c, 'butter', 'pyro') ? 2 : 1.1, 70, !!c && g.habit(c, 'butter') > 2); g.say('smash', x, y); break
    case 'dynamite': {
      if (g.lightFuse(x, y)) break
      g.blast(x, y, 2.3, 130, s.by, 60)
      g.count('dynamite')
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const j = g.at(x + a, y + b)
        if (g.kind[j] || g.plan[j] || g.ground[j] === CONCRETE || (a && b && g.rnd() < 0.5)) continue
        const was = g.hole[j]
        if (g.thing[j] && g.thing[j] !== ROCK) g.thing[j] = 0
        g.dig(j)
        if (!was && g.hole[j]) g.stock[0]!++
      }
      break
    }
    case 'alarm': zone('alarm', 11, RATE * (c && g.is(c, 'ringer') ? 16 : 8)); g.say('alarm', x, y); break
    case 'glue':
      for (const z of g.dead) if (!z.under && !flies(z.k) && far(z.x - x, z.y - y) < 2) z.glue = Math.max(z.glue, RATE * 5)
      zone('glue', 1.9, RATE * 9)
      g.say('splat', x, y)
      break
    case 'smoke': zone('smoke', 3.6, RATE * 9); g.say('puff', x, y); break
    case 'ice':
      for (const z of g.dead) if (!z.under && far(z.x - x, z.y - y) < 2.4) {
        z.cold = Math.max(z.cold, RATE * (z.wet ? 7 : 3))
        if (z.wet && !z.free) z.stun = Math.max(z.stun, RATE * (isBoss(z.k) ? 1 : 4))
        g.hurt(z, 6, s.by, COLD)
      }
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const j = g.at(x + a, y + b)
        g.fire[j] = 0
        if (g.hole[j] === WATER) {
          g.ice[j] = RATE * 25
          g.fresh.add(j)
        }
      }
      g.say('freeze', x, y)
      break
    case 'buried': zone('buried', 1.6, 99999); break
    case 'flare': {
      const noon = s.b > 0
      zone(noon ? 'noon' : 'flare', noon ? 4.2 : 3.6, RATE * (s.a === 0 ? 9 : 6), s.a)
      if (s.a === 1) burn(0.9, 60)
      g.say('light', x, y)
      for (const z of g.dead) if (!z.under && far(z.x - x, z.y - y) < 1) {
        if (c && gun) touched(g, c, s.by, gun, z, s.harm)
        g.hurt(z, s.harm, s.by, HEAT, s.gun)
      }
      break
    }
    case 'milk': {
      g.say('splat', x, y)
      const open = !g.roof[i]
      if (open) for (const o of g.crew) if (!o.down && o.under < 0 && far(o.x - x, o.y - y) < 1.1 && g.hole[g.at(o.x, o.y)] !== BOARDS) g.harm(o, s.harm, Z.milkman!)
      break
    }
    case 'ball': {
      g.say('thud', x, y)
      for (const z of g.dead) if (!z.under && far(z.x - x, z.y - y) < 1.5) {
        z.stun = Math.max(z.stun, 10)
        g.hurt(z, s.harm, -1, BANG)
      }
      break
    }
    default:
      // A mortar
      g.blast(x, y, 1.9, s.harm, -1, 0)
  }
}

const TURRET_EVERY: Record<number, number> = { [P.nest!]: 11, [P.crank!]: 3, [P.hosegun!]: 3, [P.coil!]: 18, [P.flame!]: 3, [P.mortar!]: 50, [P.search!]: 6, [P.net!]: 10, [P.catapult!]: 56 }
/** They shoot by themselves, as long as they have what they need. `load` is how long until the next time; below zero it is charged. */
export function turrets(g: Dig) {
  if (!g.dead.length) return
  for (const t of g.things) {
    const k = g.kind[t]!, every = TURRET_EVERY[k]
    if (!every) continue
    if (g.load[t]! > 0) {
      g.load[t]!--
      continue
    }
    const charged = g.load[t]! < 0, x = t % W + 0.5, y = floor(t / W) + 0.5, part = PARTS[k]!, reach = Math.min(part.reach!, fogged(g) ? 7 : 99)
    const hurt = (z: Body, much: number, how: number) => g.hurt(z, much * (charged ? 2 : 1), -1, how)
    // Whoever stands in a light is picked first.
    const pick = (aim = -1, wide = 0, least = 0) => {
      const lit = g.zones.length || g.things.length ? target(g, x, y, reach, aim, wide, true, z => !z.mark || far(z.x - x, z.y - y) < least) : undefined
      return lit ?? target(g, x, y, reach, aim, wide, true, z => far(z.x - x, z.y - y) < least)
    }
    const fed = () => g.close(P.store!, x, y, PARTS[P.store!]!.reach!)
    let shot = false
    if (k === P.nest) {
      const z = fed() ? pick(g.dir[t]!, 9) : undefined
      if (z) {
        shot = true
        g.say('turret', k, x, y, z.x, z.y)
        hurt(z, 16, BULLET)
      }
    } else if (k === P.crank) {
      const hand = g.near(x, y, 1.7), z = hand ? pick() : undefined
      if (z) {
        shot = true
        g.say('turret', k, x, y, z.x, z.y)
        hurt(z, 9.5, BULLET)
        const behind = target(g, z.x, z.y, 1.2, -1, 0, true, o => o === z)
        if (behind) hurt(behind, 5, BULLET)
      }
    } else if (k === P.hosegun) {
      const z = target(g, x, y, reach, -1, 0, true, z => z.wet > 60)
        ?? pick()
      if (z) {
        shot = true
        const d = far(z.x - x, z.y - y) || 1, dx = (z.x - x) / d, dy = (z.y - y) / d
        g.say('turret', k, x, y, z.x, z.y)
        for (const o of g.dead) {
          const along = (o.x - x) * dx + (o.y - y) * dy, side = Math.abs((o.x - x) * dy - (o.y - y) * dx)
          if (along < 0 || along > reach || side > 0.7 || o.under) continue
          o.wet = RATE * 8
          o.burn = 0
          if (!o.free) shove(g, o, dx, dy, 0.13)
        }
      }
    } else if (k === P.coil) {
      let z = g.powered(t) ? target(g, x, y, reach, -1, 0, true, z => !z.wet) ?? pick() : undefined, from = { x, y: y - 1.6 }, jumps = charged ? 9 : 5
      const done: Body[] = []
      while (z && jumps-- > 0) {
        shot = true
        g.say('zap', from.x, from.y, z.x, z.y)
        done.push(z)
        z.shock = 6
        if (!z.free) z.stun = Math.max(z.stun, DEAD[z.k]!.heavy ? 3 : 9)
        from = { x: z.x, y: z.y }
        hurt(z, z.wet ? 24 : 15, SHOCK)
        const here = from
        z = target(g, here.x, here.y, 3.4, -1, 0, true, o => done.includes(o) || (!o.wet && far(o.x - here.x, o.y - here.y) > 1.3))
      }
    } else if (k === P.flame) {
      const z = g.stock[FUEL]! > 0 ? pick() : undefined
      if (z) {
        shot = true
        const dir = facing(z.x - x, z.y - y)
        g.say('flames', x, y, dir, reach, 11)
        for (const o of g.dead) {
          const d = far(o.x - x, o.y - y)
          if (d > reach || o.under || (d > 0.6 && apart(facing(o.x - x, o.y - y), dir) > 11)) continue
          if (!o.wet) o.burn = Math.max(o.burn, 45)
          hurt(o, o.wet ? 2 : 4, HEAT)
        }
        for (let n = 1; n < reach; n++) {
          const j = g.at(x + COS[dir]! * n, y + SIN[dir]! * n)
          if (g.hole[j] === OIL || g.bodies[j]! > 0) g.ignite(j, 60)
        }
        // A fuel for about eleven seconds of fire
        if (g.rnd() < 0.018) g.stock[FUEL]!--
      }
    } else if (k === P.mortar || k === P.catapult) {
      const body = k === P.catapult ? corpse(g, x, y) : -1
      if (k === P.mortar ? !fed() : body < 0) continue
      // Where most of them stand, never close by
      let best: Body | undefined, most = 1
      for (const z of g.dead) {
        const d = far(z.x - x, z.y - y)
        if (d > reach || d < 4.5 || z.under || z.asleep || flies(z.k)) continue
        let n = isBoss(z.k) ? 6 : 1
        for (const o of g.dead) if (far(o.x - z.x, o.y - z.y) < 1.8) n++
        if (n > most) [most, best] = [n, z]
      }
      if (best) {
        shot = true
        const ticks = 20
        g.shots.push({ k: k === P.mortar ? 'shell' : 'ball', x, y: y - 0.5, dx: (best.x - x) / ticks, dy: (best.y - y + 0.5) / ticks, left: ticks, harm: (k === P.mortar ? 70 : 62) * (charged ? 2 : 1), by: -1, gun: -1, a: ticks, b: 0, hit: [] })
        g.say('lob', x, y, k)
        if (body >= 0) {
          g.bodies[body]!--
          g.fresh.add(body)
          g.count('slung')
        }
      }
    } else if (k === P.search) {
      if (!g.powered(t)) continue
      const z = pick()
      if (z) {
        shot = true
        for (const o of g.dead) if (!o.under && far(o.x - z.x, o.y - z.y) < 1.9) o.mark = Math.max(o.mark, 22)
        g.dir[t] = facing(z.x - x, z.y - y)
        g.hp[t] = Math.max(1, g.hp[t]!)
        g.say('beam', x, y, z.x, z.y)
      }
    } else if (k === P.net) {
      const z = g.dead.find(o => flies(o.k) && o.hp > 0 && far(o.x - x, o.y - y) < reach)
      if (z) {
        shot = true
        g.say('net', x, y, z.x, z.y)
        hurt(z, 24, STING)
      }
    }
    if (shot) g.load[t] = charged ? 3 : every
  }
}
function corpse(g: Dig, x: number, y: number) {
  let best = -1, close = 8
  const i = g.at(x, y)
  for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) {
    const j = i + b * W + a
    if (!(g.bodies[j]! > 0)) continue
    // Full ditches first
    const d = far(a, b) - g.bodies[j]!
    if (d < close) [close, best] = [d, j]
  }
  return best
}

/** What lies and waits. Their `load` is how long until they work again. */
export function traps(g: Dig) {
  for (const t of g.things) {
    const k = g.kind[t]!
    if (k !== P.rake && k !== P.jaws && k !== P.spring && k !== P.mine && k !== P.log && k !== P.cans) continue
    if (g.load[t]! > 0 && k !== P.log) {
      g.load[t]!--
      continue
    }
    const x = t % W + 0.5, y = floor(t / W) + 0.5
    if (k === P.cans) {
      let heard = false
      for (const z of g.dead) if (!z.under && !flies(z.k) && !z.asleep && far(z.x - x, z.y - y) < 3) {
        if (z.mark < 20) heard = true
        z.mark = Math.max(z.mark, RATE * 3)
        if (far(z.x - x, z.y - y) < 0.7 && !DEAD[z.k]!.heavy && z.stun <= 0) z.stun = 9
      }
      if (heard) g.say('cans', x, y)
      g.load[t] = 8
      continue
    }
    if (k === P.log) {
      if (g.load[t]) continue
      // It waits until the lane is full.
      const dir = g.dir[t]!, dx = COS[dir]!, dy = SIN[dir]!
      let n = 0
      for (const z of g.dead) {
        const along = (z.x - x) * dx + (z.y - y) * dy, side = Math.abs((z.x - x) * dy - (z.y - y) * dx)
        if (along > 0.5 && along < 11 && side < 1.2 && !z.under && !flies(z.k)) n += DEAD[z.k]!.heavy ? 3 : 1
      }
      if (n < 6) continue
      g.load[t] = 1
      g.zones.push({ k: 'log', x, y, r: 1.3, left: 26, by: dir, a: 0 })
      g.say('log', x, y)
      continue
    }
    let on: Body | undefined
    for (let n = g.first[t]!; n >= 0; n = g.next[n]!) {
      const z = g.dead[n]
      if (z && z.hp > 0 && !z.under && !flies(z.k) && !z.asleep && (k !== P.jaws || DEAD[z.k]!.heavy || g.rnd() < 0.02)) on = z
    }
    if (!on) continue
    if (k === P.rake) {
      g.load[t] = 22
      on.stun = Math.max(on.stun, 20)
      g.say('rake', x, y)
      g.count('raked')
      g.hurt(on, 9, -1, BLADE)
    } else if (k === P.jaws) {
      g.load[t] = RATE * 24
      on.stun = Math.max(on.stun, RATE * 6)
      g.say('jaws', x, y)
      g.hurt(on, 30, -1, BLADE)
    } else if (k === P.spring) {
      g.load[t] = 34
      const dir = g.dir[t]!
      g.say('spring', x, y, dir)
      for (let n = g.first[t]!, most = 0; n >= 0 && most < 4; n = g.next[n]!, most++) {
        const z = g.dead[n]
        if (!z || z.under || flies(z.k)) continue
        z.stun = Math.max(z.stun, 12)
        for (let s = 0; s < 7; s++) shove(g, z, COS[dir]!, SIN[dir]!, DEAD[z.k]!.heavy ? 1.3 : 0.5)
        g.hurt(z, 8, -1, BLADE)
      }
    } else {
      g.remove(t)
      g.blast(x, y, 2, 190, -1, 0)
    }
  }
}

/** What stays for a while: fire on the ground, smoke, flares, swarms. */
export function zones(g: Dig) {
  // Fire, water, ice and lines that wear off. A strip of the map each tick is enough for the slow ones.
  for (let i = g.tick % 3; i < g.fire.length; i += 3) {
    if (g.fire[i]! > 0) {
      g.fire[i] = Math.max(0, g.fire[i]! - 3)
      if (g.kind[i] === P.fence || g.kind[i] === P.gate || g.kind[i] === P.catapult) g.batter(i, 4)
      if (g.hole[i] === OIL && g.fire[i]! > 0 && g.tick % 9 < 3) for (const d of [1, -1, W, -W]) if (g.hole[i + d] === OIL && !g.fire[i + d]) g.ignite(i + d, 110)
      if (g.fire[i] === 0) {
        if (g.hole[i] === OIL) g.hole[i] = DRY
        if (g.bodies[i]) {
          g.count('burnedBodies', g.bodies[i])
          g.bodies[i] = 0
        }
        g.bridge[i] = 0
        if (g.hole[i] === TRAPDOOR) g.hole[i] = DRY
        g.fresh.add(i)
      }
    }
    if (g.wet[i]! > 0) g.wet[i] = Math.max(0, g.wet[i]! - 3)
    if (g.trip[i]! > 0) g.trip[i] = Math.max(0, g.trip[i]! - 3)
    if (g.fear[i]! > 0) g.fear[i] = Math.max(0, g.fear[i]! - 3)
    if (g.card === C.frost && g.phase === 'night' && g.hole[i] === WATER) {
      if (!g.ice[i]) g.freeze(i)
    } else if (g.ice[i]! > 0) {
      g.ice[i] = Math.max(0, g.ice[i]! - 3)
      if (!g.ice[i]) g.fresh.add(i)
    }
  }
  for (const c of g.crew) {
    if (c.down || c.under >= 0) continue
    const shock = g.habit(c, 'static'), drop = g.habit(c, 'butter')
    if (shock && g.tick % 12 === 0) {
      const live = g.pair(c, 'static', 'boots') || g.pair(c, 'boots', 'static'), most = shock > 2 ? 5 : 2
      let n = 0
      for (const z of g.dead) if (z.wet > 0 && !z.under && n < most && far(z.x - c.x, z.y - c.y) < (live ? 4 : 2.4)) {
        n++
        z.shock = 6
        g.say('zap', c.x, c.y, z.x, z.y)
        g.hurt(z, 9 + 6 * shock, g.crew.indexOf(c), SHOCK)
      }
    }
    if (drop && g.tick % (RATE * (drop > 1 ? 7 : 12)) === 0 && target(g, c.x, c.y, 3, -1, 0)) g.shots.push({ k: 'dropped', x: c.x, y: c.y, dx: -COS[c.look]! * 0.16, dy: -SIN[c.look]! * 0.16, left: 9, harm: 0, by: g.crew.indexOf(c), gun: -1, a: 9, b: 0, hit: [] })
  }
  if (!g.zones.length) return
  for (const zone of g.zones) {
    zone.left--
    if (zone.k === 'glue') {
      if (g.tick % 5 === 0) for (const z of g.dead) if (!z.under && !flies(z.k) && !z.free && far(z.x - zone.x, z.y - zone.y) < zone.r) z.glue = Math.max(z.glue, 10)
    } else if (zone.k === 'flare' || zone.k === 'noon') {
      for (const z of g.dead) if (far(z.x - zone.x, z.y - zone.y) < zone.r) z.mark = Math.max(z.mark, 4)
    } else if (zone.k === 'queen') {
      if (g.tick % 8 === 0) {
        const z = target(g, zone.x, zone.y, zone.r, -1, 0, true)
        if (z) {
          g.say('sting', z.x, z.y)
          g.hurt(z, 11, zone.by, STING)
        }
      }
    } else if (zone.k === 'buried') {
      if (g.tick % 5) continue
      let n = 0
      for (const z of g.dead) if (!z.under && !flies(z.k) && !z.asleep && far(z.x - zone.x, z.y - zone.y) < 1.7) n += DEAD[z.k]!.heavy ? 3 : 1
      if (n < 4) continue
      zone.left = 0
      g.blast(zone.x, zone.y, 2.4, 110, zone.by, 0)
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const j = g.at(zone.x + a, zone.y + b)
        if (far(a, b) < 2.3 && !g.kind[j] && !g.plan[j] && g.ground[j] !== CONCRETE) g.dig(j)
      }
    } else if (zone.k === 'log') {
      const dx = COS[zone.by]!, dy = SIN[zone.by]!
      zone.x += dx * 0.45
      zone.y += dy * 0.45
      for (const z of g.dead) if (!z.under && !flies(z.k) && !z.asleep && far(z.x - zone.x, z.y - zone.y) < zone.r) {
        shove(g, z, dx, dy, 0.5)
        if (!z.shock) {
          z.shock = 8
          z.stun = Math.max(z.stun, 10)
          g.hurt(z, 46, -1, BLADE)
        }
      }
      if (g.thing[g.at(zone.x, zone.y)]) zone.left = 0
    }
  }
  g.zones = g.zones.filter(({ left }) => left > 0)
}
