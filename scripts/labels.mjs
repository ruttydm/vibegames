import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { ANIMALS, bale, FRUITS, rosette } from '../app/games/bumpercrop/art.ts'
import { draw } from '../app/games/gutfeeling/art.ts'
import { CREW, INK as OUTLINE, kidPortrait, portrait, TRAPS } from '../app/games/mindthestep/art.ts'
import { unfold } from '../app/games/whereonearth/world.ts'
import { ART } from '../app/games/notmymess/art.ts'

// Draws every game's art: thumbnail.svg (320x180), hero.svg (the same with room for words on the left) and card.svg (for its card:
// with room for the name above it, and its floor running on below, where the time and the stars are).
// Run: bun scripts/labels.mjs
const out = 'public/games'
const INK = '#151a2e', PAPER = '#fdfaf0', RED = '#d92b1e', SUN = '#ffcf21'
const f = n => +n.toFixed(1)
const svg = (label, body, box = '0 0 320 180"') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box} role="img" aria-label="${label}">\n${body.trim()}\n</svg>\n`
/** What the bottom of the picture stands on, when that isn't the ground of the game. On a card it runs on below the picture. */
const FLOOR = {
  suepeople: '#3a24a0',
  antcolony: '#8c2a1c', liquidwar: '#1f6fd6', lunar: '#fff0c9', waterloo: '#151a2e', mudcrowns: '#7a4b2a', digin: '#54301f',
  overthetop: '#6b4a31', auralis: '#b87527', wingit: '#77b1c6', auldlangsea: '#0d3a69', gutfeeling: '#4fae54', onemorerule: '#f4eeff',
  bumpercrop: '#34984f', mindthestep: '#b57c43', escargo: '#a9cf4e', pivot: '#07302a', peelout: '#fdfaf0', poker: '#151a2e',
  notmymess: '#f2a273', heavystarch: '#8a3f16'
}
/** Where a card stops showing the picture, for the ones that would run into the name or show their raw edge below */
const CROP = { antcolony: [-70, 184], digin: [-70, 188], liquidwar: [-70, 190], onemorerule: [-70, 186], peelout: [-14, 230], whereonearth: [-5, 230] }
/** What only a card has, where the picture starts */
const EDGE = { whereonearth: `<path fill="${INK}" d="M0-9h320v5H0z"/>`, party: `<path fill="${INK}" d="M0-15h320v6H0z"/>` }
const cardOf = (slug, art) => {
  const [top, bottom] = CROP[slug] ?? [], seen = CROP[slug] ? `<clipPath id="seen"><path d="M0 ${top}h320V${bottom}H0z"/></clipPath>\n<g clip-path="url(#seen)">\n${art.trim()}\n</g>` : art.trim()
  return (FLOOR[slug] ? `<path fill="${FLOOR[slug]}" d="M0 176h320v60H0z"/>\n` : '') + seen + (EDGE[slug] ?? '')
}
// hero.svg is the same print with room for words on the left: the art keeps to the right edge
const save = (slug, label, body, w, fit = 'xMaxYMax') => {
  const art = body.replace(/<g data-hero[^>]*>.*?<\/g>/s, '').replace(/ data-label/g, '')
  writeFileSync(`${out}/${slug}/thumbnail.svg`, svg(label, art))
  if (slug !== 'random') writeFileSync(`${out}/${slug}/card.svg`, svg(label, cardOf(slug, art), '12 -70 296 300"'))
  if (w) writeFileSync(`${out}/${slug}/hero.svg`, svg(label, body.replace(/<g data-label[^>]*>.*?<\/g>\n?/s, '').replace(/ data-hero/g, ''), `${320 - w} -10 ${w} 190" preserveAspectRatio="${fit}"`))
}
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const star = (x, y, r, k = 4, inner = .32, rot = 0) => 'M' + Array.from({ length: k * 2 }, (_, i) => {
  const a = rot + i * Math.PI / k - Math.PI / 2, q = i % 2 ? r * inner : r
  return f(x + Math.cos(a) * q) + ' ' + f(y + Math.sin(a) * q)
}).join('L') + 'Z'

// Snake: one long body looping over the label, with an ink plate printed slightly low.
{
  const G = '#0f7a46', L = '#8ed04b'
  const path = 'M-700 150H58Q84 150 84 124V62Q84 36 110 36H128Q154 36 154 62V118Q154 144 180 144H196Q222 144 222 118V78'
  save('snake', 'A green snake looping towards an apple', `
<path fill="${SUN}" d="M0 0h320v180H0z"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="${path}" stroke="${INK}" stroke-width="38" transform="translate(0 6)"/>
<path d="${path}" stroke="${G}" stroke-width="36"/>
<path d="${path}" stroke="${L}" stroke-width="15" stroke-dasharray=".1 24"/>
<path d="${path}" stroke="${G}" stroke-width="5" stroke-dasharray=".1 24"/>
</g>
<path d="M222 48V31M222 31l-9-11M222 31l9-11" fill="none" stroke="${RED}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M194 86Q190 46 222 42Q254 46 250 86Q246 104 222 104Q198 104 194 86Z" fill="${INK}" transform="translate(0 5)"/>
<path d="M194 84Q190 46 222 42Q254 46 250 84Q246 102 222 102Q198 102 194 84Z" fill="${G}"/>
<circle cx="207" cy="70" r="9.5" fill="${PAPER}"/><circle cx="237" cy="70" r="9.5" fill="${PAPER}"/>
<circle cx="208.500" cy="66.500" r="4.600" fill="${INK}"/><circle cx="238.500" cy="66.500" r="4.600" fill="${INK}"/>
<g transform="translate(287 54) scale(.92)">
<path d="M0-14C10-24 30-18 28 4C26 24 12 32 0 26C-12 32-26 24-28 4C-30-18-10-24 0-14Z" fill="${INK}" transform="translate(0 5)"/>
<path d="M0-14C10-24 30-18 28 4C26 24 12 32 0 26C-12 32-26 24-28 4C-30-18-10-24 0-14Z" fill="${RED}"/>
<path d="M0-13Q-1-24 5-32" fill="none" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/>
<path d="M4-22Q14-36 28-29Q20-16 4-22Z" fill="${G}"/>
<path d="M-18-2Q-17-9-10-11" fill="none" stroke="${PAPER}" stroke-width="4" stroke-linecap="round"/>
</g>
<g data-label fill="${INK}"><circle cx="34" cy="34" r="4"/><circle cx="40" cy="92" r="4"/></g>
<g fill="${INK}"><circle cx="116" cy="94" r="4"/><circle cx="188" cy="54" r="4"/><circle cx="282" cy="140" r="4"/></g>`, 472)
}

// Asteroids: a red ship splitting faceted rocks.
{
  const rock = (x, y, r, k, s) => {
    seed = s
    const p = Array.from({ length: k }, (_, i) => { const a = i / k * Math.PI * 2, q = r * (.8 + rnd() * .28); return [Math.cos(a) * q, Math.sin(a) * q] })
    const pts = q => q.map(v => v.map(f).join(' ')).join('L')
    const shade = p.filter((_, i) => i <= k / 2).concat(p.slice(0, Math.floor(k / 2) + 1).reverse().map(([a, b]) => [a * .72 - r * .12, b * .52 - r * .05]))
    return `<g transform="translate(${x} ${y})"><path d="M${pts(p)}Z" fill="${PAPER}"/><path d="M${pts(shade)}Z" fill="#8fb4d6"/>` +
      `<g fill="none" stroke="${INK}" stroke-width="${f(Math.max(2, r * .07))}"><circle cx="${f(-r * .25)}" cy="${f(-r * .3)}" r="${f(r * .2)}"/><circle cx="${f(r * .32)}" cy="${f(-r * .1)}" r="${f(r * .12)}"/><circle cx="${f(-r * .38)}" cy="${f(r * .25)}" r="${f(r * .1)}"/></g></g>`
  }
  seed = 91
  const stars = Array.from({ length: 34 }, () => `<circle cx="${f(rnd() * 320)}" cy="${f(rnd() * 180)}" r="${f(.8 + rnd() * 1.1)}"/>`).join('')
  const far = Array.from({ length: 30 }, (_, i) => `<circle cx="${f(-rnd() * 420)}" cy="${f(i % 2 ? rnd() * 24 : 156 + rnd() * 24)}" r="${f(.8 + rnd() * 1.1)}"/>`).join('')
  save('asteroids', 'A red rocket firing at drifting asteroids', `
<path fill="${INK}" d="M0 0h320v180H0z"/>
<g fill="${PAPER}">${stars}</g>
<g data-hero fill="${PAPER}">${far}</g>
<path fill="${SUN}" d="${star(136, 30, 11)}${star(30, 58, 8)}${star(292, 148, 9)}"/>
${rock(246, 58, 47, 11, 12)}${rock(182, 146, 21, 9, 5)}${rock(40, 24, 17, 8, 44)}${rock(300, 116, 12, 8, 8)}
<g fill="${SUN}"><circle cx="154" cy="91" r="4.500"/><circle cx="174" cy="81.500" r="4.500"/><circle cx="194" cy="72" r="4.500"/></g>
<g transform="translate(88 122) rotate(-25)">
<path d="M-32-13L-70-20L-58-9L-84 0L-58 9L-70 20L-32 13Z" fill="${SUN}"/><path d="M-32-7L-58 0L-32 7Z" fill="${PAPER}"/>
<path d="M-18-14L-38-34L-34-12ZM-18 14L-38 34L-34 12Z" fill="#8fb4d6"/>
<path d="M50 0Q26-22-14-19L-34-13V13L-14 19Q26 22 50 0Z" fill="${RED}"/>
<path d="M50 0Q26 22-14 19L-34 13V4Q16 12 50 0Z" fill="#9c1713"/>
<circle cx="12" cy="-3" r="8.500" fill="${PAPER}"/><circle cx="12" cy="-3" r="5" fill="${INK}"/>
</g>`, 540, 'xMaxYMid')
}

// EvoSim: a multicellular swimmer and its offspring.
{
  const P = '#ff93a5', M = '#a5ecd4', T = '#0b6f78'
  const cell = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${f(x + r * .12)}" cy="${f(y + r * .1)}" r="${f(r * .46)}" fill="${INK}"/><circle cx="${f(x - r * .12)}" cy="${f(y - r * .18)}" r="${f(r * .16)}" fill="${PAPER}"/>`
  save('evosim', 'A pink many-celled swimmer with a smaller yellow descendant', `
<path fill="${T}" d="M0 0h320v180H0z"/>
<g fill="none" stroke="${M}" stroke-width="3"><circle cx="28" cy="36" r="9"/><circle cx="48" cy="20" r="4"/><circle cx="196" cy="26" r="7"/><circle cx="294" cy="154" r="8"/><circle cx="212" cy="160" r="4.500"/><circle cx="270" cy="24" r="4"/></g>
<g fill="none" stroke-linecap="round">
<path d="M78 116Q58 104 48 124T22 134" stroke="${INK}" stroke-width="11" transform="translate(0 5)"/>
<path d="M78 116Q58 104 48 124T22 134" stroke="${PAPER}" stroke-width="7"/>
<path d="M84 72Q62 62 52 76T24 78" stroke="${PAPER}" stroke-width="5"/>
</g>
<path id="b" d="M74 92C66 54 88 30 118 36C138 14 178 24 180 54C204 66 202 104 178 114C172 142 134 152 116 136C94 142 76 122 74 92Z" fill="${INK}" transform="translate(0 7)"/>
<path d="M74 92C66 54 88 30 118 36C138 14 178 24 180 54C204 66 202 104 178 114C172 142 134 152 116 136C94 142 76 122 74 92Z" fill="${P}"/>
<path d="M130 86L104 66M130 86L148 52M130 86L170 86M130 86L144 120M130 86L102 108" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>
${cell(104, 66, 15, SUN)}${cell(150, 52, 14, M)}${cell(172, 86, 13, SUN)}${cell(144, 120, 14, M)}${cell(101, 109, 12, PAPER)}${cell(131, 87, 20, PAPER)}
<path d="M218 104Q206 92 198 100" fill="none" stroke="${PAPER}" stroke-width="4" stroke-linecap="round"/>
<g transform="translate(252 96) rotate(16)">
<path d="M-36 0C-34-24-10-30 6-24C30-26 42-4 32 14C22 32-6 30-14 24C-30 24-38 12-36 0Z" fill="${INK}" transform="translate(0 6)"/>
<path d="M-36 0C-34-24-10-30 6-24C30-26 42-4 32 14C22 32-6 30-14 24C-30 24-38 12-36 0Z" fill="${SUN}"/>
<path d="M0 0L-18 2M0 0L16-8M0 0L10 14" stroke="${RED}" stroke-width="4"/>
${cell(-19, 2, 8, PAPER)}${cell(17, -8, 9, M)}${cell(10, 14, 7, PAPER)}${cell(0, -1, 9, P)}
</g>
<g fill="${SUN}"><circle cx="214" cy="60" r="3.500"/><circle cx="226" cy="50" r="2.500"/><circle cx="236" cy="142" r="3"/><circle cx="292" cy="58" r="3.500"/><circle cx="304" cy="70" r="2.500"/><circle cx="60" cy="160" r="3"/></g>`, 516, 'xMaxYMid')
}

