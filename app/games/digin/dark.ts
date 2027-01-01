import { sheet, woven, type Ctx } from '../overthetop/pixels'

/** Discs are made in steps of this many pixels, and always lie on the four pixels of the weave. */
const STEP = 8
const discs = new Map<string, HTMLCanvasElement>()
/** A round patch that fades in five hard steps, woven into each other. `soft` is how much of it is not quite light yet. */
function disc(r: number, ink: [number, number, number], most: number, soft: number) {
  const key = `${r}|${ink}|${most}|${soft}`
  let made = discs.get(key)
  if (made) return made
  const { canvas, c } = sheet(r * 2, r * 2), img = c.createImageData(r * 2, r * 2), { data } = img
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const ex = x - r + 0.5, ey = y - r + 0.5, v = 1 - Math.sqrt(ex * ex + ey * ey) / r
    if (v <= 0) continue
    const want = Math.min(1, v / soft) * 4, base = Math.floor(want), step = (base + (woven(x, y, want - base) ? 1 : 0)) / 4, i = (y * r * 2 + x) * 4
    data[i] = ink[0]
    data[i + 1] = ink[1]
    data[i + 2] = ink[2]
    data[i + 3] = 255 * most * step
  }
  c.putImageData(img, 0, 0)
  if (discs.size > 160) discs.clear()
  discs.set(key, made = canvas)
  return made
}

/** Night or fog over the picture, with holes of light in it. Costs a handful of pictures a frame, however many lights there are. */
export class Dark {
  private sheet = sheet(1, 1)
  private ox = 0
  private oy = 0
  /** Starts a new night over a picture of this size, whose corner is at (ox, oy) in the world */
  begin(wide: number, high: number, ox: number, oy: number, ink: string, much: number) {
    const { canvas, c } = this.sheet
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high })
    this.ox = ox
    this.oy = oy
    c.globalCompositeOperation = 'copy'
    c.globalAlpha = much
    c.fillStyle = ink
    c.fillRect(0, 0, wide, high)
    c.globalAlpha = 1
    c.globalCompositeOperation = 'destination-out'
  }
  light(x: number, y: number, r: number, much = 1, soft = 0.5) {
    const size = Math.max(STEP, Math.round(r / STEP) * STEP), left = Math.round((x - size) / 4) * 4 - this.ox, top = Math.round((y - size) / 4) * 4 - this.oy, { canvas, c } = this.sheet
    if (left > canvas.width || top > canvas.height || left + size * 2 < 0 || top + size * 2 < 0) return
    c.drawImage(disc(size, [0, 0, 0], much, soft), left, top)
  }
  draw(c: Ctx) {
    c.drawImage(this.sheet.canvas, this.ox, this.oy)
  }
}
/** A warm or cold glow on top of what is there */
export function glow(c: Ctx, x: number, y: number, r: number, ink: [number, number, number], much: number) {
  const size = Math.max(STEP, Math.round(r / STEP) * STEP)
  c.drawImage(disc(size, ink, much, 1), Math.round((x - size) / 4) * 4, Math.round((y - size) / 4) * 4)
}
