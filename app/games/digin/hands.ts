import { facing, far } from './math'

const KEYS: Record<string, [x: number, y: number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
/** How far a thumb moves for full speed, in pixels, and how little doesn't count */
export const STICK = 52
const LEAST = 11

/** A thumb on the glass: where it came down, and how far it is from there. */
export interface Stick { id: number; x: number; y: number; dx: number; dy: number }
/** What keys, mouse and thumbs want: a way to walk and a way to look, each 1 to 64, or 0 for none. */
export class Hands {
  private readonly down = new Set<string>()
  /** The mouse, in pixels of the canvas */
  mouse?: { x: number; y: number }
  left?: Stick
  right?: Stick

  key(code: string, on: boolean) {
    if (!KEYS[code]) return false
    if (on) this.down.add(code)
    else this.down.delete(code)
    return true
  }
  /** Nothing is held any more, for when the window loses sight of the keys. */
  drop() {
    this.down.clear()
    this.left = this.right = undefined
  }
  press(side: 'left' | 'right', id: number, x: number, y: number) {
    this[side] ??= { id, x, y, dx: 0, dy: 0 }
  }
  /** Is it one of the thumbs? */
  slide(id: number, x: number, y: number) {
    const stick = this.of(id)
    if (!stick) return false
    stick.dx = x - stick.x
    stick.dy = y - stick.y
    const long = far(stick.dx, stick.dy)
    // The middle comes along with a thumb that goes too far.
    if (long > STICK * 1.25) {
      const much = 1 - STICK * 1.25 / long
      stick.x += stick.dx * much
      stick.y += stick.dy * much
      stick.dx = x - stick.x
      stick.dy = y - stick.y
    }
    return true
  }
  release(id: number) {
    if (this.left?.id === id) this.left = undefined
    else if (this.right?.id === id) this.right = undefined
    else return false
    return true
  }
  private of = (id: number) => this.left?.id === id ? this.left : this.right?.id === id ? this.right : undefined

  walk() {
    let x = 0, y = 0
    for (const code of this.down) {
      x += Math.sign(KEYS[code]![0])
      y += Math.sign(KEYS[code]![1])
    }
    if (x || y) return facing(Math.sign(x), Math.sign(y)) + 1
    return this.left && far(this.left.dx, this.left.dy) > LEAST ? facing(this.left.dx, this.left.dy) + 1 : 0
  }
  /** From the middle of your body on the screen. 0 lets the guns choose. */
  aim(from: { x: number; y: number }) {
    if (this.right) return far(this.right.dx, this.right.dy) > LEAST ? facing(this.right.dx, this.right.dy) + 1 : 0
    if (!this.mouse || far(this.mouse.x - from.x, this.mouse.y - from.y) < 8) return 0
    return facing(this.mouse.x - from.x, this.mouse.y - from.y) + 1
  }
}
