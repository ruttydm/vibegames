<script setup lang="ts">
import { rollCall, type RoundStart } from '~/games/battle'
import { Ahead } from '~/games/heavystarch/ahead'
import { Announcer, prompt, type Prompt } from '~/games/heavystarch/announcer'
import { CHAPTERS, HeavyStarch, type Setup } from '~/games/heavystarch/engine'
import { coolForge } from '~/games/heavystarch/forge'
import { Inside } from '~/games/heavystarch/inside'
import { Outside } from '~/games/heavystarch/outside'
import { DOWN, JUMP, LEFT, PAUSE, RATE, RIGHT, THROW, UP, USE } from '~/games/heavystarch/plan'
import { silence } from '~/games/heavystarch/audio'
import { coolRig } from '~/games/heavystarch/rig'
import { BROTHERS, INKS } from '~/games/heavystarch/room'
import { AWARDS, PART_WORDS, RESULTS } from '~/games/heavystarch/script'
import StarchHands from '~/games/heavystarch/StarchHands.vue'
import StarchReady from '~/games/heavystarch/StarchReady.vue'
import StarchWorld from '~/games/heavystarch/StarchWorld.vue'

const emit = defineEmits<{ exit: [] }>()
const { playerName, initPlayer } = usePlayer()
const { playSfx, startSong, stopSong } = useAudio()
const { roomy } = useBigScreen()

const phase = ref<'setup' | 'count' | 'play' | 'over'>('setup')
const setup = reactive<Setup>({ bots: 1, skill: 1, chapter: 0 })
let mine: Setup | undefined
const house = ref<HTMLCanvasElement>(), land = ref<HTMLCanvasElement>()
const team = ref(0)
const paused = ref(false)
const warming = ref(true)
/** Without a TV the shared picture sits in a corner; Tab makes it big. */
const enlarged = ref(false)
/** With a TV the laptop can show the same picture in that corner. It does so in practice, and after that when you ask for it. */
const peek = ref(true)
const staged = ref(false)
const touch = ref(false)
const calm = ref(false)
const badge = shallowRef<Prompt>()
const at = ref<readonly [number, number]>([.5, .5])
const spots = ref<(readonly [number, number])[]>([])
const lost = ref(false)
const result = shallowRef<{ title: string; text: string; parts: string[]; awards: { name: string; who: string; what: string }[] }>()

let game: HeavyStarch | undefined, ahead = new Ahead(0), inside: Inside | undefined, outside: Outside | undefined, voice: Announcer | undefined
let frame = 0, last = 0, due = 0, odd = 0, beatHeart = 0, opened = 0, read = 0, built = 0, smooth = 0, fought = false
let queue: number[] = []
const held = new Set<string>(), pads = new Set<number>()
let sent = 0
/** Presses that walk the workbench to the part you touched */
let nudges: number[] = []

const { tv, room, open, hosting, left, online, waiting, away, behind, relieved, trouble, problem, opening, enter, create, createWithTv, joinPublic, giveUp, alone, ready, done, order, advance, part, start: startRoom, settle } = useBattle<Setup, number>('heavystarch', {
  begin,
  play({ orders, hands }) {
    if (!game) return
    for (const [who, computer] of hands ?? []) game.hand(who, computer)
    for (const [who, value] of orders) {
      if (who === team.value && !tv) ahead.took(value)
      game.press(who, value % 256)
    }
    step()
  },
  played: () => game?.tick,
  stop: toSetup,
  changed(now, joined) {
    if (joined) playSfx('ui.click')
    mine ??= { ...setup }
    Object.assign(setup, now.setup)
  }
})
const people = computed(() => room.value?.people.length ?? 1)
/** A TV shows the world and has the sound. */
const shared = computed(() => online.value && !tv && (room.value?.screens ?? 0) > 0)
const above = computed(() => shared.value ? peek.value && !staged.value ? 'corner' as const : 'tv' as const : enlarged.value || staged.value ? 'full' as const : 'corner' as const)
const words = shallowRef<Announcer['words']>()

