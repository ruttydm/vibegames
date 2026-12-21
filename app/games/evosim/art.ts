import { parts, type DNA } from './genome'
import { W, H, C, R, habitats, center, type State } from './engine'
export type Context = CanvasRenderingContext2D
export function surface(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export function oval(c: Context, x: number, y: number, r: number, color: string, h = r, a = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, r, h, a, 0, Math.PI * 2)
  c.fill()
}
export function line(c: Context, color: string, width: number, ...p: number[]) {
  c.beginPath()
  c.strokeStyle = color
  c.lineCap = 'round'
  c.lineWidth = width
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!)
  c.stroke()
}
export function ring(c: Context, x: number, y: number, r: number, color: string, w = 1) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.stroke()
}
export function organism(c: Context, d: DNA, time: number, selected = -1) {
  const tint = 'hsl(' + d.hue + ' 86% 69%)'
  c.save()
  const pulse = Math.sin(time) * 0.6
  // A smooth radial envelope follows the cell layout, including asymmetric designs.
  const envelope: number[] = []
  for (let j = 0; j < 48; j++) {
    const a = (j * Math.PI) / 24
    let r = 15
    for (const p of d.cells) {
      const dot = Math.cos(a) * p.x + Math.sin(a) * p.y
      r = Math.max(r, dot + p.size + 3)
    }
    envelope.push(r + pulse + Math.sin(3 * a + time) * 0.8)
  }
  c.beginPath()
  envelope.forEach((r, j) => c.lineTo(Math.cos((j * Math.PI) / 24) * r, Math.sin((j * Math.PI) / 24) * r))
  c.closePath()
  c.fillStyle = 'hsl(' + d.hue + ' 75% 48% / .28)'
  c.fill()
  c.lineWidth = 3
  c.strokeStyle = 'hsl(' + d.hue + ' 76% 70% / .38)'
  c.stroke()
  c.strokeStyle = tint
  c.lineWidth = 0.8
  c.stroke()
  for (const p of d.cells) {
    line(c, '#031d3080', 4, 0, 0, p.x, p.y)
    line(c, tint, 1.3, 0, 0, p.x, p.y)
  }
  for (let j = 0; j < d.cells.length; j++) {
    const { x, y, type, size: r } = d.cells[j]!,
      color = parts[type]![1],
      angle = Math.atan2(y, x)
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    if (type === 1 || type === 8) {
      c.beginPath()
      c.moveTo(0, 0)
      for (let k = 1; k <= 26; k++) c.lineTo(k, (Math.sin(time * 1.7 + k * 0.26) * k) / 4)
      c.strokeStyle = color
      c.lineWidth = 1.6
      c.stroke()
    }
    if (type === 2 || type === 7) {
      c.beginPath()
      c.moveTo(0, -r)
      c.lineTo(r * 2.7, 0)
      c.lineTo(0, r)
      c.fillStyle = color
      c.fill()
    }
    oval(c, 0, 0, r + 1.1, '#03172cd9')
    oval(c, 0, 0, r, color, type === 4 ? r * 0.7 : r)
    oval(c, 0, 0, r * 0.67, '#09243373')
    if (type === 0 || type === 5)
      oval(
        c,
        type === 5 ? 1 : 0,
        0,
        r * 0.55,
        '#021422',
        type === 0 ? r * (0.25 + 0.12 * Math.sin(time)) : r * 0.55
      )
    if (type === 6) for (let k = -1; k <= 1; k++) line(c, '#4e962b', 1.2, -2, k * 2, 2, k * 2)
    oval(c, -r * 0.32, -r * 0.36, r * 0.29, '#ffffffcd', r * 0.17, -0.6)
    if (j === selected) ring(c, 0, 0, r + 3, 'white', 1)
    c.restore()
  }
  oval(c, 0, 0, 11 + pulse, '#042034')
  ring(c, 0, 0, 10 + pulse, tint, 1.6)
  oval(c, 0, 0, 7 + pulse, tint)
  oval(c, -2, 0, 4, '#10203899')
  oval(c, -3, -3, 2, '#ffffffbd')
  for (let j = 0; j < 9; j++)
    oval(c, Math.sin(j * 23 + time * 0.1) * 12, Math.cos(j * 11) * 11, 0.68, '#ffffffab')
  c.restore()
}
export function ocean(s: State) {
  const c = surface(W, H),
    zones = surface(C, R)
  let seed = s.seed
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  s.land.forEach((p, i) => {
    zones.fillStyle = habitats[p.zone]![1]
    zones.fillRect(i % C, Math.floor(i / C), 1, 1)
  })
  c.drawImage(zones.canvas, 0, 0, W, H)
  c.fillStyle = '#020c20a6'
  c.fillRect(0, 0, W, H)
  for (let i = 0; i < 320; i++) {
    const x = random() * W,
      y = random() * H,
      r = 40 + random() * 260
    const glow = c.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, i % 3 ? '#1e899227' : '#01082250')
    glow.addColorStop(1, '#00172700')
    c.fillStyle = glow
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  for (let j = 0; j < 13000; j++)
    oval(c, random() * W, random() * H, random() ** 3 * 1.6 + 0.2, j % 2 ? '#76c5cc42' : '#050f244d')
  for (let i = 0; i < 42; i++) {
    const x = random() * W,
      y = random() * H
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + random() * 120, y)
    c.lineTo(x - 180, y + 570)
    c.lineTo(x - 290, y + 570)
    const beam = c.createLinearGradient(0, y, 0, y + 570)
    beam.addColorStop(0, '#83ecff0e')
    beam.addColorStop(1, '#47ebff00')
    c.fillStyle = beam
    c.fill()
  }
  s.land.forEach((p, i) => {
    if (random() > (p.zone === 1 || p.zone === 3 ? 0.12 : 0.036)) return
    const { x, y } = center(i)
    for (let j = 0; j < 6; j++) {
      const off = random() * 100 - 50,
        l = 20 + random() * 88
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + off, y - l * 0.4, x - off * 0.42, y - l * 0.6, x + off, y - l)
      c.strokeStyle = p.zone === 3 ? '#e787a345' : p.zone === 5 ? '#ff7b5f38' : '#4ba79c32'
      c.lineWidth = 1 + random() * 4
      c.stroke()
      oval(c, x + off, y - l, 4, '#8bd6d02e', 9, off * 0.03)
    }
  })
  return c.canvas
}
