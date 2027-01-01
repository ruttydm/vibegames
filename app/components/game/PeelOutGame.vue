<script setup lang="ts">
import { Ahead, type Frame } from '~/games/peelout/ahead'
import { FRIEND, type News, type Peel, type World } from '~/games/peelout/engine'
import { FPS, GRAB, JUMP, PAUSE, ROLL, SUBS, type Order } from '~/games/peelout/keys'
import { dirOf, gap } from '~/games/peelout/maths'
import { ROOMS } from '~/games/peelout/rooms'
import { between } from '~/games/peelout/solids'
import { route as way } from '~/games/peelout/bot'
import { awards, BARKS, goal, HINTS, MUTTER, PEOPLE, RESULT, ROOM, SHOUTS, tally, TITLES } from '~/games/peelout/script'
import { shotOf, speaker, stageShot } from '~/games/peelout/view/story'
import type { PeelView } from '~/games/peelout/view/view'
import type { PeelSetup } from '~/games/peelout/room'
import type { PeelSong } from '~/games/peelout/audio'

const emit = defineEmits<{ exit: [] }>()
const route = useRoute()
const { initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const INKS = ['#b06cd8', '#ffb02e']

const canvas = ref<HTMLCanvasElement>(), hud = ref<HTMLElement>()
/** '' while the kitchen is being built, or why that can't */
const ready = ref(false)
const broken = ref('')
/** A round without a room: this browser plays it alone, with the computer as the friend. */
const alone = ref(false)
const plays = usePlays()
const swap = ref(false)
const seat = ref(0)
const names = ref<string[]>([])
const phase = ref<World['phase']>('scene')
const act = ref(0)
const paused = ref(false)
const shout = ref('')
const line = ref<{ who: string; say: string; ink: string }>()
const task = ref('')
const hint = ref('')
const danger = ref(0)
const hunted = ref(false)
const tapped = ref(0)
const score = ref<[number, number]>([0, 0])
const verdict = ref<{ who: string; title: string; text: string; ink: string }>()
const finale = ref<{ title: string; winner: string; ink: string; list: { name: string; ink: string; title: string; about: string; gold: number }[] }>()
const replaying = ref(false)
const pumps = ref<{ ink: string; done: boolean }[]>([])
const large = ref(false)
/** The name of the room, while it is being made ready and a moment longer */
const card = ref(false)
/** You want to skip the story; your friend has to want it too */
const skipped = ref(false)
/** The friend is a computer */
const helper = ref(false)
/** What the cook does after his pots. Only the TV tells. */
const next = ref<'look' | 'wipe'>('look')

let view: PeelView | undefined, game: Ahead | undefined, frame = 0, last = 0, gone = false
let keys = 0, slow = 1, eager = false
const held = new Set<string>()

const { tv, room, hosting, online, opening, problem, trouble, giveUp, enter, advance, order, done, start, settle, away, behind, relieved, create } = useBattle<PeelSetup, Order>('peelout', {
  begin(round) {
    // Somebody who was practising while the room opened plays for real now
    alone.value = false
    begin(new Ahead(round.seed, round.people, tv ? -1 : round.team, news, tv ? undefined : value => order(value, true)), round.setup.swap, tv ? -1 : round.team, round.names)
  },
  play(beat) { game?.beat(beat, behind.value > 60) },
  played: () => game && !alone.value ? Math.floor(game.peel.s.clock / SUBS) : undefined,
  stop: rest,
  changed(now) { swap.value = now.setup.swap }
})
const playing = computed(() => alone.value || online.value)
/** Nobody watches the TV: then its picture is in a corner here. */
const needsInset = computed(() => playing.value && !tv && (alone.value || !room.value?.screens))
const role = (team: number) => (swap.value ? 1 - team : team) as 0 | 1
const nameOf = (team: number) => PEOPLE[role(team)]!.name

function begin(next: Ahead, swapped: boolean, team: number, who: string[]) {
  game = next
  swap.value = swapped
  seat.value = team
  names.value = who
  finale.value = verdict.value = line.value = undefined
  shout.value = hint.value = ''
  over = eager = false
  release()
  view?.cast(team, swapped)
  tapped.value = 0
  void playSfx('ui.click')
}
/** Alone: the computer is the friend. */
function practise() {
  alone.value = true
  plays.begin('peelout')
  begin(new Ahead(Math.floor(Math.random() * 1e9), 1, 0, news, undefined, Number(route.query.act) || 0), swap.value, 0, [nameOf(0), nameOf(1)])
}
/** Nothing is on: both potatoes wait on the chopping board. */
function rest() {
  game = undefined
  alone.value = false
  verdict.value = finale.value = line.value = undefined
  release()
  songNow = ''
  stopSong()
}
function choose(potato: number) {
  const to = role(seatNow()) === potato ? swap.value : !swap.value
  if (room.value) {
    if (hosting.value) settle({ bots: 1, swap: to })
  } else swap.value = to
  view?.cast(seatNow(), to)
}
const seatNow = () => Math.max(0, room.value ? room.value.people.findIndex(o => o.id === room.value!.you) : 0)

// ------------------------------------------------------------------ what happens, in words, sound and pictures

let over = false, shoutUntil = 0, lineUntil = 0, songNow: '' | PeelSong = ''
const said: Record<string, number> = {}
const pick = <T,>(list: T[]) => list[Math.floor((game?.peel.s.t ?? 0) / 7) % list.length]!
function call(kind: string, long = 1.5, weight = 1) {
  const now = performance.now()
  if (now < shoutUntil && weight < 2) return
  shout.value = pick(SHOUTS[kind]!)
  shoutUntil = now + long * 1000
}
/** What a potato says, over its head */
const bubbles = reactive([{ say: '', until: 0 }, { say: '', until: 0 }])
function bark(team: number, kind: string, chance = 1) {
  const now = performance.now(), key = team + kind
  if (now < (said[key] ?? 0) || (game!.peel.s.t * 7 % 100) / 100 > chance) return
  said[key] = now + 9000
  bubbles[team]!.say = pick(BARKS[kind]![role(team)]!)
  bubbles[team]!.until = now + 2300
}
function news(e: News) {
  if (behind.value || !game) return
  view?.news(e)
  const { s } = game.peel, other = e.who === 0 ? 1 : 0
  sound(e)
  switch (e.kind) {
    case 'lift': if (e.much !== .5) bark(other, 'lifted', .7)
      break
    case 'throw': if (e.much > .5) {
      bark(other, 'thrown', .8)
      if (game.peel.holder === e.who && s.act !== 0) {
        call('betray', 1.6, 2)
        bark(other, 'betray')
      }
    }
    break
    case 'far': call('far')
      again(1.5)
      break
    case 'prize': call('prize')
      if (e.who >= 0) bark(e.who, 'prize', .8)
      break
    case 'loose': call('loose', 1.5, 2)
      bark(e.who, 'lost')
      break
    case 'caught': call('caught', 1.4, 2)
      bark(e.who, 'caught')
      break
    case 'free': call('free')
      bark(e.who, 'freed')
      break
    case 'close': call('close')
      again(1.1)
      break
    case 'heard': call('heard', 1.1)
      break
    case 'warn': if (s.cook.hit.kind) call(s.cook.hit.kind, 1.3, 2)
      break
    case 'wipe': call('cloth', 1.4, 2)
      break
    case 'cook': if (e.much === 2 || (e.much === 3 && s.act === 5)) call('look', 1.5)
      break
    case 'did': if (e.who >= 0 && s.act === 0 && s.step === 1) bark(e.who, 'hide')
      break
    case 'flour': call('flour')
      again(1.2)
      break
    case 'hat': call('hat', 1.6, 2)
      again(1.6)
      break
    case 'shatter': call('shatter', 1.4)
      break
    case 'slip': call('slip', 1.5, 2)
      break
    case 'door': call('door', 1.6, 2)
      break
    case 'mill': call('push', 1.8, 2)
      break
    case 'topple': again(2.4)
      break
    case 'step': if (e.much && (s.act * 10 + s.step === 2 || s.act * 10 + s.step === 51)) call('throw', 1.8)
      hint.value = ''
      break
    default:
  }
}
const quiet = new Set(['cook', 'step', 'begin'])
function sound(e: News) {
  if (e.kind === 'cook') {
    if (e.much === 2) void playSfx('peelout.turn')
    else if (e.much === 4) void playSfx('peelout.lock')
    return
  }
  if (e.kind === 'pump') return void playSfx('peelout.pump' + e.much)
  if (!quiet.has(e.kind)) void playSfx('peelout.' + (e.kind === 'turn' ? 'turnpin' : e.kind))
}

// ------------------------------------------------------------------ the TV shows it once more, slowly

let tape: World[] | undefined, reel = 0, angle = 0
function again(seconds: number) {
  // Never while he looks at you: then the TV has a job to do.
  if (!tv || !game || tape || calm || ['search', 'lock'].includes(game.peel.s.cook.mode)) return
  const from = game.tape.length - Math.round(seconds * FPS * .7)
  setTimeout(() => {
    if (!game || tape || gone || game.peel.s.phase !== 'play') return
    tape = game.tape.slice(Math.max(0, from), Math.min(game.tape.length, from + Math.round(seconds * FPS * 1.1)))
    reel = 0
    angle = clearest(tape)
    replaying.value = true
    void playSfx('peelout.replay')
  }, 420)
}
/** Where the camera of the replay stands, this far round and this far in */
function beside(w: World, turn: number, n: number) {
  const [a, b] = w.spuds, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2, far = Math.min(13, 6.2 + Math.hypot(a.x - b.x, (a.y - b.y) * 1.6, a.z - b.z) * .62)
  return { at: [x + Math.sin(turn + n * .006) * far, y + 1.3 + far * .1, z + Math.cos(turn + n * .006) * far] as const, to: [x, y + .8, z] as const }
}
/** The side from which nothing stands before the two of them */
function clearest(reel: World[]) {
  const solids = ROOMS[reel[0]!.act]!.fixed, count = (turn: number) => {
    let seen = -Math.abs(turn) * .4
    for (const part of [0, .33, .66, 1]) {
      const n = Math.round(part * (reel.length - 1)), w = reel[n]!, [x, y, z] = beside(w, turn, n).at
      if (w.act === 3 && Math.hypot(x, z) > 9) seen -= 2
      for (const o of w.spuds) if (!solids.concat(w.movers).some(q => !q.off && !q.ghost && between(q, x, y, z, o.x, o.y + 1, o.z))) seen++
    }
    return seen
  }
  return [.7, -.7, .2, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5].reduce((a, b) => count(b) > count(a) ? b : a)
}
function replay(dt: number): Frame | undefined {
  if (!tape) return undefined
  reel += dt * FPS * .36
  const n = Math.floor(reel)
  if (n + 1 >= tape.length || ['search', 'lock'].includes(game!.peel.s.cook.mode)) {
    tape = undefined
    replaying.value = false
    return undefined
  }
  return { a: tape[n]!, b: tape[n + 1]!, k: reel - n, off: [[0, 0, 0], [0, 0, 0]] }
}

// ------------------------------------------------------------------ one picture

let calm = false, look = 0, stuck = 0, best = 99, goalWas = ''
function draw(now: number) {
  frame = requestAnimationFrame(draw)
  const dt = Math.min(.1, (now - last) / 1000) || 1 / 60, ms = now - last
  last = now
  if (!view || gone) return
  if (!game) {
    lounge(now / 1000)
    return view.draw({ a: idle.s, b: idle.s, k: 1, off: [[0, 0, 0], [0, 0, 0]] }, dt, ms)
  }
  if (!alone.value) advance(now, 99)
  const { peel } = game
  if (!tv) game.hold(away.value ? 0 : input())
  game.run(alone.value && away.value ? 0 : dt)
  const again = replay(dt), pictures = again ?? game.frame(), w = pictures.b
  slow = again ? .36 : 1
  // The story: on the TV, and here too when there is none
  const scene = w.phase === 'end' || (w.phase === 'scene' && (tv || needsInset.value)) ? stageShot(view, w, swap.value) : undefined
  view.eye = scene?.eye
  if (w.phase === 'end' && scene && innerWidth > innerHeight * 1.2) {
    // The results stand on the left, the two of them on the right
    const { at, to, lens } = scene.eye, aside = to.clone().sub(at), by = aside.length() * Math.tan(lens * Math.PI / 360) * .85
    aside.set(aside.z, 0, -aside.x).normalize().multiplyScalar(by)
    view.eye = { at: at.clone().add(aside), to: to.clone().add(aside), lens }
  }
  view.roll = scene?.roll ?? 0
  if (!scene) {
    view.cook.acting = undefined
    view.props = {}
    for (const o of view.heroes) o.part = undefined
  }
  if (again) {
    const { at, to } = beside(w, angle, reel), spot = view.heroes[0].position.clone()
    view.eye = { at: spot.clone().set(...at), to: spot.set(...to), lens: 38 }
  }
  view.draw(pictures, dt * slow, ms)
  if ((look += dt) > .12) {
    look = 0
    if (!tv) plan(peel)
    tell(peel)
  }
  place(w)
}
/** The pictures behind the lobby: the two of them, waiting */
let idle: Peel
function lounge(t: number) {
  if (!view) return
  const a = view.heroes[0].position, b = view.heroes[1].position, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2
  const side = tv ? 0 : -1.35
  view.eye = { at: a.clone().set(x + side + Math.sin(t * .25) * .5, 1.5 + Math.sin(t * .4) * .1, z + 5.6), to: a.clone().set(x + side, 1.15, z), lens: 36 }
  view.roll = 0
  view.heroes[0].part = { mood: Math.sin(t * .7) > .3 ? 'smug' : 'angry', gaze: [Math.sin(t * .5) > 0 ? .8 : 0, 0] }
  view.heroes[1].part = { mood: 'happy', pose: Math.sin(t * .6) > .86 ? 'salute' : 'free', gaze: [Math.sin(t * .37) > 0 ? -.8 : 0, 0] }
}

/** Help for this player: where to go, which key, and where a throw lands. */
const prompt = reactive({ key: '', on: -1 })
let thing: [number, number, number] | undefined
function plan(peel: Peel) {
  const { s } = peel, i = seat.value as 0 | 1, o = s.spuds[i], friend = s.spuds[i ? 0 : 1]
  view!.target = undefined
  view!.trail = []
  prompt.key = ''
  thing = undefined
  if (s.phase !== 'play' || o.gone) return
  // What a good player would do now. With two people it says who takes the lead, or both would wait for the other.
  const copy = peel.ahead()
  copy.s.spuds[i].bot = !friend.bot
  copy.s.spuds[i ? 0 : 1].bot = true
  const todo = ROOMS[s.act]!.plan(copy, i)
  // The order of the pumps, hot plates and thin ice: with a TV in the room only the TV may tell
  const secret = !needsInset.value && (s.act === 1 && s.step === 1 || s.act === 2 && (!s.step || o.x < .8 && o.y < 3) || s.act === 4 && o.x < 4)
  if (o.hands === FRIEND) {
    // Play on with a copy to see where a throw ends
    const play = peel.ahead(), q = play.s.spuds[i ? 0 : 1]
    play.order(i, play.s.clock, o.keys & 127 | GRAB)
    for (let n = 0; n < 100 && (n < 4 || (q.fly && !q.gone)); n++) play.tick()
    if (!q.gone) view!.target = [q.x, q.y, q.z]
    prompt.key = 'E'
    thing = [o.x, o.y + 3, o.z]
  } else if (o.jail) {
    prompt.key = 'Space'
    thing = [o.x, o.y + 1.9, o.z]
  } else if (o.hands < 0 && !o.held && !o.stun) {
    const near = s.things.filter(q => !q.off && q.by < 0 && (q.kind === 'prize' || q.kind === 'pin') && gap(q.x, q.z, o.x, o.z) < 1.9 && Math.abs(q.y - o.y) < 2)[0]
    if (near) thing = [near.x, near.y + 1, near.z]
    else if (friend.jail && gap(friend.x, friend.z, o.x, o.z) < 5) {
      prompt.key = 'Shift'
      thing = [friend.x, friend.y + 2.2, friend.z]
      return
    } else if (!secret && todo?.then === 'lift' && gap(friend.x, friend.z, o.x, o.z) < 1.7 && Math.abs(friend.y - o.y) < 1 && !friend.gone && !friend.jail && !friend.held) thing = [friend.x, friend.y + 1.9, friend.z]
    if (thing) prompt.key = 'E'
  }
  // Eight seconds without getting closer: a dotted path, a soft whistle, and the key over your head
  if (!todo) return
  const path = way(copy, o.x, o.y, o.z, todo.at), end = path.at(-1)!, far = path.reduce((sum, p, n) => sum + gap(p[0], p[2], n ? path[n - 1]![0] : o.x, n ? path[n - 1]![2] : o.z), 0), name = s.act * 10 + s.step + '' + path.length
  if (name !== goalWas || far < best - .8 || todo.then === 'stay' && far < 2) {
    goalWas = name
    best = name !== goalWas ? far : Math.min(far, best)
    stuck = 0
    if (hint.value && todo.then !== 'hide') hint.value = ''
  } else stuck += .12
  if (stuck > (s.act ? 11 : 8)) {
    if (!hint.value) {
      hint.value = words(HINTS[s.act * 10 + s.step] ?? '')
      void playSfx('peelout.hint')
    }
    if (secret) return
    view!.trail = [[o.x, o.y, o.z], ...path]
    if (!prompt.key && far < 3 && todo.then && todo.then !== 'stay') {
      prompt.key = todo.then === 'hide' || todo.then === 'roll' ? 'Shift' : todo.then === 'push' ? '' : 'E'
      thing = [end[0], end[1] + 2, end[2]]
    }
  }
}

/** The same words for a phone, and for a screen with the TV's picture in its corner */
const FINGERS: [RegExp, string][] = [[/Move with WASD/, 'Move with your left thumb'], [/Drag the mouse/, 'Drag on the right'], [/\bSpace\b/g, 'the arrow'], [/\bE\b/g, 'the hand'], [/\bShift\b/g, 'the circle'], [/ Press Tab to enlarge\./, '']]
function words(say: string) {
  if (needsInset.value) say = say.replace(/^The TV/, 'The top right').replace('The TV', 'The top right')
  return touch.value ? FINGERS.reduce((all, [key, button]) => all.replace(key, button), say) : say
}

/** The words around the picture, a few times a second */
function tell(peel: Peel) {
  const { s } = peel, now = performance.now()
  act.value = s.act
  paused.value = s.paused
  if (phase.value !== s.phase) {
    phase.value = s.phase
    if (s.phase === 'won') {
      const who = s.won[s.act]! < 0 ? s.hero : s.won[s.act]!, mine = tv ? who : seat.value
      verdict.value = s.act === 5 ? { who: 'Both of you', title: 'Chef down!', text: RESULT[5]![0], ink: '#ffe27a' } : { who: nameOf(who), title: s.act === 4 ? 'gave it all up' : 'got the sticker', text: RESULT[s.act]![tv || mine === who ? 0 : 1], ink: INKS[role(who)]! }
      // The TV doesn't read out jokes
      if (tv) verdict.value.text = ''
    } else verdict.value = undefined
    if (s.phase === 'scene') hint.value = ''
  }
  score.value = tally(peel)
  skipped.value = s.skips[seat.value] ?? false
  helper.value = s.spuds.some((o, i) => i !== seat.value && o.bot)
  next.value = s.cook.next
  const tune: '' | PeelSong = s.phase === 'end' || s.paused ? '' : s.phase === 'scene' ? 'peelout.story' : `peelout.${s.act as 0}`
  if (tune !== songNow) {
    songNow = tune
    if (tune) startSong(tune)
    else stopSong()
  }
  if (now > shoutUntil) shout.value = ''
  for (const o of bubbles) if (now > o.until) o.say = ''
  const shot = s.phase === 'scene' ? shotOf(s) : undefined
  card.value = !!view!.busy || shot?.shot.id === 'title'
  if (shot) {
    const { line: say } = speaker(s, shot.shot, swap.value), { who } = shot.shot, { seat: by } = speaker(s, shot.shot, swap.value)
    line.value = { who: by >= 0 ? nameOf(by) : who === 'B' ? 'Chef Bernard' : who === 'C' ? 'The critic' : '', say, ink: by >= 0 ? INKS[role(by)]! : who === 'B' ? '#ff9a7a' : '#ffffff' }
  } else if (now > lineUntil || shout.value) {
    line.value = undefined
    const c = s.cook, hum = c.mode === 'busy' ? c.hum % 3 === 1 ? 'weep' : 'calm' : c.mode === 'turn' ? 'curious' : c.mode === 'sore' ? 'ouch' : c.mode === 'lock' ? 'angry' : undefined
    // He talks to himself on the TV only
    if (tv && hum && !shout.value && s.phase === 'play' && s.act !== 3 && c.t < 30 && c.t > 2) {
      const list = MUTTER[hum]
      line.value = { who: '', say: list[(c.hum * 5 + s.act) % list.length]!, ink: '#ffd9c8' }
      lineUntil = now + 2600
    }
  }
  const o = s.spuds[seat.value as 0 | 1]
  task.value = s.phase !== 'play' ? '' : words(goal(peel, tv ? -1 : seat.value, needsInset.value)[tv ? 'tv' : 'own'])
  hunted.value = s.phase === 'play' && ['turn', 'search', 'lock'].includes(s.cook.mode) && s.act !== 3
  danger.value = o && !tv ? o.seen : Math.max(s.spuds[0].seen, s.spuds[1].seen)
  pumps.value = s.act === 1 && s.step === 1 && s.phase === 'play' && (tv || needsInset.value) ? [0, 1, 2].map(n => ({ ink: ['#f0568c', '#3f8ae0', '#f2c02e'][s.n['card' + n]!]!, done: n < (s.n.right ?? 0) })) : []
  if (s.phase === 'end' && !over) {
    over = true
    const points = tally(peel), best = points[0] === points[1] ? -1 : points[0] > points[1] ? 0 : 1, list = awards(peel)
    finale.value = {
      title: best < 0 ? TITLES.draw : TITLES.won, winner: best < 0 ? 'Both of you' : nameOf(best), ink: best < 0 ? '#ffe27a' : INKS[role(best)]!,
      list: [0, 1].map(team => ({ name: nameOf(team), ink: INKS[role(team)]!, gold: points[team]!, ...list[team]! }))
    }
    void playSfx('peelout.won')
    done({ won: best < 0 ? undefined : best === seat.value, score: points[seat.value] })
  }
}

/** Put the little signs where they belong in the picture. */
function place(w: World) {
  const box = hud.value
  if (!box || !view) return
  const wide = box.clientWidth, high = box.clientHeight, put = (name: string, x: number, y: number, z: number, on: boolean, top = .86, up = 0) => {
    const el = box.querySelector<HTMLElement>(`[data-at="${name}"]`)
    if (!el) return
    const at = view!.point(x, y, z), show = on && at.front && Math.abs(at.x) < 1.15 && Math.abs(at.y) < 1.15
    el.style.visibility = show ? 'visible' : 'hidden'
    if (show) el.style.transform = `translate(${((Math.max(-.9, Math.min(.9, at.x)) + 1) / 2 * wide).toFixed(1)}px, ${((1 - Math.max(-.9, Math.min(top, at.y))) / 2 * high - up).toFixed(1)}px)`
  }
  const play = w.phase === 'play' && !replaying.value, one = view.heroes[0].position, two = view.heroes[1].position
  // Signs that would lie over each other go one above the other
  const a = view.point(one.x, one.y, one.z), b = view.point(two.x, two.y, two.z), over = Math.abs(a.x - b.x) < (tv ? .3 : .5) && Math.abs(a.y - b.y) < .16, up = over ? Math.max(0, high * (tv ? .075 : .06) - (b.y - a.y) / 2 * high) : 0
  for (const i of [0, 1] as const) {
    const { x, y, z } = view.heroes[i].position, o = w.spuds[i]
    put('say' + i, x, y + 1.75, z, !!bubbles[i]!.say && !o.gone && play, .86, i && bubbles[0]!.say ? up : 0)
    put('eye' + i, x, y + 1.75, z, play && o.seen > .04 && !bubbles[i]!.say && !o.gone)
    const ring = box.querySelector<HTMLElement>(`[data-at="eye${i}"]`)
    ring?.style.setProperty('--seen', String(Math.round(o.seen * 100)))
    // Who is who, on a shared screen
    put('name' + i, x, y + 1.95, z, tv && play && w.pt < 300 && !bubbles[0]!.say && !bubbles[1]!.say && !o.gone, .86, i ? up : 0)
  }
  const { eye } = view.cook
  put('cook', eye.x + 4.4, eye.y + 2.2, eye.z, !!tv && play && w.cook.mode === 'busy' && w.cook.t > w.cook.long * .35 && w.act !== 3, .48)
  // Above what somebody is saying there
  const [x, y, z] = thing ?? [0, -99, 0], talk = [one, two].some((o, i) => bubbles[i]!.say && Math.hypot(o.x - x, o.z - z) < 1.2)
  put('key', x, y + (talk ? 1.1 : 0), z, !tv && !!thing && play)
}

// ------------------------------------------------------------------ hands

const BITS: Record<string, number> = { Space: JUMP, KeyE: GRAB, Enter: GRAB, ShiftLeft: ROLL, ShiftRight: ROLL }
const MOVES: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
const stick = reactive({ on: false, x: 0, y: 0, ox: 0, oy: 0, id: -1 })
const touch = ref(false)
function input() {
  let x = 0, y = 0
  for (const code of held) {
    const m = MOVES[code]
    if (m) {
      x += m[0]
      y += m[1]
    }
  }
  if (stick.on) {
    x = stick.x
    y = -stick.y
  }
  // A skip counts once this screen has its room ready: nobody may walk about behind a title card
  const { s: w } = game!.peel
  if (w.phase !== 'scene' || w.skips[seat.value as 0 | 1]) eager = false
  else if (view!.busy) {
    eager ||= !!(keys & (JUMP | GRAB))
    return keys & PAUSE
  } else if (eager) return keys & PAUSE | (!w.paused && Math.floor(w.pt / 12) % 2 ? JUMP : 0)
  const yaw = view!.chase.yaw, s = Math.sin(yaw), c = Math.cos(yaw)
  return dirOf(x * c + y * s, x * s - y * c) | keys
}
function press(event: KeyboardEvent) {
  const bit = BITS[event.code], move = MOVES[event.code]
  // Letting go always counts, also during a pause, or you would walk on by yourself
  if (event.type === 'keyup') {
    if (event.code === 'Tab') large.value = false
    if (bit) keys &= ~bit
    held.delete(event.code)
    return
  }
  if (!playing.value || tv) return
  if (event.code === 'Tab' && needsInset.value) {
    event.preventDefault()
    large.value = true
    return
  }
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (!event.repeat) pause()
    return
  }
  if ((!bit && !move) || paused.value || finale.value) return
  event.preventDefault()
  if (bit) keys |= bit
  if (move) held.add(event.code)
}
/** For fingers: the same as a tap on Space, as soon as it counts */
function skip() {
  eager = true
}
function pause() {
  if (!game || over) return
  // A tap of the pause key: both screens stop or go on
  keys |= PAUSE
  setTimeout(() => {
    keys &= ~PAUSE
  }, 90)
}
function release() {
  held.clear()
  keys &= PAUSE
  stick.on = large.value = false
}
// The buttons under your thumbs go away with the phase, and with them the moment you let go
watch(phase, () => {
  if (touch.value) release()
})
function drag(event: PointerEvent) {
  if (tv || !playing.value) return
  if (event.pointerType !== 'touch') {
    if (event.buttons) view?.chase.mouse(event.movementX, event.movementY)
    return
  }
  if (event.pointerId === stick.id) {
    const dx = event.clientX - stick.ox, dy = event.clientY - stick.oy, far = Math.hypot(dx, dy) || 1, k = Math.min(1, far / 46)
    stick.x = far < 9 ? 0 : dx / far * k
    stick.y = far < 9 ? 0 : dy / far * k
  } else view?.chase.mouse(event.movementX * 1.6, event.movementY * 1.6)
}
function down(event: PointerEvent) {
  if (event.pointerType !== 'touch' || tv) return
  touch.value = true
  if (event.clientX > innerWidth * .45 || stick.on) return
  Object.assign(stick, { on: true, id: event.pointerId, ox: event.clientX, oy: event.clientY, x: 0, y: 0 })
}
function up(event: PointerEvent) {
  if (event.pointerId === stick.id) Object.assign(stick, { on: false, id: -1, x: 0, y: 0 })
}
const thumb = (bit: number, on: boolean) => {
  keys = on ? keys | bit : keys & ~bit
}

