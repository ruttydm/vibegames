<script setup lang="ts">
import { seats } from '~/composables/useGames'
import FeverStage from '~/components/party/shared/FeverStage.vue'
import { newYear } from '~/games/party/protocol'

const games = useGames().getAllGames()
const people = ref(0)
const fits = (n: number) => games.filter(g => seats(g, n))
const sorted = computed(() => people.value
  ? [...fits(people.value), ...games.filter(g => !seats(g, people.value))]
  : games)

// The countdown needs the visitor's own clock, so it starts after mount.
const left = ref(0)
const soon = useState('nye-soon', () => newYear(new Date()) - Date.now() < 32 * 86400000)
let timer: ReturnType<typeof setInterval>
onMounted(() => {
  const tick = () => {
    left.value = Math.max(0, Math.ceil((newYear(new Date()) - Date.now()) / 1000))
  }
  tick()
  timer = setInterval(tick, 1000)
})
onUnmounted(() => clearInterval(timer))
const clock = computed(() => [
  [Math.floor(left.value / 86400), 'days'],
  [Math.floor(left.value / 3600) % 24, 'hours'],
  [Math.floor(left.value / 60) % 60, 'min'],
  [left.value % 60, 'sec']
] as const)

usePageTheme('drawer')
useSiteMeta('Small games, open one and play', 'Free browser games for up to 32 players. Snake, Asteroids, Liquid War, a moon lander, an ant colony, an evolution lab, a tiny Waterloo, a medieval town war, a trench war, a potato war under a hill, a space war on real orbits, a war for your AI agent, pirate poker, an IQ test, a guessing party, chess with too many rules, a Grand Prix for snails, poker for matches, junk that flies from phone to phone and a New Year’s party. No account, no download.')
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      'name': 'VibeGames',
      'url': SITE,
      'potentialAction': {
        '@type': 'SearchAction',
        'target': SITE + '/games?q={search_term_string}',
        'query-input': 'required name=search_term_string'
      }
    })
  }]
})
</script>

<template>
  <div>
    <MatchBoard />
    <section class="wrap tray" aria-label="All games">
      <div class="intro">
        <h1>Small games. Open a box and play.</h1>
        <p>Free, in your browser, with nothing to install and no account to make.</p>
        <PeoplePicker v-model="people" />
        <p class="sr-only" aria-live="polite">{{ people ? fits(people).length + ' games fit' : '' }}</p>
      </div>
      <TransitionGroup name="shuffle">
        <MatchBox
          v-for="(game, i) in sorted"
          :key="game.slug"
          :game="game"
          :dim="!!people && !seats(game, people)"
          :style="{ '--i': i }"
        />
      </TransitionGroup>
    </section>

    <section class="together">
      <div class="wrap cols">
        <div>
          <h2>Got a room code?</h2>
          <p>Every game uses the same box. We’ll take you to the right table.</p>
          <CodeForm />
        </div>
        <div>
          <h2>Play on TV</h2>
          <p>Everyone scans one code, once. Then you go from game to game together, and vote for the next one on your phone.</p>
          <Button to="/tv" size="lg" variant="line" icon="mdi:television">Start on this screen</Button>
        </div>
      </div>
    </section>

    <section v-if="soon" class="nye" data-on="paper">
      <FeverStage hero class="show" />
      <div class="wrap">
        <div class="copy">
          <h2>New Year’s Eve is sorted</h2>
          <p>Midnight Fever is a game show for your living room. The TV hosts, up to ten phones play, and it counts down to midnight with you.</p>
          <p v-if="left" class="clock" role="timer" aria-label="Time until New Year">
            <span v-for="[n, unit] in clock" :key="unit"><b>{{ String(n).padStart(2, '0') }}</b> {{ unit }}</span>
          </p>
          <Button to="/party" size="lg" icon="mdi:party-popper">Open Midnight Fever</Button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tray {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 26px clamp(18px, 2.2vw, 32px);
  padding-block: 18px 64px;
}
.intro {
  grid-column: span 2;
  grid-row: span 2;
  align-self: center;
  padding-right: 24px;
}
h1 {
  font-size: clamp(36px, 5.6vw, 84px);
  max-width: 8.6em;
}
.intro > p {
  font-size: 20px;
  margin: 16px 0 22px;
}
.shuffle-move {
  transition: transform 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}
.together {
  background: var(--color-sulphur);
  padding-block: 64px;
}
.cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 48px clamp(32px, 7vw, 110px);
}
h2 {
  font-size: clamp(26px, 2.6vw, 38px);
}
.cols p {
  margin: 10px 0 20px;
}
.nye {
  position: relative;
  overflow: hidden;
  background: #4a1c9c;
  color: var(--on);
}
.show {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.copy {
  position: relative;
  max-width: 520px;
  padding-block: 72px 110px;
}
.copy h2 {
  font-size: clamp(32px, 3.6vw, 52px);
}
.copy p {
  margin: 16px 0 24px;
}
.clock {
  display: flex;
  gap: 22px;
  font: 500 18px/1 var(--font-label);
}
.clock b {
  display: block;
  font: 400 34px/1.1 var(--font-display);
  font-variant-numeric: tabular-nums;
  min-width: 1.6em;
  color: var(--color-sulphur);
}
@media (max-width: 1100px) {
  .tray {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .intro {
    grid-row: auto;
    padding-block: 12px 10px;
  }
}
@media (max-width: 759px) {
  .cols {
    grid-template-columns: 1fr;
  }
  .show {
    position: static;
    height: 300px;
  }
  .copy {
    padding-block: 28px 56px;
  }
}
@media (max-width: 600px) {
  .tray {
    grid-template-columns: 1fr;
    gap: 30px;
  }
  .intro {
    grid-column: auto;
    padding-right: 0;
  }
}
</style>
