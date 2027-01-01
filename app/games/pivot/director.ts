import { RULES, apply, newGame, rival, score, targets, tileOf, type Action, type GameEvent, type PlayerId, type State } from './engine/engine'
import { marketName, type MarketId } from './engine/markets'
import { NEXT, SKIP, practice } from './onboarding'
import { Scene } from './scene/scene'
import { clearTweens, pace, wait } from './scene/tween'
import { Hud, money } from './ui/hud'
import { randomName, tidyName } from './ui/names'
import { closeAudio, setPivotMuted, sound, unlockAudio } from './ui/sound'
import { createVoice, type CommandSpec, type Grammar } from './voice/index'

const DARE_MS = 5000
const CRASH_MS = 6000
const SAVE = 'vibegames.pivot.save'
/** Set once the intro was finished or skipped: these two know how to play. */
const ONBOARDED = 'vibegames.pivot.onboarded'
const HINTS = 'vibegames.pivot.hints'

const CMD = {
  push: { id: 'push', say: 'PUSH', aliases: ['again', 'more', 'hit me', 'one more', 'keep going', 'push it'] },
  ship: { id: 'ship', say: 'SHIP IT', aliases: ['ship', 'stop', 'bank', 'bank it', 'launch it'] },
  undo: { id: 'undo', say: 'UNDO', aliases: ['go back', 'wrong one', 'cancel'] },
  prove: { id: 'prove', say: 'PROVE IT!', aliases: ['prove it', 'prove', 'prove that'] },
  pivot: { id: 'pivot', say: 'PIVOT!', aliases: ['pivot'] },
  help: { id: 'help', say: 'HELP', aliases: ['how to play', 'rules'] },
  pause: { id: 'pause', say: 'PAUSE', aliases: ['pause game'] },
  resume: { id: 'resume', say: 'RESUME', aliases: ['continue', 'go on'] },
  newGame: { id: 'newgame', say: 'NEW GAME', aliases: ['restart'] },
  rematch: { id: 'rematch', say: 'REMATCH', aliases: ['play again', 'again', 'revenge'] },
  cont: { id: 'continue', say: 'CONTINUE', aliases: ['resume'] },
  start: { id: 'start', say: 'START', aliases: ['start game', 'let\'s go', 'play', 'let\'s play'] },
  howTo: { id: 'howto', say: 'HOW TO PLAY', aliases: ['help', 'rules', 'tutorial', 'intro'] },
  back: { id: 'back', say: 'BACK', aliases: ['got it', 'close', 'done', 'resume', 'skip'] },
  yes: { id: 'yes', say: 'YES', aliases: ['yeah', 'yep', 'correct', 'keep it'] },
  no: { id: 'no', say: 'NO', aliases: ['nope', 'again', 'try again'] },
  random: { id: 'random', say: 'RANDOM', aliases: ['surprise me', 'pick one', 'random name'] }
} satisfies Record<string, CommandSpec>

const KEYS: Record<string, string[]> = {
  ' ': ['push', 'start', 'next', 'play', 'resume', 'yes'],
  'Enter': ['ship', 'yes', 'start', 'continue', 'next', 'play'],
  'p': ['prove', 'pivot', 'pause', 'resume'],
  'P': ['prove', 'pivot', 'pause', 'resume'],
  'Escape': ['undo', 'skip', 'back', 'resume', 'pause', 'no'],
  'h': ['help', 'howto'],
  'n': ['no', 'newgame'],
  'r': ['random', 'rematch']
}

const SILENT: Grammar = { mode: 'command', commands: [] }

const HINT = {
  watch: 'Knock them below $1B, or beat their total, or they win next turn.',
  attack: 'Rival in range! Ship more users than they have to steal their market.',
  perk: 'Take a market with a +1 badge to grab an extra PIVOT or PROVE IT.',
  cap: `Markets max out at ${RULES.cap} users ($${RULES.cap * 10}M). Extra users don't carry over.`,
  dare_fuse: 'Stay quiet to let it ship, or shout PROVE IT before the bar runs out.',
  bust_news: 'Every bust refills the deck with an extra CRASH, and triggers Breaking News.'
}
type HintId = keyof typeof HINT

