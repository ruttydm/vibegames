/** The world map as the screen knows it: shapes with a number and a place, and no names. The names stay on the server until the answer is out. */
export interface Shape {
  /** 0 a country, 1 a territory that belongs to one, 2 disputed: hatched, and never the answer */
  kind: 0 | 1 | 2
  /** A point well inside its biggest part */
  lon: number
  lat: number
  /** How many degrees its biggest part spans */
  size: number
  /** Flat array of lon, lat per ring, one list of rings per part */
  parts: Float32Array[][]
  /** For every ring of every part: how wide and how high each point is in the projection */
  flat: Float32Array[][]
  box: [west: number, south: number, east: number, north: number]
  /** Neighbours over land, by number */
  near: number[]
  /** One of five pale inks, and no neighbour has the same */
  tint: number
}
export interface World { shapes: Shape[]; lakes: Float32Array[]; lakesFlat: Float32Array[] }
interface File { arcs: string[]; shapes: [Shape['kind'], number, number, number, number[][][]][]; lakes: string[]; /** Neighbours whose border doesn't show */ meet: [number, number][] }

/** Steps between points, two at a time (as in Google's polylines) */
export function decode(text: string, unit: number) {
  const out: number[] = [], at = [0, 0]
  for (let i = 0, axis = 0; i < text.length; axis ^= 1) {
    let step = 0, shift = 0, bits
    do {
      bits = text.charCodeAt(i++) - 63
      step |= (bits & 31) << shift
      shift += 5
    } while (bits >= 32)
    at[axis]! += step & 1 ? ~(step >> 1) : step >> 1
    out.push(at[axis]! / unit)
  }
  return out
}

// ---- The Equal Earth projection: every country has its true size. What is in the middle of the screen stands straight up.
const RAD = Math.PI / 180, A = [1.340264, -0.081106, 0.000893, 0.003796], M = Math.sqrt(3) / 2
const bend = (lat: number) => Math.asin(M * Math.sin(lat * RAD))
/** How wide one degree from west to east is at this height */
export function wide(lat: number) {
  const t = bend(lat), t2 = t * t, t6 = t2 * t2 * t2
  return 2 * Math.sqrt(3) * Math.cos(t) / (3 * (9 * A[3]! * t6 * t2 + 7 * A[2]! * t6 + 3 * A[1]! * t2 + A[0]!))
}
/** How far from the equator this height is, in the same unit */
export function high(lat: number) {
  const t = bend(lat), t2 = t * t, t6 = t2 * t2 * t2
  return t * (A[3]! * t6 * t2 + A[2]! * t6 + A[1]! * t2 + A[0]!) / RAD
}
/** The other way round: from a height on the map to a latitude */
export function latitude(y: number) {
  let low = -89.9, top = 89.9
  for (let i = 0; i < 40; i++) {
    const middle = (low + top) / 2
    if (high(middle) < y) low = middle
    else top = middle
  }
  return (low + top) / 2
}
/** How much to stretch the map from north to south, so that shapes around this height look right */
export const upright = (lat: number) => {
  const slope = (high(lat + 0.5) - high(lat - 0.5))
  return wide(lat) / Math.cos(lat * RAD) / slope
}
function flatten(ring: Float32Array) {
  const flat = new Float32Array(ring.length)
  for (let i = 0; i < ring.length; i += 2) {
    flat[i] = wide(ring[i + 1]!)
    flat[i + 1] = high(ring[i + 1]!)
  }
  return flat
}

