import { bearing, fits, type Job, type Town, type Unit, type War } from './engine'
import { gunsOf, ranksOf, sizeOf } from './formations'
import { CELL, squareOf, WOOD, type Land } from './land'
import { BUILDINGS, INCOME, KINDS, LEVELS, limit, RATE, SIDES, SQUARE, TEAMS, TECHS, VOICE } from './rules'

/** What the staff puts on the table: a report in words, and a map. Both only hold what this side knows. */
const clock = (ticks: number) => {
  const s = Math.floor(ticks / RATE), h = Math.floor(s / 3600)
  return `${h ? h + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`
}
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const armOf = (u: Unit) => KINDS[u.kind]!.arm
const WIND = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const wind = (dx: number, dy: number) => WIND[Math.round(bearing(dx, dy) / 45) % 8]!
const spirit = (r: number) => r > 75 ? 'steady' : r > 50 ? 'shaken' : r > 25 ? 'wavering' : 'about to run'
const many = <T>(list: T[], most: number, show: (t: T) => string) => list.slice(0, most).map(show).join(', ') + (list.length > most ? ` and ${list.length - most} more` : '')

export function shapeWords(u: Unit) {
  if (u.camp) return 'in camp'
  const ranks = ranksOf(u), arm = armOf(u), [front] = sizeOf(u)
  const name = u.square ? 'square' : arm === 'guns' ? (u.files < 3 && gunsOf(u) > u.files ? 'limbered' : 'battery') : u.gap > 1.6 ? 'loose' : arm === 'horse' ? (ranks > 6 ? 'column' : 'line') : ranks <= 2 ? 'thin line' : ranks === 3 ? 'line' : u.files <= 10 ? 'march column' : ranks > 6 ? 'column' : 'deep line'
  return `${name} ${Math.round(front)} m${u.morph ? ' (still forming)' : ''}`
}
function doing(war: War, u: Unit, side: number) {
  if (u.routing) return 'RUNNING'
  const t = u.task
  if (!t) return u.camp ? 'waiting for orders' : 'standing'
  const on = t.target >= 0 ? war.unit(t.target) : undefined
  const goal = on && !on.gone ? war.label(on, side) : squareOf(t.x, t.y)
  return `${t.do} ${goal}${t.path.length && Math.hypot(t.x - u.x, t.y - u.y) > 30 ? ` (${Math.round(Math.hypot(t.x - u.x, t.y - u.y))} m ${t.do === 'bombard' ? 'away' : 'to go'})` : ''}${u.before ? `, now: ${u.rules[u.before.rule]?.name ?? 'own rule'}` : ''}`
}

/** Why a battery that stands ready doesn't fire */
function silent(war: War, u: Unit) {
  if (KINDS[u.kind]!.arm !== 'guns' || u.routing || u.task?.path.length || !u.laid || war.tick - u.laid.tick > 3 * RATE) return ''
  const { why } = u.laid, close = (war.nearest(u).gap ?? Infinity) < KINDS[u.kind]!.range
  if (!why) return u.powder < 1 ? 'GUNS SILENT: no powder' : ''
  if (why === 'nobody') return u.task?.do === 'bombard' ? `guns silent: nobody it can see in range${u.fire.at || u.fire.hold ? ' that its "fire" order allows' : ''}` : ''
  return close ? `GUNS SILENT: ${why === 'a hill' ? 'a hill is' : `our own ${why} stands`} in the line of fire` : ''
}

export function unitLine(war: War, u: Unit) {
  const side = war.side(u), { foe, gap } = war.nearest(u), enemy = war.unit(foe)
  const work = u.task?.do === 'build' && !u.task.path.length ? war.works.find(w => w.id === u.task!.work) : undefined
  const notes = [work?.owed ? `waits for ${work.owed} gold to begin` : '', u.melee ? 'IN MELEE' : '', u.flanked ? 'FLANKED' : '', u.shot > 0 ? 'under fire' : '', u.aim && war.tick - u.aim.tick < 20 * RATE && war.unit(u.aim.id) ? `shooting at ${war.label(war.unit(u.aim.id)!, side)}` : silent(war, u), u.powder < 20 ? 'LOW POWDER' : '', enemy && !enemy.gone && gap < 900 && war.visible(enemy, side) ? `${war.code(enemy)} at ${Math.max(0, Math.round(gap))} m` : ''].filter(Boolean)
  return `${u.name.padEnd(9)} ${KINDS[u.kind]!.key.padEnd(13)} ${String(Math.round(u.men)).padStart(3)}/${Math.round(u.most)} resolve ${String(war.resolve(u)).padStart(3)} tired ${String(Math.round(u.tired)).padStart(2)} powder ${String(Math.round(u.powder)).padStart(3)} ${squareOf(u.x, u.y)} [${Math.round(u.x)},${Math.round(u.y)}] facing ${bearing(u.fx, u.fy)}° ${shapeWords(u)} | ${doing(war, u, side)}${notes.length ? ' | ' + notes.join(', ') : ''}`
}

/** How far somebody is with taking a town */
function taking(war: War, o: Town, side: number) {
  if ((o.taking <= 0 && !o.contested) || !war.sees(side, o.x, o.y)) return ''
  const need = war.captureTime(o), pct = Math.min(99, Math.round(o.taking / need * 100)), left = Math.max(1, Math.ceil(need - o.taking)), ours = o.taker >= 0 && war.teams[o.taker]!.side === side
  if (o.contested) return o.taking > 0 ? `, CONTESTED (${pct}%${ours ? ', ours' : ''})` : ', CONTESTED'
  return ours ? `, OURS IN ~${left} s (${pct}%) if held` : `, enemy flag rising (${pct}%, ~${left} s)`
}

