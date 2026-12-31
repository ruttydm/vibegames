import type { Battle } from './battle'
import { FULL, MAX_TEAMS } from './engine'

const hsl = (hue: number, s = 0.75, l = 0.55) => '#' + [0, 8, 4].map((n) => {
  const k = (n + hue / 30) % 12
  return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
}).join('')

/** The original team colours: blue, red, green, yellow, purple and cyan, then evenly spread hues. */
export const INKS = [
  '#4287f5', '#f54242', '#42f560', '#f5d742', '#dc42f5', '#42f5e6',
  ...Array.from({ length: MAX_TEAMS - 6 }, (_, i) => hsl((i * 360 / (MAX_TEAMS - 6) + 15) % 360))
]
const SHADES = 7
const DARK = '#0c0f1a'

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const shades = Uint32Array.from(INKS.flatMap(ink => Array.from({ length: SHADES }, (_, i) => {
  const [r, g, b] = rgb(ink).map(v => Math.round(v * (0.4 + 0.6 * i / (SHADES - 1)))) as [number, number, number]
  return (255 << 24 | b << 16 | g << 8 | r) >>> 0
})))

export class BattleView {
  private ctx: CanvasRenderingContext2D
  private sheet = document.createElement('canvas')
  private sheetCtx = this.sheet.getContext('2d')!
  private image: ImageData
  private pixels: Uint32Array
  private painted = -1

  constructor(private canvas: HTMLCanvasElement, private battle: Battle, private bare: Uint32Array) {
    this.ctx = canvas.getContext('2d')!
    const { w, h } = battle
    this.sheet.width = w
    this.sheet.height = h
    this.image = this.sheetCtx.createImageData(w, h)
    this.pixels = new Uint32Array(this.image.data.buffer)
  }

  /** `target` is the spot a player tapped, until the cursor gets there. */
  draw(me: number, target?: { x: number; y: number }) {
    const { canvas, ctx, battle } = this
    const dpr = Math.min(devicePixelRatio, 2)
    const width = Math.round(canvas.clientWidth * dpr), height = Math.round(canvas.clientHeight * dpr)
    const resized = canvas.width !== width || canvas.height !== height
    if (!resized && this.painted === battle.clock) return
    if (resized) {
      canvas.width = width
      canvas.height = height
    }
    if (this.painted !== battle.clock) this.paint()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(this.sheet, 0, 0, width, height)

    const spot = (x: number, y: number) => [(x + 0.5) * width / battle.w, (y + 0.5) * height / battle.h] as const
    const ring = (x: number, y: number, radius: number, ink: string, line: number) => {
      ctx.strokeStyle = ink
      ctx.lineWidth = line * dpr
      ctx.beginPath()
      ctx.arc(x, y, radius * dpr, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (target) {
      const [x, y] = spot(target.x, target.y)
      ctx.setLineDash([5 * dpr, 4 * dpr])
      ring(x, y, 9, DARK, 5)
      ring(x, y, 9, '#ffffff', 2)
      ctx.setLineDash([])
    }
    // Your own cursor goes last, so nobody covers it.
    const order = battle.cursors.map((_, team) => team).filter(team => team !== me)
    for (const team of me < 0 ? order : [...order, me]) {
      const cursor = battle.cursors[team]!
      if (!cursor.active) continue
      const mine = team === me, radius = mine ? 13 : 7, [x, y] = spot(cursor.x, cursor.y)
      ring(x, y, radius, DARK, mine ? 8 : 6)
      ring(x, y, radius, mine ? '#ffffff' : INKS[team]!, 3)
      ctx.fillStyle = INKS[team]!
      ctx.beginPath()
      ctx.arc(x, y, radius * 0.55 * dpr, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  private paint() {
    const { battle, pixels } = this
    const { army, w, fx, fy, health, team } = battle
    pixels.set(this.bare)
    for (let f = 0; f < army; f++) {
      pixels[fy[f]! * w + fx[f]!] = shades[team[f]! * SHADES + Math.floor(health[f]! * (SHADES - 1) / (FULL - 1))]!
    }
    this.sheetCtx.putImageData(this.image, 0, 0)
    this.painted = battle.clock
  }
}
