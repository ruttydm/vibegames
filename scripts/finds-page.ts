/** The page that `finds-bake.ts` opens: it gives every drawing its look and sends it back. */
import { INKS, type Picture } from '../app/finds/ink'
import { LOOKS, bare, grid, pour, runs } from './finds-looks'


/** How many pixels a find gets for each of its own units. Twice what the largest screen shows. */
const SHARP = 2.2
/** The squares of Over the Top's picture, which is 320 by 200 of them */
const SQUARE = 3
async function draw(body: string, box: string, wide: number, high: number) {
  const image = new Image(), canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high }), pen = canvas.getContext('2d', { willReadFrequently: true })!
  image.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}" viewBox="${box}">${body}</svg>`)
  await image.decode()
  pen.drawImage(image, 0, 0)
  return { canvas, pen, pixels: pen.getImageData(0, 0, wide, high) }
}
const place = (url: string, x: number, y: number, w: number, h: number, hard = false) => `<image href="${url}" x="${x}" y="${y}" width="${w}" height="${h}"${hard ? ' style="image-rendering:pixelated"' : ''}/>`
const still = (art: string) => art.replace(/ class="mv-[a-z]+" style="[^"]*"/g, '')

async function bake({ look, back, finds }: Picture) {
  const ready: { back: string; finds: Record<string, string> } = { back: '', finds: {} }
  if (look === 'pixel') {
    const many = 6, { canvas, pen } = await draw(back, '0 0 960 600', 320 * many, 200 * many), inks = [...new Set([...INKS, ...[...back.matchAll(/#[0-9a-f]{6}/g)].map(String)])]
    const squares = grid(pen.getImageData(0, 0, canvas.width, canvas.height).data, 320, 200, many, inks), small = Object.assign(document.createElement('canvas'), { width: 320, height: 200 }), to = small.getContext('2d')!
    squares.forEach((ink, i) => {
      to.fillStyle = ink < 0 ? '#000' : inks[ink]!
      to.fillRect(i % 320, Math.floor(i / 320), 1, 1)
    })
    ready.back = place(small.toDataURL('image/webp', 1), 0, 0, 960, 600, true)
    for (const { id, art, at: [, , size, turn = 0] } of finds) {
      // Every find has squares as large as those of the picture, and never a turned one
      const wide = Math.ceil(120 * size / SQUARE / 2) * 2, unit = SQUARE / size, half = wide * unit / 2
      const { pixels } = await draw(`<g transform="rotate(${turn})">${still(art)}</g>`, `${-half} ${-half} ${half * 2} ${half * 2}`, wide * 8, wide * 8)
      ready.finds[id] = runs(grid(pixels.data, wide, wide, 8, INKS), wide, INKS, unit, -half)
    }
    return ready
  }
  if (look === 'liquid') {
    const { canvas } = await draw(back, '0 0 960 600', 960, 600)
    ready.back = place(canvas.toDataURL('image/webp', 0.72), 0, 0, 960, 600)
    for (const { id, art } of finds) {
      const { canvas, pen, pixels } = await draw(bare(still(art)), '-60 -60 120 120', 100, 100)
      pen.putImageData(new ImageData(pour(pixels.data, 100), 100, 100), 0, 0)
      ready.finds[id] = place(canvas.toDataURL('image/webp', 1), -60, -60, 120, 120, true)
    }
    return ready
  }
  const dress = LOOKS[look!], wide = Math.round(140 * SHARP), scene = await draw(dress(back, 'x="-1000" y="-700" width="2000" height="1400"'), '0 0 960 600', 1280, 800)
  ready.back = place(scene.canvas.toDataURL('image/webp', 0.72), 0, 0, 960, 600)
  for (const { id, art } of finds) {
    const { canvas } = await draw(dress(still(art), 'x="-70" y="-70" width="140" height="140"'), '-70 -70 140 140', wide, wide)
    ready.finds[id] = place(canvas.toDataURL('image/webp', 0.84), -70, -70, 140, 140)
  }
  return ready
}
let wrong = ''
try {
  for (const picture of await (await fetch('/todo')).json() as Picture[]) await fetch(`/baked?id=${picture.id}`, { method: 'POST', body: JSON.stringify(await bake(picture)) })
} catch (error) {
  wrong = String(error)
}
await fetch('/over', { method: 'POST', body: wrong })
