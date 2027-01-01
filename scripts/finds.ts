import { mkdirSync, writeFileSync } from 'node:fs'
import { PICTURES, findSvg, hole, paint } from '../app/finds'
import { rarity } from '../app/utils/finds'

// Look at the finds while you draw them: large, at 48 pixels, as a hole, and in their picture.
// Run: bun scripts/finds.ts [picture …]    It writes node_modules/.cache/finds.html and says where. The page measures
// too: at the bottom it names the finds that stick out of their box or that another find covers for a fifth or more.
const wanted = process.argv.slice(2)
const box = '-60 -60 120 120'
const html = PICTURES.filter(({ id }) => !wanted.length || wanted.includes(id)).map((picture) => {
  const { id, title, ground, on, finds } = picture
  const show = (have: (id: string) => boolean) => `<svg viewBox="0 0 960 600">${paint(picture, have)}</svg>`
  return `<section style="background:${ground};color:${on === 'ink' ? '#151a2e' : '#fdfaf0'}"><h2>${title}</h2><div class="two">${show(() => true)}${show(id => finds.findIndex(find => find.id === id) % 2 === 1)}</div>
<div class="all">${finds.map((find, i) => `<figure>${findSvg(find)}<div><svg viewBox="${box}" width="48">${find.art}</svg><svg viewBox="${box}" width="48" opacity=".4">${hole(find.cut ?? find.art)}</svg></div>${find.name}<small>${rarity(i)}, ${find.place}</small></figure>`).join('')}</div></section><!--${id}-->`
}).join('\n')
const out = new URL('../node_modules/.cache/finds.html', import.meta.url).pathname
mkdirSync(new URL('.', `file://${out}`).pathname, { recursive: true })
const places = PICTURES.filter(({ id }) => !wanted.length || wanted.includes(id)).map(({ id, finds }) => ({ id, finds: finds.map(({ id, art, cut = art, at }) => ({ id, art: cut, at })) }))
const measure = async (pictures: typeof places) => {
  const ink = async (body: string, box: string, w: number, h: number) => {
    const image = new Image(), canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = canvas.getContext('2d')!
    image.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}">${body}</svg>`)
    await image.decode()
    pen.drawImage(image, 0, 0)
    return pen.getImageData(0, 0, w, h).data.filter((_, i) => i % 4 === 3)
  }
  const said: string[] = []
  for (const { id, finds } of pictures) {
    const over = new Uint8Array(960 * 600)
    for (const find of [...finds].reverse()) {
      const alone = await ink(find.art, '-80 -80 160 160', 320, 320), xs: number[] = [], ys: number[] = []
      alone.forEach((a, i) => { if (a > 99) { xs.push(i % 320 / 2 - 80); ys.push(Math.floor(i / 320) / 2 - 80) } })
      const edge = [Math.min, Math.max].flatMap(far => [xs, ys].map(list => list.reduce((a, b) => far(a, b))))
      if (edge.some(n => Math.abs(n) > 60)) said.push(`${id}/${find.id} sticks out: ${edge.join(' ')}`)
      const [x, y, size, turn = 0] = find.at, placed = await ink(`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${find.art}</g>`, '0 0 960 600', 960, 600)
      let all = 0, under = 0
      placed.forEach((a, i) => { if (a > 99) { all++; if (over[i]) under++; else over[i] = 1 } })
      if (under > all / 5) said.push(`${id}/${find.id} is covered for ${Math.round(under / all * 100)}%`)
    }
  }
  document.querySelector('pre')!.textContent = said.join('\n') || 'Every find fits its box and can be seen.'
}
writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>Finds</title><style>body{margin:0;font:14px/1.2 sans-serif}section{padding:16px}h2{margin:0 0 10px}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.all{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:12px;text-align:center}figure{margin:0}figure>svg{width:100%}small{display:block;opacity:.7}pre{padding:16px;background:#fff}</style>${html}<pre>Measuring…</pre><script>(${measure})(${JSON.stringify(places)})</script>`)
console.log(out)
