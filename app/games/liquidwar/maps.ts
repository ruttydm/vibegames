import type { Floor } from './engine'

export interface BattleMap {
  id: string
  name: string
  by: string
  licence: string
  w: number
  h: number
  /** File in paintings/, for maps that came with their own picture */
  painting?: string
  /** Pixels a fighter can stand on */
  open: number
  /** One bit per pixel, deflated, base64 */
  data: string
}

let list: Promise<BattleMap[]> | undefined
const floors = new Map<string, Promise<Floor>>()

export function loadMaps() {
  list ??= fetch('/games/liquidwar/maps.json').then((response) => {
    if (!response.ok) throw new Error('Maps did not load')
    return response.json() as Promise<BattleMap[]>
  }).catch((error) => {
    list = undefined
    throw error
  })
  return list
}

export function floorOf(map: BattleMap) {
  let floor = floors.get(map.id)
  if (!floor) floors.set(map.id, floor = unpack(map))
  return floor
}

export async function unpack({ w, h, data }: BattleMap): Promise<Floor> {
  const packed = Uint8Array.from(atob(data), c => c.charCodeAt(0))
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const bits = new Uint8Array(await new Response(stream).arrayBuffer())
  const open = new Uint8Array(w * h)
  for (let i = 0; i < open.length; i++) open[i] = bits[i >> 3]! >> (i & 7) & 1
  return { w, h, open }
}
