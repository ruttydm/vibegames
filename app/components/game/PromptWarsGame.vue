<script setup lang="ts">
import QRCode from 'qrcode'
import { squareOf } from '~/games/promptwars/land'
import { LEVELS_OF_WAR, MODES, RUNS, SQUARE_FLAG, type Entry, type Frame, type FromServer, type Mode, type RoomView, type Row, type Told, type TownRow } from '~/games/promptwars/room'
import { KINDS, RATE, SIDES, SIZES, TEAMS, type Size } from '~/games/promptwars/rules'
import { picture, smoke, Storyteller, type Caption } from '~/games/promptwars/story'
import { FieldView, type Mark3 } from '~/games/promptwars/view'
import WarChart from '~/games/promptwars/WarChart.vue'
import WarPrompt from '~/games/promptwars/WarPrompt.vue'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied: shared, invite } = useInvite()
const { place } = useBigScreen()
const tv = useTv(true)
const SEAT = 'vibegames.promptwars.seat'

const canvas = ref<HTMLCanvasElement>(), labels = ref<HTMLElement>(), feedEl = ref<HTMLElement>()
const view = shallowRef<FieldView>()
const room = shallowRef<RoomView>()
const token = ref('')
const desk = shallowRef<Frame['desk']>()
const towns = shallowRef<TownRow[]>([])
const tick = ref(0)
/** Orders, news and what was said, in one list */
interface Line { id: number; tick: number; who: Entry['who'] | 'news'; text: string; x?: number; y?: number; loud?: boolean }
const lines = ref<Line[]>([])
const tool = ref<Mark3['kind'] | ''>('')
const chosen = shallowRef<{ id: number; row: Row; name?: string; corps?: string }>()
const spot = shallowRef<{ x: number; y: number }>()
const marks = shallowRef<Mark3[]>([])
const sheet = ref(false), menu = ref(false), prompting = ref(false), giving = ref(false)
const words = ref('')
const mode = ref<Mode>(route.query.play === '1' ? 'solo' : 'duel'), size = ref<Size>('small'), level = ref(1), name = ref(''), asking = ref(false)
const qr = ref('')
const { met } = useRatings()
const plays = usePlays()
const worn = useWorn()
const caption = ref<Caption>({ title: '', line: '', team: -1 }), chapter = ref(''), chapterSub = ref(''), balance = ref<{ towns: [number, number]; men: [number, number]; lost: [number, number] }>({ towns: [0, 0], men: [0, 0], lost: [0, 0] })
const told = ref<(Told & { id: number })[]>([])
const film = shallowRef<{ pictures: string[]; every: number; log: Told[] }>()
const at = ref(0), playing = ref(true), quick = ref(1), guided = ref(true)

const code = computed(() => typeof route.query.join === 'string' ? route.query.join.toUpperCase() : undefined)
const me = computed(() => room.value?.seats[room.value.you])
const leading = computed(() => !!room.value && (room.value.lead === room.value.you || room.value.lead < 0))
const open = computed(() => room.value?.seats.some(s => !s.computer && !s.name))
const timeOf = (ticks: number) => {
  const s = Math.floor(ticks / RATE), h = Math.floor(s / 3600)
  return `${h ? h + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`
}
const clock = computed(() => timeOf(tick.value))
const sides = computed(() => [0, 1].map(side => ({
  side, name: SIDES[side]!, seats: room.value?.seats.filter(s => s.side === side) ?? [],
  towns: towns.value.filter(t => t.team >= 0 && room.value?.seats[t.team]?.side === side).length
})))
const won = computed(() => room.value?.phase === 'over' && me.value ? room.value.won === me.value.side : undefined)
const danger = computed(() => desk.value?.dangers.slice(0, 3) ?? [])
/** Who or what commands an army */
const chief = (s: RoomView['seats'][number]) => s.computer ? `Computer, ${LEVELS_OF_WAR[room.value!.level]!.toLowerCase()}` : s.model || (s.agent === 'none' ? 'no agent yet' : 'agent')
const DOING: Record<string, string> = { move: 'marching', attack: 'attacking', assault: 'going in with the bayonet', charge: 'charging', hold: 'holding', retreat: 'falling back', threaten: 'threatening', bombard: 'shelling', follow: 'following', skirmish: 'skirmishing', build: 'building', breach: 'breaching the walls', rest: 'resting', form: 'forming up' }
const unit = computed(() => {
  const u = chosen.value
  if (!u) return
  const [, team, kind, x, y, , men, files, flags, , resolve, tired, powder, doing] = u.row, k = KINDS[kind]!, ours = resolve >= 0
  return {
    ours, title: u.name ?? k.name, army: TEAMS[team]!.name, team, kind: k.name, corps: u.corps && u.corps !== 'R' ? `corps ${u.corps}` : '', men, full: k.men, square: squareOf(x, y),
    shape: flags & SQUARE_FLAG ? 'in square' : k.arm === 'guns' ? '' : files < 12 ? 'in march column' : `${Math.max(1, Math.round(men / files))} ranks deep`,
    doing: flags & RUNS ? 'running away' : ours ? DOING[doing] ?? 'waiting for orders' : '',
    bars: ours ? [['Resolve', resolve], ['Fresh', 100 - tired], ...(k.range ? [['Powder', powder]] : [])] as [string, number][] : []
  }
})
const ground = computed(() => {
  const p = spot.value, v = view.value
  if (!p || !v) return
  const near = v.land.sites.map((s, i) => ({ s, i, d: Math.hypot(s.x - p.x, s.y - p.y) })).sort((a, b) => a.d - b.d)[0]!, row = towns.value[near.i]
  return { square: squareOf(p.x, p.y), at: `[${Math.round(p.x)}, ${Math.round(p.y)}]`, high: Math.round(v.land.high(p.x, p.y)), town: near.d < 240 ? `${near.s.name}, level ${row?.level}, ${row && row.team >= 0 ? TEAMS[row.team]!.name : 'nobody’s'}` : `${Math.round(near.d / 50) * 50} m from ${near.s.name}` }
})

// ——— The line to the server ———

/** In a game night the evening has the code, and takes everybody along to the next game. */
const evening = useNight()
let made = false
const pass = computed(() => room.value ? evening.ticket(room.value.code) : undefined)

let seat: { code: string; ticket: string } | undefined, retry: ReturnType<typeof setTimeout> | undefined, fallback: (() => void) | undefined, serial = 0, gone = false
const link = useGameRoom<FromServer>('/war', (message) => {
  if ('entry' in message) {
    write(message.entry)
    if (message.entry.who === 'agent') playSfx('promptwars.order')
    return
  }
  if ('replay' in message) {
    film.value = { pictures: message.replay, every: message.every, log: message.log }
    return roll()
  }
  if ('frame' in message) return show(message.frame, message.full)
  if (!('room' in message)) return
  const before = room.value, agent = me.value?.agent
  room.value = message.room
  fallback = undefined
  if (message.token) token.value = message.token
  if (message.log) lines.value = message.log.map(e => ({ ...e, id: serial++ }))
  if (message.ticket) keep({ code: message.room.code, ticket: message.ticket })
  if (made && (message.room.mode !== 'solo' || evening.active.value)) evening.opened('promptwars', message.room.code, tv)
  met(message.room.seats.filter(s => !s.computer).length)
  worn.value = Object.fromEntries(message.room.seats.map(s => [s.team, s.worn]))
  reckon(message.room)
  place.value = { slug: 'promptwars', code: message.room.code, screens: message.room.screens, tv }
  if (!view.value || before?.code !== message.room.code) raise()
  if (agent === 'none' && me.value?.agent === 'here') playSfx('promptwars.staff')
  if (message.room.phase === 'war' && !message.room.paused) void startSong('promptwars')
  else stopSong()
  if (before && before.phase === 'war' && message.room.phase === 'over') playSfx(tv || won.value ? 'promptwars.victory' : 'promptwars.defeat')
  if (before?.phase === 'lobby' && message.room.phase === 'war') {
    if (tv) story?.title('The war begins')
    else home()
  }
})
/** A war counts from its first minute until it's over, or until your army is gone. */
let counting = false
function reckon({ phase, paused, seats, you, won, code }: RoomView) {
  const mine = seats[you]
  if (tv || !mine) return
  if (phase === 'war' && !counting) plays.begin('promptwars', code)
  else if (phase === 'over' && counting) plays.end({ won: won === mine.side })
  counting = phase === 'war'
  plays.rest('table', counting && paused)
}
const problem = computed(() => link.refused.value === 'busy' ? 'Too many wars are going on right now. Try again in a few minutes.' : link.refused.value === 'missing' ? 'There is no war with that code. It may have ended long ago.' : link.refused.value === 'full' ? 'Every army in that war has a commander already.' : link.problem.value)
const lost = computed(() => !!room.value && link.status.value !== 'open')

