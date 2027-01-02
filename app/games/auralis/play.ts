import type { InjectionKey, ShallowRef } from 'vue'
import type { Report } from './away'
import { beastOf, beastsOf } from './content/beasts'
import { itemOf, type ClassId } from './content/items'
import { CHARTS } from './content/places'
import { SKILLS, skillOf } from './content/skills'
import { folkOf, type Quest, type Step } from './content/story'
import type { ZoneId } from './content/zones'
import { isReady, running, stepOf, type Thanks } from './errands'
import type { Actor, Beat } from './fight'
import type { Hero } from './hero'
import { alongPath, lengthOf, type At } from './roads'
import { NODE_REST } from './rules'
import type { Ask, FightNews, ForHire, Mate, News, Other, Summary, Walk } from './talk'

/** This browser's side of the world: what the server told us, and how to ask for something. */
type Of<T extends News['t']> = Extract<News, { t: T }>
export interface Fighting extends FightNews { /** When each of my moves is ready, by the clock of the fight */ over?: Of<'over'>; clock: () => number }
export interface Note { id: number; text: string; bad: boolean; items?: [id: string, n: number][] }
export type Listener = (beat: Beat, actors: Actor[]) => void
const SAVE = 'vibegames.auralis'
/** Who this tab was, while it goes to a new version */
const INSIDE = 'vibegames.auralis.inside'