// ------------------------------------------------------------------ open and close

watch([needsInset, large, ready, phase], () => {
  if (!view?.stage || !ready.value) return
  view.inset(needsInset.value).catch(console.error)
  const { frame: box } = view.stage
  if (['scene', 'end'].includes(phase.value)) box.set(0, 0, 0, 0)
  else if (large.value) box.set(.13, .1, .74, .74)
  else box.set(.735, .03, .25, .25)
})
/** Nothing to see here any more. Out of the room too: nobody should wait for this screen, and laptops get the TV's picture back. */
function fail(why: string) {
  if (gone || broken.value) return
  cancelAnimationFrame(frame)
  broken.value = why
  ready.value = false
  giveUp(why)
}
onMounted(async () => {
  initPlayer()
  touch.value = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  window.addEventListener('keydown', press)
  window.addEventListener('keyup', press)
  window.addEventListener('blur', release)
  enter(() => ({ bots: 1, swap: swap.value }))
  let made: PeelView | undefined
  try {
    const [{ PeelView }, { Peel }] = await Promise.all([import('~/games/peelout/view/view'), import('~/games/peelout/engine')])
    if (gone) return
    idle = new Peel(5, 2, 0, false)
    for (const [i, x] of [[0, -11.6], [1, -10.1]] as const) Object.assign(idle.s.spuds[i]!, { x, y: .34, z: 3.8, on: 0, fx: 0, fz: 1 })
    made = new PeelView(canvas.value!, { tv, team: tv ? -1 : seat.value, swap: swap.value, calm, lost: () => fail('The picture stopped. Reload the page to play on.') })
    await made.ready(game?.peel.s ?? idle.s)
    if (gone || broken.value) return made.dispose()
    view = made
    view.cast(tv ? -1 : seat.value, swap.value)
    ready.value = true
    last = performance.now()
    frame = requestAnimationFrame(draw)
    if (import.meta.dev) Object.assign(window, { peel: { view, get game() { return game }, get code() { return room.value?.code } } })
  } catch (error) {
    console.error(error)
    made?.dispose()
    fail('This browser can’t draw the kitchen. Try a recent Chrome, Edge or Safari on a computer.')
  }
})
onBeforeUnmount(() => {
  gone = true
  cancelAnimationFrame(frame)
  stopSong()
  window.removeEventListener('keydown', press)
  window.removeEventListener('keyup', press)
  window.removeEventListener('blur', release)
  view?.dispose()
})
</script>

