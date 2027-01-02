/**
 * The looks that finds can have besides flat ink, so they match their game. A find is always drawn in flat ink first; a look
 * turns that drawing into what the game is made of. This runs in the browser that `scripts/finds-bake.ts` opens.
 */
import type { Look } from '../app/finds/ink'

const INK = '#151a2e'
/** Without the ink outlines: a real thing has none. A wide ink line under the same line in colour was its outline too. */
export const bare = (art: string) => art
  .replace(/<path d="([^"]+)" fill="none" stroke="#151a2e"[^>]*\/><path(?= d="\1" fill="none")/g, '<path data-solid=""')
  .replace(/<(path|rect|ellipse|circle)\b([^>]*)\/>/g, (all, tag: string, rest: string) => /fill="none"|data-print/.test(rest) ? all : `<${tag}${/ stroke=/.test(rest) ? ' data-solid=""' : ''}${rest.replace(/ stroke(-[a-z]+)?="[^"]*"/g, '')}/>`)
/** The darker tones are painted shade, and here the light makes its own. They stay as a soft tint. */
const SHADES = ['#9c1713', '#d99a00', '#7a4320', '#c9985a', '#0f6a3a', '#14508c', '#6ba3cf', '#d95a94', '#8a94b4', '#323a5e', '#c25c0c', '#5630a0', '#3fa78a', '#5a6430']
const part = (ink: string, kind: 'line' | 'pipe' | 'flat' | 'solid', wide: number) => kind === 'pipe' ? 'pipe' : kind === 'line' ? ink === '#fdfaf0' && wide <= 5 ? 'glint' : 'thin' : kind === 'flat' && SHADES.includes(ink) ? 'tint' : 'thing'
const each = (art: string, filter: (ink: string, kind: 'line' | 'pipe' | 'flat' | 'solid', wide: number) => string) => art.replace(/<(path|rect|ellipse|circle)\b([^>]*)\/>/g, (all, tag: string, rest: string) => {
  // What is printed on a map has no body
  if (rest.includes('data-print')) return all
  const ink = /(?:fill|stroke)="(#[0-9a-f]+)"/.exec(rest)?.[1] ?? INK
  return `<${tag}${rest} filter="url(#${filter(ink, /fill="none"/.test(rest) ? rest.includes('data-solid') ? 'pipe' : 'line' : rest.includes('data-solid') ? 'solid' : 'flat', +(/stroke-width="([\d.]+)"/.exec(rest)?.[1] ?? 0))})"/>`
})
interface Light { round: number; dome: number; high: number; rough: number; shine: number; sharp: number; glare: string; warm: string; low: number; shade: number }
/** One filter that gives a flat shape a belly, light from the top left and a shadow on what lies under it */
function lit(id: string, area: string, { round, dome, high, rough, shine, sharp, glare, warm, low, shade }: Light) {
  return `<filter id="${id}" ${area} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" result="grain"/>
<feGaussianBlur in="SourceAlpha" stdDeviation="${round}" result="edge"/><feGaussianBlur in="SourceAlpha" stdDeviation="${dome}" result="belly"/>
<feComposite in="edge" in2="belly" operator="arithmetic" k2=".5" k3=".5" result="smooth"/>
<feComposite in="smooth" in2="grain" operator="arithmetic" k1="${rough}" k2="${1 - rough / 2}" result="height"/>
<feDiffuseLighting in="height" surfaceScale="${high}" diffuseConstant="1.2" lighting-color="${warm}" result="light"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
<feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="${1 - low + 0.12}" k2="${low}" result="body"/>
<feSpecularLighting in="height" surfaceScale="${high}" specularConstant="${shine}" specularExponent="${sharp}" lighting-color="${glare}" result="spark"><feDistantLight azimuth="235" elevation="52"/></feSpecularLighting>
<feComposite in="spark" in2="body" operator="arithmetic" k2=".7" k3="1"/><feComposite in2="SourceAlpha" operator="in" result="thing"/>
<feGaussianBlur in="SourceAlpha" stdDeviation="1.7"/><feOffset dx="1.4" dy="2.4"/><feColorMatrix values="0 0 0 0 .07 0 0 0 0 .05 0 0 0 0 .09 0 0 0 ${shade} 0" result="shadow"/>
<feMerge><feMergeNode in="shadow"/><feMergeNode in="thing"/></feMerge></filter>`
}
const tint = (area: string) => `<filter id="tint" ${area} filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="3"/><feComponentTransfer><feFuncA type="linear" slope=".45"/></feComponentTransfer></filter><filter id="glint" ${area} filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="1"/><feComponentTransfer><feFuncA type="linear" slope=".6"/></feComponentTransfer></filter>`
const solid = (light: Light) => (art: string, area: string) => `<defs>${lit('thing', area, light)}${lit('thin', area, { ...light, round: 1.2, dome: 2, high: light.high * 0.5 })}${lit('pipe', area, { ...light, round: 1.6, dome: 3.4, high: light.high * 0.7 })}${tint(area)}</defs>`
  + each(bare(art), part)

