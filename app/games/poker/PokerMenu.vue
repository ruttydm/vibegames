<script setup lang="ts">
import { ALL, FAMILIES, MIXES, VARIANTS, type Family, type GameId } from './variants'

/** The list of games. A dealer picks one; the lobby may also choose a mix. */
const props = defineProps<{ mixes?: boolean; chosen?: GameId; title: string; closable?: boolean }>()
const emit = defineEmits<{ pick: [id: GameId]; close: [] }>()
const el = ref<HTMLElement>()
const families = (Object.keys(FAMILIES) as Family[]).map(family => ({ name: FAMILIES[family], games: ALL.filter(id => VARIANTS[id].family === family).map(id => ({ id: id as GameId, ...VARIANTS[id] })) }))
const groups = computed(() => [
  ...props.mixes ? [{ name: 'Mixed', games: Object.entries(MIXES).map(([id, mix]) => ({ ...mix, id: id as GameId })) }] : [],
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
          <button class="pick" :class="{ on: game.id === chosen }" :aria-pressed="game.id === chosen" @click="emit('pick', game.id)"><b>{{ game.name }}</b><span>{{ game.line }}</span></button>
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
  color: var(--color-ink);
  background: var(--color-drawer);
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
  margin: 20px 0 8px;
  font-size: clamp(18px, 1.7cqw, 26px);
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
  gap: 8px;
}
li {
  display: grid;
}
.pick {
  display: grid;
  align-content: start;
  gap: 4px;
  padding: 11px 14px 13px;
  text-align: left;
  font-size: 16px;
  line-height: 1.3;
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.pick b {
  font: 400 19px/1.15 var(--font-display);
}
.pick.on {
  background: var(--color-sulphur);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}
@media (hover: hover) {
  .pick:hover {
    background: var(--color-sulphur);
  }
}
.menu :focus-visible {
  outline-color: var(--color-ink);
}
</style>
