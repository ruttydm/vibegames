import type { Order, Town, Unit, War } from './engine'
import { growth, KINDS, RATE, SIZES, tallest, TECHS, WORKS, type BuildingKey, type TechKey } from './rules'

/** The computer general. It gives orders like everybody else, by rider, and sees only what its side sees. */
const LEARN: TechKey[] = ['drill', 'staff', 'bayonet', 'steady', 'shells', 'logistics', 'siegecraft', 'rockets', 'semaphore']
const ROMAN = ['IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV']
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const arm = (u: Unit) => KINDS[u.kind]!.arm
/** What a unit is worth in a fight */
export const worth = (war: War, u: Unit) => u.men / KINDS[u.kind]!.men * (KINDS[u.kind]!.cost.gold + 120) * (0.3 + 0.7 * war.resolve(u) / 100)

export function command(war: War, team: number, skill: number) {
  const t = war.teams[team]!, mind = t.mind ??= { next: war.tick + 20, corps: {} }
  if (war.tick < mind.next || t.out) return
  // A sharp general looks up more often.
  mind.next = war.tick + Math.round([16, 11, 7][skill]! * RATE)
  const own = war.of(team), ready = own.filter(u => !u.routing), side = t.side
  const towns = war.towns.filter(o => o.team === team)
  economy(war, team, towns, skill)

  // Recruits wait at their towns until there are enough for a corps.
  const fresh = ready.filter(u => u.corps === 'R')
  // With few left, a handful is a corps too, and with only guns left whoever can take a town goes at once.
  const field = own.filter(u => u.corps !== 'R' && arm(u) !== 'guns').length
  if (fresh.length >= (field ? Math.min(9, Math.max(3, field / 2)) : 1) || (!towns.length && fresh.length)) {
    const name = ROMAN.find(r => !own.some(u => u.corps === r)) ?? 'IV'
    for (const u of fresh) u.corps = name
  }
  const enemies = war.units.filter(u => !u.gone && war.side(u) !== side && war.visible(u, side))
  const corps = new Map<string, Unit[]>()
  for (const u of ready) if (u.corps !== 'R') corps.set(u.corps, [...corps.get(u.corps) ?? [], u])
  const homes = war.towns.filter(o => war.side(o) === side)
  const middle = (list: Unit[]) => ({ x: list.reduce((s, u) => s + u.x, 0) / list.length, y: list.reduce((s, u) => s + u.y, 0) / list.length })
  const power = (list: Unit[]) => list.reduce((s, u) => s + worth(war, u), 0)
  // Orders are collected first: units that stand together get them from the same rider, and the fighting corps come first.
  const papers: { units: Unit[]; order: Order; x: number; y: number }[] = []
  const send = (units: Unit[], order: Order) => void (units.length && papers.push({ units, order, ...middle(units) }))

  // Small remains join the nearest corps.
  for (const [name, list] of corps) {
    if (list.length > 3 || corps.size < 2) continue
    const at = middle(list), other = [...corps].filter(([n, l]) => n !== name && l.length > 3).sort((a, b) => far(middle(a[1]), at) - far(middle(b[1]), at))[0]
    if (!other) continue
    for (const u of list) u.corps = other[0]
    other[1].push(...list)
    corps.delete(name)
  }
  mind.corps = Object.fromEntries(Object.entries(mind.corps).filter(([name]) => corps.has(name)))

  const goals = war.towns.map((town, i) => ({ town, i })).filter(({ town }) => war.side(town) !== side)
  // A general who knows his trade brings everybody to one town, waits for them, and then strikes at once.
  const upper = power(ready) > power(enemies) * 1.1, army = [...corps.entries()].filter(([name]) => mind.corps[name]?.state !== 'rest'), main = skill && upper && !goals.some(g => g.town.team < 0) ? mind.main ??= { goal: -1, strike: false, since: war.tick } : undefined
  let stage = { x: 0, y: 0 }
  if (main && army.length && goals.length) {
    const center = middle(army.flatMap(([, l]) => l)), mine = power(army.flatMap(([, l]) => l)), held = (town: Town) => power(enemies.filter(e => far(e, town) < 900))
    const since = (war.tick - main.since) / RATE, goal = war.towns[main.goal]
    if (!goal || war.side(goal) === side || (main.strike && since > 420) || (!main.strike && since > 240 && held(goal) > mine * 1.2)) {
      const last = main.goal
      const score = ({ town, i }: typeof goals[number]) => Math.min(...homes.map(h => far(h, town)), far(center, town)) * 0.7 + far(center, town) * 0.4 + held(town) * 0.35 - town.level * 160 - (town.team < 0 ? 300 : 0) + town.walls * 0.5 + (i === last ? 500 : 0)
      Object.assign(main, { goal: goals.map(g => ({ i: g.i, s: score(g) })).sort((a, b) => a.s - b.s)[0]!.i, strike: false, since: war.tick })
    }
    const town = war.towns[main.goal]!, base = [...homes].sort((a, b) => far(a, town) - far(b, town))[0] ?? center, d = far(base, town) || 1, out = Math.min(d, 1050)
    stage = { x: town.x + (base.x - town.x) / d * out, y: town.y + (base.y - town.y) / d * out }
    const there = power(army.filter(([, l]) => far(middle(l), stage) < 650 || far(middle(l), town) < 1000).flatMap(([, l]) => l))
    if (!main.strike && (there > mine * 0.7 || held(town) * 3 < there || (war.tick - main.since) / RATE > 300)) Object.assign(main, { strike: true, since: war.tick })
  }
  for (const [name, list] of corps) {
    const at = middle(list), strength = power(list), plan = mind.corps[name] ??= { goal: -1, state: 'gather', since: war.tick }
    const near = enemies.filter(e => far(e, at) < 1250 && !e.routing), foes = power(near)
    const spirit = list.reduce((s, u) => s + war.resolve(u) * u.men, 0) / list.reduce((s, u) => s + u.men, 0)
    const waited = (war.tick - plan.since) / RATE
    weld(war, list)

    // Worn out: back to a town of our own, and rest there.
    const home = [...homes].sort((a, b) => far(a, at) - far(b, at))[0]
    if (plan.state === 'rest') {
      if ((spirit > 78 && waited > 45) || waited > 150 || !home) Object.assign(plan, { state: 'gather', since: war.tick })
      else if (near.length && foes < strength * 1.4) fight(war, team, list, near, send, skill)
      continue
    }
    if (home && spirit < [28, 33, 35][skill]! && foes > strength * 0.5 && far(home, at) > 350) {
      Object.assign(plan, { state: 'rest', since: war.tick, goal: -1 })
      send(list, { do: 'retreat', at: { x: home.x + (side ? 120 : -120), y: home.y } })
      continue
    }
    if (near.length) {
      if (plan.state !== 'fight') Object.assign(plan, { state: 'fight', since: war.tick })
      // Too many of them: hold a town or step back to friends, unless it is the last stand.
      if (skill && foes > strength * 2.2 && near.every(e => list.every(u => far(e, u) > 480)) && home && far(home, at) > 400 && goals.length < war.towns.length) send(list.filter(u => !u.melee), { do: 'retreat', at: { x: home.x, y: home.y } })
      else fight(war, team, list, near, send, skill)
      continue
    }
    if (plan.state === 'fight') Object.assign(plan, { state: 'gather', since: war.tick })

    // A town of ours calls for help.
    const alarm = homes.filter(o => o.alarm > 0 && far(o, at) < 2200).sort((a, b) => far(a, at) - far(b, at))[0]
    if (alarm) {
      send(list, { do: 'attack', at: { x: alarm.x, y: alarm.y }, group: 'two lines' })
      plan.goal = war.towns.indexOf(alarm)
      continue
    }
    const goal = war.towns[plan.goal]
    if (main && goals.length) {
      const town = war.towns[main.goal]!, n = army.findIndex(([k]) => k === name), aside = (n - (army.length - 1) / 2) * 420
      if (main.strike && town.walls > 0 && far(town, at) < 1000 && list.some(u => arm(u) === 'guns')) send(list.filter(u => (arm(u) === 'guns' || arm(u) === 'work') && u.task?.do !== 'breach'), { do: 'breach', at: { x: town.x, y: town.y } })
      else if (main.strike) {
        if (plan.goal !== main.goal || plan.state !== 'march' || waited > 60) {
          const d = far(town, at) || 1, wide = d > 700 ? aside : 0
          send(list, { do: 'attack', at: { x: town.x - (town.y - at.y) / d * wide, y: town.y + (town.x - at.x) / d * wide }, face: { x: town.x, y: town.y }, group: list.length > 5 ? 'two lines' : 'line' })
          Object.assign(plan, { goal: main.goal, state: 'march', since: war.tick })
        }
      } else if (far(at, stage) > 420 && (plan.state !== 'gather' || plan.goal !== main.goal || waited > 90)) {
        const d = far(town, stage) || 1
        send(list, { do: 'move', at: { x: stage.x - (town.y - stage.y) / d * aside, y: stage.y + (town.x - stage.x) / d * aside }, group: 'columns', face: { x: town.x, y: town.y }, road: far(at, stage) > 1500 })
        Object.assign(plan, { goal: main.goal, state: 'gather', since: war.tick })
      }
      continue
    }
    if (plan.state === 'march' && goal && war.side(goal) !== side) {
      if (waited % 60 < 12 || waited > 400) {
        // The men stand before the walls and wait for the guns.
        if (goal.walls > 0 && far(goal, at) < 1000) {
          const breakers = list.filter(u => arm(u) === 'guns' || arm(u) === 'work')
          send(breakers, { do: 'breach', at: { x: goal.x, y: goal.y } })
        } else if (far(goal, at) < 500 || waited > 400) send(list, { do: 'attack', at: { x: goal.x, y: goal.y } })
      }
      if (waited > 420) plan.state = 'gather'
      continue
    }
    if (!goals.length) {
      // No towns left to take: hunt whoever is left.
      const last = enemies.sort((a, b) => far(a, at) - far(b, at))[0]
      if (last) send(list, { do: 'attack', at: { x: last.x, y: last.y } })
      continue
    }
    // Where to next: near, weakly held, worth something, and not where three others go already
    const best = goals.map(({ town, i }) => {
      const held = power(enemies.filter(e => far(e, town) < 700)), friends = [...corps].filter(([n]) => n !== name && mind.corps[n]?.goal === i), help = friends.reduce((s, [, l]) => s + power(l), 0)
      return { i, town, held, help, score: far(town, at) + held * 0.9 - Math.min(help, 2500) * (held > strength * 0.7 ? 0.35 : -0.25) - town.level * 130 - (town.team < 0 ? 500 : 0) + town.walls * 0.6 }
    }).sort((a, b) => a.score - b.score)[0]!
    if (skill && best.held > (strength + best.help) * 1.3 && waited < 200) continue
    Object.assign(plan, { goal: best.i, state: 'march', since: war.tick })
    const { town } = best, d = far(town, at) || 1, stop = town.walls > 0 || best.held > 0 ? 620 : 0, slow = list.filter(u => arm(u) !== 'horse'), fast = list.filter(u => arm(u) === 'horse')
    const edge = { x: town.x + (at.x - town.x) / d * Math.min(stop, d), y: town.y + (at.y - town.y) / d * Math.min(stop, d) }
    send(slow, { do: stop ? 'move' : 'attack', at: edge, group: 'columns', face: { x: town.x, y: town.y }, road: d > 1500 })
    if (fast.length) send(fast, slow.length ? { do: 'follow', target: slow[0]!.id, keep: 220 } : { do: 'attack', at: edge })
  }
  const trips: (typeof papers)[] = []
  for (const paper of papers) {
    const trip = trips.find(([first]) => far(first!, paper) < 600)
    if (trip) trip.push(paper)
    else trips.push([paper])
  }
  for (const trip of trips) {
    const sent = war.send(team, trip.map(({ units, order }) => ({ units: units.map(u => u.id), parcel: { kind: 'order', order, text: order.do } })))
    // Nobody to carry it: think about it again next time.
    if (sent === 'no riders') for (const { units } of trip) if (mind.corps[units[0]!.corps]) Object.assign(mind.corps[units[0]!.corps]!, { state: 'gather', goal: -1, since: war.tick - 9999 })
  }
  // Headquarters stays behind the biggest corps, never in front.
  const biggest = [...corps.values()].sort((a, b) => power(b) - power(a))[0]
  if (biggest && skill) {
    const at = middle(biggest), back = homes.sort((a, b) => far(a, at) - far(b, at))[0]
    if (back && far(back, t.hq) > 700 && !enemies.some(e => far(e, back) < 900)) t.hq.goal = [back.x + (side ? 120 : -120), back.y + 60]
  }
}

