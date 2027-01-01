<script setup lang="ts">
import { rollCall, type RoundStart } from '~/games/battle'
import { Furrow, type Clan, type News, type NewsType } from '~/games/deepfurrow/engine'
import { CLANS, deepfurrow, TURN, type Order, type Setup } from '~/games/deepfurrow/room'
import { KINDS, LANDMARKS, RATE, SEAM, WATER, WIDE } from '~/games/deepfurrow/rules'
import { clipOf, HINTS, LESSON, LORE, RESULTS, SCENES, TITLES, UNITS, type SceneId, type Voice } from '~/games/deepfurrow/script'
import { CLIPS } from '~/games/deepfurrow/voices'
import { voices } from '~/games/deepfurrow/audio'
import { rehearse, Theatre } from '~/games/deepfurrow/theatre'
import { Under } from '~/games/deepfurrow/under'
import { aim, Crier, show, type Show } from '~/games/deepfurrow/words'
import { createStage, type Stage, type Tier } from '~/games/spud/stage'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()
const query = useRoute().query

const phase = ref<'setup' | 'play' | 'over'>('setup')
const setup = reactive<Setup>({ bots: 1, skill: 1, act: 0 })
let mine: Setup | undefined
const cut = ref<HTMLCanvasElement>(), hill = ref<HTMLCanvasElement>(), hand = ref<HTMLElement>(), wheel = ref<HTMLElement>()
/** The shaders are ready and the first picture stands. */
const ready = ref(false)
/** Without a TV the hill is a strip above the soil; it grows for stories and when your hero is up there. */
const large = ref(false)
let wanted: boolean | undefined
/** Words and numbers on the screen, renewed ten times a second */
const words = shallowRef<Show>({ mode: 'scene', act: 0, key: '', paused: false, wipe: false })
const shout = ref<{ text: string; team: number; loud: boolean; id: number }>()
interface Status { kind: number; choice: number[]; water: number; space: string; icon: string; can: boolean; fake: boolean; up: boolean; sun: number; hint: string; goal: string; abroad: boolean; skipped: [boolean, boolean]; stun: boolean; /** How much of the lesson is on: each button shows when it is its turn */ taught: number }
const hud = shallowRef<Status>({ kind: 0, choice: [0], water: 4, space: 'Grow', icon: 'mdi:sprout', can: true, fake: false, up: false, sun: 0, hint: '', goal: '', abroad: false, skipped: [false, false], stun: false, taught: 9 })
/** The next act is still getting ready. */
const staging = ref(false)
/** Look up: something happens on the hill */
/** What to do is new: it stands big in the middle for a moment. */
const fresh = ref(false)
let news = 0
/** Every second part is a key to press. */
const finger = import.meta.client && matchMedia('(pointer: coarse)').matches
const keyed = (text: string) => (finger ? text.replace(/the mouse button/i, 'your finger down') : text).replace('the TV', alone.value ? 'the hill' : 'the TV').replace('{side}', team ? 'right' : 'left').split(/(?<=[Pp]ress )(Space|[WQE])\b/)
const lookUp = ref<{ text: string; id: number }>()
const lore = ref(LORE[0]!)
const reduced = import.meta.client && matchMedia('(prefers-reduced-motion: reduce)').matches

let quiet = () => {}
let f: Furrow | undefined, under: Under | undefined, soil: Stage | undefined, theatre: Theatre | undefined, crier = new Crier()
let team = 0, names: string[] = [], frame = 0, last = 0, due = 0, refreshed = 0, serial = 0, odd = 0, run = 0
const presses = { space: 0, fake: 0, pop: 0, pause: 0 }
let kind = 0
const pointer = { x: 0, y: 0, hold: false }

const { tv, room, hosting, left, online, waiting: held, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, giveUp, ready: loaded, alone: practise, done, order, advance, settled, part, start: startRoom, settle } = useBattle<Setup, Order>('deepfurrow', {
  begin,
  play({ orders, hands }) {
    if (!f) return
    for (const [who, computer] of hands ?? []) {
      f.hand(who, computer)
      // Keys count on from where the computer stopped.
      if (who === team) [presses.space, presses.fake, presses.pop, presses.pause] = f.clans[team]!.done
    }
    for (const [who, one] of orders) f.lead(who, one)
    f.step()
    if (!tv) settleMe()
  },
  played: () => f?.beats,
  stop: toSetup,
  changed(now, joined) {
    if (joined) playSfx('ui.click')
    mine ??= { ...setup }
    Object.assign(setup, now.setup)
  }
})
const people = computed(() => room.value?.people.length ?? 1)
const total = computed(() => Math.min(2, people.value + setup.bots))
/** The hill is on this laptop too, because there is no TV. */
const alone = computed(() => !tv && (!online.value || !room.value?.screens))
const ACTS = ['From the start', ...TITLES.slice(1)]

onMounted(() => {
  initPlayer()
  window.addEventListener('keydown', keydown)
  window.addEventListener('pointerup', release)
  window.addEventListener('blur', release)
  enter(() => ({ ...setup, bots: 0 }))
  quiet = rehearse(0, { tv, tier: query.tier as Tier | undefined })
})
onBeforeUnmount(() => {
  quiet()
  halt()
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('pointerup', release)
  window.removeEventListener('blur', release)
})
watch(setup, (next) => {
  const now = room.value?.setup
  if (now && hosting.value && JSON.stringify(now) !== JSON.stringify(next)) settle({ ...next })
})

// ---------------------------------------------------------------- start and stop

