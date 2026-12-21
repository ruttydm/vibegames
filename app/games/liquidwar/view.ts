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
/** Black or white, whichever reads best on each colour. */
export const TEXTS = INKS.map((ink) => {
  const [r, g, b] = [1, 3, 5].map(i => (parseInt(ink.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#0c0f1a' : '#ffffff'
})
const SHADES = 7
const POINTER = 24

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const shades = Uint32Array.from(INKS.flatMap(ink => Array.from({ length: SHADES }, (_, i) => {
  const [r, g, b] = rgb(ink).map(v => Math.round(v * (0.4 + 0.6 * i / (SHADES - 1)))) as [number, number, number]
  return (255 << 24 | b << 16 | g << 8 | r) >>> 0
})))

/** The original red arrow in every team's colour. */
function arrows(image: HTMLImageElement, teams: number) {
  return INKS.slice(0, teams).map((ink) => {
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), { data } = pixels, team = rgb(ink)
    for (let i = 0; i < data.length; i += 4) {
      const most = Math.max(data[i]!, data[i + 1]!, data[i + 2]!), least = Math.min(data[i]!, data[i + 1]!, data[i + 2]!)
      // Its background is almost black, so only the arrow itself stays.
      data[i + 3] = (most - 40) * 6
      for (let c = 0; c < 3; c++) data[i + c] = 1.2 * (least + (most - least) * team[c]! / 255)
    }
    ctx.putImageData(pixels, 0, 0)
    return canvas
  })
}

export class BattleView {
  private ctx: CanvasRenderingContext2D
  private sheet = document.createElement('canvas')
  private sheetCtx = this.sheet.getContext('2d')!
  private image: ImageData
  private pixels: Uint32Array
  private arrows: HTMLCanvasElement[]
  private painted = -1

  constructor(private canvas: HTMLCanvasElement, private battle: Battle, private bare: Uint32Array, pointer: HTMLImageElement) {
    this.ctx = canvas.getContext('2d')!
    const { w, h } = battle
    this.sheet.width = w
    this.sheet.height = h
    this.image = this.sheetCtx.createImageData(w, h)
    this.pixels = new Uint32Array(this.image.data.buffer)
    this.arrows = arrows(pointer, battle.teams)
  }

  draw(me: number) {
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

    const size = POINTER * dpr
    battle.cursors.forEach((cursor, team) => {
      if (!cursor.active) return
      const x = cursor.x * width / battle.w, y = cursor.y * height / battle.h
      ctx.drawImage(this.arrows[team]!, x, y, size, size)
      if (team !== me) return
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 2 * dpr
      ctx.beginPath()
      ctx.arc(x + size / 2, y + size / 2, size / 2 + 4 * dpr, 0, Math.PI * 2)
      ctx.stroke()
    })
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