/** Things a chief of staff must hear first, the worst on top */
export function dangers(war: War, team: number, corps?: string[]): string[] {
  const t = war.teams[team]!, { side } = t, out: [number, string][] = [], own = war.of(team).filter(u => !corps || corps.includes(u.corps))
  const enemies = war.units.filter(u => !u.gone && !u.routing && war.side(u) !== side && war.visible(u, side))
  for (const u of own) {
    const r = war.resolve(u), { gap } = war.nearest(u)
    if (war.won >= 0) break
    if (u.routing) out.push([gap < 400 ? 60 : 35, `${u.name} is running at ${squareOf(u.x, u.y)}`])
    else if (u.flanked) out.push([92 - r / 4, `${u.name} is hit in the flank or rear at ${squareOf(u.x, u.y)} (resolve ${r})`])
    else if (r < 35 && gap < 400) out.push([85 - r, `${u.name} is ${spirit(r)}: resolve ${r} at ${squareOf(u.x, u.y)}, enemy at ${Math.max(0, Math.round(gap))} m`])
    if (armOf(u) === 'guns' && !u.routing) {
      const rider = enemies.find(e => armOf(e) === 'horse' && far(e, u) < 450)
      if (rider && !own.some(o => armOf(o) === 'foot' && !o.routing && far(o, u) < 130)) out.push([88, `${u.name} (guns) has no infantry near it and horse ${war.code(rider)} is ${Math.round(far(rider, u))} m away`])
    }
    if (u.powder < 12 && armOf(u) !== 'horse') out.push([40, `${u.name} is almost out of powder; go within 600 m of a town or depot of ours`])
    if (!u.task && u.shot > 0 && !u.routing && !u.melee) out.push([30, `${u.name} stands under fire without orders at ${squareOf(u.x, u.y)}`])
  }
  for (const o of war.towns) {
    if (o.team === team && o.alarm > 0 && war.won < 0) {
      const need = war.captureTime(o), pct = Math.min(99, Math.round(o.taking / need * 100))
      out.push([o.taking > 0 ? 97 : o.contested ? 88 : 70, `${o.name} is ${o.contested ? 'contested' : 'under attack'}${o.taking > 0 ? `, ${pct}% captured (lost in ~${Math.max(1, Math.ceil(need - o.taking))} s if uncontested)` : ''}${o.buildings.walls ? `, walls ${Math.round(o.walls / war.wallsOf(o) * 100)}%` : ''}`])
    }
  }
  const raider = war.won >= 0 ? undefined : enemies.filter(e => far(e, t.hq) < 700).sort((a, b) => far(a, t.hq) - far(b, t.hq))[0]
  if (raider) out.push([95, `${war.code(raider)} (${KINDS[raider.kind]!.name.toLowerCase()}) is ${Math.round(far(raider, t.hq))} m from headquarters. Move it ({"hq": place}) or cover it`])
  if (t.unpaid) out.push([90, 'The chest is empty: the army is not paid and loses heart. Take or grow towns, sell horses or powder in a market, or merge weak units'])
  if (!t.riders) out.push([45, 'No rider is free'])
  return out.sort((a, b) => b[0] - a[0]).map(([, s]) => s)
}

/** Enemies that stand together are one line in the report. */
export function crowds(war: War, side: number): Unit[][] {
  // A chain of units can go on and on, so a group ends 700 m from where it began: two fights stay two fights.
  const left = new Set(war.units.filter(u => !u.gone && war.side(u) !== side && war.visible(u, side)).sort((a, b) => a.x + a.y * 0.3 - b.x - b.y * 0.3)), out: Unit[][] = []
  for (const u of left) {
    left.delete(u)
    const crowd = [u]
    for (const a of crowd) {
      for (const b of left) {
        if (far(a, b) > 260 || far(u, b) > 700) continue
        left.delete(b)
        crowd.push(b)
      }
    }
    out.push(crowd)
  }
  return out.sort((a, b) => b.length - a.length)
}
const armsOf = (list: Unit[]) => (['foot', 'horse', 'guns', 'work'] as const).map((a) => {
  const n = list.filter(u => armOf(u) === a).length
  return n ? `${n} ${a === 'work' ? 'engineers' : a}` : ''
}).filter(Boolean).join(', ')
const centre = (list: Unit[]) => ({ x: list.reduce((s, u) => s + u.x, 0) / list.length, y: list.reduce((s, u) => s + u.y, 0) / list.length })

export type Section = 'summary' | 'units' | 'enemy' | 'towns' | 'news' | 'all'
/** One job of a town: how far it is, or what it waits for */
export function jobLine(war: War, town: Town, j: Job) {
  const waits = war.waits(town, j)
  return `${j.what}${j.kind !== undefined ? ' → ' + (j.corps ?? 'R') : ''}${waits ? ` (waits: ${waits})` : ` ${Math.ceil(j.left)} s`}${j.again ? ', again and again' : ''}`
}
/** Whom a plan waits for, when it is for those who are still on their way */
function late(war: War, { when, units, each }: War['plans'][number]) {
  if (when.k !== 'state' || when.what !== 'arrives') return ''
  const out = units.flatMap(id => war.unit(id) ?? []).filter(u => !u.gone && !war.arrived(u))
  return out.length ? `, ${each ? 'each when it is there' : 'when ALL are there'}; still on the way: ${many(out, 4, u => `${u.name}${u.task ? ` ${Math.round(Math.hypot(u.task.x - u.x, u.task.y - u.y))} m` : ''}`)}` : ''
}
/** The lines of some units and what waits for them */
export function roll(war: War, team: number, units: Unit[]): string {
  const plans = war.plans.filter(p => p.team === team && p.units.some(id => units.some(u => u.id === id))), rules = [...new Set(units.flatMap(u => u.rules.filter(r => fits(u, r)).map(r => r.name)))]
  return [`WAR TIME ${clock(war.tick)} | ${units.length} unit${units.length > 1 ? 's' : ''}, ${Math.round(units.reduce((s, u) => s + u.men, 0))} men`, ...units.map(u => unitLine(war, u)), rules.length ? `Standing orders: ${rules.join(', ')}` : '', ...plans.slice(0, 20).map(p => `Waiting plan: ${p.label}${late(war, p)}`)].filter(Boolean).join('\n')
}