function start() {
  if (room.value) return startRoom()
  practise({ seed: Math.floor(Math.random() * 2 ** 31), names: rollCall([playerName.value], 1, deepfurrow.computers), people: 1, setup: { ...setup, bots: 1 }, team: 0, key: '' })
}
function begin(round: RoundStart<Setup>) {
  halt()
  quiet()
  const next = f = new Furrow(round.seed, round.people, round.setup), id = ++run
  // For scripted players during development
  if (import.meta.dev) Object.assign(window, { furrow: { f: next, team: round.team, get under() { return under }, get theatre() { return theatre }, get soil() { return soil }, get me() { return me }, get lag() { return lag } } })
  team = round.team
  names = round.names
  kind = 0
  Object.assign(presses, { space: 0, fake: 0, pop: 0, pause: 0 })
  crier = new Crier()
  spoke = ''
  heardAt.clear()
  shout.value = undefined
  ready.value = false
  wanted = undefined
  phase.value = 'play'
  refresh(0)
  const open = async () => {
    if (f !== next) return
    if (tv || alone.value) await raise()
    if (!tv && cut.value && f === next) {
      dig()
      const stage = await createStage({ canvas: cut.value, scene: under!.scene, camera: under!.camera, sun: under!.sun, look: under!.look, tier: query.tier as Tier | undefined })
      if (run !== id) return stage.dispose()
      soil = stage
      under!.reflect(stage.renderer)
      await stage.warm()
    }
    if (f !== next) return
    ready.value = true
    // The server holds the first tick until every screen has its picture, so nobody misses the first words.
    if (online.value) loaded()
    last = performance.now()
    due = 0
    frame = requestAnimationFrame(loop)
  }
  void nextTick(open).catch(error => fail(next, error))
}
function fail(from: Furrow, error: unknown) {
  console.error(error)
  if (f === from) giveUp('This browser can’t draw the game. Try a recent Chrome, Edge or Safari.')
}
/** The shared world, on a TV or on a laptop without one */
async function raise() {
  if (!hill.value || !f || theatre) return
  const one = theatre = new Theatre(f, hill.value, { tv, reduced, tier: query.tier as Tier | undefined })
  prepare(f.stage.scene)
  await one.open()
}
/** Gets the recordings in: this scene first, then the rest of the story, then what the storyteller shouts. */
function prepare(first: SceneId = 'prologue') {
  const ids = Object.keys(SCENES) as SceneId[], from = ids.indexOf(first), files = ids.slice(from).flatMap(id => SCENES[id]).flatMap(({ who, line }) => clipOf(who, line)?.[0] ?? [])
  voices.rehearse([...new Set([...files, ...Object.values(CLIPS).map(([file]) => file)])])
}
// A TV that joins or leaves halfway
watch(alone, (now) => {
  if (phase.value !== 'play' || tv) return
  const from = f!
  if (now) void nextTick(raise).catch(error => fail(from, error))
  else {
    theatre?.dispose()
    theatre = undefined
    large.value = false
    voices.silence()
  }
})
/** New soil has its own scene. */
function dig() {
  const old = under
  soiled = f!.ground
  under = new Under(f!, { team, reduced })
  if (soil) {
    under.reflect(soil.renderer)
    soil.cut({ scene: under.scene, camera: under.camera, sun: under.sun, look: under.look })
  }
  under.frame(0, cut.value!.clientWidth / Math.max(1, cut.value!.clientHeight))
  old?.dispose()
  const clan = f!.clans[team]!
  Object.assign(me, { x: clan.x, y: clan.y, on: false })
  me.trail = []
  me.ahead = []
}
function halt() {
  run++
  f = undefined
  cancelAnimationFrame(frame)
  theatre?.dispose()
  soil?.dispose()
  under?.dispose()
  theatre = undefined
  soil = undefined
  under = undefined
  song = ''
  voices.silence()
  stopSong()
}
function toSetup() {
  halt()
  if (mine && !room.value) {
    Object.assign(setup, mine)
    mine = undefined
  }
  phase.value = 'setup'
}

// ---------------------------------------------------------------- your hero, ahead of the server

/** Where you see yourself. Digging answers at once; what the engine says corrects it softly. */
const me = { x: 0, y: 0, on: false, trail: [] as { x: number; y: number; at: number }[], ahead: [] as { x: number; y: number; r: number; at: number }[] }
const waiting = new Map<string, number>()
/** Seconds between sending an order and seeing it happen */
let lag = .06
function settleMe() {
  const text = JSON.stringify(f!.clans[team]!.order), at = waiting.get(text)
  if (at === undefined) return
  lag += ((performance.now() - at) / 1000 - lag) * .2
  waiting.clear()
}
function lead(now: number, dt: number, k: number, clan: Clan) {
  const x = clan.px + (clan.x - clan.px) * k, y = clan.py + (clan.y - clan.py) * k
  const own = clan.state === 'under' && clan.stun <= 0 && f!.playing && !f!.paused && !clan.computer && !away.value && !behind.value
  if (!own) {
    Object.assign(me, { x, y, on: false })
    me.trail = []
    me.ahead = []
    return
  }
  const { ground } = f!, [tx, ty] = target(), dx = tx - me.x, dy = ty - me.y, far = Math.hypot(dx, dy)
  me.on = true
  if (pointer.hold && far > .7) {
    const go = Math.min(far, f!.pace({ ...clan, x: me.x, y: me.y }, dx / far, dy / far) * dt)
    me.x += dx / far * go
    me.y += dy / far * go
    f!.push(me)
    const before = me.ahead.at(-1)
    if (!before || Math.hypot(before.x - me.x, before.y - me.y) > .35) me.ahead.push({ x: me.x, y: me.y, r: 2, at: now })
  }
  const late = online.value ? lag : 1 / RATE
  me.trail.push({ x: me.x, y: me.y, at: now })
  while (me.trail.length > 2 && me.trail[1]!.at < now - late * 1000) me.trail.shift()
  const then = me.trail[0]!, ex = x - then.x, ey = y - then.y, off = Math.hypot(ex, ey), fix = off > 4.5 ? 1 : 1 - Math.exp(-dt * (off > 1.6 ? 7 : 3))
  me.x += ex * fix
  me.y += ey * fix
  for (const spot of me.trail) {
    spot.x += ex * fix
    spot.y += ey * fix
  }
  me.ahead = me.ahead.filter(one => now - one.at < 500 && !ground.open(one.x, one.y))
}
/** Where the pointer is in the soil */
function target(): [number, number] {
  const clan = f!.clans[team]!
  if (!under) return [clan.x, clan.y]
  if (clan.state !== 'under' && large.value && theatre?.hill) return [theatre.hill.where(pointer.x), 0]
  if (abroad()) return [me.x + pointer.x * 30, me.y - pointer.y * 20]
  return under.where(pointer.x, pointer.y)
}
/** On the screen of the other laptop, where you can't point at your own hero */
function abroad() {
  const clan = f!.clans[team]!
  return f!.stage.act === 5 && !alone.value && (clan.x > SEAM) !== (team === 1)
}
let sentAt = 0
function command(urgent = false) {
  // Until you have your clan back, your keys would count from the wrong number and press something you didn't.
  if (!f || tv || away.value || behind.value || !settled() || f.clans[team]!.computer) return
  const now = performance.now()
  if (!urgent && now - sentAt < 1000 / RATE) return
  const [x, y] = target(), whole = (n: number, low: number, high: number) => Math.max(low, Math.min(high, Math.round(n * 8)))
  const value: Order = [whole(x, -200, 1400), whole(y, -100, 400), pointer.hold ? 1 : 0, kind, presses.space, presses.fake, presses.pop, presses.pause]
  sentAt = now
  if (!online.value) return f.lead(team, value)
  const text = JSON.stringify(value)
  if (text !== JSON.stringify(f.clans[team]!.order)) waiting.set(text, now)
  if (waiting.size > 40) waiting.delete(waiting.keys().next().value!)
  order(value)
}