function keep(value?: typeof seat) {
  seat = value
  // A war can take all evening, so the seat is still there after you close the tab.
  for (const box of ['sessionStorage', 'localStorage'] as const) {
    try {
      if (value) window[box].setItem(SEAT, JSON.stringify(value))
      else window[box].removeItem(SEAT)
    } catch {
      // Without storage a reload takes a new seat.
    }
  }
}
function recall(): typeof seat {
  for (const box of ['sessionStorage', 'localStorage'] as const) {
    try {
      const found = JSON.parse(window[box].getItem(SEAT) ?? 'null')
      if (found && (!code.value || found.code === code.value)) return found
    } catch {
      // Nothing we can use
    }
  }
}
const old = ref<string>()
function create() {
  if (!tv) setPlayerName(name.value)
  made = true
  link.open({ create: mode.value, size: size.value, level: level.value, name: playerName.value, tv })
}
function join(team?: number) {
  setPlayerName(name.value)
  asking.value = false
  link.open({ join: code.value ?? room.value?.code, name: playerName.value, team, tv })
}
function back() {
  if (!gone && link.status.value === 'closed' && (seat || (tv && room.value))) link.open({ join: seat?.code ?? room.value!.code, back: seat?.ticket, name: playerName.value, tv })
}
watch(link.status, (status) => {
  if (status !== 'closed' || gone) return
  if (link.refused.value) {
    const next = fallback
    fallback = undefined
    evening.opened('promptwars')
    if (link.refused.value === 'missing') keep()
    room.value = undefined
    return next?.()
  }
  clearTimeout(retry)
  retry = setTimeout(back, 1500)
})
function resume() {
  seat = recall()
  old.value = undefined
  if (seat) back()
}
/** Away from this war, to begin another */
function again() {
  evening.opened('promptwars')
  made = false
  plays.leave()
  plays.rest('table', false)
  counting = false
  link.send({ leave: true })
  link.close()
  keep()
  clearTimeout(retry)
  view.value?.dispose()
  view.value = undefined
  room.value = film.value = desk.value = chosen.value = undefined
  lines.value = []
  asking.value = false
  void navigateTo({ path: route.path, query: route.query.play === '1' ? { play: '1' } : { create: '1' } }, { replace: true })
}

// ——— The field ———

let story: Storyteller | undefined, calm = false, light = false
function raise() {
  view.value?.dispose()
  if (!canvas.value || !labels.value || !room.value) return
  try {
    view.value = new FieldView({ canvas: canvas.value, labels: labels.value, seed: room.value.seed, size: room.value.size, calm, light, tv })
  } catch {
    dark.value = true
    return
  }
  const v = view.value
  v.team = room.value.you
  v.side = me.value?.side ?? -1
  v.sides = room.value.seats.map(s => s.side)
  v.heard = (type, near) => {
    if (near > 0.75) return playSfx('promptwars.far')
    void playSfx(type === 'clash' ? 'promptwars.clash' : type === 'volley' ? near < 0.5 ? 'promptwars.volley' : 'promptwars.far' : 'promptwars.cannon')
  }
  story = new Storyteller(v, calm)
  if (tv) v.go({ x: v.land.w / 2, y: v.land.h / 2, wide: v.land.w * 0.9 }, true)
}
const dark = ref(false)
function show(frame: Frame, full = false) {
  const v = view.value
  if (!v || film.value) return
  if (room.value!.phase === 'over') v.open = true
  v.feed(frame, full)
  if (tv) story?.feed(frame, full)
  tick.value = frame.t
  if (frame.desk) desk.value = frame.desk
  if (frame.desk?.out && counting) plays.out()
  if (frame.towns) towns.value = frame.towns
  if (frame.marks) marks.value = frame.marks
  for (const n of frame.n) {
    if (!tv && (n.loud || n.drama >= 4)) write({ tick: n.tick, who: 'news', text: n.text, x: n.x, y: n.y, loud: n.loud && n.drama >= 4 })
    if (full) continue
    if (n.type === 'town') playSfx('promptwars.town')
    else if (['threat', 'hq', 'breach', 'caught', 'rider'].includes(n.type)) playSfx('promptwars.danger')
  }
  if (frame.told) told.value = [...told.value, ...frame.told.map(o => ({ ...o, id: serial++ }))].slice(-4)
  if (chosen.value) {
    const now = v.info(chosen.value.id)
    chosen.value = now ? { id: chosen.value.id, ...now } : undefined
  }
  if (full && !tv) home(true)
}
function write(e: Omit<Line, 'id'>) {
  const list = feedEl.value, low = !list || list.scrollHeight - list.scrollTop - list.clientHeight < 60
  lines.value.push({ ...e, id: serial++ })
  if (lines.value.length > 160) lines.value.splice(0, 40)
  if (low) void nextTick(() => feedEl.value?.scrollTo({ top: 1e6 }))
}
/** Our own army in the middle of the picture */
function home(now = false) {
  const v = view.value, mine = v?.list().filter(u => u.row[1] === v.team)
  if (!v || !mine?.length) return
  const [x, y] = [3, 4].map(i => mine.reduce((s, u) => s + (u.row[i] as number), 0) / mine.length) as [number, number], first = mine.sort((a, b) => Math.hypot(a.row[3] - x, a.row[4] - y) - Math.hypot(b.row[3] - x, b.row[4] - y))[0]!.row
  v.go({ x: first[3], y: first[4], wide: 1100 }, now)
}
const look = (x?: number, y?: number, wide = 700) => x !== undefined && (x || y) ? view.value?.go({ x, y, wide }) : undefined

let frameId = 0, then = 0
function loop(time: number) {
  frameId = requestAnimationFrame(loop)
  const dt = Math.min(0.1, (time - then) / 1000), v = view.value
  then = time
  if (!v) return
  const wide = canvas.value?.clientWidth ?? 0
  v.lean = tv || film.value || wide <= 860 ? 0 : room.value?.phase === 'lobby' ? Math.min(560, wide) : -350
  steer(dt)
  if (film.value) spin(dt)
  if (story && (film.value ? guided.value : tv && room.value?.phase !== 'lobby')) {
    story.step(film.value && !playing.value ? 0 : dt, tick.value)
    if (caption.value !== story.caption) caption.value = story.caption
    if (chapter.value !== story.chapter) chapter.value = story.chapter
    if (chapterSub.value !== story.chapterSub) chapterSub.value = story.chapterSub
    const next = story.balance
    if (next.men[0] !== balance.value.men[0] || next.men[1] !== balance.value.men[1] || next.towns[0] !== balance.value.towns[0] || next.towns[1] !== balance.value.towns[1]) balance.value = next
  } else if (tv && !calm) v.go({ turn: time / 60000 })
  v.draw(dt)
}

// ——— The film of the war ———

