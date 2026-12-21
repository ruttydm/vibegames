import { brain, evolveBrain, validBrain, type Brain } from './neural'
export const parts = [
  ['Mouth', '#72f0bc', 'Collect algae', 1.2],
  ['Flagellum', '#68c5ff', 'Drive forward', 1.8],
  ['Spike', '#ff8079', 'Attack nearby rivals', 2],
  ['Battery', '#ffc767', 'Store extra energy', 0.8],
  ['Armor', '#be9cff', 'Absorb damage', 2.4],
  ['Eye', '#e5fbff', 'Sense farther', 0.9],
  ['Chloroplast', '#b4f277', 'Harvest sunlight', 1.3],
  ['Venom', '#e08cff', 'Poison on contact', 2.2],
  ['Jet', '#45ebe7', 'Burst away from danger', 2.4],
  ['Brood', '#ffa4ce', 'Divide sooner', 1.4],
  ['Stomach', '#ffac6a', 'Improve digestion', 1],
  ['Gland', '#949aff', 'Signal and share with kin', 1.1]
] as const
export type Gene = { type: number; x: number; y: number; size: number }
export type DNA = { name: string; hue: number; cells: Gene[]; brain: Brain }
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const pick = (length: number, r: () => number) => Math.floor(r() * length)
export function template(i = 0): DNA {
  const [name, hue, types] = (
    [
      ['Aurelia', 167, [0, 5, 6, 1, 6]],
      ['Vesper', 12, [2, 2, 5, 1, 1, 8, 7]],
      ['Luma', 84, [6, 6, 0, 3, 1, 9]],
      ['Nacre', 277, [0, 4, 10, 1, 11, 6]],
      ['Cirrus', 199, [0, 5, 8, 1, 1, 11]]
    ] as const
  )[i]!
  return {
    name,
    hue,
    cells: types.map((type, j) => {
      const a = (j * Math.PI * 2) / types.length
      return { type, x: Math.round(17 * Math.cos(a)), y: Math.round(17 * Math.sin(a)), size: 6 }
    }),
    brain: brain(i === 1)
  }
}
export function validDNA(d: DNA) {
  return (
    !!d &&
    typeof d.name === 'string' &&
    d.name.trim().length > 0 &&
    d.name.length <= 28 &&
    Number.isFinite(d.hue) &&
    d.hue >= 0 &&
    d.hue < 360 &&
    Array.isArray(d.cells) &&
    d.cells.length <= 18 &&
    d.cells.length > 0 &&
    d.cells.every(
      (p) =>
        p &&
        Number.isInteger(p.type) &&
        p.type >= 0 &&
        p.type < parts.length &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        Math.hypot(p.x, p.y) <= 49 &&
        Number.isFinite(p.size) &&
        p.size >= 3 &&
        p.size <= 10
    ) &&
    validBrain(d.brain)
  )
}
export function mutate(parent: DNA, r: () => number) {
  const d = structuredClone(parent)
  d.hue = (d.hue + 342 + 36 * r()) % 360
  const i = pick(d.cells.length, r),
    p = d.cells[i]!
  const roll = r()
  if (roll < 0.16 && d.cells.length < 18) {
    const a = r() * Math.PI * 2
    d.cells.push({ type: pick(parts.length, r), x: Math.cos(a) * 25, y: Math.sin(a) * 25, size: 5 })
  } else if (roll < 0.26 && d.cells.length > 1) d.cells.splice(i, 1)
  else if (roll < 0.47) p.type = pick(parts.length, r)
  else if (roll < 0.7) {
    const a = Math.atan2(p.y, p.x) + r() - 0.5,
      len = clamp(Math.hypot(p.x, p.y) + r() * 8 - 4, 9, 47)
    p.x = Math.cos(a) * len
    p.y = Math.sin(a) * len
    p.size = clamp(p.size + r() * 3 - 1.5, 3, 10)
  }
  evolveBrain(d.brain, r)
  return d
}
export function traits(d: DNA) {
  const a = Array<number>(parts.length).fill(0)
  let mass = 6,
    reach = 10
  for (const p of d.cells) {
    const scale = p.size / 6
    a[p.type]! += scale
    mass += parts[p.type]![3] * scale * scale
    reach = Math.max(reach, Math.hypot(p.x, p.y) + p.size)
  }
  const [
    mouth = 0,
    fin = 0,
    spike = 0,
    battery = 0,
    armor = 0,
    eye = 0,
    leaf = 0,
    venom = 0,
    jet = 0,
    brood = 0,
    gut = 0,
    gland = 0
  ] = a
  return {
    mouth,
    fin,
    spike,
    armor,
    leaf,
    venom,
    jet,
    gland,
    mass,
    reach,
    mouths: d.cells.filter((p) => p.type === 0),
    spikes: d.cells.filter((p) => p.type === 2),
    max: 145 + 40 * battery + mass,
    threshold: Math.max(85, 125 + mass - 15 * brood),
    speed: clamp(((1.5 + fin * 2.7) * 14) / mass, 0.5, 9),
    vision: Math.min(300, 88 + eye * 66),
    digest: Math.min(1, 0.65 + 0.12 * gut),
    cost: 0.065 + mass * 0.008 + d.brain.wires.length * 0.00055
  }
}
export function differences(a: DNA, b: DNA) {
  const changes: string[] = []
  const count = (d: DNA, i: number) => d.cells.filter((c) => c.type === i).length
  parts.forEach(([name], i) => {
    const delta = count(b, i) - count(a, i)
    if (delta) changes.push((delta > 0 ? '+' : '') + delta + ' ' + name)
  })
  if (!changes.length && JSON.stringify(a.cells) !== JSON.stringify(b.cells)) changes.push('Cell geometry')
  if (JSON.stringify(a.brain) !== JSON.stringify(b.brain)) changes.push('Neural wiring')
  return changes.join(' · ') || 'Founder'
}
