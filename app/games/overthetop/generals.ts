import { CHARGING, DIG, FIRE, HOLDING, INVENT, LEAVE, STRING, TRAIN, WHISTLE, type Player, type War } from './engine'
import { ANTITANK, BARRAGE, CHRISTMAS, CREEPING, CURTAIN, DUGOUTS, FAST, FIELDGUN, GAS, GASSING, GUNNERS, HEAVY, HELMETS, HORSE, IDEAS, KINDS, LORRIES, MACHINE_GUN, MASKS, MINE, MINING, PLANES, POWERS, RAID, RATE, RIFLES, SAPPERS, STORM, STORMING, TANK, TANKS, TUNNELS, WHIPPET, WIRE, WIRE_COST } from './rules'

/** What the computer wants to invent first. */
const WANTED = [MACHINE_GUN, WIRE, TANKS, MINING, MASKS, HEAVY, CREEPING, FAST, LORRIES, DUGOUTS, STORMING, GAS, HELMETS, ANTITANK, TUNNELS, PLANES]

/** How strong those are who can go now, and how strong the trench they go for. */
export function odds(war: War, side: number) {
  const front = war.front(side), goal = war.front(1 - side)
  let ours = 0, theirs = 2
  for (const s of war.squads) {
    const { machine, men } = KINDS[s.kind]!
    if (s.side === side) {
      if (s.post === front && s.task === HOLDING && KINDS[s.kind]!.goes) ours += machine ? 16 * s.men / men : s.kind === STORM ? s.men * 2 : s.kind === HORSE ? 1 : s.men
    } else if (s.post === goal && s.task !== CHARGING) theirs += s.kind === GUNNERS ? 7 : s.kind === FIELDGUN ? 5 : machine ? 5 : s.men
  }
  const trench = war.trenches[goal]!
  return { ours, theirs: theirs * (0.7 + trench.level * 0.15) * (trench.turned < 60 ? 0.6 : 1) + trench.wire / 14, far: Math.abs(goal - front) }
}

/** A computer general looks at the war and gives at most a few orders. Sharper ones look more often. */
export function think(war: War, team: number) {
  const player = war.players[team]!, { side } = player, { skill, tick } = war
  // Both sides look at the same moment, so neither is always first.
  if ((tick + Math.floor(team / 2) * 3) % [15, 9, 7][skill]!) return
  const way = war.way(side), front = war.front(side), army = war.armies[side]!, other = war.armies[1 - side]!, goal = war.front(1 - side)
  const order = (...order: number[]) => war.lead(team, order)
  attack(war, team, player)
  if (war.truce) return

  // Get out before the mine goes off, if you are sharp enough to believe it.
  const mine = war.tunnels.find(t => t.side !== side && t.heard && t.slot === front)
  if (skill === 2 && mine && mine.left < 60 && war.behind(side, front) > 0 && war.rnd() < 0.12 && order(LEAVE)) return

  // Ideas
  if (army.idea < 0) {
    const gassed = other.ideas[GAS], tanks = other.ideas[TANKS] || other.idea === TANKS
    const next = WANTED.filter(id => war.canInvent(side, id)).sort((a, b) => rank(a) - rank(b))[0]
    function rank(id: number) {
      if ((id === MASKS && gassed) || (id === ANTITANK && tanks)) return -1
      return WANTED.indexOf(id)
    }
    if (next !== undefined && (skill || war.rnd() < 0.25)) {
      if (!order(INVENT, next) && player.money > IDEAS[next]!.cost * 0.4 && war.count(team) > war.share(side) * 0.45) return
    }
  }

  // Spades. First the race to the middle, then a second and a third line, then deeper ones.
  const digging = war.trenches.some(t => t?.side === side && t.work > 0)
  if (!digging) {
    const far = Math.abs(goal - front)
    let ahead = -1
    for (let jump = 3; jump > 0; jump--) if (ahead < 0 && !war.trenches[front + way * jump] && war.canDig(side, front + way * jump)) ahead = front + way * jump
    const second = war.behind(side, front)
    if (ahead >= 0 && (far > 4 || (skill && war.rnd() < 0.08))) order(DIG, ahead)
    else if (front !== war.home(side) && Math.abs(front - second) > 2 && war.canDig(side, front - way * 2)) order(DIG, front - way * 2)
    else if (front !== war.home(side) && Math.abs(front - second) > 2 && war.canDig(side, front - way)) order(DIG, front - way)
    else if (war.canDig(side, front) && (war.trenches[front]!.level < 2 || war.rnd() < 0.3)) order(DIG, front)
    else if (second >= 0 && war.canDig(side, second) && war.rnd() < 0.3) order(DIG, second)
    else if (second >= 0 && second !== war.home(side)) {
      // A third line, and a fourth.
      const third = war.behind(side, second), slot = second - way * (war.canDig(side, second - way * 2) && Math.abs(second - third) > 2 ? 2 : 1)
      if (Math.abs(second - third) > 1 && !war.trenches[slot] && war.rnd() < 0.3) order(DIG, slot)
    }
  }
  if (war.canWire(side, front) && war.trenches[front]!.wire < 30 && player.money > WIRE_COST + 20 && war.rnd() < 0.3 + skill * 0.2) order(STRING, front)

  // Men
  const own = war.squads.filter(s => s.side === side), have = (kind: number) => own.filter(s => s.kind === kind).length + war.players.reduce((sum, p) => sum + (p.side === side ? p.queue.filter(q => q.kind === kind).length : 0), 0)
  const armour = have(TANK) + have(WHIPPET), foes = war.squads.filter(s => s.side !== side && KINDS[s.kind]!.machine).length
  const pick = (kind: number) => order(TRAIN, kind)
  const saving = army.ideas[TANKS] && armour < 3 + skill && have(RIFLES) + have(STORM) > 5
  if (war.canTrain(side, GUNNERS) && have(GUNNERS) < 3 + Number(have(RIFLES) > 7) * 2) pick(GUNNERS)
  else if (war.canTrain(side, FIELDGUN) && (foes || other.ideas[TANKS]) && have(FIELDGUN) < (skill ? 2 : 1)) pick(FIELDGUN)
  else if (saving) pick(army.ideas[FAST] ? WHIPPET : TANK)
  else if (war.canTrain(side, SAPPERS) && have(SAPPERS) < 1 + Number(skill > 1)) pick(SAPPERS)
  else if (war.canTrain(side, STORM) && have(STORM) < 6 && war.rnd() < 0.5) pick(STORM)
  else if (have(HORSE) < 1 && (war.month() < 2 || other.will < 30) && war.rnd() < 0.3) pick(HORSE)
  else if (have(RIFLES) < 16) pick(RIFLES)
}

