<script setup lang="ts">
import QRCode from 'qrcode'
import { CREW, kidPortrait, pieceArt, portrait, TRAPS } from '~/games/mindthestep/art'
import { LEVELS } from '~/games/mindthestep/bot'
import { COMPUTER, winnerOf, type Side, type StepMine, type StepView } from '~/games/mindthestep/engine'
import { INTRO } from '~/games/mindthestep/film'
import { ALL, outside, roomOf, walk, WAYS, wayTo, type Dir } from '~/games/mindthestep/house'
import { long, whole, type Cue, type Plan } from '~/games/mindthestep/raid'
import { Film, worthOf } from '~/games/mindthestep/stage'
import StepArt from '~/games/mindthestep/StepArt.vue'
import { COINS, costOf, fits, KINDS, LATE, LOOKS, NERVE, ORDER, PEEKS, type Kind, type Trap } from '~/games/mindthestep/traps'
import { HouseView, throwsOf } from '~/games/mindthestep/view'

const emit = defineEmits<{ exit: [] }>()
/** Links in a chain that people will talk about */
const FAMOUS = 5
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { mark } = usePlays()
const { view, mine, you, tv, leading, problem, seconds, lost, opening, code, create, join, resume, send, serverTime } = useTable<StepView, StepMine | undefined>('/step', 'mindthestep', ({ phase, sides, tallies }, you) => {
  const side = sides.findIndex(({ id }) => id === you)
  if (phase === 'final') return side < 0 ? {} : { won: winnerOf(tallies) === side, score: tallies[side]?.worth }
})

const loud = computed(() => !!view.value && (tv.value || !view.value.tv))
const asking = ref(false)
const name = ref('')
const qr = ref('')
const address = ref('')
function enter() {
  setPlayerName(name.value)
  if (code.value) join(code.value)
  else create()
}
function begin() {
  if (route.query.tv === '1' && !code.value) return create({ tv: true })
  if (route.query.play === '1') return create({ solo: true })
  if (active.value || known.value) return enter()
  asking.value = true
}

const phase = computed(() => view.value?.phase)
const paused = computed(() => view.value?.paused != null)
const names = computed(() => view.value?.people.map(({ id, name }) => ({ id, name })) ?? [])
const own = computed(() => (view.value?.sides.findIndex(({ id }) => id === you.value) ?? -1) as Side | -1)
const rival = computed(() => view.value?.sides[own.value === 1 ? 0 : 1])
const ready = computed(() => own.value >= 0 && view.value!.ready[own.value as Side])
const nameOf = (side: number) => side === own.value ? 'You' : view.value!.sides[side]!.name
const whose = (side: number) => side === own.value ? 'your' : `${view.value!.sides[side]!.name}’s`
const sound = (name: string) => void (loud.value && playSfx(name))
/** At work on something that may still change */
const busy = computed(() => (phase.value === 'rig' || phase.value === 'plan') && own.value >= 0 && !ready.value && !paused.value && !lost.value)

const note = ref<{ text: string; n: number }>()
let noting: ReturnType<typeof setTimeout> | undefined
function say(text: string) {
  clearTimeout(noting)
  note.value = { text, n: (note.value?.n ?? 0) + 1 }
  noting = setTimeout(() => {
    note.value = undefined
  }, 2600)
}

// ---- Rigging your own house
const traps = ref<Trap[]>([])
const tool = ref<Kind>()
const turn = ref<Dir>(1)
const chosen = ref<number>()
const coins = computed(() => COINS - costOf(traps.value))
const picked = computed(() => traps.value.find(({ at }) => at === chosen.value))
const worst = computed(() => {
  if (!picked.value) return
  const ways = throwsOf(traps.value, picked.value.at), bumps = ways.at(-1)?.bumps ?? 0
  return { dir: ways.at(-1)?.dir, text: bumps >= NERVE ? `Up to ${bumps} bumps: that is the end of a burglar.` : bumps ? `Up to ${bumps} ${bumps === 1 ? 'bump' : 'bumps'}, if he comes from the yellow side.` : KINDS[picked.value.kind].does }
})
/** A trap that is being moved by dragging */
let carried: Trap | undefined

function changed(next: Trap[]) {
  traps.value = next
  send({ traps: next })
}
function take(kind: Kind) {
  if (KINDS[kind].cost > coins.value) {
    sound('step.no')
    return say(`${KINDS[kind].name} costs ${KINDS[kind].cost}, and you have ${coins.value} left.`)
  }
  tool.value = tool.value === kind ? undefined : kind
  chosen.value = undefined
}
function spin() {
  const one = picked.value
  if (one?.kind === 'board') changed(traps.value.map(trap => trap === one ? { ...trap, dir: turn.value = (one.dir! + 1) % 4 as Dir } : trap))
  else if (tool.value === 'board') turn.value = (turn.value + 1) % 4 as Dir
  sound('ui.click')
}
function toss() {
  if (!picked.value) return
  changed(traps.value.filter(({ at }) => at !== chosen.value))
  chosen.value = undefined
  sound('step.off')
}
/** Somebody made of straw walks into it. */
function tryout() {
  if (!picked.value || worst.value?.dir === undefined || !house) return
  trial = Film.test(traps.value, picked.value.at, worst.value.dir, view.value!.loot)
  house.play(trial, performance.now() - INTRO, performance.now())
  trying.value = true
}
let trial: Film | undefined
const trying = ref(false)