const SHEET: [string, string][] = [
  ['WIN AT $1B', 'Every user is worth $10M. Hit $1B and hold the lead through your rival\'s last turn.'],
  ['YOUR TURN', `Name a yellow market. Say PUSH to flip cards into your pot. Say SHIP IT to land them (max ${RULES.cap}).`],
  ['ATTACK', 'Ship onto a rival\'s market to knock off users 1-for-1. Any users left over capture it.'],
  ['PIVOT!', 'Flipped a CRASH? Shout PIVOT before the bar runs out to save your pot for another market.'],
  ['PROVE IT!', `Rival shipping? Shout PROVE IT for 1 more card. Safe: they get +${RULES.proveBonus}. Bust: you steal the pot.`],
  ['DEALS & DECK', 'Connect a ticket\'s two markets for permanent cash. The shared deck only refills on a bust.']
]

class Restart extends Error {}
class Disposed extends Error {}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage unavailable; game keeps running without persistence.
  }
}

function removeStorage(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore storage errors.
  }
}

export interface PivotMountOptions {
  muted?: boolean
  requestFullscreen?: () => void
}

export interface PivotHandle {
  setMuted(muted: boolean): void
  dispose(): void
}

export function mountPivot(host: HTMLElement, options: PivotMountOptions = {}): PivotHandle {
  const canvas = document.createElement('canvas')
  canvas.className = 'p-table'
  const hudRoot = document.createElement('div')
  hudRoot.className = 'p-hud'
  host.replaceChildren(canvas, hudRoot)

  setPivotMuted(!!options.muted)
  const scene = new Scene(canvas, host)
  const hud = new Hud(scene, hudRoot, host)
  const voice = createVoice()

  let disposed = false
  let game: State | null = null
  let pending: { ids: Set<string>; resolve: (id: string) => void; reject: (err: Error) => void } | null = null
  let dictated: ((text: string) => void) | null = null
  let missed: (() => void) | null = null
  const abortListeners = new Set<() => void>()

  const checkAlive = () => {
    if (disposed) throw new Disposed()
  }

  function command(id: string) {
    if (disposed || !pending?.ids.has(id)) return
    const { resolve } = pending
    pending = null
    voice.setGrammar(SILENT)
    hud.said(id)
    resolve(id)
  }

  hud.onCommand = command
  const unsub = [
    voice.on('command', (e) => {
      hud.hearing(e.transcript)
      command(e.id)
    }),
    voice.on('hearing', e => hud.hearing(e.transcript)),
    voice.on('unmatched', () => {
      hud.unmatched()
      missed?.()
    }),
    voice.on('level', e => hud.level(e.value)),
    voice.on('status', e => hud.micStatus(e.status, e.detail)),
    voice.on('dictation', e => dictated?.(e.text))
  ]

  const onPointerDown = () => {
    if (!disposed && voice.status === 'denied') void voice.start()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (disposed || e.repeat) return
    const id = KEYS[e.key]?.find(k => pending?.ids.has(k))
    if (id) {
      e.preventDefault()
      command(id)
    }
  }
  const onCanvasClick = (e: MouseEvent) => {
    if (disposed || !game) return
    const i = scene.hit(e.clientX, e.clientY)
    if (i !== null) command(`market:${game.tiles[i]!.market}`)
  }

  window.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('keydown', onKeyDown)
  canvas.addEventListener('click', onCanvasClick)

  function listen(commands: CommandSpec[], urgent = false): Promise<string> {
    checkAlive()
    return new Promise((resolve, reject) => {
      pending = { ids: new Set(commands.map(c => c.id)), resolve, reject }
      voice.setGrammar({ mode: 'command', commands, urgent })
    })
  }

  async function withHelp<T>(tip: string, what: () => Promise<T>, quiet = { ms: 10_000, tip: '' }): Promise<T> {
    let misses = 0
    let timer = setTimeout(function again() {
      if (disposed) return
      if (quiet.tip) hud.hearing(quiet.tip)
      hud.nudge()
      timer = setTimeout(again, 8000)
    }, quiet.ms)
    missed = () => {
      hud.nudge()
      if (++misses % 2 === 0 && tip) hud.hearing(tip)
    }
    try {
      return await what()
    } finally {
      clearTimeout(timer)
      missed = null
    }
  }

  const guided = (commands: CommandSpec[], urgent = false) =>
    withHelp(`Try saying "${commands[0]!.say.replace('!', '')}" clearly`, () => listen(commands, urgent))

  const seen = new Set<string>(JSON.parse(readStorage(HINTS) ?? '[]'))
  function once(id: HintId): string {
    if (seen.has(id)) return ''
    seen.add(id)
    writeStorage(HINTS, JSON.stringify([...seen]))
    return HINT[id]
  }

  function tipFor(s: State): string {
    const open = targets(s).map(i => s.tiles[i]!)
    const due: [HintId, boolean][] = s.phase === 'pick'
      ? [
          ['watch', s.watch === rival(s.active)],
          ['attack', open.some(t => t.owner === rival(s.active))],
          ['perk', open.some(t => t.perk !== null)],
          ['cap', s.tiles.some(t => t.owner === s.active && t.users >= RULES.cap)]
        ]
      : [['cap', s.phase === 'push' && s.tiles[s.target!]!.owner === s.active && s.tiles[s.target!]!.users + s.pot >= RULES.cap]]
    const id = due.find(([hintId, now]) => now && !seen.has(hintId))?.[0]
    return id ? once(id) : ''
  }

  const MENU = [CMD.help, CMD.pause]

  async function ask(draw: () => void, commands: CommandSpec[]): Promise<string> {
    for (;;) {
      checkAlive()
      draw()
      const id = await listen([...commands, ...MENU])
      if (id === 'help') await help()
      else if (id === 'pause') await pause()
      else return id
    }
  }

  async function askFast(kind: 'dare' | 'crash', who: PlayerId, title: string, cmd: CommandSpec, ms: number, foot = ''): Promise<string | null> {
    checkAlive()
    const fuse = hud.slab(kind, who, title, cmd, { foot })
    ms /= pace.speed
    const end = performance.now() + ms
    let tickAt = ms
    let stop = false
    let grace: ReturnType<typeof setTimeout> | undefined
    const timer = new Promise<null>((resolve, reject) => {
      const abort = () => {
        stop = true
        clearTimeout(grace)
        reject(new Disposed())
      }
      abortListeners.add(abort)
      const step = () => {
        if (stop || disposed) return
        const left = end - performance.now()
        fuse(Math.max(0, left / ms))
        if (left < tickAt) {
          sound.tick()
          tickAt -= left < 2000 ? 250 : 500
        }
        if (left <= 0) {
          grace = setTimeout(() => {
            abortListeners.delete(abort)
            resolve(null)
          }, 500 / pace.speed)
        } else {
          requestAnimationFrame(step)
        }
      }
      step()
    })
    const id = await Promise.race([listen([cmd], true), timer])
    stop = true
    clearTimeout(grace)
    pending = null
    voice.setGrammar(SILENT)
    if (id) await wait(260)
    checkAlive()
    hud.drop('slab')
    return id
  }

  const marketCommands = (s: State): CommandSpec[] =>
    targets(s).map(i => ({ id: `market:${s.tiles[i]!.market}`, say: marketName(s.tiles[i]!.market) }))

  async function nextAction(s: State): Promise<Action> {
    const tip = tipFor(s)
    if (tip) hud.hint(tip)
    try {
      return await choose(s)
    } finally {
      if (!disposed && tip) hud.hint(null)
    }
  }

  async function choose(s: State): Promise<Action> {
    const me = hud.names[s.active]
    switch (s.phase) {
      case 'pick':
      case 'repick': {
        const open = targets(s)
        const id = await ask(() => {
          scene.setLit(open)
          scene.focus(null)
          hud.stage(null)
          hud.setNameable(s, open)
          hud.turnOf(s.active)
          hud.prompt(
            s.phase === 'repick'
              ? `${s.pot} SAVED! SAY WHERE THEY GO`
              : s.watch === rival(s.active)
                ? 'LAST CHANCE! SAY A MARKET'
                : `${me}: SAY A YELLOW MARKET`,
            [],
            MENU
          )
        }, marketCommands(s))
        return { type: 'pick', tile: tileOf(s, id.slice(7) as MarketId) }
      }
      case 'push': {
        const first = !s.drawn.length
        const commands = first ? [CMD.push, CMD.undo] : [CMD.push, CMD.ship]
        const id = await ask(() => {
          scene.setLit([s.target!])
          scene.focus(s.target, hud.px(190))
          hud.stage(s)
          hud.setNameable(s, null, s.target)
          hud.turnOf(s.active)
          hud.prompt('SAY', commands, MENU)
        }, commands)
        return { type: id as 'push' | 'undo' | 'ship' }
      }
      case 'dare': {
        const who = rival(s.active)
        const id = await askFast('dare', who, `${Hud.esc(hud.names[who])}: make them flip one more?`, CMD.prove, DARE_MS, once('dare_fuse'))
        return { type: id ? 'prove' : 'timeout' }
      }
      case 'crash': {
        const id = await askFast('crash', s.active, `${Hud.esc(me)}: save your ${s.pot} users!`, CMD.pivot, CRASH_MS)
        return { type: id ? 'pivot' : 'timeout' }
      }
      case 'over':
        throw new Error('no moves after the end')
    }
  }

  function landing(before: State, e: Extract<GameEvent, { type: 'landed' }>): { owner: PlayerId | null; users: number } {
    const t = before.tiles[e.tile]!
    switch (e.kind) {
      case 'grow': return { owner: e.by, users: Math.min(RULES.cap, e.before + e.pot) }
      case 'launch': return { owner: e.by, users: Math.min(RULES.cap, e.pot) }
      case 'capture': return { owner: e.by, users: Math.min(RULES.cap, e.pot - e.before) }
      case 'hit': return { owner: e.before > e.pot ? t.owner : null, users: e.before - e.pot }
    }
  }

  async function play(before: State, s: State, events: GameEvent[]) {
    const names = hud.names
    hud.prompt('', [])
    for (const e of events) {
      checkAlive()
      switch (e.type) {
        case 'picked':
          sound.pick()
          scene.focus(e.tile, hud.px(190))
          scene.setLit([e.tile])
          hud.setNameable(s, null, e.tile)
          break
        case 'card': {
          const risk = before.deck.filter(c => c === 'crash').length / before.deck.length
          const suspense = before.phase === 'dare' ? 1900 : risk >= 0.18 ? 400 + risk * 2200 : 120
          sound.flip()
          const turnOver = hud.dealCard(e.card, suspense > 300)
          for (let t = 0; t < suspense; t += 620) {
            if (suspense > 300) sound.heartbeat()
            await wait(Math.min(620, suspense - t))
            checkAlive()
          }
          turnOver()
          await wait(170)
          checkAlive()
          if (e.card === 'crash') {
            sound.crash()
            scene.shake(0.5)
            hud.clearEffect()
          } else {
            if (e.card === 'viral') sound.viral()
            else sound.safe(before.drawn.length)
            hud.pot(e.pot, true)
          }
          hud.deck({
            ...s,
            deck: events.some(x => x.type === 'reshuffle') ? before.deck.slice(0, -1) : s.deck,
            phase: e.card === 'crash' ? 'crash' : s.phase,
            crashCards: before.crashCards
          })
          await wait(e.card === 'crash' ? 900 : 260)
          break
        }
        case 'shipping':
          break
        case 'dared':
          sound.dare()
          hud.tokens(s)
          hud.banner(e.by, 'PROVE IT!', `${names[rival(e.by)]} has to flip one more`)
          await wait(1500)
          checkAlive()
          hud.drop('banner')
          break
        case 'proven':
          hud.pot(e.pot, true)
          sound.viral()
          hud.banner(s.active === before.active ? s.active : before.active, 'PROVEN!', `+${RULES.proveBonus} bonus users`)
          await wait(1500)
          checkAlive()
          hud.drop('banner')
          break
        case 'pivoted':
          sound.pivot()
          hud.tokens(s)
          hud.banner(before.active, 'PIVOT!', `${e.pot} users saved. Pick a different market.`)
          await wait(1500)
          checkAlive()
          hud.drop('banner')
          break
        case 'busted':
          sound.bust()
          hud.banner(e.by, 'BUSTED', e.lost ? `${e.lost} users gone. Lesson learned: +1 PROVE IT` : 'Lesson learned: +1 PROVE IT')
          await wait(1500)
          checkAlive()
          hud.drop('banner')
          hud.stage(null)
          scene.focus(null)
          break
        case 'heist':
          hud.banner(e.by, 'CALLED IT!', `${names[e.by]} takes all ${e.users} for ${marketName(s.tiles[e.tile]!.market)}`)
          await wait(1700)
          checkAlive()
          hud.drop('banner')
          break
        case 'landed': {
          hud.stage(null)
          scene.focus(e.tile)
          scene.setLit(null)
          await wait(260)
          checkAlive()
          const t = landing(before, e)
          await scene.land(e.tile, t.owner, t.users, (n, owner) => {
            sound.chip(n)
            hud.count(e.tile, n, owner)
          })
          checkAlive()
          if (e.kind === 'capture') {
            scene.shake(0.25)
            scene.burst(e.tile, '#fff1d6', 30)
          }
          if (!events.some(x => x.type === 'busted')) hud.race(s)
          await wait(350)
          break
        }
        case 'perk':
          sound.deal()
          hud.tokens(s)
          break
        case 'deal':
          sound.deal()
          hud.dealWon(e.slot)
          scene.focus(null)
          hud.banner(e.by, `${money(e.deal.points)} DEAL!`, `${names[e.by]} connected ${marketName(e.deal.a)} and ${marketName(e.deal.b)}`)
          await wait(1800)
          checkAlive()
          hud.drop('banner')
          break
        case 'reshuffle':
          hud.deck({ ...s, phase: 'pick' })
          break
        case 'news': {
          sound.news()
          scene.focus(null)
          scene.setLit(null)
          const foot = once('bust_news')
          hud.news(s, e, foot)
          await wait(foot ? 4600 : 3400)
          checkAlive()
          hud.drop('news')
          scene.sync(s.tiles)
          hud.sync(s)
          if (e.tiles.length) await scene.jolt(e.tiles)
          break
        }
        case 'watch':
          if (e.player === null) break
          sound.alarm()
          hud.race(s)
          hud.banner(e.player, `${names[e.player]} HITS $1B`, `${names[rival(e.player)]}: one turn to drag them back down!`, true)
          await wait(3200)
          checkAlive()
          hud.drop('banner')
          break
        case 'turn':
          hud.stage(null)
          scene.focus(null)
          scene.sync(s.tiles)
          hud.sync(s)
          hud.setNameable(s, null)
          sound.turn()
          hud.turnOf(e.player)
          hud.banner(e.player, names[e.player], s.pot ? `Your move. ${s.pot} already in the pot!` : 'Your move')
          await wait(1350)
          checkAlive()
          hud.drop('banner')
          break
        case 'win':
          break
      }
    }
  }

  async function run(s: State, intro = false): Promise<State | null> {
    checkAlive()
    game = s
    hud.drop('screen')
    hud.show('all')
    hud.view('table')
    hud.turnOf(s.active)
    scene.idle = false
    scene.focus(null)
    hud.sync(s)
    hud.setNameable(s, null)
    hud.prompt('', [])
    await scene.load(s)
    checkAlive()
    if (s.phase === 'pick') {
      const other = rival(s.active)
      if (intro) {
        sound.turn()
        const start = (p: PlayerId) => money(score(s, p))
        hud.banner(s.active, `${hud.names[s.active]} GOES FIRST`, `You start with ${start(s.active)}. ${hud.names[other]} gets ${start(other)} to keep it fair.`, true)
      } else {
        hud.banner(s.active, hud.names[s.active], 'Your move')
      }
      await wait(intro ? 3200 : 1350)
      checkAlive()
      hud.drop('banner')
    }
    while (s.phase !== 'over') {
      const before = s
      const r = apply(s, await nextAction(s))
      s = game = r.state
      if (s.turn > before.turn) writeStorage(ONBOARDED, '1')
      writeStorage(SAVE, JSON.stringify({ state: s, names: hud.names }))
      await play(before, s, r.events)
    }
    removeStorage(SAVE)
    return victory(s)
  }

  const bubbles = (...c: CommandSpec[]) =>
    `<div class="row"><em>SAY</em>${c.map(x => `<div class="say" data-cmd="${x.id}">${x.say}</div>`).join('')}</div>`

  async function victory(s: State): Promise<State | null> {
    const w = s.winner!
    hud.sync(s)
    sound.win()
    scene.confetti(w)
    const deals = s.players[w].deals.length
    hud.banner(w, `${hud.names[w]} WINS`, 'Unicorn status: confirmed', true)
    await wait(3600)
    checkAlive()
    hud.drop('banner')
    scene.confetti(w)
    hud.screen(
      `me p${w}`,
      `<h1>${Hud.esc(hud.names[w])}<br>IS A UNICORN</h1><p>${deals} ${deals === 1 ? 'deal' : 'deals'} closed in ${s.turn} turns. ${Hud.esc(hud.names[rival(w)])} is "exploring new opportunities".</p>${bubbles(CMD.rematch, CMD.newGame)}`
    )
    return (await listen([CMD.rematch, CMD.newGame])) === 'rematch'
      ? newGame(Math.floor(Math.random() * 1e9), rival(w))
      : null
  }

  async function pause() {
    hud.screen('solid', `<h1>PAUSED</h1>${bubbles(CMD.resume, CMD.newGame)}`)
    const id = await listen([CMD.resume, CMD.newGame])
    if (id === 'newgame') {
      hud.screen('solid', `<h1>THROW THIS GAME AWAY?</h1>${bubbles(CMD.yes, CMD.no)}`)
      if ((await listen([CMD.yes, CMD.no])) === 'yes') {
        removeStorage(SAVE)
        throw new Restart()
      }
    }
    hud.drop('screen')
  }

  async function help() {
    hud.screen(
      'solid sheet',
      `<h1>HOW PIVOT! WORKS</h1><section>${SHEET.map(([t, b]) => `<article><h2>${Hud.esc(t)}</h2><p>${b}</p></article>`).join('')}</section>${bubbles(CMD.back)}`
    )
    await listen([CMD.back])
    hud.drop('screen')
  }

  async function premise(): Promise<boolean> {
    const side = (p: PlayerId, name: string) => `<div class="p${p}"><div class="chips">${'<i></i>'.repeat(4)}</div><b>${name}</b></div>`
    hud.screen(
      'solid',
      `<h1>TWO STARTUPS. ZERO CONTROLLERS.</h1>
      <div class="versus">${side(0, 'RED')}<span>VS</span>${side(1, 'BLUE')}<svg width="110" height="70" viewBox="0 0 110 70" aria-hidden="true"><path d="M4 35h92M66 8l30 27-30 27" fill="none" stroke="currentColor" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/></svg><span class="coin">$1B</span></div>
      <p>You play by talking to the TV. Anything in a yellow bubble, you can say right now.</p>
      <div class="row"><em>SAY</em><div class="say" data-cmd="next">NEXT</div><div class="say small" data-cmd="skip">SKIP</div></div>`
    )
    const id = await guided([NEXT, SKIP])
    sound.pick()
    return id === 'next'
  }

  async function askName(p: PlayerId): Promise<string> {
    const seat = p === 0 ? 'LEFT SEAT: YOU\'RE RED' : 'RIGHT SEAT: YOU\'RE BLUE'
    const stuck = 'Hard to hear? Say RANDOM and we\'ll pick a good one.'
    for (let refused = 0; ; refused++) {
      checkAlive()
      const el = hud.screen(
        `me p${p}`,
        `<div class="eyebrow">${seat}</div><h1>NAME YOUR STARTUP</h1><p>${refused >= 2 ? stuck : 'Say a short name out loud.'}</p><div class="heard">...</div><div class="row"><em>OR SAY</em><div class="say" data-cmd="random">RANDOM</div></div>`
      )
      const quiet = setTimeout(() => {
        if (!disposed) el.querySelector('p')!.textContent = stuck
      }, 10_000)
      const text = await withHelp('', () => new Promise<string>((resolve, reject) => {
        dictated = (t) => {
          const name = tidyName(t)
          if (name) resolve(name)
        }
        pending = { ids: new Set(['random']), resolve: () => resolve(randomName().toUpperCase()), reject }
        voice.setGrammar({ mode: 'dictation', commands: [CMD.random] })
      }))
      clearTimeout(quiet)
      dictated = null
      pending = null
      voice.setGrammar(SILENT)
      sound.pick()
      hud.screen(`me p${p}`, `<h1>${Hud.esc(text)}?</h1>${bubbles(CMD.yes, CMD.no)}`)
      if ((await guided([CMD.yes, CMD.no])) === 'yes') return text
    }
  }

  function titleTable() {
    game = null
    hud.show('none')
    hud.view('title')
    scene.idle = true
    scene.focus(null)
    const preview = newGame(Math.floor(Math.random() * 1e9))
    preview.tiles.forEach((t, i) => {
      if (i % 3 !== 1) Object.assign(t, { owner: (i % 2) as PlayerId, users: 1 + ((i * 5) % 6) })
    })
    scene.setLit(null)
    void scene.deal(preview.tiles)
  }

  async function title(): Promise<{ state: State; intro: boolean }> {
    titleTable()
    const teach = (back: boolean) => practice({ scene, hud, guided, play, setGame: (s) => { game = s } }, back)
    const saved = JSON.parse(readStorage(SAVE) ?? 'null') as { state: State; names: [string, string] } | null
    for (;;) {
      checkAlive()
      const known = readStorage(ONBOARDED) === '1'
      const cmds = saved ? [CMD.cont, CMD.newGame, CMD.howTo] : known ? [CMD.start, CMD.howTo] : [CMD.start]
      hud.screen(
        'title',
        `<div><div class="p-logo">PIVOT<i>!</i></div><p>Two rival startups. One couch. Race to $1 billion.</p></div>${bubbles(...cmds)}`
      )
      const id = await withHelp('Say a yellow word, or click it', () => listen(cmds), { ms: 12_000, tip: 'Say a yellow word, or click it' })
      if (id === 'continue' && saved) {
        hud.names = saved.names
        return { state: saved.state, intro: false }
      }

      let lesson = id === 'howto' || !known
      if (lesson) {
        lesson = await premise()
        if (id === 'howto' && saved) {
          hud.names = saved.names
          if (lesson) {
            await teach(true)
            titleTable()
          }
          continue
        }
      }
      hud.names = [await askName(0), await askName(1)]
      if (lesson) await teach(false)
      writeStorage(ONBOARDED, '1')
      return { state: newGame(Math.floor(Math.random() * 1e9), Math.random() < 0.5 ? 0 : 1), intro: !known || id === 'howto' }
    }
  }

  async function gate() {
    hud.show('none')
    hud.view('title')
    scene.idle = true
    void scene.deal(newGame(7).tiles)
    const el = hud.screen('title', '<div class="p-logo">PIVOT<i>!</i></div><button type="button">CLICK ONCE, THEN PUT THE LAPTOP DOWN</button>')
    await new Promise<void>((resolve, reject) => {
      const btn = el.querySelector('button')!
      const onClick = () => {
        abortListeners.delete(abort)
        resolve()
      }
      const abort = () => {
        btn.removeEventListener('click', onClick)
        reject(new Disposed())
      }
      abortListeners.add(abort)
      btn.addEventListener('click', onClick, { once: true })
    })
    checkAlive()
    unlockAudio()
    options.requestFullscreen?.()
    void voice.start()
  }

  async function boot() {
    await document.fonts.ready
    checkAlive()
    await gate()
    for (;;) {
      try {
        const opening = await title()
        let next = await run(opening.state, opening.intro)
        while (next) next = await run(next)
      } catch (e) {
        if (e instanceof Restart) continue
        if (e instanceof Disposed) return
        throw e
      }
    }
  }

  void boot().catch((e) => {
    if (!(e instanceof Disposed)) console.error('PIVOT! error:', e)
  })

  return {
    setMuted(m: boolean) {
      setPivotMuted(m)
    },
    dispose() {
      if (disposed) return
      disposed = true
      pending?.reject(new Disposed())
      pending = null
      dictated = null
      missed = null
      for (const fn of abortListeners) fn()
      abortListeners.clear()
      for (const off of unsub) off()
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      canvas.removeEventListener('click', onCanvasClick)
      voice.stop()
      clearTweens()
      hud.dispose()
      scene.dispose()
      closeAudio()
      host.replaceChildren()
    }
  }
}
