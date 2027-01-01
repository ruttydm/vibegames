import { DEEP, HIGH, middle, shaft, truckX, WIDE } from './air'
import { junk, PIANO, print, TRUCK_ART } from './art'
import type { MessView } from './engine'
import { INKS, KINDS, SHADES } from './junk'
import type { Sky } from './sky'

const INK = '#151a2e', PAPER = '#fdfaf0', AIR = '#ffc59e', FAR = '#f2a273', FARTHER = '#f9b287', PANE = '#d67f4c'
/** Houses on the other side: where they start, how wide and how high, and their roof */
const HOUSES = [[-12, 3.1, 4.9, 0], [-9, 3.2, 4, 2], [-6, 3.2, 4.4, 1], [-2.9, 2.6, 5.6, 0], [-0.4, 3.1, 3.9, 2], [2.8, 2.4, 5.2, 1], [5.1, 3.4, 4.3, 0], [8.4, 2.5, 5.8, 2], [10.8, 3.2, 4.1, 1], [13.9, 2.7, 5.3, 0], [16.5, 3.3, 4.2, 2], [19.6, 2.8, 5.4, 1], [22.3, 3.4, 4.3, 0], [25.6, 3, 5.1, 2]] as const
const font = (size: number) => `400 ${size}px "Dela Gothic One", "Arial Black", sans-serif`

