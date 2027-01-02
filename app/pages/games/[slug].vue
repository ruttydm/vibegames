<script setup lang="ts">
import { ACHIEVEMENTS } from '~/utils/achievements'
import { playerRange, seats } from '~/composables/useGames'
import { PICTURE_OF } from '~/utils/finds'
import { publicPath, type Matches } from '~/utils/matches'

const route = useRoute()
const slug = String(route.params.slug)
const found = useGames().getGameBySlug(slug)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
const game = found
if (slug === 'party') await navigateTo('/party', { replace: true })

/** The public match of this game that you would get */
const { data: board } = await useFetch<Matches>('/api/matches')
const { news, matches, seconds } = useMatches(board)
const open = computed(() => news.value?.games.includes(slug))
const waiting = computed(() => {
  const match = matches.value.find(match => match.game === slug), left = match && seconds(match)
  if (!match) return 'A public match starts 20 seconds after you join.'
  const who = match.people ? match.people === 1 ? '1 person is' : `${match.people} people are` : 'Nobody is'
  return left === undefined ? `${who} playing in public now, and you can still get in.` : `${who} in the public match, which starts ${left ? `in ${left} s` : 'now'}.`
})
const { open: rateable, look, knows, begin, spent } = useRatings()
/** The same game once more starts from nothing. */
const round = useState('another-round', () => 0)

const spark = useState('spark', () => ({ x: 50, y: 50 }))

const online = game.mode === 'coop'
const solo = computed(() => playsFromUrl(route))
const score = ref<number>()
const saved = ref(false)

const primary = computed(() => {
  if (saved.value) return slug === 'antcolony' ? 'Continue your colony' : slug === 'pivot' ? 'Continue your match' : 'Continue your world'
  return game.mode === 'singleplayer' ? 'Play solo' : 'Play'
})
const examples: Record<string, string> = { auldlangsea: 'SEA-7Q2B', brightspark: 'IQ-7Q2B', bumpercrop: 'CROP-7Q2B', suepeople: 'SUE-7Q2B', mindthestep: 'STEP-7Q2B', deepfurrow: 'FURR-7Q2B', digin: 'DIG-7Q2B', escargo: 'SLOW-7Q2B', asteroids: 'ROCK-7Q2B', snake: 'SNAK-7Q2B', evosim: 'EVO-3F0A9', antcolony: '4C07BE', gutfeeling: 'GUT-7Q2B', heavystarch: 'SPUD-7Q2B', liquidwar: 'LIQ-7Q2B', lunar: 'MOON-7Q2B', mudcrowns: 'MUD-7Q2B', notmymess: 'MESS-7Q2B', onemorerule: 'RULE-7Q2B', overthetop: 'TOP-7Q2B', peelout: 'PEEL-7Q2B', pivot: 'PIV-7Q2B', poker: 'CARD-7Q2B', promptwars: 'WAR-7Q2B', treadlightly: 'SAND-7Q2B', waterloo: 'WAT-7Q2B', whatgoesaround: 'ORB-7Q2B', whereonearth: 'MAP-7Q2B', wingit: 'WING-7Q2B' }
/** You can add a TV to an open room of these. */
const tvs = ['snake', 'liquidwar', 'mudcrowns', 'overthetop', 'waterloo', 'asteroids', 'treadlightly', 'heavystarch', 'deepfurrow', 'digin', 'peelout', 'promptwars', 'wingit']

function strike(event: MouseEvent) {
  if (event.detail) spark.value = { x: event.clientX / innerWidth * 100, y: event.clientY / innerHeight * 100 }
}
function play(event: MouseEvent) {
  strike(event)
  score.value = undefined
  navigateTo({ path: route.path, query: { play: '1' } })
}
const { night, active, tv, home, along, done, leave: endNight } = useNight()
const { windowed } = useBigScreen()
function leave() {
  score.value = undefined
  if (active.value && along()) {
    // The TV stops the game for everybody; a guest only steps out and can come back.
    if (tv.value) done()
    if (tv.value || night.value?.tv || (night.value?.guests.length ?? 0) > 1) return navigateTo(home.value, { replace: true })
    endNight()
  }
  if (windowed.value) {
    // The TV's own window. Some browsers won't let a page close it; then the TV menu opens in it.
    window.close()
    if (window.closed) return
  }
  return navigateTo(route.query.tv === '1' ? '/tv' : route.path, { replace: true })
}

// Not every game has an end, and not everybody stays for it. After a few minutes of play the stars are on this page too.
let since = 0
function clock(on: boolean) {
  if (since) spent(slug, (performance.now() - since) / 1000)
  since = on ? performance.now() : 0
}
const watching = route.query.tv === '1' && route.query.play !== '1'
const seen = () => clock(solo.value && !document.hidden && !watching)
watch(solo, (now) => {
  if (now) begin()
  seen()
})
onMounted(() => {
  void look()
  if (solo.value) begin()
  seen()
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('pagehide', seen)
})
onBeforeUnmount(() => {
  clock(false)
  document.removeEventListener('visibilitychange', seen)
  window.removeEventListener('pagehide', seen)
})

