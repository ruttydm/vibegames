<script setup lang="ts">
import { playerRange, seats } from '~/composables/useGames'

const route = useRoute()
const slug = String(route.params.slug)
const found = useGames().getGameBySlug(slug)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
const game = found
if (slug === 'party') await navigateTo('/party', { replace: true })

const { playerName, initPlayer } = usePlayer()
const { match } = useStage()
const multiplayer = reactive(useMultiplayer())
const lobby = multiplayer.lobby
const spark = useState('spark', () => ({ x: 50, y: 50 }))

const online = game.mode === 'both'
const solo = computed(() => playsFromUrl(route))
const matchOn = computed(() => lobby.status === 'playing' || lobby.status === 'finished')
const score = ref(0)
const roomError = ref('')
const opening = ref(false)
const saved = ref(false)
const copied = ref(false)

// The layout hides its chrome while an online match runs. Solo play is read from the URL.
watch(matchOn, (on) => {
  match.value = on
}, { immediate: true })
onUnmounted(() => {
  match.value = false
})

const primary = computed(() => {
  if (saved.value) return slug === 'antcolony' ? 'Continue your colony' : 'Continue your world'
  return game.mode === 'both' || game.mode === 'singleplayer' ? 'Play solo' : 'Play'
})
const people = computed(() => lobby.players.map(p => ({ id: p.id, color: p.color, name: p.name })))
const waitingFor = computed(() => lobby.players.filter(p => !p.isHost && !p.isReady).length)

const examples: Record<string, string> = { snake: 'SNAK-7Q2B', evosim: 'EVO-3F0A9', antcolony: '4C07BE', liquidwar: 'LIQ-7Q2B', lunar: 'MOON-7Q2B' }

function strike(event: MouseEvent) {
  if (event.detail) spark.value = { x: event.clientX / innerWidth * 100, y: event.clientY / innerHeight * 100 }
}
function play(event: MouseEvent) {
  strike(event)
  score.value = 0
  navigateTo({ path: route.path, query: { play: '1' } })
}
function leave() {
  if (lobby.id) multiplayer.leaveLobby()
  score.value = 0
  return navigateTo(route.path, { replace: true })
}

const problems: Record<string, string> = {
  'Lobby not found': 'There’s no open room with that code. It may have closed. Ask your friend for a new one, or open a room here.',
  'Game already in progress': 'That match has already started. Ask your friend to open a new room when it ends.',
  'Lobby is full': 'That room is full. Open a second one, or wait for the next round.'
}
async function enter(code?: string) {
  roomError.value = ''
  opening.value = true
  try {
    if (code) await multiplayer.joinLobby(code.trim().toUpperCase(), playerName.value)
    else await multiplayer.createLobby(playerName.value)
  } catch {
    failed('We couldn’t reach the game server. Check your connection and try again.')
  }
}
function failed(message: string) {
  opening.value = false
  roomError.value = message
  // Drop the dead code from the address, so trying it again works.
  if (route.query.join || route.query.create) navigateTo(route.path, { replace: true })
}
function enterFromUrl() {
  if (!online || lobby.id) return
  if (typeof route.query.join === 'string') enter(route.query.join)
  else if (route.query.create === '1') enter()
}
watch(() => lobby.error, (error) => {
  if (error) failed(problems[error] ?? 'The room didn’t open. Try again in a moment.')
})
watch(() => lobby.status, (status) => {
  if (status === 'waiting') opening.value = false
})
watch(() => [route.query.join, route.query.create], enterFromUrl)

async function invite() {
  const url = location.origin + '/games/snake?join=' + lobby.id
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Play Snake with me', url })
    else {
      await navigator.clipboard.writeText(url)
      copied.value = true
      setTimeout(() => {
        copied.value = false
      }, 2500)
    }
  } catch {
    // Sharing was dismissed; the code is on screen.
  }
}

onMounted(async () => {
  initPlayer()
  enterFromUrl()
  try {
    if (slug === 'antcolony') saved.value = !!localStorage.getItem('vibegames.antcolony.v1')
    if (slug === 'evosim') saved.value = !!(await (await import('~/games/evosim/vault')).read('Autosave'))
  } catch {
    // Storage is blocked; the game says so itself.
  }
})

usePageTheme(game)
useSiteMeta(game.title, game.description, `/games/${slug}/og.png`)
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      'name': game.title,
      'description': game.description,
      'image': `https://vibegames.io/games/${slug}/og.png`,
      'genre': game.categories,
      'playMode': seats(game, 2) ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer',
      'applicationCategory': 'Game',
      'operatingSystem': 'Web Browser',
      'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'USD' }
    })
  }]
})
</script>

