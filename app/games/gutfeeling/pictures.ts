import { BACKDROPS, draw } from './art'
import { CAST, INKS, role, type Thing } from './cast'
import type { Picture } from './question'

const INK = '#151a2e', PAPER = '#fdfaf0', RED = '#d92b1e'
const n = (value: number) => +value.toFixed(1)
const point = (x: number, y: number, size: number, turn: number) => `${n(x + Math.sin(turn) * size)} ${n(y - Math.cos(turn) * size)}`

function jar(count: number, seed: number) {
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  // The jar is always about as full; many sweets are small sweets.
  const size = Math.sqrt(140 * 142 * 0.76 / (count * Math.PI)), sweets: string[] = []
  for (let row = 0; sweets.length < count; row++) {
    const room = Math.floor((140 - (row % 2 ? size : 0)) / (2 * size)), gap = (140 - room * 2 * size) / 2
    for (let i = 0; i < room && sweets.length < count; i++) {
      const x = 90 + gap + size * (2 * i + 1) + (random() - 0.5) * size * 0.25, y = 218 - size - row * size * 1.74 + (random() - 0.5) * size * 0.2
      sweets.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(size * 0.96)}" fill="${INKS[Math.floor(random() * 6)]![1]}"/>`)
    }
  }
  return `<path d="M0 206H320V240H0Z" fill="#c9985a"/><path d="M84 52H236Q244 60 244 74V212Q244 224 232 224H88Q76 224 76 212V74Q76 60 84 52Z" fill="#dff3f8"/>${sweets.join('')}<path d="M84 52H236Q244 60 244 74V212Q244 224 232 224H88Q76 224 76 212V74Q76 60 84 52Z" fill="none" stroke="${INK}" stroke-width="4"/><path d="M78 30H242V52H78Z" fill="${RED}"/><path d="M78 42H242V46H78Z" fill="${INK}"/><path d="M90 78V150" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`
}
function pizza(gone: number, turn: number) {
  const from = turn * Math.PI / 180 + gone * Math.PI / 50, to = turn * Math.PI / 180 + 2 * Math.PI, large = to - from > Math.PI ? 1 : 0
  const slice = (size: number, fill: string) => `<path d="M160 120L${point(160, 120, size, from)}A${size} ${size} 0 ${large} 1 ${point(160, 120, size, to)}Z" fill="${fill}"/>`
  const toppings = Array.from({ length: 34 }, (_, i) => {
    const angle = i * 2.39996, far = 16 + Math.sqrt(i / 34) * 62, at = ((angle - from) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), edge = 9 / far
    if (at < edge || at > to - from - edge) return ''
    const [x, y] = point(160, 120, far, angle).split(' ')
    return i % 3 ? `<circle cx="${x}" cy="${y}" r="7" fill="${RED}"/>` : `<circle cx="${x}" cy="${y}" r="3.500" fill="#1f7f4c"/>`
  }).join('')
  return `<rect width="320" height="240" fill="#63b3cf"/><circle cx="160" cy="124" r="112" fill="${INK}"/><circle cx="160" cy="120" r="112" fill="${PAPER}"/><circle cx="160" cy="120" r="92" fill="#e6e2d3"/>${slice(98, '#c9813d')}${slice(86, '#ffcf21')}${toppings}`
}
function sausage(long: number) {
  const unit = Math.min(30, 292 / long), left = 160 - long * unit / 2, right = left + long * unit, y = 168, B = '#a8642f', D = '#7a4420'
  const leg = (x: number) => `<rect x="${n(x)}" y="${y - 16}" width="8" height="16" rx="3" fill="${D}"/>`
  const thick = Math.min(11, unit * 0.4)
  return `<rect width="320" height="240" fill="#ffe3a3"/><path d="M0 ${y}H320V240H0Z" fill="#e9a66a"/>${leg(left + 14)}${leg(left + 24)}${leg(right - 46)}${leg(right - 36)}<path d="M${n(left + 2)} ${y - 42}Q${n(left + 2)} ${y - 26} ${n(left + 16)} ${y - 24}" fill="none" stroke="${B}" stroke-width="4" stroke-linecap="round"/><rect x="${n(left + 9)}" y="${y - 32}" width="${n(right - left - 32)}" height="22" rx="11" fill="${B}"/><rect x="${n(right - 40)}" y="${y - 52}" width="24" height="24" rx="10" fill="${B}"/><rect x="${n(right - 28)}" y="${y - 42}" width="28" height="13" rx="6" fill="#c5813f"/><circle cx="${n(right - 3)}" cy="${y - 38}" r="3" fill="${INK}"/><path d="M${n(right - 36)} ${y - 52}Q${n(right - 52)} ${y - 44} ${n(right - 42)} ${y - 26}Q${n(right - 30)} ${y - 26} ${n(right - 30)} ${y - 48}Z" fill="${D}"/><circle cx="${n(right - 21)}" cy="${y - 45}" r="3.500" fill="#fff"/><circle cx="${n(right - 20)}" cy="${y - 45}" r="1.800" fill="${INK}"/><rect x="${n(right - 42)}" y="${y - 26}" width="12" height="4" fill="${RED}"/>
<rect x="${n(160 - unit / 2)}" y="${n(208 - thick / 2)}" width="${n(unit)}" height="${n(thick)}" rx="${n(thick / 2)}" fill="#c93a2b"/><path d="M${n(160 - unit * 0.28)} ${n(206.500 - thick * 0.1)}H${n(160 + unit * 0.1)}" stroke="#ff9c86" stroke-width="1.600" stroke-linecap="round"/>`
}
function tower(lean: number) {
  const floors = Array.from({ length: 6 }, (_, i) => `<rect x="-27" y="${-26 * i - 28}" width="54" height="4" fill="${INK}"/>` + [-19, -7, 5, 17].map(x => `<path d="M${x - 3} ${-26 * i - 4}V${-26 * i - 15}a4 4 0 0 1 8 0V${-26 * i - 4}Z" fill="#8a8674"/>`).join('')).join('')
  return `<rect width="320" height="240" fill="#8fd8ff"/><path d="M0 200H320V240H0Z" fill="#8ed04b"/>${draw({ k: 'cloud', x: 62, y: 60, s: 1.1 })}${draw({ k: 'tree', x: 34, y: 212, s: 1.3 })}<g transform="translate(130 206) rotate(${lean})"><rect x="-24" y="-160" width="48" height="166" fill="#f4eeda"/>${floors}<rect x="-18" y="-178" width="36" height="20" fill="#f4eeda"/><path d="M-20 -178H20L0 -190Z" fill="${RED}"/></g><path d="M60 206H320V212H60Z" fill="#7cc04a"/>${draw({ k: 'person', x: 78, y: 222, s: 1.1, c: 0 })}`
}
/** Where a slide starts and ends on its picture */
export const TRACKS = { glass: [212, 42], bread: [30, 290], rope: [30, 290] } as const
/** A picture you put something on: `at` is from 0 to 100, or nothing yet. */
function slide(picture: Extract<Picture, { t: 'glass' | 'bread' | 'rope' }>, at?: number) {
  const [low, high] = TRACKS[picture.t], where = low + (high - low) * (at ?? 50) / 100
  if (picture.t === 'glass') return `<rect width="320" height="240" fill="#ffd9a0"/><path d="M0 206H320V240H0Z" fill="#c9985a"/><rect x="110" y="42" width="100" height="170" fill="#eef8fb"/>${at === undefined ? '' : `<rect x="110" y="${n(where)}" width="100" height="${n(212 - where)}" fill="#f58220"/><rect x="110" y="${n(where)}" width="100" height="4" fill="#ffb35c"/>`}<path d="M108 40V214H212V40" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M122 60V190" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`
  if (picture.t === 'bread') {
    const cuts = [70, 110, 150, 190, 230].map(x => `<path d="M${x} 138L${x + 22} 104" stroke="#f3cf8e" stroke-width="7" stroke-linecap="round"/>`).join('')
    return `<rect width="320" height="240" fill="#bfe3c9"/><rect x="14" y="76" width="292" height="100" rx="4" fill="#c9985a"/><rect x="30" y="94" width="260" height="56" rx="14" fill="#8a4b25"/><rect x="30" y="92" width="260" height="54" rx="14" fill="#d18b43"/>${cuts}${at === undefined ? '' : `<rect x="${n(where - 1.5)}" y="84" width="3" height="76" fill="${INK}"/><path d="M${n(where - 7)} 160H${n(where + 7)}V204Q${n(where)} 212 ${n(where - 7)} 204Z" fill="${RED}"/><path d="M${n(where - 7)} 160H${n(where + 7)}V166H${n(where - 7)}Z" fill="${INK}"/>`}`
  }
  const size = 62 / CAST[picture.who].h
  return `${BACKDROPS.farm}<path d="M30 176H290" stroke="${INK}" stroke-width="4"/><path d="M30 160V192M290 160V192" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><g font-family="Dela Gothic One, sans-serif" font-size="17" fill="${INK}" text-anchor="middle"><text x="30" y="214">0</text><text x="284" y="214">${picture.to}</text></g>${at === undefined ? '' : `${draw({ k: picture.who, x: where, y: 168, s: size })}<path d="M${n(where)} 178L${n(where - 7)} 190H${n(where + 7)}Z" fill="${RED}"/>`}`
}

