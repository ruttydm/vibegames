/**
 * The flags of Where on Earth, made small: bun add --no-save svgo@4.0.0, then bun scripts/whereonearth/flags.ts <folder of the npm package flag-icons>
 * They come from flag-icons (MIT, github.com/lipis/flag-icons), cut to 4 by 3. This writes server/assets/whereonearth/flags.json,
 * and inks.json: the inks of every flag in words, biggest first, so that nobody has to see the difference between red and green.
 */
import { Resvg } from '@resvg/resvg-js'
import { readFileSync, writeFileSync } from 'node:fs'
import { optimize } from 'svgo'
import { COUNTRIES } from '../../app/games/whereonearth/countries'

const INKS: [name: string, r: number, g: number, b: number][] = [
  ['red', 205, 25, 40], ['red', 230, 50, 40], ['dark red', 130, 20, 50], ['orange', 255, 130, 30], ['yellow', 255, 210, 20], ['green', 0, 130, 70], ['green', 0, 100, 40], ['green', 70, 170, 60],
  ['blue', 0, 50, 150], ['blue', 20, 40, 100], ['blue', 0, 90, 190], ['light blue', 90, 175, 230], ['light blue', 0, 160, 220], ['white', 255, 255, 255], ['black', 10, 10, 10], ['brown', 130, 80, 40]
]
const out: Record<string, { svg: string; inks: string[] }> = {}
for (const { iso } of COUNTRIES) {
  const source = readFileSync(`${process.argv[2]}/flags/4x3/${iso.toLowerCase()}.svg`, 'utf8')
  const tidy = (precision: number) => optimize(source, { multipass: true, floatPrecision: precision, plugins: [{ name: 'preset-default' }, 'removeDimensions', { name: 'prefixIds', params: { prefix: 'f', delim: '' } }] }).data
  // The fine print of a coat of arms needs less than the big forms.
  let svg = tidy(2)
  if (svg.length > 9000) svg = tidy(1)
  const { pixels, width, height } = new Resvg(svg, { fitTo: { mode: 'width', value: 640 } }).render(), count = new Map<string, number>()
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue
    const [r, g, b] = pixels.subarray(i, i + 3), off = ([, x, y, z]: typeof INKS[number]) => (x - r!) ** 2 + (y - g!) ** 2 + (z - b!) ** 2
    const [name] = INKS.reduce((a, b) => off(b) < off(a) ? b : a)
    count.set(name, (count.get(name) ?? 0) + 1)
  }
  out[iso] = { svg, inks: [...count].filter(([, n]) => n > width * height * 0.025).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name]) => name) }
}
const save = (name: string, entries: [string, unknown][]) => {
  const text = `{\n${entries.map(([iso, value]) => ` "${iso}": ${JSON.stringify(value)}`).join(',\n')}\n}\n`
  writeFileSync(new URL(`../../server/assets/whereonearth/${name}.json`, import.meta.url), text)
  return Math.round(text.length / 1024)
}
save('inks', Object.entries(out).map(([iso, { inks }]) => [iso, inks]))
const size = save('flags', Object.entries(out).map(([iso, { svg }]) => [iso, svg]))
console.log(`${Object.keys(out).length} flags, ${size} KB`, Object.entries(out).map(([iso, { inks }]) => `${iso} ${inks.join('/')}`).join(' · '))