let rows = new Map<number, Row>(), shown = -1
function roll() {
  const v = view.value
  if (!v || !film.value?.pictures.length) return
  v.open = true
  v.team = -1
  v.chosen = -1
  chosen.value = spot.value = undefined
  v.feed({ t: 0, u: [], x: [], f: [], n: [], works: [], marks: [] }, true)
  story = new Storyteller(v, calm)
  rows = new Map()
  at.value = 0
  // Nothing came before the first picture.
  shown = -2
  playing.value = guided.value = true
}
/** Two pictures a second, so an hour of war takes three minutes. */
function spin(dt: number) {
  const f = film.value!, v = view.value!
  if (playing.value && at.value < f.pictures.length - 1) at.value = Math.min(f.pictures.length - 1, at.value + dt * 2 * quick.value)
  const now = Math.floor(at.value)
  if (now === shown) return
  const jump = now !== shown + 1, next = picture(f.pictures[now]!, rows)
  if (!jump) next.frame.f = smoke(next.rows, rows, v.sides)
  for (const t of next.frame.towns!) {
    const was = towns.value[next.frame.towns!.indexOf(t)]
    if (!jump && was && was.team !== t.team && t.team >= 0) {
      const s = v.land.sites[next.frame.towns!.indexOf(t)]!
      next.frame.n.push({ n: 0, tick: next.frame.t, type: 'town', text: `${TEAMS[t.team]!.name} took ${s.name}`, x: s.x, y: s.y, team: t.team, drama: 9, loud: true })
    }
  }
  v.feed(next.frame, jump, 0.5 / quick.value)
  story?.feed(next.frame, jump)
  rows = next.rows
  shown = now
  towns.value = next.frame.towns!
  tick.value = next.frame.t
  const end = f.log.findLastIndex(o => o.tick <= tick.value)
  told.value = f.log.slice(Math.max(0, end - 3), end + 1).map((o, i) => ({ ...o, id: end * 10 + i }))
}
function closeFilm() {
  film.value = undefined
  link.close()
  back()
}

// ——— Hands ———

const held = new Set<string>()
function steer(dt: number) {
  const x = Number(held.has('ArrowLeft') || held.has('KeyA')) - Number(held.has('ArrowRight') || held.has('KeyD')), y = Number(held.has('ArrowUp') || held.has('KeyW')) - Number(held.has('ArrowDown') || held.has('KeyS'))
  if (x || y) free().pan(x * dt * 900, y * dt * 900)
  const z = Number(held.has('Minus') || held.has('NumpadSubtract')) - Number(held.has('Equal') || held.has('NumpadAdd'))
  if (z) free().zoom(1 + z * dt * 1.6)
}
/** Whoever touches the camera in the film takes it over. */
function free() {
  guided.value = false
  return view.value!
}
const fingers = new Map<number, { x: number; y: number }>()
let from: { x: number; y: number; time: number } | undefined, moved = false, sketch: Mark3 | undefined
function spotOf(event: PointerEvent | WheelEvent) {
  const box = canvas.value!.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
function down(event: PointerEvent) {
  if (!view.value || tv) return
  (document.activeElement as HTMLElement | null)?.blur?.()
  canvas.value!.setPointerCapture(event.pointerId)
  const p = spotOf(event)
  fingers.set(event.pointerId, p)
  if (fingers.size > 1) {
    moved = true
    sketch = undefined
    return view.value.sketch()
  }
  from = { ...p, time: performance.now() }
  moved = false
  const here = tool.value ? view.value.at(p.x, p.y) : undefined
  if (here) sketch = { name: '', kind: tool.value as Mark3['kind'], ...here, x2: here.x, y2: here.y, points: tool.value === 'route' ? [[here.x, here.y]] : undefined }
}
function move(event: PointerEvent) {
  const v = view.value, old2 = fingers.get(event.pointerId)
  if (!v || !old2) return
  const p = spotOf(event)
  if (fingers.size === 2) {
    const other = [...fingers].find(([id]) => id !== event.pointerId)![1], far = Math.hypot(p.x - other.x, p.y - other.y), was = Math.hypot(old2.x - other.x, old2.y - other.y)
    free().zoom(Math.max(0.5, Math.min(2, was / Math.max(20, far))), (p.x + other.x) / 2, (p.y + other.y) / 2)
    v.pan((p.x - old2.x) / 2, (p.y - old2.y) / 2)
  } else if (from && (moved || Math.hypot(p.x - from.x, p.y - from.y) > 7)) {
    if (sketch) {
      const here = v.at(p.x, p.y)
      if (here && sketch.points) {
        const [x, y] = sketch.points.at(-1)!
        if (Math.hypot(here.x - x, here.y - y) > 40) sketch.points.push([here.x, here.y])
        v.sketch(Object.assign(sketch, { x2: here.x, y2: here.y }))
      } else if (here && sketch.kind !== 'pin') v.sketch(Object.assign(sketch, { x2: here.x, y2: here.y }))
      else if (here) v.sketch(Object.assign(sketch, here))
    } else free().pan(moved ? p.x - old2.x : p.x - from.x, moved ? p.y - old2.y : p.y - from.y)
    moved = true
  }
  fingers.set(event.pointerId, p)
}
function up(event: PointerEvent) {
  const v = view.value
  if (!fingers.delete(event.pointerId) || !v) return
  if (sketch) {
    const m = sketch
    sketch = undefined
    v.sketch()
    if (m.points) m.points = corners(m.points, 55).slice(0, 40).map(([x, y]) => [Math.round(x), Math.round(y)])
    if (event.type !== 'pointercancel' && (m.kind === 'pin' || (m.points?.length ?? 0) > 2 || Math.hypot(m.x2 - m.x, m.y2 - m.y) > 60)) {
      link.send({ mark: m })
      playSfx('promptwars.mark')
      tool.value = ''
    }
    return
  }
  if (moved || !from || event.type === 'pointercancel') return
  const id = v.pick(from.x, from.y), info = v.info(id)
  chosen.value = info ? { id, ...info } : undefined
  spot.value = info ? undefined : v.at(from.x, from.y)
  v.chosen = info ? id : -1
}
function wheel(event: WheelEvent) {
  if (!view.value || tv) return
  const p = spotOf(event)
  free().zoom(Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.004), p.x, p.y)
}
/** Only the points where a drawn way really turns (Douglas and Peucker) */
function corners(way: [number, number][], slack: number): [number, number][] {
  if (way.length < 3) return way
  const a = way[0]!, b = way.at(-1)!, long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  let worst = 0, most = 0
  way.forEach(([x, y], i) => {
    const off = long > 1 ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / long : Math.hypot(x - a[0], y - a[1])
    if (off > most) [worst, most] = [i, off]
  })
  return most < slack ? [a, b] : [...corners(way.slice(0, worst + 1), slack).slice(0, -1), ...corners(way.slice(worst), slack)]
}
function pinHere() {
  if (!spot.value) return
  link.send({ mark: { kind: 'pin', ...spot.value, x2: spot.value.x, y2: spot.value.y } })
  playSfx('promptwars.mark')
  spot.value = undefined
}
function say() {
  if (!words.value.trim()) return
  link.send({ say: words.value })
  words.value = ''
  void nextTick(() => feedEl.value?.scrollTo({ top: 1e6 }))
}
const pause = () => room.value?.phase === 'war' && link.send({ pause: !room.value.paused })
function keydown(event: KeyboardEvent) {
  const el = event.target as HTMLElement
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || event.ctrlKey || event.metaKey || event.altKey || !view.value || document.querySelector('dialog[open]')) return
  const key = event.code
  if (film.value && key === 'Space' && el.tagName !== 'BUTTON') playing.value = !playing.value
  else if (tv) return
  else if (/^(Arrow|Key[WASD]$|Minus|Equal|Numpad(Add|Subtract))/.test(key)) held.add(key)
  else if (key === 'KeyQ' || key === 'KeyE') free().rotate(key === 'KeyQ' ? -1 : 1)
  else if (key === 'KeyH') home()
  else if (key === 'KeyM') {
    const v = free(), { w, h } = v.land
    v.go({ x: w / 2, y: h / 2, wide: w })
  }
  else if (key === 'KeyP') pause()
  else if (key === 'Escape') {
    if (tool.value || chosen.value || spot.value) clear()
    else pause()
  } else if (key === 'Space' && el.tagName !== 'BUTTON') {
    const last = lines.value.findLast(l => l.x)
    look(last?.x, last?.y)
  } else return
  event.preventDefault()
}
function clear() {
  tool.value = ''
  chosen.value = spot.value = undefined
  if (view.value) view.value.chosen = -1
}
const keyup = (event: KeyboardEvent) => void held.delete(event.code)
const release = () => held.clear()
const awake = () => void (document.visibilityState === 'visible' && back())

