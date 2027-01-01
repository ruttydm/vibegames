<script setup lang="ts">
import { playerRange, seats } from '~/composables/useGames'

const route = useRoute()
const slug = String(route.params.slug)
const found = useGames().getGameBySlug(slug)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
const game = found
if (slug === 'party') await navigateTo('/party', { replace: true })

const spark = useState('spark', () => ({ x: 50, y: 50 }))

const online = game.mode === 'coop'
const solo = computed(() => playsFromUrl(route))
const score = ref<number>()
const saved = ref(false)

const primary = computed(() => {
  if (saved.value) return slug === 'antcolony' ? 'Continue your colony' : slug === 'pivot' ? 'Continue your match' : 'Continue your world'
  return game.mode === 'singleplayer' ? 'Play solo' : 'Play'
})
/** These take turns as the public battle. */
const battles = ['snake', 'liquidwar', 'mudcrowns', 'overthetop', 'waterloo']
const examples: Record<string, string> = { auldlangsea: 'SEA-7Q2B', brightspark: 'IQ-7Q2B', escargo: 'SLOW-7Q2B', asteroids: 'ROCK-7Q2B', snake: 'SNAK-7Q2B', evosim: 'EVO-3F0A9', antcolony: '4C07BE', gutfeeling: 'GUT-7Q2B', heavystarch: 'SPUD-7Q2B', liquidwar: 'LIQ-7Q2B', lunar: 'MOON-7Q2B', mudcrowns: 'MUD-7Q2B', notmymess: 'MESS-7Q2B', onemorerule: 'RULE-7Q2B', overthetop: 'TOP-7Q2B', pivot: 'PIV-7Q2B', poker: 'CARD-7Q2B', treadlightly: 'SAND-7Q2B', waterloo: 'WAT-7Q2B' }
/** You can add a TV to an open room of these. */
const tvs = [...battles, 'asteroids', 'treadlightly', 'heavystarch']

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
    <LazySnakeGame v-if="slug === 'snake'" @score="score = $event" @exit="leave" />
    <LazyAsteroidsCrew v-else-if="slug === 'asteroids' && (route.query.join || route.query.create)" @score="score = $event" />
    <AsteroidsGame v-else-if="slug === 'asteroids'" @score="score = $event" @exit="leave" />
    <LazyEvoSimGame v-else-if="slug === 'evosim'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" />
    <LazyAntColonyGame v-else-if="slug === 'antcolony'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" />
    <LazyLiquidWarGame v-else-if="slug === 'liquidwar'" @exit="leave" />
    <LazyHeavyStarchGame v-else-if="slug === 'heavystarch'" @exit="leave" />
    <LazyLunarGame v-else-if="slug === 'lunar'" @score="score = $event" @exit="leave" />
    <LazyAuldLangSeaGame v-else-if="slug === 'auldlangsea'" @exit="leave" />
    <LazyPokerGame v-else-if="slug === 'poker'" @score="score = $event" @exit="leave" />
    <LazyBrightSparkGame v-else-if="slug === 'brightspark'" @score="score = $event" @exit="leave" />
    <LazyEscargoGame v-else-if="slug === 'escargo'" @score="score = $event" @exit="leave" />
    <LazyGutFeelingGame v-else-if="slug === 'gutfeeling'" @score="score = $event" @exit="leave" />
    <LazyMudCrownsGame v-else-if="slug === 'mudcrowns'" @exit="leave" />
    <LazyNotMyMessGame v-else-if="slug === 'notmymess'" @fullscreen="toggleFullscreen" @exit="leave" />
    <LazyOneMoreRuleGame v-else-if="slug === 'onemorerule'" @exit="leave" />
    <LazyOverTheTopGame v-else-if="slug === 'overthetop'" @exit="leave" />
    <LazyPivotGame v-else-if="slug === 'pivot'" :key="route.query.create || route.query.join ? 'room' : 'local'" :is-fullscreen="isFullscreen" @fullscreen="toggleFullscreen" @exit="leave" />
    <LazyTreadLightlyGame v-else-if="slug === 'treadlightly'" @exit="leave" />
    <LazyWaterlooGame v-else-if="slug === 'waterloo'" @exit="leave" />
  </PlayStage>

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
            <Button v-if="online" size="lg" variant="line" icon="mdi:television" :to="route.path + '?create=1&tv=1'">Play on TV</Button>
            <Button v-if="battles.includes(slug)" size="lg" variant="line" icon="mdi:sword-cross" :to="route.path + '?join=PUBLIC'">Join the public battle</Button>
            <Button v-if="online" size="lg" variant="line" icon="mdi:account-multiple-plus" :to="route.path + '?create=1'">Open a room</Button>
          </div>
          <p v-if="saved" class="note">Saved in this browser. Your progress is where you left it.</p>
        </div>
      </div>
    </section>

    <section class="inside" data-on="ink">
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
        </div>
        <div>
          <h2>In the box</h2>
          <div class="contents">
            <span class="sticks"><MatchStick v-for="i in game.maxPlayers || 1" :key="i" /></span>
            <p><b>{{ playerRange(game) }}</b><br>{{ game.company }}</p>
          </div>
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