export function playAuralis() {
  const { account } = usePlayer()
  const plays = usePlays()
  const phase = ref<'looking' | 'door' | 'world' | 'gone'>('looking')
  const why = ref<Of<'gone'>['why']>()
  const heroes = shallowRef<Summary[]>([]), named = ref<string>(), shut = ref(false), guest = ref(false)
  const hero = shallowRef<Hero>() as ShallowRef<Hero>
  const you = ref('')
  const state = shallowRef<Omit<Of<'state'>, 't'>>({ doing: 'idle', hp: 1, mp: 1, at: [0.5, 0.5], now: 0 })
  const walk = shallowRef<Walk>()
  const others = shallowReactive(new Map<string, Other>())
  const says = shallowReactive(new Map<string, { n?: number; mood?: number; until: number }>())
  const fight = shallowRef<Fighting>()
  /** Goes up with every beat, for what has to be drawn again */
  const beatCount = ref(0)
  const notes = ref<Note[]>([])
  const away = shallowRef<Report>(), thanks = shallowRef<Thanks>(), forged = shallowRef<Of<'forged'>>()
  const party = shallowRef<Mate[]>([]), inn = shallowRef<ForHire[]>(), bell = shallowRef<Of<'bell'>>(), games = shallowRef<Of<'games'>>(), market = shallowRef<Of<'market'>>(), clans = shallowRef<Of<'clans'>>()
  const asked = shallowRef<Of<'asked'>>()
  const online = ref(false)
  let socket: WebSocket | undefined, offset = 0, retry: ReturnType<typeof setTimeout> | undefined, closed = false, tries = 0, counter = 0, ping: ReturnType<typeof setInterval> | undefined, zoneWas: ZoneId | undefined
  /** Who we came in as, to come back as the same after the line broke */
  let entered: Extract<Ask, { do: 'enter' }> | undefined
  /** The bell that we heard already */
  let rung = 0
  const listeners = new Set<Listener>()
  /** What the sound has to do */
  const sounds = new Set<(what: string) => void>()
  const hear = (what: string) => sounds.forEach(play => play(what))

  const serverNow = () => Date.now() + offset
  const sealed = () => {
    try {
      return localStorage.getItem(SAVE) ?? undefined
    } catch {
      return undefined
    }
  }
  const keep = (data?: string) => {
    try {
      if (data) localStorage.setItem(SAVE, data)
      else localStorage.removeItem(SAVE)
    } catch {
      note('This browser keeps nothing, so your hero is gone when you leave. Turn on storage, or make an account.', true)
    }
  }
  const say = (ask: Ask) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(ask))
  }
  function note(text: string, bad = false, items?: Note['items']) {
    const one = { id: ++counter, text, bad, items }
    notes.value = [...notes.value.slice(-3), one]
    setTimeout(() => notes.value = notes.value.filter(other => other.id !== one.id), bad ? 5000 : 3800)
  }

  /** The page loads again in the new version. It should walk on, and not stand at the door. */
  function inside(who?: ClassId) {
    try {
      if (who) return void sessionStorage.setItem(INSIDE, JSON.stringify({ who, at: Date.now() }))
      const was = JSON.parse(sessionStorage.getItem(INSIDE) ?? 'null')
      sessionStorage.removeItem(INSIDE)
      if (was && Date.now() - was.at < 60000) return was.who as ClassId
    } catch {
      // Then they press Play.
    }
  }
  function open() {
    clearTimeout(retry)
    if (closed) return
    const who = entered ? undefined : inside()
    if (who) entered = { do: 'enter', who }
    const line = socket = new WebSocket(socketUrl('/auralis'))
    line.onopen = () => {
      if (line !== socket) return
      online.value = true
      if (entered) say({ ...entered, sealed: sealed() })
      else say({ do: 'hello', sealed: sealed() })
    }
    line.onmessage = (event) => {
      if (line === socket) read(JSON.parse(event.data))
    }
    line.onclose = () => {
      if (line !== socket) return
      online.value = false
      if (closed || phase.value === 'gone') return
      retry = setTimeout(open, Math.min(8000, 400 * 2 ** tries++))
    }
  }
  function read(news: News) {
    switch (news.t) {
      case 'heroes':
        heroes.value = news.list
        named.value = news.account
        shut.value = !!news.shut
        // Back at the door: whoever we were isn't there.
        entered = undefined
        phase.value = 'door'
        return
      case 'in': {
        tries = 0
        you.value = news.you
        offset = news.now - Date.now()
        hero.value = news.hero
        guest.value = !!news.guest
        zoneWas = news.hero.zone
        others.clear()
        fight.value = undefined
        walk.value = undefined
        // What is still true of these comes right after this.
        party.value = []
        bell.value = undefined
        phase.value = 'world'
        entered = { do: 'enter', who: news.hero.who }
        plays.begin('auralis', news.you)
        ping ??= setInterval(() => !document.hidden && Date.now() - touched < 120000 && say({ do: 'here' }), 60000)
        return
      }
      case 'hero': {
        const before = hero.value, next = { ...before, ...news.part }
        for (const key of news.gone ?? []) Reflect.deleteProperty(next, key)
        hero.value = next
        if (next.level > before.level) hear('level')
        return
      }
      case 'state':
        offset = news.now - Date.now()
        state.value = news
        if (news.doing !== 'walk') walk.value = undefined
        if (hero.value.zone !== zoneWas) {
          zoneWas = hero.value.zone
          if (zoneWas !== 'town') plays.mark(zoneWas)
          hear('zone')
        }
        return
      case 'walk':
        if (news.id === you.value) walk.value = news.walk
        return
      case 'around':
        if (news.all) others.clear()
        for (const id of news.gone ?? []) others.delete(id)
        for (const one of news.people) others.set(one.id, one)
        return
      case 'fight': {
        const began = performance.now() - news.fight.t
        fight.value = { ...news.fight, clock: () => performance.now() - began }
        hear(news.fight.kind === 'boss' || news.fight.lair ? 'boss' : 'fight')
        return
      }
      case 'beats': return beats(news.beats)
      case 'over':
        if (fight.value) fight.value = { ...fight.value, over: news }
        hear(news.won ? 'won' : 'lost')
        if (news.loot?.levels) plays.mark('level')
        return
      case 'picked':
        note('', false, news.items)
        return hear('pick')
      case 'thanks':
        thanks.value = news.thanks
        if (news.thanks.quest === 'arena4') plays.mark('ninth')
        return hear('quest')
      case 'forged':
        forged.value = news
        return hear(news.what === 'bad' ? 'forge.bad' : 'forge.good')
      case 'away': return void (away.value = news.report)
      case 'note': return note(news.text, !!news.bad)
      case 'say': {
        says.set(news.id, { n: news.n, mood: news.mood, until: Date.now() + 5000 })
        setTimeout(() => (says.get(news.id)?.until ?? 0) <= Date.now() && says.delete(news.id), 5100)
        return
      }
      case 'asked':
        asked.value = news
        setTimeout(() => asked.value === news && (asked.value = undefined), 38000)
        return hear('asked')
      case 'party': return void (party.value = news.people)
      case 'inn': return void (inn.value = news.list)
      case 'bell':
        if (news.starts !== rung) hear('bell')
        rung = news.starts
        return void (bell.value = news)
      case 'quiet': return void (bell.value = undefined)
      case 'games': return void (games.value = news)
      case 'market': return void (market.value = news)
      case 'clans': return void (clans.value = news)
      case 'sealed': return keep(news.data)
      case 'gone':
        why.value = news.why
        plays.leave()
        if (news.why === 'moved') {
          // A new version is live. We go there, and the server there knows the hero already.
          phase.value = 'looking'
          inside(entered?.who)
          void movedOn('/games/auralis?play=1').then((moved) => {
            if (!moved) retry = setTimeout(open, 1500)
          })
        } else phase.value = 'gone'
    }
  }
  /** What happened in the fight, in the numbers on the screen too */
  function beats(list: Beat[]) {
    const now = fight.value
    if (!now) return
    const of = (id: string) => now.actors.find(one => one.id === id)
    for (const beat of list) {
      if (beat.k === 'hit' || beat.k === 'burn' || beat.k === 'heal') of(beat.to)!.hp = beat.hp
      else if (beat.k === 'down') Object.assign(of(beat.to)!, { hp: 0, cast: undefined, states: [] })
      else if (beat.k === 'up') of(beat.to)!.hp = Math.round(of(beat.to)!.stats.health * 0.2)
      else if (beat.k === 'cast') of(beat.a)!.cast = { move: beat.m, ends: beat.t + beat.for, to: beat.to }
      else if (beat.k === 'stop') of(beat.to)!.cast = undefined
      else if (beat.k === 'do') {
        const one = of(beat.a)!, move = one.moves.find(move => move.id === beat.m)
        one.cast = undefined
        one.mp = beat.mp
        if (move) one.ready[move.id] = beat.t + move.cool * 1000 * (one.gifts?.includes('ninth') ? 0.8 : 1)
        if (one.want === beat.m) one.want = undefined
      } else if (beat.k === 'sip') {
        const one = of(beat.a)!
        Object.assign(one, { hp: beat.hp, mp: beat.mp, drank: beat.t })
        if (one.belt) one.belt[beat.what]--
      } else if (beat.k === 'on') {
        const one = of(beat.to)!
        one.states = [...one.states.filter(other => other.state !== beat.s), { state: beat.s, until: beat.t + beat.for, n: 0, by: '', at: 0 }]
      } else if (beat.k === 'off') {
        const one = of(beat.to)!
        one.states = one.states.filter(other => other.state !== beat.s)
      } else if (beat.k === 'join') now.actors.push(beat.actor)
      else if (beat.k === 'angry') of(beat.to)!.angry = true
      for (const listen of listeners) listen(beat, now.actors)
    }
    beatCount.value++
  }

  let touched = Date.now()
  /** Somebody is there */
  const touch = () => {
    const before = touched
    touched = Date.now()
    if (touched - before > 60000) say({ do: 'here' })
  }
  onScopeDispose(() => {
    closed = true
    clearTimeout(retry)
    clearInterval(ping)
    socket?.close()
    plays.leave()
  })
  // Somebody made an account, or logged in or out: come in again as who they are now.
  watch(() => account.value?.name, (now, before) => {
    if (now === before || phase.value === 'looking') return
    entered = phase.value === 'world' && now && !before && hero.value ? { do: 'enter', who: hero.value.who } : undefined
    if (!entered) phase.value = 'looking'
    socket?.close()
    tries = 0
    setTimeout(open, 300)
  })
  // Hunting behind another screen is no play of yours.
  watch(() => state.value.hunt && Date.now() - touched > 300000, on => plays.rest('dozing', !!on))

  /** Where I am right now, halfway a walk too */
  const here = (): At => {
    const one = walk.value
    return one ? alongPath(one.path, lengthOf(one.path) * Math.min(1, Math.max(0, (serverNow() - one.since) / one.long))) : state.value.at
  }
  const where = (other: Other): At => other.walk ? alongPath(other.walk.path, lengthOf(other.walk.path) * Math.min(1, Math.max(0, (serverNow() - other.walk.since) / other.walk.long))) : other.at
  const me = computed(() => {
    void beatCount.value
    return fight.value?.actors.find(one => one.id === you.value)
  })
  function leave() {
    fight.value = undefined
    entered = undefined
    plays.leave()
    socket?.close()
    phase.value = 'looking'
    setTimeout(open, 200)
  }
  return {
    phase, why, heroes, named, shut, guest, hero, you, state, walk, others, says, fight, beatCount, notes, away, thanks, forged, party, inn, bell, games, market, clans, asked, online, account,
    me, here, where, serverNow, say, note, open, leave, touch,
    /** In by choosing a hero, or with a new one */
    enter: (who: Hero['who'], fresh?: { look: 'm' | 'f'; name: string }) => {
      entered = { do: 'enter', who, ...fresh }
      say({ ...entered, sealed: sealed() })
    },
    forget: (who: Hero['who']) => {
      if (!named.value || heroes.value.find(one => one.who === who)?.guest) {
        keep()
        say({ do: 'hello' })
      } else say({ do: 'forget', who })
    },
    again: () => {
      phase.value = 'looking'
      tries = 0
      open()
    },
    on: (listener: Listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    sound: (play: (what: string) => void) => {
      sounds.add(play)
      return () => void sounds.delete(play)
    },
    hear
  }
}
export type Auralis = ReturnType<typeof playAuralis>
export const AURALIS: InjectionKey<Auralis> = Symbol('auralis')
export const useAuralis = () => inject(AURALIS)!