const share = () => invite('Command an army against mine in Prompt Wars', location.origin + pass.value!.path)
watch(() => room.value?.phase === 'lobby' ? pass.value?.path : undefined, async (now) => {
  qr.value = now && (tv || open.value) ? await QRCode.toDataURL(location.origin + now, { width: 440, margin: 2 }) : ''
})
// The address keeps the code, so a reload comes back here.
watch(() => room.value?.code, (now) => {
  if (now && route.query.join !== now) void navigateTo({ path: route.path, query: { ...(tv ? { tv: '1' } : {}), ...(route.query.window ? { window: route.query.window } : {}), join: now } }, { replace: true })
})
onMounted(() => {
  initPlayer()
  name.value = playerName.value
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  light = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 700
  const before = tv ? undefined : recall()
  if (tv && code.value) join()
  else if (code.value) {
    fallback = () => {
      asking.value = link.refused.value === 'missing' ? asking.value : true
    }
    if (before) resume()
    else if (evening.active.value || known.value) join()
    else asking.value = true
  } else if (evening.active.value && route.query.create) {
    // Tonight's game: as many armies as there are guests
    const guests = evening.night.value?.guests.filter(g => g.on).length ?? 2
    mode.value = guests < 2 ? 'solo' : guests < 3 ? 'duel' : 'pairs'
    create()
  } else if (before) old.value = before.code
  for (const [type, on] of [['keydown', keydown], ['keyup', keyup], ['blur', release]] as const) window.addEventListener(type, on as EventListener)
  document.addEventListener('visibilitychange', awake)
  frameId = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  plays.leave()
  plays.rest('table', false)
  evening.opened('promptwars')
  gone = true
  cancelAnimationFrame(frameId)
  clearTimeout(retry)
  for (const [type, on] of [['keydown', keydown], ['keyup', keyup], ['blur', release]] as const) window.removeEventListener(type, on as EventListener)
  document.removeEventListener('visibilitychange', awake)
  place.value = undefined
  stopSong()
  view.value?.dispose()
  emit('score', undefined)
})
</script>