onMounted(() => {
  initPlayer()
  calm.value = matchMedia('(prefers-reduced-motion: reduce)').matches
  touch.value = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-hover: hover)').matches
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', drop)
  document.addEventListener('visibilitychange', hidden)
  enter(() => ({ ...setup }))
})
onBeforeUnmount(() => {
  halt()
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('keyup', keyup)
  window.removeEventListener('blur', drop)
  document.removeEventListener('visibilitychange', hidden)
})
watch(setup, (next) => {
  const now = room.value?.setup
  if (now && hosting.value && JSON.stringify(now) !== JSON.stringify(next)) settle({ ...next })
})
// The touch buttons go away during a scene, also from under your thumb.
watch(() => !!(words.value?.skips || words.value?.bench), (gone) => {
  if (!gone || !pads.size) return
  pads.clear()
  press()
})
// A TV that joins takes the picture, the music and the voices; a TV that leaves gives them back.
watch(shared, (now) => {
  voice?.again()
  const next = game
  if (now || !next) return
  voice?.prepare(next.scene)
  if (!outside) openWorld(next).catch(error => fail(next, error))
})

function start() {
  if (room.value) {
    // Nobody else yet? Then the computer is your brother.
    if (people.value < 2 && !setup.bots) {
      setup.bots = 1
      settle({ ...setup })
    }
    return startRoom()
  }
  alone({ seed: Math.floor(Math.random() * 2 ** 31), names: rollCall([playerName.value], 1, BROTHERS.slice(1)), people: 1, setup: { ...setup, bots: 1 }, team: 0, key: '' })
}

function begin(round: RoundStart<Setup>, returning = false) {
  halt()
  const next = game = new HeavyStarch(round.seed, Math.min(2, round.people), round.setup)
  team.value = Math.min(1, round.team)
  ahead = new Ahead(team.value)
  voice = new Announcer({
    world: () => !shared.value, hands: () => !tv, me: () => team.value, sfx: playSfx,
    song: id => id ? void startSong(id) : stopSong(),
    speak: (who, mood, seconds) => {
      outside?.speak(who, seconds)
      if (who === 'kip' || who === 'russet') outside?.feel(who === 'kip' ? 0 : 1, mood, seconds + 1)
    }
  })
  words.value = voice.words
  result.value = undefined
  paused.value = enlarged.value = fought = false
  staged.value = peek.value = true
  warming.value = true
  trouble.value = ''
  sent = due = built = smooth = 0
  if (!shared.value) voice.prepare(next.scene)
  queue = []
  phase.value = returning ? 'play' : 'count'
  void nextTick(async () => {
    try {
      await Promise.all(['400 60px "Dela Gothic One"', '700 60px "Sofia Sans Condensed"'].map(font => document.fonts.load(font, 'Boom')))
      if (game !== next) return
      if (!tv) await openHouse(next)
      if (game !== next) return
      // With a TV this laptop can do without.
      await openWorld(next).catch((error) => {
        if (!shared.value) throw error
      })
      if (game !== next) return
      built = performance.now()
      // No frames come while the tab is hidden, and nobody should wait for those.
      if (document.hidden) lit()
    } catch (error) {
      fail(next, error)
    }
  })
  last = performance.now()
  frame = requestAnimationFrame(loop)
  // Time to read which picture is where
  read = last + 4500
}
function fail(next: HeavyStarch, error: unknown) {
  console.error(error)
  if (game === next) giveUp('This browser can’t draw the game. Try a recent Chrome, Edge or Safari.')
}
async function openHouse(next: HeavyStarch) {
  const it = await Inside.open(house.value!, team.value, { calm: calm.value })
  if (game !== next) return it.dispose()
  inside = it
  it.step(next)
}
async function openWorld(next: HeavyStarch) {
  const mark = ++opened
  const it = await Outside.open(land.value!, { tv, calm: calm.value, lean: shared.value })
  if (game !== next || mark !== opened) return it.dispose()
  outside = it
}
function halt() {
  game = undefined
  cancelAnimationFrame(frame)
  silence()
  stopSong()
  held.clear()
  pads.clear()
  nudges = []
  const open = inside || outside
  inside?.dispose()
  outside?.dispose()
  inside = outside = undefined
  if (open) {
    coolForge()
    coolRig()
  }
}