// ---- Planning a raid on the other one
const nowhere = (): Plan => [{ way: [], looks: [] }, { way: [], looks: [] }]
const plan = ref<Plan>(nowhere())
const who = ref<0 | 1>(0)
const mode = ref<'torch' | 'walk' | 'look'>('torch')
/** How long the way was before each tap, to take that back */
const before: [Plan[0][], Plan[0][]] = [[], []]
const undoable = ref(0)
const way = computed(() => plan.value[who.value])
const spent = computed(() => plan.value.map(long))
const torches = computed(() => PEEKS - (mine.value?.rooms.length ?? 0))
const receipt = computed(() => ORDER.flatMap((kind) => {
  const count = mine.value?.receipt?.filter(one => one === kind).length
  return count ? [{ kind, count }] : []
}))
/** What each of them would pick up on the way, if nothing went wrong */
const haul = computed(() => plan.value.map(({ way }) => {
  const all = whole(way)
  return view.value!.loot.flatMap((at, piece) => all.includes(at) ? [piece] : [])
}))

function draft(next: Plan[0]) {
  before[who.value].push(way.value)
  undoable.value++
  plan.value = plan.value.map((one, i) => i === who.value ? next : one) as Plan
  send({ plan: plan.value })
}
function undo() {
  const last = before[who.value].pop()
  if (!last) return
  plan.value = plan.value.map((one, i) => i === who.value ? last : one) as Plan
  send({ plan: plan.value })
  sound('step.off')
}
function wipe() {
  if (way.value.way.length) draft({ way: [], looks: [] })
  sound('step.off')
}
function go(at: number) {
  const { way: steps, looks } = way.value, last = steps.at(-1)
  let next: number[]
  if (last === undefined) {
    // Nobody has to point at the door: the nearest way in will do.
    if (outside(at)) next = [at]
    else {
      const [path] = WAYS.map(({ step }) => [step, ...wayTo(step, at)!]).sort((a, b) => a.length - b.length)
      next = path!
    }
  } else if (steps.length > 1 && outside(last)) return refuse('He is already out of the house. Take a step back first.')
  else if (at === last) next = [...steps, at]
  else if (steps.length === 1 && outside(at)) next = [at]
  else next = [...steps, ...walk(last, one => one === at)!]
  const made = { way: next, looks }
  if (long(made) > LATE) return refuse(`That takes ${long(made)} steps. They have ${LATE} until the parents are home.`)
  // Looks on the way home may not fit the new way.
  const all = whole(next)
  draft({ way: next, looks: looks.filter(i => i < steps.length && all[i] !== undefined && !outside(all[i]!)) })
  sound(at === last ? 'ui.click' : 'step.put')
  if (at === last) say('He waits there for one step.')
}
function look(at: number) {
  const all = whole(way.value.way), { looks } = way.value, set = looks.find(i => all[i] === at)
  if (set !== undefined) {
    draft({ way: way.value.way, looks: looks.filter(i => i !== set) })
    return sound('step.off')
  }
  const i = all.findIndex((one, i) => one === at && i && all[i - 1] !== one)
  if (i < 0) return
  if (looks.length >= LOOKS) return refuse(`${LOOKS} looks each is all they have the patience for.`)
  const made = { way: way.value.way, looks: [...looks, i].sort((a, b) => a - b) }
  if (long(made) > LATE) return refuse('A look takes one step, and there are none left.')
  draft(made)
  sound('step.look')
}
function refuse(why: string) {
  sound('step.no')
  say(why)
}
function shine(room: number) {
  if (mine.value?.rooms.includes(room)) return
  send({ peek: room })
  sound('step.torch')
}
watch(torches, left => left || mode.value !== 'torch' || (mode.value = 'walk'))

function done(on = true) {
  if (on && phase.value === 'rig') send({ traps: traps.value, done: true })
  else if (on) send({ plan: plan.value, done: true })
  else send({ done: false })
  tool.value = chosen.value = undefined
  sound('ui.click')
}

// A new phase begins with what the server knows, also after a reload.
watch([() => view.value?.serial, () => mine.value?.side], () => {
  tool.value = chosen.value = undefined
  trying.value = false
  house?.stop()
  traps.value = mine.value?.traps ?? []
  plan.value = mine.value?.plan ?? nowhere()
  before[0] = []
  before[1] = []
  undoable.value = 0
  who.value = 0
  mode.value = torches.value && phase.value === 'plan' ? 'torch' : 'walk'
})

// ---- The house, by mouse or finger
const canvas = ref<HTMLCanvasElement>()
const film = shallowRef<Film>()
let house: HouseView | undefined, frame = 0, shown = -1
/** Where a finger or the mouse is */
const point = ref<{ at?: number; down: boolean }>({ down: false })
const occupied = (at: number) => traps.value.some(trap => trap.at === at)
const room = (kind: Kind) => (at: number) => fits(kind, at, view.value!.loot) && !occupied(at)
const onWay = (at: number) => !outside(at) && whole(way.value.way).includes(at)
/** What may be touched now */
function free(): ((at: number) => boolean) | undefined {
  if (!busy.value || trying.value) return
  if (phase.value === 'rig') return tool.value ? room(tool.value) : carried ? room(carried.kind) : undefined
  if (mode.value === 'look') return onWay
  if (mode.value === 'walk') return at => at < 100 && (way.value.way.length ? outside(at) || roomOf(at) >= 0 && !!wayTo(80, at)?.length : outside(at) || view.value!.loot.includes(at))
}
const tiles = (at: number) => at < 80
function over(event: PointerEvent) {
  return house?.pick(event.clientX, event.clientY, mode.value === 'torch' && phase.value === 'plan' ? tiles
    : mode.value === 'walk' && phase.value === 'plan' ? at => at < 100 && (outside(at) || !!wayTo(80, at)?.length)
      : free() ?? occupied)
}
function down(event: PointerEvent) {
  if (event.button || !busy.value || !house) return
  if (trying.value) return halt()
  event.preventDefault()
  canvas.value!.setPointerCapture(event.pointerId)
  const at = over(event)
  if (phase.value === 'rig' && !tool.value) {
    chosen.value = at
    carried = traps.value.find(trap => trap.at === at)
  }
  point.value = { at, down: true }
}
function move(event: PointerEvent) {
  if (!busy.value || !house) return
  // A finger that isn't on the glass points nowhere.
  if (event.pointerType !== 'mouse' && !point.value.down) return
  point.value = { at: over(event), down: point.value.down }
}
function up(event: PointerEvent) {
  const { down } = point.value
  if (!down || !busy.value) return
  const at = over(event)
  point.value = { at: event.pointerType === 'mouse' ? at : undefined, down: false }
  const moved = carried
  carried = undefined
  if (phase.value === 'plan') {
    if (at === undefined) return
    if (mode.value === 'torch') shine(roomOf(at))
    else if (mode.value === 'look') look(at)
    else go(at)
    return
  }
  const kind = tool.value
  if (at === undefined) return
  if (kind && room(kind)(at)) {
    changed([...traps.value, kind === 'board' ? { kind, at, dir: turn.value } : { kind, at }])
    chosen.value = at
    tool.value = undefined
    sound('step.put')
  } else if (moved && at !== moved.at && room(moved.kind)(at)) {
    changed(traps.value.map(trap => trap.at === moved.at ? { ...trap, at } : trap))
    chosen.value = at
    sound('step.put')
  }
}
function drop() {
  point.value = { down: false }
  carried = undefined
}
function halt() {
  trying.value = false
  trial = undefined
  house?.stop()
}

