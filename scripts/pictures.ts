/**
 * Pictures of every game while it is being played, for whoever hovers over its box. A browser without a window plays them
 * against the computer:
 *
 *   bun scripts/pictures.ts <url> [game …] [--out=folder] [--jobs=3]   plays, and puts every picture in a folder with a sheet of them all
 *   bun scripts/pictures.ts keep <game> 2 5 7 [--out=folder]           puts these three with the game, smallest file that still looks good
 *
 * `scripts/pictures/games.ts` says how each game is played. CHROME is the browser, when it isn't where we look.
 */
import { mkdirSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Browser } from './pictures/browser'
import { PLAYS } from './pictures/games'

/** Wide enough for the biggest box on a sharp screen */
const WIDTH = 480, HEIGHT = 270, HEAVIEST = 25_000
const args = process.argv.slice(2), flag = (key: string, other: string) => args.find(a => a.startsWith(`--${key}=`))?.slice(key.length + 3) ?? other
const [first, ...rest] = args.filter(a => !a.startsWith('--')), out = resolve(flag('out', join(tmpdir(), 'vibegames-pictures')))
if (!first) throw new Error('Which site, or keep what?')

if (first === 'keep') {
  const [slug, ...picks] = rest
  const browser = await Browser.start()
  const page = await browser.page(WIDTH, HEIGHT)
  for (const [i, pick] of picks.entries()) {
    const png = Buffer.from(await Bun.file(join(out, slug!, `${pick}.png`)).arrayBuffer()).toString('base64')
    const webp = await page.run<string>(`(async () => {
      const image = new Image()
      image.src = 'data:image/png;base64,${png}'
      await image.decode()
      // The middle of a picture with another shape
      const wide = Math.min(image.naturalWidth, image.naturalHeight * ${WIDTH / HEIGHT}), high = wide / ${WIDTH / HEIGHT}
      let from = image, x = (image.naturalWidth - wide) / 2, y = (image.naturalHeight - high) / 2, w = wide, h = high
      // Halve it as often as it goes: that keeps thin lines
      for (let last = false; !last;) {
        last = w <= ${WIDTH * 2}
        const canvas = document.createElement('canvas')
        canvas.width = last ? ${WIDTH} : w / 2
        canvas.height = last ? ${HEIGHT} : h / 2
        const c = canvas.getContext('2d')
        c.imageSmoothingQuality = 'high'
        c.drawImage(from, x, y, w, h, 0, 0, canvas.width, canvas.height)
        from = canvas
        x = y = 0
        w = canvas.width
        h = canvas.height
      }
      for (let q = 0.86; ; q -= 0.04) {
        const data = from.toDataURL('image/webp', q)
        if (data.length * 0.75 < ${HEAVIEST} || q < 0.2) return data.split(',')[1]
      }
    })()`)
    const path = resolve(import.meta.dir, `../public/games/${slug}/play-${i + 1}.webp`)
    console.log(path, await Bun.write(path, Buffer.from(webp, 'base64')))
  }
  await browser.stop()
} else {
  const todo = rest.length ? [...rest] : Object.keys(PLAYS)
  let failed = false
  await Promise.all(Array.from({ length: Number(flag('jobs', '3')) }, async () => {
    for (let slug = todo.shift(); slug; slug = todo.shift()) {
      const play = PLAYS[slug], folder = join(out, slug)
      if (!play) throw new Error(`Nobody knows how to play ${slug}`)
      if (existsSync(folder)) rmSync(folder, { recursive: true })
      mkdirSync(folder, { recursive: true })
      const browser = await Browser.start(), began = Date.now()
      try {
        await play({ browser, site: first.replace(/\/$/, ''), slug, folder })
      } catch (error) {
        failed = true
        console.error(`${slug}: ${error}`)
        for (const [i, page] of browser.pages.entries()) await page.shot(join(folder, `wrong-${i + 1}.png`)).catch(() => undefined)
      }
      const pictures = [...new Bun.Glob('*.png').scanSync(folder)].sort((a, b) => parseInt(a) - parseInt(b))
      // The sheet: everything there is, with the numbers to pick from
      const sheet = await browser.page(1260, 20 + Math.ceil(pictures.length / 3) * 250)
      await sheet.run(`document.body.innerHTML = ${JSON.stringify('<style>*{margin:0}body{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:#222;color:#fff;font:14px sans-serif}img{width:100%;display:block}</style>'
        + (await Promise.all(pictures.map(async name => `<p>${name}<img src="data:image/png;base64,${Buffer.from(await Bun.file(join(folder, name)).arrayBuffer()).toString('base64')}">`))).join(''))}; Promise.all([...document.images].map(i => i.decode()))`)
      await sheet.shot(join(out, `${slug}.png`))
      await browser.stop()
      console.log(`${slug}: ${pictures.length} pictures, ${Math.round((Date.now() - began) / 1000)} s, ${join(out, slug)}.png`)
    }
  }))
  if (failed) process.exit(1)
}
