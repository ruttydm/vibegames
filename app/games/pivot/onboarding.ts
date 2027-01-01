/** First-time players: one guided practice turn on the real board and rules, then the deck and deals. */
import { RULES, apply, type Action, type GameEvent, type State } from './engine/engine'
import { PRACTICE, practiceGame } from './engine/practice'
import type { Scene } from './scene/scene'
import { wait } from './scene/tween'
import { Hud } from './ui/hud'
import { sound } from './ui/sound'
import type { CommandSpec } from './voice/types'

export interface Stage {
  scene: Scene
  hud: Hud
  /** Wait for a phrase, pulsing and re-prompting players who go quiet or are not understood. */
  guided(commands: CommandSpec[], urgent?: boolean): Promise<string>
  /** Animate what just happened, exactly as in a real game. */
  play(before: State, after: State, events: GameEvent[]): Promise<void>
  /** Makes clicks on the 3D board land on the practice markets. */
  setGame(s: State): void
}

export const SKIP: CommandSpec = { id: 'skip', say: 'SKIP', aliases: ['skip intro', 'skip it', 'jump in', 'we know how to play'] }
export const NEXT: CommandSpec = { id: 'next', say: 'NEXT', aliases: ['okay', 'got it', 'go on', 'continue'] }
const PLAY: CommandSpec = { id: 'play', say: 'PLAY', aliases: ['start', 'let\'s play', 'let\'s go', 'next', 'got it', 'ready'] }
const BACK: CommandSpec = { id: 'back', say: 'BACK', aliases: ['got it', 'next', 'done'] }
const PUSH: CommandSpec = { id: 'push', say: 'PUSH', aliases: ['again', 'more', 'hit me', 'push it'] }
const SHIP: CommandSpec = { id: 'ship', say: 'SHIP IT', aliases: ['ship', 'stop', 'bank', 'bank it', 'launch it'] }
const PROVE: CommandSpec = { id: 'prove', say: 'PROVE IT!', aliases: ['prove it', 'prove', 'prove that'] }
const PIVOT: CommandSpec = { id: 'pivot', say: 'PIVOT!', aliases: ['pivot'] }

class Skipped extends Error {}

