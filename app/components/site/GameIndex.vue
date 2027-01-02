<script setup lang="ts">
import GuideCrumbs from '~/components/guide/GuideCrumbs.vue'
import type { Category } from '~/types/game'
import { gamePath, playerRange, seats } from '~/composables/useGames'

const props = defineProps<{ category?: Category }>()
const route = useRoute()
const { getAllGames, getGamesByCategory, getAllCategories } = useGames()
const pool = props.category ? getGamesByCategory(props.category.slug) : getAllGames()
const categories = getAllCategories()
const gear = {
  keyboard: ['mdi:keyboard-outline', 'Keyboard'],
  touch: ['mdi:gesture-tap', 'Touch'],
  mouse: ['mdi:mouse', 'Mouse'],
  tv: ['mdi:television', 'TV']
} as const

const text = ref(String(route.query.q || ''))
const people = ref(Math.min(5, Math.max(0, Math.floor(Number(route.query.players)) || 0)))

// Filters live in the URL, so a filtered list can be shared.
watch([text, people], () => navigateTo({
  path: route.path,
  query: { q: text.value.trim() || undefined, players: people.value || undefined }
}, { replace: true }))

const found = computed(() => {
  const q = text.value.trim().toLowerCase()
  return pool.filter(game =>
    (!people.value || seats(game, people.value)) &&
    (!q || [game.title, game.description, game.tagline, ...game.categories].join(' ').toLowerCase().includes(q))
  )
})
function clear() {
  text.value = ''
  people.value = 0
}
const crumbs = computed(() => props.category
  ? [{ name: 'Home', to: '/' }, { name: 'All games', to: '/games' }, { name: `${props.category.name} games` }]
  : [{ name: 'Home', to: '/' }, { name: 'All games' }])
</script>

<template>
  <div class="wrap index">
    <GuideCrumbs :items="crumbs" />
    <h1>{{ category ? category.name + ' games' : 'All games' }}</h1>
    <p v-if="category?.description" class="lead">{{ category.description }}</p>

    <div class="filters">
      <div class="search">
        <label for="find">Find a game</label>
        <input id="find" v-model="text" class="text-field" type="search" placeholder="Try “ants”" autocomplete="off">
      </div>
      <PeoplePicker v-model="people" compact />
      <nav aria-label="Kinds of games">
        <NuxtLink to="/games" :class="{ on: !category }" :aria-current="category ? undefined : 'page'">Everything</NuxtLink>
        <NuxtLink
          v-for="c in categories"
          :key="c.slug"
          :to="'/category/' + c.slug"
          :class="{ on: c.slug === category?.slug }"
          :aria-current="c.slug === category?.slug ? 'page' : undefined"
        >
          {{ c.name }}
        </NuxtLink>
      </nav>
    </div>

    <p class="sr-only" aria-live="polite">{{ found.length }} {{ found.length === 1 ? 'game' : 'games' }}</p>
    <ul v-if="found.length">
      <li v-for="game in found" :key="game.slug">
        <NuxtLink :to="gamePath(game)" class="row">
          <span class="stamp"><GameLabel :game="game" /></span>
          <div class="words">
            <h2>{{ game.title }}</h2>
            <p>{{ game.description }}</p>
          </div>
          <span class="facts">
            <span><Icon name="mdi:account-multiple" /><span><b>{{ playerRange(game) }}</b><br>{{ game.company }}</span></span>
            <span><Icon :name="gear[game.plays[0]!][0]" />{{ game.plays.map(p => p === 'tv' ? 'TV and phones' : gear[p][1]).join(' or ') }}</span>
          </span>
          <Icon name="mdi:arrow-right" class="go" />
        </NuxtLink>
      </li>
    </ul>
    <div v-else class="none">
      <h2>Nothing fits that</h2>
      <p>No game matches those filters. Try a different word or player count.</p>
      <Button @click="clear">Clear filters</Button>
    </div>
  </div>
</template>

<style scoped>
.index {
  padding-block: 24px 80px;
}
h1 {
  font-size: clamp(38px, 5.4vw, 76px);
  margin-bottom: 14px;
}
.lead {
  max-width: 60ch;
  font-size: 20px;
  margin-bottom: 24px;
}
.filters {
  display: grid;
  grid-template-columns: minmax(200px, 360px) auto;
  justify-content: start;
  gap: 20px 40px;
  margin-bottom: 32px;
}
.search label {
  display: block;
  font-weight: 700;
  margin-bottom: 6px;
}
nav {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
nav a {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding-inline: 16px;
  font-weight: 700;
  border: 2px solid var(--on);
  border-radius: 4px;
}
nav a:hover {
  background: var(--chip);
}
nav a.on {
  background: var(--on);
  color: var(--off);
}
li {
  border-top: 2px solid var(--on);
}
li:last-child {
  border-bottom: 2px solid var(--on);
}
.row {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr) 230px 40px;
  align-items: center;
  gap: 16px clamp(20px, 3vw, 44px);
  padding-block: 20px;
}
.stamp {
  border: 6px solid var(--color-paper);
  box-shadow: 0 2px 0 #151a2e40;
  transition: transform 0.2s;
}
.words h2 {
  font-size: clamp(24px, 2.4vw, 34px);
  margin-bottom: 8px;
}
.words p {
  max-width: 62ch;
}
.facts {
  display: grid;
  gap: 10px;
  line-height: 1.25;
}
.facts > span {
  display: flex;
  align-items: center;
  gap: 12px;
}
.facts .iconify {
  font-size: 26px;
  flex: none;
}
.go {
  font-size: 34px;
  transition: transform 0.2s;
}
.row:hover .go {
  transform: translateX(6px);
}
.row:hover .stamp {
  transform: rotate(-2deg);
}
.row:hover h2 {
  text-decoration: underline;
  text-decoration-thickness: 3px;
  text-underline-offset: 5px;
}
.none {
  border-block: 2px solid var(--on);
  padding-block: 48px;
}
.none h2 {
  font-size: 32px;
}
.none p {
  margin: 10px 0 20px;
}
@media (max-width: 1000px) {
  .row {
    grid-template-columns: 200px minmax(0, 1fr);
  }
  .facts {
    grid-column: 2;
    display: flex;
    flex-wrap: wrap;
    gap: 10px 28px;
  }
  .facts br {
    display: none;
  }
  .facts b {
    margin-right: 0.4em;
  }
  .go {
    display: none;
  }
}
@media (max-width: 760px) {
  .filters {
    grid-template-columns: minmax(0, 1fr);
  }
  .row {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .facts {
    grid-column: auto;
  }
}
</style>