/** Two half battalions make one good one. */
function weld(war: War, list: Unit[]) {
  const weak = list.filter(u => u.men < KINDS[u.kind]!.men * 0.5 && !u.melee && u.shot <= 0)
  for (const u of weak) {
    const other = weak.find(o => o !== u && o.kind === u.kind && far(o, u) < 290)
    if (other) return war.apply([u.id, other.id], { do: 'merge' })
  }
}

function fight(war: War, team: number, list: Unit[], near: Unit[], send: (units: Unit[], order: Order) => void, skill: number) {
  const free = list.filter(u => !u.melee && war.resolve(u) > 30), foot = free.filter(u => arm(u) === 'foot'), guns = free.filter(u => arm(u) === 'guns'), horse = free.filter(u => arm(u) === 'horse'), work = free.filter(u => arm(u) === 'work')
  // The closest group of enemies. The middle of all of them can be an empty field.
  const ours = { x: list.reduce((s, u) => s + u.x, 0) / list.length, y: list.reduce((s, u) => s + u.y, 0) / list.length }, first = near.reduce((a, b) => far(b, ours) < far(a, ours) ? b : a), group = near.filter(e => far(e, first) < 450)
  const cx = group.reduce((s, u) => s + u.x, 0) / group.length, cy = group.reduce((s, u) => s + u.y, 0) / group.length, center = { x: cx, y: cy }
  const marching = foot.filter(u => (!skill || war.nearest(u).gap > 210) && (!u.task || !['attack', 'assault'].includes(u.task.do) || Math.hypot(u.task.x - cx, u.task.y - cy) > 500))
  if (marching.length) send(marching, { do: 'attack', at: center, face: center, group: marching.length > 5 ? 'two lines' : 'line' })
  else if (skill > 0) {
    // Cold steel for those who waver, but never one battalion alone into the crossfire
    for (const u of foot) {
      const prey = near.filter(e => war.gap(u, e) < 130 && war.resolve(e) < [0, 34, 48][skill]! && !e.square)[0], around = (all: Unit[]) => all.filter(o => prey && far(o, prey) < 260).reduce((s, o) => s + worth(war, o), 0)
      if (prey && war.resolve(u) > 50 && around(list) > around(near) * 1.5 && u.task?.do !== 'assault') send([u], { do: 'assault', target: prey.id })
    }
  }
  for (const g of guns) if (g.task?.do !== 'attack' || Math.hypot(g.task.x - cx, g.task.y - cy) > 600) send([g], { do: 'attack', at: center })
  for (const h of horse) {
    const good = near.filter(e => !e.square && far(e, h) < 900).map((e) => {
      const alone = near.filter(o => far(o, e) < 220).length
      return { e, score: far(e, h) + alone * 60 + (arm(e) === 'guns' ? -350 : arm(e) === 'horse' ? -120 : 0) + war.resolve(e) * 4 - (e.melee ? 200 : 0) - (e.gap > 1.6 ? 200 : 0) }
    }).sort((a, b) => a.score - b.score)[0]
    if (good && h.tired < 55 && (good.score < [900, 780, 700][skill]!)) {
      if (h.task?.do !== 'charge') send([h], { do: 'charge', target: good.e.id })
    } else if (h.task?.do !== 'follow' && foot.length) send([h], { do: 'follow', target: foot[Math.floor(foot.length / 2)]!.id, keep: 240 })
  }
  for (const w of work) if (!w.task && war.teams[team]!.store.gold > WORKS.redoubt.gold * 3 && foot[0]) send([w], { do: 'follow', target: foot[0].id, keep: 200 })
}