function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  const { key } = event, lower = key.toLowerCase()
  if (key === 'Escape' && (tool.value || chosen.value !== undefined || trying.value)) {
    halt()
    tool.value = chosen.value = undefined
  } else if (key === 'Escape' || lower === 'p') {
    if (own.value >= 0 && !['lobby', 'final'].includes(phase.value ?? 'lobby')) send({ pause: !paused.value })
  } else if (!busy.value) return
  else if (phase.value === 'rig' && ORDER[Number(key) - 1]) take(ORDER[Number(key) - 1]!)
  else if (phase.value === 'rig' && lower === 'r') spin()
  else if (phase.value === 'rig' && (key === 'Delete' || key === 'Backspace')) toss()
  else if (phase.value === 'rig' && lower === 't') tryout()
  else if (phase.value === 'plan' && (key === 'Backspace' || lower === 'z')) undo()
  else if (phase.value === 'plan' && key >= '1' && key <= '2') who.value = Number(key) - 1 as 0 | 1
  else if (phase.value === 'plan' && 'wlt'.includes(lower)) mode.value = lower === 'w' ? 'walk' : lower === 'l' ? 'look' : torches.value ? 'torch' : mode.value
  else return
  event.preventDefault()
}

// ---- The film
const reel = ref<{ beat: number; links: number; bumps: [number, number]; loot: [number[], number[]]; part: 'intro' | 'raid' | 'curtain' }>()
const chain = ref(0)
function hear(cue: Cue) {
  if (cue.cue === 'beat') {
    for (const act of cue.acts) {
      if (act.act === 'walk') sound('step.walk')
      else if (act.act === 'look') setTimeout(sound, 300, act.found ? 'step.found' : 'step.look')
    }
    if (chain.value && !trying.value) chain.value = 0
    return
  }
  if ('links' in cue && cue.links && cue.cue !== 'rest') {
    chain.value = cue.links
    sound(`step.link${Math.min(9, cue.links)}`)
  }
  if (cue.cue === 'spring') sound(`step.${cue.kind}`)
  else if (cue.cue === 'slide') sound(cue.how === 'roll' ? 'step.board' : 'step.slide')
  else if (cue.cue === 'rest') {
    if (cue.links > 2) sound('step.chain')
    if (!trying.value && cue.links >= FAMOUS && view.value?.show?.house === own.value) mark('five')
  } else if (cue.cue !== 'hurry') sound(`step.${cue.cue}`)
}
watch([view, canvas], ([now, el]) => {
  if (!el) {
    house = undefined
    shown = -1
    return
  }
  if (!house) {
    house = new HouseView(el, matchMedia('(prefers-reduced-motion: reduce)').matches)
    house.tell = hear
  }
  if (now?.phase === 'show' && now.show) {
    if (shown !== now.serial) {
      shown = now.serial
      chain.value = 0
      film.value = new Film(now.show.traps, now.show.plan, now.loot)
      house.play(film.value, now.show.start, serverTime())
    }
    house.start = now.show.start
  } else if (!trying.value) {
    film.value = undefined
    house.stop()
  }
}, { flush: 'post' })