/** Where everybody is, `time` seconds after the first one set off. */
export const walking = ({ things, gap, cross }: Extract<Picture, { t: 'parade' }>, time: number): Thing[] => things.flatMap((thing, i) => {
  const part = (time - i * gap) / cross, half = CAST[thing.k].w * thing.s / 2
  return part < 0 || part > 1 ? [] : [{ ...thing, x: -half + part * (320 + 2 * half), y: 206 - Math.abs(Math.sin((time - i * gap) * 7)) * 7 }]
})
/** The whole parade once more, in rows, to count them. */
export const lined = (things: Thing[]): Thing[] => things.map((thing, i) => ({ ...thing, x: 34 + i % 5 * 63, y: 76 + Math.floor(i / 5) * 74, s: Math.min(1.5, 40 / CAST[thing.k].h, 50 / CAST[thing.k].w) }))

/** Rings round what the question was about, with numbers when it was about counting */
function rings(things: Thing[], marks: number[], count?: boolean) {
  return marks.map((mark, i) => {
    const { k, x, y, s } = things[mark]!, w = role(k).w * s / 2 + 4, h = role(k).h * s / 2 + 4, top = y - role(k).h * s / 2
    const ring = (ink: string, width: number) => `<rect x="${n(x - w)}" y="${n(top - h)}" width="${n(2 * w)}" height="${n(2 * h)}" rx="9" fill="none" stroke="${ink}" stroke-width="${width}"/>`
    return count
      ? `<g transform="translate(${n(x)} ${n(Math.max(9, y - role(k).h * s - 3))})"><circle r="8" fill="${RED}" stroke="#fff" stroke-width="1.500"/><text y="3.600" text-anchor="middle" font-family="Dela Gothic One, sans-serif" font-size="9.500" fill="#fff">${i + 1}</text></g>`
      : ring('#fff', 7) + ring(RED, 4)
  }).join('')
}
export function paint(picture: Picture, { at, marks = [], count, over }: { at?: number; marks?: number[]; count?: boolean; over?: boolean } = {}) {
  if (picture.t === 'scene') return BACKDROPS[picture.place] + picture.things.map(draw).join('') + rings(picture.things, marks, count)
  if (picture.t === 'parade') {
    const things = over ? lined(picture.things) : []
    return BACKDROPS.farm + things.map(draw).join('') + rings(things, marks, count)
  }
  if (picture.t === 'jar') return `<rect width="320" height="240" fill="#ffe9a8"/>` + jar(picture.n, picture.seed)
  if (picture.t === 'pizza') return pizza(picture.gone, picture.turn)
  if (picture.t === 'sausage') return sausage(picture.long)
  if (picture.t === 'tower') return tower(picture.lean)
  if (picture.t === 'noise') return ''
  return slide(picture, at)
}
