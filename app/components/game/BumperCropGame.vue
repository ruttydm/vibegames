<script setup lang="ts">
import QRCode from 'qrcode'
import { ANIMALS, animal } from '~/games/bumpercrop/art'
import { LEVELS } from '~/games/bumpercrop/bot'
import CropAnimal from '~/games/bumpercrop/CropAnimal.vue'
import CropPile from '~/games/bumpercrop/CropPile.vue'
import { COMPUTER, GOAL, type CropView, type Who } from '~/games/bumpercrop/engine'
import { BALL, calm, H, REACH, W, type News, type Point } from '~/games/bumpercrop/field'
import { FieldView, type Arrow } from '~/games/bumpercrop/view'

const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
/** So much out of one shot is a feast. */
const FEAST = 8
const route = useRoute()
const { playerName, known, initPlayer, setPlayerName } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { copied, invite } = useInvite()
const { active, ticket } = useNight()
const { mark } = usePlays()
const { view, you, tv, leading, problem, lost, opening, code, create, join, resume, send, serverTime } = useTable<CropView, undefined>('/crop', 'bumpercrop', ({ phase, sides, wins, shared }, you) => {
  const side = sides.findIndex(({ id }) => id === you)
  if (phase === 'final') return shared || side < 0 ? {} : { won: wins[side]! > wins[1 - side]! }
})

/** With a TV in the room the phones stay quiet. */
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
  // Tonight's guests said who they are at the door.
  if (active.value || known.value) return enter()
  asking.value = true
}

const phase = computed(() => view.value?.phase)
const paused = computed(() => view.value?.paused != null)
const names = computed(() => view.value?.people.map(({ id, name }) => ({ id, name })) ?? [])
const inks = computed(() => view.value?.people.map(({ look }) => animal(look).ink) ?? [])
const me = computed(() => view.value?.people.find(({ id }) => id === you.value))
const own = computed(() => view.value?.sides.findIndex(({ id }) => id === you.value) ?? -1)
/** Who this screen shoots for */
const hands = computed<Who[]>(() => view.value?.shared && own.value >= 0 ? [0, 1] : own.value >= 0 ? [own.value as Who] : [])
/** Everybody sees themselves start at the bottom right, like in the old days. */
const near = computed<Who>(() => own.value === 1 ? 1 : 0)
const far = computed(() => (1 - near.value) as Who)
/** Your own score is always on the left, like in the old days. When nobody here is "you", each score stands on the side of its animal. */
const sided = computed(() => own.value < 0 || !!view.value?.shared)
const playing = computed(() => phase.value === 'play' && !paused.value && !lost.value)
const nameOf = (who: Who) => {
  const { sides, shared } = view.value!
  return !shared && who === own.value ? 'You' : sides[who]!.name
}
const away = (who: Who) => view.value!.people.some(({ id, online }) => id === view.value!.sides[who]!.id && !online)

// ---- The field
const canvas = ref<HTMLCanvasElement>()
const piles = shallowRef<[readonly Point[], readonly Point[]]>([[], []])
/** Slow enough to be aimed, as far as this screen knows */
const slow = ref<[boolean, boolean]>([false, false])
const aimed = ref<[boolean, boolean]>([false, false])
const note = ref<{ text: string; n: number }>()
const lastBite = ref<Who>()
let field: FieldView | undefined, run = -1, round = -1, frame = 0, last = 0, before = [0, 0], bites = [0, 0], noting: ReturnType<typeof setTimeout> | undefined
/** Shots on their way to the server */
const sent: ({ aim: [number, number]; at: number } | undefined)[] = [undefined, undefined]

function say(text: string, long = 1500) {
  clearTimeout(noting)
  note.value = { text, n: (note.value?.n ?? 0) + 1 }
  noting = setTimeout(() => {
    note.value = undefined
  }, long)
}

