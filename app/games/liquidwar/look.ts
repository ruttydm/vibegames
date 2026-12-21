import type { Floor } from './engine'
import type { BattleMap } from './maps'

// The original wall and floor textures, and the paintings some map makers drew over their whole map.
const FILES = '/games/liquidwar/'
const TILES = [
  'amethyst', 'bricks', 'crash1', 'electricblue', 'granite2', 'greenmess', 'lumps', 'marble3', 'pebbles', 'pine',
  'poolbottom', 'qbert', 'redcubes', 'smallsquares', 'terra', 'wood2'
]
const pictures = new Map<string, Promise<HTMLImageElement>>()

export function picture(file: string) {
  let found = pictures.get(file)
  if (!found) {
    const image = new Image()
    image.src = FILES + file
    pictures.set(file, found = image.decode().then(() => image).catch((error) => {
      pictures.delete(file)
      throw error
    }))
  }
  return found
}

/** Every map keeps its own pair of textures, picked from its name. */
export function tilesOf({ id }: Pick<BattleMap, 'id'>) {
  let hash = 0
  for (const letter of id) hash = (hash * 31 + letter.charCodeAt(0)) | 0
  hash = Math.abs(hash)
  return { wall: `tiles/${TILES[hash % 16]}.png`, floor: `tiles/${TILES[(hash + 7) % 16]}.png` }
}

/** The empty battlefield, one pixel per place. */
export async function plate(map: BattleMap, { w, h, open }: Floor) {
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  const ctx = sheet.getContext('2d', { willReadFrequently: true })!
  const read = () => new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer)
  if (map.painting) {
    ctx.drawImage(await picture(`paintings/${map.painting}.png`), 0, 0, w, h)
    return read()
  }
  const { wall, floor } = tilesOf(map)
  const [walls, floors] = (await Promise.all([picture(wall), picture(floor)])).map((tile) => {
    ctx.fillStyle = ctx.createPattern(tile, 'repeat')!
    ctx.fillRect(0, 0, w, h)
    return read()
  }) as [Uint32Array, Uint32Array]
  return walls.map((pixel, i) => open[i] ? floors[i]! : pixel)
}