// ---------------------------------------------------------------- every frame

function loop(now: number) {
  if (!f) return
  frame = requestAnimationFrame(loop)
  // The first frame after a long wait for shaders can be dated seconds before it.
  const ms = Math.max(0, now - last), dt = Math.min(.1, ms / 1000)
  last = now
  if (phase.value === 'play') {
    command()
    if (online.value) advance(now, dt * RATE)
    else for (due = Math.min(4, due + dt * RATE); due >= 1; due--) f.step()
  }
  for (const item of f.news.splice(0)) heard(item, now)
  if (f.stage.mode === 'end' && phase.value === 'play') decide()
  const k = f.paused ? 1 : online.value ? part() : Math.min(1, due), still = f.paused ? 0 : dt
  if (now - refreshed > 90) refresh(now)
  if (!tv && under && cut.value) {
    if (soiled !== f.ground) dig()
    const clan = f.clans[team]!
    lead(now, still, k, clan)
    if (!large.value) {
      under.follow = alone.value
      // The whole hill falls in, on both laptops and the TV at once.
      if (f.stage.scene === 'collapse') under.cave(Math.min(1, f.stage.t / RATE / SCENES.collapse[0]!.time), still)
      under.update(still, k, me.on ? me : undefined)
      under.frame(dt, cut.value.clientWidth / Math.max(1, cut.value.clientHeight), [pointer.x, pointer.y])
      soil?.render(ms)
      if (clan.digging && f.playing && !f.paused) playSfx('deepfurrow.dig')
      ghost(now)
    }
  }
  // The strip runs at half the frames: it is small, and the soil matters more.
  odd++
  spare += ms
  if (theatre && (tv || large.value || odd % 2)) {
    if (theatre.hill) theatre.hill.align = tv || large.value || f.stage.mode === 'scene' || !under ? undefined : [under.camera.position.x, strip()]
    theatre.render(tv || large.value ? spare : 16, f.paused ? 0 : Math.min(.1, spare / 1000), k)
    spare = 0
  }
}
let soiled: Furrow['ground'] | undefined, spare = 0
/** How much hill fits above the soil, so that one is right above the other */
function strip() {
  const { camera } = under!, half = Math.tan(camera.fov * Math.PI / 360) * camera.position.z
  return half * 2 * cut.value!.clientWidth / Math.max(1, cut.value!.clientHeight)
}

// ---------------------------------------------------------------- what you hear