function draw(now: number) {
  frame = requestAnimationFrame(draw)
  const table = view.value
  if (!house || !table || !canvas.value) return
  const showing = table.phase === 'show' && table.show, rigging = table.phase === 'rig'
  const time = showing ? table.paused === null ? serverTime() : table.frozen : now
  house.loot = table.loot
  // On a TV, and while you wait, the lights are off.
  const home = own.value >= 0 && (rigging || table.phase === 'final')
  house.traps = home ? traps.value : []
  house.lit = showing || home ? undefined : table.phase === 'plan' && own.value >= 0 ? mine.value?.rooms ?? [] : []
  house.marks = !showing && table.phase === 'plan' ? mine.value?.marks ?? [] : []
  house.plan = !showing && table.phase === 'plan' && own.value >= 0 ? plan.value : undefined
  house.active = who.value
  house.free = free()
  const { at } = point.value
  house.hover = at
  house.chosen = rigging && !trying.value ? chosen.value : undefined
  house.ghost = undefined
  if (rigging && busy.value && !trying.value && at !== undefined) {
    // The pointer may still be where the trap before this one could go.
    if (tool.value) house.ghost = room(tool.value)(at) ? { kind: tool.value, at, dir: turn.value } : undefined
    else if (carried && point.value.down && room(carried.kind)(at)) house.ghost = { kind: carried.kind, at, dir: carried.dir ?? 0 }
  }
  if (trying.value && trial && now - house.start - INTRO > trial.long + 500) halt()
  house.draw(now, time)
  if (showing && film.value) {
    const state = house.state(time)!, gone = time - table.show!.start
    const next = { beat: state.beat, links: state.links, bumps: state.actors.map(({ bumps }) => bumps) as [number, number], loot: state.actors.map(({ loot }) => loot) as [number[], number[]], part: gone < INTRO ? 'intro' as const : gone < INTRO + film.value.long ? 'raid' as const : 'curtain' as const }
    if (JSON.stringify(next) !== JSON.stringify(reel.value)) reel.value = next
  } else if (reel.value) reel.value = undefined
}
/** The raid that is on: who sends the burglars, and into whose house */
const raider = computed<Side>(() => view.value?.show?.house === 0 ? 1 : 0)
const brought = computed(() => film.value?.end.actors.flatMap(({ mode, loot }) => mode === 'home' ? loot : []) ?? [])
const verdict = computed(() => {
  const got = worthOf(brought.value)
  return !got ? 'Nothing at all!' : got < 4 ? 'Hardly worth the trip.' : got < 8 ? 'Not a bad night.' : got < ALL ? 'A very good night.' : 'They took everything!'
})
const bestChain = computed(() => Math.max(0, ...film.value?.scenes.map(({ cue }) => 'links' in cue ? cue.links : 0) ?? []))
watch(() => reel.value?.part, (part, last) => part === 'curtain' && last && sound(raider.value === own.value || own.value < 0 ? worthOf(brought.value) ? 'victory' : 'game.over' : worthOf(brought.value) > 5 ? 'game.over' : 'victory'))

// ---- Before and after
const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})
const winner = computed(() => view.value ? winnerOf(view.value.tallies) : null)
const headline = computed(() => winner.value === null ? 'Nobody wins. Nobody learns.' : winner.value === own.value ? 'You win the evening' : `${nameOf(winner.value)} wins the evening`)
const reason = computed(() => {
  const [one, two] = view.value!.tallies
  return one && two && one.worth === two.worth && winner.value !== null ? 'The same loot, but fewer bumps.' : ''
})

watch(() => loud.value && !paused.value && ['rig', 'plan', 'show'].includes(phase.value ?? ''), (on) => {
  if (on) void startSong('mindthestep')
  else stopSong()
})
watch(phase, now => now === 'final' && sound(winner.value === null || winner.value === own.value || own.value < 0 ? 'victory' : 'game.over'))

onMounted(() => {
  initPlayer()
  name.value = playerName.value
  resume(code.value, begin)
  window.addEventListener('keydown', keys)
  frame = requestAnimationFrame(draw)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(noting)
  window.removeEventListener('keydown', keys)
  stopSong()
})
</script>

