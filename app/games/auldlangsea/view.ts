import { GROUPS, groupIsles, HEIGHT, ISLES, LANES, WIDTH } from './chart'
import type { Battle, Sail, Water } from './engine'
import { look } from './room'

const INK = '#151a2e', PAPER = '#fdfaf0', SEA = '#14508c', SHOAL = '#1f66a8', FOAM = '#79b8ea'
const SAND = '#eec88c', LEAF = '#2f8f52', WOOD = '#8a4b25'

export interface Scene {
  width: number
  height: number
  ratio: number
  /** An upright screen turns the chart on its side */
  upright: boolean
  time: number
  still: boolean
  waters: Water[]
  battles: Battle[]
  current: number
  /** When the fleets left, in the same clock as `time` */
  sailed: number
  sails: Sail[]
  me: number
  names: boolean
  party: boolean
}

/** Where an island lies, from 0 to 1. */
export const spot = (isle: number, upright: boolean): [number, number] => {
  const x = ISLES[isle]!.x / WIDTH, y = ISLES[isle]!.y / HEIGHT
  return upright ? [y, x] : [x, y]
}

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453
  return x - Math.floor(x)
}

export function drawSea(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { width, height, ratio, upright, still, waters } = scene
  const time = still ? 0 : scene.time
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.fillStyle = SEA
  ctx.fillRect(0, 0, width, height)
  // One island's size follows the room between the islands.
  const size = Math.min(width / (upright ? 4 : 5), height / (upright ? 5 : 4)) / 128
  const at = (isle: number) => {
    const [x, y] = spot(isle, upright)
    return [x * width, y * height] as const
  }

  // Little waves
  ctx.strokeStyle = SHOAL
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let i = 0; i < 70; i++) {
    const x = (hash(i) * (width + 60) + time * (0.004 + hash(i + 90) * 0.005)) % (width + 60) - 30
    const y = hash(i + 200) * height + Math.sin(time / 900 + i) * 2, w = 7 + hash(i + 50) * 7
    ctx.moveTo(x - w, y)
    ctx.quadraticCurveTo(x - w / 2, y - 5, x, y)
    ctx.quadraticCurveTo(x + w / 2, y - 5, x + w, y)
  }
  ctx.stroke()

  // Every group shares a coloured ring of shallow water.
  GROUPS.forEach(({ ink }, group) => {
    for (const isle of groupIsles(group)) {
      const [x, y] = at(isle)
      ctx.fillStyle = SHOAL
      blob(ctx, x, y + 3 * size, 47 * size, isle + 40)
      ctx.fill()
      ctx.strokeStyle = ink
      ctx.lineWidth = 2.5 * size
      ctx.setLineDash([2 * size, 7 * size])
      ctx.stroke()
      ctx.setLineDash([])
    }
  })

  ctx.strokeStyle = FOAM
  ctx.lineWidth = Math.max(2, 3 * size)
  ctx.setLineDash([9 * size, 9 * size])
  ctx.beginPath()
  for (const [a, b] of LANES) {
    const [x1, y1] = at(a), [x2, y2] = at(b), d = Math.hypot(x2 - x1, y2 - y1), gap = 48 * size / d
    ctx.moveTo(x1 + (x2 - x1) * gap, y1 + (y2 - y1) * gap)
    ctx.lineTo(x2 - (x2 - x1) * gap, y2 - (y2 - y1) * gap)
  }
  ctx.stroke()
  ctx.setLineDash([])

  ISLES.forEach((isle, i) => {
    const [x, y] = at(i), { owner } = waters[i]!
    ctx.fillStyle = INK
    blob(ctx, x, y + 6 * size, 34 * size, i)
    ctx.fill()
    ctx.fillStyle = SAND
    blob(ctx, x, y, 34 * size, i)
    ctx.fill()
    ctx.fillStyle = LEAF
    blob(ctx, x - 2 * size, y - 4 * size, 22 * size, i + 20)
    ctx.fill()
    palm(ctx, x - 15 * size, y - 4 * size, size, still ? 0 : Math.sin(time / 1300 + i) * 0.05)
    if (isle.lagoon) pearl(ctx, x + 27 * size, y - 17 * size, 8 * size)
    if (owner < 0) mermaid(ctx, x + 10 * size, y - 6 * size, size, still ? 0 : Math.sin(time / 600 + i * 2))
    else flag(ctx, x + 6 * size, y + 2 * size, size, look(owner).ink, still ? 0 : Math.sin(time / 330 + i))
  })
  if (scene.names) {
    ctx.font = `700 ${Math.max(13, 16 * size)}px "Sofia Sans Condensed", sans-serif`
    ctx.textAlign = 'center'
    ctx.lineWidth = 4
    ctx.strokeStyle = SEA
    ctx.fillStyle = PAPER
    ISLES.forEach(({ name }, i) => {
      const [x, y] = at(i), low = y + Math.max(35, 60 * size)
      ctx.strokeText(name, x, low)
      ctx.fillText(name, x, low)
    })
  }

  // Orders on this phone that nobody else sees yet
  for (const { from, to, ships } of scene.sails) {
    const [x1, y1] = at(from), [x2, y2] = at(to), d = Math.hypot(x2 - x1, y2 - y1), gap = 44 * size / d
    const end = [x2 - (x2 - x1) * gap, y2 - (y2 - y1) * gap] as const, angle = Math.atan2(y2 - y1, x2 - x1)
    ctx.strokeStyle = ctx.fillStyle = waters[to]!.owner === scene.me ? PAPER : '#ffcf21'
    ctx.lineWidth = 5 * size + 1
    ctx.beginPath()
    ctx.moveTo(x1 + (x2 - x1) * gap, y1 + (y2 - y1) * gap)
    ctx.lineTo(...end)
    ctx.stroke()
    ctx.beginPath()
    for (const turn of [0, 2.5, -2.5]) ctx.lineTo(end[0] + Math.cos(angle + turn) * 14 * size, end[1] + Math.sin(angle + turn) * 14 * size)
    ctx.fill()
    ship(ctx, (x1 + x2) / 2, (y1 + y2) / 2, size * 0.9, look(scene.me).ink, ships)
  }

  // Raiders on their way
  const gone = still ? 1 : Math.min(1, Math.max(0, (scene.time - scene.sailed) / 1600)), eased = 1 - (1 - gone) ** 3
  scene.battles.forEach((battle, i) => {
    if (i < scene.current || (i === scene.current && battle.result?.quiet)) return
    const [x2, y2] = at(battle.isle)
    if (i === scene.current) {
      ctx.strokeStyle = '#ffcf21'
      ctx.lineWidth = 5 * size
      ctx.beginPath()
      ctx.arc(x2, y2, (50 + (still ? 0 : Math.sin(time / 180) * 4)) * size, 0, 7)
      ctx.stroke()
    }
    for (const side of battle.sides.slice(1)) {
      if (side.state !== 'in') continue
      for (const { isle, ships } of side.from) {
        const [x1, y1] = at(isle), way = 0.15 + eased * (i === scene.current ? 0.5 : 0.38)
        // Keep to one side, for fleets that meet halfway.
        const d = Math.hypot(x2 - x1, y2 - y1), aside = 17 * size / d
        ship(ctx, x1 + (x2 - x1) * way - (y2 - y1) * aside, y1 + (y2 - y1) * way + (x2 - x1) * aside + (still ? 0 : Math.sin(time / 400 + isle) * 2), size, look(side.who).ink, ships, x2 < x1)
      }
    }
  })

  if (scene.party) fireworks(ctx, width, height, time, still)
}

