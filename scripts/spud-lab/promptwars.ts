/**
 * Pictures of Prompt Wars without a war to play: bun scripts/spud-lab/shoot.ts scripts/spud-lab/promptwars.ts line charge guns --patience=100
 * `line`, `charge`, `guns`, `camp` and `march` are staged; `battle` and `battle-far` are a real war between computers, just after the first blood. A word behind a
 * slash changes the picture: `line/near`, `line/phone`.
 */
import { Land } from '../../app/games/promptwars/land'
import { command } from '../../app/games/promptwars/marshal'
import { bearing, War, type Unit } from '../../app/games/promptwars/engine'
import { CAMP, MELEE, MOVES, RUNS, SQUARE_FLAG, type Frame, type Row } from '../../app/games/promptwars/room'
import { FieldView } from '../../app/games/promptwars/view'

const query = new URLSearchParams(location.search), [name = 'line', how = ''] = (query.get('scene') ?? 'line').split('/'), shot = query.has('shot'), frames = Number(query.get('frames') ?? 60)
const post = (path: string, body: BodyInit) => fetch(path, { method: 'POST', body })
for (const level of ['error', 'warn'] as const) {
  const own = console[level]
  console[level] = (...args) => {
    own(...args)
    if (shot) void post('/log', level + ': ' + args.map(x => x instanceof Error ? x.stack : String(x)).join(' ').slice(0, 2500))
  }
}
const fail = (e: unknown) => {
  console.error(e)
  void post('/fail?name=' + encodeURIComponent(query.get('scene') ?? ''), '')
}
addEventListener('error', e => fail(e.error ?? e.message))
addEventListener('unhandledrejection', e => fail(e.reason))

const canvas = document.querySelector('canvas')!, labels = document.createElement('div'), SEED = 7, size = 'small' as const
let n = 0
const unit = (team: number, kind: number, x: number, y: number, dir: number, files: number, o: { men?: number; flags?: number; gap?: number; doing?: string } = {}): Row => [++n, team, kind, Math.round(x), Math.round(y), dir, o.men ?? [560, 420, 600, 260, 280, 300, 130, 170, 130, 120, 200, 180][kind]!, files, o.flags ?? 0, o.gap ?? 1, 80, 0, 100, o.doing ?? '', 0, 0]
const flat = (land: Land) => {
  // Open ground in the middle of nowhere, and dry
  let best = [land.w / 2, land.h / 2], least = Infinity
  for (let y = 700; y < land.h - 700; y += 60) for (let x = 600; x < land.w - 600; x += 60) {
    let bad = 0
    for (let b = -240; b <= 240; b += 40) for (let a = -360; a <= 360; a += 40) bad += land.cover[Math.floor((y + b) / 20) * land.cols + Math.floor((x + a) / 20)] ? 1 : 0
    bad += Math.abs(x - land.river(y)) < 420 ? 99 : 0
    if (bad < least) [best, least] = [[x, y], bad]
  }
  return best as [number, number]
}
const empty = (): Frame => ({ t: 0, u: [], x: [], f: [], n: [] })