onMounted(async () => {
  try {
    if (slug === 'antcolony') saved.value = !!localStorage.getItem('vibegames.antcolony.v1')
    if (slug === 'evosim') saved.value = !!(await (await import('~/games/evosim/vault')).read('Autosave'))
    if (slug === 'pivot') saved.value = !!localStorage.getItem('vibegames.pivot.save')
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
      'image': `${SITE}/games/${slug}/og.png`,
      'genre': game.categories,
      'playMode': (game.minPlayers ?? 1) > 1 ? 'MultiPlayer' : (game.maxPlayers ?? 1) > 1 ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer',
      'applicationCategory': 'Game',
      'operatingSystem': 'Web Browser',
      'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'USD' }
    })
  }]
})
const feats = computed(() => ACHIEVEMENTS.filter(one => one.game === slug))
</script>

<template>
  <PlayStage
    v-if="solo"
    v-slot="{ isFullscreen, toggleFullscreen }"
    :title="game.title"
    :score="score"
    :low="slug === 'notmymess' && route.query.tv !== '1'"
    @exit="leave"
  >
    <LazySnakeGame v-if="slug === 'snake'" :key="round" @score="score = $event" @exit="leave" />
    <LazyAsteroidsCrew v-else-if="slug === 'asteroids' && (route.query.join || route.query.create)" @score="score = $event" />
    <AsteroidsGame v-else-if="slug === 'asteroids'" @score="score = $event" @exit="leave" />
    <LazyEvoSimGame v-else-if="slug === 'evosim'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" />
    <LazyAntColonyGame v-else-if="slug === 'antcolony'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" />
    <LazyLiquidWarGame v-else-if="slug === 'liquidwar'" :key="round" @exit="leave" />
    <LazyHeavyStarchGame v-else-if="slug === 'heavystarch'" @exit="leave" />
    <LazyLunarGame v-else-if="slug === 'lunar'" @score="score = $event" @exit="leave" />
    <LazyAuralisGame v-else-if="slug === 'auralis'" :key="round" @score="score = $event" @exit="leave" />
    <LazyAuldLangSeaGame v-else-if="slug === 'auldlangsea'" :key="round" @exit="leave" />
    <LazyPokerGame v-else-if="slug === 'poker'" :key="round" @score="score = $event" @exit="leave" />
    <LazyBrightSparkGame v-else-if="slug === 'brightspark'" @score="score = $event" @exit="leave" />
    <LazyDeepFurrowGame v-else-if="slug === 'deepfurrow'" @exit="leave" />
    <LazyEscargoGame v-else-if="slug === 'escargo'" :key="round" @score="score = $event" @exit="leave" />
    <LazyGutFeelingGame v-else-if="slug === 'gutfeeling'" @score="score = $event" @exit="leave" />
    <LazyMudCrownsGame v-else-if="slug === 'mudcrowns'" :key="round" @exit="leave" />
    <LazyWhatGoesAroundGame v-else-if="slug === 'whatgoesaround'" :key="round" @exit="leave" />
    <LazyNotMyMessGame v-else-if="slug === 'notmymess'" :key="round" @fullscreen="toggleFullscreen" @exit="leave" />
    <LazyBumperCropGame v-else-if="slug === 'bumpercrop'" :key="round" @exit="leave" />
    <LazyMindTheStepGame v-else-if="slug === 'mindthestep'" :key="round" @exit="leave" />
    <LazyOneMoreRuleGame v-else-if="slug === 'onemorerule'" :key="round" @exit="leave" />
    <LazyDigInGame v-else-if="slug === 'digin'" :key="round" @exit="leave" />
    <LazyOverTheTopGame v-else-if="slug === 'overthetop'" :key="round" @exit="leave" />
    <LazyPeelOutGame v-else-if="slug === 'peelout'" @exit="leave" />
    <LazyPivotGame v-else-if="slug === 'pivot'" :key="route.query.create || route.query.join ? 'room' : 'local'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" @exit="leave" />
    <LazyPromptWarsGame v-else-if="slug === 'promptwars'" @exit="leave" />
    <LazySuePeopleGame v-else-if="slug === 'suepeople'" :key="round" @exit="leave" />
    <LazyTreadLightlyGame v-else-if="slug === 'treadlightly'" @exit="leave" />
    <LazyWhereOnEarthGame v-else-if="slug === 'whereonearth'" :key="round" @score="score = $event" @exit="leave" />
    <LazyWaterlooGame v-else-if="slug === 'waterloo'" :key="round" @exit="leave" />
    <LazyWingItGame v-else-if="slug === 'wingit'" :key="round" @exit="leave" />
  </PlayStage>

  <div v-else>
    <section class="hero">
      <picture>
        <source media="(prefers-color-scheme: dark)" :srcset="game.thumbnail">
        <source media="(min-width: 861px)" :srcset="`/games/${slug}/hero.svg`">
        <img class="art" :src="game.thumbnail" alt="" width="320" height="180">
      </picture>
      <div class="wrap">
        <div class="words">
          <h1>{{ game.title }}</h1>
          <p class="about">{{ game.description }}</p>
          <div class="actions">
            <Button size="lg" icon="mdi:play" @click="play">{{ primary }}</Button>
            <Button v-if="online" size="lg" variant="line" icon="mdi:television" :to="route.path + '?create=1&tv=1'">Play on TV</Button>
            <Button v-if="open" size="lg" variant="line" icon="mdi:fire" :to="publicPath(slug)">Join a public match</Button>
            <Button v-if="online" size="lg" variant="line" icon="mdi:account-multiple-plus" :to="route.path + '?create=1'">Open a room</Button>
          </div>
          <p v-if="open" class="note">{{ waiting }} Computer players fill the empty places.</p>
          <p v-if="saved" class="note">Saved in this browser. Your progress is where you left it.</p>
          <ClientOnly><PlayHaul :game="slug" /></ClientOnly>
          <RateGame v-if="rateable && knows(slug)" />
        </div>
      </div>
    </section>

    <section class="inside" data-on="sheet">
      <div class="wrap cols">
        <div>
          <h2>How to play</h2>
          <p v-if="online && slug !== 'pivot'" class="touch">For a shared screen, choose Play on TV here, then scan its code with each phone. Everyone controls their own game from their phone, and stays in for the next game.</p>
          <p v-if="tvs.includes(slug)" class="touch">Rather play on your laptop? Open a room and choose Add a TV. You keep your own view, and the TV shows the whole battle, with AirPlay or a cable.</p>
          <dl>
            <div v-for="control in game.controls" :key="control.key">
              <dt><kbd>{{ control.key }}</kbd></dt>
              <dd>{{ control.action }}</dd>
            </div>
          </dl>
          <p v-if="slug === 'snake'" class="touch">On a phone, swipe anywhere on the board and hold the button to sprint.</p>
          <p v-if="slug === 'asteroids'" class="touch">On a phone, use the buttons under the screen.</p>
          <p v-if="slug === 'lunar'" class="touch">On a phone, use the buttons on the screen. Pause shows every key on a computer.</p>
          <p v-if="slug === 'pivot'" class="touch">Play by voice on one shared screen, or open a room so each founder can tap commands from their phone.</p>
          <p v-if="slug === 'promptwars'" class="touch">You need an AI agent that can run a command or use MCP, such as Claude Code or Codex. On a laptop, put the agent next to the game. On a phone, switch between the two apps: the war goes on.</p>
        </div>
        <div>
          <h2>In the box</h2>
          <div class="contents">
            <span class="sticks"><MatchStick v-for="i in game.maxPlayers || 1" :key="i" /></span>
            <p><b>{{ playerRange(game) }}</b><br>{{ game.company }}</p>
          </div>
          <template v-if="feats.length">
            <h2 class="feats">{{ feats.length > 1 ? 'Achievements' : 'Achievement' }}</h2>
            <p v-for="one in feats" :key="one.id"><b>{{ one.name }}.</b> {{ one.how.replace(/^[^:]+: (.)/, (_, letter) => letter.toUpperCase()) }}</p>
          </template>
          <p v-if="PICTURE_OF[slug]" class="touch">Now and then a game brings a box with something in it, and half of them are for the picture <NuxtLink :to="`/pictures/${PICTURE_OF[slug]![0]}`" class="link">{{ PICTURE_OF[slug]![1] }}</NuxtLink>.</p>
          <template v-if="online && seats(game, 2)">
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
.note {
  margin-top: 16px;
  max-width: 44ch;
}
.inside {
  background: var(--shelf);
  color: var(--on);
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
.inside .feats {
  margin: 34px 0 10px;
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
/* In the dark the printed label lies on the table, in its full inks. */
@media (prefers-color-scheme: dark) {
  .art {
    border: clamp(7px, 0.8vw, 12px) solid var(--color-paper);
    object-fit: cover;
  }
}
@media (prefers-color-scheme: dark) and (min-width: 861px) {
  .art {
    inset: 50% max(var(--gutter), calc(50vw - 720px + var(--gutter))) auto auto;
    width: min(51vw, 740px);
    height: auto;
    aspect-ratio: 16 / 9;
    translate: 0 calc(-50% - 2vw);
  }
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
  .cols {
    grid-template-columns: minmax(0, 1fr);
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
}
</style>