/** `back`: shown from the title while a saved game waits, so it ends by going back there. */
export async function practice({ scene, hud, guided, play, setGame }: Stage, back: boolean): Promise<void> {
  const [red, blue] = hud.names
  let s = practiceGame()
  setGame(s)

  const say = async (commands: CommandSpec[], urgent = false) => {
    const id = await guided(commands, urgent)
    if (id === 'skip') throw new Skipped()
  }
  const act = async (action: Action) => {
    const before = s
    const r = apply(s, action)
    s = r.state
    setGame(s)
    // The practice turn stops here: nobody is up next, and its score never ends a game.
    await play(before, s, r.events.filter(e => e.type !== 'turn' && e.type !== 'watch'))
  }
  const bar = (lead: string, main: CommandSpec[], skip = true) => {
    hud.prompt(lead, main, skip ? [SKIP] : [])
    hud.practiceBadge()
  }

  try {
    // ---- the board
    hud.drop('screen')
    hud.view('coach')
    hud.show(['labels', 'race', 'bar'])
    hud.turnOf(null)
    hud.sync(s)
    hud.setNameable(s, null)
    // Every other tile, so the names stay apart.
    hud.onlyLabels([0, 3, 4, 8, 10, 12, 13, 15, 17])
    hud.stage(null)
    scene.idle = false
    scene.focus(null)
    hud.coach('top wide', 'MARKETS, USERS, AND $1 BILLION', 'Each tile is a weird market. Each chip is a user worth $10M. Hit $1B, and hold it for one rival turn, to win.')
    bar('SAY', [NEXT])
    const dealt = scene.load(s)
    scene.setLit([PRACTICE.space, PRACTICE.crypto])
    await say([NEXT, SKIP])
    await dealt

    // ---- pick
    sound.turn()
    hud.turnOf(0)
    hud.coach('top wide', `${red}, TAKE A PRACTICE TURN`, 'Name any yellow market: yours, or one touching yours. Try launching PIZZA.')
    scene.setLit([PRACTICE.pizza], [PRACTICE.space])
    hud.setNameable(s, [PRACTICE.pizza])
    hud.onlyLabels([PRACTICE.pizza, PRACTICE.space, PRACTICE.crypto])
    bar(`${red}: SAY PIZZA`, [])
    await say([{ id: 'market:pizza', say: 'PIZZA', aliases: ['launch pizza'] }, SKIP])
    hud.drop('coach')
    hud.view('table')
    await act({ type: 'pick', tile: PRACTICE.pizza })

    // ---- push, push, ship
    hud.show(['labels', 'race', 'deck', 'bar'])
    hud.stage(s)
    hud.coach('left', 'BUILD YOUR POT', 'Say PUSH to flip a card. Numbers add users to your pot.')
    bar(`${red}: SAY`, [PUSH])
    await say([PUSH, SKIP])
    await act({ type: 'push' })
    hud.stage(s)
    hud.coach('left', 'PUSH YOUR LUCK', 'Bigger pots grow faster and steal markets, unless a CRASH hits. Push once more.')
    bar(`${red}: SAY`, [PUSH])
    await say([PUSH, SKIP])
    await act({ type: 'push' })
    hud.stage(s)
    hud.coach('left', 'VIRAL DOUBLES IT!', `${s.pot} users = $${s.pot * 10}M. Stop while you're ahead. Say SHIP IT to lock them in.`)
    // No SKIP here: it sounds too much like SHIP.
    bar(`${red}: SAY`, [SHIP], false)
    await say([SHIP])
    await act({ type: 'ship' })

    // ---- the dare
    hud.drop('coach')
    hud.show(['labels', 'race', 'deck', 'bar', 'tokens1'])
    hud.slab('dare', 1, `${Hud.esc(blue)}: CALL THEIR BLUFF!`, PROVE, {
      sub: `Force one more card. Safe = they get +${RULES.proveBonus}. Bust = you steal all ${s.pot}.`,
      foot: `Real game: 5 seconds to shout it. You start with ${RULES.proves}.`,
      corner: SKIP
    })
    await say([PROVE, SKIP], true)
    await wait(260)
    hud.drop('slab')
    await act({ type: 'prove' })

    // ---- the rescue
    hud.show(['labels', 'race', 'deck', 'bar', 'tokens0', 'tokens1'])
    hud.slab('crash', 0, `${Hud.esc(red)}: CRASH! SAVE YOUR ${s.pot} USERS!`, PIVOT, {
      sub: 'A crash wipes out your pot, unless you pivot to a different market.',
      foot: `Real game: 6 seconds to shout it. You start with ${RULES.pivots}.`,
      corner: SKIP
    })
    await say([PIVOT, SKIP], true)
    await wait(260)
    hud.drop('slab')
    await act({ type: 'pivot' })
    hud.stage(null)
    hud.deck(s)
    hud.view('coach')
    scene.focus(null)
    hud.coach('top', 'PIZZA IS BURNT. SEND THEM SOMEWHERE ELSE.', `Say ROBOTS to land all ${s.pot} saved users there.`)
    scene.setLit([PRACTICE.robots], [PRACTICE.space])
    hud.setNameable(s, [PRACTICE.robots])
    hud.onlyLabels([PRACTICE.robots, PRACTICE.pizza, PRACTICE.crypto])
    bar(`${red}: ${s.pot} SAVED! SAY ROBOTS`, [])
    await say([{ id: 'market:robots', say: 'ROBOTS' }, SKIP])
    hud.drop('coach')
    hud.view('table')
    await act({ type: 'pick', tile: PRACTICE.robots })
    await wait(1100)

    // ---- the deck
    hud.turnOf(null)
    hud.setNameable(s, [])
    hud.deck(s)
    hud.spotlight('deck')
    scene.focus(null)
    scene.setLit([])
    hud.coach('center', 'YOU SHARE ONE DECK', 'Flipped cards stay out until someone busts. Every safe card raises the crash risk, for your rival too.', 'Shipping early to leave them a hot deck is a real move.')
    bar('SAY', [NEXT])
    await say([NEXT, SKIP])

    // ---- deals
    const chain = [PRACTICE.space, PRACTICE.robots, PRACTICE.cats]
    hud.show('all')
    hud.deals(s)
    hud.spotlight('deals')
    sound.deal()
    scene.setLit(chain)
    hud.setNameable(s, null)
    hud.coach('low', 'DEALS: CONNECT TWO MARKETS', 'Own an unbroken chain linking both markets on a ticket to bank its bonus cash. First come, first served, and yours for good.')
    bar('SAY', [back ? BACK : PLAY], false)
    void scene.ripple(chain)
    await say([back ? BACK : PLAY])
  } catch (e) {
    if (!(e instanceof Skipped)) throw e
  } finally {
    for (const id of ['coach', 'slab', 'banner']) hud.drop(id)
    hud.spotlight(null)
    hud.stage(null)
    hud.view('table')
  }
}