const CLAY = { round: 2.6, dome: 8, high: 15, rough: 0.05, shine: 0.3, sharp: 13, glare: '#fff3dc', warm: '#fff0da', low: 0.16, shade: 0.6 }
const TOY = { round: 1.5, dome: 5, high: 9, rough: 0, shine: 0.75, sharp: 30, glare: '#ffffff', warm: '#ffffff', low: 0.2, shade: 0.5 }

/** Ant Colony: soft light, an outline in a darker tone of its own colour, and a shadow on the soil */
const soil = (art: string, area: string) => `<defs>${lit('thing', area, { round: 1.4, dome: 11, high: 9, rough: 0.04, shine: 0.16, sharp: 9, glare: '#fff6c8', warm: '#fff4d2', low: 0.3, shade: 0.3 })}${lit('thin', area, { round: 1, dome: 2, high: 3, rough: 0, shine: 0.1, sharp: 9, glare: '#fff6c8', warm: '#fff4d2', low: 0.4, shade: 0.3 })}${lit('pipe', area, { round: 1, dome: 3, high: 6, rough: 0, shine: 0.14, sharp: 9, glare: '#fff6c8', warm: '#fff4d2', low: 0.35, shade: 0.3 })}${tint(area)}
<filter id="cast" ${area} filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceAlpha" stdDeviation="2.4"/><feOffset dx="5" dy="6"/><feColorMatrix values="0 0 0 0 .1 0 0 0 0 .06 0 0 0 0 .02 0 0 0 .5 0" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#cast)">${each(bare(art), part)}</g>`

/** EvoSim: everything is a living cell. Its skin glows, its inside is see-through, and it lights the water around it. */
const glow = (art: string, area: string) => `<defs><filter id="cell" ${area} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="3.4" result="soft"/><feComposite in="SourceAlpha" in2="soft" operator="arithmetic" k2="1.9" k3="-1.5" k4=".22" result="skin"/>
<feComposite in="SourceGraphic" in2="skin" operator="in"/><feComposite in2="SourceAlpha" operator="in"/><feColorMatrix values="1.25 0 0 0 .08 0 1.25 0 0 .1 0 0 1.25 0 .1 0 0 0 1.15 0" result="body"/>
<feMorphology in="SourceAlpha" operator="erode" radius="1.1" result="in"/><feComposite in="SourceGraphic" in2="in" operator="out"/><feColorMatrix values="1.2 0 0 0 .2 0 1.2 0 0 .24 0 0 1.2 0 .24 0 0 0 1 0" result="rim"/>
<feMerge><feMergeNode in="body"/><feMergeNode in="rim"/></feMerge></filter>
<filter id="dark" ${area} filterUnits="userSpaceOnUse"><feColorMatrix values="0 0 0 0 .02 0 0 0 0 .1 0 0 0 0 .14 0 0 0 .95 0"/></filter>
<filter id="halo" ${area} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="5"/><feColorMatrix values="1.1 0 0 0 .05 0 1.1 0 0 .12 0 0 1.1 0 .12 0 0 0 .75 0" result="far"/><feMerge><feMergeNode in="far"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#halo)">${each(bare(art), (ink) => ink === INK ? 'dark' : 'cell')}</g>`