<template>
  <div class="war" :class="{ tv, big: tv || film }" data-on="paper">
    <canvas ref="canvas" class="field" :class="{ tool }" aria-label="The battlefield" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @wheel.prevent="wheel" @contextmenu.prevent />
    <div ref="labels" class="labels" aria-hidden="true" />

    <!-- Before there is a war -->
    <div v-if="!room" class="veil">
      <div v-if="dark" class="card"><h2>This browser can’t draw the field</h2><p>Prompt Wars needs WebGL 2. Turn on hardware acceleration or try another browser.</p></div>
      <div v-else-if="link.status.value === 'opening'" class="card"><p role="status">Opening the war room…</p></div>
      <form v-else-if="code && asking" class="card" @submit.prevent="join()">
        <h2>Join {{ code }}</h2>
        <p>You lead one army. Your own AI agent gives the orders, so have it ready.</p>
        <label v-if="!known">Your name <input v-model="name" class="text-field" maxlength="20" autocomplete="off"></label>
        <p v-if="problem" class="wrong" role="alert">{{ problem }}</p>
        <div class="row"><Button icon="mdi:sword-cross" type="submit" @click.prevent="join()">Take command</Button><Button variant="line" @click="again">Start my own war</Button></div>
      </form>
      <div v-else-if="code && problem" class="card">
        <h2>No way in</h2>
        <p role="alert">{{ problem }}</p>
        <div class="row"><Button icon="mdi:plus" @click="again">Start a new war</Button></div>
      </div>
      <form v-else class="card wide" @submit.prevent="create">
        <h2>You give the vision.<br>Your agent gives the orders.</h2>
        <p>Prompt Wars has no army buttons. Bring your own AI agent, like Claude Code or Codex: it commands every battalion, and you tell it what you want.</p>
        <div v-if="old" class="old"><p>Your war {{ old }} is still going.</p><Button icon="mdi:arrow-right" @click="resume">Go back to it</Button></div>
        <fieldset>
          <legend>Who fights</legend>
          <div class="modes">
            <label v-for="(m, key) in MODES" :key="key" :class="{ on: mode === key }"><input v-model="mode" type="radio" name="mode" :value="key"><b>{{ m.name }}</b>{{ m.about }}</label>
          </div>
        </fieldset>
        <fieldset>
          <legend>How big</legend>
          <div class="modes sizes">
            <label v-for="(s, key) in SIZES" :key="key" :class="{ on: size === key }"><input v-model="size" type="radio" name="size" :value="key"><b>{{ s.name }}</b>{{ s.about }}</label>
          </div>
        </fieldset>
        <fieldset v-if="MODES[mode].teams.some(t => t.computer)">
          <legend>The computer’s army</legend>
          <div class="levels"><label v-for="(l, i) in LEVELS_OF_WAR" :key="l" :class="{ on: level === i }"><input v-model="level" type="radio" name="level" :value="i">{{ l }}</label></div>
        </fieldset>
        <label v-if="!tv && !known && mode !== 'solo'" class="name">Your name <input v-model="name" class="text-field" maxlength="20" autocomplete="off"></label>
        <p v-if="problem" class="wrong" role="alert">{{ problem }}</p>
        <div class="row"><Button size="lg" icon="mdi:tent" type="submit" @click.prevent="create">Raise the camp</Button></div>
        <p class="dim">A war has no clock. It ends when one side holds everything.</p>
      </form>
    </div>

    <!-- The camp: everybody gets an agent -->
    <aside v-else-if="room.phase === 'lobby'" class="lobby">
      <template v-if="tv">
        <p class="dim">Join on your laptop or phone</p>
        <p class="code">{{ pass?.code }}</p>
        <img v-if="qr" :src="qr" alt="Scan to join this war" width="440" height="440">
      </template>
      <template v-else-if="me">
        <h2>{{ me.agent === 'none' ? 'Call in your chief of staff' : 'Your chief of staff is here' }}</h2>
        <p v-if="me.agent === 'none'">Paste this prompt into your AI agent. It joins, looks at the map and waits for you.</p>
        <p v-else class="here"><Icon name="mdi:account-tie-hat" /> <b>{{ me.model || 'Your agent' }}</b> leads the army of {{ me.army }}.</p>
        <WarPrompt v-if="token && me.agent === 'none'" :token="token" class="gap" />
      </template>
      <h3>{{ open ? 'Who is coming' : 'The armies' }}</h3>
      <ul class="seats">
        <li v-for="s in room.seats" :key="s.team">
          <i :style="{ background: TEAMS[s.team]!.coat }" />
          <span><b>{{ s.army }}</b> {{ s.computer ? '' : s.name ? s.name + (s.team === room.you ? ' (you)' : '') : 'waiting for a player' }} <WornBy :id="s.team" /></span>
          <em :class="{ ok: s.model }">{{ s.computer || s.name ? chief(s) : '' }}</em>
        </li>
      </ul>
      <p v-if="!tv && open" class="share">Code <b>{{ pass?.code }}</b> <Button variant="line" :icon="shared ? 'mdi:check' : 'mdi:link-variant'" @click="share">{{ shared ? 'Link copied' : 'Invite' }}</Button></p>
      <div v-if="!tv" class="start">
        <Button v-if="leading" size="lg" icon="mdi:flag" :disabled="me?.agent === 'none'" @click="link.send({ start: true })">Start the war</Button>
        <p v-if="leading" class="dim">{{ me?.agent === 'none' ? 'You can start as soon as your agent is here.' : open ? 'A computer general takes every empty army.' : 'Your agent can already look around and plan. The war begins when you say so.' }}</p>
        <p v-else class="dim" role="status">{{ room.seats[room.lead]?.name }} starts the war.</p>
      </div>
    </aside>

    <template v-else>
      <!-- What everybody may know -->
      <header class="board" :class="{ large: tv || film }">
        <div v-for="s in sides" :key="s.side" class="team" :class="'side' + s.side">
          <b class="held"><i :style="{ background: TEAMS[s.side]!.coat }" />{{ s.towns }}</b>
          <span class="who"><b>{{ s.name }}<em v-if="(tv || film) && balance.men[s.side]" class="men">{{ (Math.round(balance.men[s.side]! / 100) * 100).toLocaleString('en') }}</em></b><span v-for="p in s.seats" :key="p.team" class="model">{{ p.computer ? chief(p) : `${p.name} with ${chief(p)}${p.helpers.length ? ` + ${p.helpers.length}` : ''}` }}</span></span>
        </div>
        <b class="clock">{{ clock }}</b>
        <div v-if="(tv || film) && (balance.men[0] + balance.men[1] > 0)" class="balance" aria-hidden="true">
          <i class="b0" :style="{ width: `${balance.men[0] / (balance.men[0] + balance.men[1]) * 100}%`, background: TEAMS[0]!.coat }" />
          <i class="b1" :style="{ width: `${balance.men[1] / (balance.men[0] + balance.men[1]) * 100}%`, background: TEAMS[1]!.coat }" />
        </div>
      </header>

      <template v-if="!tv && !film">
        <div v-if="desk" class="store" :title="`${desk.people.toLocaleString('en')} people in your towns can still be called up`">
          <span title="Gold"><Icon name="mdi:gold" />{{ desk.gold }}</span><span title="Recruits"><Icon name="mdi:account-group" />{{ desk.men }}</span><span title="Horses"><Icon name="mdi:horseshoe" />{{ desk.horses }}</span><span title="Powder"><Icon name="mdi:barrel" />{{ desk.powder }}</span><span title="Riders free to carry orders"><Icon name="mdi:email-fast" />{{ desk.riders }}</span><span title="Units"><Icon name="mdi:flag-variant" />{{ desk.units }}/{{ desk.most }}</span>
        </div>

        <section class="desk" :class="{ sheet }" aria-label="Your staff">
          <button class="grip" :aria-expanded="sheet" @click="sheet = !sheet"><Icon :name="sheet ? 'mdi:chevron-down' : 'mdi:chevron-up'" /><span>{{ (room.phase === 'war' && danger[0]) || lines.at(-1)?.text || 'Your staff' }}</span></button>
          <div class="staff">
            <Icon name="mdi:account-tie-hat" />
            <p><b>{{ me?.model || 'No agent yet' }}</b><span>{{ room.phase === 'over' ? 'the war is over' : me?.agent === 'here' ? 'at work' : me?.agent === 'quiet' ? 'quiet for a while: is it still running?' : 'copy the prompt and paste it into your agent' }}</span></p>
            <Button v-if="me?.agent !== 'here' && room.phase !== 'over'" variant="line" @click="prompting = true">Prompt</Button>
          </div>
          <ul v-if="danger.length && room.phase === 'war'" class="dangers"><li v-for="d in danger" :key="d"><Icon name="mdi:alert" />{{ d }}</li></ul>
          <ol ref="feedEl" class="feed" aria-live="off">
            <li v-if="!lines.length" class="dim">Orders and news appear here.</li>
            <li v-for="l in lines" :key="l.id" :class="['by-' + l.who, { loud: l.loud }]">
              <component :is="l.x ? 'button' : 'div'" @click="look(l.x, l.y)"><time>{{ timeOf(l.tick) }}</time><span>{{ l.text }}</span></component>
            </li>
          </ol>
          <form class="say" @submit.prevent="say">
            <input v-model="words" class="text-field" maxlength="500" autocomplete="off" aria-label="Write to your agent" placeholder="Write to your agent" @focus="sheet = true">
            <button aria-label="Send" :disabled="!words.trim()"><Icon name="mdi:send" /></button>
          </form>
        </section>

        <div class="corner">
          <WarChart v-if="view" :view="view" @go="(x, y) => view!.go({ x, y })" />
          <div class="tools" role="toolbar" aria-label="Draw for your agent">
            <button v-for="[kind, icon, title] in ([['pin', 'mdi:map-marker', 'Pin: a place'], ['line', 'mdi:vector-line', 'Line: drag it'], ['route', 'mdi:map-marker-path', 'Route: draw the way'], ['area', 'mdi:circle-outline', 'Area: drag it']] as const)" :key="kind" :aria-pressed="tool === kind" :aria-label="title" :title="title" @click="tool = tool === kind ? '' : kind"><Icon :name="icon" /></button>
            <button v-if="marks.length" aria-label="Erase all marks" title="Erase all marks" @click="link.send({ erase: 'all' })"><Icon name="mdi:eraser" /></button>
            <button aria-label="Turn the camera" title="Turn the camera (Q, E)" @click="view?.rotate(1)"><Icon name="mdi:rotate-right" /></button>
            <button aria-label="Look at my army" title="My army (H)" @click="home()"><Icon name="mdi:home-map-marker" /></button>
            <button aria-label="More" title="More" :aria-expanded="menu" @click="menu = !menu"><Icon name="mdi:dots-horizontal" /></button>
          </div>
          <div v-if="menu" class="menu">
            <button v-if="room.phase === 'war'" @click="pause(); menu = false"><Icon :name="room.paused ? 'mdi:play' : 'mdi:pause'" />{{ room.paused ? 'Go on' : 'Pause' }}</button>
            <button @click="view && (view.showOrders = !view.showOrders); menu = false"><Icon name="mdi:arrow-decision" />Show or hide order arrows</button>
            <button @click="prompting = true; menu = false"><Icon name="mdi:key" />Prompt for the agent</button>
            <button v-if="room.phase === 'war'" @click="giving = true; menu = false"><Icon name="mdi:flag-outline" />Surrender</button>
          </div>
        </div>

        <p v-if="tool" class="hint" role="status">{{ tool === 'pin' ? 'Tap the place' : tool === 'route' ? 'Draw the way with one stroke' : tool === 'line' ? 'Drag from one end to the other' : 'Drag from the middle to the edge' }}. Your agent knows it by its letter.</p>
        <div v-else-if="unit" class="unit">
          <button class="shut" aria-label="Close" @click="clear"><Icon name="mdi:close" /></button>
          <h3><i :style="{ background: TEAMS[unit.team]!.coat }" />{{ unit.title }}</h3>
          <p>{{ [unit.kind === unit.title ? '' : unit.kind, unit.corps, unit.shape, unit.doing].filter(Boolean).join(', ') || unit.army }}</p>
          <p class="dim">{{ unit.ours ? `${unit.men} of ${unit.full} men` : `about ${unit.men} men` }} at {{ unit.square }}</p>
          <dl v-if="unit.bars.length"><div v-for="[what, v] in unit.bars" :key="what"><dt>{{ what }}</dt><dd><i :style="{ width: v + '%' }" :class="{ low: v < 35 }" /></dd></div></dl>
        </div>
        <div v-else-if="ground" class="unit">
          <button class="shut" aria-label="Close" @click="clear"><Icon name="mdi:close" /></button>
          <h3>Square {{ ground.square }}</h3>
          <p>{{ ground.town }}</p>
          <p class="dim">{{ ground.at }}, {{ ground.high }} m high</p>
          <Button variant="line" icon="mdi:map-marker" @click="pinHere">Pin it for my agent</Button>
        </div>
      </template>

      <!-- The storyteller -->
      <template v-if="tv || film">
        <Transition name="chapter">
          <div v-if="chapter" class="chapter">
            <h2>{{ chapter }}</h2>
            <p v-if="chapterSub">{{ chapterSub }}</p>
          </div>
        </Transition>
        <Transition name="caption" mode="out-in">
          <div v-if="(tv || guided) && caption.title" :key="caption.title + '|' + caption.kicker" class="caption" :class="'tone-' + (caption.tone ?? 'calm')" :style="caption.team >= 0 && TEAMS[caption.team] ? { '--accent': TEAMS[caption.team]!.coat } : undefined" aria-live="polite">
            <span v-if="caption.kicker" class="kicker"><i v-if="caption.tone === 'hot'" class="pulse" />{{ caption.kicker }}</span>
            <h3>{{ caption.title }}</h3>
            <p>{{ caption.line }}</p>
            <div v-if="caption.stats && caption.stats.left + caption.stats.right > 0" class="odds">
              <div class="odds-bar">
                <i :style="{ width: `${caption.stats.left / (caption.stats.left + caption.stats.right) * 100}%`, background: TEAMS[0]!.coat }" />
                <i :style="{ width: `${caption.stats.right / (caption.stats.left + caption.stats.right) * 100}%`, background: TEAMS[1]!.coat }" />
              </div>
              <small v-if="caption.meta">{{ caption.meta }}</small>
            </div>
            <small v-else-if="caption.meta" class="meta">{{ caption.meta }}</small>
          </div>
        </Transition>
        <ol v-if="told.length" class="told" aria-label="Recent orders">
          <li class="told-head">Dispatches</li>
          <li v-for="(o, idx) in told" :key="o.id" :style="{ opacity: 0.48 + (idx + 1) / told.length * 0.52 }"><i :style="{ background: TEAMS[o.team]!.coat }" />{{ o.text }}</li>
        </ol>
        <WarChart v-if="view" class="tiny" :view="view" @go="(x, y) => !tv && free().go({ x, y })" />
      </template>
      <div v-if="film" class="reel">
        <button :aria-label="playing ? 'Pause the film' : 'Play the film'" @click="playing = !playing"><Icon :name="playing ? 'mdi:pause' : 'mdi:play'" /></button>
        <input v-model.number="at" type="range" min="0" :max="film.pictures.length - 1" step="1" aria-label="Moment in the war">
        <button :aria-label="`Speed ${quick}. Change it`" @click="quick = quick === 4 ? 0.5 : quick * 2">{{ quick }}×</button>
        <button v-if="!guided" @click="guided = true"><Icon name="mdi:movie-open" /> Director</button>
        <button @click="closeFilm"><Icon name="mdi:close" /> Close</button>
      </div>

      <div v-if="room.paused && room.phase === 'war'" class="paused" role="status"><b>Paused</b> <span>Orders can still be written. They leave when the war goes on.</span> <Button v-if="!tv" icon="mdi:play" @click="pause">Go on</Button></div>
      <!-- Many leave here and never see the result. -->
      <div v-else-if="desk?.out && room.phase === 'war' && !tv" class="paused" role="status"><span>Your army is gone. Your ally fights on.</span><RateGame slim /></div>
      <div v-if="room.phase === 'over' && !film" class="over">
        <h2>{{ won === undefined ? `${SIDES[room.won] ?? 'Nobody'} holds everything` : won ? 'Everything is yours' : 'Everything is lost' }}</h2>
        <p>{{ clock }} of war. {{ sides.map(s => s.seats.map(p => `${p.army}: ${chief(p)}`).join(', ')).join('. ') }}.<template v-if="desk"> You lost {{ desk.lost.toLocaleString('en') }} men, they lost {{ desk.killed.toLocaleString('en') }}.</template></p>
        <PlayHaul v-if="won !== undefined" />
        <div class="row"><Button icon="mdi:movie-open-play" @click="link.send({ film: true })">Watch the film of the war</Button><Button variant="line" icon="mdi:refresh" @click="again">New war</Button><NightNext big /></div>
        <RateGame v-if="won !== undefined" />
      </div>
    </template>

    <p v-if="lost" class="lost" role="status">The line to the field is broken. Trying again…</p>

    <Dialog v-model="prompting" title="The prompt for your agent">
      <div v-if="prompting && token" class="paper">
        <WarPrompt :token="token" />
        <p>Has somebody else seen it? <button class="link" @click="link.send({ newToken: true })">Make a new key</button>. The old one stops at once.</p>
      </div>
    </Dialog>
    <Dialog v-model="giving" title="Lay down your arms?">
      <p>Your whole army gives up, and this can’t be undone.</p>
      <div class="row"><Button icon="mdi:flag-outline" @click="link.send({ surrender: true }); giving = false">Surrender</Button><Button variant="line" @click="giving = false">Fight on</Button></div>
    </Dialog>
  </div>