/** When to go, and what to send ahead. An easy general just blows the whistle and hopes. */
function attack(war: War, team: number, player: Player) {
  const { side } = player, { skill, tick } = war, goal = war.front(1 - side), army = war.armies[side]!
  const fire = (power: number) => war.lead(team, [FIRE, power, goal]), can = (power: number) => war.canFire(side, power, goal) && !player.wait[power] && player.money >= POWERS[power]!.cost
  // Nobody starts anything in the last days before Christmas.
  if (war.truce || (tick > CHRISTMAS - 40 && tick <= CHRISTMAS)) {
    player.plan = 0
    return
  }
  if (player.plan && tick >= player.at) {
    player.plan = 0
    war.lead(team, [WHISTLE])
    return
  }
  if (player.plan) return
  // Someone in the team goes: go along.
  const { ours, theirs, far } = odds(war, side), going = war.squads.some(s => s.side === side && s.owner !== team && s.task === CHARGING)
  if (going && ours > theirs * 0.3) return void war.lead(team, [WHISTLE])
  // Straight back at a trench that was just lost, before they turn it around.
  if (tick - army.lost < 22 * RATE && war.trenches[goal]!.turned < 90 && ours > theirs * (skill ? 0.6 : 1.1)) return void war.lead(team, [WHISTLE])
  if (!skill) {
    if (ours > 14 && war.rnd() < (war.knows(side, LORRIES) ? 0.15 : war.knows(side, FAST) ? 0.06 : 0.02)) {
      if (war.rnd() < (war.knows(side, LORRIES) ? 0.8 : 0.4) && can(BARRAGE)) fire(BARRAGE)
      war.lead(team, [WHISTLE])
    }
    if (can(BARRAGE) && player.money > 200 && war.rnd() < 0.03) fire(BARRAGE)
    return
  }
  if (can(GASSING) && war.wind * war.way(side) > 0 && !war.knows(1 - side, MASKS) && war.rnd() < 0.15) return void fire(GASSING)
  if (can(MINE) && far < 5 && war.rnd() < 0.03) return void fire(MINE)
  // A plane over whoever stands in the open.
  if (can(RAID) && war.rnd() < 0.05 && war.squads.filter(s => s.side !== side && !war.inTrench(s)).length > 2) return void fire(RAID)
  const blown = war.tunnels.find(t => t.side === side)
  if (blown && blown.left < 25 && ours > theirs * 0.5) {
    player.plan = 1
    player.at = tick + 25
    return
  }
  // Nobody much in the way: no need to wait for the guns.
  if (ours > theirs * 1.5 && ours > 12) return void war.lead(team, [WHISTLE])
  // Now and then headquarters orders a big push, whatever the odds.
  const push = war.rnd() < (skill > 1 ? 0.016 : 0.025) && ours > (skill > 1 ? theirs * 0.6 : 17), armour = war.squads.filter(s => s.side === side && KINDS[s.kind]!.machine && s.task === HOLDING).length, nerve = armour > 1 ? 0.65 : skill > 1 ? 1.15 : 1
  if (can(CURTAIN) && ours > theirs * Math.min(0.8, nerve)) return void fire(CURTAIN)
  if (can(BARRAGE) && (push || (ours > theirs * nerve && !can(CURTAIN)))) {
    fire(BARRAGE)
    // So that the last shells fall when the men are halfway.
    player.plan = 1
    player.at = tick + (war.knows(side, HEAVY) ? 30 : 8)
  } else if (can(BARRAGE) && player.money > POWERS[BARRAGE]!.cost + 90 && war.rnd() < 0.02) fire(BARRAGE)
}