<template>
  <div class="game" data-on="paper">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Break into a friend’s house' : 'Invite a friend' }}</h2>
        <label for="guest">What’s your name?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:home-alert" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Waiting until the parents leave…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the evening -->
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="view.people.length" :people="names" :inks="[CREW[0].ink, CREW[1].ink]" tip="One against one. Rig and plan on your phone, and watch the raids here. Alone, you play the computer.">
      <Button size="lg" icon="mdi:home-alert" :disabled="!view.people.length" @click="send({ start: true })">Start the evening</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'Two visitors tonight' : `Room ${pass?.code}` }}</h2>
          <div class="cast" aria-hidden="true"><StepArt v-for="one in CREW" :key="one.name" :parts="portrait(one)" box="-72 -150 150 158" /><StepArt :parts="[{ at: [0, 0], shapes: kidPortrait }]" box="-76 -128 152 158" /></div>
          <ul v-if="!view.solo" class="people">
            <li v-for="person in view.people" :key="person.id" :class="{ away: !person.online }">
              <span><b>{{ person.name }}</b>{{ person.id === you ? ' (you)' : '' }}</span><WornBy :id="person.id" />
              <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
            </li>
            <li v-if="view.people.length < 2" class="empty"><Icon name="mdi:account-clock" />Your friend goes here. Until then you play the computer.</li>
          </ul>
          <div v-if="leading && view.people.length < 2" class="setting">
            <h3>The computer is</h3>
            <div class="choice" role="group" aria-label="How clever the computer is">
              <button v-for="(level, i) in LEVELS" :key="level.name" :aria-pressed="view.level === i" @click="send({ level: i })">{{ level.name }}</button>
            </div>
            <p>{{ LEVELS[view.level]!.about }}</p>
          </div>
          <Button v-if="leading" size="lg" icon="mdi:home-alert" @click="send({ start: true })">{{ view.people.length > 1 ? 'Start the evening' : 'Play the computer' }}</Button>
          <p v-else>{{ view.tv ? 'The TV or the first one in starts the evening.' : `${view.people[0]?.name ?? 'The first one in'} starts the evening.` }}</p>
        </section>
        <section v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button icon="mdi:share-variant" @click="invite('Mind the Step', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </section>
        <section class="how">
          <h2>How to play</h2>
          <ol>
            <li><b>Rig your house.</b> Spend {{ COINS }} coins on traps. One trap can throw a burglar into the next: the yellow line shows where he goes.</li>
            <li><b>Plan a raid on theirs.</b> You have their receipt, a torch for two rooms, and a raccoon and a goose.</li>
            <li><b>Sit back and watch.</b> Both plans run by themselves. After {{ NERVE }} bumps a burglar has had enough, and drops what he carries.</li>
            <li><b>Most loot wins.</b> You have the same house and the same loot, so it comes down to who is sneakier.</li>
          </ol>
        </section>
      </div>
    </div>

    <!-- The evening -->
    <div v-else class="evening" :class="{ work: phase === 'rig' || phase === 'plan', film: phase === 'show', big: tv }">
      <div v-if="phase === 'show'" class="bar">
        <div v-for="(one, i) in CREW" :key="one.name" class="hud" :class="{ second: i }">
          <template v-if="reel && view.show!.plan[i]!.way.length">
            <StepArt :parts="portrait(one)" :box="i ? '-22 -148 100 92' : '-46 -128 96 88'" class="face" :class="{ done: reel.bumps[i]! >= NERVE }" />
            <span class="bumps" role="img" :aria-label="`${one.name}: ${reel.bumps[i]} of ${NERVE} bumps`"><i v-for="n in NERVE" :key="n" :class="{ on: n <= reel.bumps[i]! }" /></span>
            <span class="sack"><StepArt v-for="piece in reel.loot[i]" :key="piece" :parts="[{ at: [0, 0], shapes: pieceArt(piece) }]" box="-44 -46 88 78" /></span>
          </template>
        </div>
        <p class="steps">{{ LATE - (reel?.beat ?? 0) }} <small>steps left</small></p>
      </div>
      <div class="house">
        <canvas ref="canvas" :class="{ live: busy }" role="img" aria-label="The house, cut open, with two floors and six rooms" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="drop" @pointerleave="point.down || drop()" />
        <p v-if="note" :key="note.n" class="note" role="status"><span>{{ note.text }}</span></p>

        <template v-if="phase === 'show' && reel">
          <div v-if="reel.part === 'intro'" class="title" role="status">
            <h2>{{ nameOf(raider) }} {{ raider === own ? 'break' : 'breaks' }} into {{ whose(1 - raider) }} house</h2>
            <p>{{ raider === own ? 'So that is where everything was.' : own >= 0 ? 'They have no idea.' : 'You can see the traps. The burglars can’t.' }}</p>
          </div>
          <p v-else-if="reel.links > 1" :key="reel.links" class="chain"><b>{{ reel.links }}</b> in a row</p>
          <div v-if="reel.part === 'curtain'" class="curtain" role="status">
            <p>{{ nameOf(raider) }} got away with</p>
            <div v-if="brought.length" class="spoils"><StepArt v-for="piece in brought" :key="piece" :parts="[{ at: [0, 0], shapes: pieceArt(piece) }]" box="-44 -46 88 78" /></div>
            <h2>{{ worthOf(brought) }} of {{ ALL }}</h2>
            <p><b>{{ verdict }}</b>{{ bestChain > 1 ? ` Best chain: ${bestChain} in a row.` : '' }}</p>
          </div>
          <button v-if="own >= 0 && !ready" class="skip" @click="send({ skip: true })">Skip<Icon name="mdi:skip-next" /></button>
          <p v-else-if="ready" class="skip">Waiting for {{ rival?.name }}</p>
        </template>
      </div>

      <aside v-if="(phase === 'rig' || phase === 'plan') && own >= 0 && ready" class="panel wait">
        <h2>{{ phase === 'rig' ? 'Your house is ready' : 'The van is waiting' }}</h2>
        <p>{{ rival?.name }} is still {{ phase === 'rig' ? 'rigging theirs' : 'planning' }}{{ seconds ? `, for ${seconds} more seconds at most` : '' }}.</p>
        <Button variant="line" icon="mdi:pencil" @click="done(false)">Change something</Button>
      </aside>

      <aside v-else-if="phase === 'rig' && own >= 0" class="panel">
        <header>
          <h2>Rig your house</h2>
          <p class="purse"><b>{{ coins }}</b> {{ coins === 1 ? 'coin' : 'coins' }}</p>
        </header>
        <p v-if="seconds" class="hurry">{{ rival?.name }} is done. {{ seconds }} seconds left.</p>
        <div class="shop" role="group" aria-label="Traps">
          <button v-for="(kind, i) in ORDER" :key="kind" :aria-pressed="tool === kind" :class="{ poor: KINDS[kind].cost > coins }" :title="KINDS[kind].does" @click="take(kind)">
            <StepArt :parts="[{ at: [0, 0], shapes: TRAPS[kind] }]" box="-46 -48 92 84" />
            <span>{{ KINDS[kind].name }}</span>
            <small class="cost">{{ KINDS[kind].cost }}</small>
            <span class="sr">, key {{ i + 1 }}</span>
          </button>
        </div>
        <div class="tip">
          <template v-if="picked">
            <p><b>{{ KINDS[picked.kind].name }}.</b> {{ worst?.text }}</p>
            <div class="row">
              <button class="small" @click="trying ? halt() : tryout()"><Icon :name="trying ? 'mdi:stop' : 'mdi:play'" />{{ trying ? 'Stop' : 'Try it' }}</button>
              <button v-if="picked.kind === 'board'" class="small" @click="spin"><Icon name="mdi:rotate-right" />Turn</button>
              <button class="small" @click="toss"><Icon name="mdi:delete" />Remove</button>
            </div>
          </template>
          <template v-else-if="tool">
            <p><b>{{ KINDS[tool].name }}.</b> {{ KINDS[tool].does }} {{ tool === 'knob' ? 'Tap a door.' : 'Tap a tile.' }}</p>
            <div v-if="tool === 'board'" class="row"><button class="small" @click="spin"><Icon name="mdi:rotate-right" />Turn</button></div>
          </template>
          <p v-else-if="traps.length">Tap a trap to see whom it throws where, or drag it to another place. {{ NERVE }} bumps and a burglar goes home.</p>
          <p v-else>They come for the loot, through any door or up the ladder. Pick something and put it in their way.</p>
        </div>
        <Button class="go" size="lg" icon="mdi:lock" :disabled="!traps.length" @click="done()">Done</Button>
      </aside>

      <aside v-else-if="phase === 'plan' && own >= 0" class="panel plan">
        <header>
          <h2>Raid {{ whose(1 - own) }} house</h2>
        </header>
        <p v-if="seconds" class="hurry">{{ rival?.name }} is done. {{ seconds }} seconds left.</p>
        <div class="receipt">
          <p>Found in their bin: the receipt</p>
          <ul><li v-for="{ kind, count } in receipt" :key="kind"><button @click="say(`${KINDS[kind].name}: ${KINDS[kind].does}`)"><StepArt :parts="[{ at: [0, 0], shapes: TRAPS[kind] }]" box="-46 -48 92 84" /><span>{{ count > 1 ? `${count} × ` : '' }}{{ KINDS[kind].name }}</span></button></li></ul>
        </div>
        <div class="crew" role="group" aria-label="Whose way">
          <button v-for="(one, i) in CREW" :key="one.name" :aria-pressed="who === i" :style="{ '--ink': one.ink }" @click="who = i as 0 | 1; mode === 'torch' && (mode = 'walk')">
            <StepArt :parts="portrait(one)" :box="i ? '-22 -148 100 92' : '-46 -128 96 88'" />
            <span><b>{{ one.name }}</b><small>{{ spent[i] ? `${spent[i]}/${LATE} steps` : 'in the van' }}</small></span>
            <em v-if="haul[i]!.length">{{ worthOf(haul[i]!) }}</em>
          </button>
        </div>
        <div class="choice tools" role="group" aria-label="What a tap does">
          <button :aria-pressed="mode === 'torch'" :disabled="!torches" @click="mode = 'torch'"><Icon name="mdi:flashlight" />Torch <small>{{ torches }}</small></button>
          <button :aria-pressed="mode === 'walk'" @click="mode = 'walk'"><Icon name="mdi:shoe-print" />Walk</button>
          <button :aria-pressed="mode === 'look'" :disabled="!way.way.length" @click="mode = 'look'"><Icon name="mdi:magnify" />Look <small>{{ LOOKS - way.looks.length }}</small></button>
        </div>
        <div class="tip">
          <p v-if="mode === 'torch'">Tap a room to shine your torch through the window. You see where something is, not what it is.</p>
          <p v-else-if="mode === 'look'">Tap a tile on his way. He looks first and takes away what he finds. That costs a step.</p>
          <p v-else-if="!way.way.length">Tap some loot, and the {{ CREW[who].name.toLowerCase() }} takes the nearest way in. Or tap a door first.</p>
          <p v-else>Tap the next place on his way, or the same one again to wait. The dots are his way home.</p>
          <div v-if="mode !== 'torch'" class="row">
            <button class="small" :disabled="!undoable" @click="undo"><Icon name="mdi:undo" />Undo</button>
            <button class="small" :disabled="!way.way.length" @click="wipe"><Icon name="mdi:eraser" />Start over</button>
          </div>
        </div>
        <Button class="go" size="lg" icon="mdi:van-utility" :disabled="!plan.some(({ way: steps }) => steps.length)" @click="done()">Send them in</Button>
      </aside>

      <div v-if="tv && (phase === 'rig' || phase === 'plan')" class="title" role="status">
        <h2>{{ phase === 'rig' ? 'Two houses are being rigged' : 'Two raids are being planned' }}</h2>
        <p><span v-for="(side, i) in view.sides" :key="i">{{ side.name }}: {{ view.ready[i] ? 'done' : 'busy' }}{{ i ? '' : ' · ' }}</span></p>
      </div>

      <div v-if="phase === 'final'" class="veil">
        <div class="card">
          <h2>{{ headline }}</h2>
          <div class="score">
            <div v-for="(tally, i) in view.tallies" :key="i" :class="{ best: winner === i }">
              <b>{{ nameOf(i) }}</b>
              <strong>{{ tally?.worth }}</strong>
              <span>{{ tally?.bumps[0]! + tally?.bumps[1]! }} bumps taken</span>
              <span v-if="tally && tally.chain > 1">{{ tally.chain }} in a row at worst</span>
            </div>
          </div>
          <p v-if="reason">{{ reason }}</p>
          <PlayHaul center />
          <div class="row">
            <Button size="lg" icon="mdi:replay" @click="send({ again: true })">{{ rival?.id === COMPUTER ? 'Another evening' : 'Rematch' }}</Button>
            <NightNext big />
            <Button v-if="leading" variant="line" @click="send({ lobby: true })">{{ rival?.id === COMPUTER ? 'Change the computer' : 'To the room' }}</Button>
            <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
          </div>
          <RateGame center />
        </div>
      </div>
      <button v-if="own >= 0 && phase !== 'final'" class="stop" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
    </div>

    <PlayCard v-if="paused" title="Paused">
      <p>{{ own >= 0 || leading ? 'Nobody moves.' : 'One of the players paused the evening.' }}</p>
      <template v-if="own >= 0 || leading" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
    </PlayCard>
    <p v-if="lost" class="lost" role="status">Lost the connection. Finding your seat again…</p>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  container-type: size;
  height: 100%;
  color: var(--color-paper);
  background: #1d2a5c;
  --ground: #1d2a5c;
  user-select: none;
  -webkit-user-select: none;
}
.door {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 16px;
}
.sheet {
  display: grid;
  gap: 14px;
  width: min(100%, 420px);
}
.door h2 {
  font-size: clamp(30px, 8cqw, 46px);
}
.problem {
  padding: 12px 16px;
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.away {
  opacity: 0.55;
}

/* ---- Before the evening */
.lobby {
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: clamp(16px, 3cqw, 56px);
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 32px clamp(24px, 4cqw, 64px);
  width: min(100%, 1220px);
  margin: auto;
}
.inner section {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 18px;
}
.inner h2 {
  font-size: clamp(28px, 3cqw, 44px);
}
.inner h3 {
  font-size: 20px;
}
.cast {
  display: flex;
  align-items: end;
  gap: 4px;
}
.cast svg {
  width: clamp(84px, 11cqw, 128px);
}
.setting {
  display: grid;
  gap: 8px;
  width: 100%;
}
.setting p::first-letter {
  text-transform: uppercase;
}
.choice {
  display: flex;
  gap: 8px;
  width: 100%;
}
.choice button {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 48px;
  padding: 4px 8px;
  font-weight: 700;
  line-height: 1.15;
  border: 2px solid var(--color-paper);
  border-radius: 4px;
}
.choice [aria-pressed='true'] {
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-color: var(--color-sulphur);
}
.choice :disabled {
  opacity: 0.45;
}
.people {
  display: grid;
  gap: 8px;
  width: 100%;
}
.people li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding-inline: 14px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  overflow-wrap: anywhere;
}
.people .empty {
  color: inherit;
  background: none;
  border: 2px dashed;
  line-height: 1.25;
}
.people button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-left: auto;
}
.how ol {
  display: grid;
  gap: 14px;
  line-height: 1.35;
}
.how b {
  display: block;
  font: 400 1.08em/1.3 var(--font-display);
}
.inner .ticket {
  align-self: start;
  justify-items: center;
  gap: 10px;
  padding: 16px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  --on: var(--color-ink);
  --off: var(--color-paper);
}
.ticket img {
  width: min(100%, 220px);
  height: auto;
}
.code {
  font: 400 clamp(28px, 3cqw, 40px)/1 var(--font-display);
  white-space: nowrap;
  user-select: all;
}