/** `since` is the number of the last news this agent has read. */
export function report(war: War, team: number, what: Section, since: number, corps?: string[]): string {
  const t = war.teams[team]!, { side, store } = t, out: string[] = [], own = war.of(team).filter(u => !corps || corps.includes(u.corps)), towns = war.towns.filter(o => o.team === team)
  const all = what === 'all', names = [...new Set(own.map(u => u.corps))]
  const coming = war.towns.reduce((sum, o) => sum + (o.team === team ? o.jobs.filter(j => j.kind !== undefined).length : 0), 0)
  out.push(`WAR TIME ${clock(war.tick)} | ${t.name}, side ${SIDES[side]} | towns ${[0, 1].map(s => war.towns.filter(o => war.side(o) === s).length).join(' to ')}, ${war.towns.filter(o => o.team < 0).length} free (${SIDES[0]} to ${SIDES[1]}) | units ${war.of(team).length} of ${limit(war.levels(team), war.teams.length, war.size)}${coming ? ` (${coming} more on order)` : ''} | men ${Math.round(own.reduce((s, u) => s + u.men, 0))} | lost ${Math.round(t.lost)}, killed ${Math.round(t.killed)}`)
  if (war.won >= 0) out.push(war.won === side ? 'THE WAR IS WON.' : 'The war is lost.')
  const pay = towns.reduce((s, o) => {
    for (const k of ['gold', 'men', 'horses', 'powder'] as const) s[k] += INCOME[o.trade][k] * o.level
    return s
  }, { gold: 0, men: 0, horses: 0, powder: 0 })
  if (!corps) out.push(`STORE gold ${Math.floor(store.gold)} (+${pay.gold}/min from towns, -${war.wages(team)} wages), men ${Math.floor(store.men)}${store.men >= 7999 ? ' (full, the rest wait in the towns)' : ''} (+${pay.men}/min, ${Math.round(towns.reduce((s, o) => s + o.people, 0))} left in our towns), horses ${Math.floor(store.horses)} (+${pay.horses}), powder ${Math.floor(store.powder)} (+${pay.powder}) | RIDERS ${t.riders} free${war.riders.some(r => r.team === team && !r.back) ? `, on the way: ${war.riders.filter(r => r.team === team && !r.back).map(r => `${r.label} (${Math.ceil(Math.hypot(r.to[0] - r.x, r.to[1] - r.y) / war.ride(team))} s)`).join(', ')}` : ''} | HEADQUARTERS ${squareOf(t.hq.x, t.hq.y)} [${Math.round(t.hq.x)},${Math.round(t.hq.y)}]`)
  const bad = dangers(war, team, corps)
  if (bad.length && what !== 'units' && what !== 'news') out.push('', 'DANGER, worst first', ...bad.slice(0, all ? 20 : 8).map(s => '! ' + s), ...(bad.length > 8 && !all ? [`  … and ${bad.length - 8} more`] : []))
  if (what === 'summary') {
    out.push('', 'CORPS')
    for (const name of names) {
      const list = own.filter(u => u.corps === name), { x, y } = centre(list), spread = Math.max(...list.map(u => far(u, { x, y }))), tasks = new Map<string, number>()
      for (const u of list) {
        const d = doing(war, u, side).replace(/ \(.*/, '').replace(/,.*/, '')
        tasks.set(d, (tasks.get(d) ?? 0) + 1)
      }
      out.push(`${name.padEnd(6)} ${String(list.length).padStart(2)} units, ${Math.round(list.reduce((s, u) => s + u.men, 0))} men (${armsOf(list)}), resolve ${Math.round(list.reduce((s, u) => s + war.resolve(u), 0) / list.length)}, around ${squareOf(x, y)} [${Math.round(x)},${Math.round(y)}]${spread > 600 ? `, spread over ${Math.round(spread * 2)} m` : ''}: ${[...tasks].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([d, n]) => `${n} ${d}`).join(', ')}${list.every(u => u.camp) ? ' (in camp)' : ''}${(t.bled[name]?.[0] ?? 0) + (t.bled[name]?.[1] ?? 0) > 25 ? ` | last minute: lost ${Math.round(t.bled[name]![0])}, killed ${Math.round(t.bled[name]![1])}` : ''}`)
    }
    if (names.includes('R')) out.push('       R is everybody who was raised and not put in a corps yet: {"to": "R", "do": "corps", "name": "IV"}')
  }
  if (what === 'units' || all) {
    for (const name of names) out.push('', `CORPS ${name}`, ...own.filter(u => u.corps === name).map(u => unitLine(war, u)))
    const plans = war.plans.filter(p => p.team === team && p.units.some(id => own.some(u => u.id === id)))
    if (plans.length) out.push('', 'WAITING PLANS', ...plans.slice(0, 30).map(p => `${many(p.units.flatMap(id => war.unit(id)?.name ?? []), 4, s => s)}: ${p.label}${late(war, p)}`))
    // Who has which standing orders, so a helper or a new session can see it
    const orders = new Map<string, Unit[]>()
    for (const u of own) orders.set(u.rules.map(r => r.name).join(', ') || 'none', [...orders.get(u.rules.map(r => r.name).join(', ') || 'none') ?? [], u])
    if (all && orders.size) out.push('', 'STANDING ORDERS', ...[...orders].map(([rules, l]) => `${many(l, 6, u => u.name)}: ${rules}`))
  }
  if (what === 'summary' || what === 'enemy' || all) {
    const groups = crowds(war, side), full = what !== 'summary', old = Object.entries(war.ghosts[side as 0 | 1]).map(([id, g]) => ({ u: war.unit(Number(id)), ...g })).filter(g => g.u && !g.u.gone && !war.visible(g.u, side)).sort((a, b) => b.tick - a.tick)
    out.push('', `ENEMY in sight: ${groups.reduce((s, g) => s + g.length, 0)} units`)
    for (const g of groups.slice(0, full ? 40 : 8)) {
      const { x, y } = centre(g), near = own.length ? Math.min(...own.map(u => far(u, { x, y }))) : 0
      out.push(`${squareOf(x, y)} [${Math.round(x)},${Math.round(y)}] ${g.length} unit${g.length > 1 ? 's' : ''}, about ${Math.round(g.reduce((s, u) => s + u.men, 0) / 100) * 100} men (${armsOf(g)}), ${Math.round(near)} m from us, facing ${wind(g.reduce((s, u) => s + u.fx, 0), g.reduce((s, u) => s + u.fy, 0))}${full ? '' : `: ${many(g, 6, u => war.code(u))}`}`)
      if (full) {
        for (const u of g) {
          const close = Math.min(...own.map(o => far(o, u)), 9999)
          out.push(`   ${war.code(u)} ${KINDS[u.kind]!.name.toLowerCase()}, about ${Math.max(20, Math.round(u.men / 50) * 50)} men at [${Math.round(u.x)},${Math.round(u.y)}] facing ${bearing(u.fx, u.fy)}° in ${shapeWords(u)}${u.speed > 1 ? `, moving ${wind(u.fx, u.fy)}` : ''}${u.routing ? ', RUNNING' : close < 700 ? `, looks ${spirit(war.resolve(u))}` : ''}${u.melee ? ', in melee' : ''}`)
        }
      }
    }
    if (old.length) out.push(`Seen earlier: ${many(old, full ? 40 : 8, g => `${war.code(g.u!)} ${KINDS[g.u!.kind]!.key} at ${squareOf(g.x, g.y)} ${Math.round((war.tick - g.tick) / RATE)} s ago`)}`)
    const mates = war.units.filter(u => !u.gone && u.team !== team && war.side(u) === side)
    if (mates.length) {
      const by = new Map<string, Unit[]>()
      for (const u of mates) by.set(u.corps, [...by.get(u.corps) ?? [], u])
      out.push('', `ALLY ${war.teams[mates[0]!.team]!.name}: ${[...by].map(([c, l]) => `corps ${c} ${l.length} units at ${squareOf(centre(l).x, centre(l).y)}`).join(', ')}`)
    }
  }
  if (what === 'towns' || all || what === 'summary') {
    out.push('', 'TOWNS')
    for (const o of war.towns) {
      const owner = o.team === team ? 'ours' : o.team < 0 ? 'free' : war.teams[o.team]!.name
      const line = `${o.name.padEnd(11)} ${squareOf(o.x, o.y).padEnd(3)} [${o.x},${o.y}] ${owner}, ${LEVELS[o.level]} (${o.level}), ${o.trade}`
      if (o.team === team) {
        const b = (Object.keys(BUILDINGS) as (keyof typeof BUILDINGS)[]).filter(k => o.buildings[k]).map(k => `${k} ${o.buildings[k]}`).join(', ')
        out.push(`${line} | ${b || 'no buildings'} | ${o.jobs.length ? o.jobs.map(j => jobLine(war, o, j)).join(', ') : 'IDLE'}`)
      } else if (what !== 'summary' || o.team < 0) out.push(line + (war.side(o) === side ? '' : o.walls <= 0 ? '' : war.sees(side, o.x, o.y) ? `, walls ${Math.round(o.walls)}` : ', has walls') + taking(war, o, side))
    }
    if (what === 'summary') out.push(`The enemy holds ${war.towns.filter(o => o.team >= 0 && war.side(o) !== side).map(o => `${o.name} ${squareOf(o.x, o.y)}`).join(', ') || 'no town'}`)
    if (!corps) out.push(`Known: ${t.techs.map(k => TECHS[k].name).join(', ') || 'no research yet'}${t.marks.length ? ` | MARKS of the player: ${t.marks.map(m => `${m.name} ${m.kind === 'line' ? `from ${squareOf(m.x, m.y)} to ${squareOf(m.x2, m.y2)}` : m.kind === 'route' ? `by ${[...new Set(m.points!.map(p => squareOf(...p)))].join(', ')}` : squareOf(m.x, m.y)} [${Math.round(m.x)},${Math.round(m.y)}]`).join(', ')}` : ''}`)
  }
  const news = war.news.filter(n => n.n > since && (n.sides & 1 << side || ((n.type === 'mark' || n.type === 'say') && n.team === team)))
  if (news.length && what !== 'units') out.push('', 'NEWS since your last report', ...news.slice(what === 'news' ? -60 : -12).map(n => `${clock(n.tick)} ${n.text}`), ...(news.length > 12 && what !== 'news' ? [`(${news.length - 12} older ones: report news)`] : []))
  return out.join('\n')
}

// ——— The map ———

export interface View { x: number; y: number; /** Metres from left to right */ span: number }
const INK = '#2b2118', PAPER = '#efe4c6', OURS = '#2747a8', THEIRS = '#c9251b', OCHRE = '#a07400'
const r1 = (n: number) => Math.round(n * 10) / 10
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Hills by little strokes down the slope, woods, river, roads: the part of the map that never changes, in metres */
function ground(land: Land): string {
  const { w, h, cols, rows } = land
  const out: string[] = []
  let wood = ''
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (land.cover[r * cols + c] !== WOOD) continue
      let n = 1
      while (c + n < cols && land.cover[r * cols + c + n] === WOOD) n++
      wood += `M${c * CELL - 3} ${r * CELL - 3}h${n * CELL + 6}v${CELL + 6}h-${n * CELL + 6}z`
      c += n
    }
  }
  out.push(`<path d="${wood}" fill="#a9c08f"/>`)
  let trees = ''
  for (let y = 30; y < h; y += 62) for (let x = 30 + y % 2 * 30; x < w; x += 62) if (land.ground(x, y) === WOOD) trees += `M${x - 13} ${y}a13 13 0 1 1 26 0a13 13 0 1 1-26 0`
  out.push(`<path d="${trees}" fill="#86a56d"/>`)
  const strokes = ['', '', '']
  for (let y = 25; y < h; y += 50) {
    for (let x = 25 + (y / 50 | 0) % 2 * 25; x < w; x += 50) {
      const gx = (land.high(x + 20, y) - land.high(x - 20, y)) / 40, gy = (land.high(x, y + 20) - land.high(x, y - 20)) / 40, steep = Math.hypot(gx, gy)
      if (steep < 0.028 || Math.abs(land.river(y) - x) < 50) continue
      const long = Math.min(46, 16 + steep * 220), dx = -gx / steep * long / 2, dy = -gy / steep * long / 2
      strokes[steep > 0.12 ? 2 : steep > 0.06 ? 1 : 0] += `M${Math.round(x - dx)} ${Math.round(y - dy)}l${Math.round(dx * 2)} ${Math.round(dy * 2)}`
    }
  }
  strokes.forEach((d, i) => out.push(`<path d="${d}" stroke="#8a6a44" stroke-width="${[4, 6, 8][i]}" stroke-opacity="${[0.45, 0.6, 0.75][i]}" fill="none"/>`))
  let river = ''
  for (let y = -50; y <= h + 50; y += 50) river += `${river ? 'L' : 'M'}${Math.round(land.river(y))} ${y}`
  out.push(`<path d="${river}" fill="none" stroke="#5f93b5" stroke-width="64" stroke-linejoin="round"/>`)
  const roads = land.roads.map(({ way }) => 'M' + way.map(p => p.map(Math.round).join(' ')).join('L')).join('')
  out.push(`<path d="${roads}" fill="none" stroke="${INK}" stroke-width="20" stroke-linejoin="round"/><path d="${roads}" fill="none" stroke="${PAPER}" stroke-width="12" stroke-linejoin="round"/>`)
  for (const c of land.crossings) out.push(c.ford ? `<path d="M${c.x - 46} ${c.y - 12}h92M${c.x - 46} ${c.y + 12}h92" stroke="${PAPER}" stroke-width="9" stroke-dasharray="14 9"/>` : `<path d="M${c.x - 52} ${c.y - 15}h104v30h-104z" fill="${PAPER}" stroke="${INK}" stroke-width="7"/>`)
  return out.join('')
}
const grounds = new WeakMap<Land, string>()

