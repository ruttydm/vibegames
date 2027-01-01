import { shallowReactive } from 'vue'
import type { SongId } from '~/audio/songs'
import type { Mood } from '../spud/potato'
import { BENCH, COAL, RACKS, STARCH, STATIONS, TOTS, deckOf, type Body, type Part, type StationId } from './plan'
import { BOSS, CHAPTERS, DRAWERS, JUMP_STEAM, type HeavyStarch, type News } from './engine'
import { ACTS, AIMS, BARKS, CALLS, CHEERS, DOWN, LESSON, PART_WORDS, PRAISE, RESULTS, SCENES, SHOUTS, SPEAKERS, WAITING, clipOf, lineAt, sceneLine, type Aim, type Line, type SceneId, type Speaker } from './script'
import { TONES } from './forge'
import { rehearse, say, silence } from './audio'
import { CLIPS } from './voices'

/** The answer to each shell, as a sign above the machine that has to give it */
export const ANSWERS = ['mdi:shield', 'mdi:arrow-up-bold', 'mdi:bullhorn']
export const THINGS = ['Fry lance', 'Mash mortar', 'Tot swarm', 'Coal', 'Heavy Starch']

export interface Caption { name: string; ink: string; text: string; story: boolean }
export interface Sign { id: number; team: number; icon: string; tone: string; /** How much time is left, 1 to 0 */ left: number; near: boolean }
export interface Words {
  caption?: Caption
  shout?: { id: number; text: string; tone: string }
  title?: { act: string; name: string }
  aim?: Aim
  signs: Sign[]
  /** Drawers broken, of how many */
  pips?: { now: number; of: number }
  /** The laptop's top edge calls: look up! */
  look: boolean
  note: string
  /** Who is who, over the machines */
  names: boolean
  skips: [boolean, boolean] | undefined
  bench?: { parts: Part[]; point: number; chooser: number; taken?: Part }
}

interface Screens {
  /** This screen shows the world: it says the lines, and plays the horns and the music. */
  world: () => boolean
  /** This screen is a laptop: it plays what your own hands do. */
  hands: () => boolean
  me: () => number
  sfx: (name: string) => void
  song: (id?: SongId) => void
  speak: (who: Speaker, mood: Mood, seconds: number) => void
}

/** Turns what happens in the engine into words and sounds. Every screen has one, and each says only what belongs there. */
export class Announcer {
  readonly words: Words = shallowReactive({ signs: [], look: false, note: '', names: false, skips: undefined })
  private said = ''
  private barkOver = 0
  private barkNext = 0
  private shoutOver = 0
  private noteOver = 0
  private lookOver = 0
  private titleOver = 0
  private serial = 0
  private act = -1
  private song = ''
  private told = new Set<string>()
  private doing = ''
  private hinted = 0
  private stepped = 0
  private waits = 0
  private dozed = false
  private turns = 0
  private halted = false

  constructor(private on: Screens) {}

  /** Gets the recordings in: the next scene first, then what they shout in a fight, then the rest of the story. */
  prepare(first: SceneId) {
    const ids = Object.keys(SCENES) as SceneId[], from = ids.indexOf(first), files = (lines: Line[]) => lines.flatMap(([who, text]) => clipOf(who, text)?.[0] ?? [])
    rehearse([...new Set([...files(SCENES[first]), ...files(LESSON), ...ids.slice(from + 1).flatMap(id => files(SCENES[id])), ...Object.values(CLIPS).map(([file]) => file)])])
  }
  /** Out loud, on the screen that has the sound. Gives back how many seconds it takes. */
  private voice(who: Speaker, text: string) {
    const clip = clipOf(who, text), seconds = clip ? clip[1] / 30 : text.length * .055 + .5
    if (clip && this.on.world()) say(clip[0], seconds)
    return seconds
  }
  private shout(key: keyof typeof SHOUTS, tone = '#ffc629', seconds = 1.9, loud = true) {
    this.cry(SHOUTS[key], tone, seconds)
    const calls = CALLS[key]
    if (calls && loud) this.voice('narrator', calls[this.turns++ % calls.length]!)
  }
  private cry(text: string, tone: string, seconds: number) {
    this.words.shout = { id: ++this.serial, text, tone }
    this.shoutOver = performance.now() + seconds * 1000
  }
  note(text: string, seconds = 3) {
    this.words.note = text
    this.noteOver = performance.now() + seconds * 1000
  }
  private once(key: string, text: string) {
    if (this.told.has(key)) return
    this.told.add(key)
    this.note(text, 4.5)
  }
  private say([who, text, mood]: Line, story: boolean) {
    this.words.caption = { ...SPEAKERS[who], text, story }
    const seconds = this.voice(who, text)
    this.on.speak(who, mood, seconds)
    return seconds
  }
  /** Says whether somebody said something. */
  private bark(list: string, who: Speaker, chance = 1) {
    const now = performance.now()
    if (now < this.barkNext || this.words.shout || Math.random() > chance) return false
    const all = BARKS[list]!, [text, mood] = all[Math.floor(Math.random() * all.length)]!, seconds = this.say([who, text, mood], false)
    this.barkOver = now + seconds * 1000 + 300
    this.barkNext = this.barkOver + 2600
    return true
  }