watch([view, canvas], ([now, el]) => {
  if (!el) {
    field = undefined
    run = -1
    return
  }
  if (!field) {
    field = new FieldView(el, matchMedia('(prefers-reduced-motion: reduce)').matches)
    field.tell = hear
  }
  // A rematch begins on empty grass.
  if (!now?.field) field.field = undefined
  if (!now?.field || now.sides.length < 2) return
  field.looks = [now.sides[0]!.look, now.sides[1]!.look]
  field.flip = near.value === 1
  field.start = now.start
  if (now.run === run) return
  const fresh = now.round !== round || run < 0
  run = now.run
  round = now.round
  field.load(now.field, now.start, fresh)
  sent.fill(undefined)
  before = now.field.balls.map(({ pile }) => pile.length)
  bites = [0, 0]
  lastBite.value = undefined
  if (fresh) say(`Round ${now.round}`)
  if (now.first !== undefined) {
    field.bonus(now.first)
    sound('crop.launch')
  }
}, { flush: 'post' })

function sound(name: string) {
  if (loud.value) playSfx(name)
}
function hear(news: News) {
  if (news.type === 'eat') sound(`crop.bite${Math.min(7, bites[news.who]!++)}`)
  else if (news.type === 'bumper') {
    bites[news.who]!++
    sound(news.prize ? 'crop.prize' : news.big ? 'crop.bale' : 'crop.tin')
  } else if (news.type === 'wall') {
    if (news.hard > 160) sound('crop.fence')
  } else if (news.type === 'crash') sound('crop.crash')
  else if (news.type === 'cough') setTimeout(sound, 90, 'crop.cough')
  else {
    setTimeout(sound, 90, 'crop.safe')
    if (hands.value.includes(news.who as Who)) say('Your rosette kept it safe')
  }
}

/** Not set yet, and the round is still on */
const open = (who: Who) => playing.value && !view.value!.aims[who]?.set && !sent[who] && field?.field && field.field.last === undefined
const free = (who: Who) => open(who) && calm(field!.field!.balls[who])

// ---- Aiming by mouse or finger: from your animal towards where it should go. Somewhere else on the field works too.
interface Drag { who: Who; close: boolean; from: [number, number]; to: [number, number] }
const drags = new Map<number, Drag>()
function down(event: PointerEvent) {
  if (event.button || !field?.field) return
  const point = field.point(event.clientX, event.clientY), { balls } = field.field
  const far = (who: Who) => Math.hypot(balls[who].x - point[0], balls[who].y - point[1])
  const [who] = hands.value.filter(who => open(who) && ![...drags.values()].some(drag => drag.who === who)).sort((a, b) => far(a) - far(b))
  if (who === undefined) return
  event.preventDefault()
  canvas.value!.setPointerCapture(event.pointerId)
  drags.set(event.pointerId, { who, close: far(who) < BALL * 2.2, from: point, to: point })
  keyed[who].on = false
}
function move(event: PointerEvent) {
  const drag = drags.get(event.pointerId)
  if (drag && field) drag.to = field.point(event.clientX, event.clientY)
}
function up(event: PointerEvent) {
  const drag = drags.get(event.pointerId)
  if (!drag) return
  move(event)
  const aim = pointed(drag)
  drags.delete(event.pointerId)
  if (aim && free(drag.who)) shoot(drag.who, aim)
}
function pointed({ who, close, from, to }: Drag): [number, number] | undefined {
  const ball = field?.field?.balls[who]
  if (!ball) return
  const x = to[0] - (close ? ball.x : from[0]), y = to[1] - (close ? ball.y : from[1]), length = Math.hypot(x, y)
  if (length < (close ? BALL + 6 : 26)) return
  const fit = Math.min(1, REACH / length)
  return [Math.round(x * fit), Math.round(y * fit)]
}