</template>

<style scoped>
.war {
  position: relative;
  height: 100%;
  overflow: hidden;
  container: war / size;
  background: var(--color-stage);
  font-size: 16px;
  line-height: 1.35;
}
.field,
.labels {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.field {
  touch-action: none;
  cursor: grab;
}
.field:active {
  cursor: grabbing;
}
.field.tool {
  cursor: crosshair;
}
.tv .field {
  cursor: none;
}
.labels {
  overflow: hidden;
  pointer-events: none;
}
.labels :deep(.pw-tag) {
  position: absolute;
  top: 0;
  left: 0;
  padding: 1px 6px 2px;
  font: 700 13px/1.25 var(--font-label);
  white-space: nowrap;
  color: var(--color-paper);
  background: #151a2ed9;
  border-left: 4px solid var(--team, var(--color-paper));
  border-radius: 2px;
}
.labels :deep(.pw-tag i) {
  display: block;
  height: 3px;
  margin-top: 1px;
  background: linear-gradient(var(--color-paper) 0 0) 0 / var(--w, 0%) 100% no-repeat #ffffff38;
}
.labels :deep(.team0) { --team: #5b80ff; }
.labels :deep(.team1) { --team: #ff5a4a; }
.labels :deep(.team2) { --team: #6fc0f2; }
.labels :deep(.team3) { --team: #ff9a4e; }
.labels :deep(.town) {
  font: 400 15px/1.3 var(--font-display);
  padding: 2px 8px 3px;
}
.labels :deep(.corps) {
  font: 400 19px/1.2 var(--font-display);
}
.labels :deep(.chosen) {
  color: var(--color-ink);
  background: var(--color-sulphur);
  z-index: 1;
}
.labels :deep(.mark) {
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 0;
  font-size: 16px;
}
.labels :deep(.alarm) {
  outline: 2px solid var(--color-sulphur);
}
.labels :deep(.contested) {
  outline: 2px solid #ff5a4a;
}
.tv .labels :deep(.pw-tag) {
  font-size: clamp(14px, 1.25cqw, 26px);
}

h2 {
  font-size: clamp(26px, 3cqw, 40px);
}
h3 {
  font-size: 20px;
}
.dim {
  color: var(--color-stage-dim);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}
.wrong {
  margin-top: 14px;
  color: var(--color-sulphur);
  font-weight: 700;
}
i {
  flex: none;
}

.veil {
  position: absolute;
  inset: 0;
  display: grid;
  overflow-y: auto;
  padding: 20px 16px;
  background: var(--color-stage);
}
.card {
  margin: auto;
  width: min(440px, 100%);
  font-size: 18px;
}
.card.wide {
  width: min(720px, 100%);
}
.card p {
  margin-top: 12px;
  max-width: 60ch;
}
.card > label,
.name {
  display: block;
  margin-top: 18px;
  max-width: 340px;
  font-weight: 700;
}
fieldset {
  margin-top: 22px;
}
legend {
  margin-bottom: 8px;
  font-weight: 700;
}
.modes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.modes.sizes {
  grid-template-columns: repeat(3, 1fr);
}

.modes label,
.levels label {
  position: relative;
  padding: 12px 14px;
  font-size: 16px;
  color: var(--color-stage-dim);
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
  cursor: pointer;
}
.modes b {
  display: block;
  font-size: 19px;
  color: var(--color-stage-text);
}
.levels {
  display: flex;
  gap: 8px;
}
.levels label {
  flex: 1;
  text-align: center;
  font-weight: 700;
  color: var(--color-stage-text);
}
.modes .on,
.levels .on {
  border-color: var(--color-sulphur);
  background: var(--color-stage-panel);
}
label:has(:focus-visible) {
  outline: 3px solid var(--color-sulphur);
  outline-offset: 2px;
}
input[type='radio'] {
  position: absolute;
  opacity: 0;
}
.old {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 20px;
  margin-top: 18px;
  padding: 12px 16px;
  background: var(--color-stage-panel);
  border-radius: 4px;
}
.old p {
  margin: 0;
}

.lobby {
  position: absolute;
  inset: 0 auto 0 0;
  width: min(560px, 100%);
  overflow-y: auto;
  padding: 26px 28px;
  background: #10131ff0;
  container: lobby / inline-size;
}
.lobby > p {
  margin-top: 8px;
}
.gap {
  margin-top: 16px;
}
.here {
  font-size: 20px;
}
.here .iconify {
  font-size: 28px;
  vertical-align: -6px;
  color: var(--color-sulphur);
}
.lobby h3 {
  margin: 26px 0 6px;
}
.code {
  font: 400 clamp(46px, 5cqw, 90px)/1.1 var(--font-display);
}
.lobby img {
  width: min(300px, 60%);
  height: auto;
  margin-top: 16px;
}
.seats li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  padding-block: 9px;
  border-top: 1px solid var(--color-stage-line);
  overflow-wrap: anywhere;
}
.seats i,
.held i,
.unit h3 i,
.told i {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 1.5px solid var(--color-paper);
}
.seats em {
  margin-left: auto;
  font-style: normal;
  color: var(--color-stage-dim);
}
.seats .ok {
  font-weight: 700;
  color: var(--color-sulphur);
}
.share {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}
.share b {
  font: 400 24px var(--font-display);
  user-select: all;
}
.start {
  margin-top: 24px;
}
.start .dim {
  margin-top: 8px;
}

.board {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  align-items: stretch;
  max-width: calc(100% - 380px);
  background: #10131fe8;
  border-radius: 4px;
  pointer-events: none;
}
.team {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 6px 14px 7px 10px;
}
.side1 {
  order: 2;
  border-left: 1px solid var(--color-stage-line);
}
.held {
  display: flex;
  align-items: center;
  gap: 7px;
  font: 400 24px/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.who {
  min-width: 0;
  line-height: 1.2;
}
.who b {
  display: block;
}
.model {
  display: block;
  font: 600 14px/1.2 var(--font-label);
  color: var(--color-stage-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.clock {
  order: 1;
  align-self: center;
  padding-inline: 14px;
  font-variant-numeric: tabular-nums;
}
.team + .team ~ .clock {
  border-left: 1px solid var(--color-stage-line);
}
.store {
  position: absolute;
  top: 74px;
  left: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  max-width: calc(100% - 380px);
  padding: 5px 12px;
  font: 700 16px/1.3 var(--font-label);
  font-variant-numeric: tabular-nums;
  background: #10131fe8;
  border-radius: 4px;
}
.store span {
  display: flex;
  align-items: center;
  gap: 5px;
}
.store .iconify {
  color: var(--color-sulphur);
}

.desk {
  position: absolute;
  inset: 0 0 0 auto;
  display: flex;
  flex-direction: column;
  width: 350px;
  background: #10131f;
  border-left: 1px solid var(--color-stage-line);
}
.grip {
  display: none;
}
.staff {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
}
.staff > .iconify {
  flex: none;
  font-size: 34px;
  color: var(--color-sulphur);
}
.staff p {
  flex: 1;
  min-width: 0;
}
.staff span {
  display: block;
  color: var(--color-stage-dim);
}
.dangers {
  padding: 8px 14px;
  background: var(--color-match);
  color: var(--color-white);
}
.dangers li {
  display: flex;
  gap: 8px;
  padding-block: 2px;
}
.dangers .iconify {
  flex: none;
  margin-top: 3px;
}
.feed {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 0;
  border-top: 1px solid var(--color-stage-line);
  overscroll-behavior: contain;
}
.feed > .dim {
  padding: 8px 14px;
}
.feed li > * {
  display: grid;
  grid-template-columns: minmax(40px, max-content) 1fr;
  column-gap: 10px;
  width: 100%;
  padding: 4px 14px;
  text-align: left;
  overflow-wrap: anywhere;
}
.feed button:hover {
  background: var(--color-stage-panel);
}
time {
  color: var(--color-stage-dim);
  font-variant-numeric: tabular-nums;
}
.feed :is(.by-news, .by-staff) {
  color: var(--color-stage-dim);
}
.feed .loud {
  font-weight: 700;
  color: var(--color-stage-text);
}
.feed .by-you span {
  color: var(--color-sulphur);
}
.say {
  display: flex;
  gap: 8px;
  padding: 10px 12px max(10px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-stage-line);
}
.say .text-field {
  flex: 1;
  min-width: 0;
  min-height: 46px;
  font-size: 17px;
  border: 0;
}
.say button,
.tools button,
.menu button,
.reel button,
.shut {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 44px;
  height: 44px;
  font-weight: 700;
  border-radius: 4px;
}
.say button {
  font-size: 24px;
  color: var(--color-sulphur);
}
.say button:disabled {
  color: var(--color-stage-line);
}

.corner {
  position: absolute;
  left: 10px;
  bottom: 10px;
  width: 308px;
  padding: 6px;
  background: #10131fe8;
  border-radius: 4px;
}
.tools {
  display: flex;
  justify-content: space-between;
  padding-top: 4px;
}
.tools button {
  min-width: 36px;
  flex: 1;
  font-size: 23px;
}
.tools button:hover,
.menu button:hover,
.reel button:hover,
.shut:hover {
  color: var(--color-sulphur);
  background: var(--color-stage-panel);
}
.tools [aria-pressed='true'] {
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.menu button {
  justify-content: flex-start;
  width: 100%;
  padding-inline: 10px;
}
.menu .iconify {
  font-size: 22px;
}
.hint,
.unit {
  position: absolute;
  left: 328px;
  bottom: 10px;
  width: min(330px, calc(100% - 700px));
  min-width: 250px;
  padding: 12px 16px 14px;
  background: #10131ff0;
  border-radius: 4px;
}
.unit h3 {
  display: flex;
  align-items: center;
  gap: 9px;
  padding-right: 40px;
}
.unit p {
  margin-top: 3px;
}
.unit .btn {
  margin-top: 10px;
}
.shut {
  position: absolute;
  top: 4px;
  right: 4px;
  font-size: 22px;
}
dl {
  margin-top: 8px;
}
dl > div {
  display: grid;
  grid-template-columns: 70px 1fr;
  align-items: center;
  padding-block: 2px;
}
dd {
  height: 8px;
  background: var(--color-stage-line);
}
dd i {
  display: block;
  height: 100%;
  background: var(--color-paper);
}
dd .low {
  background: var(--color-sulphur);
}

.paused,
.lost,
.over {
  position: absolute;
  top: 120px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  width: max-content;
  max-width: min(560px, calc(100% - 24px));
  padding: 12px 18px;
  background: #10131ff5;
  border-radius: 4px;
}
.paused,
.over {
  --star: var(--color-sulphur);
}
.paused b {
  font: 400 24px var(--font-display);
}
.over {
  display: block;
  padding: 22px 26px;
}
.over p {
  margin-top: 8px;
}
.paper {
  --on: var(--color-paper);
  --off: var(--color-ink);
  margin: 0 -28px -28px;
  padding: 20px 28px 28px;
  color: var(--color-stage-text);
  background: var(--color-stage-panel);
  container: lobby / inline-size;
}
.paper > p {
  margin-top: 14px;
}

/* The big screen */
.war.big::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at center, transparent 58%, #0a0d166e 100%);
}
.large {
  left: 50%;
  transform: translateX(-50%);
  max-width: 96%;
  flex-wrap: wrap;
  overflow: hidden;
}
.large .team {
  padding: clamp(6px, 0.8cqw, 16px) clamp(10px, 1.4cqw, 28px);
}
.large .held {
  font-size: clamp(24px, 2.8cqw, 56px);
}
.large .held i {
  width: 0.7em;
  height: 0.7em;
}
.large .who b {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: clamp(16px, 1.5cqw, 30px);
}
.large .men {
  font: 700 clamp(12px, 1cqw, 20px)/1 var(--font-label);
  font-style: normal;
  font-variant-numeric: tabular-nums;
  color: var(--color-stage-dim);
}
.large .model {
  font-size: clamp(14px, 1.15cqw, 24px);
}
.large .clock {
  font-size: clamp(16px, 1.5cqw, 30px);
}
.balance {
  order: 3;
  flex-basis: 100%;
  display: flex;
  height: 5px;
  background: #0b0e18;
}
.balance i {
  display: block;
  height: 100%;
  transition: width 0.6s ease;
}
.chapter {
  position: absolute;
  inset: 28% 0 auto;
  padding: 0.45em 4%;
  text-align: center;
  color: var(--color-paper);
  background: linear-gradient(90deg, transparent, #0f1220e8 18%, #0f1220e8 82%, transparent);
  border-top: 2px solid #ffcf2188;
  border-bottom: 2px solid #ffcf2188;
  pointer-events: none;
}
.chapter h2 {
  font-size: clamp(34px, 6cqw, 120px);
  line-height: 1.05;
}
.chapter p {
  margin-top: 6px;
  font: 700 clamp(15px, 1.5cqw, 30px)/1.25 var(--font-label);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-sulphur);
}
.chapter-enter-active,
.chapter-leave-active {
  transition: opacity 0.5s, transform 0.5s;
}
.chapter-enter-from,
.chapter-leave-to {
  opacity: 0;
  transform: scaleY(0.5);
}
.caption {
  --accent: var(--color-sulphur);
  position: absolute;
  left: clamp(12px, 2cqw, 40px);
  bottom: clamp(12px, 3cqh, 40px);
  max-width: 50%;
  padding: clamp(10px, 1.1cqw, 20px) clamp(14px, 1.6cqw, 30px);
  background: #0f1220ed;
  border-left: 7px solid var(--accent);
  border-radius: 4px;
  box-shadow: 0 10px 28px #00000055;
  pointer-events: none;
}
.caption.tone-hot {
  border-left-color: #ff5a4a;
}
.caption.tone-turn {
  border-left-color: var(--color-sulphur);
}
.kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 2px;
  font: 800 clamp(11px, 0.88cqw, 17px)/1.2 var(--font-label);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-sulphur);
}
.tone-hot .kicker {
  color: #ff7c6e;
}
.pulse {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 99px;
  background: #ff5a4a;
  animation: pulse 1.2s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.75); }
}
.caption h3 {
  font-size: clamp(22px, 2.5cqw, 52px);
  line-height: 1.08;
}
.caption p {
  margin-top: 4px;
  font-size: clamp(15px, 1.45cqw, 29px);
  line-height: 1.28;
}
.odds {
  margin-top: 8px;
}
.odds-bar {
  display: flex;
  height: 5px;
  border-radius: 2px;
  overflow: hidden;
  background: #ffffff1f;
}
.odds-bar i {
  display: block;
  height: 100%;
  transition: width 0.5s ease;
}
.odds small,
.caption .meta {
  display: block;
  margin-top: 5px;
  font: 700 clamp(12px, 0.95cqw, 19px)/1.2 var(--font-label);
  font-variant-numeric: tabular-nums;
  color: var(--color-stage-dim);
}
.caption-enter-active,
.caption-leave-active {
  transition: opacity 0.28s ease, transform 0.28s ease;
}
.caption-enter-from {
  opacity: 0;
  transform: translateY(10px);
}
.caption-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
.told {
  position: absolute;
  right: clamp(12px, 2cqw, 40px);
  bottom: calc(clamp(12px, 3cqh, 40px) + 17cqw * 2 / 3 + 12px);
  width: 24cqw;
  display: flex;
  flex-direction: column;
  gap: 4px;
  pointer-events: none;
}
.told .told-head {
  padding: 2px 10px 1px;
  font: 800 clamp(10px, 0.8cqw, 15px)/1.2 var(--font-label);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-sulphur);
  background: transparent;
  opacity: 0.85;
}
.told li {
  padding: 5px 10px;
  font: 600 clamp(13px, 1.05cqw, 21px)/1.25 var(--font-label);
  background: #10131fd9;
  border-radius: 4px;
  transition: opacity 0.3s ease;
}
.told i {
  margin-right: 8px;
  vertical-align: -2px;
}
.tiny {
  position: absolute;
  right: clamp(12px, 2cqw, 40px);
  bottom: clamp(12px, 3cqh, 40px);
  width: 17cqw;
  border: 4px solid #10131f;
}
.reel {
  position: absolute;
  top: 84px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 4px;
  width: min(640px, calc(100% - 24px));
  padding: 4px 8px;
  background: #10131ff0;
  border-radius: 4px;
}
.reel input {
  flex: 1;
  min-width: 60px;
  accent-color: var(--color-sulphur);
}
.reel button {
  padding-inline: 10px;
  white-space: nowrap;
}
.large ~ .reel {
  top: calc(clamp(70px, 8.5cqw, 150px));
}

/* Half a laptop, or a phone: the staff moves into a drawer at the bottom. */
@container war (max-width: 860px) {
  .paused {
    top: 138px;
  }
  .board,
  .store {
    max-width: calc(100% - 20px);
  }
  .desk {
    inset: auto 0 0;
    width: auto;
    height: 112px;
    border-left: 0;
    border-top: 1px solid var(--color-stage-line);
  }
  .desk.sheet {
    height: 62%;
    z-index: 2;
  }
  .desk:not(.sheet) :is(.staff, .dangers, .feed) {
    display: none;
  }
  .grip {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 46px;
    padding: 4px 14px;
    text-align: left;
    line-height: 1.2;
  }
  .grip span {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .grip .iconify {
    flex: none;
    font-size: 26px;
  }
  .sheet .grip span {
    visibility: hidden;
  }
  .say {
    margin-top: auto;
  }
  .corner {
    bottom: 122px;
    width: 232px;
  }
  .tools {
    flex-wrap: wrap;
  }
  .tools button {
    flex: 0 0 25%;
  }
  .hint,
  .unit {
    left: 252px;
    bottom: 122px;
    width: auto;
    min-width: 0;
    right: 10px;
    max-width: 340px;
  }
  .big .caption {
    max-width: 74%;
  }
}
@container war (max-width: 560px) {
  .board {
    right: 10px;
    justify-content: space-between;
  }
  .team {
    flex: 1;
    gap: 7px;
    padding: 5px 8px 6px;
  }
  .model {
    white-space: normal;
  }
  .clock {
    padding-inline: 8px;
  }
  .modes,
  .modes.sizes {
    grid-template-columns: 1fr;
  }
  .lobby {
    padding: 18px 16px;
  }
  .corner {
    width: 168px;
  }
  .hint,
  .unit {
    left: 186px;
    padding: 10px 12px;
  }
  .big .caption {
    left: 12px;
    right: 12px;
    max-width: none;
  }
  .big .told {
    display: none;
  }
  .big .tiny {
    bottom: 130px;
    width: 130px;
  }
}
</style>