  tell(n: News, game: HeavyStarch) {
    const { world, hands, sfx } = this.on, me = this.on.me(), mine = n.team === me && hands(), name = (team: number) => team ? 'russet' : 'kip', kind = n.kind ?? 0
    const out = (sound: string) => world() && sfx('heavystarch.' + sound), own = (sound: string) => mine && sfx('heavystarch.' + sound)
    switch (n.type) {
      case 'wind': {
        if (kind === STARCH) {
          out('look4')
          break
        }
        const atUs = game.shots.some(s => s.from === n.team && s.to <= 1 && !s.kind2 && s.wind > 0)
        if (atUs) out('look' + kind)
        if (n.team > 1) {
          // The county says sorry, or the storyteller says what to do. The words on the screen always do.
          const sorry = n.team === BOSS && game.phase !== 'lesson' && this.bark('appraiser_attack', 'appraiser', .45)
          if (n.team === BOSS && game.phase !== 'lesson') out('ding')
          this.shout((['fry', 'mash', 'tots'] as const)[kind]!, TONES[kind], 1.9, !sorry && game.phase !== 'lesson')
        }
        break
      }
      case 'launch':
        out('launch' + kind)
        own('trigger')
        break
      case 'hit':
        out('hit' + kind)
        if (!world() && (mine || game.giant)) sfx('heavystarch.hit' + kind)
        if (mine) this.once('hit', 'Your machine is hit. Stand at the damage and hold E.')
        if (game.phase === 'duel') {
          if (Math.random() < .5) this.bark(name(n.team) + '_hit', name(n.team), .8)
          else if (n.by !== undefined && n.by <= 1) this.bark(name(n.by) + '_lands', name(n.by), .8)
        }
        break
      case 'block':
      case 'dodge':
      case 'melt':
        out(n.type)
        if (!world()) own(n.type)
        if (game.phase === 'duel') this.bark(name(n.team) + '_block', name(n.team), .35)
        break
      case 'clash':
        out('melt')
        break
      case 'vent':
        out('vent')
        if (!world()) own('vent')
        break
      case 'padjump':
        out('hop')
        if (!world()) own('hop')
        break
      case 'landed':
        out('land')
        if (!world()) own('land')
        break
      case 'hay': out('hay'); break
      case 'bite':
        out('bite')
        if (mine) this.once('bite', 'A drone bites you. Only your brother can shoot it off.')
        break
      case 'drone': out('drone'); break
      case 'dronedown':
        out('dronedown')
        if (n.by !== undefined && n.by !== n.team) this.bark(name(n.team) + '_coop', name(n.team), .4)
        break
      case 'bonk':
        out('bonk')
        if (n.by === me && hands()) this.note('No drone at that height. Aim with W and S.')
        break
      case 'carrierhit': out('carrierhit'); break
      case 'drawer':
        out('drawer')
        if (game.working(me, 'cannon')) this.lookOver = performance.now() + 1400
        break
      case 'drawerhit':
        out('drawerhit')
        this.shout('won', TONES[kind], 1.5, !(Math.random() < .5 ? this.bark('appraiser_hurt', 'appraiser') : this.bark(name(n.team) + '_boss', name(n.team))))
        break
      case 'wrong':
        out('bonk')
        if (mine) this.note('Missed. Match the drawer’s colour and its height.')
        break
      case 'starch': out('hit1'); out('blown'); break
      case 'crank': out('crank'); break
      case 'ko': out('ko'); break
      case 'part': {
        out('part')
        const { by, note } = PART_WORDS[BENCH.flat()[kind]!]
        this.say([by, note, 'smug'], false)
        this.barkOver = performance.now() + 4000
        break
      }
      case 'beat':
        if (kind) out('beat')
        if (kind === 4) this.shout('first', undefined, undefined, false)
        if (LESSON[kind]) {
          this.barkOver = performance.now() + this.say(LESSON[kind]!, false) * 1000 + 900
          this.barkNext = this.barkOver + 1000
        }
        break
      case 'blown':
        out('blown')
        own('blown')
        if (mine) this.note('The boiler blew. The whistle cools it down.')
        break
      case 'hot':
        if (mine || game.giant) sfx('heavystarch.hot')
        if (mine) this.note('The boiler runs hot. Blow the whistle.', 2)
        break
      case 'nosteam':
        own('nosteam')
        if (mine) this.note('Out of steam. Put coal in the boiler.')
        break
      case 'aim':
        if (game.phase === 'pick') out('aim')
        else own('aim')
        break
      case 'load':
      case 'swap':
        own('load')
        if (mine && game.phase !== 'lesson') this.once('load', kind === STARCH ? '' : 'Loaded. Hold E to fire, or aim with W and S.')
        break
      case 'caughtshell': own('pick'); break
      case 'pass': if (hands()) sfx('heavystarch.pass'); break
      case 'boom': own('boom'); break
      case 'pick': case 'drop': case 'feed': case 'fixing': case 'fixed': case 'throw': case 'catch': case 'floored': own(n.type); break
      case 'phase': this.turned(game); break
    }
  }

