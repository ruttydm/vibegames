import { BUILD, CHARGING, DIG, FIRE, HOLDING, INVENT, LEAVE, STRING, TRAIN, WHISTLE, type Player, type War } from './engine'
import { AIRSHIPS, ALL_ARMS, ANTITANK, BARRACKS, BARRAGE, BIG_GUN, BOMBS, CHRISTMAS, CONCRETE, CREEPING, CURTAIN, DUGOUTS, FACTORY, FAST, FIELDGUN, GAS, GASSING, GUN_PARK, GUNNERS, HEAVY, HELMETS, HIGHEST, HORSE, HOSPITAL, IDEAS, KINDS, KITCHENS, LABORATORY, LANDSHIP, LANDSHIPS, LORRIES, MACHINE_GUN, MASKS, MINE, MINING, NIGHTS, PLANES, POWERS, RADIO, RAID, RATE, RIFLES, SAPPERS, SHELLING, SITES, STATION, STORM, STORMING, TANK, TANKS, TUNNELS, WHIPPET, WIRE, WIRE_COST, WORKS } from './rules'
import { lowest, roomFor } from './town'

/** What the computer wants to invent first. */
const WANTED = [MACHINE_GUN, WIRE, TANKS, MINING, MASKS, HEAVY, CREEPING, FAST, NIGHTS, LORRIES, DUGOUTS, RADIO, ALL_ARMS, LANDSHIPS, STORMING, KITCHENS, GAS, CONCRETE, HELMETS, ANTITANK, BIG_GUN, TUNNELS, AIRSHIPS, PLANES]
/** What it saves for, because the front won't break without it */
const BIG = [TANKS, RADIO, ALL_ARMS]
/** How many steps of every building it wants, compared with the others */
const TOWN: [number, number][] = [[FACTORY, 5], [BARRACKS, 3], [LABORATORY, 1], [STATION, 1], [HOSPITAL, 1.3], [GUN_PARK, 1.6], [WORKS, 1.8]]

/** How strong those are who can go now, and how strong the trench they go for. With everything in one plan that trench counts for less. */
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
  return { ours, theirs: theirs / war.drive(side) * (0.7 + trench.level * 0.15) * (trench.turned < 60 ? 0.6 : 1) + trench.wire / 14, far: Math.abs(goal - front) }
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
      if (BIG.includes(id)) return -2
      if ((id === MASKS && gassed) || (id === ANTITANK && tanks)) return -1
      return WANTED.indexOf(id)
    }
    // The ideas that decide the war are saved for, even a few months before anybody has thought of them. A slow general only thinks of it when they are long there.
    const big = BIG.find(id => !army.ideas[id] && (IDEAS[id]!.after === undefined || army.ideas[IDEAS[id]!.after]) && IDEAS[id]!.from - war.month() < [-5, 8, 5][skill]!)
    if (big !== undefined && big !== next && next !== undefined && player.money < war.ideaCost(side, big) + war.ideaCost(side, next)) {
      if (war.count(team) > war.share(side) * 0.45) return
    } else if (next !== undefined && (skill || big === next || war.rnd() < 0.25)) {
      if (!order(INVENT, next) && player.money > war.ideaCost(side, next) * 0.4 && war.count(team) > war.share(side) * 0.45) return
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
  if (war.canWire(side, front) && war.trenches[front]!.wire < 20 && player.money - player.fund > WIRE_COST + 20 && war.rnd() < 0.15 + skill * 0.1) order(STRING, front)

  // Behind the front, from the money that was put aside for it.
  build(war, team)

  // Men
  const own = war.squads.filter(s => s.side === side), have = (kind: number) => own.filter(s => s.kind === kind).length + war.players.reduce((sum, p) => sum + (p.side === side ? p.queue.filter(q => q.kind === kind).length : 0), 0)
  const foes = war.squads.filter(s => s.side !== side && KINDS[s.kind]!.machine).length
  const pick = (kind: number) => player.money - player.fund >= war.kindCost(side, kind) && order(TRAIN, kind)
  const crowd = war.share(side) * war.crew(side) / 26
  const next = () => {
    // Enough men first, then a tank for every few squads.
    const men = have(RIFLES) + have(STORM), saving = army.ideas[TANKS] && men > 5 && have(TANK) + have(WHIPPET) < Math.min((3 + skill) * crowd, men / 2.5)
    if (war.canTrain(side, GUNNERS) && have(GUNNERS) < 3 + Number(have(RIFLES) > 7) * 2 * crowd) return pick(GUNNERS)
    else if (war.canTrain(side, FIELDGUN) && (foes || other.ideas[TANKS]) && have(FIELDGUN) < (skill ? 2 : 1) * crowd + Math.min(4, foes / 3)) return pick(FIELDGUN)
    else if (saving && war.canTrain(side, LANDSHIP) && !have(LANDSHIP) && player.money > war.kindCost(side, LANDSHIP)) return pick(LANDSHIP)
    else if (saving) return pick(army.ideas[FAST] ? WHIPPET : TANK)
    else if (war.canTrain(side, SAPPERS) && have(SAPPERS) < 1 + Number(skill > 1)) return pick(SAPPERS)
    else if (war.canTrain(side, STORM) && have(STORM) < 6 * crowd && war.rnd() < 0.5) return pick(STORM)
    else if (have(HORSE) < 1 && (war.month() < 2 || other.will < 30) && war.rnd() < 0.3) return pick(HORSE)
    else if (have(RIFLES) < (skill > 1 ? 7 : 16) * crowd) return pick(RIFLES)
    return false
  }
  for (let i = 0; i < war.drills(side) + 1 && next(); i++);
}

