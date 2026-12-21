// Inputs, hidden units and outputs occupy consecutive ranges. Only forward
// edges are allowed, so a genome can be evaluated in one ordered pass.
export const inputs = [
  'Food bearing',
  'Food proximity',
  'Prey bearing',
  'Prey proximity',
  'Threat bearing',
  'Danger',
  'Energy',
  'Injury',
  'Light',
  'Heat',
  'Flow',
  'Kin',
  'Scent',
  'Memory',
  'Bias'
]
export const outputs = ['Turn', 'Swim', 'Bite', 'Flee', 'Divide', 'Signal', 'Share', 'Cloak', 'Attach']
export const N = inputs.length,
  M = outputs.length
export type Wire = [from: number, to: number, weight: number]
export interface Brain {
  hidden: number
  wires: Wire[]
}
export function brain(hunter: boolean): Brain {
  const w: Wire[] = [
    [0, N, hunter ? 0.35 : 3.5],
    [2, N, hunter ? 3.5 : 0],
    [4, N, -2],
    [10, N, -0.22],
    [12, N, 0.55],
    [13, N, 0.2],
    [14, N + 1, 0.9],
    [6, N + 1, -0.45],
    [5, N + 1, 1.3],
    [3, N + 2, 3],
    [5, N + 3, 2],
    [7, N + 3, 1],
    [6, N + 4, 2],
    [14, N + 4, -0.7],
    [1, N + 5, 2],
    [6, N + 6, 1],
    [11, N + 6, 1],
    [5, N + 7, 2],
    [11, N + 8, 1]
  ]
  return { hidden: 0, wires: w }
}
export function validBrain(b: Brain) {
  return (
    !!b &&
    Number.isInteger(b.hidden) &&
    b.hidden >= 0 &&
    b.hidden <= 12 &&
    Array.isArray(b.wires) &&
    b.wires.length <= 96 &&
    b.wires.every(
      (w) =>
        Array.isArray(w) &&
        w.length === 3 &&
        Number.isInteger(w[0]) &&
        Number.isInteger(w[1]) &&
        w[0] >= 0 &&
        w[0] < N + b.hidden &&
        w[1] >= N &&
        w[0] < w[1] &&
        w[1] < N + b.hidden + M &&
        Number.isFinite(w[2]) &&
        Math.abs(w[2]) <= 5
    )
  )
}
export function evolveBrain(b: Brain, r: () => number) {
  const wire = b.wires[Math.floor(r() * b.wires.length)]
  if (!wire) return
  const roll = r()
  if (roll < 0.08 && b.hidden < 12 && b.wires.length < 96) {
    // Insert before the destination, which may itself be a hidden unit.
    const at = Math.min(wire[1], N + b.hidden++)
    for (const w of b.wires) {
      if (w[0] >= at) w[0]++
      if (w[1] >= at) w[1]++
    }
    b.wires.push([wire[0], at, 1])
    wire[0] = at
  } else if (roll < 0.24 && b.wires.length < 96) {
    const to = N + Math.floor(r() * (M + b.hidden))
    b.wires.push([Math.floor(r() * Math.min(to, N + b.hidden)), to, r() * 2 - 1])
  } else if (roll < 0.28 && b.wires.length > 6) b.wires.splice(b.wires.indexOf(wire), 1)
  else wire[2] = Math.max(-5, Math.min(5, wire[2] + r() * 1.4 - 0.7))
}
export class Circuit {
  from: Uint8Array
  weight: Float32Array
  end: Uint8Array
  signal: Float32Array
  constructor(b: Brain) {
    const ordered = [...b.wires].sort((a, b) => a[1] - b[1])
    this.from = Uint8Array.from(ordered, (w) => w[0])
    this.weight = Float32Array.from(ordered, (w) => w[2])
    this.signal = new Float32Array(N + b.hidden + M)
    this.end = new Uint8Array(this.signal.length)
    let k = 0
    for (let i = N; i < this.end.length; i++) {
      while (ordered[k]?.[1] === i) k++
      this.end[i] = k
    }
  }
  evaluate() {
    let k = 0
    for (let i = N; i < this.signal.length; i++) {
      let sum = 0
      for (; k < this.end[i]!; k++) sum += this.signal[this.from[k]!]! * this.weight[k]!
      this.signal[i] = Math.tanh(sum)
    }
    return this.signal.length - M
  }
}