export const LOOKS: Record<Exclude<Look, 'pixel' | 'liquid' | 'paint'>, (art: string, area: string) => string> = { clay: solid(CLAY), toy: solid(TOY), soil, glow }

/** The inks of a drawing, as numbers */
const rgb = (ink: string) => [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16)) as [number, number, number]
const nearest = (inks: [number, number, number][], r: number, g: number, b: number) => inks.reduce((best, ink, i) => {
  const far = (ink[0] - r) ** 2 + (ink[1] - g) ** 2 + (ink[2] - b) ** 2
  return far < best[1] ? [i, far] as [number, number] : best
}, [0, Infinity] as [number, number])[0]
/** A drawing on a grid, one ink per square and -1 where there is nothing. `many` is how closely it looks at a square. */
export function grid(pixels: Uint8ClampedArray, wide: number, high: number, many: number, inks: string[]) {
  const list = inks.map(rgb), squares = new Int8Array(wide * high).fill(-1), dark = inks.indexOf(INK)
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const count = new Map<number, number>()
      let empty = 0
      for (let v = 0; v < many; v++) {
        for (let u = 0; u < many; u++) {
          const at = ((y * many + v) * wide * many + x * many + u) * 4
          if (pixels[at + 3]! < 128) empty++
          else {
            const ink = nearest(list, pixels[at]!, pixels[at + 1]!, pixels[at + 2]!)
            count.set(ink, (count.get(ink) ?? 0) + 1)
          }
        }
      }
      // An outline is thin, so it only needs a third of a square. That keeps it in one piece.
      if (empty > many * many * 0.55) continue
      const best = [...count].sort((a, b) => b[1] - a[1])[0]
      squares[y * wide + x] = (count.get(dark) ?? 0) > many * many * 0.34 ? dark : best?.[0] ?? -1
    }
  }
  return squares
}
/**
 * The squares as paths, one per ink. It stays a drawing in flat inks, so a hole and the tests work as they always did. The thin
 * line closes the seams between rows, which show at some sizes. */
export function runs(squares: Int8Array, wide: number, inks: string[], size: number, from: number) {
  const round = (n: number) => +n.toFixed(2)
  return inks.map((ink, i) => {
    let d = ''
    for (let at = 0; at < squares.length; at++) {
      if (squares[at] !== i) continue
      let n = 1
      while ((at + n) % wide && squares[at + n] === i) n++
      d += `M${round(from + at % wide * size)} ${round(from + Math.floor(at / wide) * size)}h${round(n * size)}v${round(size)}h${-round(n * size)}z`
      at += n - 1
    }
    return d && `<path d="${d}" fill="${ink}" stroke="${ink}" stroke-width=".5" shape-rendering="crispEdges"/>`
  }).join('')
}
/** Liquid War: every colour is an army of grains. They are ragged where they flow, and darker where the crowd is thickest. */
export function pour(pixels: Uint8ClampedArray, side: number) {
  let seed = 7
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, out = new Uint8ClampedArray(pixels.length)
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      // Most grains stay where they are, and some at the edge are further on
      const far = random() < 0.2 ? 4.5 : 1.3, fx = Math.round(x + (random() - 0.5) * far), fy = Math.round(y + (random() - 0.62) * far)
      if (fx < 0 || fy < 0 || fx >= side || fy >= side) continue
      const from = (fy * side + fx) * 4, to = (y * side + x) * 4
      if (pixels[from + 3]! < 128) continue
      const [r, g, b] = [pixels[from]!, pixels[from + 1]!, pixels[from + 2]!], grey = (r + g + b) / 3, light = 0.9 + random() * 0.16 - (random() < 0.08 ? 0.16 : 0)
      const strong = (c: number) => Math.min(255, Math.max(0, grey + (c - grey) * 1.45)) * light
      out.set([strong(r), strong(g), strong(b), 255], to)
    }
  }
  return out
}
