import { mkdirSync, writeFileSync } from 'node:fs'

// Draws the achievements that belong to no game: public/achievements/*.svg, 320x180 like the art of the games.
// Those of a game wear its own art. Run: bun scripts/achievements.mjs
const INK = '#151a2e', PAPER = '#fdfaf0', RED = '#d92b1e', SUN = '#ffcf21', SKY = '#a5cdea', TRAY = '#6ba3cf', NAVY = '#14508c', GREEN = '#0f7a46', WINE = '#5c1a3c', ORANGE = '#f58220'
mkdirSync('public/achievements', { recursive: true })
const save = (id, label, ground, body) => writeFileSync(`public/achievements/${id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" role="img" aria-label="${label}">\n<path fill="${ground}" d="M0 0h320v180H0z"/>\n${body.trim()}\n</svg>\n`)
const f = n => +n.toFixed(1)
const all = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
/** A playing card round its middle, with its number in the corner, or its back with two stripes */
const card = (x, y, { turn = 0, size = 1, ink = SUN, value = '', on = INK, body = '' } = {}) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)}) scale(${size})"><rect x="-32" y="-40" width="64" height="88" rx="9" fill="${INK}"/>` +
  `<rect x="-32" y="-44" width="64" height="88" rx="9" fill="${ink}" stroke="${INK}" stroke-width="4"/>${value === '' ? body : `<text x="24" y="-17" text-anchor="end" font-family="'Arial Black',sans-serif" font-weight="900" font-size="26" fill="${on}">${value}</text>`}${value === '' ? '' : body}</g>`
const INKS = [[RED, PAPER], [SUN, INK], [NAVY, PAPER], [GREEN, PAPER], [ORANGE, INK], [WINE, PAPER], [SKY, INK]]
const inked = i => ({ ink: INKS[i % 7][0], on: INKS[i % 7][1] })
/** Somebody, from the shoulders up */
const person = (x, y, size = 1, ink = PAPER) => `<g transform="translate(${f(x)} ${f(y)}) scale(${size})" fill="${ink}" stroke="${INK}" stroke-width="4"><path d="M-26 40Q-26 10 0 10T26 40Z"/><circle cy="-8" r="15"/></g>`

save('first', 'The first card on an empty table', SKY,
  `<g fill="none" stroke="${NAVY}" stroke-width="4" stroke-dasharray="9 8">${all(3, i => `<rect x="${180 + i * 44 - 32}" y="46" width="64" height="88" rx="9" opacity="${0.7 - i * 0.2}"/>`)}</g>` + card(104, 88, { turn: -9, size: 1.35, value: 1 }))
save('ten', 'A hand of ten cards', GREEN, all(10, i => card(160 + (i - 4.5) * 21, 92 + Math.abs(i - 4.5) ** 2 * 1.9, { turn: (i - 4.5) * 8, size: 1.05, ...inked(i), value: i === 9 ? 10 : '' })))
save('five', 'Five cards in a row, each a bit higher', WINE, all(5, i => card(52 + i * 54, 118 - i * 14, { turn: -5 + i * 2.5, size: 0.86, ...inked(i), value: i + 1 })))
save('days', 'A calendar with ten days crossed off', NAVY,
  `<rect x="76" y="32" width="168" height="130" rx="10" fill="${INK}"/><rect x="76" y="26" width="168" height="130" rx="10" fill="${PAPER}" stroke="${INK}" stroke-width="4"/><path d="M78 36a8 8 0 0 1 8-8h148a8 8 0 0 1 8 8v22H78z" fill="${RED}"/>` +
  all(15, i => { const x = 98 + (i % 5) * 31, y = 78 + Math.floor(i / 5) * 29; return i < 10 ? `<path d="M${x - 8} ${y - 8}l16 16m0-16l-16 16" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>` : `<circle cx="${x}" cy="${y}" r="7" fill="${SKY}"/>` }))
save('long', 'A clock with a card for a seat', ORANGE,
  card(112, 104, { turn: -14, size: 1.1, value: '…' }) + `<circle cx="214" cy="96" r="54" fill="${INK}"/><circle cx="214" cy="90" r="54" fill="${PAPER}" stroke="${INK}" stroke-width="5"/><path d="M214 90V46a44 44 0 1 1-31 13z" fill="${RED}"/><path d="M214 90V52M214 90l-24 16" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`)
