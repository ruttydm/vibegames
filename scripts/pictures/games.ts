import { renameSync } from 'node:fs'
import { join } from 'node:path'
import { seasoned, settle } from '../auralis/hero'
import { CHARTS } from '../../app/games/auralis/content/places'
import { Dig } from '../../app/games/digin/engine'
import { VERSION } from '../../app/games/digin/rules'
import { think as shot } from '../../app/games/bumpercrop/bot'
import type { CropView } from '../../app/games/bumpercrop/engine'
import { calm, copy, step } from '../../app/games/bumpercrop/field'
import { think as snails } from '../../app/games/escargo/bot'
import type { SnailView } from '../../app/games/escargo/engine'
import { current } from '../../app/games/escargo/race'
import { rig, scheme } from '../../app/games/mindthestep/bot'
import type { StepMine, StepView } from '../../app/games/mindthestep/engine'
import { INTRO } from '../../app/games/mindthestep/film'
import { Film } from '../../app/games/mindthestep/stage'
import { think as chess } from '../../app/games/onemorerule/bot'
import { seenPosition, type RuleView } from '../../app/games/onemorerule/engine'
import { lawsOf } from '../../app/games/onemorerule/rules'
import { COUNTRIES } from '../../app/games/whereonearth/countries'
import type { EarthMine, EarthView } from '../../app/games/whereonearth/kinds'
import { byNumber, capitalAt, middle, number, way } from '../../app/games/whereonearth/places'
import { the } from '../../app/games/whereonearth/questions'
import { wait, type Browser, type Page } from './browser'

export interface Desk {
  browser: Browser
  site: string
  slug: string
  folder: string
  /** Pictures so far */
  taken?: number
}

/** The bar above a game isn't the game, and neither are notes about the connection. */
const bare = (page: Page) => page.run('document.head.insertAdjacentHTML("beforeend", "<style>.stage > .bar, .game p.note[role=status], .game div.note{display:none!important}</style>")')
/** One game being played: pages to play it on, and pictures with a number. */
class Table {
  constructor(private desk: Desk) {}

