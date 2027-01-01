<script setup lang="ts">
import DigPic from './DigPic.vue'
import { PARTS, STUFF, type Cost, type Tab } from './rules'

export interface Piece { id: number; known: boolean; can: boolean; cost: Cost; needs: string; fresh: boolean }
/** Everything there is to build. Pick one, and then draw it on the ground. */
const props = defineProps<{ pieces: Piece[]; tab: Tab; stock: number[]; waits: boolean }>()
const emit = defineEmits<{ tab: [tab: Tab]; pick: [part: number]; raze: []; close: [] }>()
const TABS: { id: Tab; name: string; image: string }[] = [
  { id: 'dig', name: 'Ditch', image: 'weapon:spade' }, { id: 'wall', name: 'Walls', image: 'brick' }, { id: 'trap', name: 'Traps', image: 'own:rake' }, { id: 'yard', name: 'Yard', image: 'built:bench' }, { id: 'turret', name: 'Turrets', image: 'turret:nest' }
]
const list = computed(() => props.pieces.filter(({ id }) => PARTS[id]!.tab === props.tab))
const el = useTemplateRef('el')
onMounted(() => el.value?.focus())
const fresh = (tab: Tab) => props.pieces.some(piece => piece.fresh && PARTS[piece.id]!.tab === tab)
</script>

<template>
  <section ref="el" class="build panel" role="dialog" :aria-modal="waits" aria-label="Build" tabindex="-1">
    <nav>
      <button v-for="{ id, name, image } in TABS" :key="id" class="push" :class="{ gold: id === tab }" :aria-pressed="id === tab" @click="emit('tab', id)">
        <DigPic :of="image" :size="2" :max="34" /><span>{{ name }}</span><i v-if="fresh(id)" title="Something new" />
      </button>
      <button class="push red" title="Take something down: you get half back (X)" @click="emit('raze')"><DigPic of="own:raze" :size="2" :max="34" /><span>Take down</span></button>
      <button class="push close" aria-label="Close" @click="emit('close')">✕</button>
    </nav>
    <p class="how">{{ waits ? 'Everything waits while you choose. ' : '' }}Pick something and draw it in the light. Whoever stands near it does the work.</p>
    <ul>
      <li v-for="{ id, known, can, cost, needs, fresh: isNew } in list" :key="id">
        <button class="push" :disabled="!known" :class="{ poor: known && !can }" @click="emit('pick', id)">
          <span class="art"><DigPic :of="PARTS[id]!.icon" :size="2" :max="54" /></span>
          <span class="words">
            <b>{{ PARTS[id]!.name }}<em v-if="isNew">New</em></b>
            <span class="cost">
              <template v-if="!known">From night {{ PARTS[id]!.night }}</template>
              <template v-else>
                <span v-for="(n, s) in cost" v-show="n" :key="s" :class="{ short: stock[s]! < n }"><DigPic :of="'own:' + STUFF[s]" :size="1" />{{ n }}<span class="sr-only"> {{ STUFF[s] }}</span></span>
                <span v-if="!cost.some(Boolean)">Free</span>
                <span v-if="needs" class="short">Needs a {{ needs }}</span>
              </template>
            </span>
            <small>{{ PARTS[id]!.what }}</small>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.build {
  position: absolute;
  right: max(6px, env(safe-area-inset-right));
  bottom: max(6px, env(safe-area-inset-bottom));
  left: max(6px, env(safe-area-inset-left));
  z-index: 4;
  display: flex;
  flex-direction: column;
  max-width: 1180px;
  max-height: min(600px, calc(100% - 12px));
  margin-inline: auto;
  padding: 2px 6px 6px;
  animation: up 0.18s steps(5);
}
@keyframes up {
  from {
    translate: 0 60px;
    opacity: 0;
  }
}
nav {
  display: flex;
  flex: none;
  gap: 4px;
}
nav .push {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 52px;
  padding: 0 8px;
  border-image-source: var(--card);
}
nav .gold {
  border-image-source: var(--gold);
}
nav .red {
  margin-left: auto;
  border-image-source: var(--red);
}
nav .close {
  justify-content: center;
  width: 52px;
}
nav i {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 12px;
  height: 12px;
  background: #a6ee86;
  box-shadow: 0 0 0 3px var(--px-ink);
}
.how {
  flex: none;
  padding: 6px 2px;
  color: var(--px-dim);
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 5px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
li {
  display: grid;
}
li .push {
  display: grid;
  grid-template-columns: 66px 1fr;
  align-items: center;
  gap: 8px;
  padding: 3px 6px 5px 3px;
  border-image-source: var(--card);
}
li .push:disabled {
  border-image-source: var(--grey);
}
.art {
  display: grid;
  place-items: center;
  align-self: stretch;
  min-height: 60px;
  background: #1a132680;
}
.words {
  display: grid;
  gap: 2px;
}
b {
  font: 400 25px/1.1 var(--font-label);
}
em {
  margin-left: 8px;
  padding-inline: 5px;
  background: #a6ee86;
  color: var(--px-ink);
  font: 400 18px/1 var(--font-label);
  text-shadow: none;
}
.cost,
.cost > span {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
}
.cost {
  gap: 0 12px;
  color: var(--px-gold);
  font-size: 22px;
}
.short {
  color: #ff8160;
}
.poor .art {
  opacity: 0.6;
}
small {
  color: var(--px-dim);
  font-size: 18px;
  line-height: 1.1;
  text-shadow: none;
}
@media (max-width: 760px) {
  nav .push {
    flex: 1;
    flex-direction: column;
    justify-content: flex-end;
    gap: 2px;
    min-height: 58px;
    padding: 2px 0;
    font-size: 18px;
  }
  nav .red {
    margin: 0;
  }
  nav .red span {
    display: none;
  }
  nav .close,
  nav .red {
    flex: none;
    justify-content: center;
    width: 44px;
  }
  ul {
    grid-template-columns: 1fr;
  }
}
@media (max-height: 480px) {
  .how {
    display: none;
  }
  nav {
    margin-bottom: 4px;
  }
  nav .push {
    flex-direction: row;
    min-height: 44px;
  }
}
</style>