<template>
  <PlayStage
    v-if="solo || matchOn"
    v-slot="{ isFullscreen, toggleFullscreen }"
    :title="game.title"
    :score="['snake', 'asteroids', 'lunar'].includes(slug) ? score : undefined"
    @exit="leave"
  >
    <SnakeGame
      v-if="slug === 'snake'"
      :mode="matchOn ? 'multiplayer' : 'singleplayer'"
      :player-id="lobby.currentPlayer?.id || 'player1'"
      :player-color="lobby.currentPlayer?.color"
      :players="matchOn ? people : undefined"
      :snapshot="lobby.gameState"
      @score="score = $event"
      @action="multiplayer.sendGameAction"
      @exit="leave"
    />
    <AsteroidsGame v-else-if="slug === 'asteroids'" @score="score = $event" @exit="leave" />
    <LazyEvoSimGame v-else-if="slug === 'evosim'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" />
    <LazyAntColonyGame v-else-if="slug === 'antcolony'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" />
    <LazyLiquidWarGame v-else-if="slug === 'liquidwar'" @exit="leave" />
    <LazyLunarGame v-else-if="slug === 'lunar'" @score="score = $event" @exit="leave" />
    <LazyWaterlooGame v-else-if="slug === 'waterloo'" :is-fullscreen="isFullscreen" @exit="leave" />
  </PlayStage>

  <div v-else-if="lobby.status === 'waiting'" class="wrap room">
    <div>
      <h1>{{ multiplayer.isHost ? 'Your room is open' : 'You’re in' }}</h1>
      <p class="hint">Send this code to your friends. They type it on the Play together page, or open your link.</p>
      <p class="code"><span class="sr-only">Room code </span>{{ lobby.id }}</p>
      <div class="actions">
        <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="invite">{{ copied ? 'Link copied' : 'Share invite link' }}</Button>
        <button class="link quiet" @click="leave">Leave room</button>
      </div>
    </div>
    <div class="table">
      <h2>At the table <span>{{ multiplayer.playerCount }} of {{ lobby.maxPlayers }}</span></h2>
      <ul>
        <li v-for="player in lobby.players" :key="player.id">
          <span class="stick"><MatchStick :color="player.color" :lit="player.isReady || player.isHost" /></span>
          <b>{{ player.name }}{{ player.id === lobby.currentPlayer?.id ? ' (you)' : '' }}</b>
          <span>{{ player.isHost ? 'Host' : player.isReady ? 'Ready' : 'Not ready yet' }}</span>
        </li>
        <li v-for="i in lobby.maxPlayers - lobby.players.length" :key="i" class="free">Empty seat</li>
      </ul>
      <template v-if="multiplayer.isHost">
        <Button size="lg" icon="mdi:play" :disabled="!multiplayer.canStart" @click="multiplayer.startGame(), strike($event)">Start the match</Button>
        <p role="status">
          {{ waitingFor ? `Waiting for ${waitingFor} ${waitingFor === 1 ? 'player' : 'players'} to get ready.` : lobby.players.length < 2 ? 'You can start alone, but it’s better with company.' : 'Everyone is ready.' }}
        </p>
      </template>
      <template v-else>
        <Button size="lg" :icon="lobby.currentPlayer?.isReady ? 'mdi:check' : 'mdi:fire'" @click="multiplayer.setReady(!lobby.currentPlayer?.isReady)">
          {{ lobby.currentPlayer?.isReady ? 'You’re ready. Undo?' : 'I’m ready' }}
        </Button>
        <p role="status">The host starts the match when everyone is ready.</p>
      </template>
    </div>
  </div>

  <div v-else>
    <section class="hero">
      <picture>
        <source media="(min-width: 861px)" :srcset="`/games/${slug}/hero.svg`">
        <img class="art" :src="game.thumbnail" alt="" width="320" height="180">
      </picture>
      <div class="wrap">
        <div class="words">
          <h1>{{ game.title }}</h1>
          <p class="about">{{ game.description }}</p>
          <div class="actions">
            <Button size="lg" icon="mdi:play" @click="play">{{ primary }}</Button>
            <Button v-if="online" size="lg" variant="line" icon="mdi:account-multiple-plus" :disabled="opening" @click="enter()">
              {{ opening ? 'Opening room…' : 'Open a room' }}
            </Button>
            <Button v-if="slug === 'liquidwar'" size="lg" variant="line" icon="mdi:sword-cross" :to="route.path + '?join=PUBLIC'">Join the public battle</Button>
            <Button v-if="game.mode === 'coop'" size="lg" variant="line" icon="mdi:account-multiple-plus" :to="route.path + '?create=1'">Open a room</Button>
          </div>
          <p v-if="roomError" class="problem" role="alert">{{ roomError }}</p>
          <p v-else-if="saved" class="note">Saved in this browser. Your progress is where you left it.</p>
          <p v-else-if="slug === 'waterloo'" class="note mouse">This one needs a mouse. Come back on a computer to play it.</p>
        </div>
      </div>
    </section>

    <section class="inside" data-on="ink">
      <div class="wrap cols">
        <div>
          <h2>How to play</h2>
          <dl>
            <div v-for="control in game.controls" :key="control.key">
              <dt><kbd>{{ control.key }}</kbd></dt>
              <dd>{{ control.action }}</dd>
            </div>
          </dl>
          <p v-if="slug === 'snake'" class="touch">On a phone, swipe on the board or use the arrows under it.</p>
          <p v-if="slug === 'asteroids'" class="touch">On a phone, use the buttons under the screen.</p>
          <p v-if="slug === 'lunar'" class="touch">On a phone, use the buttons on the screen. Pause shows every key on a computer.</p>
        </div>
        <div>
          <h2>In the box</h2>
          <div class="contents">
            <span class="sticks"><MatchStick v-for="i in game.maxPlayers || 1" :key="i" /></span>
            <p><b>{{ playerRange(game) }}</b><br>{{ game.company }}</p>
          </div>
          <template v-if="seats(game, 2) && game.mode !== 'local'">
            <CodeForm class="join" :example="examples[slug]" />
          </template>
        </div>
      </div>
      <MoreBoxes :slug="slug" />
    </section>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
}
.hero .wrap {
  position: relative;
  display: grid;
  align-items: center;
  min-height: min(620px, calc(100dvh - 190px));
  padding-block: 16px clamp(48px, 10.5vw, 150px);
}
.art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.words {
  width: 41%;
}
h1 {
  font-size: clamp(42px, 5.9vw, 92px);
}
.about {
  font-size: clamp(19px, 1.5vw, 22px);
  margin: 20px 0 28px;
  max-width: 44ch;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.note,
.problem {
  margin-top: 16px;
  max-width: 44ch;
}
.problem {
  background: var(--color-paper);
  color: var(--color-ink);
  border-left: 10px solid var(--color-match);
  padding: 12px 16px;
}
.mouse {
  display: none;
}
@media (pointer: coarse) {
  .mouse {
    display: block;
    font-weight: 700;
  }
}
.inside {
  background: var(--color-drawer);
  color: var(--color-ink);
  padding-block: 60px 72px;
}
.inside h2 {
  font-size: clamp(26px, 2.4vw, 36px);
  margin-bottom: 20px;
}
.cols {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 48px clamp(32px, 7vw, 110px);
  margin-bottom: 64px;
}
dl > div {
  display: grid;
  grid-template-columns: 190px 1fr;
  align-items: center;
  gap: 16px;
  padding-block: 11px;
  border-top: 2px solid var(--on);
}
dl > div:last-child {
  border-bottom: 2px solid var(--on);
}
.touch {
  margin-top: 14px;
}
.contents {
  display: flex;
  align-items: center;
  gap: 24px;
}
.contents b {
  font-size: 22px;
}
.contents .sticks {
  display: flex;
  gap: 4px;
  height: 88px;
  padding: 12px 14px 0;
  background: linear-gradient(#0000004d, #0000 14px), var(--color-tray);
  border: 6px solid var(--color-paper);
  border-top: 0;
  overflow: hidden;
}
.join {
  margin-top: 30px;
}

.room {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 48px clamp(32px, 7vw, 110px);
  padding-block: 36px 96px;
}
.room h1 {
  font-size: clamp(38px, 4.6vw, 70px);
}
.hint {
  font-size: 20px;
  max-width: 40ch;
  margin: 18px 0;
}
.code {
  font: 400 clamp(44px, 6.4vw, 96px)/1.1 var(--font-display);
  letter-spacing: -0.02em;
  margin-bottom: 22px;
  white-space: nowrap;
  user-select: all;
}
.quiet {
  min-height: 48px;
  padding-inline: 10px;
  font-weight: 700;
}
.table h2 {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 26px;
  margin-bottom: 12px;
}
.table h2 span {
  font: 700 18px/1 var(--font-body);
}
.table ul {
  margin-bottom: 26px;
}
.table li {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 86px;
  border-top: 2px solid var(--on);
}
.table li:last-child {
  border-bottom: 2px solid var(--on);
}
.table li b {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.stick {
  height: 48px;
  margin-top: 16px;
}
.free {
  padding-left: 27px;
  opacity: 0.7;
}
.table p {
  margin-top: 12px;
}
@media (max-width: 860px) {
  .hero {
    display: flex;
    flex-direction: column-reverse;
  }
  .hero .wrap {
    min-height: 0;
    padding-block: 8px 24px;
  }
  .art {
    position: static;
    width: 100%;
    height: auto;
  }
  .words {
    width: auto;
  }
  .cols,
  .room {
    grid-template-columns: minmax(0, 1fr);
  }
  .hint {
    font-size: 18px;
  }
}
@media (max-width: 600px) {
  .hero .btn {
    width: 100%;
  }
  dl > div {
    grid-template-columns: 150px 1fr;
  }
  dl kbd {
    white-space: normal;
  }
  .table li {
    min-height: 72px;
  }
}
</style>