function economy(war: War, team: number, towns: Town[], skill: number) {
  const t = war.teams[team]!, { store } = t, threatened = (o: Town) => o.alarm > 0
  const count = (test: (u: Unit) => boolean) => war.of(team).filter(test).length
  for (const town of [...towns].sort((a, b) => b.level - a.level)) {
    if (threatened(town)) continue
    const busy = (what: string) => town.jobs.some(j => (what === 'masons' ? !!j.building || !!j.grow : what === 'academy' ? !!j.tech : j.kind !== undefined && KINDS[j.kind]!.from[0] === what))
    if (!busy('masons')) {
      const want: BuildingKey[] = town.level >= 3 ? ['barracks', 'arsenal', 'stables', 'academy', 'hospital', 'walls'] : ['barracks', 'walls']
      const next = want.filter(b => town.buildings[b] < Math.min(town.level, tallest(b, war.size), { barracks: 3, stables: 2, arsenal: 3, academy: 3, hospital: 1, walls: 2 }[b])).sort((a, b) => town.buildings[a] - town.buildings[b])[0]
      if (town.level < SIZES[war.size].top && store.gold > growth(town.level).gold + 60 && (!next || town.level < 2 || store.gold > growth(town.level).gold * 1.6)) war.work(team, town, { grow: true })
      else if (next && store.gold > 420) war.work(team, town, { building: next })
    }
    if (town.buildings.academy && !busy('academy') && store.gold > 500) {
      const tech = LEARN.find(k => !war.has(team, k) && TECHS[k].level <= town.buildings.academy && !war.towns.some(o => o.jobs.some(j => j.team === team && j.tech === k)))
      if (tech) war.work(team, town, { tech })
    }
    if (war.room(team) < 1) continue
    const all = count(() => true) || 1, share = (test: (u: Unit) => boolean) => count(test) / all
    if (town.buildings.barracks && !busy('barracks')) {
      const guard = town.buildings.barracks >= 3 && store.gold > 700 && share(u => u.kind === 2) < 0.14, light = share(u => u.kind === 1) < 0.13
      war.work(team, town, { kind: guard ? 2 : light ? 1 : 0 }, 'R')
    }
    if (town.buildings.arsenal && !busy('arsenal') && share(u => arm(u) === 'guns') < 0.2) {
      const kinds = [town.buildings.arsenal >= 3 && war.has(team, 'siegecraft') && count(u => u.kind === 10) < 3 ? 10 : -1, war.has(team, 'shells') && town.buildings.arsenal >= 2 && count(u => u.kind === 8) < 5 ? 8 : -1, town.buildings.arsenal >= 2 && store.gold > 600 ? 7 : -1, 6].filter(k => k >= 0)
      war.work(team, town, { kind: kinds[0]! }, 'R')
    }
    if (town.buildings.stables && !busy('stables') && share(u => arm(u) === 'horse') < 0.2) war.work(team, town, { kind: town.buildings.stables >= 2 && store.gold > 500 ? (count(u => u.kind === 5) > count(u => u.kind === 4) ? 4 : 5) : 3 }, 'R')
  }
  void skill
}
