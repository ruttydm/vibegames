/** Drawing in whole pixels only: no smooth edges anywhere. Everything here works on a small canvas that is shown a few times larger. */
export type Ctx = CanvasRenderingContext2D
export const INK = '#1a1326', PAPER = '#fff6e0'

export function rect(c: Ctx, x: number, y: number, wide: number, high: number, ink: string) {
  c.fillStyle = ink
  c.fillRect(Math.round(x), Math.round(y), Math.round(wide), Math.round(high))
}
export const dot = (c: Ctx, x: number, y: number, ink: string) => rect(c, x, y, 1, 1, ink)
export function line(c: Ctx, x1: number, y1: number, x2: number, y2: number, ink: string, thick = 1) {
  c.fillStyle = ink
  const steps = Math.max(1, Math.abs(Math.round(x2) - Math.round(x1)), Math.abs(Math.round(y2) - Math.round(y1)))
  for (let i = 0; i <= steps; i++) c.fillRect(Math.round(x1 + (x2 - x1) * i / steps), Math.round(y1 + (y2 - y1) * i / steps), thick, thick)
}
/** A filled round shape */
export function blob(c: Ctx, x: number, y: number, rx: number, ry: number, ink: string) {
  c.fillStyle = ink
  for (let dy = -Math.ceil(ry); dy < Math.ceil(ry); dy++) {
    const at = (dy + 0.5) / ry, half = Math.round(rx * Math.sqrt(Math.max(0, 1 - at * at)))
    if (half) c.fillRect(Math.round(x) - half, Math.round(y) + dy, half * 2, 1)
  }
}
export function poly(c: Ctx, dots: readonly number[], ink: string) {
  c.fillStyle = ink
  let top = Infinity, low = -Infinity
  for (let i = 1; i < dots.length; i += 2) [top, low] = [Math.min(top, dots[i]!), Math.max(low, dots[i]!)]
  for (let y = Math.floor(top); y < low; y++) {
    const at = y + 0.5, cuts: number[] = []
    for (let i = 0; i < dots.length; i += 2) {
      const x1 = dots[i]!, y1 = dots[i + 1]!, x2 = dots[(i + 2) % dots.length]!, y2 = dots[(i + 3) % dots.length]!
      if (y1 <= at !== y2 <= at) cuts.push(x1 + (at - y1) / (y2 - y1) * (x2 - x1))
    }
    cuts.sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) c.fillRect(Math.round(cuts[i]!), y, Math.max(1, Math.round(cuts[i + 1]!) - Math.round(cuts[i]!)), 1)
  }
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** Is this pixel on, when `part` of them are? Gives the woven look between two inks. */
export const woven = (x: number, y: number, part: number) => BAYER[(y & 3) * 4 + (x & 3)]! < part * 16
export function weave(c: Ctx, x: number, y: number, wide: number, high: number, ink: string, part = 0.5) {
  c.fillStyle = ink
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) if (woven(Math.round(x) + i, Math.round(y) + j, part)) c.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1)
}

/** The same small number for the same place, every time. */
export const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

export function sheet(wide: number, high: number) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
  canvas.width = Math.max(1, wide)
  canvas.height = Math.max(1, high)
  c.imageSmoothingEnabled = false
  return { canvas, c }
}

/** A drawing that is made once. `x` and `y` are where its feet are. */
export interface Picture { canvas: HTMLCanvasElement; x: number; y: number; white?: HTMLCanvasElement; snow?: HTMLCanvasElement }
const shelf = new Map<string, Picture>()
/** Draws it the first time, with a dark line around it unless `bare`. `left` and `up` say how much room it needs around its feet. */
export function picture(key: string, [left, up, right, down]: readonly [number, number, number, number], draw: (c: Ctx) => void, bare = false): Picture {
  let made = shelf.get(key)
  if (made) return made
  const first = sheet(left + right + 2, up + down + 2)
  first.c.translate(left + 1, up + 1)
  draw(first.c)
  if (bare) made = { canvas: first.canvas, x: left + 1, y: up + 1 }
  else {
    const dark = tint(first.canvas, INK), { canvas, c } = sheet(first.canvas.width, first.canvas.height)
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) c.drawImage(dark, dx, dy)
    c.drawImage(first.canvas, 0, 0)
    made = { canvas, x: left + 1, y: up + 1 }
  }
  // Old weather and old damage are not coming back.
  if (shelf.size > 900) shelf.clear()
  shelf.set(key, made)
  return made
}
function tint(from: HTMLCanvasElement, ink: string) {
  const { canvas, c } = sheet(from.width, from.height)
  c.drawImage(from, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = ink
  c.fillRect(0, 0, from.width, from.height)
  return canvas
}
/** Puts a picture with its feet on this spot. It looks to the right, or to the left when `way` is -1. */
export function put(c: Ctx, { canvas, x: ox, y: oy }: Picture, x: number, y: number, way = 1) {
  if (way > 0) return c.drawImage(canvas, Math.round(x) - ox, Math.round(y) - oy)
  c.save()
  c.translate(Math.round(x), 0)
  c.scale(-1, 1)
  c.drawImage(canvas, -ox, Math.round(y) - oy)
  c.restore()
}
/** The same picture all white, for the moment something hits it. */
export function flash(made: Picture): Picture {
  return { canvas: made.white ??= tint(made.canvas, '#ffffff'), x: made.x, y: made.y }
}

/** The same picture after a night of snow: white on everything that has sky above it. */
export function snowy(made: Picture): Picture {
  if (!made.snow) {
    const { width, height } = made.canvas, { canvas, c } = sheet(width, height)
    c.drawImage(made.canvas, 0, 0)
    const { data } = c.getImageData(0, 0, width, height), full = (x: number, y: number) => y >= 0 && y < height && data[(y * width + x) * 4 + 3]! > 0
    for (let x = 1; x < width - 1; x++) for (let y = 1, done = 0; y < height - 3 && done < 3; y++) {
      if (!full(x, y) || full(x, y - 1)) continue
      done++
      // Only where there is room for it to lie: not on a wire, and not on a wall.
      if (!full(x, y + 2) || !full(x - 1, y + 1) || !full(x + 1, y + 1)) continue
      rect(c, x, y, 1, 2 + Math.round(hash(x + y)), '#ffffff')
      if (hash(x * 3 + y) < 0.4) dot(c, x, y + 3, '#cfdff0')
    }
    made.snow = canvas
  }
  return { canvas: made.snow, x: made.x, y: made.y }
}

/** Small figures for what a hit did, three wide and five high */
const SHAPES = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]]
export function figures(value: number, ink: string): Picture {
  const text = String(value)
  return picture(`n${text}${ink}`, [0, 0, text.length * 4, 5], (c) => {
    for (let i = 0; i < text.length; i++) SHAPES[Number(text[i])]!.forEach((row, y) => {
      for (let x = 0; x < 3; x++) if (row & 4 >> x) dot(c, i * 4 + x, y, ink)
    })
  })
}
