<script setup lang="ts">
const { getAllGames, getAllCategories, getGamesByCategory } = useGames()
// Kinds instead of games: the footer keeps its size while the catalog grows.
const kinds = getAllCategories().filter(kind => getGamesByCategory(kind.slug).length)
</script>

<template>
  <footer data-on="paper">
    <div class="wrap inner">
      <div class="us">
        <NuxtLink to="/" class="home" aria-label="VibeGames home"><SiteWordmark /></NuxtLink>
        <p>Free games that run in your browser. No account needed.</p>
      </div>
      <nav aria-labelledby="footer-kinds">
        <h2 id="footer-kinds">Kinds of games</h2>
        <ul class="kinds">
          <li v-for="kind in kinds" :key="kind.slug"><NuxtLink :to="`/category/${kind.slug}`">{{ kind.name }}</NuxtLink></li>
        </ul>
      </nav>
      <nav aria-labelledby="footer-play">
        <h2 id="footer-play">Play</h2>
        <ul>
          <li><NuxtLink to="/games">All {{ getAllGames().length }} games</NuxtLink></li>
          <li><NuxtLink to="/multiplayer">Play together</NuxtLink></li>
          <li><NuxtLink to="/tv">Play on TV</NuxtLink></li>
          <li><NuxtLink to="/party">Midnight Fever</NuxtLink></li>
        </ul>
      </nav>
      <nav aria-labelledby="footer-site">
        <h2 id="footer-site">VibeGames</h2>
        <ul>
          <li><NuxtLink to="/about">About</NuxtLink></li>
          <li><NuxtLink to="/me">Your page</NuxtLink></li>
          <li><a href="https://github.com/ruttydm/vibegames" target="_blank" rel="noopener">Source on GitHub</a></li>
        </ul>
      </nav>
    </div>
  </footer>
</template>

<style scoped>
footer {
  background: var(--color-striker);
  color: var(--color-paper);
}
.inner {
  display: grid;
  grid-template-columns: 1fr auto auto auto;
  gap: 32px clamp(36px, 6vw, 96px);
  padding-block: 48px max(48px, env(safe-area-inset-bottom));
}
.home {
  display: inline-block;
  font-size: 22px;
}
p {
  margin-top: 14px;
  max-width: 28ch;
}
h2 {
  margin-bottom: 8px;
  font: 700 18px/1.3 var(--font-label);
  letter-spacing: 0;
  color: var(--color-sulphur);
}
.kinds {
  display: grid;
  grid: repeat(4, auto) / auto-flow auto;
  column-gap: 32px;
}
li a {
  display: block;
  padding-block: 5px;
}
li a:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
@media (max-width: 860px) {
  .inner {
    grid-template-columns: 1fr 1fr;
    gap: 28px 20px;
    padding-block: 36px max(36px, env(safe-area-inset-bottom));
  }
  .us,
  nav:first-of-type {
    grid-column: 1 / -1;
  }
  /* The same two columns as the lists below it */
  .kinds {
    grid-auto-columns: 1fr;
    column-gap: 20px;
  }
  li a {
    padding-block: 9px;
  }
}
</style>