// ---- Aiming by keyboard
const keyed = [{ on: false, turn: 0, pull: 300, held: 0 }, { on: false, turn: 0, pull: 300, held: 0 }] satisfies [object, object]
const held = new Set<string>()
const KEYS: Record<string, [who: Who, what: 'left' | 'right' | 'more' | 'less' | 'go']> = {
  // The left of the keyboard is for the animal that starts on the left.
  KeyA: [1, 'left'], KeyD: [1, 'right'], KeyW: [1, 'more'], KeyS: [1, 'less'], Space: [1, 'go'],
  ArrowLeft: [0, 'left'], ArrowRight: [0, 'right'], ArrowUp: [0, 'more'], ArrowDown: [0, 'less'], Enter: [0, 'go'], NumpadEnter: [0, 'go']
}
const whose = (code: string) => hands.value.length > 1 ? KEYS[code]![0] : hands.value[0]
/** Show the arrow, towards the middle of the field. */
function raise(who: Who) {
  const ball = field!.field!.balls[who], side = near.value === 1 ? -1 : 1
  Object.assign(keyed[who], { on: true, turn: Math.atan2((H / 2 - ball.y) * side, (W / 2 - ball.x) * side), held: 0 })
}
function keys(event: KeyboardEvent) {
  const { target } = event
  if (target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.code === 'Escape' && drags.size) drags.clear()
  else if (event.code === 'Escape' || event.code === 'KeyP') {
    if (!event.repeat && hands.value.length + +leading.value && ['ready', 'play', 'round'].includes(phase.value ?? '')) send({ pause: !paused.value })
  } else if (KEYS[event.code] && playing.value && !(target instanceof HTMLButtonElement && KEYS[event.code]![1] === 'go')) {
    const who = whose(event.code), [, what] = KEYS[event.code]!
    if (who === undefined) return
    if (what !== 'go') held.add(event.code)
    if (!event.repeat && open(who)) {
      if (!keyed[who].on) raise(who)
      else if (what === 'go' && free(who)) shoot(who, steered(who))
    }
  } else return
  event.preventDefault()
}
const lift = (event: KeyboardEvent) => void held.delete(event.code)
const letGo = () => held.clear()
function steer(dt: number) {
  for (const who of hands.value) {
    const aim = keyed[who], on = (what: string) => [...held].some(code => whose(code) === who && KEYS[code]![1] === what) ? 1 : 0
    const turn = on('right') - on('left'), pull = on('more') - on('less')
    // Slow at first, for a precise touch.
    aim.held = turn || pull ? aim.held + dt : 0
    if (!aim.on) continue
    aim.turn += turn * dt * Math.min(3.2, 0.5 + aim.held * 4)
    aim.pull = Math.min(460, Math.max(70, aim.pull + pull * dt * 320))
  }
}
function steered(who: Who): [number, number] {
  const { turn, pull } = keyed[who], side = near.value === 1 ? -1 : 1
  return [Math.round(Math.cos(turn) * pull * side), Math.round(Math.sin(turn) * pull * side)]
}

function shoot(who: Who, aim: [number, number]) {
  keyed[who].on = false
  sent[who] = { aim, at: performance.now() }
  send({ shoot: aim, who })
  if (loud.value) playSfx('crop.set')
  navigator.vibrate?.(12)
}

// ---- Every frame
const shown: ({ dx: number; dy: number } | undefined)[] = [undefined, undefined]
let told = '', telling = 0
function draw(now: number) {
  frame = requestAnimationFrame(draw)
  const dt = Math.min(0.05, (now - last) / 1000), table = view.value
  last = now
  if (!field || !table || !canvas.value) return
  steer(dt)
  if (table.field) field.advance(table.paused === null ? serverTime() : table.frozen)
  const { field: now_ } = field, arrows: Arrow[] = []
  if (!now_ || phase.value !== 'play') {
    field.draw([], [false, false])
    return look()
  }
  const glow: [boolean, boolean] = [false, false], mine: [boolean, boolean] = [false, false]
  for (const who of [0, 1] as const) {
    // A shot that never arrived: aim again.
    if (sent[who] && now - sent[who]!.at > 1500) sent[who] = undefined
    const set = table.aims[who]?.set ? table.aims[who]! : undefined, ours = hands.value.includes(who)
    if (set || sent[who]) {
      const [dx, dy] = set ? [set.dx, set.dy] : sent[who]!.aim
      arrows.push({ who, dx, dy, set: true })
      shown[who] = undefined
    } else if (ours) {
      const drag = [...drags.values()].find(drag => drag.who === who), aim = free(who) ? drag ? pointed(drag) : keyed[who].on ? steered(who) : undefined : undefined
      if (aim) arrows.push({ who, dx: aim[0], dy: aim[1], set: false })
      mine[who] = !!aim
      glow[who] = !!free(who) && !aim
      // The other one watches you think.
      if (!table.solo && now - telling > 130) {
        const text = aim ? aim.join() : ''
        if (text !== told) {
          told = text
          telling = now
          send({ aim: aim ?? null, who })
        }
      }
    } else if (table.aims[who] && calm(now_.balls[who])) {
      const aim = table.aims[who]!, at = shown[who] ??= { dx: aim.dx, dy: aim.dy }, near = Math.min(1, dt * 14)
      at.dx += (aim.dx - at.dx) * near
      at.dy += (aim.dy - at.dy) * near
      arrows.push({ who, ...at, set: false })
    } else shown[who] = undefined
  }
  field.draw(arrows, glow)
  if (mine[0] !== aimed.value[0] || mine[1] !== aimed.value[1]) aimed.value = mine
  look()
}
/** What the words around the field need to know */
function look() {
  const now = field!.field
  if (!now) {
    if (piles.value[0].length || piles.value[1].length) piles.value = [[], []]
    return
  }
  const [one, two] = now.balls
  if ([one, two].some(({ pile }, i) => pile.length !== piles.value[i]!.length || pile.at(-1) !== piles.value[i]!.at(-1))) {
    piles.value = [[...one.pile], [...two.pile]]
    if (own.value >= 0 && !view.value!.shared && now.balls[own.value as Who].pile.length - before[own.value]! >= FEAST) mark('feast')
  }
  const rest: [boolean, boolean] = [calm(one), calm(two)]
  if (rest[0] !== slow.value[0] || rest[1] !== slow.value[1]) slow.value = rest
  if (now.last !== undefined && lastBite.value === undefined) lastBite.value = now.last as Who
}
watch(playing, () => {
  drags.clear()
  held.clear()
  for (const aim of keyed) aim.on = false
})