type Sfx = Parameters<typeof playSfx>[0]
/** Sounds of the hill. They come from the TV, or from a laptop without one, and never tell a fake from a real sprout. */
const ABOVE: Partial<Record<NewsType, Sfx>> = {
  hit: 'deepfurrow.clash', fell: 'deepfurrow.pop', sprout: 'deepfurrow.rustle', burst: 'deepfurrow.burst', ambush: 'deepfurrow.ambush', stomp: 'deepfurrow.stomp', fooled: 'deepfurrow.fooled', fade: 'deepfurrow.fade', heroUp: 'deepfurrow.up', slam: 'deepfurrow.slam', green: 'deepfurrow.green',
  geyser: 'deepfurrow.geyser', compost: 'deepfurrow.steam', grabbed: 'deepfurrow.grabbed', headlights: 'deepfurrow.lights', sweep: 'deepfurrow.sweep', gate: 'deepfurrow.clash', knot: 'deepfurrow.knot', lead: 'deepfurrow.lead', tenLeft: 'deepfurrow.lead',
  honk: 'deepfurrow.honk', spike: 'deepfurrow.spike', radiator: 'deepfurrow.grille', stalled: 'deepfurrow.stall', joined: 'deepfurrow.joined', crossing: 'deepfurrow.cross', boulder: 'deepfurrow.lead', smash: 'deepfurrow.heave', push: 'deepfurrow.push',
  heave: 'deepfurrow.heave', sinking: 'deepfurrow.sink', swayed: 'deepfurrow.sway', stink: 'deepfurrow.stink', result: 'deepfurrow.win', caught: 'deepfurrow.green', clear: 'deepfurrow.beat', beetles: 'deepfurrow.stink'
}
/** Sounds of your own soil, only for you */
const BELOW: Partial<Record<NewsType, Sfx>> = {
  grow: 'deepfurrow.grow', dry: 'deepfurrow.no', noExit: 'deepfurrow.no', exit: 'deepfurrow.exit', pocket: 'deepfurrow.pocket', flood: 'deepfurrow.flood', thief: 'deepfurrow.thief', washed: 'deepfurrow.pop', beat: 'deepfurrow.beat', bump: 'deepfurrow.bump'
}
const LOOK: Partial<Record<NewsType, string>> = { headlights: 'Headlights! Get under', radiator: 'The radiator is open. Pop up and slam it', beetles: 'Beetles on the hill' }
function heard(item: News, now: number) {
  if (!f || behind.value) return
  const { type } = item, own = item.team === team && !tv
  if (!tv) under?.tell(item)
  theatre?.tell(item)
  if ((tv || alone.value) && !f.buried(item)) {
    const sound = type === 'heroDown' ? item.n ? undefined : 'deepfurrow.dive' : ABOVE[type]
    if (sound) playSfx(sound)
    const cry = crier.cry(item, now)
    if (cry) {
      shout.value = { ...cry, id: ++serial }
      // In the lesson, and while somebody explains what to do, the shouts are only written. Nobody talks all the time
      // says the same thing twice in a row, or breaks off a word, except for a warning.
      const again = now - (heardAt.get(cry.line) ?? -1e9) < 45_000, busy = now < story || (fresh.value && !!words.value.objective)
      if (f.stage.act && !busy && (WARNINGS.includes(type) || (!again && now > talked + (cry.loud ? 1200 : 5000)))) {
        talked = now + speak(cry.who, cry.line) * 1000
        heardAt.set(cry.line, now)
      }
    }
  }
  if (!tv && (own || (type === 'bump' && item.team < 0)) && BELOW[type]) playSfx(BELOW[type])
  if (!tv && !alone.value) {
    if (type === 'result' && f.won < 2) playSfx(f.won === team || f.won < 0 ? 'deepfurrow.win' : 'deepfurrow.lose')
    else if (type === 'joined' || type === 'push' || type === 'heave' || type === 'spike') playSfx(ABOVE[type]!)
  }
  if (!tv && f.playing && !hud.value.up) {
    const text = type === 'compost' ? `Compost steams at the ${LANDMARKS[item.n]!.id}` : LOOK[type] ?? (type === 'sprout' && item.team !== team && !f.truce ? 'Leaves on the hill!' : undefined)
    if (text) lookUp.value = { text, id: ++serial }
  }
  if (type === 'drained' && own && item.n) say(HINTS.compost)
  if (type === 'pocket' && own && !item.n) say(HINTS.water)
  if (type === 'noExit' && own) say(HINTS.noExit)
  if (type === 'dry' && own) say(HINTS.dry)
  if (type === 'thief' && own) say(HINTS.thief)
  if (type === 'stage') {
    waiting.clear()
    lore.value = LORE[(f.beats + f.stage.act * 5 + team * 7) % LORE.length]!
    wanted = undefined
  }
}
const WARNINGS: NewsType[] = ['headlights', 'radiator', 'boulder']
let song = '', spoke = '', story = 0, talked = 0
const heardAt = new Map<string, number>()
/** Out loud, from the TV, or from a laptop without one. Gives back how many seconds it takes. */
function speak(who: Voice, line: string) {
  const clip = clipOf(who, line)
  if (clip) voices.say(...clip)
  return clip?.[1] ?? 0
}
function music() {
  if (!f || (!tv && !alone.value)) {
    if (song) stopSong()
    song = ''
    return
  }
  const { act, mode, scene } = f.stage, next = f.paused || mode === 'end' ? '' : scene === 'epilogue' || act === 0 ? 'deepfurrowhearth' : ['', 'deepfurrowrain', 'deepfurrowgold', 'deepfurrowdusk', 'deepfurrowroot', 'deepfurrowengine'][act]!
  if (next === song) return
  song = next
  if (next) startSong(next as Parameters<typeof startSong>[0])
  else stopSong()
}

// ---------------------------------------------------------------- what the screen says

let told = { text: '', until: 0 }
const say = (text: string) => {
  told = { text, until: performance.now() + 3800 }
}
let stuck = { beat: -1, since: 0 }, water = 0, stopped = false
function refresh(now: number) {
  if (!f) return
  refreshed = now
  staging.value = !!theatre?.busy
  const next = show(f), clan = f.clans[team]!
  if (next.key !== words.value.key) news = now
  words.value = next
  fresh.value = now - news < 5000
  music()
  // Not before the first tick: the curtain is still shut.
  if (next.key !== spoke && f.beats && !behind.value) {
    spoke = next.key
    // Whoever skips a scene also skips what they were saying.
    if (tv || alone.value) {
      if (next.say) story = now + speak(next.caption?.who ?? 'narrator', next.say) * 1000
      else voices.silence()
    }
  }
  if (next.paused && !stopped) voices.silence()
  stopped = next.paused
  if (next.left !== undefined && next.left <= 9 && next.left > 0 && next.mode === 'play' && !f.paused && (tv || alone.value)) playSfx('deepfurrow.tick')
  if (tv) return
  if (clan.water > water && f.playing) playSfx('deepfurrow.drop')
  water = clan.water
  const choice = f.choice, what = choice[Math.min(kind, choice.length - 1)]!, up = clan.state === 'up', rock = f.playing ? f.rockNear(clan) : undefined, flood = f.playing && f.canFlood(clan)
  kind = Math.min(kind, choice.length - 1)
  const [space, icon, can] = up ? ['Slam', 'mdi:arrow-collapse-down', true] : rock ? [rock.last ? 'Push!' : 'Smash', 'mdi:hammer', true] : flood ? ['Flood', 'mdi:waves', clan.water >= WATER.flood] : [`Grow ${UNITS[what]!.name}`, 'mdi:sprout', clan.water >= KINDS[what]!.cost]
  const beat = Math.min(f.clans[0].lesson, f.clans[1].lesson), teach = f.stage.act === 0 && f.playing
  if (beat !== stuck.beat) stuck = { beat, since: now }
  const late = now - stuck.since > 8000
  const { lesson } = clan, hint = told.until > now && !teach ? told.text
    : up && clan.sun > .55 ? HINTS.dive : rock ? rock.last ? HINTS.push : HINTS.boulder : flood ? HINTS.flood : abroad() ? HINTS.abroad : ''
  hud.value = {
    kind, choice, water: clan.water, space, icon, can, fake: !f.truce && f.stage.act !== 4, up, sun: clan.sun, hint, stun: clan.stun > 0, taught: teach ? beat : 9,
    goal: teach ? lesson > beat ? `${LESSON[Math.min(3, lesson - 1)]!.done}. Wait for the other clan.` : beat > 3 ? LESSON[3]!.done : late ? LESSON[beat]!.more : LESSON[beat]!.laptop : aim(f)?.[1] ?? '',
    abroad: f.playing && abroad(),
    skipped: [f.clans[0].skip, f.clans[1].skip]
  }
  large.value = alone.value && (wanted ?? (next.mode === 'scene' || next.mode === 'end' || up || clan.state === 'rise'))
}
/** When somebody is stuck in the lesson, a hand shows the drag. */
function ghost(now: number) {
  const o = hand.value
  if (!o || !f || !under) return
  const clan = f.clans[team]!, beat = Math.min(f.clans[0].lesson, f.clans[1].lesson), on = f.playing && f.stage.act === 0 && clan.lesson === beat && (beat === 0 || beat === 2) && now - stuck.since > 8000 && clan.state === 'under' && !pointer.hold
  o.style.opacity = on ? '1' : '0'
  if (!on) return
  const k = (now - stuck.since - 8000) / 3400 % 1, go = Math.min(1, k * 1.25), goal = beat ? WIDE / 2 + (team ? 8 : -8) : clan.x + (team ? -5 : 5), top = f.ground.lid(goal) + (beat ? 4 : .5)
  // Alone, the hill takes the top 24% of the screen.
  const [x, y] = under.at(clan.x + (goal - clan.x) * go, clan.y + (top - clan.y) * go)
  o.style.transform = `translate(${(x + 1) * 50}cqw, ${(1 - y) * (alone.value ? 38 : 50)}cqh) scale(${k > .84 ? 1.15 : 1})`
  if (k < .8) playSfx('deepfurrow.scratch')
}