// Little things that several screens need
/** The place of a skill's picture in its sheet */
export const skillPicture = (id: string) => {
  const who = (Object.keys(SKILLS) as (keyof typeof SKILLS)[]).find(who => SKILLS[who].some(skill => skill.id === id))
  return who && { sheet: `skills/${who}`, i: SKILLS[who].findIndex(skill => skill.id === id) }
}
export const moveName = (actor: Actor | undefined, id: string) => actor?.moves.find(move => move.id === id)?.name ?? skillOf(id)?.name ?? ''

/** What a step asks, and where that is */
export interface Errand { quest: Quest; i: number; text: string; have: number; of: number; zone?: ZoneId; place?: string; hunt?: string; tab?: 'forge' | 'beasts' }
export function stepNow(hero: Hero, quest: Quest): Errand {
  const back = quest.to ?? quest.who, ready = isReady(hero, quest), at = (who: string) => ({ zone: folkOf(who)!.zone, place: folkOf(who)!.zone === 'town' ? 'town:' + who : folkOf(who)!.zone + ':camp' })
  if (ready) {
    const i = quest.steps.length - 1, talk = quest.steps[i]!
    return { quest, i, text: talk.do === 'talk' ? talk.say : `Go back to ${folkOf(back)!.name}`, have: 0, of: 1, ...at(back) }
  }
  const i = quest.steps.findIndex((step, i) => step.do !== 'talk' && stepOf(hero, quest, i)[0] < stepOf(hero, quest, i)[1]), step: Step & { say: string } = quest.steps[i]!, [have, of] = stepOf(hero, quest, i), errand = { quest, i, text: step.say, have, of }
  if (step.do === 'win') {
    const beast = beastOf(step.beast)!
    return { ...errand, zone: beast.zone, place: `${beast.zone}:${beast.id}`, hunt: beast.id }
  }
  if (step.do === 'go') return { ...errand, zone: step.place.split(':')[0] as ZoneId, place: step.place }
  if (step.do === 'bring') {
    const item = itemOf(step.item)
    if (item?.kind !== 'material') return errand
    const from = beastsOf(item.zone).find(beast => beast.rank === 'common' && beast.drops[0] === item.id)
    const node = item.node && CHARTS[item.zone]?.places.filter(place => place.kind === item.node).sort((a, b) => (hero.back[a.id] ?? 0) - (hero.back[b.id] ?? 0))[0]
    return { ...errand, zone: item.zone, ...node ? { place: node.id } : from && { place: `${item.zone}:${from.id}`, hunt: from.id } }
  }
  return { ...errand, tab: step.do === 'make' ? 'forge' : step.do === 'tame' ? 'beasts' : undefined }
}
export const errands = (hero: Hero) => running(hero).map(quest => stepNow(hero, quest))
export const waitOf = (hero: Hero, place: string, now: number) => Math.min(NODE_REST, Math.max(0, (hero.back[place] ?? 0) - now))
export const clock = (ms: number) => {
  const s = Math.ceil(Math.max(0, ms) / 1000)
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`
}
export const long = (seconds: number) => {
  const minutes = Math.max(1, Math.round(seconds / 60)), rest = minutes % 60
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`
}
/** A scissor, an ice golem */
export const an = (name: string) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name.toLowerCase()
export const short = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'm' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : String(Math.round(n))