const status = computed(() => {
  const { aims, sides, shared, level, round } = view.value!
  if (phase.value !== 'play') return ''
  if (lastBite.value !== undefined) return 'That was the last bite'
  const { first, run } = view.value!, off = first === undefined || run < 2 ? 'There they go' : `${nameOf(first)} aimed first: +1`
  const [one, two] = hands.value, rival = sides[far.value]!
  if (one === undefined) return aims[0]?.set ? `${sides[0]!.name} is ready` : aims[1]?.set ? `${sides[1]!.name} is ready` : slow.value.every(Boolean) ? 'Both are aiming' : off
  if (two !== undefined) {
    const left = [0, 1].filter(who => !aims[who]?.set)
    return left.length === 1 ? `Now ${sides[left[0]!]!.name}` : slow.value.some(Boolean) ? 'Both drag an arrow. You shoot together' : off
  }
  if (aims[one]?.set) return away(far.value) ? `${rival.name} is gone. The computer shoots for them` : rival.id === COMPUTER ? `${LEVELS[level]!.name} ${rival.name} is thinking` : `Waiting for ${rival.name}`
  if (!slow.value[one]) return off
  if (aims[far.value]?.set) return `${rival.name} is ready. Your turn`
  return aimed.value[one] ? 'Let go to shoot' : round < 2 || !shared ? `Drag from ${animal(sides[one]!.look).name} to aim` : 'Aim'
})

// ---- Before and after
const pass = computed(() => view.value && ticket(view.value.code))
watch(() => pass.value?.path, async (path) => {
  if (!path) return
  address.value = location.origin + path
  qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
})
const taken = (look: string) => view.value!.people.some(person => person.look === look && person.id !== you.value)
const winner = computed<Who>(() => view.value!.wins[0] > view.value!.wins[1] ? 0 : 1)
const won = computed(() => own.value < 0 || view.value!.shared ? undefined : winner.value === own.value)
const verdict = computed(() => {
  const { winner, shared } = view.value!
  if (winner === undefined || winner === null) return { title: 'A tie', text: 'Nobody gets the round.' }
  const title = `${nameOf(winner)} ${nameOf(winner) === 'You' ? 'win' : 'wins'} the round`, bite = lastBite.value
  return { title, text: bite === undefined ? '' : `The last bite went to ${!shared && bite === own.value ? 'you' : view.value!.sides[bite]!.name}: +1.` }
})

// ---- Sound
watch(() => loud.value && !paused.value && ['ready', 'play', 'round'].includes(phase.value ?? ''), (on) => {
  if (on) void startSong('bumpercrop')
  else stopSong()
})
watch(phase, (now) => {
  if (now === 'round') sound(won_round() ? 'crop.round' : 'crop.lost')
  if (now === 'final') sound(won.value === false ? 'game.over' : 'victory')
})
/** On a screen for two, every round is good news. */
function won_round() {
  return own.value < 0 || view.value!.shared || view.value!.winner === own.value
}
watch(() => hands.value.length === 1 && !!view.value?.aims[far.value]?.set, set => set && playing.value && sound('crop.set'))