  /** A screen in this game, without the bar above it */
  async screen(query = 'play=1', { size = [960, 540] as [number, number], name = 'Ember', path = `/games/${this.desk.slug}`, touch = false } = {}) {
    const page = await this.desk.browser.page(...size, { touch })
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      try { sessionStorage.setItem('vibegames_player_name', '${name}') } catch {}
      // What the server says, for who plays the game from here
      window.WebSocket = class extends WebSocket {
        constructor(...all) {
          super(...all)
          this.addEventListener('message', ({ data }) => {
            if (this.url.includes('_night')) return
            window.line = this
            const message = JSON.parse(data)
            if (message.view) window.heard = message
            window.token = /pw-[A-Z0-9]{4}-\\w{26}/.exec(data)?.[0] ?? window.token
            window.roomCode = /"code":"([A-Z]+-[A-Z0-9]{4})"/.exec(data)?.[1] ?? window.roomCode
          })
        }
      }` })
    await page.go(this.desk.site + path + (query && `?${query}`))
    await bare(page)
    return page
  }
  shot(page: Page) {
    return page.shot(join(this.desk.folder, `${this.desk.taken = (this.desk.taken ?? 0) + 1}.png`))
  }
  /** A picture every so many seconds, and something to do in between. */
  async series(page: Page, count: number, seconds: number, act?: (turn: number) => Promise<unknown>) {
    for (let i = 0; i < count; i++) {
      const end = Date.now() + seconds * 1000
      await act?.(i)
      await wait(Math.max(0, end - Date.now()) / 1000)
      await this.shot(page)
    }
  }
}

/** Press one of these, whichever is there. */
const any = (page: Page, ...buttons: string[]) => page.run<string | undefined>(`(() => {
  for (const what of ${JSON.stringify(buttons)}) {
    const button = [...document.querySelectorAll('.game button')].find(b => b.checkVisibility() && !b.disabled && (b.getAttribute('aria-label') ?? b.textContent).trim().toLowerCase().startsWith(what.toLowerCase()))
    if (button) return button.click(), what
  }
})()`)
const dial = (page: Page, value: number, name = 'Computer') => page.run(`(() => { const dial = document.querySelector('input[type=range][aria-label^=${name}]'); dial.value = ${value}; dial.dispatchEvent(new Event('input', { bubbles: true })) })()`)
const choose = (page: Page, value: string) => page.run(`document.querySelector('input[type=radio][value="${value}"]').click()`)

/**
 * A battle between computers only: somebody opens a room and looks away, so the computer plays for them, and a TV watches.
 * `mine` also looks over the shoulder of that somebody.
 */
const battle = ({ bots, set, button = 'Start', mine = false, tv = true, count = 9, seconds = 6, first = 0, size }: { bots: number; set?: (page: Page) => Promise<unknown>; button?: string; mine?: boolean; tv?: boolean; count?: number; seconds?: number; first?: number; size?: [number, number] }) => async (desk: Desk) => {
  const table = new Table(desk), player = await table.screen('create=1', mine ? { size } : { size: [480, 270] })
  await player.until('window.roomCode')
  await wait(1)
  if (await player.run('!!document.querySelector("input[type=range]")')) await dial(player, bots)
  await set?.(player)
  await wait(1)
  const show = tv ? await table.screen(`tv=1&join=${await player.run('window.roomCode')}`, { size }) : undefined
  await wait(1)
  await player.press(button)
  await wait(5)
  await player.run('Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden')
  await wait(first)
  for (let i = 0; i < count; i++) {
    await wait(seconds)
    if (show) await table.shot(show)
    if (mine) await table.shot(player)
  }
}

/** Alone against the computer: press the button, then play along. */
const solo = (button: string | undefined, { count = 9, seconds = 5, first = 1, act, size, ready }: { count?: number; seconds?: number; first?: number; act?: (page: Page, turn: number) => Promise<unknown>; size?: [number, number]; ready?: (page: Page) => Promise<unknown> } = {}) => async (desk: Desk) => {
  const table = new Table(desk), page = await table.screen('play=1', { size })
  await wait(1)
  await ready?.(page)
  if (button) await page.press(button)
  await wait(first)
  await table.series(page, count, seconds, act && (turn => act(page, turn)))
}

/** The 3D potato games come from their lab, which goes straight to a moment. Without a graphics card that takes a minute for each. */
const lab = (...scenes: string[]) => async ({ slug, folder }: Desk) => {
  const view = Bun.spawn(['bun', join(import.meta.dir, '../spud-lab/shoot.ts'), join(import.meta.dir, `../spud-lab/${slug}.ts`), ...scenes, '--size=960x540', '--frames=3', '--tier=medium', '--patience=240', '--jobs=2', `--out=${folder}`], { stdout: 'ignore', stderr: 'inherit' })
  if (await view.exited) throw new Error('The lab has no picture of everything')
  for (const [i, scene] of scenes.entries()) renameSync(join(folder, `${scene}.png`), join(folder, `${i + 1}.png`))
}

/** How each game is played for its pictures. */
export const PLAYS: Record<string, (desk: Desk) => Promise<void>> = {
  snake: battle({ bots: 11, count: 12, seconds: 5, mine: true }),
  liquidwar: async (desk) => {
    for (const map of ['world1', 'dog', 'random-islands']) await battle({ bots: 7, count: 3, seconds: 7, first: 4, set: async (p) => {
      if (!await p.run(`!!document.querySelector('input[type=radio][value="${map}"]')`)) await p.press('All 184 maps')
      await wait(1)
      await choose(p, map)
    } })(desk)
  },
  waterloo: battle({ bots: 7, count: 10, seconds: 7 }),
  mudcrowns: battle({ bots: 3, count: 14, seconds: 45, first: 30, mine: true, set: p => p.press('Hard') }),
  // Half of the pictures with both arrows set, the other half just after they went.
  bumpercrop: solo('Play the computer', { count: 18, seconds: 0, first: 3.5, act: async (page, turn) => {
    const view = () => page.run<CropView>('window.heard.view')
    for (;;) {
      const now = await view()
      if (now.phase !== 'play' || !now.field || now.aims[0]?.set) {
        await wait(0.3)
        continue
      }
      const field = copy(now.field)
      for (let n = 0; n < 2400 && field.last === undefined && (n < 20 || !field.balls.every(calm)); n++) step(field)
      await page.run(`window.line.send(${JSON.stringify(JSON.stringify({ shoot: shot(field, 0, undefined, 2, Math.random), serial: now.serial }))})`)
      await wait(0.25)
      const then = await view()
      if (then.run === now.run && !then.aims[0]?.set) continue
      while (turn % 2 && (await view()).run === now.run && (await view()).phase === 'play') await wait(0.05)
      return wait(turn % 2 ? 0.25 + turn % 3 * 0.2 : 0.3)
    }
  } }),
  // Two good houses and two good plans, and a picture whenever something goes wrong.
  mindthestep: async (desk) => {
    const table = new Table(desk), page = await table.screen()
    const now = () => page.run<{ view: StepView; mine: StepMine; now: number }>('window.heard')
    const say = (data: object, serial: number) => page.run(`window.line.send(${JSON.stringify(JSON.stringify({ ...data, serial }))})`)
    await wait(1)
    await page.press('Play the computer')
    await page.until('window.heard.view.phase === "rig"')
    const { view: { loot, serial } } = await now()
    await say({ traps: rig(loot, 60, Math.random), done: true }, serial)
    await page.until('window.heard.view.phase === "plan"')
    await wait(0.5)
    const { view, mine: { receipt } } = await now()
    await say({ plan: scheme({ receipt: receipt!, rooms: [], marks: [] }, loot, 40, Math.random), done: true }, view.serial)
    for (const house of [0, 1]) {
      await page.until(`window.heard.view.show?.house === ${house}`, 90)
      const { view: { show } } = await now(), ahead = await page.run<number>('window.heard.now - Date.now()'), { scenes } = new Film(show!.traps, show!.plan, loot)
      for (const { cue, from, to } of scenes) {
        if (!['spring', 'slide', 'fly', 'crash', 'bowl', 'tumble', 'out'].includes(cue.cue)) continue
        const left = show!.start + INTRO + from + (to - from) * 0.6 - ahead - Date.now()
        if (left < 0) continue
        await wait(left / 1000)
        await table.shot(page)
      }
    }
  },
  digin: async (desk) => {
    // A camp takes an hour to build. The computer does it here in a few seconds, and then the browser carries on from there.
    for (const [map, seed, night] of [[0, 8, 9], [2, 5, 7], [1, 5, 11]] as const) {
      const setup = { bots: 3, map, hard: 1 }, dig = new Dig(setup, seed, 1, 4), play = (away?: boolean) => dig.step({ orders: [], hands: away === undefined ? [] : [[0, away]] })
      play(true)
      while (dig.phase !== 'over' && (dig.night < night || dig.dead.length < 24)) play()
      play(false)
      const page = await new Table(desk).screen('', { path: '/' })
      await page.run(`localStorage.setItem('digin.run', ${JSON.stringify(JSON.stringify({ version: VERSION, setup, state: dig.save(), banked: {}, night: dig.night, map, hard: 1 }))}); localStorage.setItem('digin.last', '{"auto":true}')`)
      await page.go(`${desk.site}/games/digin?play=1`)
      await bare(page)
      await page.press('Carry on')
      await new Table(desk).series(page, 6, 4, () => page.hold('1'))
    }
  },
  overthetop: battle({ bots: 1, count: 14, seconds: 45, first: 20, mine: true }),
  auralis: async (desk) => {
    // These heroes have been around already: they go straight into the database of the site, so DATABASE_URL has to be that one.
    const password = 'only for these pictures', table = new Table(desk)
    for (const [name, who, look, zone, level, beast] of [['Brenna', 'mage', 'f', 'beach', 10, 'hermit'], ['Corvin', 'gladiator', 'm', 'jungle', 19, 'serpent'], ['Isolde', 'tidecaller', 'f', 'desert', 29, 'sandworm'], ['Wren', 'warden', 'f', 'tundra', 34, 'hoarfrost']] as const) {
      const hero = seasoned(who, look, name, zone, level), lair = CHARTS[zone]!.places.find(spot => spot.who === beast)!
      hero.at = lair.at
      await settle([{ hero, password }])
      const page = await table.screen('', { path: '/' })
      await page.run(`fetch('/api/account/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(JSON.stringify({ name, password }))} }).then(r => r.text())`)
      await page.go(`${desk.site}/games/auralis?play=1`)
      await bare(page)
      await page.press(name)
      await wait(3)
      await table.shot(page)
      await page.run(`window.line.send(JSON.stringify({ do: 'hunt', beast: '${beast}' }))`)
      await wait(3)
      await table.series(page, 5, 2)
    }
  },
  treadlightly: battle({ bots: 1, count: 10, seconds: 6, set: p => p.press('Play the computer') }),
  heavystarch: lab('duel', 'kip', 'raid'),
  deepfurrow: lab('rain', 'under', 'trench'),
  suepeople: lab('city', 'heist', 'court'),
  peelout: lab('tv1', 'own1', 'tv4'),
  // Spinning round and firing: not how you would play, but it gets to the levels with more rocks
  asteroids: solo(undefined, { count: 20, seconds: 4, size: [800, 640], ready: p => p.down('ArrowRight'), act: async (p) => {
    for (const end = Date.now() + 3900; Date.now() < end;) await p.hold('Space', 0.06)
  } }),
  evosim: solo('5× speed', { count: 9, seconds: 4 }),
  antcolony: solo('5× speed', { count: 9, seconds: 5, act: async (p, i) => i === 5 || i === 8 ? p.press('[title="Toggle underground"]') : undefined }),
  auldlangsea: solo('Set sail', { count: 15, seconds: 4, act: p => any(p, 'Place for me', 'Fight', 'Call', 'Ready', 'Done', 'Stay', 'Ring') }),
  brightspark: solo('Start the test', { count: 15, seconds: 4, act: async (p) => {
    if (!await any(p, 'Next')) await p.run('(all => all[Math.floor(Math.random() * all.length)]?.click())([...document.querySelectorAll(".game button")].filter(b => b.checkVisibility() && !/strike|pause/i.test(b.textContent + b.ariaLabel)))')
    else await wait(2)
  } }),
  gutfeeling: solo('Start', { count: 18, seconds: 3, act: async (p) => {
    if (!await any(p, 'Go', 'Next')) {
      await any(p, '1')
      await any(p, '4')
      await any(p, 'That’s it', 'That\'s it')
    }
  } }),
  // Somebody who knows their countries. The first picture of a round has the question, the next one the answer.
  whereonearth: solo('Set off', { count: 24, seconds: 2.5, act: async (p, i) => {
    if (i % 2) {
      const { view, mine } = await p.run<{ view: EarthView; mine: EarthMine }>('({ view: window.heard.view, mine: window.heard.mine })'), { ask = '', picture, serial } = view, { input } = mine
      if (view.phase !== 'ask' || !input) return
      const about = COUNTRIES.find(({ name }) => ask.endsWith(` ${name}?`) || ask.endsWith(` ${the(name)}?`)) ?? byNumber(picture?.t === 'map' ? picture.lit?.[0] ?? picture.missing ?? -1 : picture?.t === 'shape' ? picture.shape : -1)
      const pick = input.t === 'choice' ? Math.max(0, input.options.findIndex(name => name === about?.name || name === about?.capital)) : undefined
      const answer = input.t === 'choice' ? { pick } : picture?.t === 'route' ? { path: way(byNumber(picture.from)!.iso, byNumber(picture.to)!.iso)!.map(number) }
        : about ? { at: middle(about.iso), shape: number(about.iso) } : { at: capitalAt(COUNTRIES.find(({ capital }) => capital && ask.includes(` ${capital} `))!.iso) }
      return p.run(`window.line.send(${JSON.stringify(JSON.stringify({ ...answer, serial }))})`)
    }
    await any(p, 'Next', 'Continue')
    await wait(0.6)
    await any(p, 'Go')
    await wait(2.5)
  } }),
  escargo: solo('Start the cup', { count: 15, seconds: 4, act: async (p) => {
    const view = await p.run<SnailView | undefined>('window.heard?.view')
    if (view?.phase !== 'turn' || !view.race) return any(p, 'Next')
    const { race } = view
    if (current(race).id !== view.racers.find(({ bot }) => !bot)?.id) return
    await p.run(`window.line.send(${JSON.stringify(JSON.stringify({ ...snails(race, 2, Math.random), serial: view.serial }))})`)
  } }),
  onemorerule: solo('Start the game', { count: 15, seconds: 1, ready: p => p.press('Every round'), act: async (p) => {
    const view = await p.run<RuleView | undefined>('window.heard?.view')
    if (view?.phase === 'move' && view.mover >= 0) {
      const laws = lawsOf(view.cards), move = chess(seenPosition(view), { laws, change: 99, drowning: [] }, 2, Math.random)
      if (move) await p.run(`window.line.send(${JSON.stringify(JSON.stringify({ ...move, serial: view.serial }))})`)
      await wait(2.5)
    }
    // The new card, and then the board without the ribbon of that card
    if (await any(p, 'Got it')) await wait(3)
  } }),
  poker: solo('Deal the cards', { count: 20, seconds: 3, act: (p, i) => any(p, 'Next hand', ...i % 5 === 3 ? ['Raise', 'Bet'] : [], 'Check', 'Call', 'All in') }),
  notmymess: solo('Start the game', { count: 12, seconds: 3, first: 8, act: p => p.drag([0.47, 0.93], [0.55, 0.6], 0.15) }),
  // Somebody flies over the square, and the TV's camera looks for whoever does something
  wingit: async (desk) => {
    const table = new Table(desk), bird = await table.screen('create=1', { size: [480, 270] })
    await bird.until('window.roomCode')
    await bird.press('Fly')
    const show = await table.screen(`tv=1&join=${await bird.run('window.roomCode')}`, { size: [800, 450] })
    await wait(3)
    await table.series(show, 15, 2.5, async (i) => {
      await bird.hold('f')
      await bird.hold(i % 4 === 3 ? 'a' : 'Space', .8)
    })
    await bird.go('about:blank').catch(() => {})
    await solo('Fly', { count: 6, seconds: 1.6, size: [800, 450], ready: p => p.run('localStorage.setItem("vibegames.wingit", JSON.stringify({ knows: true }))').then(() => wait(1)), act: (p, i) => p.hold(i % 2 ? 'd' : 'Space', .8) })(desk)
  },
  whatgoesaround: async (desk) => {
    const table = new Table(desk), show = await table.screen('create=1&tv=1')
    await show.until('window.roomCode')
    const phone = await table.screen(`join=${await show.run('window.roomCode')}`, { size: [390, 700] })
    await wait(1)
    if (await phone.run('!!document.querySelector("#pilot")')) await phone.press('Join')
    for (let i = 0; i < 4; i++) await phone.press('One more')
    await phone.press('Quick')
    await phone.press('Start the war')
    await wait(60)
    await table.series(show, 9, 15)
  },
  lunar: async (desk) => {
    for (const world of ['moon', 'mars', 'titan', 'europa']) await solo('Start the descent', { count: 5, seconds: 2.2, ready: p => choose(p, world), act: (p, i) => p.hold('ArrowUp', i % 2 ? 2.1 : 1) })(desk)
  },
  // No microphone here, so a click says it: skip the practice, name a market, push twice and ship
  pivot: solo(undefined, { count: 22, seconds: 3, ready: p => p.run(`document.head.insertAdjacentHTML('beforeend', '<style>.p-micwarn { display: none !important }</style>')`), act: async (p, i) => {
    if (i < 2) return p.click(0.5, 0.86)
    const say = (what: string) => p.run(`(() => { const all = [...document.querySelectorAll('[data-cmd${what}]')]; all[${i} % all.length]?.click() })()`)
    await p.hold('r')
    await say('="skip"')
    await say('^="market:"')
    await wait(1.5)
    await p.hold('Space')
    if (i % 3 === 2) await wait(1.5).then(() => p.hold('Enter'))
  } }),
  promptwars: async (desk) => {
    // The player's own page stays small: drawing a war in 3D without a graphics card is slow enough once.
    const table = new Table(desk), page = await table.screen('play=1', { size: [320, 200] })
    await wait(1)
    await page.press('Raise the camp')
    await page.until('window.token')
    const token = await page.run<string>('window.token')
    const ask = (what: string, args: object) => fetch(`${desk.site}/pw/${what}`, { method: 'POST', headers: { 'authorization': `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args) }).then(r => r.text())
    await ask('join', { model: 'Claude Opus 5.6' })
    const code = await page.run('window.roomCode')
    await page.press('Start the war', 60)
    await wait(3)
    // The fastest way to a battle: everybody to the middle of the map, where the computer is going too
    await ask('orders', [
      { to: 'Cav', do: 'attack', at: 'F4', pace: 'quick' },
      { to: ['Guard', 'III'], do: 'attack', at: 'F5', group: 'two lines', pace: 'quick' },
      { to: ['corps I', 'corps II'], do: 'attack', at: 'F3', group: 'two lines', pace: 'quick' }
    ])
    const show = await table.screen(`tv=1&join=${code}`)
    // Drawn this slowly, a headline would stay for minutes
    await show.run('document.head.insertAdjacentHTML("beforeend", "<style>.chapter { display: none !important }</style>")')
    await wait(150)
    await table.series(show, 12, 20)
  },
  party: async (desk) => {
    const table = new Table(desk), show = await table.screen('', { path: '/party' })
    await show.press('Host on this screen')
    await show.until('/party\\/\\w{4}$/.test(location.pathname)')
    const path = `${await show.run<string>('location.pathname')}/play`, phones: Page[] = []
    for (const name of ['Ember', 'Flint', 'Sooty', 'Torch']) {
      const phone = await table.screen('', { path, size: [390, 700], name })
      await phone.type(name)
      await phone.run(`(all => all[${phones.length * 2 + 1} % all.length].click())(document.querySelectorAll('.faces button'))`)
      await wait(0.3)
      await phone.press('Join the party')
      phones.push(phone)
    }
    await show.press('Start the show')
    const lines = ['a nap with snacks', 'more glitter, less dusting', 'somebody else’s leftovers', 'the good cheese']
    for (let i = 0; i < 26; i++) {
      await Promise.all(phones.map(async (phone, n) => {
        if (i % 3 !== n % 3) return
        if (await phone.run('!!document.querySelector("form.stack input")')) {
          await phone.type(lines[n]!, 'form.stack input')
          await wait(0.2)
          await phone.run('document.querySelector("form.stack button")?.click()')
        } else if (await phone.run('!!document.querySelector("main canvas")')) {
          for (const [from, to] of [[[0.3, 0.45], [0.7, 0.45]], [[0.7, 0.45], [0.5, 0.3]], [[0.5, 0.3], [0.3, 0.45]], [[0.35, 0.45], [0.35, 0.58]], [[0.65, 0.45], [0.65, 0.58]], [[0.35, 0.58], [0.65, 0.58]]] as [[number, number], [number, number]][]) await phone.drag(from, to, 0.1)
          await phone.run('[...document.querySelectorAll("button")].find(b => /send art/i.test(b.textContent))?.click()')
        } else await phone.run('(all => all[Math.floor(Math.random() * all.length)]?.click())([...document.querySelectorAll(".choices button:enabled, .gallery button:enabled")])')
      }))
      await wait(2.5)
      await table.shot(show)
    }
  }
}
