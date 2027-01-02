<script setup lang="ts">
import { CATEGORIES, GAMES, gamePath, type CategorySlug, type Game } from '~/catalog'
import { ANY, find, queryOf, SORTS, TIMES, wishOf, type Wish } from '~/catalog/find'

/**
 * Every game, with the questions people choose by: a word, how many they are, how long they have and what kind they like. The answer
 * lives in the address, so a list can be shared and the back button finds it again.
 */
const props = defineProps<{ /** The page is about this kind */ kind?: CategorySlug; /** Only these */ games?: readonly Game[]; /** Where a card goes, when that isn't the page of the game */ to?: (game: Game) => string; heading?: 'h2' | 'h3' }>()
const route = useRoute()
const { data: charts } = useCharts()
const kinds = CATEGORIES.map(({ slug }) => slug)
const pool = props.games ?? GAMES
const wish = reactive<Wish>({ ...wishOf(route.query, kinds), ...props.kind && { kind: props.kind } })
const found = computed(() => find(pool, wish, charts.value))
const asks = computed(() => !!(wish.text.trim() || wish.people || wish.time || (wish.kind && !props.kind)))

watch(wish, () => {
  // A page about one kind is an address of its own.
  if (props.kind && wish.kind !== props.kind) return navigateTo({ path: wish.kind ? `/category/${wish.kind}` : '/games', query: queryOf({ ...wish, kind: '' }) })
  void navigateTo({ path: route.path, query: queryOf({ ...wish, kind: props.kind ? '' : wish.kind }) }, { replace: true })
})
// The logo and the menu lead to the same page without a question.
watch(() => route.query, (query) => {
  const asked = { ...wishOf(query, kinds), ...props.kind && { kind: props.kind } }
  if (JSON.stringify(queryOf(asked)) !== JSON.stringify(queryOf(wish))) Object.assign(wish, asked)
})
const clear = () => Object.assign(wish, { ...ANY, kind: props.kind ?? '', sort: wish.sort })
const link = (game: Game) => (props.to ?? gamePath)(game)
const pick = () => navigateTo(link(found.value[Math.floor(Math.random() * found.value.length)]!))
</script>

<template>
  <section class="finder" aria-label="Find a game">
    <div class="bar" role="search">
      <label class="search">
        <Icon name="mdi:magnify" />
        <span class="sr-only">Search the games</span>
        <input v-model="wish.text" type="search" :placeholder="`Search ${pool.length} games`" autocomplete="off" enterkeyhint="search">
      </label>
      <fieldset>
        <legend class="sr-only">How many are you?</legend>
        <Icon name="mdi:account-multiple" />
        <button v-for="n in 5" :key="n" type="button" :aria-pressed="wish.people === n" :aria-label="n === 5 ? '5 or more' : String(n)" @click="wish.people = wish.people === n ? 0 : n">{{ n === 5 ? '5+' : n }}</button>
      </fieldset>
      <div class="menus">
        <label :class="{ set: wish.time }">
          <span class="sr-only">Time</span>
          <select v-model="wish.time"><option :value="0">Any time</option><option v-for="[most, name] in TIMES" :key="name" :value="most">{{ name }}</option></select>
          <Icon name="mdi:chevron-down" />
        </label>
        <label :class="{ set: wish.kind }">
          <span class="sr-only">Kind of game</span>
          <select v-model="wish.kind"><option value="">Any kind</option><option v-for="one in CATEGORIES" :key="one.slug" :value="one.slug">{{ one.name }}</option></select>
          <Icon name="mdi:chevron-down" />
        </label>
        <label :class="{ set: wish.sort !== 'liked' }">
          <span class="sr-only">Order</span>
          <select v-model="wish.sort"><option v-for="(name, key) in SORTS" :key="key" :value="key">{{ name }}</option></select>
          <Icon name="mdi:chevron-down" />
        </label>
      </div>
    </div>
    <div class="line">
      <p role="status">{{ asks ? found.length === 1 ? '1 game fits' : `${found.length} games fit` : 'All games' }}</p>
      <button v-if="asks" type="button" class="clear" @click="clear">Clear</button>
      <button v-if="found.length > 1" type="button" class="pick" @click="pick"><Icon name="mdi:shuffle-variant" />Pick one for me</button>
    </div>
    <TransitionGroup v-if="found.length" tag="ul" name="shuffle" class="cards">
      <li v-for="game in found" :key="game.slug"><GameCard :game="game" :to="link(game)" :heading="heading" /></li>
    </TransitionGroup>
    <div v-else class="none">
      <h2>Nothing fits all of that</h2>
      <p>Try another word, more time or fewer wishes.</p>
      <Button @click="clear">Show all games</Button>
    </div>
  </section>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.search,
fieldset,
.menus label {
  position: relative;
  display: flex;
  align-items: center;
  height: 50px;
  color: var(--field-on);
  background: var(--field);
  border: 2px solid var(--on);
  border-radius: 8px;
}
.search {
  flex: 1 1 260px;
  gap: 10px;
  padding-left: 14px;
}
.iconify {
  flex: none;
  font-size: 23px;
}
input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding-right: 12px;
  font-weight: 600;
  background: none;
  outline: none;
}
input::placeholder {
  color: var(--hint);
  opacity: 1;
}
.search:focus-within,
.menus label:focus-within {
  outline: 3px solid var(--on);
  outline-offset: 3px;
}
fieldset {
  padding-left: 12px;
  overflow: hidden;
}
fieldset .iconify {
  margin-right: 10px;
}
fieldset button {
  min-width: 46px;
  height: 100%;
  padding-inline: 8px;
  font: 400 17px/1 var(--font-display);
  border-left: 2px solid var(--on);
}
fieldset button:hover {
  background: var(--chip);
}
fieldset button:focus-visible {
  outline-offset: -5px;
}
fieldset [aria-pressed='true'],
.menus .set {
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.menus {
  display: flex;
  gap: 10px;
}
select {
  height: 100%;
  padding: 0 36px 0 14px;
  font-weight: 700;
  color: inherit;
  background: none;
  outline: none;
  appearance: none;
  cursor: pointer;
}
option {
  color: var(--color-ink);
  background: var(--color-paper);
}
.menus .iconify {
  position: absolute;
  right: 9px;
  pointer-events: none;
}
.line {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 56px;
  font-weight: 700;
}
.line button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
}
.line button:hover,
.clear {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.pick {
  margin-left: auto;
}
.none {
  padding-block: 32px 48px;
}
.none h2 {
  font-size: 30px;
}
.none p {
  margin: 8px 0 20px;
}
.shuffle-move {
  transition: transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1);
}
@media (max-width: 680px) {
  .bar {
    gap: 8px;
  }
  .search,
  fieldset {
    flex: 1 1 100%;
  }
  fieldset button {
    flex: 1;
    min-width: 0;
  }
  /* Three menus fit side by side on most phones, and slide on the smallest. */
  .menus {
    flex: 1;
    min-width: 0;
    gap: 8px;
  }
  .menus label {
    flex: 1 1 0;
    min-width: 0;
  }
  select {
    width: 100%;
    padding: 0 26px 0 10px;
    text-overflow: ellipsis;
  }
  .menus .iconify {
    right: 4px;
  }
  .line {
    min-height: 50px;
  }
}
</style>
