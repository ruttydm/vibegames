<script setup lang="ts">
import { ACHIEVEMENTS } from '~/utils/achievements'
import { artOf, gameBySlug, roomPathOf, seats } from '~/catalog'
import { exampleOf } from '~/catalog/rooms'
import { PICTURE_OF } from '~/utils/finds'
import { publicPath, type Matches } from '~/utils/matches'

const route = useRoute()
const slug = String(route.params.slug)
const found = gameBySlug(slug)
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
  const soon = left ? `in ${left} s` : 'now'
  if (!match.people) return left === undefined ? 'A public match is on, and you can still get in.' : `The next public match starts ${soon}.`
  const who = match.people === 1 ? '1 person is' : `${match.people} people are`
  return left === undefined ? `${who} playing in public now, and you can still get in.` : `${who} in the public match, which starts ${soon}.`
})
const { open: rateable, look, knows, begin, spent } = useRatings()
/** The same game once more starts from nothing. */
const round = useState('another-round', () => 0)

const spark = useState('spark', () => ({ x: 50, y: 50 }))

const solo = computed(() => playsFromUrl(route))
const score = ref<number>()
const saved = ref(false)

const primary = computed(() => {
  if (saved.value) return slug === 'antcolony' ? 'Continue your colony' : slug === 'pivot' ? 'Continue your match' : 'Continue your world'
  return 'Play'
})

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
      'playMode': game.minPlayers > 1 ? 'MultiPlayer' : game.maxPlayers > 1 ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer',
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
    <LazyTreadLightlyGame v-else-if="slug === 'treadlightly'" @exit="leave" />
    <LazyWhereOnEarthGame v-else-if="slug === 'whereonearth'" :key="round" @score="score = $event" @exit="leave" />
    <LazyWaterlooGame v-else-if="slug === 'waterloo'" :key="round" @exit="leave" />
    <LazyWingItGame v-else-if="slug === 'wingit'" :key="round" @exit="leave" />
  </PlayStage>

  <div v-else>
    <section class="hero">
      <picture>
        <source media="(prefers-color-scheme: dark)" :srcset="artOf(game)">
        <source media="(min-width: 861px)" :srcset="`/games/${slug}/hero.svg`">
        <img class="art" :src="artOf(game)" alt="" width="320" height="180">
      </picture>
      <div class="wrap">
        <div class="words">
          <h1>{{ game.title }}</h1>
          <p class="what"><b>{{ game.what }}.</b> {{ game.tagline }}.</p>
          <GameFacts :game="game" />
          <div class="actions">
            <Button size="lg" icon="mdi:play" class="play" @click="play">{{ primary }}</Button>
            <nav v-if="game.room" aria-label="Play with others">
              <NuxtLink :to="roomPathOf(game) + '&tv=1'"><Icon name="mdi:television" />On TV</NuxtLink>
              <NuxtLink :to="roomPathOf(game)"><Icon name="mdi:account-multiple-plus" />Friends</NuxtLink>
              <NuxtLink v-if="open" :to="publicPath(slug)"><Icon name="mdi:earth" />Public</NuxtLink>
            </nav>
          </div>
          <p v-if="open" class="note">{{ waiting }}</p>
          <p v-if="saved" class="note">Saved in this browser. Your progress is where you left it.</p>
          <ClientOnly><PlayHaul :game="slug" /></ClientOnly>
          <RateGame v-if="rateable && knows(slug)" />
        </div>
      </div>
    </section>

    <section class="inside" data-on="sheet">
      <div class="wrap cols">
        <div>
          <p class="about">{{ game.description }}</p>
          <h2>Controls</h2>
          <dl>
            <div v-for="control in game.controls" :key="control.key">
              <dt><kbd>{{ control.key }}</kbd></dt>
              <dd>{{ control.action }}</dd>
            </div>
          </dl>
          <p v-if="slug === 'snake'" class="touch">On a phone, swipe anywhere on the board and hold the button to sprint.</p>
          <p v-if="slug === 'asteroids'" class="touch">On a phone, use the buttons under the screen.</p>
          <p v-if="slug === 'lunar'" class="touch">On a phone, use the buttons on the screen. Pause shows every key on a computer.</p>
        </div>
        <div>
          <h2>With others</h2>
          <p>{{ game.together }}</p>
          <p v-if="game.room && slug !== 'pivot'" class="touch">For a shared screen, choose On TV here and scan its code with each phone. Everybody plays from their own phone, and stays in for the next game.</p>
          <p v-if="game.room?.window" class="touch">Rather play on your laptop? Choose Friends and then Add a TV. You keep your own view, and the TV shows the whole battle, with AirPlay or a cable.</p>
          <p v-if="(game.room?.from ?? 1) > 1 && game.minPlayers === 1" class="touch">A room of this game starts with two people. Alone, just press Play.</p>
          <p v-if="slug === 'pivot'" class="touch">Play by voice on one shared screen, or open a room so each founder can tap commands from their phone.</p>
          <p v-if="slug === 'promptwars'" class="touch">You need an AI agent that can run a command or use MCP, such as Claude Code or Codex. On a laptop, put the agent next to the game. On a phone, switch between the two apps: the war goes on.</p>
          <CodeForm v-if="game.room && seats(game, 2)" class="join" :example="exampleOf(game)" />
          <template v-if="feats.length">
            <h2 class="feats">{{ feats.length > 1 ? 'Achievements' : 'Achievement' }}</h2>
            <p v-for="one in feats" :key="one.id"><b>{{ one.name }}.</b> {{ one.how.replace(/^[^:]+: (.)/, (_, letter) => letter.toUpperCase()) }}</p>
          </template>
          <p v-if="PICTURE_OF[slug]" class="touch">Now and then a game brings a pack with something in it, and half of them are for the picture <NuxtLink :to="`/pictures/${PICTURE_OF[slug]![0]}`" class="link">{{ PICTURE_OF[slug]![1] }}</NuxtLink>.</p>
        </div>
      </div>
      <MoreGames :slug="slug" />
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
  min-height: min(600px, calc(100dvh - 190px));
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
.what {
  margin: 12px 0 20px;
  max-width: 34ch;
  font-size: clamp(19px, 1.5vw, 22px);
  line-height: 1.35;
}
.actions {
  display: grid;
  gap: 10px;
  width: min(100%, 360px);
  margin-top: 14px;
}
.actions nav {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  border: 2px solid var(--on);
  border-radius: 8px;
  overflow: hidden;
}
.actions nav a {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 48px;
  font-weight: 700;
}
.actions nav a + a {
  border-left: 2px solid var(--on);
}
.actions nav a:hover {
  color: var(--off);
  background: var(--on);
}
.actions nav a:focus-visible {
  outline-offset: -5px;
}
.actions .iconify {
  flex: none;
  font-size: 22px;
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
.about {
  margin-bottom: 36px;
  font-size: 20px;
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
.inside .feats {
  margin: 34px 0 10px;
}
.join {
  margin-top: 30px;
}
/* In the dark the picture lies on the table, in its full inks. */
@media (prefers-color-scheme: dark) {
  .art {
    border: 2px solid var(--line);
    border-radius: 16px;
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
  .actions,
  .game-facts {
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