/* ---- The evening: on a phone the panel lies under the house */
.evening {
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  height: 100%;
}
.work {
  grid-template-rows: minmax(0, 1fr) auto;
}
.house {
  position: relative;
  container-type: size;
  min-height: 0;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.live {
  cursor: pointer;
}
.panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 8px;
  padding: 10px 12px 12px;
  background: var(--color-stage-panel);
}
.panel header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.panel h2 {
  font-size: 21px;
  overflow-wrap: anywhere;
}
.purse b {
  font: 400 26px/1 var(--font-display);
  color: var(--color-sulphur);
}
.hurry {
  padding: 4px 10px;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-radius: 4px;
  font-weight: 700;
  line-height: 1.25;
}
.shop {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}
.shop button {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: start;
  padding: 3px 2px 5px;
  font: 600 16px/1.05 var(--font-label);
  color: var(--color-ink);
  background: #c5cff0;
  border: 3px solid transparent;
  border-radius: 4px;
}
.shop svg {
  width: 44px;
  height: 38px;
}
.shop .cost {
  position: absolute;
  top: 2px;
  right: 2px;
  min-width: 21px;
  padding-inline: 3px;
  font: 400 15px/20px var(--font-display);
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-radius: 4px;
}
.shop [aria-pressed='true'] {
  background: var(--color-paper);
  border-color: var(--color-sulphur);
}
.shop .poor {
  opacity: 0.4;
}
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.tip {
  display: grid;
  align-content: space-between;
  gap: 8px;
  min-height: 98px;
  font-size: 17px;
  line-height: 1.3;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.small {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding-inline: 12px;
  font-weight: 700;
  border: 2px solid currentColor;
  border-radius: 4px;
}
.small:disabled {
  opacity: 0.4;
}
.receipt {
  padding: 7px 10px 8px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  font: 600 17px/1.15 var(--font-label);
}
.receipt ul {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
}
.receipt button {
  display: flex;
  align-items: center;
  gap: 4px;
}
.receipt svg {
  width: 27px;
}
.crew {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.crew button {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 54px;
  padding: 3px 8px;
  text-align: left;
  line-height: 1.1;
  border: 3px solid var(--color-stage-line);
  border-radius: 4px;
}
.crew [aria-pressed='true'] {
  color: var(--color-ink);
  background: var(--color-paper);
  border-color: var(--ink);
}
.crew svg {
  flex: none;
  width: 42px;
}
.crew small {
  display: block;
  font: 500 16px/1.15 var(--font-label);
}
.crew em {
  position: absolute;
  bottom: 2px;
  left: 2px;
  min-width: 21px;
  padding-inline: 3px;
  font: 400 15px/20px var(--font-display);
  text-align: center;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-radius: 4px;
}
.wait {
  justify-items: start;
}

/* ---- Over the house */
.note {
  position: absolute;
  inset: 8px 8px auto;
  text-align: center;
  pointer-events: none;
  animation: note 2.6s both;
}
.note span {
  display: inline-block;
  padding: 7px 14px 8px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
}
@keyframes note {
  from {
    transform: translateY(-16px);
    opacity: 0;
  }
  8%,
  90% {
    transform: none;
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
.title,
.curtain {
  position: absolute;
  left: 50%;
  translate: -50% 0;
  width: max-content;
  max-width: calc(100% - 24px);
  padding: 12px 22px 14px;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  animation: deal 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards;
}
.title {
  top: 10px;
}
.title h2 {
  font-size: clamp(19px, 3.4cqw, 34px);
}
.curtain {
  top: 50%;
  translate: -50% -50%;
}
.curtain h2 {
  font-size: clamp(34px, 7cqw, 64px);
}
.spoils {
  display: flex;
  justify-content: center;
}
.spoils svg {
  width: clamp(48px, 9cqw, 84px);
}
@keyframes deal {
  from {
    transform: translateY(24px) rotate(-2deg);
    opacity: 0;
  }
}
.film {
  grid-template-rows: auto minmax(0, 1fr);
}
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 66px;
  padding: 4px 10px;
  background: var(--color-stage-panel);
}
.hud {
  flex: 1;
  display: grid;
  grid-template: 'face bumps' auto 'face sack' 1fr / auto 1fr;
  column-gap: 6px;
  align-items: center;
}
.hud.second {
  order: 2;
  grid-template-areas: 'bumps face' 'sack face';
  grid-template-columns: 1fr auto;
  justify-items: end;
}
.face {
  grid-area: face;
  width: clamp(54px, 6cqw, 76px);
}
.done {
  opacity: 0.45;
}
.bumps {
  grid-area: bumps;
  display: flex;
  gap: 5px;
}
.bumps i {
  width: clamp(16px, 2cqw, 22px);
  aspect-ratio: 1;
  border: 3px solid var(--color-paper);
  border-radius: 50%;
}
.bumps .on {
  background: #ff5a47;
}
.sack {
  grid-area: sack;
  display: flex;
  min-height: 30px;
}
.sack svg {
  width: clamp(28px, 3.4cqw, 36px);
}
.steps {
  order: 1;
  font: 400 clamp(22px, 3.4cqw, 38px)/1 var(--font-display);
  text-align: center;
}
.steps small {
  display: block;
  font: 600 16px/1.2 var(--font-label);
}
.chain {
  position: absolute;
  bottom: 9%;
  left: 50%;
  translate: -50% 0;
  padding: 2px 18px 6px;
  font: 400 clamp(20px, 3.6cqw, 40px)/1.2 var(--font-display);
  white-space: nowrap;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  animation: pop 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.6);
}
.chain b {
  font-size: 1.6em;
  font-weight: 400;
}
@keyframes pop {
  from {
    transform: scale(1.6) rotate(-4deg);
  }
}
.skip {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  padding-inline: 12px;
  font-weight: 700;
}
.stop {
  position: absolute;
  left: 4px;
  bottom: 4px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 26px;
}
.work .stop {
  inset: 4px 4px auto auto;
}
.veil {
  position: absolute;
  z-index: 2;
  inset: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  place-items: safe center;
  overflow-y: auto;
  padding: 12px;
  background: #10131fe0;
  --star: var(--color-sulphur);
}
.card {
  display: grid;
  justify-items: center;
  gap: 14px;
  width: min(100%, 620px);
  text-align: center;
}
.card > h2 {
  font-size: clamp(28px, 6cqmin, 54px);
  overflow-wrap: anywhere;
}
.card .row {
  justify-content: center;
}
.score {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  width: 100%;
}
.score div {
  display: grid;
  align-content: start;
  gap: 2px;
  padding: 10px;
  color: var(--color-ink);
  background: #c5cff0;
  border-radius: 4px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.score .best {
  background: var(--color-sulphur);
}
.score strong {
  font: 400 clamp(44px, 9cqmin, 84px)/1 var(--font-display);
}
.lost {
  position: absolute;
  z-index: 6;
  inset: 0 0 auto;
  padding: 10px 16px;
  color: var(--color-ink);
  background: var(--color-sulphur);
  font-weight: 700;
  text-align: center;
}

/* ---- On a wide screen it stands beside it */
@container (min-aspect-ratio: 11/10) {
  .work {
    grid-template: minmax(0, 1fr) / minmax(0, 1fr) clamp(286px, 27cqw, 400px);
  }
  .big.work {
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  }
  .work .stop {
    inset: auto auto 4px 4px;
  }
  .panel {
    gap: 12px;
    padding: 16px;
    overflow-y: auto;
  }
  .panel h2 {
    font-size: clamp(22px, 2cqw, 30px);
  }
  .shop {
    gap: 8px;
  }
  .tip {
    min-height: 118px;
  }
  .wait {
    align-content: center;
  }
}
@container (min-aspect-ratio: 11/10) and (min-width: 1000px) {
  .shop svg {
    width: 54px;
    height: 46px;
  }
}
@container (min-aspect-ratio: 11/10) and (max-height: 480px) {
  .work:not(.big) {
    grid-template-columns: minmax(0, 1fr) clamp(310px, 38cqw, 340px);
  }
  .panel {
    gap: 4px;
    padding: 8px 10px 0;
  }
  .panel h2 {
    font-size: 19px;
  }
  .purse b {
    font-size: 21px;
  }
  .shop {
    gap: 5px;
  }
  .shop button {
    padding: 0 1px 2px;
    letter-spacing: -0.02em;
    border-width: 2px;
  }
  .shop svg {
    height: 32px;
  }
  .tip {
    min-height: 82px;
    gap: 4px;
    font: 500 16px/1.2 var(--font-label);
  }
  .small {
    min-height: 38px;
  }
  .receipt {
    padding-block: 2px 3px;
  }
  .receipt ul {
    gap: 0 10px;
  }
  .receipt p,
  .plan header {
    display: none;
  }
  .crew button {
    min-height: 42px;
    padding-block: 0;
  }
  .crew svg {
    width: 34px;
  }
  .tools {
    gap: 5px;
  }
  .tools button {
    min-height: 38px;
    padding: 2px 4px;
  }
  .go {
    position: sticky;
    bottom: 8px;
    min-height: 46px;
    margin-bottom: 8px;
    font-size: 19px;
    background-color: var(--color-stage-panel);
  }
  .go:not(:disabled) {
    background-color: var(--on);
  }
}
</style>