<template>
  <div class="peel" :class="{ tv, touch }" data-on="paper" @pointermove="drag" @pointerdown="down" @pointerup="up" @pointercancel="up">
    <canvas ref="canvas" aria-label="A kitchen from a potato’s height" />
    <p v-if="broken" class="middle" role="alert">{{ broken }}</p>
    <p v-else-if="!ready" class="middle" role="status">Setting the table…</p>

    <TvLobby v-if="tv && !online && !broken" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="swap ? [...INKS].reverse() : INKS" tip="Two players, each on a laptop or a phone. This screen shows the cook.">
      <Button v-if="room && room.people.length && !room.running" size="lg" icon="mdi:play" @click="start">Start escape</Button>
    </TvLobby>

    <section v-else-if="!playing && ready" class="lounge">
      <h2>Escape the mash. Steal the gold.</h2>
      <p v-if="trouble" role="alert">{{ trouble }}</p>
      <h3>Pick your potato</h3>
      <div class="cast" role="radiogroup" aria-label="Pick your potato">
        <button v-for="(who, i) in PEOPLE" :key="i" role="radio" :aria-checked="role(seatNow()) === i" :disabled="!!room && !hosting" :style="{ '--ink': INKS[i] }" @click="choose(i)">
          <b>{{ who.name }}</b>
          <span>{{ who.about }}</span>
          <i>{{ role(seatNow()) === i ? 'You' : room && room.people.length > 1 ? 'Your friend' : 'Choose' }}</i>
        </button>
      </div>
      <template v-if="room">
        <BattleLobby :room="room" slug="peelout" title="Peel Out" :left="0" :inks="swap ? [...INKS].reverse() : INKS" rule="Only one of you carries the sticker out." />
        <p v-if="room.running">They are playing. You can join when this game ends.</p>
        <Button v-else-if="hosting" size="lg" icon="mdi:play" @click="start">{{ room.people.length > 1 ? 'Start escape' : 'Start with a computer friend' }}</Button>
        <p v-else>Waiting for your friend to start…</p>
      </template>
      <template v-else>
        <p v-if="problem">{{ problem }}</p>
        <div class="two">
          <Button size="lg" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ bots: 1, swap })">Play with a friend</Button>
          <Button size="lg" variant="line" icon="mdi:play" :disabled="opening" @click="practise">Practise with a computer friend</Button>
        </div>
      </template>
    </section>

    <div v-show="playing && ready" ref="hud" class="hud">
      <div v-if="hunted && !tv" class="red" :style="{ opacity: .35 + danger * .65 }" />
      <div v-if="phase === 'scene'" class="bars"><i /><i /></div>

      <template v-if="phase === 'play' && !replaying">
        <div class="goal" role="status">
          <b>{{ task }}</b>
          <p v-if="hint && !tv">{{ hint }}</p>
        </div>
        <div class="gold" :aria-label="`Stickers: ${nameOf(0)} ${score[0]}, ${nameOf(1)} ${score[1]}`">
          <span v-for="team in [0, 1]" :key="team" :style="{ '--ink': INKS[role(team)] }"><em>{{ tv || team !== seat ? nameOf(team) : 'You' }}</em><i v-for="n in score[team]" :key="n">A</i></span>
        </div>
      </template>
      <div v-if="pumps.length" class="card"><i v-for="(pump, i) in pumps" :key="i" :style="{ background: pump.ink }" :class="{ done: pump.done }" /></div>
      <p v-if="shout && (tv || needsInset) && phase === 'play'" :key="shout" class="shout">{{ shout }}</p>
      <p v-if="replaying" class="again">Once more</p>

      <p v-for="(o, i) in bubbles" v-show="o.say" :key="'s' + i" class="at say" :data-at="'say' + i" :style="{ '--ink': INKS[role(i)] }"><span>{{ o.say }}</span></p>
      <span v-for="i in [0, 1]" :key="'e' + i" class="at eye" :data-at="'eye' + i"><Icon name="mdi:eye" /></span>
      <span v-for="i in [0, 1]" :key="'n' + i" class="at name" :data-at="'name' + i" :style="{ '--ink': INKS[role(i)] }"><b>{{ names[i] && names[i] !== nameOf(i) ? names[i] : nameOf(i) }}</b></span>
      <span class="at cook" data-at="cook"><b><Icon :name="next === 'wipe' ? 'mdi:broom' : 'mdi:eye'" /></b></span>
      <span class="at tap" data-at="key"><kbd>{{ prompt.key }}</kbd></span>

      <p v-if="line && (tv || needsInset || phase !== 'scene')" class="words" :class="{ story: phase === 'scene' }"><b v-if="line.who" :style="{ color: line.ink }">{{ line.who }}</b><span>{{ line.say }}</span></p>
      <div v-if="card" class="title"><p>{{ act ? `Room ${act + 1} of 6` : 'Peel Out' }}</p><h2>{{ ROOM[act] }}</h2></div>
      <div v-else-if="phase === 'scene' && !tv && !needsInset" class="watch"><Icon name="mdi:television-play" /><b>Watch the TV</b></div>
      <div v-if="phase === 'scene' && !tv && !card" class="skip"><p v-if="skipped">{{ helper ? 'Skipping…' : 'Waiting for your friend to skip…' }}</p><Button v-else-if="touch" icon="mdi:skip-next" @click="skip">Skip</Button><p v-else><kbd>Space</kbd> Skip</p></div>
      <div v-if="touch && !tv && phase !== 'end' && !paused" class="hold" @pointerdown.stop><Button variant="line" icon="mdi:pause" @click="pause">Pause</Button></div>

      <div v-if="verdict" class="verdict" :style="{ '--ink': verdict.ink }">
        <i class="badge">A</i>
        <h2><b>{{ verdict.who }}</b> {{ verdict.title }}</h2>
        <p v-if="verdict.text">{{ verdict.text }}</p>
      </div>
      <button v-if="touch && needsInset && phase === 'play' && !card" class="inset" :class="{ large }" :aria-label="large ? 'Make the picture small' : 'Make the picture big'" @pointerdown.stop @click="large = !large" />
      <div v-else-if="needsInset && phase === 'play' && !card" class="inset" :class="{ large }"><kbd>Tab</kbd></div>

      <div v-if="touch && !tv && phase === 'play'" class="thumbs">
        <i v-if="stick.on" class="stick" :style="{ left: stick.ox + 'px', top: stick.oy - 52 + 'px' }"><i :style="{ transform: `translate(${stick.x * 34}px, ${stick.y * 34}px)` }" /></i>
        <button v-for="[bit, label, icon] in ([[GRAB, 'Grab', 'hand-back-right'], [ROLL, 'Roll or hide', 'circle-double'], [JUMP, 'Jump', 'arrow-up-bold']] as const)" :key="bit" :aria-label="label" @pointerdown.prevent="thumb(bit, true)" @pointerup="thumb(bit, false)" @pointercancel="thumb(bit, false)"><Icon :name="'mdi:' + icon" /></button>
      </div>
      <BattleNotes v-if="!alone" :away="away" :behind="behind" :relieved="relieved && !tv" :lost="false" :open="false" gone="" yours="You are back. The computer played for you." />
    </div>

    <PlayCard v-if="playing && paused && !finale" title="Paused">
      <p v-if="!tv">{{ words('Move with WASD. Jump with Space. Grab and throw with E. Roll with Shift, or hold it while you stand still to hide.') }}</p>
      <template #actions>
        <Button v-if="!tv" icon="mdi:play" @click="pause">Go on</Button>
        <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="finale" class="finale" over :title="`${finale.winner}: ${finale.title}`">
      <ul class="final">
        <li v-for="o in finale.list" :key="o.name" :style="{ '--ink': o.ink }"><b>{{ o.name }}</b><span class="stars"><i v-for="n in o.gold" :key="n">A</i></span><em>{{ o.title }}</em><small v-if="!tv">{{ o.about }}</small></li>
      </ul>
      <template #actions>
        <Button v-if="alone" icon="mdi:replay" @click="practise">Play again</Button>
        <Button v-else-if="hosting || tv" icon="mdi:replay" @click="start">Play again</Button>
        <p v-else>Waiting for your friend to start again…</p>
      </template>
    </PlayCard>
  </div>
