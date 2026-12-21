<script setup lang="ts">
import { gamePath } from '~/composables/useGames'

const games = useGames().getAllGames()
</script>

<template>
  <footer class="striker" data-on="paper">
    <div class="wrap inner">
      <div>
        <NuxtLink to="/" aria-label="VibeGames home"><SiteWordmark /></NuxtLink>
        <p>Free games that run in your browser. No account needed.</p>
      </div>
      <nav aria-label="Games">
        <NuxtLink v-for="game in games" :key="game.slug" :to="gamePath(game)">{{ game.title }}</NuxtLink>
      </nav>
      <nav aria-label="Site">
        <NuxtLink to="/games">All games</NuxtLink>
        <NuxtLink to="/multiplayer">Play together</NuxtLink>
        <NuxtLink to="/about">About</NuxtLink>
        <a href="https://github.com/ruttydm/vibegames" target="_blank" rel="noopener">Source on GitHub</a>
      </nav>
    </div>
  </footer>
</template>

<style scoped>
footer {
  color: var(--color-paper);
}
.inner {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 32px clamp(40px, 8vw, 120px);
  padding-block: 48px max(48px, env(safe-area-inset-bottom));
}
p {
  margin-top: 14px;
  max-width: 28ch;
}
nav {
  display: grid;
  align-content: start;
}
nav a {
  padding-block: 5px;
}
nav a:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
@media (max-width: 760px) {
  .inner {
    grid-template-columns: 1fr 1fr;
    gap: 28px 20px;
  }
  .inner > div {
    grid-column: 1 / -1;
  }
  nav a {
    padding-block: 9px;
  }
}
</style>
