/**
 * Draws the pictures that show when somebody shares a link, 1200x630: `public/games/<slug>/og.png` for a game and `public/og-image.png` for the
 * site. Needs a browser (see `scripts/pictures/browser.ts`) and the internet, for the fonts. Run it after `scripts/labels.mjs`:
 *
 *   bun scripts/share.ts [game …]      without a game: all of them, and the one of the site
 */
import { resolve } from 'node:path'
import { GAMES, type Game } from '../app/catalog'
import { Browser } from './pictures/browser'

const INK = '#151a2e', PAPER = '#fdfaf0', TABLE = '#dbe9f4', out = resolve(import.meta.dir, '../public')
const art = async (path: string) => `data:image/svg+xml;base64,${Buffer.from(await Bun.file(`${out}/games/${path}`).text()).toString('base64')}`
/** As in app/components/brand/SiteWordmark.vue */
const logo = (ink: string) => `<div class="logo" style="color:${ink}"><svg viewBox="0 0 44 40"><g stroke="${INK}" stroke-width="2.5"><rect x="13" y="3" width="17" height="27" rx="3.500" fill="#d92b1e" transform="rotate(-22 21.500 36)"/><rect x="14" y="3" width="17" height="27" rx="3.500" fill="#ffcf21" transform="rotate(22 22.500 36)"/></g></svg>VibeGames</div>`
const style = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Sofia+Sans:wght@600&family=Sofia+Sans+Condensed:wght@600&display=block"><style>*{box-sizing:border-box;margin:0}
body{position:relative;width:1200px;height:630px;overflow:hidden;font:600 34px/1.25 'Sofia Sans'}.logo{position:relative;display:flex;align-items:center;gap:14px;font:400 34px/1 'Dela Gothic One'}.logo svg{height:58px;overflow:visible}
h1{position:relative;font:400 84px/1 'Dela Gothic One';letter-spacing:-.02em;text-wrap:balance}p{position:relative;margin-top:18px}.art{position:absolute;right:0;bottom:0;height:630px}
.card{position:absolute;width:236px;aspect-ratio:4/5;overflow:hidden;border:4px solid ${INK};border-radius:22px;transform-origin:50% 200%}.card img{position:absolute;bottom:0;left:0;width:100%}.card b{position:relative;display:block;padding:17px;font:400 29px/1.03 'Dela Gothic One'}</style>`
const words = ({ on }: Game) => on === 'ink' ? INK : PAPER

const forGame = async (game: Game) => `${style}<body style="background:${game.ground};color:${words(game)};padding:54px 60px">${logo(words(game))}<h1 style="margin-top:96px;max-width:590px;font-size:${game.title.split(' ').some(word => word.length > 8) ? 66 : 82}px">${game.title}</h1><p style="max-width:520px">${game.what}</p>
<div class="card" style="right:84px;top:38px;width:440px;border-width:6px;border-radius:38px;transform-origin:50% 50%;transform:rotate(5deg);background:${game.ground};box-shadow:0 0 0 9px ${PAPER}"><img src="${await art(`${game.slug}/card.svg`)}"><b style="padding:22px 28px;text-align:right;font-size:72px">${game.world ? '∞' : game.maxPlayers}</b></div>`
const forSite = async () => {
  const hand = ['lunar', 'gutfeeling', 'mudcrowns', 'wingit', 'snake'].map(slug => GAMES.find(game => game.slug === slug)!)
  const cards = await Promise.all(hand.map(async (game, i) => `<div class="card" style="left:${712 + i * 20}px;top:196px;transform:rotate(${(i - 2) * 9}deg);background:${game.ground};color:${words(game)}"><img src="${await art(`${game.slug}/card.svg`)}"><b>${game.label}</b></div>`))
  return `${style}<body style="background:${TABLE};color:${INK};padding:54px 60px">${cards.join('')}${logo(INK)}<h1 style="margin-top:86px;max-width:480px;font-size:66px">Small games for right now.</h1><p>Free, in your browser</p>`
}

const asked = process.argv.slice(2), games = GAMES.filter(({ slug }) => !asked.length || asked.includes(slug))
const browser = await Browser.start()
const todo: [string, () => Promise<string>][] = [...games.map((game): [string, () => Promise<string>] => [`games/${game.slug}/og.png`, () => forGame(game)]), ...asked.length ? [] : [['og-image.png', forSite] as [string, () => Promise<string>]]]
async function work() {
  const page = await browser.page(1200, 630)
  for (let next = todo.shift(); next; next = todo.shift()) {
    const [path, html] = next
    await page.run(`(async () => { document.open(); document.write(${JSON.stringify('<!DOCTYPE html>' + await html())}); document.close(); await new Promise(done => document.readyState === 'complete' ? done() : addEventListener('load', done)); await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())) })()`)
    const { data } = await page.send<{ data: string }>('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } })
    await Bun.write(`${out}/${path}`, Buffer.from(data, 'base64'))
  }
}
await Promise.all([work(), work(), work()])
await browser.stop()