/** This screen has its picture, and the first frames that build the last shaders are behind it. */
function lit() {
  warming.value = false
  if (online.value) ready()
}
/** The engine plays one tick, and everybody hears what happened. */
function step() {
  if (!game) return
  game.play()
  ahead.played()
  inside?.step(game)
  // One press at a time, or two of them in one tick would count as one.
  if (game.phase !== 'pick') nudges = []
  else if (nudges.length && game.tick % 4 === 0) tap(nudges.shift()!)
  const news = game.news.splice(0)
  if (behind.value) return
  for (const n of news) {
    inside?.tell(n, game)
    outside?.tell(n, game)
    voice?.tell(n, game)
  }
  if (!fought && !['scene', 'lesson'].includes(game.phase)) {
    if (shared.value && !tv && peek.value) {
      peek.value = false
      voice?.note(touch.value ? 'From here on, watch the TV.' : 'From here on, watch the TV. Tab shows the outside here too.', 6)
    }
    fought = true
  }
}
function loop(now: number) {
  if (!game) return
  frame = requestAnimationFrame(loop)
  const ms = Math.min(250, now - last)
  last = now
  let between = 0
  if (warming.value && built) {
    smooth = ms < 90 ? smooth + 1 : 0
    if (smooth > 12 || now - built > 12000) lit()
  }
  // Everybody starts together: the server holds the first tick until each screen has its picture.
  if (phase.value === 'count' && now > read && !(online.value ? waiting.value : warming.value)) {
    playSfx('countdown.go')
    phase.value = 'play'
  }
  if (phase.value === 'play') {
    if (online.value) {
      // Say it again now and then, in case an order got lost.
      if (!tv && now - beatHeart > 1000) press(true)
      advance(now, ms / 1000 * RATE)
      between = part()
    } else {
      for (due = Math.min(6, due + ms / 1000 * RATE); due >= 1; due--) {
        for (const value of queue.splice(0)) {
          ahead.took(value)
          game.press(0, value % 256)
        }
        step()
      }
      between = due
    }
    if (!game) return
    press()
    voice!.frame(game, now)
    if (paused.value !== game.paused) paused.value = game.paused
    if (game.over()) decide()
  }
  // Stories and the workbench fill the screen when there is no TV.
  const show = phase.value === 'count' || ['scene', 'pick', 'ko', 'over'].includes(game.phase)
  if (staged.value !== show) {
    staged.value = show
    if (show) enlarged.value = false
  }
  const full = tv || above.value === 'full'
  if (outside && (above.value !== 'tv' || phase.value === 'count')) {
    // The small picture takes turns with the big one.
    odd += ms
    if (full || phase.value === 'count' || ++small % 2 === 0) {
      outside.draw(odd, game, between, full ? 1 : 2)
      odd = 0
      spots.value = [outside.over(0, game.giant), outside.over(1, game.giant)]
    }
  }
  if (inside && (!full || phase.value === 'count')) {
    const body = ahead.body(game, ms)
    inside.draw(ms, game, { me: body, part: between, beside: above.value === 'corner' })
    const next = prompt(game, team.value, body)
    if (next || badge.value) badge.value = next
    if (next) at.value = inside.spot(body.x, body.y + 3)
    lost.value = game.pilots[team.value]!.stuck > 240
  }
}
let small = 0

function decide() {
  if (!game || phase.value === 'over') return
  phase.value = 'over'
  const me = team.value, { pilots, machines, wins } = game
  const own = wins[me]!, his = wins[1 - me]!
  done({ won: own === his ? undefined : own > his })
  playSfx('heavystarch.won')
  const awards = AWARDS.flatMap(([key, name, what]) => {
    const [a, b] = [pilots[0].stats[key], pilots[1].stats[key]], best = a >= b ? 0 : 1, most = Math.max(a, b)
    return most > 1 && a !== b ? [{ name, who: BROTHERS[best]!, what: `${most} ${what}` }] : []
  }).slice(0, 4)
  result.value = {
    title: RESULTS.title,
    text: tv || own === his ? RESULTS.end : own > his ? RESULTS.won[me]! : RESULTS.lost[me]!,
    parts: machines.flatMap(m => m.parts.map(p => PART_WORDS[p].name)), awards
  }
}
function toSetup() {
  halt()
  if (mine && !room.value) {
    Object.assign(setup, mine)
    mine = undefined
  }
  phase.value = 'setup'
}

