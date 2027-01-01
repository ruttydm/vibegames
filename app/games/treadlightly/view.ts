import { GRAB, H, SWELL, W, type Desert, type Tinker } from './engine'

/** The two coats: teal on the left, red on the right */
export const COATS = ['#0f7f8a', '#d92b1e']
const INK = '#151a2e', PAPER = '#fdfaf0', SAND = '#f3d9a0', DUNE = '#e6c482', ROCK = '#8a7f9c', ROCK_TOP = '#a79db8', FUR = '#5a3a66', FUR_LIGHT = '#75507f', NOSE = '#ff8fc0', COPPER = '#c8622a', SHINE = '#f0a060', CURLER = '#7fd8be'
/** Smaller than this many CSS pixels per unit and you can't see your feet, so the view follows you instead. */
const LEAST = 0.23

interface Mark { x: number; y: number; born: number; life: number; size: number; kind: 'ring' | 'dust' | 'words'; ink: string; text?: string }

export class SandView {
  private readonly ctx: CanvasRenderingContext2D
  private marks: Mark[] = []
  private camX = NaN
  private camY = NaN
  private stepped = [0, 0]
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  /** `me` is the tinker to follow, or -1 to show everything. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly desert: Desert, private readonly names: string[], private readonly me: number) {
    this.ctx = canvas.getContext('2d')!
  }

  ring(x: number, y: number, size: number, now: number, ink = INK) {
    this.marks.push({ x, y, born: now, life: 650, size, kind: 'ring', ink })
  }
  dust(x: number, y: number, now: number) {
    if (this.calm) return
    for (let i = 0; i < 12; i++) this.marks.push({ x: x + Math.cos(i * 0.524) * 130, y: y + Math.sin(i * 0.524) * 80, born: now, life: 500 + i % 3 * 120, size: 34 + i % 4 * 10, kind: 'dust', ink: i % 2 ? DUNE : PAPER })
  }
  words(text: string, x: number, y: number, ink: string, now: number) {
    this.marks.push({ x, y: y - 130, born: now, life: 1300, size: 84, kind: 'words', ink, text })
  }

  /** `part` runs from 0 to 1 until the next tick. */
  draw(now: number, part: number) {
    const { canvas, ctx, desert } = this, { tinkers, lady } = desert
    const ratio = Math.min(2, devicePixelRatio), wide = Math.round(canvas.clientWidth * ratio), high = Math.round(canvas.clientHeight * ratio)
    if (!wide || !high) return
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high })
    const scale = Math.max(this.me < 0 ? 0 : LEAST * ratio, Math.min(wide / W, high / H))
    const at = ({ fromX, fromY, x, y }: { fromX: number; fromY: number; x: number; y: number }): [number, number] => [fromX + (x - fromX) * part, fromY + (y - fromY) * part]
    const focus = this.me < 0 ? [W / 2, H / 2] : at(tinkers[this.me]!)
    const place = (to: number, size: number, room: number) => {
      const spare = room - size * scale
      return spare >= 0 ? spare / 2 : Math.min(0, Math.max(spare, room / 2 - to * scale))
    }
    const x = place(focus[0]!, W, wide), y = place(focus[1]!, H, high), jump = Number.isNaN(this.camX)
    this.camX = jump ? x : this.camX + (x - this.camX) * 0.16
    this.camY = jump ? y : this.camY + (y - this.camY) * 0.16

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = DUNE
    ctx.fillRect(0, 0, wide, high)
    ctx.setTransform(scale, 0, 0, scale, this.camX, this.camY)
    ctx.lineCap = ctx.lineJoin = 'round'
    this.ground()
    const [lx, ly] = at(lady)
    if (lady.phase !== 'up') this.mound(lx, ly, now, part)
    this.rocks()
    for (const pot of desert.pots) this.pot(pot.x, pot.y, 1)
    this.footsteps(now)
    this.marked(now, 'ring')
    if (lady.phase === 'up') this.landlady(lady.x, lady.y, now)
    // Whoever stands lower on the screen is in front.
    for (const team of tinkers[0].y > tinkers[1].y ? [1, 0] : [0, 1]) {
      const tinker = tinkers[team]!
      if (!tinker.away) this.tinker(...at(tinker), tinker, team, now)
      else if (lady.phase === 'up') this.flung(tinker, team, lady.left)
    }
    for (const pot of desert.flying) {
      const k = Math.max(0, pot.left - part), px = pot.x + (pot.toX - pot.x) * (part / pot.left), py = pot.y + (pot.toY - pot.y) * (part / pot.left)
      this.blob(pot.toX, pot.toY, 30, 14, '#151a2e44')
      this.pot(px, py - k * (12 - Math.min(12, k)) * 6, 1.15, this.calm ? 0 : now / 60)
    }
    this.marked(now, 'dust')
    this.marked(now, 'words')
    this.marks = this.marks.filter(({ born, life }) => now - born < life)
    if (this.me >= 0 && (W * scale > wide * 1.02 || H * scale > high * 1.02)) this.pointers(wide, high, scale, ratio, lx, ly)
  }

  private blob(x: number, y: number, rx: number, ry: number, ink: string) {
    const { ctx } = this
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2)
    ctx.fill()
  }
  private line(points: number[], ink: string, width: number) {
    const { ctx } = this
    ctx.strokeStyle = ink
    ctx.lineWidth = width
    ctx.beginPath()
    for (let i = 0; i < points.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](points[i]!, points[i + 1]!)
    ctx.stroke()
  }

  private ground() {
    const { ctx } = this
    ctx.fillStyle = SAND
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = DUNE
    ctx.lineWidth = 12
    for (let i = 0; i < 34; i++) {
      const x = (i * 977) % (W - 300), y = 70 + (i * 613) % (H - 140)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 75, y - 44, x + 150, y)
      ctx.quadraticCurveTo(x + 225, y + 40, x + 300, y)
      ctx.stroke()
    }
  }

  private rocks() {
    const { ctx, desert } = this
    desert.rocks.forEach(({ x, y, r }, i) => {
      this.blob(x, y + 22, r + 4, r + 2, INK)
      this.blob(x, y, r, r, ROCK)
      this.blob(x, y - 12, r - 22, r - 26, ROCK_TOP)
      if (i > 1) {
        this.line([x - r * 0.4, y - r * 0.1, x - r * 0.1, y + r * 0.1, x + r * 0.05, y + r * 0.45], ROCK, 9)
        return
      }
      // A tinker's home: a striped awning over a counter for the pots
      const ink = COATS[i]!
      ctx.fillStyle = INK
      ctx.fillRect(x - 96, y - 138, 192, 88)
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = k % 2 ? PAPER : ink
        ctx.beginPath()
        ctx.moveTo(x - 110 + k * 36.7, y - 168)
        ctx.lineTo(x - 73.3 + k * 36.7, y - 168)
        ctx.lineTo(x - 73.3 + k * 36.7, y - 108)
        ctx.arc(x - 91.6 + k * 36.7, y - 108, 18.3, 0, Math.PI)
        ctx.fill()
      }
      for (let k = 0; k < Math.min(5, Math.ceil(desert.tinkers[i]!.score / 6)); k++) this.pot(x - 72 + k * 36, y - 58, 0.6)
    })
  }

  private pot(x: number, y: number, size: number, turn = 0) {
    const { ctx } = this
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(turn)
    ctx.scale(size, size)
    ctx.strokeStyle = INK
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(0, -20, 26, Math.PI, 0)
    ctx.stroke()
    this.blob(0, 8, 36, 32, INK)
    this.blob(0, 3, 32, 28, COPPER)
    this.blob(0, -17, 29, 10, INK)
    this.blob(-14, 2, 6, 11, SHINE)
    ctx.restore()
  }

  /** The sand over her: a hump with a wake while she prowls, and the circle she'll grab when she stops. */
  private mound(x: number, y: number, now: number, part: number) {
    const { ctx, desert: { lady } } = this
    if (lady.phase === 'swell') {
      const k = 1 - Math.max(0, lady.left - part) / SWELL, shake = this.calm ? 0 : Math.sin(now / 22) * 9 * k
      this.blob(x, y, GRAB, GRAB, '#d92b1e55')
      ctx.strokeStyle = COATS[1]!
      ctx.lineWidth = 12
      ctx.setLineDash([42, 30])
      ctx.beginPath()
      ctx.arc(x, y, GRAB, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      this.blob(x + shake, y + 14, 90 + 80 * k, 60 + 70 * k, INK)
      this.blob(x + shake, y, 88 + 80 * k, 58 + 70 * k, DUNE)
      this.line([x - 50, y - 20, x - 10, y + 12, x + 34, y - 16], INK, 9)
      return
    }
    const keen = lady.heard > 8, dx = x - lady.toX, dy = y - lady.toY, long = Math.hypot(dx, dy) || 1
    for (let i = 4; i > 0; i--) this.blob(x + dx / long * i * 62, y + dy / long * i * 62, 62 - i * 9, 40 - i * 6, '#c79f5c88')
    const bob = this.calm ? 0 : Math.sin(now / (keen ? 90 : 260)) * 5
    this.blob(x, y + 14, 96, 62, INK)
    this.blob(x, y + bob, 94, 62, DUNE)
    this.blob(x - 16, y - 16 + bob, 54, 28, SAND)
    // Two curlers stick out; they stand up when she hears something.
    for (const side of [-1, 1]) this.curler(x + side * 30, y - (keen ? 62 : 46) + bob, 0.7)
  }
  private curler(x: number, y: number, size: number) {
    const { ctx } = this
    ctx.fillStyle = INK
    ctx.fillRect(x - 24 * size, y - 20 * size, 48 * size, 46 * size)
    ctx.fillStyle = CURLER
    ctx.fillRect(x - 18 * size, y - 15 * size, 36 * size, 34 * size)
    this.line([x - 16 * size, y + 2 * size, x + 16 * size, y + 2 * size], INK, 5 * size)
  }

  /** All of her: no eyes to speak of, a lot of nose, and she was doing her hair. */
  private landlady(x: number, y: number, now: number) {
    const { desert: { lady } } = this, up = Math.min(1, (26 - lady.left + 1) / 4, lady.left / 5), top = y - 210 * up, wag = this.calm ? 0 : Math.sin(now / 70) * 10
    this.blob(x, y + 40, 226, 96, INK)
    this.blob(x, y + 26, 216, 88, '#c79f5c')
    const { ctx } = this
    ctx.save()
    ctx.beginPath()
    ctx.rect(x - 320, y - 620, 640, 660)
    ctx.ellipse(x, y + 36, 200, 72, 0, 0, Math.PI * 2)
    ctx.clip()
    this.blob(x, top + 120, 172, 236, INK)
    this.blob(x, top + 112, 160, 226, FUR)
    this.blob(x, top + 150, 104, 150, FUR_LIGHT)
    for (const k of [-2, -1, 0, 1, 2]) this.curler(x + k * 56, top - 96 + Math.abs(k) * 24, 1.15)
    for (const side of [-1, 1]) {
      this.line([x + side * 74, top - 6, x + side * 40, top + 4], INK, 11)
      // Shovels for hands
      this.blob(x + side * (178 + wag * side), y - 24, 66, 50, INK)
      this.blob(x + side * (178 + wag * side), y - 32, 58, 42, NOSE)
      for (const k of [-1, 0, 1]) this.line([x + side * 178 + k * 30 + wag, y - 62, x + side * 178 + k * 36 + wag, y - 92], PAPER, 15)
    }
    this.blob(x, top + 40, 64, 50, INK)
    this.blob(x, top + 34, 56, 42, NOSE)
    this.blob(x - 20, top + 36, 9, 12, INK)
    this.blob(x + 20, top + 36, 9, 12, INK)
    this.blob(x, top + 120, 58, 34, INK)
    ctx.fillStyle = PAPER
    ctx.fillRect(x - 24, top + 88, 22, 30)
    ctx.fillRect(x + 2, top + 88, 22, 30)
    ctx.restore()
  }

  private tinker(x: number, y: number, tinker: Tinker, team: number, now: number) {
    const { ctx } = this, { dir, run, pots, face } = tinker, moving = dir > 0
    const beat = this.calm || !moving ? 0 : Math.sin(now / (run ? 55 : 130)), left = face >= 6 ? -1 : 1, hop = Math.abs(beat) * (run ? 14 : 7)
    this.blob(x, y + 40, 46, 16, '#151a2e55')
    this.blob(x - 18, y + 36 - Math.max(0, beat) * 16, 15, 10, INK)
    this.blob(x + 18, y + 36 + Math.min(0, beat) * 16, 15, 10, INK)
    ctx.save()
    ctx.translate(x, y - hop)
    if (moving && run) ctx.rotate(left * 0.16)
    for (let i = 0; i < pots; i++) this.pot(-left * (34 + Math.sin(i + now / 90) * (moving && !this.calm ? 4 : 0)), 2 - i * 32, 0.72)
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.moveTo(-46, 36)
    ctx.quadraticCurveTo(-42, -40, 0, -44)
    ctx.quadraticCurveTo(42, -40, 46, 36)
    ctx.fill()
    ctx.fillStyle = COATS[team]!
    ctx.beginPath()
    ctx.moveTo(-38, 29)
    ctx.quadraticCurveTo(-34, -32, 0, -36)
    ctx.quadraticCurveTo(34, -32, 38, 29)
    ctx.fill()
    this.line([0, -14, 0, 20], PAPER, 6)
    this.blob(0, -50, 30, 28, INK)
    this.blob(0, -50, 24, 22, '#f2c196')
    this.blob(left * 6 - 8, -46, 4, 6, INK)
    this.blob(left * 6 + 9, -46, 4, 6, INK)
    // A bowler with a daisy
    this.blob(0, -64, 44, 12, INK)
    this.blob(0, -74, 28, 24, INK)
    this.line([-24, -68, 24, -68], COATS[team]!, 8)
    this.line([left * 14, -80, left * 24, -108], INK, 4)
    this.blob(left * 24, -110, 11, 11, PAPER)
    this.blob(left * 24, -110, 5, 5, '#ffcf21')
    ctx.restore()
    if (this.desert.tick < 70) this.label(this.me === team ? 'You' : this.names[team]!, x, y + 116, 62, COATS[team]!)
  }
  /** Someone she spat out, on the way home */
  private flung(tinker: Tinker, team: number, left: number) {
    const { ctx } = this, k = 1 - left / 26, x = tinker.x + ((team ? W - 220 : 220) - tinker.x) * k, y = tinker.y + (H / 2 - tinker.y) * k - Math.sin(k * Math.PI) * 420
    ctx.save()
    ctx.translate(x, y)
    if (!this.calm) ctx.rotate(k * 14)
    this.tinker(0, 0, { ...tinker, dir: 0, pots: 0 }, team, 0)
    ctx.restore()
  }

  private label(text: string, x: number, y: number, size: number, ink: string) {
    const { ctx } = this
    ctx.font = `700 ${size}px "Sofia Sans Condensed", sans-serif`
    ctx.textAlign = 'center'
    ctx.strokeStyle = PAPER
    ctx.lineWidth = size / 4
    ctx.strokeText(text, x, y)
    ctx.fillStyle = ink
    ctx.fillText(text, x, y)
  }

  /** Every footstep on the sand draws the sound it makes: a big ring is a loud one. */
  private footsteps(now: number) {
    this.desert.tinkers.forEach((tinker, team) => {
      if (!tinker.noise || now - this.stepped[team]! < (tinker.run ? 190 : 380)) return
      this.stepped[team] = now
      this.ring(tinker.x, tinker.y + 36, 40 + tinker.noise * 2.1, now, COATS[team]!)
    })
  }
  private marked(now: number, kind: Mark['kind']) {
    const { ctx } = this
    for (const mark of this.marks) {
      if (mark.kind !== kind) continue
      const k = (now - mark.born) / mark.life
      if (k >= 1) continue
      ctx.globalAlpha = kind === 'words' ? Math.min(1, 3 - k * 3) : 1 - k
      if (kind === 'ring') {
        ctx.strokeStyle = mark.ink
        ctx.lineWidth = 9
        ctx.beginPath()
        ctx.ellipse(mark.x, mark.y, mark.size * (0.3 + k * 0.7), mark.size * (0.3 + k * 0.7) * 0.7, 0, 0, Math.PI * 2)
        ctx.stroke()
      } else if (kind === 'dust') this.blob(mark.x, mark.y - k * 90, mark.size * (1 - k * 0.5), mark.size * (1 - k * 0.5), mark.ink)
      else this.label(mark.text!, mark.x, mark.y - k * 70, mark.size, mark.ink)
      ctx.globalAlpha = 1
    }
  }

  /** On a small screen: where home is and where she is, when you can't see them. */
  private pointers(wide: number, high: number, scale: number, ratio: number, lx: number, ly: number) {
    const { ctx } = this
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const rock = this.desert.rocks[this.me]!, edge = 30 * ratio
    for (const [x, y, ink] of [[rock.x, rock.y, COATS[this.me]!], [lx, ly, FUR]] as const) {
      const px = x * scale + this.camX, py = y * scale + this.camY
      if (px > 0 && px < wide && py > 0 && py < high) continue
      const ex = Math.min(wide - edge, Math.max(edge, px)), ey = Math.min(high - edge, Math.max(edge, py)), turn = Math.atan2(py - ey, px - ex)
      ctx.save()
      ctx.translate(ex, ey)
      this.blob(0, 0, 21 * ratio, 21 * ratio, INK)
      this.blob(0, 0, 18 * ratio, 18 * ratio, ink)
      ctx.save()
      ctx.rotate(turn)
      this.line([-2 * ratio, -7 * ratio, 6 * ratio, 0, -2 * ratio, 7 * ratio], PAPER, 4 * ratio)
      ctx.restore()
      if (ink === FUR) this.blob(-6 * ratio, 0, 4 * ratio, 4 * ratio, NOSE)
      ctx.restore()
    }
  }
}
