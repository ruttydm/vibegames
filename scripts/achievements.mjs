import { mkdirSync, writeFileSync } from 'node:fs'

// Draws the achievements that belong to no game: public/achievements/*.svg, 320x180 like the labels of the games.
// Those of a game wear its own label. Run: bun scripts/achievements.mjs
const INK = '#151a2e', PAPER = '#fdfaf0', RED = '#d92b1e', SUN = '#ffcf21', WOOD = '#eec88c', SKY = '#a5cdea', TRAY = '#6ba3cf', NAVY = '#14508c', GREEN = '#0f7a46', WINE = '#5c1a3c', ORANGE = '#f58220'
mkdirSync('public/achievements', { recursive: true })
const save = (id, label, ground, body) => writeFileSync(`public/achievements/${id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" role="img" aria-label="${label}">\n<path fill="${ground}" d="M0 0h320v180H0z"/>\n${body.trim()}\n</svg>\n`)
const f = n => +n.toFixed(1)
const all = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
/** A match: its head at x, y, and the stick down from there */
const stick = (x, y, { turn = 0, size = 1, lit = false, head = RED, long = 104 } = {}) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)}) scale(${size})">` +
  (lit ? `<path d="M0-66C18-40 24-22 15-3Q0 14-15-3C-24-22-6-34 0-66Z" fill="${SUN}"/><path d="M0-34C10-20 11-10 6-1Q0 7-6-1C-12-10-4-18 0-34Z" fill="${PAPER}"/>` : '') +
  `<path d="M-6 6H6V${long}H-6Z" fill="${WOOD}"/><path d="M1.500 6H6V${long}H1.500Z" fill="#c9985a"/><ellipse cy="2" rx="13" ry="16" fill="${head}"/><path d="M-7 0Q-7-7-2-9" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round"/></g>`
/** A drop shape in ink, a little lower, as the labels have */
const low = (path, dy = 6) => `<path d="${path}" fill="${INK}" transform="translate(0 ${dy})"/>`

save('first', 'A match that has just been lit', TRAY,
  `<path d="M70 180L250 92l40 24L150 180Z" fill="#3b1d28"/><path d="M62 172L242 84l8 8L70 180Z" fill="${PAPER}"/><g fill="${SUN}"><path d="M88 60l12 10-15-2zM104 34l7 15-13-9zM212 44l12-9-7 14z"/></g>` +
  stick(156, 76, { turn: 24, size: 1.15, lit: true }))
save('ten', 'Ten matches in a row', SUN, `<path d="M0 138h320v42H0z" fill="${RED}"/>` + all(10, i => stick(43 + i * 26, 52 + (i % 3) * 4, { size: 0.9, head: [RED, NAVY, GREEN, WINE, ORANGE][i % 5], long: 150 })) + `<path d="M0 138h320v42H0z" fill="${RED}"/><path d="M0 138h320v7H0z" fill="${PAPER}"/>`)
save('five', 'Five matches that light each other', WINE, all(5, i => stick(56 + i * 52, 104 - i * 9, { turn: -6 + i * 3, size: 0.72, lit: i < 4, long: 150 })))
save('days', 'A small flame under ten stripes', NAVY,
  all(10, i => `<path d="M${36 + i * 26} ${i % 5 === 4 ? 24 : 30}v${i % 5 === 4 ? 40 : 28}" stroke="${PAPER}" stroke-width="8" stroke-linecap="round"/>`) +
  `<path d="M110 168h100v12H110z" fill="${INK}"/><path d="M128 146h64v24h-64z" fill="${WOOD}"/><path d="M160 80C184 110 190 128 178 143Q160 156 142 143C130 128 152 116 160 80Z" fill="${SKY}"/><path d="M160 112C171 126 172 136 166 143Q160 148 154 143C148 136 156 130 160 112Z" fill="${PAPER}"/>`)
save('long', 'A match that burned for a long time', ORANGE,
  `<g transform="translate(118 92) rotate(90)">${''}<path d="M-9-96H9V-10H-9Z" fill="${WOOD}"/><path d="M1-96H9V-10H1Z" fill="#c9985a"/></g><path d="M100 84q-22-8-46 4t-40 8" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M118 20C146 50 154 74 138 94Q118 110 100 94C86 74 110 60 118 20Z" fill="${SUN}"/><path d="M119 58C131 74 132 84 126 93Q119 99 112 93C105 84 115 76 119 58Z" fill="${PAPER}"/>` +
  `<g transform="translate(262 122)"><circle r="36" cy="5" fill="${INK}"/><circle r="36" fill="${PAPER}"/><path d="M0-22V0l14 10" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`)