export function unfold(file: File): World {
  const arcs = file.arcs.map(text => decode(text, 1000)), owners = new Map<number, number[]>()
  const shapes = file.shapes.map(([kind, lon, lat, size, drawn], number): Shape => {
    const box: Shape['box'] = [999, 999, -999, -999]
    const parts = drawn.map(part => part.map((loop) => {
      const points: number[] = []
      for (const i of loop) {
        const id = i < 0 ? ~i : i, arc = arcs[id]!
        owners.set(id, [...owners.get(id) ?? [], number])
        // The last point of an arc is the first one of the next.
        if (i < 0) for (let k = arc.length - 2; k > 0; k -= 2) points.push(arc[k]!, arc[k + 1]!)
        else for (let k = 0; k < arc.length - 2; k += 2) points.push(arc[k]!, arc[k + 1]!)
      }
      for (let k = 0; k < points.length; k += 2) {
        box[0] = Math.min(box[0], points[k]!)
        box[1] = Math.min(box[1], points[k + 1]!)
        box[2] = Math.max(box[2], points[k]!)
        box[3] = Math.max(box[3], points[k + 1]!)
      }
      return Float32Array.from(points)
    }))
    return { kind, lon, lat, size, parts, flat: parts.map(part => part.map(flatten)), box, near: [], tint: 0 }
  })
  for (const [a, b] of [...owners.values(), ...file.meet]) {
    if (b === undefined || a === b) continue
    if (!shapes[a!]!.near.includes(b)) shapes[a!]!.near.push(b)
    if (!shapes[b]!.near.includes(a!)) shapes[b]!.near.push(a!)
  }
  // The big ones choose first, and everybody takes the ink that is used least around them.
  const used = [0, 0, 0, 0, 0], done = new Set<Shape>()
  for (const shape of [...shapes].sort((a, b) => b.near.length - a.near.length || b.size - a.size)) {
    const around = shape.near.map(i => shapes[i]!).filter(other => done.has(other)).map(({ tint }) => tint)
    const free = used.map((_, i) => i).filter(i => !around.includes(i))
    shape.tint = (free.length ? free : [0]).sort((a, b) => used[a]! - used[b]!)[0]!
    used[shape.tint]!++
    done.add(shape)
  }
  const lakes = file.lakes.map(text => Float32Array.from(decode(text, 1000)))
  return { shapes, lakes, lakesFlat: lakes.map(flatten) }
}

let loading: Promise<World> | undefined
/** Every screen needs it once. */
export const loadWorld = () => loading ??= fetch('/games/whereonearth/world.json').then(answer => answer.json()).then(unfold).catch((problem) => {
  loading = undefined
  throw problem
})

/** Only the parts that make its form: without islands far away */
export function form(shape: Shape) {
  const spans = shape.parts.map(([outer]) => {
    let w = 999, s = 999, e = -999, n = -999
    for (let i = 0; i < outer!.length; i += 2) {
      w = Math.min(w, outer![i]!)
      e = Math.max(e, outer![i]!)
      s = Math.min(s, outer![i + 1]!)
      n = Math.max(n, outer![i + 1]!)
    }
    return [w, s, e, n] as const
  })
  const main = spans[0]!, reach = shape.size * 0.3, squeeze = Math.cos(shape.lat * RAD)
  return shape.parts.filter((_, i) => {
    const [w, s, e, n] = spans[i]!
    return i === 0 || (Math.max(main[0] - e, w - main[2], 0) * squeeze < reach && Math.max(main[1] - n, s - main[3], 0) < reach)
  })
}
/** The form as a path in a square of 100 by 100, drawn as it looks from straight above */
export function silhouette(shape: Shape, side = 100, scale?: number) {
  const parts = form(shape), lon = shape.lon, mid = [999, 999, -999, -999], lat = (shape.box[1] + shape.box[3]) / 2 * RAD
  const place = (x: number, y: number) => {
    // Lambert's azimuthal projection around the middle of the country: true in size, and nearly true in form
    const l = (x - lon) * RAD, p = y * RAD, k = Math.sqrt(2 / (1 + Math.sin(lat) * Math.sin(p) + Math.cos(lat) * Math.cos(p) * Math.cos(l))) / RAD
    return [k * Math.cos(p) * Math.sin(l), -k * (Math.cos(lat) * Math.sin(p) - Math.sin(lat) * Math.cos(p) * Math.cos(l))] as const
  }
  const rings = parts.flatMap(part => part.map((ring) => {
    const out: (readonly [number, number])[] = []
    for (let i = 0; i < ring.length; i += 2) {
      const at = place(ring[i]!, ring[i + 1]!)
      mid[0] = Math.min(mid[0]!, at[0])
      mid[1] = Math.min(mid[1]!, at[1])
      mid[2] = Math.max(mid[2]!, at[0])
      mid[3] = Math.max(mid[3]!, at[1])
      out.push(at)
    }
    return out
  }))
  const w = mid[2]! - mid[0]!, h = mid[3]! - mid[1]!, k = scale ?? side / Math.max(w, h)
  const d = rings.map(ring => `M${ring.map(([x, y]) => `${((x - mid[0]! - w / 2) * k + side / 2).toFixed(2)} ${((y - mid[1]! - h / 2) * k + side / 2).toFixed(2)}`).join('L')}Z`).join('')
  return { d, /** How many degrees the longest side is */ span: Math.max(w, h), /** Pieces of the square that one degree takes */ scale: k }
}