/** One more step for the town behind the front: whatever is most behind. */
function build(war: War, team: number) {
  const player = war.players[team]!, { side } = player, way = war.way(side), free: number[] = []
  let kind = -1, least = Infinity
  if (war.builders(side) < 1) return
  for (let slot = war.home(side) + way; slot >= 0 && slot < war.slots; slot += way) if (war.hasPlace(side, slot) && !war.sites[slot]) free.push(slot)
  for (const [id, weight] of TOWN) {
    const own = war.sites.flatMap((site, slot) => site?.side === side && site.kind === id ? [slot] : []), going = own.some(slot => war.sites[slot]!.work)
    if (going || (SITES[id]!.idea !== undefined && !war.knows(side, SITES[id]!.idea!)) || (!free.length && own.every(slot => war.sites[slot]!.level >= HIGHEST))) continue
    const done = (war.steps(side, id) + 0.5) / weight
    if (done < least) [kind, least] = [id, done]
  }
  if (kind < 0) return
  // A new one while there is room, otherwise the next step.
  const low = lowest(war, side, kind), place = roomFor(war, side, kind), slot = low >= 0 && (war.sites[low]!.level < 3 || free.length < 2) ? low : place >= 0 ? place : low
  if (slot < 0) return
  const cost = war.siteCost(side, slot, kind)
  if (player.fund >= cost && war.lead(team, [BUILD, slot, kind])) player.fund -= cost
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
  if (going && ours > (army.ideas[ALL_ARMS] ? 2 : theirs * 0.3)) return void war.lead(team, [WHISTLE])
  // Straight back at a trench that was just lost, before they turn it around.
  if (tick - army.lost < 22 * RATE && war.trenches[goal]!.turned < 90 && ours > theirs * (skill ? 0.6 : 1.1)) return void war.lead(team, [WHISTLE])
  // In the end even a slow general has seen how it is done.
  if (!skill && !army.ideas[ALL_ARMS]) {
    if (ours > 14 && war.rnd() < (war.knows(side, LORRIES) ? 0.15 : war.knows(side, FAST) ? 0.06 : 0.02)) {
      if (war.rnd() < (war.knows(side, LORRIES) ? 0.8 : 0.4) && can(BARRAGE)) fire(BARRAGE)
      war.lead(team, [WHISTLE])
    }
    if (can(BARRAGE) && player.money > 200 && war.rnd() < 0.03) fire(BARRAGE)
    return
  }
  if (can(GASSING) && war.wind * war.way(side) > 0 && !war.knows(1 - side, MASKS) && war.rnd() < 0.15) return void fire(GASSING)
  if (can(MINE) && far < 5 && war.rnd() < 0.03) return void fire(MINE)
  // Far behind their lines: whatever they built highest.
  if ((can(SHELLING) || can(BOMBS)) && player.money > 260 && war.rnd() < 0.06) {
    const best = war.sites.reduce((best, site, slot) => site && site.side !== side && site.level > (war.sites[best]?.side === 1 - side ? war.sites[best]!.level : 0) ? slot : best, -1)
    if (best >= 0 && war.lead(team, [FIRE, can(SHELLING) ? SHELLING : BOMBS, best])) return
  }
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
  // Now and then headquarters orders a big push, whatever the odds. A sharp general knows what that costs and rather keeps shelling.
  const push = war.rnd() < (skill > 1 ? war.knows(side, TANKS) ? 0.008 : 0.004 : 0.025) && ours > (skill > 1 ? theirs * 0.6 : 17), armour = war.squads.filter(s => s.side === side && KINDS[s.kind]!.machine && s.task === HOLDING).length, nerve = armour > 1 ? 0.65 : skill > 1 ? 1.15 : 1
  if (can(CURTAIN) && ours > theirs * Math.min(0.8, nerve)) return void fire(CURTAIN)
  if (can(BARRAGE) && (push || (ours > theirs * nerve && !can(CURTAIN)))) {
    fire(BARRAGE)
    // So that the last shells fall when the men are halfway.
    player.plan = 1
    player.at = tick + (war.knows(side, HEAVY) ? 30 : 8)
  } else if (can(BARRAGE) && player.money > POWERS[BARRAGE]!.cost + (skill > 1 ? 40 : 90) && war.rnd() < (skill > 1 ? 0.15 : 0.02)) fire(BARRAGE)
}
