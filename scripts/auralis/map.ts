/** Draws the roads and places over the painted maps, to check them: `bun scripts/auralis/map.ts beach out.svg` */
import { homedir } from 'node:os'
import { CHARTS } from '../../app/games/auralis/content/places'
import type { ZoneId } from '../../app/games/auralis/content/zones'
import { netOf } from '../../app/games/auralis/roads'

const [zone, out] = process.argv.slice(2) as [ZoneId, string], chart = CHARTS[zone]!, net = netOf(chart), from = `${homedir()}/.local/share/auralis-art/maps/${zone}.png`
const COLOURS: Record<string, string> = { road: '#fff', folk: '#4af', lair: '#f44', rare: '#f4f', champion: '#fa0', herb: '#4f4', ore: '#ccc', sight: '#ff4' }
await Bun.write(out, JSON.stringify({ from, lines: net.points.flatMap((a, i) => net.next[i]!.filter(([b]) => b > i).map(([b]) => [a, net.points[b]])), places: chart.places.map(({ id, kind, at }) => [id.split(':')[1], COLOURS[kind] ?? '#fff', at]) }))