save('company', 'Four burning matches together', RED, all(4, i => stick(76 + i * 56, 84, { turn: [-10, -3, 3, 10][i], lit: true, head: [NAVY, INK, INK, NAVY][i], long: 150 })))
save('crowd', 'A campfire', GREEN,
  low('M160 14C206 62 222 98 200 130Q160 158 120 130C98 98 142 76 160 14Z') + `<path d="M160 14C206 62 222 98 200 130Q160 158 120 130C98 98 142 76 160 14Z" fill="${ORANGE}"/><path d="M161 58C188 88 192 110 180 130Q160 144 142 130C130 110 152 96 161 58Z" fill="${SUN}"/><path d="M161 96C172 110 173 122 168 131Q160 137 153 131C147 122 157 114 161 96Z" fill="${PAPER}"/>` +
  `<g stroke-linecap="round" stroke-width="17"><path d="M92 164L228 136" stroke="${INK}"/><path d="M92 158L228 130" stroke="${WOOD}"/><path d="M92 130L228 158" stroke="#c9985a"/></g><g fill="${RED}"><circle cx="92" cy="129" r="13"/><circle cx="228" cy="129" r="13"/></g>` +
  all(8, i => `<circle cx="${[20, 44, 30, 56, 300, 276, 290, 264][i]}" cy="${[60, 90, 124, 158, 60, 90, 124, 158][i]}" r="8" fill="${PAPER}"/>`))
save('damp', 'A wet match that hangs its head', SKY,
  `<path d="M0 160q40-12 80 0t80 0 80 0 80 0v20H0Z" fill="${NAVY}"/><path d="M146 168V86Q146 42 184 46" fill="none" stroke="${WOOD}" stroke-width="15"/><path d="M152 168V88" stroke="#c9985a" stroke-width="5"/><ellipse cx="197" cy="54" rx="20" ry="15" transform="rotate(34 197 54)" fill="${INK}"/>` +
  [[212, 84, 1], [94, 50, 0.8], [250, 46, 0.7], [70, 110, 0.7], [262, 112, 0.9]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-18Q16 6 0 16Q-16 6 0-18Z" fill="${NAVY}"/>`).join('') + `<path d="M0 166q40-12 80 0t80 0 80 0 80 0v14H0Z" fill="${NAVY}"/>`)
save('top', 'One burning match above all the others', INK, [0, 1, 2, 4, 5, 6].map(i => stick(40 + i * 40, 118 - (3 - Math.abs(3 - i)) * 8, { size: 0.8, head: TRAY, long: 130 })).join('') + stick(160, 84, { size: 1.15, lit: true, long: 130 }))
save('shelf', 'A shelf full of matchboxes', WOOD, [0, 1, 2].map(row => `<path d="M0 ${54 + row * 58}h320v9H0z" fill="#7a4a26"/>` + all(7, (i) => {
  const inks = [RED, SUN, NAVY, GREEN, WINE, ORANGE, SKY], x = 14 + i * 43, y = 16 + row * 58
  return `<path d="M${x} ${y}h36v38h-36z" fill="${PAPER}"/><path d="M${x + 3} ${y + 3}h30v22h-30z" fill="${inks[(i * 3 + row * 2) % 7]}"/><path d="M${x + 3} ${y + 29}h30v6h-30z" fill="#3b1d28"/>`
})).join(''))
save('find-first', 'An open matchbox with something shiny in it', GREEN,
  `<path d="M70 112h180v52H70z" fill="${INK}"/><path d="M70 104h180v52H70z" fill="${PAPER}"/><path d="M80 104h160v40H80z" fill="${TRAY}"/><path d="M160 26l14 30 33 4-24 23 6 33-29-16-29 16 6-33-24-23 33-4z" fill="${SUN}"/><path d="M70 124h180v32H70z" fill="${RED}"/><path d="M70 124h180v5H70z" fill="${PAPER}"/>`)
const frame = (x, y, w, h, sky, land) => `<path d="M${x} ${y + 6}h${w}v${h}h-${w}z" fill="${INK}"/><path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${PAPER}"/><path d="M${x + 9} ${y + 9}h${w - 18}v${h - 18}h-${w - 18}z" fill="${sky}"/><path d="M${x + 9} ${y + h - 9}V${f(y + h * 0.6)}l${f((w - 18) * 0.3)}-${f(h * 0.2)} ${f((w - 18) * 0.3)} ${f(h * 0.2)} ${f((w - 18) * 0.2)}-${f(h * 0.1)} ${f((w - 18) * 0.2)} ${f(h * 0.1)}V${y + h - 9}Z" fill="${land}"/><circle cx="${f(x + w * 0.7)}" cy="${f(y + h * 0.33)}" r="${f(h * 0.09)}" fill="${SUN}"/>`
save('picture-first', 'A picture in a frame', WINE, frame(82, 24, 156, 124, SKY, GREEN))
save('picture-all', 'A wall full of pictures', SUN, frame(18, 20, 92, 64, SKY, GREEN) + frame(122, 14, 78, 84, WINE, ORANGE) + frame(212, 24, 90, 60, NAVY, TRAY) + frame(30, 102, 74, 62, ORANGE, RED) + frame(118, 114, 92, 52, SKY, NAVY) + frame(224, 100, 68, 66, TRAY, GREEN))
