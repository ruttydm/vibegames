<script setup lang="ts">
import { GAMES as games, roomPathOf } from '~/catalog'
import GuideCrumbs from '~/components/guide/GuideCrumbs.vue'
import { breadcrumbJsonLd, itemListJsonLd } from '~/guides/render'

const crumbs = [{ name: 'Home', to: '/' }, { name: 'Play together' }]

usePageTheme('table')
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
  <div class="wrap together">
    <div>
      <GuideCrumbs :items="crumbs" />
      <h1>Play together</h1>
    </div>
    <WaysIn />
    <MatchBoard />
    <section>
      <h2>Open a room for one game</h2>
      <p>Tap a game and you get its code. Send it to your friends and start when everybody is in; it keeps working for every game after it.</p>
      <GameFinder :to="roomPathOf" />
    </section>
  </div>
</template>

<style scoped>
.together {
  display: grid;
  gap: clamp(44px, 5vw, 72px);
  padding-block: clamp(14px, 2.4vw, 32px) 80px;
}
h1 {
  margin-bottom: -20px;
  font-size: clamp(36px, 5.4vw, 72px);
}
h2 {
  font-size: clamp(26px, 2.6vw, 38px);
}
section > p {
  max-width: 62ch;
  margin: 10px 0 20px;
}
</style>