// Ant Colony: one worker hauling a strawberry home.
{
  const G = '#7cc04a', D = '#2c7a3a', B = '#8c2a1c'
  const leaf = (x, y, r, s) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0Q16-34 66-24Q54 18 0 0Z" fill="${D}"/><path d="M4-2Q30-10 56-20M22-8L28-20M36-12L44-3" fill="none" stroke="${G}" stroke-width="3" stroke-linecap="round"/></g>`
  const legs = 'M150 116L132 96L112 146M158 120L156 98L146 148M168 118L186 98L194 148'
  const seeds = [[-26, -20], [-6, -26], [16, -20], [-34, 0], [-14, -4], [8, -4], [28, -2], [-22, 16], [0, 16], [18, 14], [-6, 32]].map(([x, y]) => `<path d="M${x} ${y}v5"/>`).join('')
  save('antcolony', 'An ant carrying a strawberry twice its size', `
<path fill="${G}" d="M0 0h320v180H0z"/>
${leaf(-8, 30, -4, 1.35).replace('<g', '<g data-label')}${leaf(328, 24, 176, 1.2)}${leaf(300, 190, 236, 1.1)}
<path d="M-900 156Q-420 140-4 150Q80 142 160 150T324 148V184H-900Z" fill="${B}"/>
<g fill="${SUN}"><circle cx="24" cy="164" r="3"/><circle cx="60" cy="160" r="3"/><circle cx="96" cy="165" r="3"/><circle cx="132" cy="162" r="3"/><circle cx="168" cy="166" r="3"/><circle cx="204" cy="162" r="3"/><circle cx="240" cy="165" r="3"/><circle cx="276" cy="161" r="3"/><circle cx="308" cy="164" r="3"/></g>
<g data-hero fill="${SUN}">${Array.from({ length: 24 }, (_, i) => `<circle cx="${-12 - i * 36}" cy="${161 + i * 7 % 5}" r="3"/>`).join('')}</g>
<g transform="translate(150 54) rotate(-8)">
<path d="M0 52C-34 40-58 6-46-20C-34-40-8-36 0-28C8-36 34-40 46-20C58 6 34 40 0 52Z" fill="${INK}" transform="translate(0 5)"/>
<path d="M0 52C-34 40-58 6-46-20C-34-40-8-36 0-28C8-36 34-40 46-20C58 6 34 40 0 52Z" fill="${RED}"/>
<g stroke="${SUN}" stroke-width="4" stroke-linecap="round">${seeds}</g>
<path d="M-34-30L-14-26L-22-44L-2-32L6-52L12-31L32-42L22-25L40-26Q20-12 0-20Q-18-12-34-30Z" fill="${D}"/>
</g>
<g fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="${legs}"/><path d="M204 100Q212 84 226 86M210 104Q224 92 236 98" stroke-width="4.500"/><path d="M196 96L186 78" /></g>
<ellipse cx="116" cy="116" rx="32" ry="20" fill="${INK}" transform="rotate(12 116 116)"/>
<ellipse cx="160" cy="118" rx="18" ry="11" fill="${INK}"/><circle cx="199" cy="108" r="16" fill="${INK}"/>
<path d="M94 106Q104 98 120 101" stroke="${PAPER}" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="204" cy="104" r="5" fill="${PAPER}"/><circle cx="205.500" cy="104" r="2.200" fill="${INK}"/>`, 440)
}

// Waterloo: the cannon at the moment it fires.
{
  const wheel = (x, y, r) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="none" stroke="${INK}" stroke-width="13" transform="translate(0 4)"/><circle r="${r}" fill="none" stroke="${SUN}" stroke-width="9"/>${Array.from({ length: 6 }, (_, i) => `<path d="M0 ${-r + 3}V${r - 3}" stroke="${SUN}" stroke-width="5.500" transform="rotate(${i * 30})"/>`).join('')}<circle r="10" fill="${INK}"/><circle r="4" fill="${SUN}"/></g>`
  save('waterloo', 'A field cannon firing', `
<path fill="${RED}" d="M0 0h320v180H0z"/>
<path d="M-900 150Q-300 160 0 142Q70 124 150 138T320 128V180H-900Z" fill="${INK}"/>
<path d="${star(254, 58, 62, 11, .56, .2)}" fill="${INK}" transform="translate(0 5)"/>
<path d="${star(254, 58, 62, 11, .56, .2)}" fill="${SUN}"/>
<path d="${star(254, 58, 38, 9, .55, .1)}" fill="${PAPER}"/>
<g transform="translate(118 98) rotate(-17)">
<path d="M-56-19Q-68 0-56 19L40 15V20H52V15L112 12V17H122V-17H112V-12L52-15V-20H40V-15Z" fill="${INK}" transform="translate(1 6)"/>
<path d="M-56-19Q-68 0-56 19L40 15V20H52V15L112 12V17H122V-17H112V-12L52-15V-20H40V-15Z" fill="${PAPER}"/>
<path d="M-60 4Q-60 12-56 19L40 15V20H52V15L112 12V17H122V5Z" fill="#b9cbe0"/>
<circle cx="-70" cy="0" r="8" fill="${PAPER}"/><path d="M-34-18V18M-24-17V17" stroke="${INK}" stroke-width="3"/>
</g>
<path d="M112 116L22 156" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path d="M112 113L22 153" stroke="${SUN}" stroke-width="11" stroke-linecap="round"/>
${wheel(112, 122, 36)}
<g fill="${PAPER}"><circle cx="206" cy="158" r="10"/><circle cx="228" cy="158" r="10"/><circle cx="250" cy="158" r="10"/><circle cx="217" cy="140" r="10"/><circle cx="239" cy="140" r="10"/><circle cx="228" cy="122" r="10"/></g>
<g fill="none" stroke="${INK}" stroke-width="2.500" stroke-linecap="round"><path d="M201 156a6 6 0 0 1 5-4M223 156a6 6 0 0 1 5-4M245 156a6 6 0 0 1 5-4M212 138a6 6 0 0 1 5-4M234 138a6 6 0 0 1 5-4M223 120a6 6 0 0 1 5-4"/></g>
<g fill="${PAPER}"><path d="${star(34, 32, 12, 5, .42)}${star(78, 22, 8, 5, .42)}${star(54, 66, 7, 5, .42)}"/></g>`, 540)
}

// Party: a mirror ball in crossed spotlights.
{
  const V = '#4a1c9c', C = [SUN, '#ff74b8', '#7fe3ee', PAPER, '#8a55e0']
  let tiles = ''
  seed = 33
  const R = 62, bands = 11
  for (let i = 0; i < bands; i++) {
    const a = -Math.PI / 2 + i * Math.PI / bands, b = a + Math.PI / bands * .88
    const n = Math.max(6, Math.round(22 * Math.cos((a + b) / 2)))
    for (let j = 0; j < n; j++) {
      const l = j * 2 * Math.PI / n + i * .35, e = l + 2 * Math.PI / n * .88
      if (Math.cos((l + e) / 2) <= .06) continue
      const q = [[a, l], [a, e], [b, e], [b, l]].map(([p, t]) => f(R * Math.cos(p) * Math.sin(t)) + ' ' + f(R * Math.sin(p)))
      const lit = Math.hypot(Math.cos(a) * Math.sin(l) + .35, Math.sin(a) + .35) < .42
      tiles += `<path d="M${q.join('L')}Z" fill="${lit && rnd() > .3 ? PAPER : C[Math.floor(rnd() * C.length)]}"/>`
    }
  }
  save('party', 'A mirror ball lit by spotlights', `
<path fill="${V}" d="M0 0h320v180H0z"/>
<path d="M-10 186L96-10H150ZM330 186L170-10H224Z" fill="#6a35c9"/><path d="M40 186L20-10H58ZM280 186L262-10H300Z" fill="#5a28b2"/>
<path d="M160 0V30" stroke="${PAPER}" stroke-width="4"/><path d="M148 20h24v12h-24z" fill="${SUN}"/>
<circle cx="160" cy="98" r="67" fill="${INK}"/><g transform="translate(160 92) rotate(-14)"><circle r="66" fill="${INK}"/>${tiles}</g>
<path fill="${PAPER}" d="${star(124, 58, 20)}${star(206, 116, 15)}"/>
<path fill="${SUN}" d="${star(48, 48, 14)}${star(270, 36, 17)}${star(252, 146, 11)}${star(74, 140, 12)}"/>
<path fill="#ff74b8" d="${star(28, 108, 8)}${star(292, 98, 9)}${star(98, 24, 6)}"/>`)
}

// Liquid War: a drop of water in a general's hat, with its puddle of an army.
{
  const B = '#1f6fd6', D = '#164fa0'
  const drop = (x, y, s, fill = B) => `<path d="M0-20C9-8 14-1 14 7A14 14 0 0 1-14 7C-14-1-9-8 0-20Z" fill="${fill}" transform="translate(${x} ${y}) scale(${s})"/>`
  const recruit = (x, y, s) => drop(x, y + 3, s, INK) + drop(x, y, s) +
    [[-4, 3.2, PAPER], [5, 3.2, PAPER], [-3, 1.6, INK], [6, 1.6, INK]].map(([dx, r, c]) => `<circle cx="${f(x + dx * s)}" cy="${f(y + 6 * s)}" r="${f(r * s)}" fill="${c}"/>`).join('')
  const pool = 'M-760 190V158Q-420 146-160 154Q-60 142 20 150Q70 138 118 146Q170 132 214 146Q246 150 262 164Q272 176 262 190Z'
  save('liquidwar', 'A drop of water in a general’s hat leading an army of smaller drops', `
<path fill="#ff8fc0" d="M0 0h320v180H0z"/>
<path d="M330 190V120Q306 112 296 128Q284 132 288 148Q272 156 282 172Q276 182 284 190Z" fill="${INK}" transform="translate(-3 4)"/>
<path d="M330 190V120Q306 112 296 128Q284 132 288 148Q272 156 282 172Q276 182 284 190Z" fill="${RED}"/>
<g fill="${PAPER}"><circle cx="300" cy="142" r="6"/><circle cx="315" cy="139" r="6"/></g><g fill="${INK}"><circle cx="297" cy="143" r="3"/><circle cx="312" cy="140" r="3"/></g>
<path d="${pool}" fill="${INK}" transform="translate(3 5)"/>
<path d="${pool}" fill="${B}"/>
<g data-label>${recruit(28, 126, 1.25)}${recruit(70, 112, .95)}</g>
${recruit(106, 128, 1.15)}
<path d="M176 38C200 70 216 86 216 110A40 40 0 0 1 136 110C136 86 152 70 176 38Z" fill="${INK}" transform="translate(4 5)"/>
<path d="M176 38C200 70 216 86 216 110A40 40 0 0 1 136 110C136 86 152 70 176 38Z" fill="${B}"/>
<path d="M146 112Q148 134 168 141" fill="none" stroke="${PAPER}" stroke-width="5" stroke-linecap="round"/>
<circle cx="172" cy="96" r="10" fill="${PAPER}"/><circle cx="197" cy="96" r="10" fill="${PAPER}"/>
<circle cx="175" cy="97" r="5" fill="${INK}"/><circle cx="200" cy="97" r="5" fill="${INK}"/>
<path d="M160 83l18 5M208 82l-17 6" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/>
<path d="M176 120q10 7 20-1" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
<path d="M118 76Q134 70 144 48Q176 8 208 46Q218 66 236 70Q206 86 176 80Q146 86 118 76Z" fill="${INK}"/>
<path d="M126 74Q142 68 152 52Q178 22 200 50Q210 66 226 70" fill="none" stroke="${SUN}" stroke-width="3"/>
<circle cx="177" cy="54" r="10" fill="${RED}"/><circle cx="177" cy="54" r="6" fill="${PAPER}"/><circle cx="177" cy="54" r="2.600" fill="${B}"/>
<path d="M212 118L268 62" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M214 116L268 62" stroke="${PAPER}" stroke-width="4.500" stroke-linecap="round"/>
<path d="M210 106l16 16" stroke="${SUN}" stroke-width="6" stroke-linecap="round"/><circle cx="211" cy="119" r="8" fill="${D}"/>
<g fill="${B}"><circle cx="244" cy="126" r="4"/><circle cx="256" cy="140" r="3"/></g>`, 440)
}

// Lunar: a lander on its last burn above a striped deck.
{
  const M = '#fff0c9', C = '#e0b96f'
  const ground = 'M-760 190V214Q-300 128 40 138Q90 140 116 146H232Q262 138 330 142V190Z'
  save('lunar', 'A moon lander firing its engine just above a landing deck', `
<path fill="#f58220" d="M0 0h320v180H0z"/>
<g fill="${INK}"><path d="${star(66, 40, 10)}"/><path d="${star(288, 82, 8)}"/><circle cx="104" cy="70" r="2.500"/><circle cx="246" cy="24" r="2.500"/><circle cx="302" cy="122" r="2"/><g data-label><path d="${star(24, 92, 7)}"/><circle cx="28" cy="30" r="2.500"/></g></g>
<circle cx="276" cy="40" r="19" fill="${SUN}"/>
<path d="${ground}" fill="${INK}" transform="translate(0 -4)"/>
<path d="${ground}" fill="${M}"/>
<g fill="${C}"><ellipse cx="62" cy="160" rx="26" ry="8"/><ellipse cx="286" cy="164" rx="22" ry="7"/><ellipse cx="172" cy="172" rx="30" ry="6"/><ellipse cx="-60" cy="158" rx="30" ry="7"/></g>
<path d="M118 146h112" stroke="${INK}" stroke-width="13"/><path d="M122 146h104" stroke="${SUN}" stroke-width="7" stroke-dasharray="13 10"/>
<path d="M161 100h26l-13 44z" fill="${RED}"/><path d="M167 100h14l-7 26z" fill="${SUN}"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M150 82L126 118M198 82L222 118M116 118h20M212 118h20" stroke="${INK}" stroke-width="12"/><path d="M150 82L126 118M198 82L222 118M116 118h20M212 118h20" stroke="${PAPER}" stroke-width="5"/></g>
<path d="M164 90h20l6 14h-32z" fill="#5b6484" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M134 66h80v26h-80z" fill="${RED}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M144 79h12M192 79h12" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
<path d="M150 65L141 46L158 20H190L207 46L198 65Z" fill="${PAPER}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<circle cx="174" cy="43" r="13" fill="${INK}"/><circle cx="174" cy="43" r="8.500" fill="#8fd8ff"/><path d="M169 42q1-4 5-5" fill="none" stroke="${PAPER}" stroke-width="2.500" stroke-linecap="round"/>
<path d="M174 20V6M174 6l12 4-12 4" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`, 460)
}

// Auld Lang Sea: a pirate ship with playing cards for sails, a mermaid's tail and fireworks.
{
  const G = '#14508c', D = '#0d3a69', L = '#2f74b5', W = '#8a4b25', T = '#25b0a3'
  const spade = (x, y, s, c) => `<path d="M0-13C5-6 13-1 13 6C13 13 5 14 2 9Q3 15 6 18H-6Q-3 15-2 9C-5 14-13 13-13 6C-13-1-5-6 0-13Z" fill="${c}" transform="translate(${x} ${y}) scale(${s})"/>`
  const heart = (x, y, s, c) => `<path d="M0 15C-6 8-14 3-14-5C-14-13-4-15 0-7C4-15 14-13 14-5C14 3 6 8 0 15Z" fill="${c}" transform="translate(${x} ${y}) scale(${s})"/>`
  const card = (x, y, w, h, r, inside) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="${-w / 2}" y="${-h / 2 + 4}" width="${w}" height="${h}" rx="5" fill="${INK}"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5" fill="${PAPER}"/>${inside}</g>`
  const burst = (x, y, r, c, k = 12) => `<path stroke="${c}" stroke-width="${f(r * .13)}" stroke-linecap="round" d="${Array.from({ length: k }, (_, i) => {
    const a = i / k * Math.PI * 2, q = i % 2 ? .75 : 1
    return `M${f(x + Math.cos(a) * r * .35)} ${f(y + Math.sin(a) * r * .35)}L${f(x + Math.cos(a) * r * q)} ${f(y + Math.sin(a) * r * q)}`
  }).join('')}"/>`
  const wave = (y, step, c) => `<path d="M-760 200V${y}${`q${step / 2}-14 ${step} 0`.repeat(Math.ceil(1100 / step))}V200Z" fill="${c}"/>`
  save('auldlangsea', 'A pirate ship with playing cards for sails, under fireworks, with a mermaid’s tail in the waves', `
<path fill="${G}" d="M0 0h320v180H0z"/>
${burst(262, 40, 27, SUN)}${burst(296, 86, 15, '#ff9ccb', 10)}${burst(222, 20, 11, PAPER, 8)}
<g data-label>${burst(46, 42, 24, RED)}${burst(22, 92, 12, SUN, 8)}</g>
<g fill="${PAPER}"><path d="${star(84, 22, 7)}"/><circle cx="286" cy="14" r="2"/><circle cx="240" cy="74" r="2"/><circle cx="66" cy="84" r="2"/></g>
${wave(136, 44, L)}
<g transform="rotate(-4 158 120)">
<path d="M124 118V34M178 118V22" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
<path d="M178 22h34l-9 8 9 8h-34z" fill="${INK}"/><circle cx="189" cy="29" r="3.500" fill="${PAPER}"/>
${card(124, 72, 48, 64, -5, heart(0, 1, 1.25, RED))}
${card(180, 78, 54, 72, 4, spade(0, -1, 1.45, INK))}
<path d="M82 112L60 98M226 116L254 98" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
<path d="M74 110H238Q234 158 206 162H112Q82 158 74 110Z" fill="${INK}" transform="translate(0 5)"/>
<path d="M74 110H238Q234 158 206 162H112Q82 158 74 110Z" fill="${W}"/>
<path d="M75 116H237" stroke="${SUN}" stroke-width="6"/>
<g fill="${INK}"><circle cx="118" cy="134" r="7"/><circle cx="156" cy="135" r="7"/><circle cx="194" cy="134" r="7"/></g>
</g>
<path d="M266 178Q262 140 280 124Q268 122 258 108Q276 104 285 116Q292 102 310 104Q304 122 292 125Q284 148 292 178Z" fill="${INK}" transform="translate(0 4)"/>
<path d="M266 178Q262 140 280 124Q268 122 258 108Q276 104 285 116Q292 102 310 104Q304 122 292 125Q284 148 292 178Z" fill="${T}"/>
<path d="M269 158q7 6 14 0M271 146q6 5 11 0" fill="none" stroke="${INK}" stroke-width="2.500" stroke-linecap="round"/>
${wave(158, 36, D)}`, 460)
}