interface Scene { at: [number, number]; wide: number; turn?: number; first: Frame; next?: (i: number, f: Frame) => void }
const scenes: Record<string, (land: Land) => Scene> = {
  line(land) {
    const [x, y] = flat(land), f = empty()
    for (let i = 0; i < 4; i++) f.u.push(unit(0, i === 3 ? 2 : 0, x - 255 + i * 170, y + 62, 0, 190, { doing: 'hold' }))
    for (let i = 0; i < 4; i++) f.u.push(unit(1, i === 0 ? 2 : 0, x - 255 + i * 170, y - 62, 180, 190, { doing: 'attack', men: 560 - i * 60 }))
    f.u.push(unit(0, 3, x - 120, y + 170, 0, 60), unit(0, 5, x + 120, y + 175, 0, 60))
    return { at: [x, y], wide: 420, first: f, next: (i, g) => {
      if (i % 9 === 4) g.f.push(['volley', x - 255 + (i / 9 | 0) % 4 * 170, y + 62, x, y - 62, 120, 0, 0])
      if (i % 9 === 7) g.f.push(['volley', x - 255 + (i / 9 + 2 | 0) % 4 * 170, y - 62, x, y + 62, 120, 180, 1])
    } }
  },
  /** An about turn: `about/1` just before, `about/2` halfway, `about/3` after */
  about(land) {
    const [x, y] = flat(land), f = empty(), row = unit(0, 0, x, y, 0, 190, { flags: MOVES }), turn = { 1: 99, 2: 18, 3: 14 }[how] ?? 10
    f.u.push(row)
    return { at: [x, y], wide: 170, first: f, next: (i, g) => void g.u.push([...row.slice(0, 5), i < turn ? 0 : 180, ...row.slice(6)] as unknown as Row) }
  },
  charge(land) {
    const [x, y] = flat(land), f = empty(), ids: Row[] = []
    for (let i = 0; i < 3; i++) ids.push(unit(1, 3 + i, x - 150 + i * 150, y - 150, 180, 65, { flags: MOVES, doing: 'charge' }))
    f.u.push(...ids, unit(0, 0, x - 130, y + 50, 0, 60, { flags: SQUARE_FLAG }), unit(0, 0, x + 130, y + 60, 0, 60, { flags: SQUARE_FLAG }), unit(0, 4, x, y + 40, 0, 65, { flags: MELEE }), unit(1, 1, x + 20, y + 40, 180, 90, { flags: MELEE, men: 300 }), unit(0, 1, x + 20, y + 190, 200, 90, { flags: RUNS | MOVES, men: 200 }))
    return { at: [x, y], wide: 420, first: f, next: (i, g) => {
      for (const r of ids) g.u.push([...r.slice(0, 4), Math.round(y - 150 + i * 5), ...r.slice(5)] as unknown as Row)
      if (i % 8 === 3) g.f.push(['volley', x - 130, y + 30, x, y - 62, 50, 0, 0])
    } }
  },
  guns(land) {
    const [x, y] = flat(land), f = empty()
    f.u.push(unit(0, 6, x - 130, y + 20, 0, 40, { doing: 'bombard' }), unit(0, 7, x + 20, y + 20, 0, 40, { doing: 'bombard' }), unit(0, 8, x + 170, y + 20, 0, 40, { doing: 'bombard' }), unit(0, 0, x - 90, y + 100, 0, 60, { doing: 'hold' }), unit(0, 0, x + 110, y + 100, 0, 60, { doing: 'hold' }), unit(0, 9, x - 230, y + 110, 60, 1, { flags: MOVES }))
    f.works = [{ id: 1, team: 0, kind: 'redoubt', x: x + 170, y: y + 15, dir: 0, built: 1 }, { id: 2, team: 0, kind: 'depot', x: x + 10, y: y + 190, dir: 0, built: 1 }, { id: 3, team: 0, kind: 'abatis', x: x - 130, y: y - 60, dir: 0, built: 1 }]
    return { at: [x, y + 30], wide: 420, first: f, next: (i, g) => {
      if (i % 7 === 3) g.f.push(['cannon', x - 130 + (i / 7 | 0) % 3 * 150, y + 10, x, y - 300, 90, 0, 0])
    } }
  },
  camp(land) {
    const [x, y] = flat(land), f = empty()
    for (let i = 0; i < 6; i++) f.u.push(unit(0, [0, 1, 2, 3, 5, 6][i]!, x - 120 + i % 3 * 120, y - 60 + (i > 2 ? 110 : 0), 0, 20, { flags: CAMP }))
    f.hq = [{ x: x - 20, y: y + 180, team: 0 }]
    return { at: [x, y + 30], wide: 420, first: f }
  },
  march(land) {
    const site = land.sites[1]!, { x, y } = site, f = empty(), rows: Row[] = []
    for (let i = 0; i < 4; i++) rows.push(unit(1, i ? 0 : 2, x - 260, y + 60 + i * 130, 0, 8, { flags: MOVES }))
    rows.push(unit(1, 6, x - 190, y + 190, 0, 1, { flags: MOVES }))
    f.u.push(...rows)
    f.towns = land.sites.map((_, i) => ({ team: i % 3 - 1, level: 1 + i % 3, taking: 0, walls: i === 1 ? 800 : 0, alarm: false, jobs: 0 }))
    return { at: [x - 60, y + 60], wide: 620, first: f, next: (i, g) => {
      for (const r of rows) g.u.push([...r.slice(0, 4), Math.round(r[4] - i * 2.5), ...r.slice(5)] as unknown as Row)
    } }
  },
  town(land) {
    const s = land.sites[how === 'near' ? 0 : 1]!, f = empty()
    f.towns = land.sites.map((_, i) => ({ team: i % 2, level: 3, taking: 0, walls: 0, alarm: false, jobs: 0 }))
    f.u.push(unit(0, 4, s.x - 20, s.y + 60, 90, 8, { flags: MOVES }), unit(0, 6, s.x - 30, s.y + 110, 90, 1, { flags: MOVES }))
    return { at: [s.x, s.y + 40], wide: 320, first: f }
  },
  wood(land) {
    let best = [0, 0], most = 0
    for (let r = 8; r < land.rows - 8; r += 3) for (let c = 8; c < land.cols - 8; c += 3) {
      let n = 0
      for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) n += land.cover[(r + b) * land.cols + c + a] === 1 || land.cover[(r + b) * land.cols + c + a] === 2 ? 1 : 0
      if (n > most && n < 130) [best, most] = [[c * 20, r * 20], n]
    }
    const f = empty()
    f.u.push(unit(0, 1, best[0]!, best[1]! + 90, 0, 120, { gap: 2, doing: 'skirmish' }))
    return { at: [best[0]!, best[1]!], wide: 420, first: f }
  },
  river(land) {
    const c = land.crossings.find(c => !c.ford)!, f = empty()
    f.towns = land.sites.map(() => ({ team: -1, level: 2, taking: 0, walls: 0, alarm: false, jobs: 0 }))
    const rows = [unit(0, 0, c.x - 150, c.y, 90, 90, { flags: MOVES }), unit(0, 3, c.x - 20, c.y, 90, 60, { flags: MOVES }), unit(1, 1, c.x + 150, c.y + 90, 270, 150, { gap: 2, doing: 'hold' })]
    f.u.push(...rows)
    return { at: [c.x, c.y], wide: 420, first: f, next: (i, g) => {
      for (const r of rows.slice(0, 2)) g.u.push([...r.slice(0, 3), Math.round(r[3] + i * 6), ...r.slice(4)] as unknown as Row)
    } }
  },
  battle(land) {
    const war = new War(SEED, [{ side: 0, computer: true }, { side: 1, computer: true }], size), flags = (u: Unit) => (u.square ? SQUARE_FLAG : 0) | (u.camp ? CAMP : 0) | (u.routing ? RUNS : 0) | (u.melee ? MELEE : 0) | (u.speed > 0.4 ? MOVES : 0), more = how === 'late' ? 900 : 220
    const turn = () => {
      command(war, 0, 1)
      command(war, 1, 1)
      war.step()
    }
    let blood = 0
    while (war.tick < 300 * 25 && (!blood || war.tick < blood + more)) {
      turn()
      if (!blood && war.teams.some(t => t.lost > 60)) blood = war.tick
    }
    const frame = (): Frame => ({ ...empty(), t: war.tick, u: war.units.filter(u => !u.gone).map((u): Row => [u.id, u.team, u.kind, Math.round(u.x), Math.round(u.y), bearing(u.fx, u.fy), Math.round(u.men), u.files, flags(u), Math.round(u.gap * 10) / 10, war.resolve(u), 0, 100, u.task?.do ?? '', 0, 0]), f: war.flashes.map(f => [f.type, Math.round(f.x), Math.round(f.y), Math.round(f.tx), Math.round(f.ty), Math.round(f.wide), bearing(f.fx, f.fy), f.team]) })
    const first = frame(), at: [number, number, number] = [land.w / 2, land.h / 2, 0]
    first.towns = war.towns.map(t => ({ team: t.team, level: t.level, taking: 0, walls: t.walls, alarm: false, jobs: 0 }))
    for (const u of first.u) {
      const near = first.u.filter(o => Math.hypot(o[3] - u[3], o[4] - u[4]) < 260), score = Math.min(near.filter(o => o[1] === 0).length, near.filter(o => o[1] === 1).length) * 10 + near.length
      if (score > at[2]) at.splice(0, 3, near.reduce((s, o) => s + o[3], 0) / near.length, near.reduce((s, o) => s + o[4], 0) / near.length, score)
    }
    return { at: [at[0], at[1]], wide: 760, first, next: (_, g) => {
      turn()
      turn()
      Object.assign(g, frame())
    } }
  }
}

