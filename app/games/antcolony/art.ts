import { W, H, home, dist, type Colony, type Point } from './engine'
export type Ctx = CanvasRenderingContext2D
export function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')!
}
export function oval(c: Ctx, x: number, y: number, w: number, h: number, color: string, angle = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
  c.fill()
}
export function line(c: Ctx, color: string, width: number, ...coords: number[]) {
  c.beginPath()
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i]!, coords[i + 1]!)
  c.stroke()
}
function leaf(c: Ctx, x: number, y: number, size: number, angle: number, hue: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size / 24, size / 24)
  c.fillStyle = 'hsl(' + hue + ' 47% 31%)'
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(8, -16, 26, -9, 34, -1)
  c.bezierCurveTo(22, 9, 10, 14, 0, 0)
  c.fill()
  c.fillStyle = 'hsl(' + hue + ' 45% 45%)'
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(8, -16, 26, -9, 34, -1)
  c.fill()
  line(c, '#d1e88499', 1, 0, 0, 30, -1)
  for (let i = 7; i <= 20; i += 6) line(c, '#d1e88477', 0.8, i + 5, -6, i, 0, i + 5, 5)
  c.restore()
}
const palettes = [
  ['#957146', '#534129', 93],
  ['#715536', '#322e25', 125],
  ['#54714d', '#143736', 151],
  ['#d59d60', '#a25d36', 65],
  ['#aa7953', '#794437', 91],
  ['#728843', '#3e5630', 78],
  ['#635778', '#302e49', 186]
] as const
export function terrain(g: Colony) {
  const c = surface(W * 1.5, H * 1.5)
  c.scale(1.5, 1.5)
  let seed = g.seed
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const [soil, shade, hue] = palettes[g.biome]!
  const bg = c.createRadialGradient(home.x, home.y, 30, home.x, home.y, 1000)
  bg.addColorStop(0, soil)
  bg.addColorStop(1, shade)
  c.fillStyle = bg
  c.fillRect(0, 0, W, H)
  if (g.biome === 4) for (let y = 0; y < H; y += 120) line(c, '#4a1f1644', 6, 0, y, W, y)
  for (let i = 0; i < 14000; i++) {
    const x = rand() * W,
      y = rand() * H,
      r = rand() ** 3
    oval(c, x, y, 0.6 + r * 3, 0.6 + r * 2, rand() < 0.5 ? '#341b102e' : '#ffdfa72b', rand() * 6)
  }
  for (let i = 0; i < 600; i++) {
    const x = rand() * W,
      y = rand() * H
    if (dist(home, { x, y }) < 100 ** 2) continue
    if (i < 220) {
      const r = rand() * 10 + 3
      oval(c, x + 2, y + 4, r + 1, r * 0.77, '#25160e66')
      oval(c, x, y, r, r * 0.77, '#625442')
      oval(c, x - 1, y - 2, r * 0.93, r * 0.6, '#a19479')
      oval(c, x - r * 0.3, y - r * 0.4, r * 0.55, r * 0.19, '#cfbb94', -0.18)
    } else {
      const r = rand() * 14 + 5
      for (let j = 0; j < 5; j++)
        line(c, j % 2 ? '#49642d' : '#94ad45', 1.8, x, y, x + (rand() - 0.5) * r * 1.8, y - r * rand())
    }
  }
  for (let i = 0; i < 110; i++) {
    const x = rand() * W,
      y = rand() * H
    if (dist(home, { x, y }) < 140 ** 2 || g.food.slice(0, 7).some((f) => dist(f, { x, y }) < 65 ** 2))
      continue
    const size = 10 + rand() * 28
    oval(c, x + 5, y + 7, size * 1.3, size, '#19170c44')
    for (let j = 0; j < 6; j++)
      leaf(c, x, y, size * (0.6 + rand() * 0.55), j * 1.05 + rand() * 0.6, hue + rand() * 25)
    if (i % 4 === 0) {
      for (let j = 0; j < 8; j++)
        oval(c, x + Math.cos(j * 0.785) * 9, y + Math.sin(j * 0.785) * 9, 9, 4, '#fff6d8', j * 0.785)
      oval(c, x, y, 7, 7, '#ffc347')
    } else if (i % 5 === 0) {
      oval(c, x, y, 5, 12, '#ffecbb')
      oval(c, x, y - 10, 15, 10, '#c35130')
      for (let j = 0; j < 5; j++) oval(c, x - 10 + rand() * 18, y - 14 + rand() * 8, 2, 2, '#ffdfaf')
    }
  }
  for (const p of g.ponds) {
    const { x, y, r } = p
    for (const [k, col] of [
      [1.12, '#625439'],
      [1.07, '#b49961'],
      [1, '#70b3a5'],
      [0.94, '#37807f'],
      [0.78, '#2e656c']
    ] as const)
      oval(c, x, y, r * k, r * k, col)
    for (let j = 0; j < 22; j++) {
      const dx = (rand() - 0.5) * r * 1.25,
        dy = (rand() - 0.5) * r * 1.4
      line(c, '#b6f5ea77', 1.8, x + dx - 5, y + dy, x + dx + rand() * 13, y + dy)
    }
    for (let j = 0; j < 9; j++) leaf(c, x - r * 0.8, y + r * 0.55, 20, rand() * 6, hue)
  }
  return c.canvas
}
export function insect(
  c: Ctx,
  x: number,
  y: number,
  scale: number,
  angle: number,
  color: string,
  phase: number,
  queen = false
) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(scale, scale)
  for (const side of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      const stride = Math.sin(phase + j * 3) * side
      line(c, '#251918', 1, j * 2, 0, j * 4 + stride, side * 3.5, j * 5 + stride * 2, side * 6)
    }
    line(c, '#24151a', 0.8, 5, 0, 8, side * 3, 11, side * 2)
  }
  for (const [xx, r] of [
    [-5, queen ? 5 : 3.6],
    [0, 2.1],
    [4, 2.65]
  ] as const) {
    oval(c, xx, 0, r * 1.2, r, '#23141b')
    oval(c, xx, -0.45, r, r * 0.81, color)
    oval(c, xx - 0.5, -r * 0.48, r * 0.56, r * 0.18, '#ffdfb794')
  }
  c.restore()
}
export function foodArt(c: Ctx, p: Point, kind: number, size: number) {
  c.save()
  c.translate(p.x, p.y)
  c.scale(size, size)
  oval(c, 2, 6, 24, 16, '#24151155')
  if (kind === 1) {
    for (let i = 0; i < 3; i++)
      oval(
        c,
        (i - 1) * 9,
        Math.abs(i - 1) * -9 + 1,
        12,
        17,
        i === 0 ? '#b82e36' : i === 1 ? '#e3433e' : '#fc5744',
        (i - 1) * 0.45
      )
    for (let i = 0; i < 17; i++)
      oval(c, Math.cos(i * 9) * ((i % 3) * 5 + 3), -15 + i * 1.7, 1.2, 2, '#ffe49a', 0.4)
    for (let j = 0; j < 5; j++) leaf(c, 0, -18, 11, j * 1.3, 96)
  } else if (kind === 5 || kind === 3) {
    for (let j = 0; j < 5; j++) leaf(c, 0, 0, 20, j * 1.27, 85)
    if (kind === 3) for (let j = 0; j < 3; j++) insect(c, j * 8 - 9, 3, 0.76, 1.2, '#aed343', 0)
  } else if (kind === 2 || kind === 7)
    insect(c, 0, 0, 2.2, -0.55, kind === 2 ? '#795040' : '#a569d6', 0, true)
  else if (kind === 6) {
    oval(c, 0, 0, 19, 18, '#539fcd')
    oval(c, 0, -2, 16, 14, '#89e0ee')
    oval(c, -5, -7, 7, 3, '#f1ffff', -0.6)
  } else
    for (let j = 0; j < 12; j++)
      oval(
        c,
        Math.cos(j * 7) * 14,
        Math.sin(j * 8) * 11,
        8,
        kind === 0 ? 6 : 3,
        j % 2 ? '#edb75c' : '#ffe49a',
        j
      )
  c.restore()
}

