import type { Battle } from './battle'
import { FULL, type Floor } from './engine'

/** Blue, red, yellow, green, violet, teal, orange, pink */
export const INKS = ['#4a9dff', '#f0402f', '#ffd12b', '#5fc93a', '#a978ff', '#27d3c3', '#ff8c26', '#ff86c3']
const FLOOR = '#0c0f1a', WALL = '#39415f', EDGE = '#56608a'
const SHADES = 5

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const pack = ([r, g, b]: number[]) => (255 << 24 | b! << 16 | g! << 8 | r!) >>> 0
const ground = rgb(FLOOR)
const shades = Uint32Array.from(INKS.flatMap(ink => Array.from({ length: SHADES }, (_, i) => {
  const k = 0.42 + 0.58 * i / (SHADES - 1)
  return pack(rgb(ink).map((v, c) => Math.round(ground[c]! + (v - ground[c]!) * k)))
})))

/** The bare map: dark floor, slate walls with a lit upper edge. */
export function plate({ w, h, open }: Floor) {
  const pixels = new Uint32Array(w * h)
  const [floor, wall, edge] = [FLOOR, WALL, EDGE].map(c => pack(rgb(c)))
  for (let i = 0; i < pixels.length; i++) pixels[i] = open[i] ? floor! : i >= w && open[i - w] ? edge! : wall!
  return pixels
}

export function stamp(canvas: HTMLCanvasElement, floor: Floor) {
  canvas.width = floor.w
  canvas.height = floor.h
  const image = new ImageData(floor.w, floor.h)
  new Uint32Array(image.data.buffer).set(plate(floor))
  canvas.getContext('2d')?.putImageData(image, 0, 0)
}

export class BattleView {
  private ctx: CanvasRenderingContext2D
  private sheet = document.createElement('canvas')
  private sheetCtx = this.sheet.getContext('2d')!
  private bare: Uint32Array
  private image: ImageData
  private pixels: Uint32Array

  constructor(private canvas: HTMLCanvasElement, private battle: Battle) {
    this.ctx = canvas.getContext('2d')!
    const { w, h } = battle
    this.sheet.width = w
    this.sheet.height = h
    this.bare = plate(battle.floor)
    this.image = this.sheetCtx.createImageData(w, h)
    this.pixels = new Uint32Array(this.image.data.buffer)
  }

  draw(me: number, target: { x: number; y: number } | null) {
    const { canvas, ctx, battle, pixels } = this
    const width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2))
    const height = Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    pixels.set(this.bare)
    const { army, w, fx, fy, health, team } = battle
    for (let f = 0; f < army; f++) {
      pixels[fy[f]! * w + fx[f]!] = shades[team[f]! * SHADES + Math.floor(health[f]! * SHADES / FULL)]!
    }
    this.sheetCtx.putImageData(this.image, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(this.sheet, 0, 0, width, height)

    const k = width / w, unit = Math.max(1, width / 900)
    if (target) {
      ctx.strokeStyle = '#fdfaf0'
      ctx.lineWidth = 2 * unit
      ctx.setLineDash([5 * unit, 5 * unit])
      ctx.beginPath()
      ctx.arc((target.x + 0.5) * k, (target.y + 0.5) * k, 8 * unit, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
    }
    battle.cursors.forEach((c, t) => {
      if (!c.active) return
      const mine = t === me, r = (mine ? 13 : 8) * unit
      ctx.save()
      ctx.translate((c.x + 0.5) * k, (c.y + 0.5) * k)
      for (const [ink, line] of [['#0c0f1a', mine ? 9 : 6], [mine ? '#ffffff' : INKS[t]!, mine ? 4 : 3]] as const) {
        ctx.strokeStyle = ink
        ctx.lineWidth = line * unit
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.fillStyle = INKS[t]!
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    })
  }
}