/** The staff map as SVG, 1200 wide. Text grows with the zoom, so it can always be read. */
export function staffMap(war: War, team: number, view?: Partial<View>, options: { labels?: boolean } = {}): string {
  const { land } = war, { w, h } = land, side = team < 0 ? -1 : war.teams[team]!.side, span = Math.min(w, Math.max(500, view?.span ?? w)), tall = span * 2 / 3, px = span / 1200
  const left = Math.min(w - span, Math.max(0, (view?.x ?? w / 2) - span / 2)), top = Math.min(h - tall, Math.max(0, (view?.y ?? h / 2) - tall / 2)), close = span <= 2600
  if (!grounds.has(land)) grounds.set(land, ground(land))
  const out: string[] = [], text = (x: number, y: number, s: string, size: number, fill: string, anchor = 'middle') => out.push(`<text x="${r1(x)}" y="${r1(y)}" font-size="${r1(size * px)}" fill="${fill}" text-anchor="${anchor}" stroke="${PAPER}" stroke-width="${r1(size * px * 0.28)}" paint-order="stroke" stroke-linejoin="round">${esc(s)}</text>`)
  const inside = (p: { x: number; y: number }, m = 60) => p.x > left - m && p.y > top - m && p.x < left + span + m && p.y < top + tall + m
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r1(left)} ${r1(top)} ${span} ${r1(tall)}" width="1200" height="800" font-family="Sofia Sans Condensed" font-weight="700"><rect width="${w}" height="${h}" fill="${PAPER}"/>`, grounds.get(land)!)

  // Where nobody of ours can see
  if (side >= 0 && war.won < 0) {
    const eyes = war.units.filter(u => !u.gone && war.side(u) === side).map(u => [u.x, u.y, KINDS[u.kind]!.sight ** 2] as const), homes = war.towns.filter(t => war.side(t) === side).map(t => [t.x, t.y, (420 + t.level * 60) ** 2] as const), air = war.works.filter(w => w.kind === 'balloon' && w.built >= 1 && war.side(w) === side).map(w => [w.x, w.y, 2500 ** 2] as const), all = [...eyes, ...homes, ...air]
    let dark = ''
    for (let y = 0; y < h; y += 100) {
      for (let x = 0; x < w; x += 100) {
        let n = 0
        while (x + n * 100 < w && !all.some(([ex, ey, d]) => (ex - x - n * 100 - 50) ** 2 + (ey - y - 50) ** 2 < d)) n++
        if (n) dark += `M${x} ${y}h${n * 100}v100h-${n * 100}z`
        x += n * 100
      }
    }
    out.push(`<defs><pattern id="h" width="${r1(9 * px)}" height="${r1(9 * px)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${r1(9 * px)}" stroke="${INK}" stroke-width="${r1(2.2 * px)}" stroke-opacity=".3"/></pattern></defs><path d="${dark}" fill="url(#h)"/>`)
  }
  let grid = ''
  for (let x = 0; x <= w; x += SQUARE) grid += `M${x} 0V${h}`
  for (let y = 0; y <= h; y += SQUARE) grid += `M0 ${y}H${w}`
  out.push(`<path d="${grid}" stroke="${INK}" stroke-width="${r1(0.9 * px)}" stroke-opacity=".35" fill="none"/>`)
  for (let c = 0; c < w / SQUARE; c++) if (inside({ x: (c + 0.5) * SQUARE, y: top + 1 }, 0)) text((c + 0.5) * SQUARE, top + 17 * px, String.fromCharCode(65 + c), 17, INK)
  for (let r = 0; r < h / SQUARE; r++) if (inside({ x: left + 1, y: (r + 0.5) * SQUARE }, 0)) text(left + 5 * px, (r + 0.5) * SQUARE + 6 * px, String(r + 1), 17, INK, 'start')

  const colour = (who: number) => who < 0 ? '#7a6a52' : side < 0 ? TEAMS.find(t => t.name === war.teams[who]!.name)!.coat : war.side({ team: who }) === side ? OURS : THEIRS
  const names: [x: number, y: number, half: number][] = [], titles: (() => void)[] = []
  for (const t of war.towns) {
    if (!inside(t, 200)) continue
    const fill = colour(t.team), size = 34 + t.level * 7
    let houses = ''
    for (let i = 0; i < 5 + t.level * 3; i++) {
      const a = i * 2.4, d = 14 + Math.sqrt(i) * size * 0.42
      houses += `M${Math.round(t.x + Math.cos(a) * d - 13)} ${Math.round(t.y + Math.sin(a) * d - 10)}h26v20h-26z`
    }
    out.push(`<path d="${houses}" fill="${fill}" stroke="${INK}" stroke-width="3"/>`)
    if (t.walls > 0) out.push(`<rect x="${t.x - 145}" y="${t.y - 145}" width="290" height="290" fill="none" stroke="${INK}" stroke-width="14" stroke-dasharray="40 10"/>`)
    titles.push(() => text(t.x, t.y - size * 1.25 - 8 * px, t.name, close ? 24 : 20, INK))
    names.push([t.x, t.y - size * 1.25 - 8 * px, t.name.length * 5.5 * px])
    if (!close) continue
    text(t.x, t.y + size * 1.25 + 18 * px, `${LEVELS[t.level]}${t.team < 0 ? ', free' : ''}`, 15, INK)
    names.push([t.x, t.y + size * 1.25 + 18 * px, 30 * px])
  }
  for (const c of land.crossings) if (inside(c)) {
    text(c.x, c.y + 34 * px, c.name, 14, INK)
    names.push([c.x, c.y + 34 * px, c.name.length * 3.6 * px])
  }
  for (const w of war.works) {
    if (!inside(w) || (side >= 0 && war.side(w) !== side && !war.sees(side, w.x, w.y))) continue
    const c = colour(w.team)
    out.push(w.kind === 'redoubt' ? `<path d="M${w.x - 40} ${w.y + 25}v-40l20-22h40l20 22v40" fill="none" stroke="${c}" stroke-width="9" transform="rotate(${bearing(w.fx, w.fy)} ${w.x} ${w.y})"/>` : w.kind === 'bridge' ? `<path d="M${w.x - 52} ${w.y - 15}h104v30h-104z" fill="${PAPER}" stroke="${c}" stroke-width="7"/>` : w.kind === 'abatis' ? `<path d="M${w.x - 55} ${w.y}h110M${w.x - 40} ${w.y - 15}l25 30M${w.x - 10} ${w.y - 15}l25 30M${w.x + 20} ${w.y - 15}l25 30" stroke="${c}" stroke-width="7" transform="rotate(${bearing(w.fx, w.fy)} ${w.x} ${w.y})"/>` : `<circle cx="${w.x}" cy="${w.y}" r="24" fill="${PAPER}" stroke="${c}" stroke-width="8"/>`)
  }

  const shown = war.units.filter(u => !u.gone && (side < 0 || war.visible(u, side)) && inside(u, 120))
  // Orders of our own, as arrows
  if (team >= 0) {
    const arrows = new Map<string, string>()
    for (const u of shown) {
      if (u.team !== team || !u.task || u.routing || Math.hypot(u.task.x - u.x, u.task.y - u.y) < 60) continue
      const on = u.task.target >= 0 ? war.unit(u.task.target) : undefined, end = on && !on.gone && war.visible(on, side) ? [on.x, on.y] : [u.task.x, u.task.y], path = u.task.path.length ? [...u.task.path.slice(0, -1), end] : [end]
      const key = ['attack', 'assault', 'charge', 'occupy', 'pursue', 'breach', 'raze'].includes(u.task.do) ? 'hot' : 'cold', last = path.length > 1 ? path[path.length - 2]! : [u.x, u.y], dx = end[0]! - last[0]!, dy = end[1]! - last[1]!, d = Math.hypot(dx, dy) || 1, hx = dx / d * 11 * px, hy = dy / d * 11 * px
      arrows.set(key, `${arrows.get(key) ?? ''}M${Math.round(u.x)} ${Math.round(u.y)}${path.map(p => `L${Math.round(p[0]!)} ${Math.round(p[1]!)}`).join('')}m${r1(-hx - hy * 0.6)} ${r1(-hy + hx * 0.6)}L${Math.round(end[0]!)} ${Math.round(end[1]!)}l${r1(-hx + hy * 0.6)} ${r1(-hy - hx * 0.6)}`)
    }
    for (const [key, d] of arrows) out.push(`<path d="${d}" fill="none" stroke="${OURS}" stroke-opacity="${close ? 0.75 : 0.5}" stroke-width="${r1((key === 'hot' ? 3.2 : 1.8) * px)}" stroke-dasharray="${r1(9 * px)} ${r1(5 * px)}"/>`)
  }
  for (const [id, g] of Object.entries(side < 0 ? {} : war.ghosts[side as 0 | 1])) {
    const u = war.unit(Number(id))
    if (!u || u.gone || war.visible(u, side) || !inside(g) || war.tick - g.tick > 600 * RATE) continue
    out.push(`<rect x="${g.x - 13 * px}" y="${g.y - 6 * px}" width="${26 * px}" height="${12 * px}" fill="${PAPER}" stroke="${THEIRS}" stroke-width="${r1(2 * px)}" stroke-dasharray="${r1(4 * px)} ${r1(3 * px)}"/>`)
    if (close) text(g.x, g.y + 20 * px, `${war.code(u)} ${Math.round((war.tick - g.tick) / RATE)} s ago`, 13, THEIRS)
  }
  // Muskets reach this far
  if (span <= 1600) for (const u of shown) if (armOf(u) === 'foot' && !u.routing && !u.camp && (side < 0 || war.side(u) !== side)) out.push(`<path d="${box(u, KINDS[u.kind]!.range)}" fill="${colour(u.team)}" fill-opacity=".09"/>`)
  for (const u of shown) {
    const c = colour(u.team), arm = armOf(u), [front, deep] = sizeOf(u), w = Math.max(front, 15 * px), d = Math.max(deep, 7 * px), turn = bearing(u.fx, u.fy), hollow = u.square || u.routing
    const body = `<rect x="${r1(-w / 2)}" y="${r1(-d / 2)}" width="${r1(w)}" height="${r1(d)}" fill="${hollow || arm === 'guns' || u.camp ? PAPER : c}" stroke="${c}" stroke-width="${r1(u.square ? 4 * px : 2 * px)}"${u.routing ? ` stroke-dasharray="${r1(3 * px)} ${r1(3 * px)}"` : ''}/>`
    const more = arm === 'horse' ? `<path d="M${r1(-w / 2)} ${r1(d / 2)}L${r1(w / 2)} ${r1(-d / 2)}" stroke="${PAPER}" stroke-width="${r1(2.4 * px)}"/>` : arm === 'guns' ? [-0.3, 0, 0.3].map(a => `<circle cx="${r1(a * w)}" cy="0" r="${r1(Math.max(2.4 * px, d * 0.2))}" fill="${c}"/>`).join('') : arm === 'work' ? `<circle r="${r1(d * 0.32)}" fill="${PAPER}"/>` : ''
    out.push(`<g transform="translate(${r1(u.x)} ${r1(u.y)}) rotate(${turn})">${body}${more}<path d="M0 ${r1(-d / 2)}v${r1(-5 * px)}" stroke="${c}" stroke-width="${r1(2.4 * px)}"/></g>`)
  }
  // Nobody stands on the name of a town.
  for (const write of titles) write()
  if (options.labels !== false) {
    if (close) {
      // Names find a free place: below, above, or further out.
      for (const u of shown) {
        const s = side < 0 || war.side(u) === side ? `${u.name}${span <= 1600 ? ` ${Math.round(u.men)}·${war.resolve(u)}` : ''}` : war.code(u), half = s.length * 3.4 * px, [front, deep] = sizeOf(u), off = Math.max(Math.abs(u.fy) * deep + Math.abs(u.fx) * front, 10 * px) / 2
        const spot = [off + 14 * px, -off - 5 * px, off + 28 * px, -off - 19 * px, off + 42 * px].find(dy => !names.some(([x, y, h]) => Math.abs(x - u.x) < h + half && Math.abs(y - u.y - dy) < 13 * px))
        if (spot === undefined) continue
        names.push([u.x, u.y + spot, half])
        text(u.x, u.y + spot, s, 14, colour(u.team))
      }
    } else if (side >= 0) {
      // Not over the name of a town or of another corps
      const label = (x: number, y: number, s: string, size: number, fill: string) => {
        const half = s.length * size * 0.26 * px, dy = [-16, 26, -36, 46, -56, 66].map(d => d * px).find(d => !names.some(([nx, ny, h]) => Math.abs(nx - x) < h + half && Math.abs(ny - y - d) < 19 * px)) ?? -16 * px
        names.push([x, y + dy, half])
        text(x, y + dy, s, size, fill)
      }
      for (const name of new Set(shown.filter(u => war.side(u) === side).map(u => u.corps))) {
        const list = shown.filter(u => u.corps === name && war.side(u) === side), { x, y } = centre(list)
        if (name !== 'R') label(x, y, name, 20, OURS)
      }
      for (const g of crowds(war, side)) if (g.length > 2) label(centre(g).x, centre(g).y, `${g.length} units`, 17, THEIRS)
    }
  }
  // Works give way to everybody else, and say nothing where there is no room.
  if (options.labels !== false) {
    for (const w of war.works) {
      if (!inside(w) || (side >= 0 && war.side(w) !== side && !war.sees(side, w.x, w.y))) continue
      const s = w.built < 1 ? `${w.kind} ${Math.round(w.built * 100)}%` : w.kind, half = s.length * 3.3 * px
      const spot = [30 + 16 * px, -34 - 6 * px, 30 + 30 * px, -34 - 20 * px, 30 + 44 * px, -34 - 34 * px].find(dy => !names.some(([x, y, h]) => Math.abs(x - w.x) < h + half && Math.abs(y - w.y - dy) < 15 * px))
      if (spot === undefined) continue
      names.push([w.x, w.y + spot, half])
      text(w.x, w.y + spot, s, 13, colour(w.team))
    }
  }
  if (team >= 0) {
    const t = war.teams[team]!
    for (const r of war.riders) if (r.team === team) out.push(`<circle cx="${r1(r.x)}" cy="${r1(r.y)}" r="${r1(4 * px)}" fill="${OCHRE}" stroke="${INK}" stroke-width="${r1(1.2 * px)}"/>`)
    out.push(`<path d="M${r1(t.hq.x)} ${r1(t.hq.y)}v${r1(-26 * px)}h${r1(19 * px)}l${r1(-5 * px)} ${r1(6 * px)}l${r1(5 * px)} ${r1(6 * px)}h${r1(-19 * px)}" fill="#ffcf21" stroke="${INK}" stroke-width="${r1(2 * px)}"/>`)
    if (close) text(t.hq.x, t.hq.y + 16 * px, 'Headquarters', 14, INK)
    for (const m of t.marks) {
      const { x, y } = m.kind === 'line' ? { x: (m.x + m.x2) / 2, y: (m.y + m.y2) / 2 } : m
      if (m.kind === 'line') out.push(`<path d="M${m.x} ${m.y}L${m.x2} ${m.y2}" stroke="#d98a00" stroke-width="${r1(5 * px)}" stroke-linecap="round"/>`)
      if (m.kind === 'route') out.push(`<path d="M${m.points!.map(p => p.join(' ')).join('L')}" fill="none" stroke="#d98a00" stroke-width="${r1(5 * px)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${r1(12 * px)} ${r1(8 * px)}"/>`)
      if (m.kind === 'area') out.push(`<circle cx="${m.x}" cy="${m.y}" r="${Math.round(Math.hypot(m.x2 - m.x, m.y2 - m.y))}" fill="#ffcf21" fill-opacity=".2" stroke="#d98a00" stroke-width="${r1(3 * px)}"/>`)
      out.push(`<path d="M${r1(x)} ${r1(y)}l${r1(-10 * px)} ${r1(-14 * px)}v${r1(-20 * px)}h${r1(20 * px)}v${r1(20 * px)}z" fill="#ffcf21" stroke="${INK}" stroke-width="${r1(2 * px)}"/><text x="${r1(x)}" y="${r1(y - 18 * px)}" font-size="${r1(17 * px)}" text-anchor="middle" fill="${INK}">${esc(m.name.split(' ').pop()!)}</text>`)
    }
  }
  const bar = span > 3000 ? 1000 : span > 1200 ? 500 : 100, bx = left + span - 24 * px - bar, by = top + tall - 16 * px
  out.push(`<path d="M${r1(bx)} ${r1(by - 6 * px)}v${r1(6 * px)}h${bar}v${r1(-6 * px)}" fill="none" stroke="${INK}" stroke-width="${r1(2.4 * px)}"/>`)
  text(bx + bar / 2, by - 8 * px, `${bar} m`, 15, INK)
  text(left + 24 * px, top + tall - 14 * px, `War time ${clock(war.tick)}${side < 0 ? '' : ', hatched: out of sight'}`, 15, INK, 'start')
  return out.join('') + '</svg>'
}
/** The ground in front of a unit, as far as its muskets reach */
function box(u: Unit, reach: number) {
  const [front, deep] = sizeOf(u), at = (a: number, b: number) => `${Math.round(u.x - u.fy * a + u.fx * b)} ${Math.round(u.y + u.fx * a + u.fy * b)}`, h = front / 2
  return u.square ? `M${at(-h - reach, -h - reach)}L${at(h + reach, -h - reach)}L${at(h + reach, h + reach)}L${at(-h - reach, h + reach)}Z` : `M${at(-h, deep / 2)}L${at(h, deep / 2)}L${at(h + reach * 0.5, deep / 2 + reach)}L${at(-h - reach * 0.5, deep / 2 + reach)}Z`
}
export const clockOf = clock
export const voice = VOICE