save('company', 'Four people with a card in front of each', RED, all(4, i => person(58 + i * 68, 72, 1.15) + card(58 + i * 68, 146, { turn: [-5, 3, -3, 6][i], size: 0.62, ...inked(i + 1) })))
save('crowd', 'Eight people round a table', GREEN,
  all(5, i => person(52 + i * 54, 46, 0.86, [PAPER, SUN, SKY, ORANGE, PAPER][i])) + `<ellipse cx="160" cy="126" rx="146" ry="42" fill="${INK}"/><ellipse cx="160" cy="118" rx="146" ry="42" fill="#8a5a34"/>` + all(4, i => card(92 + i * 45, 118, { turn: i * 11 - 16, size: 0.42, ...inked(i) })) + all(3, i => person(86 + i * 74, 158, 1, [SKY, PAPER, SUN][i])))
save('damp', 'A card with a plaster on it', SKY, card(160, 92, { turn: 12, size: 1.55, ink: PAPER, value: 2, body: `<path d="M-14 24q14-14 28 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="-9" cy="4" r="4" fill="${INK}"/><circle cx="11" cy="4" r="4" fill="${INK}"/><g transform="translate(-14 -22) rotate(-32)"><rect x="-17" y="-6" width="34" height="12" rx="6" fill="${ORANGE}" stroke="${INK}" stroke-width="2.500"/><rect x="-5" y="-6" width="10" height="12" fill="${SUN}"/></g>` }))
save('top', 'One card with a crown above all the others', INK, all(5, i => i === 2 ? '' : card(52 + i * 54, 142, { turn: (i - 2) * 6, size: 0.8, ...inked(i + 2) })) + card(160, 98, { size: 1.3, value: 1 }) +
  `<path d="M132 42l-6-30 19 14 15-20 15 20 19-14-6 30z" fill="${SUN}" stroke="${PAPER}" stroke-width="3" stroke-linejoin="round"/>`)
save('shelf', 'A whole deck of cards spread out', WINE, all(21, i => card(34 + (i % 7) * 42, 34 + Math.floor(i / 7) * 54, { turn: (i * 37) % 13 - 6, size: 0.55, ...inked(i * 3 + Math.floor(i / 7)) })))
save('find-first', 'An open pack with a star coming out', GREEN,
  `<path d="M106 92h108v84H106z" fill="${INK}"/><path d="M106 86h108v88H106z" fill="${RED}" stroke="${INK}" stroke-width="5"/><path d="M106 92l9-12 9 12 9-12 9 12 9-12 9 12 9-12 9 12 9-12 9 12 9-12 9 12" fill="${PAPER}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M160 10l14 30 33 4-24 23 6 33-29-16-29 16 6-33-24-23 33-4z" fill="${SUN}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M118 104h84v70h-84z" fill="${RED}"/><path d="M134 138h52" stroke="${PAPER}" stroke-width="10" stroke-linecap="round"/>`)
const frame = (x, y, w, h, sky, land) => `<path d="M${x} ${y + 6}h${w}v${h}h-${w}z" fill="${INK}"/><path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${PAPER}"/><path d="M${x + 9} ${y + 9}h${w - 18}v${h - 18}h-${w - 18}z" fill="${sky}"/><path d="M${x + 9} ${y + h - 9}V${f(y + h * 0.6)}l${f((w - 18) * 0.3)}-${f(h * 0.2)} ${f((w - 18) * 0.3)} ${f(h * 0.2)} ${f((w - 18) * 0.2)}-${f(h * 0.1)} ${f((w - 18) * 0.2)} ${f(h * 0.1)}V${y + h - 9}Z" fill="${land}"/><circle cx="${f(x + w * 0.7)}" cy="${f(y + h * 0.33)}" r="${f(h * 0.09)}" fill="${SUN}"/>`
save('picture-first', 'A picture in a frame', WINE, frame(82, 24, 156, 124, SKY, GREEN))
save('picture-all', 'A wall full of pictures', SUN, frame(18, 20, 92, 64, SKY, GREEN) + frame(122, 14, 78, 84, WINE, ORANGE) + frame(212, 24, 90, 60, NAVY, TRAY) + frame(30, 102, 74, 62, ORANGE, RED) + frame(118, 114, 92, 52, SKY, NAVY) + frame(224, 100, 68, 66, '#6ba3cf', GREEN))
