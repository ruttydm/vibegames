import { COAL, DECKS, DOWN, FRY, JUMP, LADDER, LEFT, MASH, RACKS, RIGHT, STARCH, STATIONS, THROW, TOTS, TRAPS, UP, USE, WIDE, deckOf, type StationId } from './plan'
import type { HeavyStarch } from './engine'

// The computer's potato presses the same keys as yours and runs the same ladders.
const SKILLS = [{ wait: 52, miss: 45, idle: 34 }, { wait: 30, miss: 22, idle: 14 }, { wait: 16, miss: 8, idle: 3 }]

/** Keys that bring a potato to a spot, or 0 when it is there */
function walk(game: HeavyStarch, team: number, deck: number, x: number, reach: number) {
  const b = game.pilots[team]!.body, here = deckOf(b.y)
  if (b.ladder) {
    const level = DECKS[deck]!, side = x > b.x ? RIGHT : LEFT
    if (Math.abs(b.y - level) < .5) return side
    return (b.y < level ? UP : DOWN) | (Math.abs(b.y - level) < 1.2 ? side : 0)
  }
  if (!b.ground) return Math.abs(b.x - x) > reach ? (b.x < x ? RIGHT : LEFT) : 0
  if (here === deck) return Math.abs(b.x - x) <= reach ? 0 : b.x < x ? RIGHT : LEFT
  const trap = TRAPS[here], drop = here > deck && trap !== undefined && Math.abs(b.x - trap) + Math.abs(trap - x) < Math.abs(b.x - LADDER) + Math.abs(LADDER - x) + 3
  const to = drop ? trap : LADDER
  if (Math.abs(b.x - to) < .6) return here > deck ? DOWN : UP
  return b.x < to ? RIGHT : LEFT
}