  /** A new part of the story */
  private turned(game: HeavyStarch) {
    if (game.phase === 'duel') this.shout('duel')
    else if (game.phase === 'raid') this.shout(game.wave > 3 ? 'carrier' : 'drones')
    else if (game.phase === 'stand') this.shout('crank')
    else if (game.phase === 'boss') this.shout((['boss', 'hatch', 'swap', 'both', 'together'] as const)[game.bossPhase]!)
    this.words.note = ''
    if (game.phase === 'scene') this.words.shout = undefined
    // Whoever skips a scene also skips what they were saying.
    if (game.phase === 'scene' || game.phase === 'pick') silence()
    if (game.phase === 'over') this.voice('narrator', RESULTS.end)
  }

  /** Once per frame */
  frame(game: HeavyStarch, now: number) {
    const { words: w } = this, me = this.on.me(), { phase } = game
    // ------------------------------------------------------------ the story
    const scene = phase === 'scene' ? sceneLine(game.scene, game.t) : phase === 'down' ? lineAt(DOWN, game.t, 10) : undefined
    if (scene) {
      const key = game.scene + phase + game.step + scene.i
      if (scene.line && key !== this.said) {
        this.said = key
        this.say(scene.line, true)
      } else if (!scene.line && w.caption) w.caption = undefined
      if (phase === 'scene' && game.scene === 'clamp' && game.t > 86 && game.t < 92 && !this.told.has('clang' + game.step)) {
        this.told.add('clang' + game.step)
        this.shout('clamp', '#fff1d0', 1.6)
        if (this.on.world()) this.on.sfx('heavystarch.clamp')
      }
    } else if (w.caption && (w.caption.story || now > this.barkOver)) w.caption = undefined
    if (w.shout && now > this.shoutOver) w.shout = undefined
    if (w.note && now > this.noteOver) w.note = ''
    // ------------------------------------------------------------ act titles
    if (game.act !== this.act) {
      this.act = game.act
      if (game.act) {
        w.title = { act: `Act ${game.act}`, name: CHAPTERS[game.act]! }
        this.titleOver = now + 3200
        this.voice('narrator', ACTS[game.act]!)
      }
    }
    if (w.title && now > this.titleOver) w.title = undefined
    // ------------------------------------------------------------ what to do
    const aim = this.aim(game, me)
    if (aim?.laptop !== w.aim?.laptop || aim?.tv !== w.aim?.tv) w.aim = aim
    if (phase === 'lesson') this.cheer(game, now)
    w.names = (phase === 'lesson' && !game.beat) || (phase === 'duel' && game.t < 170)
    // ------------------------------------------------------------ signs over the machines
    const signs: Sign[] = []
    for (const s of game.shots) {
      if (s.to > 1 || s.kind2 || s.kind > TOTS) continue
      // In a duel you have to read the cannon yourself. The sign comes when the shell flies.
      if (game.duelling && s.wind > 0) continue
      const whole = s.windFor + s.flight, left = Math.max(0, 1 - (s.windFor - s.wind + s.t) / whole)
      signs.push({ id: s.id, team: s.to, icon: ANSWERS[s.kind]!, tone: TONES[s.kind]!, left, near: left < .3 })
    }
    if (signs.length || w.signs.length) w.signs = signs
    const need = phase === 'boss' ? DRAWERS[game.bossPhase]! : 0
    const pips = need > 1 ? { now: Math.min(need, game.broken), of: need } : undefined
    if (pips?.now !== w.pips?.now || pips?.of !== w.pips?.of) w.pips = pips
    const threat = phase === 'scene' ? undefined : game.threat(me)
    w.look = !!threat && threat.wind > 0 || now < this.lookOver
    if (phase === 'pick') w.bench = { parts: [...game.bench], point: game.point, chooser: game.chooser, taken: game.clock ? game.machines[game.chooser]!.parts.at(-1) : undefined }
    else if (w.bench) w.bench = undefined
    const skips = phase === 'scene' ? game.pilots.map((p, team) => p.skip || !game.awake(team)) as [boolean, boolean] : undefined
    if (skips?.join() !== w.skips?.join()) w.skips = skips
    // ------------------------------------------------------------ sounds that aren't events
    if (game.paused !== this.halted) {
      this.halted = game.paused
      if (game.paused && this.on.world()) silence()
    }
    const song = game.paused ? undefined : this.tune(game)
    if ((song ?? '') !== this.song) {
      this.song = song ?? ''
      this.on.song(song)
    }
    if (this.on.hands()) {
      const p = game.pilots[me]!
      if (p.act && p.act !== this.doing) this.on.sfx('heavystarch.trigger')
      this.doing = p.act
      const dozing = p.human && !game.awake(me) && !game.paused
      if (dozing) this.note('The computer took over. Press anything to play again.')
      else if (this.dozed) this.note('')
      this.dozed = dozing
      if (!dozing && p.stuck > 240 && game.goal(me) && now > this.hinted) {
        this.hinted = now + 5000
        this.on.sfx('heavystarch.guide')
      }
    }
    if (this.on.world() && now > this.stepped && ['raid', 'boss', 'duel'].includes(phase) && !game.paused) {
      this.stepped = now + (phase === 'duel' ? 1150 : 820)
      this.on.sfx('heavystarch.step')
    }
  }
  /** Play the song again, for instance after another screen took over or gave back the sound. */
  again() {
    this.song = ''
  }
  private tune(game: HeavyStarch): SongId | undefined {
    if (!this.on.world()) return undefined
    if (game.phase === 'over') return undefined
    if (game.phase === 'scene' && game.scene === 'epilogue') return 'heavystarchhome'
    if (game.phase === 'boss' && game.music > 0 && game.broken < DRAWERS[game.bossPhase]!) return 'heavystarchhold'
    if (game.phase === 'scene' && game.scene === 'clamp') return game.t < 88 ? undefined : 'heavystarchhome'
    if (game.phase === 'scene' && (game.scene.startsWith('duel2_') && game.scene !== 'duel2_intro')) return 'heavystarchstand'
    return (['heavystarchyard', 'heavystarchduel', 'heavystarchraid', 'heavystarchduel', 'heavystarchstand', 'heavystarchboss'] as const)[game.phase === 'pick' ? 0 : game.act]
  }
  /** Practice: a word for the quick one who waits, and one for both when the beat is done */
  private cheer(game: HeavyStarch, now: number) {
    const [a, b] = game.done
    if (a && b) {
      const key = 'well' + game.beat
      if (!this.told.has(key) && (game.beat < 4 || game.machines.some(m => m.damage.length))) {
        this.cry(PRAISE[game.beat]!, '#fff1d0', 1.5)
        this.voice('narrator', CHEERS[game.beat]!)
      }
      this.told.add(key)
    }
    if (a === b) this.waits = 0
    else if (!this.waits) this.waits = now + 3500
    else if (now > this.waits && !this.told.has('waits' + game.beat)) {
      this.told.add('waits' + game.beat)
      this.barkOver = now + this.say(WAITING[a ? 0 : 1], false) * 1000 + 500
    }
  }
  private aim(game: HeavyStarch, me: number): Aim | undefined {
    const { phase } = game
    if (phase === 'lesson') {
      const { laptop, tv } = AIMS.lesson[game.beat]!, p = game.pilots[me]!
      if (game.done[me] && !(game.done[0] && game.done[1])) return { laptop: AIMS.done, tv }
      const step = game.beat === 2 ? game.fed[me] ? 2 : p.hands === COAL ? 1 : 0 : game.machines[me]!.loaded.length ? 2 : p.hands !== null ? 1 : 0
      return { laptop: laptop[Math.min(step, laptop.length - 1)]!, tv }
    }
    if (phase === 'duel') return game.duelling === 2 ? AIMS.duel2 : AIMS.duel1
    if (phase === 'raid') return game.wave > 3 ? AIMS.carrier : AIMS.raid
    if (phase === 'stand') return AIMS.stand
    if (phase === 'boss') return game.bossPhase === 4 ? AIMS.final : game.bossPhase === 3 ? AIMS.both : game.working(me, 'cannon') ? AIMS.shoot : AIMS.supply
  }
}