// ------------------------------------------------------------ keys
const KEYS: Record<string, number> = { ArrowLeft: LEFT, KeyA: LEFT, ArrowRight: RIGHT, KeyD: RIGHT, ArrowUp: UP, KeyW: UP, ArrowDown: DOWN, KeyS: DOWN, KeyE: USE, Enter: USE, Space: JUMP, KeyF: THROW }
function mask() {
  let keys = 0
  for (const code of held) keys |= KEYS[code]!
  for (const bit of pads) keys |= bit
  // Blue sees his half mirrored: his hull is on the right. The workbench is the same for both.
  const turned = team.value === 1 && game?.phase !== 'pick'
  return turned && !!(keys & LEFT) !== !!(keys & RIGHT) ? keys ^ (LEFT | RIGHT) : keys
}
function send(keys: number) {
  sent = keys
  beatHeart = performance.now()
  const value = ahead.press(keys)
  if (online.value) order(value, true)
  else queue.push(value)
}
/** Your keys go out as soon as they change. */
function press(again = false) {
  if (tv || !game || phase.value !== 'play' || away.value) return
  const keys = mask()
  if (again || keys !== sent) send(keys)
}
/** One short press of a key that nobody holds */
function tap(bit: number) {
  if (tv || !game || phase.value !== 'play') return
  send(mask() | bit)
  send(mask())
}
function keydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || phase.value !== 'play' || tv) return
  const { code } = event
  if (code === 'KeyP' || code === 'Escape') {
    if (!event.repeat) tap(PAUSE)
    return
  }
  if (paused.value) return
  if (code === 'Tab') {
    event.preventDefault()
    if (!event.repeat && !staged.value) resize()
    return
  }
  if (!KEYS[code]) return
  event.preventDefault()
  if (event.repeat) return
  held.add(code)
  press()
}
/** With a TV the small picture comes and goes; without one it grows. */
function resize() {
  if (shared.value) peek.value = !peek.value
  else enlarged.value = !enlarged.value
}
function keyup({ code }: KeyboardEvent) {
  if (held.delete(code)) press()
}
function drop() {
  held.clear()
  pads.clear()
  press()
}
function finger(bit: number, on: boolean) {
  if (on) pads.add(bit)
  else pads.delete(bit)
  press()
}
function point(i: number) {
  if (!game || nudges.length) return
  const gap = i - game.point
  if (!gap) return tap(USE)
  nudges = Array.from({ length: Math.abs(gap) }, () => gap > 0 ? RIGHT : LEFT)
}
function hidden() {
  if (document.hidden) {
    drop()
    if (!online.value && game && !game.paused) tap(PAUSE)
    // No more frames from here on, so the pause itself only comes when you are back.
    if (!online.value) {
      stopSong()
      voice?.again()
    }
  } else last = performance.now()
  if (document.hidden && built && warming.value) lit()
}
// Scripts that play the game for a check look in here.
if (import.meta.dev) Object.assign(window, { starch: { get game() { return game }, get ahead() { return ahead }, get views() { return { inside, outside } }, get code() { return room.value?.code } } })
</script>