export function think(game: HeavyStarch, team: number): number {
  const p = game.pilots[team]!, m = game.machines[team]!, c = game.core(team), b = p.body, skill = SKILLS[game.setup.skill] ?? SKILLS[1]!
  if (game.phase === 'pick') return game.chooser === team && game.t > 70 && !game.clock ? (game.t % 2 ? USE : 0) : 0
  if (game.phase === 'scene' || game.phase === 'ko' || game.phase === 'over' || b.stun > 0) return 0
  /** Taps a key: down one tick, up the next */
  const tap = (key: number) => game.tick % 3 === 0 ? key : 0
  const go = (id: StationId, then: number, hold = false) => {
    const s = STATIONS[id], way = walk(game, team, s.deck, s.x, .45)
    return way || (Math.abs(b.vx) > 1.5 ? 0 : hold ? (p.spent ? 0 : then) : tap(then))
  }
  const jammed = (id: StationId) => game.jammed(team, id)
  /** Walk to the mess near a station and fix it */
  const repair = (d: { deck: number; x: number }) => walk(game, team, d.deck, d.x, .9) || (p.spent ? 0 : USE)
  const use = (id: StationId, then: number, hold = false) => {
    const mess = jammed(id) && m.damage.find(d => d.deck === STATIONS[id].deck && Math.abs(d.x - STATIONS[id].x) < 1.5)
    return mess ? repair(mess) : go(id, then, hold)
  }
  const can = (id: StationId) => game.working(team, id)

  // 1. Something is coming.
  const danger = game.threat(team)
  if (danger) {
    const seen = danger.windFor - danger.wind + danger.t, left = danger.wind + danger.flight - danger.t, mind = danger.luck
    if (seen > skill.wait && mind >= (game.phase === 'lesson' ? 0 : skill.miss)) {
      const answer = danger.kind === FRY ? 'shield' : danger.kind === MASH ? 'pad' : 'whistle'
      if (can(answer) && (danger.kind !== FRY || c.steam > 4) && (danger.kind !== MASH || c.steam > 25 || game.has(team, 'springs')) && (danger.kind !== TOTS || c.steam > 25) && c.jump + c.vent === 0) {
        const s = STATIONS[answer], there = b.ground && deckOf(b.y) === s.deck && Math.abs(b.x - s.x) < .8
        if (!there || jammed(answer)) return use(answer, 0)
        if (danger.kind === FRY) return left < 40 ? USE : 0
        if (danger.kind === MASH) return left < 24 ? tap(JUMP) : 0
        return left < 50 ? USE : 0
      }
    }
  }
  if (game.phase === 'lesson') {
    const aim = game.goal(team)
    if (!aim) return 0
    // Hands full of something else, for instance after taking over from a player: throw it to the other end.
    if (p.hands !== null && (aim.why === 'coal' || aim.why === 'shell')) return b.face === (b.x < WIDE / 2 ? 1 : -1) ? tap(THROW) : b.x < WIDE / 2 ? RIGHT : LEFT
    if (aim.why === 'block' || aim.why === 'vent' || aim.why === 'jump') return walk(game, team, STATIONS[aim.station].deck, STATIONS[aim.station].x, .5)
    return use(aim.station, USE, aim.why === 'fire')
  }
  if (game.phase === 'down') return 0
  const heavy = game.phase === 'boss' && game.bossPhase === 4 && game.machines.some(m => m.loaded[0] === STARCH)
  if (heavy) return use('cannon', USE, true)
  // A breather, so an easy computer feels human
  if (game.phase !== 'stand' && (game.tick + team * 17) % 90 < skill.idle) return 0

  // 2. Hands full: bring it where it belongs.
  const give = () => b.face === 1 && deckOf(b.y) === 1 && b.x > 9.5 ? tap(THROW) : walk(game, team, 1, b.x > 12 && b.face !== 1 ? 14.9 : 12, .6) || RIGHT
  if (p.hands === COAL) return can('boiler') ? use('boiler', USE) : game.open ? give() : tap(THROW)
  if (p.hands === STARCH) return use('cannon', USE)
  if (p.hands !== null) {
    if (!can('cannon')) return give()
    if (game.open && game.bossPhase < 4 && !game.drawers.some(d => (game.bossPhase < 3 || d.side === team) && d.kind === p.hands)) {
      // The wrong colour: maybe the other half can use it.
      return game.bossPhase === 3 && game.drawers.some(d => d.kind === p.hands) ? give() : tap(THROW)
    }
    return use('cannon', USE)
  }

  // 3. Mess that hurts
  const fire = m.damage.find(d => d.kind === 'fire') ?? (m.damage.length > 1 ? m.damage[0] : undefined)
  if (fire && !((game.phase === 'stand' || game.phase === 'raid') && m.damage.length < 3)) return repair(fire)
  // 4. Steam
  const low = c.steam + c.burn * .15 < (game.phase === 'stand' ? 20 : game.open ? 30 : 48) && c.heat < 62
  const lump = m.items.find(i => i.thing === COAL && i.still)
  if (low && game.open) {
    if (can('coal')) return use('coal', USE)
    if (lump && can('boiler')) return walk(game, team, deckOf(lump.y), lump.x, .7) || tap(USE)
  } else if (low && can('coal') && can('boiler')) return use('coal', USE)

  // 5. What this act asks for
  const shells = m.items.filter(i => i.thing !== COAL && i.still)
  const take = (kind: number): number => {
    const loose = shells.find(i => i.thing === kind)
    if (loose) return walk(game, team, deckOf(loose.y), loose.x, .7) || tap(USE)
    return m.rack[kind as 0 | 1 | 2] > 40 ? 0 : use(RACKS[kind]!, USE)
  }
  const shoot = (deck: number) => {
    const s = STATIONS.cannon, there = b.ground && deckOf(b.y) === 1 && Math.abs(b.x - s.x) < 1 && !jammed('cannon')
    if (!there) return use('cannon', 0)
    if (m.aim !== deck) return tap(m.aim < deck ? UP : DOWN)
    return p.spent ? 0 : USE
  }
  if (game.phase === 'stand') {
    const drone = game.drones.find(d => d.on === 1 - team && d.t > -20)
    const mate = game.pilots[1 - team]!
    if (drone && !(game.awake(1 - team) && mate.act === 'winch') && game.drones.length > 1) return m.loaded.length ? shoot(drone.deck) : take(FRY)
    return use('hatch', USE, true)
  }
  if (game.phase === 'raid') {
    const drones = game.drones.filter(d => d.on === 1 - team && d.t > -40), first = drones[0]
    if (!m.loaded.length) return take(drones.length > 2 ? TOTS : game.carrier > 0 && !first ? MASH : FRY)
    if (!first && game.carrier <= 0) return walk(game, team, 1, STATIONS.cannon.x, .6)
    return shoot(first?.deck ?? 1)
  }
  if (game.phase === 'boss') {
    if (game.bossPhase === 4) {
      const big = m.items.find(i => i.thing === STARCH)
      if (big) return walk(game, team, deckOf(big.y), big.x, .6) || tap(USE)
      return use('cannon', USE, true)
    }
    const mine = game.drawers.find(d => game.bossPhase < 3 || d.side === team), theirs = game.drawers.find(d => d.side !== team)
    if (can('cannon') && mine) {
      // A wrong shell in the barrel has to go out first.
      if (m.loaded.includes(mine.kind) || m.loaded.length) return shoot(mine.deck)
      if (shells.some(i => i.thing === mine.kind)) return take(mine.kind)
      if (game.bossPhase < 3) {
        // Wait by the hatch with empty hands.
        const loose = m.items.find(i => i.still && i.thing !== COAL)
        return loose && loose.thing === mine.kind ? take(loose.thing) : walk(game, team, 1, 13.9, .5)
      }
    }
    const need = game.bossPhase === 3 ? theirs : mine, other = game.machines[1 - team]!, mate = game.pilots[1 - team]!
    if (!need || !can(RACKS[need.kind]!)) return walk(game, team, 1, 12, 1)
    // Don't bury him: one at a time.
    if (other.loaded[0] === need.kind || mate.hands === need.kind || other.items.some(i => i.thing === need.kind)) return walk(game, team, 1, game.bossPhase === 3 ? 13.9 : 7, 1)
    return take(need.kind)
  }
  // A duel: pick by chance, and sometimes hold a shell back.
  if (m.loaded.length && !(game.has(team, 'double') && m.loaded.length < 2 && game.tick % 400 < 200)) return shoot(p.whim % 3)
  const kind = Math.floor(p.whim / 3) % 3, free = [kind, (kind + 1) % 3, (kind + 2) % 3].find(k => m.rack[k as 0 | 1 | 2] === 0 && !jammed(RACKS[k]!)) ?? kind
  return take(free)
}
export const AT_HATCH = WIDE - 1