// Bright Spark: a puzzle from an IQ test. The last tile is a match that catches fire.
{
  const G = '#7fd8be', B = '#14508c', S = 46, P = 52
  const signs = {
    circle: c => `<circle r="13" fill="${c}"/>`,
    square: c => `<path d="M-12-12h24v24h-24z" fill="${c}"/>`,
    triangle: c => `<path d="M0-14L15 12H-15Z" fill="${c}"/>`
  }
  const tile = (i, inside, fill = PAPER) => {
    const x = 108 + i % 3 * P, y = 38 + Math.floor(i / 3) * P
    return `<rect x="${x - S / 2}" y="${y - S / 2 + 4}" width="${S}" height="${S}" rx="4" fill="${INK}"/><rect x="${x - S / 2}" y="${y - S / 2}" width="${S}" height="${S}" rx="4" fill="${fill}" stroke="${INK}" stroke-width="2.500"/><g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round">${inside}</g>`
  }
  const inks = [RED, B, SUN], names = Object.keys(signs)
  const tiles = Array.from({ length: 8 }, (_, i) => tile(i, signs[names[(Math.floor(i / 3) + i) % 3]](inks[Math.floor(i / 3)]))).join('\n')
  const ray = (a, from, to) => `M${f(224 + Math.cos(a) * from)} ${f(112 + Math.sin(a) * from)}L${f(224 + Math.cos(a) * to)} ${f(112 + Math.sin(a) * to)}`
  const rays = Array.from({ length: 9 }, (_, i) => ray(-2.5 + i * .44, 40, i % 2 ? 50 : 58)).join('')
  save('brightspark', 'A puzzle of nine tiles with circles, squares and triangles. The last tile is a burning match', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g data-label fill="none" stroke="${INK}" stroke-width="2.500" stroke-linecap="round"><path d="M30 44h22M41 33v22M26 122l16 16M42 122l-16 16M292 34h-20M292 42h-20"/></g>
${tiles}
${tile(8, '', SUN)}
<path d="${rays}" stroke="${RED}" stroke-width="5" stroke-linecap="round"/>
<g transform="translate(212 142) rotate(24)">
<path d="M-5 0h10v62h-10z" fill="#eec88c" stroke="${INK}" stroke-width="2.500"/>
<path d="M0-62C16-42 24-28 18-10Q10 6 0 6Q-10 6-18-10C-24-28-8-36 0-62Z" fill="${RED}" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>
<path d="M0-40C9-28 13-18 10-8Q6 2 0 2Q-6 2-10-8C-13-18-5-24 0-40Z" fill="${SUN}"/>
<path d="M0-20C4-13 6-8 4-3Q0 3-4-3C-6-8-3-12 0-20Z" fill="${PAPER}"/>
<ellipse cy="1" rx="7" ry="9" fill="${INK}"/>
</g>`, 460)
}

// Poker: the four aces in a fan, and the chips in front of them.
{
  const G = '#0f7a46', D = '#0b5d35'
  const pips = [
    ['M0-30C-12-10-30-2-30 14A15 15 0 0 0-4 21L-10 36H10L4 21A15 15 0 0 0 30 14C30-2 12-10 0-30Z', INK],
    ['M0 30C-22 12-32 1-32-12A17 17 0 0 1 0-19A17 17 0 0 1 32-12C32 1 22 12 0 30Z', RED],
    ['M0-34L26 0L0 34L-26 0Z', RED],
    ['M0-32A15 15 0 0 1 13-9A15 15 0 1 1 4 15L10 34H-10L-4 15A15 15 0 1 1-13-9A15 15 0 0 1 0-32Z', INK]
  ]
  // Every card turns around the hand that holds them.
  const order = [1, 0, 2, 3], card = (i, a) => `<g transform="translate(164 262) rotate(${a}) translate(0 -158)"><rect x="-43" y="-55" width="86" height="120" rx="7" fill="${INK}" transform="translate(0 5)"/><rect x="-43" y="-55" width="86" height="120" rx="7" fill="${PAPER}" stroke="${INK}" stroke-width="3"/><path d="${pips[order[i]][0]}" fill="${pips[order[i]][1]}" transform="translate(0 2)"/><path d="${pips[order[i]][0]}" fill="${pips[order[i]][1]}" transform="translate(-30 -41) scale(.23)"/></g>`
  const chip = (ink, edge) => `<path d="M-23 0v9a23 10 0 0 0 46 0v-9z" fill="${ink}"/><path d="M-18 6.500v9l7 3v-9zM-4 10v9h8v-9zM18 6.500v9l-7 3v-9z" fill="${edge}" stroke="none"/><ellipse rx="23" ry="10" fill="${ink}"/>`
  const pile = (x, y, count, ink, edge) => `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2.500">${Array.from({ length: count }, (_, i) => `<g transform="translate(${i % 2 * 1.5} ${-i * 9})">${chip(ink, edge)}</g>`).join('')}<ellipse cx="${(count - 1) % 2 * 1.5}" cy="${-(count - 1) * 9}" rx="13" ry="5" fill="none" stroke="${edge}"/></g>`
  save('poker', 'The four aces in a fan, with piles of poker chips in front', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<path d="M-900 230Q-300 96 164 96T900 200V260H-900Z" fill="${D}"/>
${[-36, -12, 12, 36].map((a, i) => card(i, a)).join('\n')}
${[[104, 150, 2, '#14508c', PAPER], [222, 148, 4, INK, SUN], [140, 157, 3, RED, PAPER], [188, 160, 1, PAPER, RED]].map(one => pile(...one)).join('\n')}`, 470)
}

// Mud & Crowns: a pig with a crown, up to its belly in the mud, in front of its castle.
{
  const G = '#8fd8ff', P = '#ff9fc4', D = '#e0679a', M = '#7a4b2a', L = '#96633a', S = '#e9edf5', T = '#b4bdd3'
  const mud = (y, k) => `M-760 200V${y - 10}Q-420 ${f(y - 22 * k)} -180 ${y}Q-40 ${f(y + 8 * k)} 80 ${y - 2}Q200 ${y - 12} 330 ${y - 8}V200Z`
  const tower = (x, y, w, h) => `<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${S}"/><path d="M${x + w * .6} ${y}h${w * .4}v${h}h${-w * .4}z" fill="${T}"/><path d="M${x - 4} ${y}v-13h8v6h${(w - 16) / 3}v-6h8v6h${(w - 16) / 3}v-6h8v13z" fill="${S}"/>`
  const crown = 'M-36 0L-42-36L-21-19L0-46L21-19L42-36L36 0Q0 9-36 0Z'
  const pig = (c, x = '') => `<g fill="${c}"${x}><path d="M84 176Q72 92 150 78Q238 62 262 122Q270 150 262 176Z"/><path d="M104 100Q82 78 88 50Q116 52 134 76ZM214 76Q226 50 254 46Q262 74 244 98Z"/></g>`
  save('mudcrowns', 'A pig with a crown in the mud, in front of a castle', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g fill="${PAPER}"><path d="M-230 52q6-20 26-16q12-20 34-8q24-4 26 24z"/><path d="M206 34q5-14 20-11q10-14 26-5q18-2 20 16z"/></g>
<g data-label><path d="M18 150V60H98V150Z" fill="${T}"/>${tower(8, 46, 34, 104)}${tower(76, 58, 30, 92)}<path d="M25 33V6" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/><path d="M25 6l25 7-25 8z" fill="${RED}"/></g>
<g data-hero transform="translate(272 0)"><path d="M-40 152V66H46V152Z" fill="${T}"/>${tower(-54, 50, 36, 102)}${tower(28, 60, 32, 92)}<path d="M-36 37V8" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/><path d="M-36 8l26 7-26 8z" fill="${RED}"/></g>
<path d="${mud(140, 1)}" fill="${INK}" transform="translate(0 -4)"/><path d="${mud(140, 1)}" fill="${L}"/>
${pig(INK, ' transform="translate(1 -5)" stroke="' + INK + '" stroke-width="7" stroke-linejoin="round"')}${pig(P)}
<path d="M104 92Q92 76 95 58Q112 62 124 78ZM224 78Q232 60 249 54Q252 74 240 90Z" fill="${D}"/>
<circle cx="136" cy="112" r="8" fill="${INK}"/><circle cx="212" cy="108" r="8" fill="${INK}"/><circle cx="139" cy="109" r="2.800" fill="${PAPER}"/><circle cx="215" cy="105" r="2.800" fill="${PAPER}"/>
<path d="M124 98q10-7 20-2M202 93q11-5 20 2" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="175" cy="132" rx="31" ry="21" fill="${INK}" transform="translate(0 4)"/><ellipse cx="175" cy="131" rx="31" ry="21" fill="${D}"/><ellipse cx="164" cy="131" rx="5" ry="8" fill="${INK}"/><ellipse cx="187" cy="130" rx="5" ry="8" fill="${INK}"/>
<g transform="translate(172 78) rotate(-7)"><path d="${crown}" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="${crown}" fill="${SUN}"/><circle cx="-42" cy="-37" r="5" fill="${SUN}"/><circle cx="0" cy="-47" r="5.500" fill="${SUN}"/><circle cx="42" cy="-37" r="5" fill="${SUN}"/><path d="M0-17l7 8-7 8-7-8z" fill="${RED}"/><circle cx="-20" cy="-6" r="4" fill="${G}"/><circle cx="20" cy="-6" r="4" fill="${G}"/></g>
<g fill="${M}"><path d="M244 92q12 2 11 13q-3 9-12 6q-9-6 1-19zM98 122q9-3 12 6q1 10-8 11q-11-4-4-17z"/><circle cx="238" cy="120" r="4"/><circle cx="112" cy="110" r="3"/></g>
<path d="${mud(166, .8)}" fill="${INK}" transform="translate(0 -4)"/><path d="${mud(166, .8)}" fill="${M}"/>
<g fill="${L}"><ellipse cx="60" cy="172" rx="20" ry="4"/><ellipse cx="250" cy="170" rx="24" ry="4"/><ellipse cx="-90" cy="174" rx="30" ry="4"/></g>
<g fill="${M}"><circle cx="282" cy="118" r="6"/><circle cx="297" cy="100" r="3.500"/><circle cx="66" cy="140" r="4"/></g>`, 460)
}

// Peel Out: a purple and a brown potato run off with the gold, and a moustache as wide as the sky is after them.
{
  const G = '#ff8a3c', V = '#7b3fb0', W = '#57278a', B = '#c98a4b', D = '#9a5f2c', S = '#e96f22'
  const eye = (x, y, r, dx = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${PAPER}"/><circle cx="${f(x + dx)}" cy="${f(y - 1)}" r="${f(r * .5)}" fill="${INK}"/>`
  const frill = (x, y, w, n) => Array.from({ length: n }, (_, i) => `<circle cx="${f(x - w + i * 2 * w / (n - 1))}" cy="${f(y + Math.sin(i / (n - 1) * Math.PI) * 9)}" r="7.500"/>`).join('')
  const legs = (x, y, k = 1) => `<path d="M${x - 14} ${y}l${-16 * k} 20h-10M${x + 14} ${y}l${18 * k} 12l10-8" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`
  const violet = 'M-40 22C-46-8-26-62 2-62C32-62 46-12 40 22C36 46-34 46-40 22Z', lump = 'M-52 14C-60-22-38-50-12-46C4-56 42-48 50-18C64-10 62 16 50 22C40 48-40 50-52 14Z'
  save('peelout', 'Two potatoes run off with a gold sticker while a cook glares over the counter', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<path d="M76-10H244V26Q244 92 160 92Q76 92 76 26Z" fill="${S}"/><path d="M68-5V-40Q40-50 48-74Q160-130 272-74Q280-50 252-40V-5Z" fill="${INK}" transform="translate(0 4)"/><path d="M68-5V-40Q40-50 48-74Q160-130 272-74Q280-50 252-40V-5Z" fill="${PAPER}"/>
<path d="M88 6Q112-8 140 12L136 22Q112 8 92 18ZM232 6Q208-8 180 12L184 22Q208 8 228 18Z" fill="${INK}"/>
<circle cx="122" cy="32" r="15" fill="${PAPER}"/><circle cx="198" cy="32" r="15" fill="${PAPER}"/><circle cx="125" cy="38" r="6.500" fill="${INK}"/><circle cx="195" cy="38" r="6.500" fill="${INK}"/>
<ellipse cx="160" cy="50" rx="19" ry="15" fill="${RED}"/>
<path d="M160 62C140 54 108 62 92 84C80 98 62 92 60 78C50 104 78 116 104 106C128 100 148 90 160 76C172 90 192 100 216 106C242 116 270 104 260 78C258 92 240 98 228 84C212 62 180 54 160 62Z" fill="${INK}"/>
<path d="M-760 180V150H330V180Z" fill="${INK}"/><path d="M-760 184V155H330V184Z" fill="${PAPER}"/>
<g data-hero fill="#e6d6bb"><path d="M-700 155h4v30h-4zM-600 155h4v30h-4zM-500 155h4v30h-4zM-400 155h4v30h-4zM-300 155h4v30h-4zM-200 155h4v30h-4zM-100 155h4v30h-4z"/></g>
<path d="M30 155h4v30h-4zM130 155h4v30h-4zM230 155h4v30h-4z" fill="#e6d6bb"/>
${legs(98, 146)}<g transform="translate(98 110) rotate(10)"><path d="${violet}" fill="${INK}" stroke="${INK}" stroke-width="8"/><path d="${violet}" fill="${V}"/><path d="M40 22C36 46-34 46-40 22C-20 34 20 30 40 22Z" fill="${W}"/><g fill="${INK}" transform="translate(0 4)">${frill(0, 8, 42, 9)}</g><g fill="${PAPER}">${frill(0, 7, 42, 9)}</g>${eye(-8, -26, 9.5, 3)}${eye(17, -26, 9.5, 3)}<path d="M-18-40l16 5M28-40l-14 5" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/><path d="M-2-9q9 6 17-2" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></g>
${legs(208, 146)}<g transform="translate(208 112) rotate(-8)"><path d="M-44-6Q-84-6-96 20L-82 22L-78 34L-64 26L-52 36L-40 20Z" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-44-6Q-84-6-96 20L-82 22L-78 34L-64 26L-52 36L-40 20Z" fill="${RED}"/><path d="M-76 4l-5 18M-66 1l-3 22M-58 0l-1 24" stroke="${PAPER}" stroke-width="3.500"/><path d="${lump}" fill="${INK}" stroke="${INK}" stroke-width="8"/><path d="${lump}" fill="${B}"/><path d="M50 22C40 48-40 50-52 14C-30 34 20 34 50 22Z" fill="${D}"/><circle cx="-30" cy="-22" r="4" fill="${D}"/><circle cx="-18" cy="8" r="3" fill="${D}"/>${eye(2, -18, 10.5, 3)}${eye(28, -18, 10.5, 3)}<path d="M-2 4Q18 26 38 4Z" fill="${INK}"/><path d="M4 5h28l-3 5H7z" fill="${PAPER}"/></g>
<path d="M256 104Q272 92 274 70" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
<g transform="translate(284 44) rotate(12)"><path d="${star(0, 0, 31, 12, .84)}" fill="${INK}" transform="translate(0 4)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="${star(0, 0, 30, 12, .84)}" fill="${SUN}"/><circle r="20" fill="none" stroke="${INK}" stroke-width="2.500"/><path d="M-9 11L0-12L9 11M-6 4H6" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`, 500)
}

// Deep Furrow: two potato generals in their own tunnels, and one thin wall of soil between them.
{
  const D = '#2b1913', B = '#5b3a29', L = '#7d5138', R = '#e0452f', RD = '#a92c1d', Y = '#f2b824', YD = '#c98a14', G = '#5fae3a', P = '#8ed04b'
  const body = 'M0-52C22-54 37-36 39-10C41 20 30 44 2 46C-28 47-41 24-39-6C-37-34-22-51 0-52Z'
  const leaf = (x, y, k, tone) => `<path d="M${x} ${y}q${f(-14 * k)}-4 ${f(-17 * k)}${f(-19 * k)}q${f(16 * k)}-1 ${f(17 * k)} ${f(19 * k)}q-2 ${f(-20 * k)} ${f(15 * k)}${f(-22 * k)}q4 ${f(17 * k)} ${f(-15 * k)} ${f(22 * k)}Z" fill="${tone}"/>`
  // They look to the right; the other one is turned around.
  const face = (tone, dark, hat, under = '') => `<path d="${body}" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round" transform="translate(0 4)"/>${under}<path d="${body}" fill="${tone}"/><path d="M-38-2C-39 24-28 46 2 46C18 45 28 36 34 24C14 38-22 36-38-2Z" fill="${dark}"/>` +
    `<path d="M-22 8l6-3M-16 18l7-2M-25-10l5-1" stroke="${dark}" stroke-width="3.500" stroke-linecap="round"/>` +
    `<circle cx="5" cy="-9" r="10.500" fill="${PAPER}"/><circle cx="27" cy="-9" r="9.500" fill="${PAPER}"/><circle cx="9" cy="-8" r="5" fill="${INK}"/><circle cx="31" cy="-8" r="4.800" fill="${INK}"/>` +
    `<path d="M-8-24L13-17M38-24L23-17" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M6 17q10-9 21-3" fill="none" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/>${hat}`
  const plume = 'M-26-50Q-46-58-45-82Q-31-79-27-68Q-29-92-10-100Q-3-88-7-74Q4-92 22-88Q22-70 10-58Z'
  const helmet = `<path d="${plume}" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round" transform="translate(0 2)"/><path d="${plume}" fill="${R}"/><path d="M-22-54L-32-71M-10-55L-13-84M2-56L13-77" stroke="${RD}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M-40-20Q-41-56-2-58Q36-57 40-27L24-31L-20-31L-28-28V-4Q-39-6-40-20Z" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-40-20Q-41-56-2-58Q36-57 40-27L24-31L-20-31L-28-28V-4Q-39-6-40-20Z" fill="${SUN}"/><path d="M-37-36Q-8-46 38-36" fill="none" stroke="${YD}" stroke-width="4"/>`
  const crown = `<g stroke="${INK}" stroke-width="6" stroke-linejoin="round">${leaf(-4, -46, 1.35, INK)}</g>${leaf(-4, -46, 1.35, P)}<path d="M-33-37Q-4-74 31-39Q-2-47-33-37Z" fill="${G}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
  const wall = 'M188 24L178 50L184 62L173 76L186 92L172 108L185 126L176 144L190 178H142L156 146L147 128L159 110L148 92L160 76L150 60L156 48L140 24Z'
  const turf = 'M-700-14V4' + Array.from({ length: 52 }, (_, i) => `q10 ${[9, 5, 12, 7][i % 4]} 20 0`).join('') + 'V-14Z'
  save('deepfurrow', 'Two angry potatoes in tunnels, with one thin wall of soil between them', `
<path fill="${B}" d="M0 0h320v180H0z"/>
<g fill="${L}"><path d="M-170 40l14-7 11 8-6 11-15 1z"/><path d="M-60 148l12-6 12 6-4 11-15 2z"/><path d="M14 22l11-5 9 6-5 9-12 1z"/><path d="M-250 120l9-5 9 5-3 8-12 1z"/><path d="M300 166l9-4 9 4-3 7-12 1z"/></g>
<g data-hero><path d="M-460 156Q-340 142-240 158T-70 162T40 142" fill="none" stroke="${D}" stroke-width="26" stroke-linecap="round"/></g>
<path d="M20 112Q16 58 70 48Q120 34 166 44Q216 34 268 50Q310 62 306 112Q304 158 256 166Q206 174 162 166Q110 176 64 166Q22 156 20 112Z" fill="${D}"/>
<path d="${wall}" fill="${B}"/><path d="M166 60l-6 20 9 18-8 20 8 24" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"/>
<path d="${turf}" fill="${INK}" transform="translate(0 4)"/><path d="${turf}" fill="${G}"/>
<g transform="translate(97 118) rotate(4)">${face(R, RD, helmet)}</g>
<g transform="translate(234 118) scale(-1 1) rotate(4)">${face(Y, YD, crown)}</g>
<g fill="${L}"><circle cx="146" cy="36" r="4"/><circle cx="186" cy="32" r="3"/><circle cx="192" cy="160" r="4"/><circle cx="142" cy="158" r="3"/></g>`, 540)
}

// Bumper Crop: two animals meet in the middle, and both lose their lunch.
{
  const put = (shapes, x, y, s, r = 0, line = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">` +
    (line ? `<path d="${shapes.map(([, d]) => d).join('')}" fill="${INK}" stroke="${INK}" stroke-width="${line}" stroke-linejoin="round"/>` : '') + shapes.map(([ink, d]) => `<path d="${d}" fill="${ink}"/>`).join('') + '</g>'
  const beast = id => ANIMALS.find(one => one.id === id).shapes, G = '#26864a', H = '#34984f'
  const lawn = Array.from({ length: 23 }, (_, i) => `M${i * 48 - 780} 142l24 24l-24 24l-24 -24Z`).join('')
  const awning = Array.from({ length: 24 }, (_, i) => `M${i * 46 - 770} 131h23v11h-23Z`).join('')
  mkdirSync(`${out}/bumpercrop`, { recursive: true })
  save('bumpercrop', 'A pig and a cow bump into each other, and their fruit flies through the air', `
<path fill="#2b62c9" d="M0 0h320v180H0z"/>
<path d="M-780 128H320V180H-780Z" fill="${INK}"/><path d="M-780 131H320V142H-780Z" fill="${PAPER}"/><path d="${awning}" fill="${RED}"/>
<path d="M-780 145H320V180H-780Z" fill="${G}"/><path d="${lawn}" fill="${H}" transform="translate(0 2)"/>
<path fill="${SUN}" stroke="${INK}" stroke-width="5" stroke-linejoin="round" d="${star(160, 86, 72, 11, .6)}"/>
<path fill="${PAPER}" d="${star(160, 86, 48, 11, .6)}"/>
${put(bale(40), 24, 154, 1)}${put(rosette(27), 292, 146, 1)}
${put(beast('pig'), 108, 92, 1.45, -24, 6)}${put(beast('cow'), 212, 92, 1.45, 24, 6)}
${put(FRUITS.cherry, 134, 24, 1.25, -14)}${put(FRUITS.banana, 190, 22, 1.25, 20)}${put(FRUITS.grapes, 36, 42, 1.1, -20)}${put(FRUITS.cherry, 282, 52, 1.1, 24)}${put(FRUITS.banana, 78, 26, .95, -50)}${put(FRUITS.cherry, 246, 20, .85, 40)}
${put(FRUITS.cherry, -60, 160, 1)}${put(FRUITS.cherry, -38, 166, 1)}${put(FRUITS.banana, -84, 167, 1)}`, 570)
}

// One More Rule: it starts with a pawn. It doesn't stay that way.
{
  const G = '#c9b1ff', V = '#a98ce6', W = '#f4eeff', C = '#c97f4a'
  const base = 'M8 30h24v6h-24z'
  const shapes = {
    pawn: 'M20 7a6.3 6.3 0 0 1 3.800 11.300L26.500 30H13.500L16.200 18.300A6.300 6.300 0 0 1 20 7Z',
    rook: 'M10 8h5v4h2.600V8h4.800v4H25V8h5v8.500l-3.500 3V30h-13V19.500L10 16.500Z',
    knight: 'M12.500 30C12.500 23 17.500 21.500 17.500 17.500 15.500 18 14 20 11.500 20.500L8 16.500 15 8.500 15.500 4.500 19.500 7C27 8 30.500 17 28.500 30Z',
    bomb: 'M20 9.500a10.500 10.500 0 1 1-.1 0Z'
  }
  const man = (type, x, size, fill, line, detail = '') => `<g transform="translate(${x} ${f(160 - size * .9)}) scale(${f(size / 40 * 10) / 10})" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round"><path d="${base}${shapes[type]}" fill="${INK}" stroke="${INK}" transform="translate(0 1.500)"/><path d="${base}${shapes[type]}" fill="${fill}" stroke="${INK}"/><g fill="none" stroke="${line}">${detail}</g></g>`
  const floor = Array.from({ length: 31 }, (_, i) => [0, 1].map(j => (i + j) % 2 ? '' : `<path d="M${i * 36 - 760} ${150 + j * 18}h36v18h-36z"/>`).join('')).join('')
  save('onemorerule', 'Chess pieces in a row, each bigger than the last: a pawn, a rook, a knight, a bomb and a cow with a crown', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<path d="M-760 146h1100v60h-1100z" fill="${INK}"/><path d="M-760 150h1100v36h-1100z" fill="${W}"/><g fill="${V}">${floor}</g>
${man('pawn', 6, 42, PAPER, INK)}
${man('rook', 36, 60, INK, PAPER, '<path d="M14.500 20h11"/>')}
${man('knight', 76, 84, PAPER, INK, '<path d="M18.200 11.800h.1M24 12c2 3 2.500 7 2.200 12"/>')}
${man('bomb', 128, 100, INK, PAPER, `<path d="M14 18q1-3 4-4"/><path d="M22 9.500q1-6 6-6" stroke="${INK}"/>`)}
<path fill="${SUN}" d="${star(201, 76, 15, 7, .5)}"/><circle cx="201" cy="76" r="5" fill="${RED}"/>
<g stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round">
<path d="M214 158Q210 96 262 92Q314 96 310 158Z" fill="${INK}" transform="translate(0 4)"/>
<path d="M214 158Q210 96 262 92Q314 96 310 158Z" fill="${PAPER}"/>
<path d="M214 150Q214 122 232 112Q246 128 232 144Q224 152 214 150ZM296 110Q312 126 310 146Q292 142 290 126Q290 116 296 110Z" fill="${INK}"/>
<path d="M230 52Q214 46 208 56Q218 72 234 68ZM294 52Q310 46 316 56Q306 72 290 68Z" fill="${C}"/>
<path d="M232 46Q226 36 230 28Q240 32 244 42ZM292 46Q298 36 294 28Q284 32 280 42Z" fill="${SUN}"/>
<path d="M230 48Q262 34 294 48Q296 78 286 98Q262 110 238 98Q228 78 230 48Z" fill="${PAPER}"/>
<path d="M230 48Q246 40 254 42Q256 66 236 76Q229 62 230 48Z" fill="${INK}"/>
<path d="M234 92Q236 80 262 80Q288 80 290 92Q290 110 262 111Q234 110 234 92Z" fill="#ff9fc4"/>
<path d="M238 40L232 12L248 24L262 4L276 24L292 12L286 40Q262 32 238 40Z" fill="${INK}" transform="translate(0 3)"/>
<path d="M238 40L232 12L248 24L262 4L276 24L292 12L286 40Q262 32 238 40Z" fill="${SUN}"/>
<path d="M248 101q14 5 28 0" fill="none"/></g>
<g fill="${INK}"><ellipse cx="252" cy="91" rx="3.500" ry="4.500"/><ellipse cx="272" cy="91" rx="3.500" ry="4.500"/><circle cx="278" cy="64" r="5"/></g><circle cx="246" cy="62" r="5" fill="${PAPER}"/><circle cx="262" cy="26" r="4" fill="${RED}"/>`, 460)
}

// PIVOT!: rival poker-chip stacks on hex tiles, fanned cards and a yellow speech bubble with a U-turn arrow.
{
  const G = '#0d4a3b', D = '#07302a', P0 = '#f2452b', P1 = '#4fb0ff', V = '#8b4fd6'
  const chip = (cx, y, c) =>
    `<g transform="translate(${cx} ${y})">` +
    `<rect x="-26" y="0" width="52" height="14" rx="5" fill="${INK}" transform="translate(0 4)"/>` +
    `<rect x="-26" y="0" width="52" height="14" rx="5" fill="${c}" stroke="${INK}" stroke-width="3"/>` +
    `<path d="M-14 2h7v10h-7zM7 2h7v10h-7z" fill="${PAPER}"/>` +
    `</g>`
  const hex = (cx, y, c) =>
    `<g transform="translate(${cx} ${y})">` +
    `<path d="M-40 0l14-14h52l14 14-14 14h-52z" fill="${INK}" transform="translate(0 5)"/>` +
    `<path d="M-40 0l14-14h52l14 14-14 14h-52z" fill="${c}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>` +
    `</g>`
  save('pivot', 'Red and blue poker chips stacked on hex tiles with cards and a yellow speech bubble', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<path d="M-760 144h1100v44h-1100z" fill="${D}"/>
<path d="M-760 144h1100" stroke="${INK}" stroke-width="5"/>
<g transform="translate(158 76) rotate(-14)">
<rect x="-26" y="-40" width="52" height="72" rx="7" fill="${INK}" transform="translate(2 5)"/>
<rect x="-26" y="-40" width="52" height="72" rx="7" fill="${V}" stroke="${INK}" stroke-width="3.500"/>
<path d="${star(0, -4, 15, 4, .42)}" fill="${PAPER}"/>
</g>
<g transform="translate(210 74) rotate(10)">
<rect x="-26" y="-40" width="52" height="72" rx="7" fill="${INK}" transform="translate(2 5)"/>
<rect x="-26" y="-40" width="52" height="72" rx="7" fill="${PAPER}" stroke="${INK}" stroke-width="3.500"/>
<path d="M-12-20L4-8L-6 2L12 18" fill="none" stroke="${RED}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</g>
${hex(90, 148, PAPER)}
${hex(228, 148, PAPER)}
${hex(160, 162, '#d8d0be')}
${chip(90, 128, P0)}${chip(90, 114, P0)}${chip(90, 100, P0)}${chip(90, 86, P0)}
${chip(228, 128, P1)}${chip(228, 114, P1)}${chip(228, 100, P1)}
<g transform="translate(110 40)">
<path d="M-48-22h96a13 13 0 0 1 13 13v20a13 13 0 0 1-13 13h-54l-16 15v-15h-26a13 13 0 0 1-13-13v-20a13 13 0 0 1 13-13z" fill="${INK}" transform="translate(0 5)"/>
<path d="M-48-22h96a13 13 0 0 1 13 13v20a13 13 0 0 1-13 13h-54l-16 15v-15h-26a13 13 0 0 1-13-13v-20a13 13 0 0 1 13-13z" fill="${SUN}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>
<path d="M-18 11V1a13 13 0 0 1 26 0v7M18 1l-10 9L-2 1" fill="none" stroke="${INK}" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/>
</g>
<g fill="none" stroke="${SUN}" stroke-width="4.500" stroke-linecap="round">
<path d="M270 54a18 18 0 0 1 0 26"/>
<path d="M282 44a32 32 0 0 1 0 46"/>
</g>
<g data-label fill="${PAPER}"><circle cx="32" cy="118" r="3.500"/><circle cx="292" cy="126" r="4"/></g>`, 500)
}

// Not My Mess: a phone with its roof off, and everything in it on the way to somebody else.
{
  const G = '#ffc59e', L = '#f2a273', P = '#d67f4c', D = '#a82418', W = '#e8402f'
  const put = (kind, x, y, r, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${f(r / 46 * 100) / 100})" stroke-linejoin="round" stroke-linecap="round">${ART[kind].map(({ d, fill, line, w }) => (line ? `<path d="${d}" fill="none" stroke="${line}" stroke-width="${w}"/>` : '') + (fill ? `<path d="${d}" fill="${fill}"/>` : '')).join('')}</g>`
  const house = (x, w, h, roof) => `<path d="M${x} 180V${180 - h}${roof ? `L${x + w / 2} ${150 - h}L${x + w} ${180 - h}` : `H${x + w}`}V180Z"/>`
  const panes = (x, w, h) => Array.from({ length: Math.floor(h / 30) }, (_, i) => `<path d="M${x + w * .2} ${192 - h + i * 28}h${f(w * .22)}v15h${f(-w * .22)}zM${f(x + w * .58)} ${192 - h + i * 28}h${f(w * .22)}v15h${f(-w * .22)}z"/>`).join('')
  const row = [[16, 66, 70, 0], [90, 54, 92, 1], [222, 58, 88, 0], [286, 60, 112, 1]], low = [[-420, 70, 22, 0], [-350, 62, 30, 1], [-288, 76, 18, 0], [-212, 60, 34, 0], [-152, 72, 20, 1], [-80, 96, 30, 0]]
  mkdirSync(`${out}/notmymess`, { recursive: true })
  save('notmymess', 'A phone with an open top, a cat looking out, and a sneaker, a duck, pizza and a banana flying away', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g fill="${L}">${[...low, ...row].map(r => house(...r)).join('')}</g><g fill="${P}">${row.map(([x, w, h]) => panes(x, w, h)).join('')}</g>
<g transform="rotate(5 170 180)">
<path d="M108 84h124v112h-124z" fill="${INK}" transform="translate(-4 5)"/>
<path d="M106 76h12v120h-12zM222 76h12v120h-12z" fill="${INK}"/><path d="M118 82h104v110h-104z" fill="${W}"/>
<path d="M118 82h6v110h-6zM216 82h6v110h-6z" fill="${D}"/><path d="M137 82h13v110h-13zM163 82h13v110h-13zM189 82h13v110h-13z" fill="#0001"/>
${put('bag', 144, 158, 25, -8)}${put('bear', 197, 156, 25, 10)}${put('cat', 171, 96, 37)}</g>
${put('sneaker', 92, 54, 29, -28)}${put('duck', 256, 48, 27, 16)}${put('pizza', 62, 122, 21, -40)}${put('banana', 300, 110, 22, 30)}${put('sock', 168, 24, 19, 24)}
<g fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path d="M232 76q-5-8-9-10M273 100q-9-3-16-1M170 50v8"/></g>`, 460)
}

// Over the Top: a helmet and two worried eyes over the sandbags, and one poppy that doesn't care.
{
  const G = '#cdb36a', H = '#5f6f52', HL = '#7d8f6b', B = '#e9d6a6', BD = '#b8975a', M = '#6b4a31', S = '#f2c196'
  // The top row and the wire start at the post: left of it are the buttons of the page.
  const bag = (x, y, c) => `<rect x="${f(x)}" y="${y}" width="50" height="21" rx="10" fill="${c}"/><path d="M${f(x + 9)} ${y + 6}q8 5 18 4" fill="none" stroke="${INK}" stroke-width="1.800" stroke-linecap="round" opacity=".55"/>`
  const wall = Array.from({ length: 24 }, (_, i) => bag(-820 + i * 52 - 6, 142, i % 2 ? B : BD)).join('') + Array.from({ length: 7 }, (_, i) => bag(8 + i * 52, 122, i % 2 ? BD : B)).join('')
  const post = (x, y) => `<path d="M${x - 11} ${y + 20}L${x + 11} ${y - 18}M${x + 11} ${y + 20}L${x - 11} ${y - 18}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
  const wire = (from, to, y) => 'M' + Array.from({ length: Math.round((to - from) / 9) }, (_, i) => `${f(from + i * 9)} ${f(y + Math.sin(i * 1.9) * 9)}`).join('L')
  const helmet = 'M104 88Q108 24 176 24Q244 24 248 88Z', brim = 'M78 96Q84 80 108 80H244Q268 80 274 96Q268 104 244 101Q176 92 108 101Q84 104 78 96Z'
  save('overthetop', 'Two worried eyes under a steel helmet, looking over sandbags', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g fill="${INK}" opacity=".16"><path d="M-900 130L-620 96L-420 118L-180 88L20 112L120 96L340 116V180H-900Z"/></g>
<path d="M116 92Q114 140 132 150H220Q238 140 236 92Z" fill="${S}"/>
<path d="${helmet}" fill="${INK}" transform="translate(0 6)"/><path d="${helmet}" fill="${H}"/><path d="M122 76Q126 40 168 36" fill="none" stroke="${HL}" stroke-width="9" stroke-linecap="round"/>
<ellipse cx="151" cy="108" rx="19" ry="18" fill="${PAPER}"/><ellipse cx="201" cy="108" rx="19" ry="18" fill="${PAPER}"/>
<circle cx="159" cy="107" r="7.500" fill="${INK}"/><circle cx="209" cy="107" r="7.500" fill="${INK}"/><circle cx="161.500" cy="104" r="2.400" fill="${PAPER}"/><circle cx="211.500" cy="104" r="2.400" fill="${PAPER}"/>
<path d="${brim}" fill="${INK}" transform="translate(0 5)"/><path d="${brim}" fill="${HL}"/>
<path d="M-900 180V152H12V132H340V180Z" fill="${INK}"/>${wall}
<path d="M-900 180V164Q-600 158 -300 165T340 162V180Z" fill="${M}"/>
<g>${post(36, 112)}${post(292, 110)}<path d="${wire(14, 340, 112)}" fill="none" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/></g>
<path d="M72 126Q66 98 70 74" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M69 108q-14-2-17-12q12-1 17 7z" fill="${INK}"/>
<g transform="translate(70 62)"><path d="M-22-2Q-24-20-6-18Q0-26 10-19Q26-18 22 0Q20 16 2 14Q-18 16-22-2Z" fill="${INK}" transform="translate(0 4)"/><path d="M-22-2Q-24-20-6-18Q0-26 10-19Q26-18 22 0Q20 16 2 14Q-18 16-22-2Z" fill="${RED}"/><path d="M-12-6Q0 4 13-6" fill="none" stroke="#9c2519" stroke-width="3" stroke-linecap="round"/><circle cy="-2" r="6" fill="${INK}"/></g>
<g data-label fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path d="M262 34l14-10M272 52l17-3M258 16l6-13"/></g>`, 460)
}

// Prompt Wars: a command line in a bicorne. The cursor is the face.
{
  const B = '#20398f', G = '#ffcf21', Y = '#e0a800'
  const man = (x, y) => `<path d="M${x - 5} ${y}v-15h10v15z" fill="${B}"/><path d="M${x - 5} ${y - 7}h10v2h-10z" fill="${PAPER}"/><circle cx="${x}" cy="${y - 19}" r="4" fill="#f2c196"/><path d="M${x - 5} ${y - 20}v-8h10v8z" fill="${INK}"/><path d="M${x + 7} ${y - 3}V${y - 40}" stroke="${INK}" stroke-width="2.200" stroke-linecap="round"/>`
  const ranks = (from, n, y) => Array.from({ length: n }, (_, i) => man(from + i * 21, y)).join('')
  const hat = 'M52 88Q66 70 84 50Q112 8 176 8Q240 8 268 50Q286 70 300 88Q272 82 246 74Q176 58 106 74Q80 82 52 88Z'
  save('promptwars', 'A computer terminal in a Napoleonic bicorne, with a line of soldiers in front', `
<path fill="#fdfaf0" d="M0 0h320v180H0z"/>
<g data-hero transform="translate(0 54) scale(.72)">${ranks(-640, 36, 172)}</g>
<path d="M96 176Q96 138 130 132H222Q256 138 256 176V190H96Z" fill="${INK}" transform="translate(0 4)"/><path d="M96 176Q96 138 130 132H222Q256 138 256 176V190H96Z" fill="${B}"/><path d="M150 132H202L190 190H162Z" fill="${PAPER}"/>
<g fill="${G}" stroke="${INK}" stroke-width="2.500"><path d="M88 158Q88 142 108 140L126 146L122 160Z"/><path d="M264 158Q264 142 244 140L226 146L230 160Z"/></g>
<path d="M92 160v12M100 162v12M108 162v12M116 162v12M260 160v12M252 162v12M244 162v12M236 162v12" stroke="${Y}" stroke-width="4" stroke-linecap="round"/>
<rect x="110" y="62" width="132" height="82" rx="9" fill="${INK}"/><rect x="118" y="68" width="116" height="68" rx="4" fill="#1a2c26"/>
<path d="M134 92L154 106L134 120" fill="none" stroke="${G}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M166 120H204" stroke="${G}" stroke-width="10" stroke-linecap="round"/>
<path d="${hat}" fill="${INK}"/><path d="M62 82Q108 60 176 58Q244 60 290 82" fill="none" stroke="${G}" stroke-width="5" stroke-linecap="round"/>
<path d="M118 32Q138 18 164 16" fill="none" stroke="#3a4262" stroke-width="7" stroke-linecap="round"/>
<circle cx="226" cy="40" r="17" fill="${B}"/><circle cx="226" cy="40" r="11.500" fill="${PAPER}"/><circle cx="226" cy="40" r="6" fill="${RED}"/>
<g data-label>${ranks(20, 3, 172)}${ranks(276, 3, 172)}</g>`, 470)
}

// Gut Feeling: a row of sheep under two suns. One of them is not a sheep.
{
  const one = (k, x, y, s, more) => draw({ k, x, y, s, ...more })
  save('gutfeeling', 'A row of sheep under two suns. The third sheep is a penguin in a hat', `
<path fill="#ff7d6b" d="M0 0h320v180H0z"/>
${one('sun', 52, 72, 1.5)}${one('sun', 262, 66, 1.5)}
<path d="M-760 138Q-300 118 0 134T340 126V220H-760Z" fill="${INK}"/><path d="M-760 143Q-300 123 0 139T340 131V220H-760Z" fill="#4fae54"/>
${one('sheep', 20, 158, 3.1)}${one('sheep', 96, 164, 3.3)}${one('sheep', 288, 164, 3.3, { f: true })}${one('penguin', 190, 170, 4.3, { hat: true })}`, 720)
}

// Where on Earth: everybody knows this boot, and it looks like it has just been found.
{
  const { shapes } = unfold(JSON.parse(readFileSync(`${out}/whereonearth/world.json`, 'utf8')))
  const K = 13.6, at = (lon, lat) => [196 + (lon - 12.6) * .74 * K, 84 - (lat - 42.1) * K], TINTS = ['#fbe3a4', '#f6c3a4', '#c9dfb0', '#f3eedb', '#dccbe6']
  const trace = (ring, least = 2.6) => {
    let d = '', last
    for (let i = 0; i < ring.length; i += 2) {
      const [x, y] = at(ring[i], ring[i + 1]).map(n => f(Math.max(-460, Math.min(400, n))))
      if (last && Math.hypot(x - last[0], y - last[1]) < least) continue
      d += last ? `l${f(x - last[0])} ${f(y - last[1])}` : `M${x} ${y}`
      last = [x, y]
    }
    return d.replace(/ -/g, '-') + 'z'
  }
  const seen = shapes.flatMap((shape) => {
    const parts = shape.parts.filter(([ring]) => {
      const xs = [...ring].filter((_, i) => !(i % 2)), ys = [...ring].filter((_, i) => i % 2), [l, t] = at(Math.min(...xs), Math.max(...ys)), [r, b] = at(Math.max(...xs), Math.min(...ys))
      return r > -310 && l < 330 && b > -14 && t < 194 && Math.max(r - l, b - t) > 4
    })
    return parts.length ? [{ shape, d: parts.flat().map(ring => trace(ring)).join(''), low: parts.map(([ring]) => trace(ring, 7)).join('') }] : []
  })
  const boot = seen.filter(({ shape }) => shape.size > 5 && !shape.kind).sort((a, b) => Math.hypot(a.shape.lon - 12, a.shape.lat - 42.5) - Math.hypot(b.shape.lon - 12, b.shape.lat - 42.5))[0]
  save('whereonearth', 'A map of southern Europe. Italy is red, has eyes, and looks surprised that somebody found it', `
<path fill="#4aa8d8" d="M0 0h320v180H0z"/>
<g fill="#2f86b5" transform="translate(0 5)"><path d="${seen.map(({ low }) => low).join('')}"/></g>
<g stroke="${INK}" stroke-width="1.600" stroke-linejoin="round">${seen.filter(one => one !== boot).map(({ shape, d }) => `<path fill="${shape.kind ? '#dcdccf' : TINTS[shape.tint]}" d="${d}"/>`).join('')}</g>
<g data-hero><path fill="#2f86b5" d="M-320-20H17L9 36L19 92L8 148L16 200H-320Z"/><path fill="${INK}" d="M-320-20H13L5 36L15 92L4 148L12 200H-320Z"/><path fill="#4aa8d8" d="M-320-20H9L1 36L11 92L0 148L8 200H-320Z"/></g>
<path d="${boot.d}" fill="${RED}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<g transform="translate(166 47)"><circle r="12" fill="${PAPER}" stroke="${INK}" stroke-width="3"/><circle cx="25" cy="3" r="12" fill="${PAPER}" stroke="${INK}" stroke-width="3"/><circle cx="4" cy="-4" r="5" fill="${INK}"/><circle cx="29" cy="-1" r="5" fill="${INK}"/><ellipse cx="17" cy="25" rx="5" ry="6.500" fill="${INK}"/></g>
<g transform="translate(252 122) rotate(7)" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"><path d="M-3.500 0V-92H3.500V0Z" fill="#eec88c"/><path d="M4-90H54L44-72L54-54H4Z" fill="${SUN}"/><path d="M18-77Q19-84 26-84T34-77Q34-72 26-71V-67M26-61.500v.1" fill="none" stroke-width="5" stroke-linecap="round"/></g>`, 620)
}

// What Goes Around: a planet watches its own rock come back round the sun.
{
  const G = '#5c1a3c', FIRE = '#f58220', LINE = '#8d3a63', SKY = '#a5cdea'
  const rays = Array.from({ length: 14 }, (_, i) => `<path d="M-6-45L0-62L6-45Z" transform="rotate(${f(i * 360 / 14)})"/>`).join('')
  const dust = [[20, 30], [64, 14], [120, 26], [176, 12], [300, 24], [306, 112], [26, 150], [136, 166], [290, 168], [14, 88]]
  const far = [[-40, 40], [-92, 120], [-150, 22], [-210, 90], [-260, 150], [-330, 40]]
  mkdirSync(`${out}/whatgoesaround`, { recursive: true })
  save('whatgoesaround', 'A yellow planet looks over its shoulder at the rock it threw, which comes back round the sun', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g data-hero fill="${LINE}"><path fill="${G}" d="M-700-20H1V200H-700z"/>${far.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.200"/>`).join('')}</g>
<g fill="${LINE}">${dust.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.200"/>`).join('')}</g>
<g fill="none" stroke="${LINE}" stroke-width="2.500"><ellipse cx="104" cy="92" rx="66" ry="62"/><circle cx="104" cy="92" r="128"/></g>
<path d="M214 62C196 4 92-6 52 40C18 80 30 150 88 162C128 170 160 160 178 142" fill="none" stroke="${SUN}" stroke-width="5" stroke-linecap="round" stroke-dasharray=".1 11.500"/>
<g transform="translate(104 92)" fill="${FIRE}"><circle r="38"/>${rays}</g>
<g transform="translate(44 62)"><circle r="12" fill="${SKY}"/><path d="M-9-7Q0-2 9-8M-11 3Q0 8 11 2" stroke="${INK}" stroke-opacity=".3" stroke-width="3.500" fill="none"/></g>
<g transform="translate(244 96)">
<g transform="rotate(-24)" fill="${PAPER}"><path d="M-10-50V-66L0-76L10-66V-50Z"/></g>
<g transform="rotate(14)" fill="${PAPER}"><path d="M-15-50V-62H15V-50ZM-5-60V-80H11V-73H4V-60Z"/></g>
<g transform="rotate(52)" fill="${PAPER}"><path d="M-9-50V-66A9 8 0 0 1 9-66V-50Z"/></g>
<circle r="54" fill="${INK}" cy="5"/><circle r="54" fill="${SUN}"/>
<path d="M12-52.600A54 54 0 0 1 12 52.600A66 66 0 0 0 12-52.600Z" fill="#e0a800"/>
<g fill="#e0a800"><ellipse cx="2" cy="-34" rx="17" ry="6"/><ellipse cx="20" cy="36" rx="14" ry="5"/></g>
<circle cx="-26" cy="-6" r="14" fill="${PAPER}"/><circle cx="6" cy="-4" r="14" fill="${PAPER}"/>
<circle cx="-33" cy="-1" r="6.500" fill="${INK}"/><circle cx="-1" cy="1" r="6.500" fill="${INK}"/>
<path d="M-42-25Q-30-31-19-26M-4-25Q7-31 19-22" fill="none" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/>
<ellipse cx="-12" cy="26" rx="8" ry="10" fill="${INK}"/>
</g>
<g transform="translate(176 138) rotate(-12)">
<path d="M-20-6L-8-20L12-17L22-1L13 17L-10 18Z" fill="${INK}" transform="translate(0 4)"/>
<path d="M-20-6L-8-20L12-17L22-1L13 17L-10 18Z" fill="${RED}"/>
<path d="M-7-12l11 5M15-11l-8 5" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/>
<circle cx="0" cy="-1" r="3.400" fill="${PAPER}"/><circle cx="11" cy="-1" r="3.400" fill="${PAPER}"/><path d="M0 10Q6 5 12 9" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
</g>`, 620)
}

// Tread Lightly: the Landlady comes up in her curlers, and a tinker with too many pots pretends not to be there.
{
  const G = '#f3d9a0', D = '#dcb878', F = '#5a3a66', FL = '#75507f', N = '#ff8fc0', C = '#7fd8be', K = '#c8622a', T = '#0f7f8a'
  const curler = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-13" y="-11" width="26" height="24" rx="3" fill="${INK}"/><rect x="-10" y="-8" width="20" height="18" rx="2" fill="${C}"/><path d="M-9 1H9" stroke="${INK}" stroke-width="2.500"/></g>`
  const pot = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-10-7a10 11 0 0 1 20 0" fill="none" stroke="${INK}" stroke-width="3"/><ellipse cy="5" rx="14" ry="12" fill="${INK}"/><ellipse cy="3" rx="12" ry="10" fill="${K}"/><ellipse cy="-5" rx="11" ry="3.500" fill="${INK}"/></g>`
  const hand = (x, k) => `<g transform="translate(${x} 138) scale(${k} 1)"><ellipse cy="3" rx="27" ry="18" fill="${INK}"/><ellipse rx="24" ry="15" fill="${N}"/><path d="M-13 8V22M0 10V25M13 8V22" stroke="${PAPER}" stroke-width="7" stroke-linecap="round"/></g>`
  const ring = r => `<ellipse cx="66" cy="160" rx="${r}" ry="${f(r * .3)}" fill="none" stroke="${RED}" stroke-width="3"/>`
  save('treadlightly', 'A giant mole in hair curlers rises from the sand behind a tinker on tiptoe with a stack of pots', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<path d="M-900 118Q-700 88-480 112T-60 104T340 100V220H-900Z" fill="${D}"/>
<path d="M130 170V96Q130 34 200 34T270 96V170Z" fill="${INK}" transform="translate(0 5)"/><path d="M133 170V98Q133 38 200 38T267 98V170Z" fill="${F}"/><ellipse cx="200" cy="146" rx="42" ry="48" fill="${FL}"/>
${curler(150, 52, -34)}${curler(174, 34, -14)}${curler(200, 28, 0)}${curler(226, 34, 14)}${curler(250, 52, 34)}
<path d="M160 74L180 79M240 74L220 79" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="200" cy="124" rx="24" ry="14" fill="${INK}"/><path d="M190 110h9v13h-9zM201 110h9v13h-9z" fill="${PAPER}"/>
<ellipse cx="200" cy="97" rx="27" ry="20" fill="${INK}"/><ellipse cx="200" cy="94" rx="24" ry="17" fill="${N}"/><ellipse cx="192" cy="95" rx="3.500" ry="5" fill="${INK}"/><ellipse cx="208" cy="95" rx="3.500" ry="5" fill="${INK}"/>
<path d="M-900 158Q-500 138-200 154T112 150Q160 136 200 146T340 142V220H-900Z" fill="${INK}"/><path d="M-900 163Q-500 143-200 159T112 155Q160 141 200 151T340 147V220H-900Z" fill="${G}"/>
${hand(138, 1)}${hand(264, -1)}
${ring(26)}${ring(44)}
${pot(44, 128, -8)}${pot(41, 108, 6)}${pot(44, 88, -5)}${pot(40, 68, 9)}
<path d="M62 146L58 160h-8M76 146L82 157h8" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M46 150Q48 100 70 98T94 150Z" fill="${INK}"/><path d="M50 146Q52 104 70 102T90 146Z" fill="${T}"/><path d="M72 114V136" stroke="${PAPER}" stroke-width="3" stroke-linecap="round"/>
<circle cx="72" cy="92" r="15" fill="${INK}"/><circle cx="72" cy="92" r="12" fill="#f2c196"/><ellipse cx="70" cy="94" rx="2" ry="3" fill="${INK}"/><ellipse cx="79" cy="94" rx="2" ry="3" fill="${INK}"/>
<ellipse cx="72" cy="83" rx="21" ry="5.500" fill="${INK}"/><path d="M58 82Q58 64 72 64T86 82Z" fill="${INK}"/><path d="M59 79H85" stroke="${T}" stroke-width="4"/><path d="M80 68L86 54" stroke="${INK}" stroke-width="2.500"/><circle cx="86" cy="52" r="6" fill="${PAPER}"/><circle cx="86" cy="52" r="2.500" fill="${SUN}"/>`, 620)
}

// Heavy Starch: a walking machine sawn in two, one brother on each half.
{
  const G = '#e58a1f', B = '#2166b8', BRASS = '#ffcf5e', SKIN = '#d9a05a', EARTH = '#8a3f16'
  // One half, drawn as the red one: round hull on the left, saw cut on the right.
  const half = (fill, dark, hat, mood) => {
    const hull = 'M0 34L-8 42L0 50L-8 58L0 66L-8 74L0 82L-8 90L0 98L-8 106L0 114V124H-34Q-74 120-76 80Q-76 38-36 32Z'
    return `<g stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round">
<path d="M-46 122L-56 146L-42 164" fill="none" stroke-width="15"/><path d="M-46 122L-56 146L-42 164" fill="none" stroke="${BRASS}" stroke-width="8"/>
<path d="M-62 176V168Q-60 160-44 160Q-28 160-26 168V176Z" fill="${dark}"/>
<path d="${hull}" fill="${INK}" transform="translate(0 4)"/><path d="${hull}" fill="${fill}"/>
<path d="M-1 52H-4L-8 58L0 66L-8 74L0 82V84H-62" fill="none" stroke="${BRASS}" stroke-width="5"/>
<circle cx="-34" cy="62" r="17" fill="${BRASS}"/><circle cx="-34" cy="62" r="11" fill="${PAPER}"/><circle cx="-30" cy="63" r="5" fill="${INK}"/>
<path d="M-54 ${mood ? 50 : 44}L-18 ${mood ? 46 : 52}" stroke-width="6"/>
<path d="M-64 94Q-44 112-2 112V98Q-36 98-56 88Z" fill="${INK}"/><path d="M-52 95V103M-40 99V108M-27 101V111M-14 101V112" stroke="${PAPER}" stroke-width="6" stroke-linecap="butt"/>
<path d="M-80 66H-104V84H-80Z" fill="${dark}"/><path d="M-104 62H-112V88H-104Z" fill="${BRASS}"/>
<path d="M-66 34V14H-54V32Z" fill="${BRASS}"/>
<path d="M-34 34Q-44 24-41 10Q-38-4-26-4Q-13-4-11 10Q-9 26-20 34Z" fill="${SKIN}"/>${hat}
<path d="M-12 16L4 8M-40 18L-50 ${mood ? 26 : 8}" fill="none" stroke-width="4.500"/></g>
<g fill="${INK}"><circle cx="-26" cy="9" r="2.400"/><circle cx="-17" cy="9" r="2.400"/></g><path d="M-27 ${mood ? 19 : 17}q5 ${mood ? -5 : 5} 10 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
  }
  const cap = `<path d="M-42 2Q-40-13-25-13Q-11-13-10 1Q-24-4-42 2Z" fill="${SUN}"/><path d="M-12 0L-1 1" stroke-width="5"/>`
  const bowler = `<path d="M-40-1Q-40-18-26-18Q-12-18-12-1Z" fill="${INK}"/><path d="M-46-1H-6" stroke-width="5"/>`
  const mesas = [[-690, 92, 130], [-470, 76, 110], [-270, 100, 150], [-60, 84, 90], [212, 78, 120]].map(([x, y, w]) => `<path d="M${x} 160L${x + 12} ${y}H${x + w - 14}L${x + w} 160Z"/>`).join('')
  save('heavystarch', 'A walking machine sawn in two: a potato on the red half and a potato on the blue half shout at each other', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g fill="${RED}" opacity=".34">${mesas}</g>
<circle cx="160" cy="58" r="44" fill="${SUN}"/>
<path d="M-760 156h1100v60h-1100z" fill="${EARTH}"/><path d="M-760 156h1100" stroke="${INK}" stroke-width="4"/>
<g transform="translate(136 0) translate(0 20) scale(.9)">${half(RED, '#9c1713', cap, 0)}</g>
<g transform="translate(184 0) translate(0 20) scale(-.9 .9)">${half(B, '#123f7c', bowler, 1)}</g>
<path d="${star(160, 92, 17, 8, .5)}" fill="${PAPER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<g fill="${PAPER}"><path d="M28 22q-10 0-10 8t10 7h20q9 0 8-8t-10-6q-6-9-18-1ZM276 14q-10 0-10 8t10 7h20q9 0 8-8t-10-6q-6-9-18-1Z"/></g>`, 470)
}

// Escargo!: two snails flat out, between a fence of matches and one that has caught fire.
{
  const G = '#d3e97a', L = '#a9cf4e', B = '#2f6fd0', F = '#f0d3a8', W = '#eec88c'
  const snail = (x, y, s, shell, r = 0) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${r})" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M40-16L52-44M56-14L74-38" stroke-width="10"/><path d="M40-16L52-44M56-14L74-38" stroke="${F}" stroke-width="4"/>
<path d="M-66 20Q-40 2-10 6T34-6Q40-24 56-20Q72-16 68 4Q64 20 44 20Z" fill="${F}"/>
<circle cx="-8" cy="-18" r="34" fill="${shell}"/><path d="M-8-16Q-2-24 4-14Q6 0-10 0Q-28-4-26-22Q-20-42 2-40Q20-34 20-16" fill="none" stroke-width="5"/>
<g fill="${PAPER}"><circle cx="53" cy="-47" r="8"/><circle cx="76" cy="-41" r="8"/></g><g fill="${INK}" stroke="none"><circle cx="56" cy="-47" r="3.500"/><circle cx="79" cy="-41" r="3.500"/></g><path d="M52 4q7 5 12-2" fill="none"/></g>`
  const match = (x, y, r, head, burns) => `<g transform="translate(${x} ${y}) rotate(${r})" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"><path d="M-5 0H5V72H-5Z" fill="${W}"/><ellipse rx="10" ry="13" fill="${burns ? INK : head}"/>${burns ? `<path d="M0-48C17-24 21-10 13 6Q0 16-13 6C-21-10-9-20 0-48Z" fill="${SUN}"/><path d="M0-22C8-10 9-2 5 5Q0 9-5 5C-9-2-4-8 0-22Z" fill="${RED}" stroke="none"/>` : ''}</g>`
  const checks = Array.from({ length: 18 }, (_, i) => `M${i * 18} ${i % 2 ? 50 : 41}h18v9h-18z`).join('')
  save('escargo', 'Two snails race neck and neck past a fence of matches. One match is on fire', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g data-label><path d="M0 38h320v24h-320z" fill="${INK}"/><path d="M0 41h320v18h-320z" fill="${PAPER}"/><path d="${checks}" fill="${INK}"/></g>
<path d="M-760 96h1100v110h-1100z" fill="${L}"/>
<path d="M-760 118H70" stroke="${PAPER}" stroke-width="15" stroke-linecap="round" opacity=".8"/><path d="M-760 166H140" stroke="${PAPER}" stroke-width="18" stroke-linecap="round" opacity=".8"/>
${match(262, 44, 4, B)}${match(284, 42, -3, RED, true)}${match(305, 46, 5, B)}
${snail(92, 101, .8, B, -3)}
${snail(178, 146, 1.08, RED, -5)}`, 460)
}

// Dig In: one of you and one of them, each in a hole of their own, each with a shovel.
{
  const G = '#5d4a7a', FAR = '#4a3a66', E = '#7a4a2c', ED = '#54301f', B = '#2f6fd0', BL = '#6ea4f0', S = '#f2c196', Z = '#8fbf5a', ZD = '#5f8a3f', C = '#a8503c'
  const shovel = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})" stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M-4-26H4V62H-4Z" fill="#c99255"/><path d="M-13-38H13V-29H-13Z" fill="#c99255"/><path d="M-17 58H17V80Q14 100 0 108Q-14 100-17 80Z" fill="#b9cbe0"/></g>`
  const grave = (x, y, r, s = 1) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M-15 14V-20Q-15-38 0-38T15-20V14Z"/>`
  const hole = (x, w) => `<ellipse cx="${x}" cy="140" rx="${w}" ry="15" fill="${INK}"/>`
  // In front of whoever stands in the hole: the near edge, with the earth that came out of it
  const edge = (x, w, t) => `<path d="M${x - w - 4} 141Q${x} 168 ${x + w + 4} 141L${x + w + 14} 190H${x - w - 14}Z" fill="${E}"/><path d="M${x - w} 142Q${x} 166 ${x + w} 142" fill="none" stroke="${ED}" stroke-width="5" stroke-linecap="round"/>${t}`
  const eye = (x, y, r, dx, dy = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${PAPER}"/><circle cx="${x + dx}" cy="${y + dy}" r="${f(r * .46)}" fill="${INK}"/>`
  mkdirSync(`${out}/digin`, { recursive: true })
  save('digin', 'A digger and a zombie look at each other, each from a hole of their own, under a big moon', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<circle cx="164" cy="62" r="52" fill="${SUN}"/><g fill="#e0a800"><circle cx="146" cy="44" r="8"/><circle cx="178" cy="34" r="5"/><circle cx="170" cy="62" r="6"/></g>
<g fill="${PAPER}"><path d="${star(36, 30, 8)}${star(300, 62, 7)}${star(262, 18, 9)}"/></g>
<g fill="${FAR}"><path d="M-900 132Q-500 108-180 122T80 118T340 112V180H-900Z"/>${grave(24, 112, -8)}${grave(300, 110, 7, 1.1)}<g data-hero>${grave(-60, 118, 5, .9)}${grave(-118, 120, -6)}</g></g>
<path d="M-900 142Q-400 132 0 138T340 136V180H-900Z" fill="${E}"/><path d="M-900 142Q-400 132 0 138T340 136" fill="none" stroke="${INK}" stroke-width="4"/>
${hole(96, 54)}${hole(232, 54)}
${shovel(40, 62, -14)}
<g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
<path d="M58 160Q56 118 82 112H112Q138 118 136 160Z" fill="${B}"/>
<path d="M66 72Q64 116 96 118T128 72Z" fill="${S}"/>
<path d="M58 72Q58 30 96 28T134 66V74H58Z" fill="${B}"/><path d="M104 74Q134 58 158 72Q150 82 128 80Z" fill="${INK}"/></g>
<path d="M70 62Q72 40 92 38" fill="none" stroke="${BL}" stroke-width="7" stroke-linecap="round"/><circle cx="120" cy="52" r="6" fill="${SUN}"/>
${eye(98, 88, 9.5, 4)}${eye(121, 88, 9.5, 4)}<path d="M104 106q7-4 14 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
<path d="M44 126Q40 112 50 108L60 112L58 134Z" fill="${S}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
${shovel(288, 60, 14)}
<g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
<path d="M192 160Q190 120 216 114H246Q272 120 270 160Z" fill="${C}"/>
<path d="M200 48L210 54L214 42L226 52L234 38L242 52L254 44L256 56L266 54Q272 84 264 104Q254 122 230 120Q206 120 202 100Q196 76 200 48Z" fill="${Z}"/></g>
<path d="M201 50L210 56L214 44L226 54L234 40L242 54L254 46L256 58L265 56L266 70Q232 58 199 70Z" fill="${INK}"/>
<path d="M258 74Q264 96 246 112" fill="none" stroke="${ZD}" stroke-width="7" stroke-linecap="round"/>
<circle cx="208" cy="86" r="12" fill="${SUN}"/><circle cx="204" cy="86" r="4" fill="${INK}"/><circle cx="236" cy="84" r="8.500" fill="${SUN}"/><circle cx="233" cy="85" r="3.200" fill="${INK}"/>
<path d="M206 106H242" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M214 106v7h6v-7zM230 106v5h5v-5z" fill="${PAPER}"/>
<path d="M284 126Q288 112 278 108L268 112L270 134Z" fill="${Z}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
${edge(96, 54, '')}${edge(232, 54, '')}
<path d="M-900 180V166Q-500 158-200 166T340 164V180Z" fill="${ED}"/>
<path d="M128 154Q140 150 146 139Q152 129 164 130Q176 129 182 139Q188 150 200 154Q164 160 128 154Z" fill="${ED}"/>
<g fill="${ED}"><circle cx="22" cy="152" r="4"/><circle cx="36" cy="158" r="2.500"/><circle cx="300" cy="150" r="4"/><circle cx="288" cy="159" r="2.500"/></g>`, 480)
}

// Auralis: a crab in a gladiator's helmet, ready for anybody, with the standing stones behind it.
{
  const G = '#7a2e1d', DARK = '#571a10', SAND = '#dd9a44', SD = '#b87527', C = '#f0562f', CD = '#b8341a', H = '#e9b44c', HD = '#b57d22', T = '#1f9e96', TD = '#126c6a', BLUE = '#8fd8ff'
  const slab = (x, y, h, r, lit) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M-13 0V${-h + 9}Q-12 ${-h} -2 ${-h - 2}T12 ${-h + 12}V0Z" fill="${lit ? BLUE : DARK}"/>`
  const leg = (x, y, side, r) => `<path transform="translate(${x} ${y}) scale(${side} 1) rotate(${r})" d="M0 0L32-12L46 19" fill="none" stroke-linecap="round" stroke-linejoin="round"`
  const legs = [[108, 122, -1, -20], [108, 134, -1, 2], [112, 142, -1, 14], [212, 122, 1, -20], [212, 134, 1, 2], [208, 142, 1, 14]].map(([x, y, side, r]) => `${leg(x, y, side, r)} stroke="${INK}" stroke-width="15"/>${leg(x, y, side, r)} stroke="${C}" stroke-width="7.500"/>`).join('')
  const claw = (x, y, side, r, s) => `<g transform="translate(${x} ${y}) scale(${side * s} ${s}) rotate(${r})" stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M-14 52Q-26 30-10 14L10 18Q16 40 8 58Z" fill="${CD}"/><path d="M-20 16Q-40-14-16-42Q-20-20-4-14Q6-26 2-50Q34-34 28-4Q22 24-2 26Q-14 26-20 16Z" fill="${C}"/></g>`
  const eye = (x, dx) => `<circle cx="${x}" cy="104" r="12" fill="${PAPER}" stroke="${INK}" stroke-width="4"/><circle cx="${x + dx}" cy="105" r="5.200" fill="${INK}"/>`
  const hairs = Array.from({ length: 9 }, (_, i) => { const a = (200 + i * 17.5) * Math.PI / 180; return `M${f(160 + 40 * Math.cos(a))} ${f(78 + 40 * Math.sin(a))}L${f(160 + 62 * Math.cos(a))} ${f(78 + 62 * Math.sin(a))}` }).join('')
  const holes = [3, 2, 1].flatMap((n, row) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 12, row * 9])).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.600"/>`).join('')
  mkdirSync(`${out}/auralis`, { recursive: true })
  save('auralis', 'A crab in a gladiator’s helmet lifts its claws on a beach, with a ring of standing stones behind it', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<circle cx="160" cy="74" r="78" fill="${SUN}"/>
${slab(22, 134, 56, -4)}${slab(54, 130, 44, 3)}${slab(268, 130, 46, -3)}${slab(300, 134, 58, 5, true)}
<g data-hero>${slab(-26, 132, 50, 2)}${slab(-78, 134, 60, -5)}${slab(-128, 131, 42, 4)}</g>
<path d="M-900 136Q-500 122-160 130T120 128T340 132V190H-900Z" fill="${SAND}"/><path d="M-900 136Q-500 122-160 130T120 128T340 132" fill="none" stroke="${INK}" stroke-width="4"/>
<path d="M-900 168Q-500 160-200 166T340 162V190H-900Z" fill="${SD}"/>
<ellipse cx="160" cy="161" rx="88" ry="9" fill="${SD}"/>
<g transform="translate(160 158) scale(.84) translate(-160 -162)">${legs}
${claw(66, 84, 1, -16, 1)}${claw(256, 78, -1, -12, 1.18)}
<path d="M98 126Q96 92 160 90T222 126Q218 158 160 160T98 126Z" fill="${C}" stroke="${INK}" stroke-width="4"/><path d="M116 142Q160 158 204 142Q190 154 160 155T116 142Z" fill="${CD}"/>
<path d="M101 64Q96 8 160 10T219 64L198 74Q196 36 160 36T122 74Z" fill="${T}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="${hairs}" stroke="${TD}" stroke-width="4" stroke-linecap="round"/>
<path d="M116 96Q112 34 160 34T204 96Q182 84 160 84T116 96Z" fill="${H}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M128 74Q130 46 152 42" fill="none" stroke="${PAPER}" stroke-width="6" stroke-linecap="round" opacity=".75"/>
<path d="M152 34Q156 60 153 84H167Q164 60 168 34Z" fill="${HD}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>
${eye(141, 3)}${eye(179, -3)}
<path d="M92 100Q112 74 160 76T228 100Q196 88 160 88T92 100Z" fill="${H}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M134 116H186Q188 142 160 152Q132 142 134 116Z" fill="${H}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><g transform="translate(160 124)" fill="${INK}">${holes}</g></g>`, 470)
}

// Wing It: a pigeon on a wire, with somebody else's chip, right above a very good hat.
{
  const G = '#8fc4d6', GREY = '#d5d9e8', MID = '#a5acc6', DARK = '#67708f', GREEN = '#2f8f6f', VIOLET = '#7b5fb0', FAR = '#77b1c6'
  const house = (x, w, h) => `<path d="M${x} 190V${180 - h}L${x + w / 2} ${f(180 - h - w * .34)}L${x + w} ${180 - h}V190Z"/><path d="M${f(x + w * .68)} ${f(180 - h - w * .3)}h${f(w * .13)}v${f(w * .2)}h${f(-w * .13)}Z"/>`
  const body = 'M116 84C112 58 140 50 176 54C222 60 250 84 306 104L300 119C270 120 250 117 232 121C206 134 146 134 126 112C118 103 117 94 116 84Z', skull = 'M112 50A33 32 0 0 1 178 46C180 66 178 76 172 92L112 88C116 74 112 64 112 50Z'
  const foot = x => `<path d="M${x} 122V134" stroke="${RED}" stroke-width="7"/><path d="M${x - 9} 136Q${x - 4} 129 ${x} 133Q${x + 4} 129 ${x + 9} 136" fill="none" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>`
  mkdirSync(`${out}/wingit`, { recursive: true })
  save('wingit', 'A pigeon sits on a wire with a stolen chip, and something is on its way to the top hat below', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g fill="${FAR}">${house(-14, 64, 46)}${house(52, 52, 66)}${house(106, 70, 40)}${house(178, 46, 58)}</g>
<g data-hero fill="${FAR}"><path fill="${G}" d="M-700-20H0V200H-700z"/>${[[-90, 70, 52], [-166, 72, 38], [-226, 56, 64], [-310, 78, 44], [-380, 66, 58], [-462, 78, 40], [-540, 74, 60]].map(h => house(...h)).join('')}${house(-14, 64, 46)}</g>
<path d="M-700 112Q-340 168 60 138T340 130" fill="none" stroke="${INK}" stroke-width="4"/>
<path d="M-700 88Q-340 146 60 116T340 108" fill="none" stroke="${INK}" stroke-width="3"/>
<g transform="translate(0 6)" fill="${INK}"><path d="${body}"/><path d="${skull}"/></g>
${foot(168)}${foot(200)}
<path d="M252 84L312 100L308 124L246 114Z" fill="${DARK}"/><path d="M290 94L312 100L308 124L285 120Z" fill="${INK}"/>
<path d="${body}" fill="${GREY}"/>
<path d="M120 96C150 124 206 116 244 112Q250 116 232 121C206 134 146 134 126 112Q120 104 120 96Z" fill="${MID}"/>
<path d="M164 76C198 62 236 84 286 108C244 122 178 122 164 76Z" fill="#f0f2f9"/>
<path d="M206 74L196 111L207 114L220 79ZM233 84L224 115L235 115L246 90Z" fill="${INK}"/>
<path d="M114 78L174 74C178 92 170 106 150 110C130 110 114 98 114 78Z" fill="${GREEN}"/><path d="M116 92L173 88C168 102 160 108 150 110C134 110 121 103 116 92Z" fill="${VIOLET}"/>
<path d="${skull}" fill="${DARK}"/><path d="M112 74L177 70C176 78 175 84 172 92L112 88Q114 80 112 74Z" fill="${GREEN}"/>
<g transform="rotate(-16 92 62)"><rect x="54" y="58" width="62" height="13" fill="${INK}" transform="translate(0 4)"/><rect x="54" y="56" width="62" height="13" fill="${SUN}"/><path d="M54 64h62v5H54z" fill="#e0a800"/></g>
<path d="M116 50Q96 50 88 62Q102 66 118 64Z" fill="#f6cdb8"/><path d="M118 64Q102 67 92 68Q104 76 120 72Z" fill="#dba38b"/><ellipse cx="114" cy="51" rx="8" ry="6" fill="${PAPER}"/>
<circle cx="146" cy="46" r="14.500" fill="#f5901f"/><circle cx="143" cy="48" r="6.500" fill="${INK}"/><path d="M128 46V26H164V41Z" fill="${DARK}"/><path d="M129 45L163 40" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/>
<path d="M276 128Q286 142 281 149A7.500 7.500 0 0 1 267 146Q267 138 276 128Z" fill="${PAPER}"/>
<g transform="translate(262 176)"><path d="M-38 2H38V16H-38Z" fill="${INK}"/><path d="M-24-20H24L21 6H-21Z" fill="${INK}"/><path d="M-22.500-4H22.500L21.500 3H-21.500Z" fill="${RED}"/></g>`, 620)
}

// Move Fast, Sue People: out of the office with somebody else's idea, and a torch right behind.
{
  const G = '#6d4ee6', D = '#4a31b0', ORANGE = '#e8560a', GREEN = '#0fae86', SKIN = '#f1c27d', WOOD = '#d9a066'
  const block = (x, y, w, h, ink) => `<path d="M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z" fill="${ink}"/>`
  const windows = (x, y, w, h, glass) => Array.from({ length: w * h }, (_, i) => block(x + (i % w) * 17, y + Math.floor(i / w) * 20, 9, 11, glass)).join('')
  // Straight blocks, like everybody in the game
  const thief = `<g stroke="${INK}" stroke-width="3.500" stroke-linejoin="round">
<path d="M-15 50L-34 70L-25 79L-3 58ZM5 52L20 62L17 78L30 80L33 56L16 42Z" fill="#2a2f45"/>
<path d="M-20 4H20V54H-20Z" fill="${PAPER}"/></g><path d="M-18 12H18V20H-18ZM-18 28H18V36H-18ZM-18 44H18V52H-18Z" fill="${INK}"/>
<g stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"><path d="M-26-42H26V4H-26Z" fill="${SKIN}"/><path d="M-26-30H26V-14H-26Z" fill="${INK}"/><path d="M-29-56H29V-40H-29Z" fill="${ORANGE}"/></g>
<path d="M-2-27H8V-18H-2ZM14-27H23V-18H14Z" fill="${PAPER}"/><path d="M4-26H8V-18H4ZM19-26H23V-18H19Z" fill="${INK}"/><path d="M6-8H20V-4H6Z" fill="#7a2f2a"/>`
  mkdirSync(`${out}/suepeople`, { recursive: true })
  save('suepeople', 'A burglar in stripes runs off with a whiteboard, straight through the light of a torch', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<g fill="${D}"><path d="M8 150V52H70V150ZM82 150V24H132V150ZM232 150V40H312V150Z"/></g>
${windows(17, 62, 3, 4, G)}${windows(92, 34, 2, 5, G)}${windows(242, 50, 4, 4, G)}
<g data-hero><path d="M-700 150V96H-640V150ZM-624 150V58H-566V150ZM-548 150V80H-470V150ZM-452 150V36H-398V150ZM-380 150V70H-306V150ZM-288 150V44H-230V150ZM-212 150V88H-130V150ZM-112 150V60H-52V150Z" fill="${D}"/></g>
<path d="M-760 146H340V190H-760Z" fill="${INK}"/><path d="M-760 150H340V190H-760Z" fill="#3a24a0"/>
<path d="M30 92L320 34V176L30 108Z" fill="${SUN}"/>
<path d="M44 156H320V168H60Z" fill="#e0a800"/>
<g transform="translate(20 100)" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"><path d="M-18 6H16V58H-18Z" fill="${GREEN}"/><path d="M-20-36H18V6H-20Z" fill="${SKIN}"/><path d="M-32-46H30V-35H-32ZM-20-64H18V-46H-20Z" fill="${INK}"/><path d="M8 12H36V24H8Z" fill="${GREEN}"/><path d="M30-12H44V12H30Z" fill="${PAPER}" transform="rotate(84 34 4) translate(-2 -2)"/><path d="M4-22H11V-12H4Z" fill="${INK}" stroke="none"/></g>
<g transform="translate(232 84) rotate(9)"><path d="M-58-44H58V34H-58Z" fill="${INK}" transform="translate(0 5)"/><path d="M-58-44H58V34H-58Z" fill="${WOOD}" stroke="${INK}" stroke-width="4"/><path d="M-50-36H50V26H-50Z" fill="${PAPER}"/>
<path d="M8-30A17 17 0 0 1 20-1Q17 3 17 7H-1Q-1 3-4-1A17 17 0 0 1 8-30Z" fill="${SUN}" stroke="${INK}" stroke-width="3.500"/><path d="M1 12H15M3 18H13" stroke="${INK}" stroke-width="4"/><path d="M-42-24H-20M-42-12H-24M-42 0H-22M32-22H42M32-10H42" stroke="${RED}" stroke-width="4.500"/></g>
<g transform="translate(166 86) rotate(7)">${thief}<path d="M14 16L62 2L66 14L18 30Z" fill="${PAPER}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M29 11L39 8L43 21L33 24ZM48 5L55 3L59 16L52 18Z" fill="${INK}"/></g>`, 560)
}

// Mind the Step: the raccoon finds the marbles, and the one who lives here has seen it all from a cardboard box.
{
  const G = '#3c4fb8', BOX = '#dba463', DARK = '#b57c43'
  const part = (shapes, [x, y] = [0, 0]) => `<g transform="translate(${x} ${y})">${shapes.map(([d, fill, line = 4]) => `<path d="${d}" fill="${line < 0 ? 'none' : fill}"${line ? ` stroke="${line < 0 ? fill : OUTLINE}" stroke-width="${Math.abs(line)}"` : ''}/>`).join('')}</g>`
  const put = (body, x, y, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" stroke-linejoin="round" stroke-linecap="round">${body}</g>`
  const boards = Array.from({ length: 12 }, (_, i) => `M${i * 92 - 720} 146l-34 44`).join('')
  const [raccoon] = CREW
  mkdirSync(`${out}/mindthestep`, { recursive: true })
  save('mindthestep', 'A raccoon with a mask slips on marbles, and a small goat in a nightcap watches from a cardboard box', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<path d="M14 16H78V88H14Z" fill="${INK}" stroke="${PAPER}" stroke-width="6" stroke-linejoin="round"/><path d="M36 25A10 10 0 1 0 41 43A10 10 0 0 1 36 25Z" fill="${SUN}"/><path d="M46 16V88M14 52H78" stroke="${PAPER}" stroke-width="4"/>
<path d="M-900 142H340V200H-900Z" fill="${DARK}"/><path d="M-900 134H340V144H-900Z" fill="${PAPER}" stroke="${INK}" stroke-width="4"/><path d="${boards}" stroke="${INK}" stroke-width="3" fill="none" opacity=".35"/>
<ellipse cx="134" cy="164" rx="62" ry="8" fill="${INK}" opacity=".35"/>
<path d="M52 152Q40 128 52 104M36 140Q29 126 34 112" fill="none" stroke="${SUN}" stroke-width="6" stroke-linecap="round"/>
${put(part(TRAPS.marbles), 104, 158, 0.95)}
${put(part(TRAPS.marbles.slice(0, 10)), 172, 160, 0.8, 160)}
${put(portrait(raccoon).map(({ at, shapes }) => part(shapes, at)).join(''), 86, 136, 1.14, 30)}
<ellipse cx="262" cy="172" rx="58" ry="8" fill="${INK}" opacity=".35"/>
${put(part(kidPortrait), 252, 124, 0.86, 4)}
<g stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M214 116L262 126L308 114V160L262 174L214 162Z" fill="${BOX}"/><path d="M262 126L308 114V160L262 174Z" fill="${DARK}"/><path d="M214 116L262 126L254 142L202 130Z" fill="#eec08a"/><path d="M262 126L308 114L318 128L270 142Z" fill="#c98f52"/></g>`, 560)
}

// The random game of a game night: two dice in the air, with match heads for pips.
{
  const G = '#2457c5', D = '#173b8a', W = '#eec88c'
  const die = (x, y, s, r, pips) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-44" y="-44" width="88" height="88" rx="12" fill="${INK}" transform="translate(0 7)"/><rect x="-44" y="-44" width="88" height="88" rx="12" fill="${PAPER}" stroke="${INK}" stroke-width="5"/>
${pips.map(([px, py]) => `<ellipse cx="${px * 23}" cy="${py * 23}" rx="8.500" ry="10" fill="${RED}" stroke="${INK}" stroke-width="3"/>`).join('')}</g>`
  const match = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"><path d="M0-4.500H74V4.500H0Z" fill="${W}"/><ellipse rx="12" ry="9" fill="${RED}"/></g>`
  mkdirSync(`${out}/random`, { recursive: true })
  save('random', 'Two dice in the air, with match heads for pips', `
<path fill="${G}" d="M0 0h320v180H0z"/>
<path d="M0 138H320V180H0Z" fill="${D}"/>
${match(34, 158, 6)}${match(222, 162, -9)}
<g fill="none" stroke="${SUN}" stroke-width="6" stroke-linecap="round"><path d="M44 62Q48 36 70 24M28 74Q28 62 32 52M276 36Q292 50 296 74M262 20Q270 22 276 26"/></g>
${die(116, 82, .98, -14, [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]])}
${die(218, 78, .8, 17, [[-1, -1], [0, 0], [1, 1]])}`)
}