/** Slow rockets, drawn from the clock alone. */
export function fireworks(ctx: CanvasRenderingContext2D, width: number, height: number, time: number, still: boolean) {
  const inks = ['#ffcf21', '#e8412f', PAPER, '#ff9ccb', '#63d3f0', '#4fc06a']
  for (let lane = 0; lane < 7; lane++) {
    const clock = time / 1900 + lane * 0.37, shot = Math.floor(clock) + lane * 57, age = still ? 0.5 : clock % 1
    const x = (0.08 + hash(shot) * 0.84) * width, top = (0.1 + hash(shot + 9) * 0.45) * height, reach = Math.min(width, height) * (0.12 + hash(shot + 4) * 0.12)
    ctx.fillStyle = inks[shot % inks.length]!
    if (age < 0.25) {
      ctx.beginPath()
      ctx.arc(x, height + (top - height) * (age / 0.25), 3, 0, 7)
      ctx.fill()
      continue
    }
    const burst = (age - 0.25) / 0.75, spread = 1 - (1 - burst) ** 3
    for (let ring = 1; ring <= 2; ring++) for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + ring * 0.22
      ctx.beginPath()
      ctx.arc(x + Math.cos(a) * reach * spread * ring / 2, top + Math.sin(a) * reach * spread * ring / 2 + burst * burst * 26, Math.max(0, (1 - burst) * 6), 0, 7)
      ctx.fill()
    }
  }
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  const points = Array.from({ length: 9 }, (_, i) => {
    const a = i / 9 * Math.PI * 2, q = r * (0.86 + hash(seed * 13 + i) * 0.3)
    return [x + Math.cos(a) * q * 1.12, y + Math.sin(a) * q * 0.86] as const
  })
  const middle = (i: number) => {
    const [a, b] = [points[i % 9]!, points[(i + 1) % 9]!]
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const
  }
  ctx.beginPath()
  ctx.moveTo(...middle(8))
  points.forEach((point, i) => ctx.quadraticCurveTo(...point, ...middle(i)))
  ctx.closePath()
}

