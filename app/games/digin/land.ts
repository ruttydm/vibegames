import { clamp, COS, far, floor, SIN, TURNS } from './math'
import { CONCRETE, EARTHEN, FOUND, GRASS, H, HEDGE, M, MAPS, MUD, N, RIDE, ROCK, SAND, SEA, SHED, STONE, TREE, W, WRECK } from './rules'

export interface Grave { x: number; y: number; open: boolean; /** Ticks until the dynamite on it goes off, or 0 */ charge: number; /** What comes out meanwhile */ owed: number }
export const MIDDLE = 48
/** Where the sea ends by day on the Beach, and how high it comes */
export const EBB = 79, FLOOD = 60

/** Grows a place from a seed: the ground, what stands on it and where the graves are. */
export function grow(map: number, rnd: () => number) {
  const ground = new Uint8Array(N), thing = new Uint8Array(N), left = new Uint8Array(N), graves: Grave[] = []
  const { id, graves: count } = MAPS[map]!, any = (n: number) => floor(rnd() * n)
  const set = (x: number, y: number, what: number) => {
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return
    const i = y * W + x
    thing[i] = what
    left[i] = FOUND[what]!.left
  }
  const patch = (x: number, y: number, r: number, draw: (i: number) => void) => {
    for (let j = floor(y - r); j <= y + r; j++) for (let i = floor(x - r); i <= x + r; i++) {
      if (i >= 1 && j >= 1 && i < W - 1 && j < H - 1 && far(i - x, (j - y) * 1.1) <= r - rnd() * 1.4) draw(j * W + i)
    }
  }

  // Graves go all around, never two close together.
  const turn = any(TURNS), sand = map === M.beach
  for (let n = 0; n < count; n++) {
    // On the beach none of them lies in the sea.
    const at = sand ? TURNS / 2 + 4 + floor((n + 0.5) * (TURNS / 2 - 8) / count) : (turn + floor(n * TURNS / count) + any(5) - 2 + TURNS) % TURNS
    const r = (map === M.downstairs ? 29 : 31) + any(8)
    graves.push({ x: clamp(floor(MIDDLE + COS[at % TURNS]! * r), 5, W - 6), y: clamp(floor(MIDDLE + SIN[at % TURNS]! * r), 5, H - 6), open: true, charge: 0, owed: 0 })
  }
  const clear = (x: number, y: number, roomy: number) => far(x - MIDDLE, y - MIDDLE) > roomy && graves.every(grave => far(x - grave.x, y - grave.y) > 4.5)
  const scatter = (what: number, times: number, roomy = 9) => {
    for (let n = 0; n < times; n++) {
      const x = 2 + any(W - 4), y = 2 + any(H - 4)
      if (clear(x, y, roomy) && !thing[y * W + x] && ground[y * W + x] !== SEA) set(x, y, what)
    }
  }
  const clumps = (what: number, times: number, size: number, roomy = 10) => {
    for (let n = 0; n < times; n++) {
      const x = 4 + any(W - 8), y = 4 + any(H - 8)
      for (let m = 0; m < size; m++) {
        const a = x + any(7) - 3, b = y + any(7) - 3
        if (clear(a, b, roomy) && ground[clamp(b, 1, H - 2) * W + clamp(a, 1, W - 2)] !== SEA) set(a, b, what)
      }
    }
  }

  if (id === 'field') {
    clumps(TREE, 20, 8)
    clumps(TREE, 5, 6, 9)
    scatter(TREE, 40)
    scatter(WRECK, 17, 11)
    scatter(ROCK, 14)
    for (let n = 0; n < 4; n++) patch(8 + any(80), 8 + any(80), 3, i => void (thing[i] || (ground[i] = MUD)))
  } else if (id === 'beach') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) ground[y * W + x] = y > EBB ? SEA : y > 34 + (x % 7 > 3 ? 1 : 0) ? SAND : GRASS
    for (let n = 0; n < 44; n++) {
      const x = 2 + any(W - 4), y = 2 + any(32)
      if (clear(x, y, 9)) set(x, y, TREE)
    }
    scatter(TREE, 12)
    scatter(WRECK, 22, 11)
    scatter(ROCK, 12)
  } else if (id === 'allotments') {
    for (let y = 6; y < H - 6; y += 12) for (let x = 6; x < W - 6; x += 14) {
      const wide = 9 + any(3), high = 7 + any(3)
      for (let i = 0; i < wide; i++) for (const j of [0, high]) if (rnd() < 0.72 && clear(x + i, y + j, 8)) set(x + i, y + j, HEDGE)
      for (let j = 1; j < high; j++) for (const i of [0, wide]) if (rnd() < 0.72 && clear(x + i, y + j, 8)) set(x + i, y + j, HEDGE)
      const a = x + 2 + any(5), b = y + 2 + any(3)
      if (rnd() < 0.55 && clear(a, b, 10)) set(a, b, SHED)
    }
    scatter(TREE, 50)
    scatter(WRECK, 12, 11)
  } else if (id === 'quarry') {
    ground.fill(STONE)
    clumps(ROCK, 20, 9, 11)
    clumps(WRECK, 9, 5, 11)
    scatter(WRECK, 22, 10)
    scatter(TREE, 46)
    // A few soft places, where a spade still works
    for (let n = 0; n < 7; n++) patch(14 + any(68), 14 + any(68), 3.5, i => void (thing[i] || (ground[i] = GRASS)))
  } else if (id === 'fair') {
    patch(MIDDLE, MIDDLE, 15, i => void (ground[i] = CONCRETE))
    clumps(RIDE, 9, 3, 13)
    scatter(SHED, 14, 12)
    scatter(TREE, 60, 13)
    scatter(WRECK, 12, 13)
  } else if (id === 'bog') {
    for (let n = 0; n < 22; n++) {
      const x = 5 + any(86), y = 5 + any(86), r = 1.5 + rnd() * 2.6
      if (clear(x, y, 9 + r)) patch(x, y, r, i => void (ground[i] = SEA))
    }
    for (let n = 0; n < 14; n++) patch(5 + any(86), 5 + any(86), 3.4, i => void (ground[i] === SEA || (ground[i] = MUD)))
    scatter(TREE, 95)
    scatter(WRECK, 18, 11)
  } else {
    ground.fill(MUD)
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) set(x, y, EARTHEN)
    const carve = (i: number) => {
      thing[i] = left[i] = 0
      ground[i] = MUD
    }
    patch(MIDDLE, MIDDLE, 6, carve)
    const rooms = [...graves.map(({ x, y }) => [x, y, 4.5] as const), ...Array.from({ length: 11 }, () => [10 + any(76), 10 + any(76), 2.5 + rnd() * 2] as const)]
    for (const [x, y, r] of rooms) patch(x, y, r + 1, carve)
    // Winding passages from each grave to the middle
    for (const grave of graves) {
      let { x, y } = grave
      for (let n = 0; n < 400 && far(x - MIDDLE, y - MIDDLE) > 4; n++) {
        const dx = MIDDLE - x, dy = MIDDLE - y, along = rnd() < 0.66
        if (along ? dx * dx > dy * dy : dx * dx <= dy * dy) x += dx > 0 ? 1 : -1
        else if (dy || !along) y += along ? dy > 0 ? 1 : -1 : rnd() < 0.5 ? 1 : -1
        x = clamp(x, 3, W - 4)
        y = clamp(y, 3, H - 4)
        for (const i of [y * W + x, y * W + x + 1, (y + 1) * W + x]) carve(i)
      }
    }
    // Roots, lost things and stones, all in the earth itself
    for (const [what, times, size] of [[TREE, 22, 5], [WRECK, 24, 4], [ROCK, 16, 5]] as const) for (let n = 0; n < times; n++) {
      const x = 4 + any(W - 8), y = 4 + any(H - 8)
      for (let m = 0; m < size; m++) {
        const a = x + any(4), b = y + any(4)
        if (clear(a, b, 7) && thing[b * W + a] === EARTHEN) set(a, b, what)
      }
    }
  }
  for (let i = 0; i < N; i++) {
    const x = i % W, y = floor(i / W)
    if (ground[i] === SEA || !clear(x, y, 5)) thing[i] = left[i] = 0
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) thing[i] = ROCK
  }
  for (const grave of graves) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (ground[(grave.y + y) * W + grave.x + x] === SEA) ground[(grave.y + y) * W + grave.x + x] = MUD
  return { ground, thing, left, graves }
}