const land = new Land(SEED, size), scene = scenes[name]!(land), wide = { near: 190, mid: 800, far: 2400, all: 6000 }[how] ?? scene.wide
const view = new FieldView({ canvas, labels, seed: SEED, size, calm: false, light: how === 'phone', tv: false })
view.open = true
view.steady = shot
view.go({ x: scene.at[0], y: scene.at[1], wide, turn: scene.turn ?? 0 }, true)
view.feed(scene.first, true)
let i = 0, fed = 0, work = 0
const steps = frames - 1, step = (now: number) => {
  // Every picture is a tenth of a second; the server tells something new every 0.4 seconds.
  if (i % 4 === 0 && scene.next) {
    const f = empty()
    scene.next(fed++, f)
    view.feed(f)
  }
  const t0 = performance.now()
  // On this slow road only the last few pictures are really drawn.
  view.draw(shot ? 0.1 : 1 / 60, shot && i < steps - 1)
  work = performance.now() - t0
  void now
  if (shot && i++ === steps) {
    canvas.toBlob(async (blob) => {
      await post('/log', `${query.get('scene')}: ${work.toFixed(0)} ms, ${view.cost()}`)
      await post('/shot?name=' + encodeURIComponent(query.get('scene') ?? ''), blob!)
    })
    return
  }
  if (!shot) i++
  requestAnimationFrame(step)
}
requestAnimationFrame(step)