function palm(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, sway: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.rotate(sway)
  ctx.strokeStyle = WOOD
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(0, 4)
  ctx.quadraticCurveTo(-3, -10, 3, -22)
  ctx.stroke()
  ctx.strokeStyle = '#1c6b3a'
  ctx.lineWidth = 5
  ctx.beginPath()
  for (const [dx, dy] of [[-13, -20], [-9, -31], [4, -35], [15, -29], [17, -18]] as const) {
    ctx.moveTo(3, -23)
    ctx.quadraticCurveTo(3 + (dx - 3) * 0.6, dy - 4, dx, dy)
  }
  ctx.stroke()
  ctx.restore()
}

function flag(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ink: string, wave: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(0, 2)
  ctx.lineTo(0, -38)
  ctx.stroke()
  ctx.fillStyle = ink
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(0, -38)
  ctx.quadraticCurveTo(12, -42 + wave * 3, 28, -37 + wave)
  ctx.lineTo(23, -29)
  ctx.lineTo(28, -20 + wave)
  ctx.quadraticCurveTo(12, -24 + wave * 3, 0, -20)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function pearl(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.arc(x, y + r * 0.3, r * 1.2, 0, 7)
  ctx.fill()
  ctx.fillStyle = PAPER
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.fill()
  ctx.fillStyle = '#ff9ccb'
  ctx.beginPath()
  ctx.arc(x + r * 0.3, y + r * 0.3, r * 0.35, 0, 7)
  ctx.fill()
}

function mermaid(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, wave: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  // Tail
  ctx.lineWidth = 2.5
  ctx.strokeStyle = INK
  ctx.fillStyle = '#25b0a3'
  ctx.beginPath()
  ctx.moveTo(-6, -8)
  ctx.quadraticCurveTo(-9, 10, 8, 11)
  ctx.quadraticCurveTo(17, 11, 19, 3 + wave * 2)
  ctx.lineTo(30, -5 + wave * 3)
  ctx.lineTo(26, 6 + wave * 2)
  ctx.lineTo(32, 13 + wave * 3)
  ctx.quadraticCurveTo(22, 14, 18, 14)
  ctx.quadraticCurveTo(-1, 22, -12, 6)
  ctx.quadraticCurveTo(-14, -2, -12, -8)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Hair, body and face
  ctx.fillStyle = '#e8412f'
  ctx.beginPath()
  ctx.ellipse(-10, -20, 11, 15, 0.1, 0, 7)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#f4b98c'
  ctx.beginPath()
  ctx.roundRect(-14, -16, 10, 12, 4)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-7, -25, 7.5, 0, 7)
  ctx.fill()
  ctx.fillStyle = '#25b0a3'
  ctx.fillRect(-14, -11, 10, 4)
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.arc(-5, -26, 1.5, 0, 7)
  ctx.arc(-9.5, -26, 1.5, 0, 7)
  ctx.fill()
  ctx.restore()
}

function ship(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ink: string, count: number, left = false) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size * 1.15, size * 1.15)
  ctx.save()
  if (left) ctx.scale(-1, 1)
  ctx.strokeStyle = INK
  ctx.lineWidth = 2.5
  ctx.fillStyle = WOOD
  ctx.beginPath()
  ctx.moveTo(-20, 4)
  ctx.lineTo(22, 4)
  ctx.quadraticCurveTo(18, 17, 10, 17)
  ctx.lineTo(-12, 17)
  ctx.quadraticCurveTo(-19, 14, -20, 4)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 4)
  ctx.lineTo(0, -26)
  ctx.stroke()
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.moveTo(-15, -22)
  ctx.lineTo(13, -22)
  ctx.quadraticCurveTo(22, -11, 13, 0)
  ctx.lineTo(-15, 0)
  ctx.quadraticCurveTo(-6, -11, -15, -22)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
  ctx.font = '400 15px "Dela Gothic One", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.5
  ctx.strokeStyle = PAPER
  ctx.strokeText(String(count), 2, -10)
  ctx.fillStyle = INK
  ctx.fillText(String(count), 2, -10)
  ctx.restore()
  ctx.textBaseline = 'alphabetic'
}
