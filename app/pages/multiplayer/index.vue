<script setup lang="ts">
import { roomPathOf } from '~/catalog'

usePageTheme('table')
useSiteMeta('Play together', 'Join a friend with a room code, play on a TV with your phones, or open a room yourself. Alone? Join a public match that starts within seconds. Free in your browser.')
</script>

<template>
  <div class="wrap together">
    <h1>Play together</h1>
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