<template>
  <TvLobby v-if="tv && phase === 'setup'" :code="room?.code" :problem="problem" :people="room?.people" :count="room?.people.length ?? 0" :inks="INKS" tip="Two players, two laptops. The TV shows the fight, your laptop shows your machine from the inside.">
    <Button v-if="room?.people.length === 2" icon="mdi:play" :disabled="room.running" @click="start">Start on TV</Button>
  </TvLobby>
  <div v-else-if="phase === 'setup'" class="setup" data-on="paper">
    <div class="den">
      <section aria-label="Game settings">
        <h2 v-if="away">Getting you back into your machine…</h2>
        <BattleLobby v-else-if="room" :room="room" slug="heavystarch" title="Heavy Starch" :left="left" :inks="INKS" rule="" />
        <template v-else>
          <h2>Two brothers, one walker</h2>
          <p class="tip">Your laptop shows your half of the walker from the inside. The TV shows both halves fighting. Look up to decide, look down to do it.</p>
        </template>
        <template v-if="!away">
          <fieldset :disabled="!hosting">
            <legend>Start at</legend>
            <div class="chapters">
              <label v-for="(name, i) in CHAPTERS" :key="name"><input v-model.number="setup.chapter" type="radio" name="chapter" :value="i"><span><b>{{ i || 'All' }}</b>{{ name }}</span></label>
            </div>
          </fieldset>
          <fieldset v-if="people < 2" :disabled="!hosting">
            <legend>Computer brother</legend>
            <div class="chips">
              <label v-for="(name, i) in ['Easy', 'Fair', 'Hard']" :key="name"><input v-model.number="setup.skill" type="radio" name="skill" :value="i"><span>{{ name }}</span></label>
            </div>
          </fieldset>
          <div class="go">
            <Button v-if="hosting" size="lg" icon="mdi:play" :disabled="room?.running" @click="start">{{ people > 1 ? 'Start' : 'Play with the computer' }}</Button>
            <Button v-if="!room" variant="line" icon="mdi:account-multiple-plus" :disabled="opening" @click="create({ ...setup, bots: 0 })">{{ opening ? 'Opening room…' : 'Open a room for two' }}</Button>
            <Button v-if="!room && roomy" variant="line" icon="mdi:television" :disabled="opening" @click="createWithTv({ ...setup, bots: 0 })">Two laptops and a TV</Button>
          </div>
          <p v-if="room?.running" role="status">They are playing now. You’re in the next game.</p>
          <p v-else-if="room && !hosting" role="status">The host starts the game.</p>
        </template>
        <p v-if="problem || trouble" class="problem" role="alert">{{ problem || trouble }}</p>
      </section>
      <section class="how" aria-label="How to play">
        <img src="/games/heavystarch/thumbnail.svg" alt="">
        <h3>Your keys</h3>
        <dl>
          <div><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Walk, climb, aim. Arrow keys work too</dd></div>
          <div><dt><kbd>E</kbd></dt><dd>Pick up and put down. Hold it for levers, the cannon and repairs</dd></div>
          <div><dt><kbd>Space</kbd></dt><dd>Jump. On the jump pad the whole machine jumps</dd></div>
          <div><dt><kbd>F</kbd></dt><dd>Throw</dd></div>
          <div><dt><kbd>Tab</kbd></dt><dd>Show the outside here. Without a TV: make it big</dd></div>
        </dl>
        <p class="tip">About 20 minutes. On a phone you get buttons on the screen; a laptop works better.</p>
      </section>
    </div>
  </div>

  <div v-else class="match" :class="{ blue: team, far: tv }">
    <canvas v-show="!tv" ref="house" :class="{ away: above === 'full' }" role="img" :aria-label="`The inside of ${BROTHERS[team]}’s machine`" />
    <div v-show="above !== 'tv' || tv || phase === 'count'" class="land" :class="{ corner: !tv && above !== 'full', look: !tv && above === 'corner' && words?.look }">
      <canvas ref="land" role="img" aria-label="The two machines outside" />
      <StarchWorld v-if="words && phase !== 'over'" :words="words" :big="tv || above === 'full'" :spots="spots" :still="calm" />
      <button v-if="!tv && !staged" type="button" class="size" :aria-label="shared ? 'Hide the picture' : enlarged ? 'Make the picture small' : 'Make the picture big'" @click="resize"><Icon :name="shared ? 'mdi:close' : enlarged ? 'mdi:arrow-collapse' : 'mdi:arrow-expand'" /></button>
    </div>
    <button v-if="!tv && shared && !peek && !staged && phase === 'play'" type="button" class="outside" @click="resize"><Icon name="mdi:picture-in-picture-top-right" /> Outside</button>
    <StarchHands v-if="!tv && words && phase === 'play'" :words="words" :me="team" :prompt="badge" :at="at" :lost="lost" :above="above" :still="calm" :touch="touch" @hold="finger" @point="point" @swap="tap(JUMP)" />
    <BattleNotes v-if="!tv && phase === 'play'" :away="away" :behind="behind" :relieved="relieved" :lost="false" :open="false" gone="" yours="The computer ran your machine while you were away. It’s yours again." />
    <p v-if="warming && phase === 'play'" class="warming" role="status">Lighting the boiler…</p>
    <StarchReady v-if="phase === 'count'" :tv="tv" :shared="shared" :me="team" :loading="warming" :still="calm" />
    <PlayCard v-if="paused && phase === 'play'" title="Paused">
      <p v-if="tv">Any laptop can go on.</p>
      <template v-if="!tv" #actions>
        <Button icon="mdi:play" @click="tap(PAUSE)">Keep going</Button>
        <Button v-if="!online" variant="line" @click="toSetup">Back to the start</Button>
      </template>
    </PlayCard>
    <PlayCard v-if="phase === 'over' && result" over :title="result.title">
      <p v-if="!tv">{{ result.text }}</p>
      <ul v-if="result.awards.length" class="awards">
        <li v-for="award in result.awards" :key="award.name"><b>{{ award.name }}</b><span>{{ award.who }}, {{ award.what }}</span></li>
      </ul>
      <template #actions>
        <Button v-if="hosting || tv" icon="mdi:replay" @click="start">Play again</Button>
        <Button v-if="open" @click="joinPublic">Next battle</Button>
        <Button variant="line" @click="toSetup">{{ room ? 'Back to the room' : 'Pick a chapter' }}</Button>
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
  grid-template-columns: minmax(320px, 460px) 1fr;
  gap: 32px clamp(28px, 5vw, 80px);
  max-width: 1160px;
  margin-inline: auto;
  padding: clamp(18px, 3vw, 40px) max(16px, env(safe-area-inset-right)) 40px max(16px, env(safe-area-inset-left));
}
h2 {
  font-size: clamp(28px, 3vw, 42px);
}
h3 {
  margin: 20px 0 6px;
  font-size: 22px;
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
.chips,
.chapters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chapters {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
label {
  position: relative;
}
input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
label span {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding-inline: 14px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
}
label b {
  color: var(--color-stage-dim);
  font: 400 17px/1 var(--font-display);
}
input:checked + span {
  border-color: var(--color-sulphur);
  color: var(--color-sulphur);
}
input:focus-visible + span {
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
.how img {
  width: 100%;
  border-radius: 4px;
}
dl div {
  display: grid;
  grid-template-columns: 170px 1fr;
  gap: 12px;
  align-items: center;
  padding-block: 7px;
  border-top: 1px solid var(--color-stage-line);
}
dt {
  display: flex;
  gap: 4px;
}
kbd {
  display: inline-grid;
  place-items: center;
  min-width: 32px;
  height: 32px;
  padding-inline: 8px;
  background: var(--color-stage-text);
  color: var(--color-stage);
  border-radius: 4px;
  font: 400 16px/1 var(--font-display);
}
.match {
  --corner-wide: clamp(240px, 28vw, 620px);
  --corner-high: calc(var(--corner-wide) * 9 / 16);
  position: relative;
  height: 100%;
  overflow: hidden;
  background: #17110c;
  user-select: none;
}
/* Out of sight, but it keeps its size: a picture of nothing by nothing can't be drawn. */
.away {
  visibility: hidden;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.land {
  position: absolute;
  inset: 0;
}
.corner {
  inset: 12px auto auto 12px;
  width: var(--corner-wide);
  height: var(--corner-high);
  outline: 4px solid #17110c;
  border-radius: 4px;
  overflow: hidden;
  z-index: 2;
}
.blue .corner {
  inset: 12px 12px auto auto;
}
.corner.look {
  outline: 8px solid var(--color-sulphur);
}
.size {
  position: absolute;
  right: 6px;
  bottom: 6px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  background: #17110cc8;
  color: #fff3da;
  border-radius: 4px;
  font-size: 24px;
}
.warming {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  z-index: 3;
  padding: 10px 18px;
  background: var(--color-stage);
  color: var(--color-stage-text);
  border-radius: 4px;
  font-size: 20px;
}
.outside {
  position: absolute;
  inset: 12px auto auto 12px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding-inline: 14px;
  background: #17110cc8;
  color: #fff3da;
  border-radius: 4px;
  font-weight: 700;
}
.blue .outside {
  inset: 12px 12px auto auto;
}
/* The TV is read from the couch. */
.far :deep(.card) {
  max-width: 94vw;
}
.far :deep(h2) {
  font-size: 12vh;
}
.far :deep(.card p),
.far .awards {
  font-size: 5.2vh;
  line-height: 1.25;
}
.far .awards li {
  gap: 1.2em;
}
.far :deep(.actions) {
  zoom: 1.9;
}
.awards {
  display: grid;
  gap: 6px;
  margin-top: 16px;
  text-align: left;
  font-size: clamp(16px, 2.2vh, 24px);
}
.awards li {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding-top: 6px;
  border-top: 1px solid var(--color-stage-line);
}
@media (max-width: 820px) {
  .den {
    grid-template-columns: minmax(0, 1fr);
  }
  .how img {
    display: none;
  }
}
</style>