export function predator(c: Ctx, p: Point, kind: number, t: number) {
  const a = Math.atan2(home.y - p.y, home.x - p.x)
  if (kind === 3) {
    insect(c, p.x, p.y, 1.9, a, '#dc352f', t)
    return
  }
  c.save()
  c.translate(p.x, p.y)
  c.rotate(a)
  const stride = Math.sin(t * 0.55)
  oval(c, 0, 5, 34, 19, '#21161366')
  if (kind === 4) {
    oval(c, -54, 5, 42, 18, '#564539', -0.3)
    oval(c, 0, 0, 49, 26, '#94826c')
    for (const s of [-1, 1]) {
      oval(c, 20 + s * stride * 7, s * 22, 14, 7, '#40352c')
      oval(c, -28 - s * stride * 7, s * 20, 13, 6, '#665143')
    }
    line(c, '#332823', 13, -22, -9, 24, 7)
    line(c, '#c7ae90', 5, -24, -17, 24, -1)
    oval(c, 40, 0, 23, 14, '#635248')
    oval(c, 59, 0, 29, 6, '#7c6756')
    oval(c, 85, 0, 6, 5, '#221b19')
    oval(c, 48, -7, 3, 3, '#201711')
  } else if (kind === 2) {
    for (let i = 0; i < 10; i++) {
      const x = 27 - i * 7,
        y = 5 * Math.sin(i + t / 5)
      line(c, '#ffa648', 2, x + stride * 3, y - 11, x, y, x - stride * 3, y + 11)
      oval(c, x, y, 6, 7, i ? '#78272a' : '#e55235')
    }
  } else {
    for (const s of [-1, 1])
      for (let i = 0; i < (kind === 0 ? 4 : 3); i++) {
        const x = (i - 1.5) * 13
        line(c, '#241822', 3, 0, 0, x, s * 19, x * 1.6 + stride * 5, s * 27)
      }
    oval(c, -7, 0, 19, 15, kind ? '#27485a' : '#362439')
    oval(c, 12, 0, 10, 10, '#201923')
    if (kind) line(c, '#81b5a2', 2, -24, 0, 5, 0)
    else line(c, '#fb583a', 4, -13, -5, -3, 5, -3, -5, -13, 5)
    for (const s of [-1, 1]) oval(c, 17, s * 4, 2, 2, '#ffb431')
  }
  c.restore()
}
