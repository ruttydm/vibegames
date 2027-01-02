<script setup lang="ts">
import { GAMES } from '~/catalog'
import FeverStage from '~/components/party/shared/FeverStage.vue'
import { newYear } from '~/games/party/protocol'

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

usePageTheme('table')
useSiteMeta('Free browser games, alone or together', `${GAMES.length} free browser games for one to 32 players. Filter by players, time and kind, and play at once: in your browser, with friends on their phones or on a TV. No account, no download.`)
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
    <section class="wrap hero">
      <div>
        <h1>Small games for right now.</h1>
        <p>Free, in your browser. Nothing to install, no account.</p>
      </div>
      <PlayNow />
    </section>
    <div class="wrap games"><GameFinder heading="h2" /></div>

    <section class="wrap together">
      <h2>Playing with others?</h2>
      <WaysIn />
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
.hero {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px 40px;
  padding-block: clamp(14px, 3vw, 40px) clamp(18px, 2.4vw, 32px);
}
h1 {
  max-width: 11em;
  font-size: clamp(30px, 5.2vw, 68px);
}
.hero p {
  margin-top: 10px;
  font-size: 20px;
}
.games {
  padding-bottom: 72px;
}
.together {
  padding-bottom: 80px;
}
h2 {
  font-size: clamp(26px, 2.6vw, 38px);
}
.together h2 {
  margin-bottom: 20px;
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
@media (max-width: 759px) {
  .show {
    position: static;
    height: 300px;
  }
  .copy {
    padding-block: 28px 56px;
  }
}
@media (max-width: 560px) {
  .hero > div:first-child > p {
    display: none;
  }
  .hero > * {
    width: 100%;
  }
}
</style>