/** The street on the TV. Its bottom edge is where the phones begin. */
export function drawStreet(ctx: CanvasRenderingContext2D, w: number, h: number, now: number, view: MessView, sky: Sky, you: number, still: boolean) {
  // Junk keeps its shape; the street itself stretches a little to fill the screen.
  const s = h / (HIGH + DEEP), k = Math.min(w / WIDE, s * 1.35), left = (w - k * WIDE) / 2
  const X = (x: number) => left + x * k, Y = (y: number) => (HIGH - y) * s
  const rooms = view.people.length, wide = shaft(rooms) * k

  ctx.fillStyle = AIR
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = PAPER
  for (const [x, y, r] of [[2.6, 7.3, 0.5], [9.7, 7.8, 0.4], [14.4, 7, 0.55]] as const) {
    const at = X(((x + (still ? 0 : now / 26000)) % 20) - 2)
    ctx.beginPath()
    ctx.ellipse(at, Y(y), r * 2.4 * s, r * 0.55 * s, 0, 0, 7)
    ctx.ellipse(at - r * 0.5 * s, Y(y + r * 0.5), r * s, r * 0.7 * s, 0, 0, 7)
    ctx.ellipse(at + r * 0.8 * s, Y(y + r * 0.35), r * 0.8 * s, r * 0.55 * s, 0, 0, 7)
    ctx.fill()
  }
  HOUSES.forEach(([x, wide, high, roof], i) => {
    ctx.fillStyle = i % 2 ? FAR : FARTHER
    ctx.fillRect(X(x), Y(high), wide * k + 1, high * s)
    ctx.beginPath()
    if (roof === 0) {
      ctx.moveTo(X(x - 0.15), Y(high))
      ctx.lineTo(X(x + wide / 2), Y(high + 1))
      ctx.lineTo(X(x + wide + 0.15), Y(high))
    } else if (roof === 1) {
      for (let n = 0; n < 3; n++) ctx.rect(X(x + wide * (0.18 + n * 0.25)), Y(high + 0.5 - (n % 2) * 0.2), wide * k * 0.14, 0.5 * s)
    } else ctx.ellipse(X(x + wide / 2), Y(high), wide * k / 2, 0.7 * s, 0, Math.PI, 0)
    ctx.fill()
    ctx.fillStyle = PANE
    for (let row = 0; row < Math.floor(high - 1.4); row++) for (let n = 0; n < 2; n++) ctx.fillRect(X(x + wide * (0.2 + n * 0.37)), Y(high - 0.5 - row * 1.1), wide * k * 0.22, 0.62 * s)
    ctx.fillRect(X(x + wide * 0.38), Y(0.95), wide * k * 0.24, 0.95 * s)
  })

  if (view.truck) {
    const x = truckX(view.truck, now)
    if (x > -4 && x < WIDE + 4) print(ctx, TRUCK_ART, X(x), Y(1.25) + (still ? 0 : Math.sin(now / 60) * s * 0.02), s * 1.03, 0, !view.truck.right)
  }

  // The pavement, and the ground with a room's shaft for everybody
  ctx.fillStyle = INK
  ctx.fillRect(0, Y(0), w, h)
  ctx.fillStyle = PAPER
  ctx.fillRect(0, Y(0), w, s * 0.2)
  const { piano } = view
  view.people.forEach((person, seat) => {
    const x = X(middle(seat, rooms)) - wide / 2, top = Y(0), ink = INKS[seat]!, edge = Math.max(4, wide * 0.035)
    ctx.fillStyle = ink
    ctx.fillRect(x, top, wide, h)
    ctx.fillStyle = SHADES[seat]!
    ctx.fillRect(x, top, edge, h)
    ctx.fillRect(x + wide - edge, top, edge, h)
    ctx.fillStyle = INK
    ctx.fillRect(x - edge * 0.7, top, edge * 0.7, h)
    ctx.fillRect(x + wide, top, edge * 0.7, h)
    const light = seat === 2 || seat === 5 || seat === 7
    ctx.fillStyle = light ? INK : PAPER
    ctx.textBaseline = 'middle'
    const name = person.id === you ? 'You' : person.name, mess = view.phase !== 'lobby' && view.phase !== 'ready' ? String(person.mess + person.extra).replace('-', '−') : ''
    let size = Math.min(s * 0.58, wide * 0.26)
    ctx.font = font(size)
    const number = mess ? ctx.measureText(mess).width + wide * 0.1 : 0, room = wide - edge * 4 - number
    ctx.textAlign = 'right'
    if (mess) ctx.fillText(mess, x + wide - edge * 2, top + s * 0.86)
    size = Math.min(size * 0.82, size * 0.82 * room / Math.max(1, ctx.measureText(name).width * 0.82))
    ctx.font = font(size)
    ctx.textAlign = 'left'
    ctx.globalAlpha = person.online ? 1 : 0.5
    ctx.fillText(name, x + edge * 2, top + s * 0.86)
    ctx.globalAlpha = 1
  })

  if (piano) {
    const a = view.people.findIndex(({ id }) => id === piano.left), x = X((a + 1) * WIDE / rooms), drop = Math.min(1, Math.max(0, (now - piano.at) / 1100))
    let y = HIGH + 2 - (HIGH + 1.3) * drop * drop, angle = piano.pushing.length === 1 ? (piano.pushing[0] === piano.left ? 0.07 : -0.07) : 0
    if (piano.done) {
      const t = (now - piano.done) / 1000
      y += piano.saved ? t * 7 - t * t * 0.6 : -t * t * 6
      angle = piano.saved && !still ? t * 1.4 : 0
    } else if (piano.since) y += 0.3 + (now - piano.since) / 1000 * 0.6
    print(ctx, PIANO, x, Y(y), Math.min(s * 1.05, (WIDE / rooms) * k * 0.4), angle)
  }

  // A trail in the thrower's colour tells everybody who it was.
  const size = shaft(rooms) * s
  for (const known of sky.known.values()) {
    const { flight } = known, spot = sky.at(known, now)
    if (!spot.up) continue
    const thrower = view.people.findIndex(({ id }) => id === flight.from), r = KINDS[flight.kind].r * size
    if (thrower >= 0 && flight.kind !== 'cat' && flight.kind !== 'balloon') {
      ctx.fillStyle = INKS[thrower]!
      for (let n = 1; n < 9; n++) {
        const was = sky.at(known, now - n * 34)
        if (!was.up) break
        ctx.beginPath()
        ctx.arc(X(was.x), Y(was.y), r * (0.62 - n * 0.06), 0, 7)
        ctx.fill()
      }
    }
    const walking = flight.kind === 'cat', lift = walking && !spot.vy ? Math.abs(Math.sin(now / 90)) * 0.12 : 0
    junk(ctx, flight, X(spot.x), Y(spot.y + (walking ? KINDS.cat.r * size / s * 0.95 + lift : 0)), r, walking || flight.kind === 'balloon' ? 0 : flight.spin * (now - flight.legs[0]!.at) / 1000, now)
  }
}
/** Where a room is on a street this size, for the words the page puts over it */
export function place(w: number, h: number, seat: number, rooms: number) {
  const s = h / (HIGH + DEEP), k = Math.min(w / WIDE, s * 1.35)
  return { x: (w - k * WIDE) / 2 + middle(seat, rooms) * k, wide: shaft(rooms) * k, lane: WIDE / rooms * k, ground: HIGH * s }
}
