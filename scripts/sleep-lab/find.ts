/**
 * Looks for heists worth playing: takes a base, moves a few things, and keeps what the solver finds good and what needs its own idea.
 * bun scripts/sleep-lab/find.ts <base> <least rounds> <most rounds> <seconds> [seed]
 */
import { copy, HOLD, opening, SIZE, step, type Level, type News } from '../../app/games/sleeponit/engine'
import { draw, write } from '../../app/games/sleeponit/heists'
import { ANY, solve } from '../../app/games/sleeponit/solver'

const BASES: Record<string, () => Level> = {
  first: () => draw(['#...D .1... 2.B.. ..... #...#', '..r.. .#... ..... ..*#. ...#.'], ['east 2'], false),
  hold: () => draw(['#...D .1..# 2.B.. ..... #...#', '#.r.. .#.o. ..... .o#.. .*.#.'], ['east 2'], false),
  both: () => draw(['.#..2 #...1 D...B ..#.# ##...', 'r.### ..... *#.=. .o#.. ..#..'], ['west 1'], true),
  down: () => draw(['##..D #12.# #.B.# #...# ##.##', '#r..# #.B.. ..... #...# ##.##', '#.r.# #.#.# ..... #..*# ##.##'], ['east 1', 'south 2'], false),
  deep: () => draw(['##D## #12.# #.B.# ##.## #####', '#r### #.B.# #...# ##.## #####', '#r### #...# #.#.. ##*## #####'], ['east 2', 'east 2'], true)
}
const [name = 'first', least = '3', most = '9', time = '30', from = '1'] = process.argv.slice(2)
let seed = Number(from)
const rnd = (n: number) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return Math.floor(seed / 2 ** 32 * n)
}

/** Swaps the contents of a few cells, and now and then moves a window. */
function vary(level: Level): Level {
  const { maps, windows, clock } = write(level)
  const rooms = maps.map(map => [...map.replace(/ /g, '')])
  for (let n = 1 + rnd(4); n; n--) {
    const room = rooms[rnd(rooms.length)]!, a = rnd(SIZE * SIZE), b = rnd(SIZE * SIZE)
    ;[room[a], room[b]] = [room[b]!, room[a]!]
  }
  if (!rnd(4)) windows[rnd(windows.length)] = `${['north', 'east', 'south', 'west'][rnd(4)]} ${rnd(SIZE)}`
  return draw(rooms.map(room => room.join('')), windows, clock)
}

interface Good { score: number; level: Level; line: string }
function judge(level: Level): Good | undefined {
  const limit = level.rooms.length === 2 ? 1.5e5 : 1.5e6, found = solve(level, undefined, { limit })
  if (!found || found.rounds > Number(most) + 4) return
  const s = copy(opening(level)), news: News[] = []
  for (const pair of found.moves) step(level, s, pair, news)
  const count = (kind: News['kind']) => news.filter(one => one.kind === kind).length
  const clock = level.clock && solve(level, undefined, { limit, banned: [ANY] }) === null
  const loose = solve(level, undefined, { limit, banned: [HOLD] })
  const hold = loose === null || !!loose && loose.rounds > found.rounds
  const inRange = found.rounds >= Number(least) && found.rounds <= Number(most)
  // Tilts that do something, falls and things in the way are fun; empty walking is not
  const score = (inRange ? 20 : -3 * Math.abs(found.rounds - Number(least))) + (clock ? 8 : 0) + (hold ? 8 : 0) + Math.min(5, count('tilt')) * 2 + Math.min(3, count('push')) - found.rounds / 2
  return { score, level, line: JSON.stringify({ score, rounds: found.rounds, clock, hold, tilts: count('tilt'), looked: found.looked, ...write(level) }) }
}

const until = Date.now() + Number(time) * 1000
let best = judge(BASES[name]!()), tried = 0, solved = 0
const good = new Map<string, number>()
console.log('base', best?.line ?? 'no answer')
while (Date.now() < until) {
  const next = judge(vary(best?.level ?? BASES[name]!()))
  tried++
  if (!next) continue
  solved++
  good.set(next.line, next.score)
  if (!best || next.score >= best.score - (rnd(5) ? 0 : 4)) best = next
}
console.log(`tried ${tried}, solved ${solved}`)
for (const [line] of [...good].sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log(line)