</template>

<style scoped>
.peel {
  position: relative;
  height: 100%;
  overflow: hidden;
  background: #1a1410;
  container-type: size;
  user-select: none;
  touch-action: none;
  --u: 1cqh;
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.middle {
  position: absolute;
  inset: 45% 10% auto;
  text-align: center;
  font-size: 22px;
}
.lounge {
  position: absolute;
  inset: 0 auto 0 0;
  width: min(560px, 100%);
  padding: 4cqh 28px;
  overflow: auto;
  background: #10131fe6;
  touch-action: auto;
}
.lounge h2 {
  font-size: clamp(30px, 5.4cqh, 54px);
  line-height: 1.05;
  margin-bottom: 3cqh;
}
.lounge h3 {
  font-size: 20px;
  margin-bottom: 10px;
}
.lounge > .btn, .two {
  margin-top: 20px;
}
.two {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.cast {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 22px;
}
.cast button {
  display: grid;
  gap: 6px;
  align-content: start;
  padding: 14px;
  text-align: left;
  font-size: 16px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
}
.cast b {
  font: 400 24px/1 var(--font-display);
  color: var(--ink);
}
.cast i {
  font: 700 16px/1 var(--font-label);
}
.cast button[aria-checked='true'] {
  border-color: var(--ink);
  background: #ffffff12;
}
.hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: #fff;
  font-family: var(--font-body);
}
.red {
  position: absolute;
  inset: 0 0 auto;
  height: 26cqh;
  background: linear-gradient(#ff2a12cc, #ff2a1200);
  transition: opacity .2s;
}
.goal {
  position: absolute;
  left: 50%;
  bottom: 4cqh;
  translate: -50%;
  width: max-content;
  max-width: 92%;
  padding: 1.5cqh 2.4cqh;
  text-align: center;
  background: #14100cd9;
  border-radius: 4px;
}
.goal b {
  font: 700 clamp(17px, 3.3cqh, 34px)/1.15 var(--font-body);
}
.goal p {
  margin-top: .8cqh;
  font-size: clamp(16px, 2.5cqh, 26px);
  color: #ffe27a;
}
.tv .goal {
  top: 2.4cqh;
  bottom: auto;
}
.tv .goal b {
  font: 400 6.4cqh/1.1 var(--font-display);
}
.gold {
  position: absolute;
  left: 2.4cqh;
  top: 2.4cqh;
  display: grid;
  gap: 1cqh;
}
.gold span {
  display: flex;
  align-items: center;
  gap: .8cqh;
  padding: .7cqh 1.4cqh;
  background: #14100cd9;
  border-left: .8cqh solid var(--ink);
  border-radius: 4px;
  font-size: clamp(16px, 2.5cqh, 26px);
}
.gold em {
  font-style: normal;
  font-weight: 700;
}
.tv .gold span {
  font-size: 5cqh;
}
.gold i, .stars i, .badge {
  display: inline-grid;
  place-items: center;
  width: 1.5em;
  height: 1.5em;
  border-radius: 50%;
  background: #ffc42e;
  color: #3a2200;
  box-shadow: inset 0 0 0 .12em #fff3b8;
  font: 400 .8em/1 var(--font-display);
}
.gold i, .stars i {
  flex: none;
}
.gold i + i, .stars i + i {
  margin-left: -1.15em;
}
.card {
  position: absolute;
  top: 15cqh;
  left: 50%;
  translate: -50%;
  display: flex;
  gap: 2cqh;
  padding: 2cqh 2.6cqh;
  background: #fff6e2;
  border-radius: 4px;
}
.card i {
  width: 11cqh;
  height: 11cqh;
  border-radius: 50%;
}
.card .done {
  opacity: .22;
  scale: .7;
}
.peel:not(.tv) .card i {
  width: 5cqh;
  height: 5cqh;
}
.peel:not(.tv) .card {
  left: auto;
  right: 3cqh;
  top: 31cqh;
  translate: none;
  padding: 1.2cqh;
}
.shout {
  position: absolute;
  inset: 42cqh 0 auto;
  text-align: center;
  font: 400 11cqh/1 var(--font-display);
  color: #fff;
  -webkit-text-stroke: 1.6cqh #c81e0a;
  paint-order: stroke fill;
  animation: slam .28s cubic-bezier(.2, 1.6, .4, 1);
}
.peel:not(.tv) .shout {
  inset: 22cqh 0 auto;
  font-size: 7cqh;
  -webkit-text-stroke-width: 1.1cqh;
}
@keyframes slam {
  from {
    scale: 1.7;
    opacity: 0;
  }
}
.again {
  position: absolute;
  right: 3cqh;
  top: 3cqh;
  padding: 1cqh 2cqh;
  background: #c81e0a;
  border-radius: 4px;
  font: 400 5cqh/1.1 var(--font-display);
}
.at {
  position: absolute;
  left: 0;
  top: 0;
  visibility: hidden;
}
.at > * {
  position: absolute;
  transform: translate(-50%, -100%);
}
.say span {
  width: max-content;
  max-width: 30cqw;
  padding: 1cqh 1.8cqh;
  background: #fffaf0;
  color: #241a14;
  border-radius: 4px;
  border-bottom: .7cqh solid var(--ink);
  font: 700 clamp(16px, 2.5cqh, 26px)/1.15 var(--font-body);
}
.tv .say span {
  font-size: 4.4cqh;
  max-width: 44cqw;
}
.eye > * {
  width: 5.4cqh;
  height: 5.4cqh;
  color: transparent;
}
.eye {
  --c: #ff3a1a;
}
.eye::before {
  content: '';
  position: absolute;
  width: 6cqh;
  height: 6cqh;
  transform: translate(-50%, -100%);
  border-radius: 50%;
  background: conic-gradient(var(--c) calc(var(--seen) * 1%), #14100ccc 0);
}
.eye > * {
  z-index: 1;
  width: 4cqh;
  height: 4cqh;
  margin-top: -1cqh;
  color: #fff;
}
.name b {
  width: max-content;
  padding: .6cqh 1.6cqh;
  background: #14100cd9;
  border-bottom: .7cqh solid var(--ink);
  border-radius: 4px;
  font-size: 5cqh;
  line-height: 1.1;
}
.cook b {
  display: grid;
  place-items: center;
  width: 13cqh;
  height: 11cqh;
  border-radius: 50%;
  background: #fffaf0;
  color: #241a14;
  font-size: 7cqh;
}
.cook b::before, .cook b::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  background: #fffaf0;
  width: 3cqh;
  height: 3cqh;
  left: -1.6cqh;
  bottom: -1cqh;
}
.cook b::after {
  width: 1.8cqh;
  height: 1.8cqh;
  left: -4cqh;
  bottom: -2.6cqh;
}
kbd {
  display: inline-grid;
  place-items: center;
  min-width: 2em;
  padding: .25em .55em;
  background: #fffaf0;
  color: #241a14;
  border-radius: 4px;
  box-shadow: 0 .22em 0 #b9a88c;
  font: 700 clamp(17px, 3cqh, 30px)/1.2 var(--font-body);
}
.tap kbd {
  animation: bob .7s ease-in-out infinite alternate;
}
@keyframes bob {
  to {
    translate: 0 -1cqh;
  }
}
.bars i {
  position: absolute;
  inset: 0 0 auto;
  height: 9cqh;
  background: #0b0806;
}
.bars i + i {
  inset: auto 0 0;
  height: 15cqh;
}
.words {
  position: absolute;
  left: 50%;
  bottom: 5cqh;
  translate: -50%;
  width: max-content;
  max-width: 92%;
  display: grid;
  justify-items: center;
  text-align: center;
  font: 700 clamp(18px, 4.6cqh, 60px)/1.15 var(--font-body);
  text-shadow: 0 0 .5cqh #000, 0 .3cqh .6cqh #000;
}
.words.story {
  bottom: 3cqh;
  font-size: clamp(20px, 5.4cqh, 70px);
}
.words b {
  font: 400 .7em/1.1 var(--font-display);
}
.title {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 2cqh;
  text-align: center;
  background: #ff8a3c;
  color: #1a1410;
}
.title p {
  font: 700 5cqh/1 var(--font-body);
}
.title h2 {
  max-width: 14ch;
  font-size: min(17cqh, 8.4cqw);
  line-height: 1;
}
.watch {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 2cqh;
  background: #0b0806d0;
  font: 400 6cqh/1 var(--font-display);
}
.watch .iconify {
  font-size: 14cqh;
  color: #ffc42e;
}
.skip {
  position: absolute;
  right: 3cqh;
  bottom: 4cqh;
  z-index: 1;
  font-size: 18px;
}
.skip .btn, .hold, button.inset {
  pointer-events: auto;
}
.hold {
  position: absolute;
  top: 25cqh;
  left: 2.4cqh;
  z-index: 1;
  border-radius: 4px;
  background: #14100cd9;
}
.verdict {
  position: absolute;
  inset: 22cqh 6% auto;
  display: grid;
  justify-items: center;
  gap: 1.4cqh;
  text-align: center;
  animation: slam .4s cubic-bezier(.2, 1.4, .4, 1);
}
.verdict .badge {
  font-size: 11cqh;
  animation: turn 1s cubic-bezier(.2, 1.4, .4, 1);
}
@keyframes turn {
  from {
    rotate: -420deg;
    scale: 2;
  }
}
.verdict h2 {
  padding: 1.2cqh 3cqh;
  background: #14100ce6;
  border-radius: 4px;
  font-size: clamp(28px, 7cqh, 90px);
}
.verdict b {
  font-weight: 400;
  color: var(--ink);
}
.verdict p {
  max-width: 40ch;
  padding: 1cqh 2cqh;
  background: #14100ce6;
  border-radius: 4px;
  font-size: clamp(17px, 2.8cqh, 30px);
}
.inset {
  position: absolute;
  left: 73.5%;
  top: 3%;
  width: 25%;
  height: 25%;
  border: 3px solid #fffaf0;
  border-radius: 4px;
}
.inset.large {
  left: 13%;
  top: 10%;
  width: 74%;
  height: 74%;
}
.inset kbd {
  position: absolute;
  right: 8px;
  bottom: 10px;
  font-size: 16px;
}
.finale {
  background: none;
}
.finale :deep(.card) {
  padding: 3cqh 3cqw;
  background: #10131f;
  border-radius: 4px;
}
@container (min-aspect-ratio: 6/5) {
  .finale {
    place-items: center start;
    padding-left: 4cqw;
  }
  .finale :deep(.card) {
    max-width: 50cqw;
  }
  .finale :deep(h2) {
    font-size: min(8cqh, 3.5cqw);
  }
}
.final {
  display: grid;
  gap: 14px;
}
.final li {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 16px;
  align-items: center;
  padding: 12px 16px;
  text-align: left;
  border-left: 6px solid var(--ink);
  background: #ffffff10;
  font-size: clamp(18px, 3cqh, 34px);
}
.stars {
  display: flex;
}
.stars i + i {
  margin-left: -.5em;
}
.tv :deep(.veil h2) {
  font-size: 7.4cqh;
}
.tv .final li {
  font-size: 5cqh;
}
.final em {
  grid-column: 1 / -1;
  font: 400 1.1em/1.1 var(--font-display);
}
.final small {
  grid-column: 1 / -1;
  font-size: 16px;
}
.thumbs button {
  position: absolute;
  pointer-events: auto;
  display: grid;
  place-items: center;
  width: 74px;
  height: 74px;
  border-radius: 50%;
  border: 2px solid #fff;
  background: #14100c99;
  font-size: 34px;
  right: 24px;
  bottom: 110px;
}
.thumbs button:nth-of-type(2) {
  right: 112px;
  bottom: 74px;
}
.thumbs button:nth-of-type(3) {
  right: 30px;
  bottom: 22px;
}
.stick {
  position: absolute;
  width: 110px;
  height: 110px;
  translate: -50% -50%;
  border: 2px solid #ffffffb0;
  border-radius: 50%;
}
.stick i {
  position: absolute;
  inset: 30px;
  border-radius: 50%;
  background: #ffffffc0;
}
</style>
