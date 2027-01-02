<script setup lang="ts">
import { GAMES as games, playersOf, roomPathOf } from '~/catalog'
import GuideCrumbs from '~/components/guide/GuideCrumbs.vue'
import { breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const crumbs = [{ name: 'Home', to: '/' }, { name: 'Play together' }]

usePageTheme('sulphur')
useSiteMeta('Play together – online rooms, TV games and public matches', 'Join a friend with a room code, host a game on your TV for phones, or jump into a public match. Free multiplayer games in your browser.')
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        itemListJsonLd('Multiplayer games on VibeGames', games),
        breadcrumbJsonLd(crumbs, '/multiplayer')
      ]
    })
  }]
})
</script>

<template>
  <div>
    <MatchBoard />
    <div class="wrap">
      <section class="find">
        <GuideCrumbs class="wide" :items="crumbs" />
        <h1>Find a match</h1>
        <div>
          <p>Someone sent you a code? Type it here. The code knows which game it’s for.</p>
          <CodeForm />
        </div>
        <div>
          <h2>No code?</h2>
          <p>Join a public match above, or press Play now. You play with whoever is here, and computer players fill the empty places.</p>
        </div>
        <div class="evening">
          <h2>More than one game?</h2>
          <p>Start a game night. Everyone joins once with one code, goes along from game to game and votes for the next. On a TV, open <NuxtLink to="/tv"><u>the TV page</u></NuxtLink> instead.</p>
          <Button to="/night" variant="line" icon="mdi:vote">Start a game night</Button>
        </div>
      </section>

      <section>
        <h2 class="start">Or start your own</h2>
        <ul>
          <li v-for="game in games" :key="game.slug" class="label" :data-on="game.on" :style="{ '--ground': game.ground }">
            <GameLabel :game="game" />
            <div class="copy">
              <h3>{{ game.title }}</h3>
              <p class="range">{{ playersOf(game) }}</p>
              <p>{{ game.together }}</p>
              <Button v-if="game.slug !== 'party' && !game.world" :to="`/games/${game.slug}?create=1&tv=1`" icon="mdi:television">Play on TV</Button>
              <Button :to="roomPathOf(game)" :icon="game.slug === 'party' ? 'mdi:television' : game.world ? 'mdi:play' : 'mdi:account-multiple-plus'">{{ game.slug === 'party' ? 'Play on TV' : game.world ? 'Walk in' : 'Open a room' }}</Button>
            </div>
          </li>
        </ul>
        <p class="note">You get a code as soon as the room opens. Send it to your friends and start when everyone is in. The same code works for every game you play after it.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.find {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  align-items: start;
  gap: 24px clamp(32px, 7vw, 110px);
  padding-block: 28px 64px;
}
.wide,
h1 {
  grid-column: 1 / -1;
}
h1 {
  font-size: clamp(46px, 7.6vw, 112px);
}
.find p {
  font-size: 20px;
}
.find div:first-of-type > p {
  margin-bottom: 22px;
}
.find h2 {
  font-size: 24px;
  margin-bottom: 10px;
}
.start {
  font-size: clamp(28px, 3vw, 44px);
  margin-bottom: 22px;
}
ul {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}
.label {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr);
  border: 7px solid var(--color-paper);
  background: var(--ground);
  color: var(--on);
  overflow: hidden;
}
.label .game-label {
  aspect-ratio: auto;
}
.copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
  padding: 26px 24px 26px 20px;
}
h3 {
  font-size: clamp(22px, 2vw, 30px);
}
.range {
  font: 700 18px/1.3 var(--font-label);
  margin: 6px 0 12px;
}
.copy .btn {
  margin-top: auto;
}
.copy p:last-of-type {
  margin-bottom: 20px;
}
.note {
  padding-block: 24px 72px;
}
@media (max-width: 1150px) {
  .label {
    grid-template-columns: 1fr;
  }
  .label .game-label {
    aspect-ratio: 16 / 9;
  }
}
@media (max-width: 760px) {
  .find,
  ul {
    grid-template-columns: minmax(0, 1fr);
  }
  .find {
    padding-bottom: 48px;
    row-gap: 32px;
  }
}
</style>