// ---------------------------------------------------------------- hands

function point(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  pointer.x = (event.clientX - box.left) / box.width * 2 - 1
  pointer.y = 1 - (event.clientY - box.top) / box.height * 2
  wheel.value?.style.setProperty('--turn', `${Math.atan2(pointer.x * 1.5, pointer.y)}rad`)
}
function hold(event: PointerEvent) {
  point(event)
  if (event.button) return
  pointer.hold = true
  command(true)
}
function release() {
  if (!pointer.hold) return
  pointer.hold = false
  command(true)
}
function press(what: keyof typeof presses) {
  if (!f || tv) return
  presses[what] = (presses[what] + 1) % TURN
  // The same sound as growing a troop: the other clan sits next to you.
  if (what === 'fake' && f.playing && hud.value.fake && hud.value.water) playSfx('deepfurrow.grow')
  command(true)
}
function pick(n: number) {
  const { length } = hud.value.choice
  if (length < 2) return
  kind = (n + length) % length
  hud.value = { ...hud.value, kind }
  playSfx('deepfurrow.switch')
  command(true)
}
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value !== 'play' || tv) return
  const { code } = event, act: Record<string, () => void> = {
    Space: () => press('space'), KeyE: () => pick(kind + 1), KeyQ: () => press('fake'), KeyW: () => press('pop'), KeyP: () => press('pause'), Escape: () => press('pause'),
    Tab: () => {
      if (alone.value) wanted = !large.value
    }
  }
  for (const n of [1, 2, 3, 4]) act[`Digit${n}`] = () => n <= hud.value.choice.length && pick(n - 1)
  if (!act[code]) return
  event.preventDefault()
  if (event.repeat) return
  // A focused button would get the same press.
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
  act[code]()
}
function decide() {
  phase.value = 'over'
  // Both clans sink the harvester together, so nobody wins.
  done()
}
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="CLANS">
    <Button v-if="room?.people.length === 2" icon="mdi:play" :disabled="room.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="den">
      <section aria-label="Game settings">
        <h2 v-if="away">Getting you back to your clan…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="deepfurrow" title="Deep Furrow" :left="left" :inks="CLANS" rule="Two clans, one hill." />
        <template v-else>
          <h2>Dig in secret, burst out on top</h2>
          <p class="tip">Your laptop shows your tunnels, and only you see them. The TV shows the hill that both clans fight for. Later you need each other: something bigger is coming.</p>
        </template>
        <template v-if="!away">
          <fieldset :disabled="!hosting">
            <legend>Start at</legend>
            <select v-model.number="setup.act" class="text-field" aria-label="Start at"><option v-for="(name, i) in ACTS" :key="name" :value="i">{{ name }}</option></select>
          </fieldset>
          <fieldset v-if="people < 2" :disabled="!hosting">
            <legend>The computer plays</legend>
            <div class="chips">
              <label v-for="(name, i) in ['Gentle', 'Fair', 'Sly']" :key="name"><input v-model.number="setup.skill" type="radio" name="skill" :value="i"><span>{{ name }}</span></label>
            </div>
          </fieldset>
          <div class="go">
            <Button v-if="!room" size="lg" icon="mdi:play" @click="start">Practise against the computer</Button>
            <Button v-else-if="hosting && people === 2" size="lg" icon="mdi:play" :disabled="room.running" @click="start">Start</Button>
            <Button v-else-if="hosting" variant="line" icon="mdi:robot" :disabled="room.running" @click="settle({ ...setup, bots: 1 }); startRoom()">Start against the computer</Button>
            <Button v-if="!room && roomy" variant="line" icon="mdi:television" :disabled="opening" @click="createWithTv({ ...setup, bots: 0 })">Two laptops and a TV</Button>
            <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ ...setup, bots: 0 })">{{ opening ? 'Opening room…' : 'Two laptops' }}</Button>
          </div>
          <p v-if="room?.running" role="status">A game is on. You’re in the next one.</p>
          <p v-else-if="room && !hosting" role="status">The host starts the game.</p>
          <p v-else-if="room && total < 2" role="status">Now open this room on the other laptop.</p>
        </template>
        <p v-if="problem || trouble" class="problem" role="alert">{{ problem || trouble }}</p>
      </section>
      <section class="how" aria-label="How to play">
        <h3>Your keys</h3>
        <dl>
          <div><dt><Icon name="mdi:mouse" /></dt><dd>Hold the button to dig to your pointer</dd></div>
          <div><dt><kbd>Space</kbd></dt><dd>Grow a troop. It walks your tunnel to the hill</dd></div>
          <div><dt><kbd>Q</kbd></dt><dd>Push up fake leaves. Nobody can tell them apart</dd></div>
          <div><dt><kbd>W</kbd></dt><dd>Pop up on the hill to fight, and dive back</dd></div>
          <div><dt><kbd>E</kbd></dt><dd>Switch troop</dd></div>
        </dl>
      </section>
    </div>
  </div>

  <div v-else class="match" :class="{ tv, alone, large }" :data-lag="Math.round(lag * 1000)" :style="{ '--clan': CLANS[team] }">
    <canvas v-if="!tv" ref="cut" class="cut" role="img" aria-label="Your tunnels under the hill" @pointerdown="hold" @pointermove="point" @contextmenu.prevent />
    <div v-if="tv || alone" class="world" @pointerdown="hold" @pointermove="point">
      <canvas ref="hill" role="img" aria-label="The hill" />
      <FurrowShow v-if="tv || large" :show="words" :shout="shout" />
      <button v-if="!tv && phase === 'play' && words.mode === 'play'" class="tab" :aria-label="large ? 'Back to your tunnels' : 'Enlarge the hill'" @pointerdown.stop @click="wanted = !large"><kbd>Tab</kbd></button>
    </div>

    <template v-if="!tv && phase === 'play'">
      <div ref="hand" class="hand" aria-hidden="true"><Icon name="mdi:cursor-default-click" /></div>
      <template v-if="words.mode === 'play' && !large">
        <div class="head" :class="{ fresh: fresh || words.act === 0 }">
          <p :key="hud.goal" class="goal" role="status"><template v-for="(bit, i) in keyed(hud.goal)" :key="i"><kbd v-if="i % 2">{{ bit }}</kbd><template v-else>{{ bit }}</template></template></p>
          <div v-if="words.race" class="race" aria-hidden="true"><i :style="{ width: Math.min(1, words.race[0]) * 50 + '%', background: CLANS[0] }" /><i :style="{ width: Math.min(1, words.race[1]) * 50 + '%', background: CLANS[1] }" /></div>
          <b v-if="words.left !== undefined" class="left" :class="{ late: words.left <= 10 }">{{ words.left }}</b>
        </div>
        <p v-if="lookUp && !fresh && words.act" :key="lookUp.id" class="look" role="status" @animationend="lookUp = undefined"><Icon name="mdi:arrow-up-bold" />{{ lookUp.text }}<Icon name="mdi:arrow-up-bold" /></p>
      </template>
      <p v-if="hud.abroad && words.mode === 'play'" class="over" :class="{ right: team === 0 }" aria-hidden="true"><Icon :name="team ? 'mdi:arrow-left-bold' : 'mdi:arrow-right-bold'" /><FurrowTroop :kind="0" :team="team" /></p>
      <p v-if="hud.abroad && words.mode === 'play'" ref="wheel" class="wheel" aria-hidden="true"><Icon name="mdi:arrow-up-bold" /></p>
      <p v-if="hud.hint && words.mode === 'play'" :key="hud.hint" class="hint" role="status"><template v-for="(bit, i) in keyed(hud.hint)" :key="i"><kbd v-if="i % 2">{{ bit }}</kbd><template v-else>{{ bit }}</template></template></p>
      <div v-if="words.mode === 'play'" class="deck" :class="{ stun: hud.stun }">
        <div v-if="hud.choice.length > 1" class="troops">
          <button v-for="(id, i) in hud.choice" :key="id" :class="{ on: hud.kind === i }" :title="`${UNITS[id]!.name}: ${UNITS[id]!.about}`" @click="pick(i)">
            <FurrowTroop :kind="id" :team="team" /><span class="cost"><i v-for="n in KINDS[id]!.cost" :key="n" /></span>
          </button>
          <kbd>E</kbd>
        </div>
        <button v-if="hud.taught" class="main" :class="{ dry: !hud.can, now: hud.taught === 1 }" @click="press('space')"><kbd>Space</kbd><Icon :name="hud.icon" /><span>{{ hud.space }}</span></button>
        <button v-if="hud.fake && hud.taught > 2" :class="{ dry: !hud.water, now: hud.taught === 3 }" @click="press('fake')"><kbd>Q</kbd><Icon name="mdi:leaf" /><span>Fake leaves</span></button>
        <button v-if="words.act !== 4 && hud.taught > 1" :class="{ hot: hud.up && hud.sun > .55, now: hud.taught === 2 && !hud.up }" @click="press('pop')"><kbd>W</kbd><Icon :name="hud.up ? 'mdi:arrow-down-bold' : 'mdi:arrow-up-bold'" /><span>{{ hud.up ? 'Dive' : 'Pop up' }}</span><i v-if="hud.sun > .03" class="sun" :style="{ width: hud.sun * 100 + '%' }" /></button>
      </div>
      <section v-if="(words.mode === 'scene' || words.mode === 'result') && !alone && words.key !== 'collapse0'" class="wait">
        <h2><Icon name="mdi:television-play" /> Look at the TV</h2>
        <p v-if="words.mode === 'result'">{{ words.result === RESULTS.red || words.result === RESULTS.gold ? (RESULTS[words.result === RESULTS[team ? 'gold' : 'red'] ? 'won' : 'lost'][(words.wins?.[0] ?? 0) + (words.wins?.[1] ?? 0) - 1] ?? RESULTS.won[0]) : words.result === RESULTS.even ? RESULTS.tied[0] : words.result }}</p>
        <p v-else>{{ lore }}</p>
      </section>
      <button v-if="words.mode === 'scene'" class="skip" @click="press('space')"><kbd>Space</kbd> {{ hud.skipped[team] && online ? 'Waiting for the other clan' : 'Skip' }} <i v-for="(ok, i) in online ? hud.skipped : []" :key="i" :class="{ ok }" :style="{ '--clan': CLANS[i] }" /></button>
      <BattleNotes :away="away" :behind="behind" :relieved="relieved" :lost="false" :open="false" gone="" yours="The computer dug for you while you were away. It’s your turn again." />
    </template>

    <div class="wipe" :class="{ shut: words.wipe || staging }" aria-hidden="true"><i /><i /></div>
    <div v-if="!ready || (online && held)" class="curtain" role="status"><FurrowTroop :kind="0" :team="0" /><FurrowTroop :kind="1" :team="1" /><p>{{ ready ? 'Ready. Waiting for the other screens…' : 'Warming up the soil…' }}</p></div>
    <PlayCard v-if="words.paused && phase === 'play'" title="Paused">
      <p v-if="tv">Press P on a laptop to go on.</p>
      <dl v-else class="keys">
        <div><dt>Mouse button</dt><dd>Hold it to dig</dd></div>
        <div><dt>Space</dt><dd>Grow a troop, or slam when you are up</dd></div>
        <div><dt>E, Q, W</dt><dd>Switch troop, fake leaves, pop up</dd></div>
      </dl>
      <template #actions>
        <Button v-if="!tv" icon="mdi:play" @click="press('pause')">Keep going</Button>
        <Button v-if="!room && !tv" variant="line" @click="toSetup">Change the game</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over'" over :title="RESULTS.end">
      <p>{{ names.join(' and ') }} sank Thresher #9 together.</p>
      <template #actions>
        <Button v-if="hosting || tv" icon="mdi:replay" @click="start">Play again</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Change the game' }}</Button>
        <Button v-if="!room" variant="line" @click="emit('exit')">Leave</Button>
      </template>
    </PlayCard>
  </div>