export interface Prompt { key: 'WASD' | 'E' | 'F' | 'Space' | 'W S'; hold: boolean; text: string; /** Progress, 0 to 1 */ k: number; second?: { key: string; text: string } }
/** What your hands can do right here */
export function prompt(game: HeavyStarch, team: number, b: Body): Prompt | undefined {
  const p = game.pilots[team]!, m = game.machines[team]!, deck = deckOf(b.y), c = game.core(team)
  if (b.stun > 0 || !b.ground || !game.awake(team) || !['lesson', 'duel', 'raid', 'stand', 'boss'].includes(game.phase)) return
  const at = (id: StationId) => STATIONS[id].deck === deck && Math.abs(STATIONS[id].x - b.x) <= STATIONS[id].reach
  const press = (text: string, key: Prompt['key'] = 'E'): Prompt => ({ key, hold: false, text, k: 0 }), hold = (text: string, k = 0): Prompt => ({ key: 'E', hold: true, text, k })
  const hurt = m.damage.filter(d => d.deck === deck && Math.abs(d.x - b.x) < 1.5).sort((d, e) => Math.abs(d.x - b.x) - Math.abs(e.x - b.x))[0]
  if (hurt) return hold({ fire: 'Put out the fire', leak: 'Fix the pipe', goo: 'Scrape off the mash' }[hurt.kind], p.act === 'fix' ? p.hold : 0)
  if (p.hands === null) {
    const loose = m.items.find(i => Math.abs(i.x - b.x) < 1.1 && Math.abs(i.y - b.y) < 1.9)
    if (loose) return press(`Pick up ${THINGS[loose.thing]!.replace('Heavy', 'the Heavy').replace(/^[FMTC]/, s => s.toLowerCase())}`)
    const kind = RACKS.findIndex(id => at(id) && game.usable(team, id))
    if (kind >= 0) return m.rack[kind as 0] > 0 ? undefined : press(THINGS[kind]! + ' shell')
    if (at('coal') && game.usable(team, 'coal')) return press('Take coal')
  }
  if (p.hands === COAL && at('boiler') && game.usable(team, 'boiler')) return press('Feed the boiler')
  if (at('cannon') && game.usable(team, 'cannon')) {
    const aim = { key: 'W S', text: 'Aim' }
    if (p.hands !== null && p.hands !== COAL) return { ...press(m.loaded.length ? 'Swap shells' : 'Load'), second: aim }
    if (game.phase === 'boss' && game.bossPhase === 4 && game.machines.some(m => m.loaded[0] === STARCH)) return hold('Fire together', game.trigger)
    if (m.loaded.length) return { ...(m.cool > 0 ? press('Cooling down') : hold('Fire', p.act === 'fire' ? p.hold : 0)), second: aim }
  }
  if (at('shield') && game.usable(team, 'shield')) return hold('Shield', p.act === 'shield' ? c.shield : 0)
  if (at('whistle') && game.usable(team, 'whistle')) return hold('Blow the whistle', p.act === 'whistle' ? p.hold : 0)
  if (at('hatch') && game.phase === 'stand') return hold('Crank', game.winch)
  if (at('pad') && game.usable(team, 'pad')) return c.steam < JUMP_STEAM && !game.has(team, 'springs') ? press('No steam: feed the boiler', 'Space') : press('Jump', 'Space')
  if (p.hands !== null && game.open && p.hands !== STARCH && deck === 1 && b.face === 1 && b.x > 8) return press('Throw', 'F')
  // Nobody has told them yet that they can walk.
  if (game.phase === 'lesson' && !game.beat && !game.done[team] && p.hands === null && !m.loaded.length) return press('Walk and climb', 'WASD')
}