onMounted(() => {
  initPlayer()
  name.value = playerName.value
  resume(code.value, begin)
  window.addEventListener('keydown', keys)
  window.addEventListener('keyup', lift)
  window.addEventListener('blur', letGo)
  frame = requestAnimationFrame(draw)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(noting)
  window.removeEventListener('keydown', keys)
  window.removeEventListener('keyup', lift)
  window.removeEventListener('blur', letGo)
  stopSong()
  emit('score', undefined)
})
</script>

<template>
  <div class="game" data-on="paper">
    <!-- At the door -->
    <div v-if="!view" class="door">
      <form v-if="asking" class="sheet" @submit.prevent="enter">
        <h2>{{ code ? 'Take on your friend' : 'Invite a friend' }}</h2>
        <label for="guest">What’s your name?</label>
        <input id="guest" v-model="name" class="text-field" maxlength="20" required autocomplete="nickname">
        <Button type="submit" size="lg" icon="mdi:fruit-cherries" :disabled="opening">{{ code ? `Join ${code}` : 'Open the room' }}</Button>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      </form>
      <div v-else class="sheet">
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <p v-else>Scattering the fruit…</p>
        <Button v-if="problem" @click="begin">Try again</Button>
      </div>
    </div>

    <!-- Before the game -->
    <TvLobby v-else-if="phase === 'lobby' && tv" :code="view.code" :count="view.people.length" :people="names" :inks="inks" tip="One against one. Aim on your phone, and watch it here. Alone, you play the computer.">
      <Button size="lg" icon="mdi:fruit-cherries" :disabled="!view.people.length" @click="send({ start: true })">Start the game</Button>
    </TvLobby>
    <div v-else-if="phase === 'lobby'" class="lobby">
      <div class="inner">
        <section>
          <h2>{{ view.solo ? 'Who are you?' : `Room ${pass?.code}` }}</h2>
          <div class="animals" role="group" aria-label="Your animal">
            <button v-for="one in ANIMALS" :key="one.id" :aria-pressed="me?.look === one.id" :disabled="taken(one.id)" @click="send({ look: one.id })"><CropAnimal :look="one.id" />{{ one.name }}</button>
          </div>
          <div v-if="view.solo" class="setting">
            <h3>Against</h3>
            <div class="choice" role="group" aria-label="Against whom">
              <button :aria-pressed="!view.shared" @click="send({ shared: false })">The computer</button>
              <button :aria-pressed="view.shared" @click="send({ shared: true })">Someone next to you</button>
            </div>
          </div>
          <ul v-else class="people">
            <li v-for="person in view.people" :key="person.id" :class="{ away: !person.online }">
              <CropAnimal :look="person.look" /><span><b>{{ person.name }}</b>{{ person.id === you ? ' (you)' : '' }}</span><WornBy :id="person.id" />
              <button v-if="leading && person.id !== you" :aria-label="`Remove ${person.name}`" @click="send({ remove: person.id })"><Icon name="mdi:close" /></button>
            </li>
            <li v-if="view.people.length < 2" class="empty"><Icon name="mdi:account-clock" />Your friend goes here. Until then you play the computer.</li>
          </ul>
          <div v-if="leading && !view.shared && view.people.length < 2" class="setting">
            <h3>The computer is</h3>
            <div class="choice" role="group" aria-label="How good the computer is">
              <button v-for="(level, i) in LEVELS" :key="level.name" :aria-pressed="view.level === i" @click="send({ level: i })">{{ level.name }}</button>
            </div>
            <p>{{ LEVELS[view.level]!.about }}</p>
          </div>
          <Button v-if="leading" size="lg" icon="mdi:fruit-cherries" @click="send({ start: true })">{{ view.people.length > 1 || view.shared ? 'Start the game' : 'Play the computer' }}</Button>
          <p v-else>{{ view.tv ? 'The TV or the first one in starts the game.' : `${view.people[0]?.name ?? 'The first one in'} starts the game.` }}</p>
        </section>
        <section v-if="!view.solo && !view.tv" class="ticket">
          <img v-if="qr" :src="qr" width="480" height="480" alt="QR code to join this room">
          <p class="code">{{ pass?.code }}</p>
          <Button icon="mdi:share-variant" @click="invite('Bumper Crop', address)">{{ copied ? 'Copied' : 'Send the link' }}</Button>
        </section>
        <section class="how">
          <h2>How to play</h2>
          <ol>
            <li><b>Drag from your animal</b> to where it should go, and let go. A longer arrow shoots harder.</li>
            <li><b>You both shoot at the same moment.</b> Whoever aims first gets a point.</li>
            <li><b>Eat fruit, bump into purple rosettes.</b> Each is a point, and so is the last bite.</li>
            <li><b>Bump into each other</b> and you both lose your top point. A rosette on top keeps it safe.</li>
            <li><b>No fruit left?</b> The fullest belly wins the round. First to {{ GOAL }} rounds wins.</li>
          </ol>
          <p v-if="view.shared">One mouse or touchscreen is enough: each of you drags from your own animal. Or use the keys: A, D, W, S and the space bar for the animal on the left, the arrow keys and Enter for the one on the right.</p>
          <p v-else class="keys">Keyboard: arrow keys to aim, Enter to shoot.</p>
        </section>
      </div>
    </div>

    <!-- The game -->
    <div v-else class="table" :class="{ big: tv, sided }">
      <div v-for="who in [far, near]" :key="who" class="side" :class="[who === near ? 'near' : 'far', { ready: phase === 'play' && view.aims[who]?.set, away: away(who) }]">
        <b class="count" :aria-label="`${nameOf(who)}: ${piles[who].length} points`">{{ piles[who].length }}</b>
        <CropPile :pile="piles[who]" />
        <CropAnimal :look="view.sides[who]!.look" class="face" />
        <p class="name"><span>{{ nameOf(who) }}</span><WornBy v-if="view.sides[who]!.id >= 0" :id="view.sides[who]!.id" /></p>
        <span class="lights" role="img" :aria-label="`${view.wins[who]} of ${GOAL} rounds won`"><i v-for="i in GOAL" :key="i" :class="{ on: i <= view.wins[who] }" /></span>
      </div>
      <div class="field">
        <canvas ref="canvas" :class="{ live: hands.length }" role="img" aria-label="The field, with fruit, bales, rosettes and the two animals" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="drags.delete($event.pointerId)" />
        <p v-if="note && phase === 'play'" :key="note.n" class="note" role="status"><span>{{ note.text }}</span></p>
        <div v-if="phase === 'round'" class="banner" role="status">
          <CropAnimal v-if="view.winner != null" :look="view.sides[view.winner]!.look" />
          <h2>{{ verdict.title }}</h2>
          <p><b>{{ Math.max(piles[0].length, piles[1].length) }} to {{ Math.min(piles[0].length, piles[1].length) }}.</b> {{ verdict.text }}</p>
        </div>
        <div v-else-if="phase === 'ready'" class="banner meet">
          <template v-for="(who, i) in sided ? [far, near] : [near, far]" :key="who">
            <h2 v-if="i">against</h2>
            <div><CropAnimal :look="view.sides[who]!.look" /><b>{{ nameOf(who) }}</b></div>
          </template>
          <p>First to {{ GOAL }} rounds</p>
        </div>
      </div>
      <div class="foot">
        <p class="status" role="status">{{ status }}</p>
        <button v-if="(leading || hands.length) && phase !== 'final'" class="stop" aria-label="Pause" @click="send({ pause: true })"><Icon name="mdi:pause" /></button>
      </div>

      <div v-if="phase === 'final'" class="veil">
        <div class="card">
          <CropAnimal :look="view.sides[winner]!.look" class="champion" />
          <h2>{{ nameOf(winner) }} {{ won ? 'win' : 'wins' }} {{ view.wins[winner] }} to {{ view.wins[1 - winner] }}</h2>
          <PlayHaul center />
          <div class="row">
            <Button size="lg" icon="mdi:replay" @click="send({ again: true })">Rematch</Button>
            <NightNext big />
            <Button v-if="leading" variant="line" @click="send({ lobby: true })">Change animals</Button>
            <Button v-if="!tv" variant="line" @click="emit('exit')">Leave</Button>
          </div>
          <RateGame center />
        </div>
      </div>
    </div>

    <PlayCard v-if="paused" title="Paused">
      <p>{{ leading || hands.length ? 'The fruit stays where it is.' : 'One of the players paused the game.' }}</p>
      <template v-if="leading || hands.length" #actions><Button icon="mdi:play" @click="send({ pause: false })">Go on</Button></template>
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
  background: #2b62c9;
  --ground: #2b62c9;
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
  font-size: clamp(32px, 9cqw, 48px);
}
.problem {
  padding: 12px 16px;
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.away {
  opacity: 0.55;
}

/* ---- Before the game */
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
.animals {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  width: 100%;
}
.animals button {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 8px 4px 6px;
  font-weight: 700;
  border: 2px solid transparent;
  border-radius: 4px;
}
.animals svg {
  width: min(100%, 84px);
}
.animals button:hover:not(:disabled) {
  border-color: var(--color-paper);
}
.animals [aria-pressed='true'] {
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.animals :disabled {
  opacity: 0.35;
}
.setting {
  display: grid;
  gap: 8px;
  width: 100%;
}
.choice {
  display: flex;
  gap: 8px;
  width: 100%;
}
.choice button {
  flex: 1;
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
.setting p {
  min-height: 1.4em;
}
.setting p::first-letter {
  text-transform: uppercase;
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
  padding-inline: 10px;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 4px;
  overflow-wrap: anywhere;
}
.people svg {
  flex: none;
  width: 42px;
  height: 42px;
}
.people .empty {
  color: inherit;
  background: none;
  border: 2px dashed;
  line-height: 1.25;
}
.people .empty .iconify {
  width: 28px;
}
.people button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-left: auto;
}
.people button svg {
  width: 22px;
}
.how ol {
  display: grid;
  gap: 12px;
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

/* ---- The game: on a phone the piles lie above and under the field */
.table {
  --board: min(100cqw - 12px, (100cqh - 190px) * 1.0309);
  display: grid;
  grid-template: 'far' 62px 'field' auto 'near' 62px 'foot' 48px / var(--board);
  place-content: center;
  height: 100%;
  background: var(--color-stage);
  color: var(--color-stage-text);
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.field {
  grid-area: field;
  position: relative;
  container-type: inline-size;
}
canvas {
  display: block;
  width: 100%;
  aspect-ratio: 668 / 648;
  touch-action: none;
}
.live {
  cursor: crosshair;
}
.near {
  grid-area: near;
}
.far {
  grid-area: far;
}
.side {
  display: grid;
  grid-template: 'face name lights count' 22px 'face pile pile count' 32px / 50px minmax(0, 1fr) auto auto;
  align-content: center;
  align-items: center;
  column-gap: 8px;
}
.side :deep(.pile) {
  grid-area: pile;
  height: 32px;
}
.ready :deep(.pile) {
  border-color: var(--color-sulphur);
}
.face {
  grid-area: face;
  width: 52px;
  height: 52px;
}
.count {
  grid-area: count;
  min-width: 1.4em;
  text-align: center;
  font: 400 32px/1 var(--font-display);
  font-variant-numeric: tabular-nums;
}
.name {
  grid-area: name;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-weight: 700;
}
.name span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lights {
  grid-area: lights;
  display: flex;
  gap: 5px;
}
.lights i {
  width: 14px;
  height: 14px;
  border: 2px solid var(--color-sulphur);
  border-radius: 50%;
}
.lights .on {
  background: var(--color-sulphur);
}
.foot {
  grid-area: foot;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.status {
  flex: 1;
  padding-left: 4px;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
}
.stop {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 26px;
}
.note {
  position: absolute;
  inset: 20% 0 auto;
  text-align: center;
  pointer-events: none;
  animation: note 1.5s both;
}
.note span {
  display: inline-block;
  padding: 0.25em 0.7em 0.35em;
  font: 400 clamp(20px, 5.2cqw, 40px)/1.15 var(--font-display);
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
}
@keyframes note {
  from {
    transform: scale(0.4);
    opacity: 0;
  }
  12%,
  85% {
    transform: none;
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
.banner {
  position: absolute;
  inset: 50% 5% auto;
  translate: 0 -50%;
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 18px 16px;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-paper);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  animation: deal 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards;
}
.banner svg {
  width: clamp(72px, 19cqw, 128px);
}
.banner h2 {
  font-size: clamp(23px, 6.4cqw, 46px);
  overflow-wrap: anywhere;
}
.meet {
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
}
.meet h2 {
  font-size: clamp(18px, 4cqw, 30px);
}
.meet div {
  display: grid;
  justify-items: center;
  width: 100%;
  overflow-wrap: anywhere;
  font-size: clamp(17px, 3.6cqw, 26px);
}
.meet p {
  grid-column: 1 / -1;
}
@keyframes deal {
  from {
    transform: translateY(30px) rotate(-2deg);
    opacity: 0;
  }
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
  background: #10131fd9;
  --star: var(--color-sulphur);
}
.card {
  display: grid;
  justify-items: center;
  gap: 12px;
  width: min(100%, 560px);
  text-align: center;
  user-select: text;
}
.card h2 {
  font-size: clamp(28px, 6cqmin, 56px);
  overflow-wrap: anywhere;
}
.champion {
  width: clamp(84px, 20cqh, 170px);
  animation: bounce 0.7s ease-in-out 3 alternate;
}
@keyframes bounce {
  from {
    transform: rotate(-9deg);
  }
  to {
    transform: rotate(9deg) scale(1.06);
  }
}
.row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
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

/* ---- On a wide screen they stand left and right of it, like they used to */
@container (min-aspect-ratio: 11/10) {
  .table {
    --side: clamp(62px, 9cqw, 130px);
    --board: min(100cqw - 2 * var(--side) - 44px, (100cqh - 64px) * 1.0309);
    grid-template: 'near field far' auto '. foot .' 44px / var(--side) var(--board) var(--side);
    column-gap: 14px;
  }
  .sided {
    grid-template-areas: 'far field near' '. foot .';
  }
  .side {
    grid-template: 'count' auto 'pile' minmax(0, 1fr) 'face' auto 'name' auto 'lights' auto / minmax(0, 1fr);
    align-content: stretch;
    justify-items: center;
    gap: 6px;
    height: calc(var(--board) / 1.0309);
  }
  .side :deep(.pile) {
    width: 46px;
    height: 100%;
    flex-direction: column;
    align-items: center;
    padding: 8px 3px;
    border-radius: 23px;
  }
  .side :deep(.pile span) {
    width: 32px;
    height: 21px;
  }
  .side :deep(.pile span:first-child) {
    margin: auto 0 0;
  }
  .side :deep(.pile svg) {
    width: 32px;
    height: 32px;
    margin: -5px 0;
  }
  .count {
    font-size: clamp(30px, 4cqw, 54px);
  }
  .face {
    width: min(100%, 92px);
    height: auto;
  }
  .name {
    justify-content: center;
    width: 100%;
  }
  .status {
    padding-left: 52px;
    text-align: center;
  }
}
@container (min-aspect-ratio: 11/10) and (max-height: 480px) {
  .table {
    --side: 78px;
    --board: calc((100cqh - 12px) * 1.0309);
    grid-template: 'near field far' auto / var(--side) var(--board) var(--side);
  }
  .sided {
    grid-template-areas: 'far field near';
  }
  .foot {
    position: absolute;
    right: 8px;
    bottom: 8px;
    width: calc((100cqw - var(--board)) / 2 - 100px);
  }
  .face {
    width: 54px;
  }
  .count {
    font-size: 28px;
  }
  .status {
    padding-left: 0;
    font-size: 16px;
  }
}
/* ---- For whoever looks from the couch */
.big .status {
  font-size: clamp(20px, 2.8cqh, 40px);
}
@container (min-aspect-ratio: 11/10) and (min-height: 640px) {
  .big {
    --side: clamp(110px, 13cqw, 300px);
  }
  .big .side :deep(.pile) {
    width: clamp(50px, 7.5cqh, 100px);
    border-radius: 50px;
  }
  .big .side :deep(.pile span) {
    width: clamp(34px, 5cqh, 68px);
    height: clamp(22px, 3.2cqh, 44px);
  }
  .big .side :deep(.pile svg) {
    width: 100%;
    height: clamp(34px, 5cqh, 68px);
  }
  .big .face {
    width: min(100%, 16cqh);
  }
  .big .count {
    font-size: clamp(40px, 7cqh, 90px);
  }
  .big .name {
    font-size: clamp(20px, 2.8cqh, 40px);
  }
  .big .lights i {
    width: clamp(16px, 2.2cqh, 30px);
    height: clamp(16px, 2.2cqh, 30px);
  }
}
</style>
