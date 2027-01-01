import type { Clan, Furrow, Sprout } from './engine'
import { gap, near } from './ground'
import { TURN, type Order } from './room'
import { BEETLES, GATES, HERO, JACKET, KINDS, SEAM, SPUDLING, ZONE, ZONES } from './rules'

/** What the computer has on its mind between two ticks */
export interface Mind {
  /** Where it digs to */
  x?: number; y?: number
  until?: number
  /** Next time it thinks of troops and leaves */
  next?: number
  /** A sprout it already made up its mind about */
  judged?: number
  hunt?: number
  sx?: number; sy?: number; stuck?: number
}
/** Ticks between two ideas, for easy, fair and sharp */
const HASTE = [75, 48, 30]

/** The computer plays through the same mouse and keys, and only looks at what a player in its place could see. */
export function think(f: Furrow, clan: Clan): Order {
  const { mind } = clan, { act } = f.stage, { ground, rnd, tick } = f, skill = f.setup.skill, rival = f.clans[1 - clan.team]!
  const order: Order = [clan.order[0], clan.order[1], 0, clan.order[3], ...clan.done], lid = (x: number) => ground.lid(x)
  const go = (x: number, y: number, hold = 1) => {
    order[0] = Math.round(Math.max(-20, Math.min(1400, x * 8)))
    order[1] = Math.round(Math.max(-90, Math.min(400, y * 8)))
    order[2] = hold
  }
  const tap = (i: 4 | 5 | 6) => void (order[i] = (order[i] + 1) % TURN)
  const idea = tick >= (mind.next ?? 0)
  if (idea) mind.next = tick + HASTE[skill]! * (.7 + rnd() * .6)

  // A dead end or a stone: try somewhere else for a moment.
  if (tick % 40 === 0) {
    mind.stuck = clan.state === 'under' && mind.x !== undefined && near(mind.sx ?? 0, mind.sy ?? 0, clan.x, clan.y, .8) && gap(mind.x, mind.y!, clan.x, clan.y) > 2.5 ? tick + 39 : 0
    mind.sx = clan.x
    mind.sy = clan.y
    if (mind.stuck) {
      mind.x = Math.max(4, Math.min(f.wide - 4, clan.x + (rnd() < .5 ? -7 : 7)))
      mind.y = clan.y + (rnd() < .5 ? -1 : 1) * (3 + rnd() * 7)
    }
  }
  const dig = () => mind.x === undefined ? false : (go(mind.x, mind.y!), true)
  const plan = (x: number, y: number, ticks = 200) => {
    if (mind.stuck && mind.stuck > tick) return
    mind.x = Math.max(3, Math.min(f.wide - 3, x))
    mind.y = Math.min(39, y)
    mind.until = tick + ticks
  }
  const grow = (kind: number) => {
    order[3] = Math.max(0, f.choice.indexOf(kind))
    tap(4)
  }

  if (act === 0) return lesson()
  if (act === 5) return finale()
  if (clan.state === 'up') return above()
  if (act === 3) return truce()
  if (act === 4) return taproot()

  // ---- a duel for the hill
  const aim = act === 2 && f.heap ? f.heap.x : f.wide / 2, side = clan.team ? 1 : -1
  const mine = f.exits.filter(e => e.team === clan.team), leaves = f.sprouts.find(s => s.team === rival.team && s.id !== mind.judged)
  if (leaves && Math.abs(leaves.x - clan.x) < 12 && clan.sun < .35 && leaves.until - tick > 30) {
    // Real or fake? It has to guess, like anybody else.
    mind.judged = leaves.id
    if (rnd() < [.3, .5, .65][skill]!) {
      mind.hunt = leaves.id
      tap(6)
      go(leaves.x, 0)
      return order
    }
  }
  if (f.canFlood(clan) && clan.water >= 3 && tick % 24 === 0 && rnd() < .4) tap(4)
  else if (idea) {
    const near = mine.some(e => Math.abs(e.x - aim) < 13)
    // Its paws are never still: another way out, water, or a visit to the neighbours.
    if (!near) plan(aim + side * (3 + rnd() * 11) * (rnd() < .25 ? -.6 : 1), 0)
    else if (mind.x === undefined && rnd() < .3 + skill * .2) {
      const pocket = ground.pockets.filter(p => p.left > 0 && p.owner !== clan.team).sort((a, b) => gap(a.x, a.y, clan.x, clan.y) - gap(b.x, b.y, clan.x, clan.y))[0]
      if (pocket && clan.water < 7 && rnd() < .6) plan(pocket.x, pocket.y)
      else if (skill && rnd() < .2) plan(...ground.homes[rival.team]!, 320)
      else if (mine.length < 3) plan(aim + (rnd() * 2 - 1) * 16, 0)
    }
    if (clan.water >= 2 && mine.length) {
      const roll = rnd(), crowd = f.units.filter(u => u.team === clan.team).length
      if (roll < .16 && clan.water > 3) {
        go(aim + (rnd() * 2 - 1) * 14, 0, 0)
        tap(5)
        return order
      }
      const kind = f.choice[Math.floor(rnd() * f.choice.length)]!
      if (crowd < 20) grow(clan.water >= KINDS[kind]!.cost ? kind : SPUDLING)
      go(aim, 0, 0)
      return order
    }
    if (near && rnd() < .2 && clan.sun < .2) tap(6)
  }
  if (mind.until && tick > mind.until) mind.x = undefined
  if (mind.x !== undefined && near(mind.x, mind.y! < 1 ? lid(mind.x) + 2.2 : mind.y!, clan.x, clan.y, 1.4)) mind.x = undefined
  dig()
  return order

  function above(): Order {
    const beam = f.lights && tick > f.lights.at - 60
    const prey = f.sprouts.find(s => s.id === mind.hunt) ?? f.sprouts.find(s => !s.lesson && s.team === rival.team && !f.truce && s.id !== mind.judged && Math.abs(s.x - clan.x) < 14)
    const foes = f.units.filter(u => f.foes(u.team, clan.team) && u.state === 2), close = foes.filter(u => Math.abs(u.x - clan.x) < HERO.slamReach)
    const target: Pick<Sprout, 'x'> | undefined = prey ?? foes.sort((a, b) => Math.abs(a.x - clan.x) - Math.abs(b.x - clan.x))[0]
    go(target?.x ?? f.wide / 2, 0)
    const ready = tick - clan.slam > HERO.slam + (2 - skill) * 14
    if (ready && ((prey && Math.abs(prey.x - clan.x) < 3) || close.length > 1 || (close.length && rnd() < .05))) tap(4)
    if (beam || clan.sun > .72 || (!target && clan.sun > .3)) tap(6)
    return order
  }
  function lesson(): Order {
    const beat = Math.min(...f.clans.map(c => c.lesson)), [hx, hy] = ground.homes[clan.team]!, leaf = f.sprouts.find(s => s.lesson && s.team === BEETLES + 1 + clan.team)
    // It can take over a hero that stands on the hill, where nothing grows.
    if (beat < 2 && clan.state === 'up') {
      if (idea) tap(6)
    } else if (beat === 0 && f.stage.t > 60) go(hx + (clan.team ? -6 : 6), lid(hx) - 1)
    else if (beat === 1 && idea && clan.lesson === 1 && !f.units.some(u => u.team === clan.team)) grow(SPUDLING)
    else if (beat === 2 && leaf) {
      go(leaf.x, lid(leaf.x) + 4)
      if (clan.state === 'under' && Math.abs(leaf.x - clan.x) < 3 && idea) tap(6)
      else if (clan.state === 'up' && Math.abs(leaf.x - clan.x) < 3 && idea) tap(4)
    } else if (beat >= 2 && clan.state === 'up' && idea) tap(6)
    else if (beat === 3 && idea) {
      go(hx + (clan.team ? -10 : 10), hy, 0)
      tap(5)
    }
    return order
  }
  function truce(): Order {
    const beetles = f.units.filter(u => u.team === BEETLES), mine = f.exits.filter(e => e.team === clan.team)
    const wanted = (clan.team ? [GATES[2]!, GATES[1]! + 5] : [GATES[0]!, GATES[1]! - 5]).find(x => !mine.some(e => Math.abs(e.x - x) < 6))
    if (idea) {
      if (wanted !== undefined) plan(wanted, 0)
      if (clan.water >= 2 && mine.length) {
        grow(rnd() < .3 && clan.water > 3 ? JACKET : SPUDLING)
        go(GATES[Math.floor(rnd() * 3)]!, 0, 0)
        return order
      }
      if (beetles.length > 3 && !f.lights && clan.sun < .2 && mine.length) {
        tap(6)
        return order
      }
    }
    dig()
    return order
  }
  function taproot(): Order {
    const open = f.knots.filter(k => k.owner !== clan.team).sort((a, b) => gap(a.x, a.y, clan.x, clan.y) - gap(b.x, b.y, clan.x, clan.y)), here = open[0]
    if (f.canFlood(clan) && clan.water > 5 && idea) tap(4)
    else if (idea && clan.water > 2) grow(SPUDLING)
    if (here && !(mind.stuck && mind.stuck > tick)) go(here.x, here.y)
    else dig()
    if (skill === 0 && tick % 90 < 35) order[2] = 0
    return order
  }
  function finale(): Order {
    const machine = f.machine!, zone = ZONES[f.zone]!
    if (clan.state === 'up') {
      go(machine.x, 0)
      if (machine.radiator > tick && Math.abs(clan.x - machine.x) < 9) tap(4)
      else if (machine.radiator <= tick) tap(6)
      return order
    }
    if (f.step5 === 'join') {
      plan(near(clan.x, 0, SEAM, 0, 14) ? rival.x : SEAM, near(clan.x, 0, SEAM, 0, 14) ? rival.y : 27)
      dig()
      return order
    }
    if (idea && clan.water > 3) {
      grow(rnd() < .3 && f.route(clan.team) ? JACKET : SPUDLING)
      if (f.rockNear(clan)) order[4] = clan.done[0]
    }
    if (f.step5 === 'jam') {
      // The one who has seen the least sun goes.
      if (machine.radiator > tick + 30 && clan.sun < .6 && (rival.computer ? clan.sun <= rival.sun && (clan.sun < rival.sun || !clan.team) : rival.state === 'under' && tick % 90 > 60) && Math.abs(clan.x - machine.x) < 16 && idea) tap(6)
      else if (Math.abs(clan.x - machine.x) > 8) plan(machine.x, lid(machine.x) + 7)
      dig()
      return order
    }
    if (f.step5 === 'boulder') {
      const rock = ground.rocks.find(r => r.last)
      if (!rock) return order
      go(rock.x + (clan.team ? 1 : -1) * (rock.r + 2), rock.y)
      const other = tick - rival.pushed
      if (f.rockNear(clan) && ((other > 0 && other < 12) || (rival.computer && tick % 30 === 0))) tap(4)
      return order
    }
    if (machine.radiator > tick + 60 && Math.abs(clan.x - zone) < ZONE.half + 4 && clan.sun < .4 && (rival.state === 'under' || rival.computer) && clan.team === (f.zone + Math.floor(tick / 700)) % 2) {
      tap(6)
      return order
    }
    const spike = machine.spikes.find(s => !s.done && Math.abs(s.x - clan.x) < 3)
    if (spike && skill) {
      go(clan.x + (spike.x > clan.x ? -6 : 6), clan.y)
      return order
    }
    const rock = ground.rocks.find(r => r.hp && !r.last && Math.abs(r.x - zone) < ZONE.half && (r.x < zone) === (clan.team === 0)) ?? ground.rocks.find(r => r.hp && !r.last && Math.abs(r.x - zone) < ZONE.half)
    if (rock && f.rockNear(clan)) {
      if (tick % 16 === 0) tap(4)
      return order
    }
    if (idea || mind.x === undefined || near(mind.x, mind.y!, clan.x, clan.y, 1.5)) {
      if (rock && rnd() < .5) plan(rock.x, rock.y)
      else {
        let most = 1, best: [number, number] = [zone, lid(zone) + 8]
        for (let i = 0; i < 8; i++) {
          const x = zone + (rnd() * 2 - 1) * (ZONE.half - 1), y = lid(x) + ZONE.top + 1.5 + rnd() * (ZONE.deep - ZONE.top - 3), score = ground.soil[ground.at(x, y)]! - gap(x, y, clan.x, clan.y) * 5
          if (score > most) {
            most = score
            best = [x, y]
          }
        }
        plan(...best)
      }
    }
    dig()
    return order
  }
}