</template>

<style scoped>
.setup {
  height: 100%;
  overflow-y: auto;
  color: var(--color-stage-text);
}
.den {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 32px clamp(28px, 6vw, 96px);
  max-width: 980px;
  margin-inline: auto;
  padding: clamp(18px, 3vw, 48px) 16px 40px;
}
h2 {
  font-size: clamp(28px, 3vw, 42px);
}
h3 {
  font-size: 22px;
  margin-bottom: 10px;
}
.tip {
  margin-top: 10px;
  color: var(--color-stage-dim);
}
fieldset {
  margin-top: 20px;
}
legend {
  font-weight: 700;
  margin-bottom: 8px;
}
select {
  width: 100%;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chips label {
  position: relative;
}
.chips input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.chips span {
  display: grid;
  place-items: center;
  min-height: 44px;
  padding-inline: 16px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
}
.chips input:checked + span {
  border-color: var(--color-sulphur);
  color: var(--color-sulphur);
}
.chips input:focus-visible + span {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
.go {
  display: grid;
  gap: 10px;
  margin: 24px 0 12px;
}
.problem {
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 10px 14px;
}
.how dl,
.keys {
  display: grid;
  gap: 12px;
}
.how dl div {
  display: grid;
  grid-template-columns: 76px 1fr;
  align-items: center;
  gap: 12px;
}
.how dt {
  font-size: 24px;
}
.keys div {
  display: grid;
  grid-template-columns: 1fr 1.6fr;
  gap: 12px;
  text-align: left;
}
.keys dt {
  font-weight: 700;
}
kbd {
  display: inline-grid;
  place-items: center;
  min-width: 1.7em;
  padding: .1em .45em;
  border: 2px solid currentcolor;
  border-radius: 4px;
  font: 700 15px var(--font-label);
}

.match {
  position: relative;
  height: 100%;
  overflow: hidden;
  container-type: size;
  background: #1b1210;
  color: #fff6dc;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.cut {
  position: absolute;
  inset: 0;
  cursor: crosshair;
}
.alone .cut {
  top: 24%;
  height: 76%;
}
.world {
  position: absolute;
  inset: 0;
}
.alone .world {
  height: 24%;
  border-bottom: 3px solid #1b1210;
}
.alone.large .world {
  height: 100%;
  border: 0;
}
.tab {
  position: absolute;
  right: 10px;
  top: 10px;
  background: #1b1210cc;
  border-color: transparent;
}
.over {
  position: absolute;
  left: 12px;
  top: 50%;
  display: flex;
  align-items: center;
  font-size: 76px;
  color: var(--clan);
  filter: drop-shadow(0 4px 0 #1b1210);
  pointer-events: none;
  animation: nod .7s ease-in-out infinite alternate;
}
.over.right {
  left: auto;
  right: 12px;
  flex-direction: row-reverse;
}
.over > :last-child {
  width: 76px;
  height: 76px;
}
@keyframes nod {
  to { translate: -12px; }
}
.tv :deep(.card) {
  max-width: 84cqw;
}
.tv :deep(.card h2) {
  font-size: 10cqh;
}
.tv :deep(.card p) {
  font-size: 5cqh;
}
.wheel {
  position: absolute;
  left: 50%;
  top: 50%;
  display: grid;
  place-items: center;
  width: 132px;
  height: 132px;
  margin: -66px;
  border: 5px dashed var(--clan);
  border-radius: 50%;
  font-size: 92px;
  color: #fdf6e3;
  filter: drop-shadow(0 4px 0 #1b1210);
  pointer-events: none;
}
.wheel > * {
  rotate: var(--turn, 0rad);
}
.hand {
  position: absolute;
  left: 0;
  top: 0;
  opacity: 0;
  pointer-events: none;
  font-size: 54px;
  color: #fff;
  filter: drop-shadow(0 3px 0 #1b1210);
  transition: opacity .3s;
}
.alone .hand {
  top: 24%;
}
.head {
  position: absolute;
  top: 10px;
  left: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  gap: 14px;
  pointer-events: none;
}
.alone .head {
  top: calc(24% + 8px);
}
.goal {
  flex: 1;
  font: 700 clamp(17px, 2.5cqh, 24px)/1.2 var(--font-body);
  text-shadow: 0 2px 0 #1b1210, 0 0 6px #1b1210, 0 0 2px #1b1210;
  text-wrap: balance;
}
.goal kbd,
.hint kbd {
  display: inline-block;
  padding: .1em .45em;
  font-size: .78em;
  vertical-align: .08em;
  border: 2px solid currentColor;
  border-radius: 4px;
  font-weight: 800;
}
/* New things to do start big and in the middle, and then make room. */
.fresh {
  align-items: flex-start;
}
.fresh .goal {
  flex: 0 1 auto;
  margin: 1.5cqh auto 0;
  max-width: 21em;
  padding: .45em .8em .5em;
  background: #1b1210e6;
  border-radius: 4px;
  font-size: clamp(22px, 4.6cqh, 44px);
  text-align: center;
  text-shadow: none;
  animation: land .35s cubic-bezier(.2, 1.4, .4, 1) both;
}
.deck .now {
  border-color: #fff6dc;
  animation: now .6s ease-in-out infinite alternate;
}
@keyframes now {
  to { translate: 0 -10px; }
}
@keyframes land {
  from { opacity: 0; translate: 0 -24px; }
}
.race {
  display: flex;
  justify-content: space-between;
  width: 24cqw;
  height: 14px;
  background: #1b1210;
  border: 3px solid #1b1210;
  border-radius: 4px;
}
.race i {
  transition: width .25s linear;
}
.left {
  min-width: 2.2ch;
  font: 400 28px var(--font-display);
  text-align: right;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 2px 0 #1b1210;
}
.late {
  color: #ff8a5a;
}
.look {
  position: absolute;
  top: 12%;
  left: 50%;
  translate: -50%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 18px 10px;
  background: #ffe08a;
  color: #1b1210;
  border-radius: 4px;
  font: 400 clamp(18px, 3cqh, 28px) var(--font-display);
  pointer-events: none;
  animation: look 1.9s both;
}
.alone .look {
  top: 31%;
}
.hint {
  position: absolute;
  bottom: 108px;
  left: 50%;
  translate: -50%;
  padding: 8px 16px;
  background: #1b1210e0;
  border-radius: 4px;
  font: 600 20px var(--font-body);
  pointer-events: none;
  animation: in .25s both;
}
.deck {
  position: absolute;
  bottom: 14px;
  left: 50%;
  translate: -50%;
  display: flex;
  align-items: stretch;
  gap: 8px;
}
.deck button {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 62px;
  padding: 6px 14px;
  overflow: hidden;
  background: #1b1210e0;
  border: 3px solid #1b1210;
  border-radius: 4px;
  font: 700 18px var(--font-label);
  white-space: nowrap;
}
.deck button:hover {
  border-color: #fff6dc88;
}
.deck .main {
  background: var(--clan);
  color: #1b1210;
  min-width: 232px;
  font-size: 20px;
}
.deck .iconify,
.deck :deep(.iconify) {
  font-size: 24px;
}
.deck .dry {
  background: #3a2c26;
  color: #b8a890;
}
.stun {
  opacity: .5;
}
.troops {
  position: relative;
  display: flex;
  gap: 4px;
}
.troops > kbd {
  position: absolute;
  top: -15px;
  left: -8px;
  background: #1b1210;
}
.troops button {
  flex-direction: column;
  gap: 1px;
  padding: 3px 7px;
}
.troops svg {
  width: 42px;
  height: 42px;
}
.troops .on {
  background: #fff6dc;
}
.cost {
  display: flex;
  gap: 2px;
}
.cost i {
  width: 9px;
  height: 9px;
  background: #39b4f2;
  border-radius: 0 50% 50%;
  rotate: 45deg;
}
.sun {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 6px;
  background: #8ad048;
}
.hot {
  background: #5f9a2a !important;
  animation: hot .5s infinite alternate;
}
.wait {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 18px;
  padding: 24px;
  background: #1b1210c8;
  text-align: center;
  pointer-events: none;
}
.wait h2 {
  display: flex;
  align-items: center;
  gap: .4em;
  font-size: clamp(36px, 8cqh, 72px);
}
.wait p {
  max-width: 30em;
  font-size: 22px;
}
.skip {
  position: absolute;
  right: 18px;
  bottom: 18px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: #1b1210d0;
  border-radius: 4px;
  font: 700 18px var(--font-label);
}
.skip i {
  width: 14px;
  height: 14px;
  border: 2px solid var(--clan);
  border-radius: 50%;
}
.skip .ok {
  background: var(--clan);
}
.wipe {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}
/* Two jaws of soil */
.wipe i {
  position: absolute;
  left: 0;
  right: 0;
  height: 60%;
  background: #2a1b14;
  transition: transform .42s cubic-bezier(.6, 0, .3, 1);
}
.wipe i:first-child {
  top: 0;
  clip-path: polygon(0 0, 100% 0, 100% 88%, 94% 97%, 87% 86%, 79% 98%, 70% 88%, 62% 100%, 53% 87%, 44% 96%, 36% 85%, 27% 99%, 18% 88%, 9% 97%, 0 86%);
  transform: translateY(-101%);
}
.wipe i:last-child {
  bottom: 0;
  background: #33211a;
  clip-path: polygon(0 100%, 100% 100%, 100% 10%, 92% 2%, 84% 13%, 75% 1%, 66% 12%, 57% 3%, 48% 14%, 39% 2%, 31% 12%, 22% 0, 13% 11%, 5% 2%, 0 12%);
  transform: translateY(101%);
}
.wipe.shut i {
  transform: none;
}
.curtain {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: grid;
  grid-template-columns: auto auto;
  place-content: center;
  gap: 18px;
  background: #1b1210;
}
.curtain svg {
  width: 110px;
  height: 110px;
  animation: hop .5s infinite alternate ease-out;
}
.curtain svg + svg {
  animation-delay: -.5s;
}
.curtain p {
  grid-column: 1 / -1;
  font: 400 26px var(--font-display);
}
@keyframes look {
  0% { opacity: 0; transform: translateY(60%); }
  12%, 80% { opacity: 1; transform: none; }
  30%, 50% { transform: translateY(-14%); }
  40%, 60% { transform: none; }
  100% { opacity: 0; transform: translateY(-40%); }
}
@keyframes in {
  from { opacity: 0; transform: translateY(8px); }
}
@keyframes hot {
  to { background: #a8d84a; }
}
@keyframes hop {
  to { transform: translateY(-22px); }
}
</style>
