<script setup lang="ts">
import { sample } from './look'
import PokerCard from './PokerCard.vue'
import { ALL, BETS, FAMILIES, MIXES, VARIANTS, type Family, type GameId } from './variants'

/** The list of games. A dealer picks one; the lobby may also choose a mix. */
const props = defineProps<{ mixes?: boolean; chosen?: GameId; title: string; closable?: boolean }>()
const emit = defineEmits<{ pick: [id: GameId]; close: [] }>()
const el = ref<HTMLElement>()
const families = (Object.keys(FAMILIES) as Family[]).map(family => ({ name: FAMILIES[family], games: ALL.filter(id => VARIANTS[id].family === family).map(id => ({ id: id as GameId, ...VARIANTS[id], facts: `${sample(id).length} cards · ${BETS[VARIANTS[id].bet].toLowerCase()}` })) }))
const groups = computed(() => [
  ...props.mixes ? [{ name: 'Mixed', games: Object.entries(MIXES).map(([id, mix]) => ({ ...mix, id: id as GameId, facts: `${mix.games.length} games` })) }] : [],
  ...families
])
function key(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !props.closable) return
  event.stopPropagation()
  emit('close')
}
onMounted(() => (el.value?.querySelector<HTMLElement>('.on') ?? el.value?.querySelector<HTMLElement>('.game'))?.focus())
</script>

<template>
  <div ref="el" class="menu" role="dialog" :aria-label="title" @keydown="key">
    <header>
      <h2>{{ title }}</h2>
      <button v-if="closable" aria-label="Close" @click="emit('close')"><Icon name="mdi:close" /></button>
    </header>
    <section v-for="group in groups" :key="group.name">
      <h3>{{ group.name }}</h3>
      <ul>
        <li v-for="game in group.games" :key="game.id">
          <button class="pick" :class="{ on: game.id === chosen }" :aria-pressed="game.id === chosen" @click="emit('pick', game.id)"><span class="fan" aria-hidden="true"><PokerCard v-for="(card, i) in sample(game.id)" :key="i" :card="card" /></span><b>{{ game.name }}</b><small>{{ game.facts }}</small><span class="line">{{ game.line }}</span></button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.menu {
  position: absolute;
  inset: 0;
  z-index: 8;
  overflow-y: auto;
  padding: clamp(14px, 3cqh, 36px) clamp(14px, 4cqw, 64px) 32px;
  background: var(--room);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
h2 {
  font-size: clamp(26px, 3.4cqw, 48px);
}
header button {
  display: grid;
  place-items: center;
  flex: none;
  width: 48px;
  height: 48px;
  font-size: 30px;
}
h3 {
  margin: 24px 0 10px;
  font-size: clamp(18px, 1.7cqw, 26px);
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
  gap: 10px;
}
li {
  display: grid;
}
.pick {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-content: start;
  gap: 2px 12px;
  padding: 12px 14px 14px;
  text-align: left;
  font-size: 16px;
  line-height: 1.3;
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 12px;
}
.pick b {
  grid-area: 1 / 1;
  align-self: end;
  font: 400 19px/1.15 var(--font-display);
}
.pick small {
  grid-area: 2 / 1;
  font: 600 15px/1.2 var(--font-label);
}
.fan {
  --card: 30px;
  grid-area: 1 / 2 / 3 / 3;
  display: flex;
  align-self: start;
}
.fan > * + * {
  margin-left: -17px;
}
.line {
  grid-area: 3 / 1 / 4 / 3;
  margin-top: 6px;
}
.pick.on {
  background: var(--color-sulphur);
}
@media (hover: hover) {
  .pick:hover {
    background: var(--color-sulphur);
  }
}
</style>
