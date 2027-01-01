<script setup lang="ts">
import DigPic from './DigPic.vue'
import type { Choice } from './words'

/** Three cards, of which you take one. */
defineProps<{ hand: Choice[]; more: number; waits: boolean; keys: boolean }>()
const emit = defineEmits<{ take: [n: number]; close: [] }>()
/** The panel gets the focus and not the first card, or the space bar would pick it for you. */
const el = useTemplateRef('el')
onMounted(() => el.value?.focus())
</script>

<template>
  <section ref="el" class="picks panel" role="dialog" :aria-modal="waits" aria-label="Pick a card" tabindex="-1">
    <header>
      <h2>Pick one</h2>
      <p>{{ waits ? 'Everything waits for you.' : 'The others go on. You can also pick later.' }}{{ more ? ` ${more} more after this.` : '' }}</p>
      <button v-if="!waits" class="push" aria-label="Later" @click="emit('close')">✕</button>
    </header>
    <ol>
      <li v-for="(card, n) in hand" :key="card.name + n">
        <button class="push" :class="{ gold: card.gold }" @click="emit('take', n)">
          <span class="art"><DigPic :of="card.image" :size="3" :max="66" /></span>
          <span class="words">
            <small>{{ card.tag }}</small>
            <b>{{ card.name }}</b>
            <span>{{ card.text }}</span>
            <em v-if="card.more">{{ card.more }}</em>
          </span>
          <kbd v-if="keys">{{ n + 1 }}</kbd>
        </button>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.picks {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  z-index: 4;
  width: min(900px, calc(100% - 12px));
  max-height: calc(100% - 12px);
  overflow-y: auto;
  padding: 2px 8px 8px;
  animation: in 0.22s steps(5);
}
@keyframes in {
  from {
    translate: -50% calc(-50% + 40px);
    opacity: 0;
  }
}
header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 16px;
}
h2 {
  color: var(--px-gold);
  font-size: 34px;
}
header p {
  flex: 1;
  color: var(--px-dim);
}
header .push {
  width: 44px;
  height: 44px;
  text-align: center;
}
ol {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 8px;
}
li {
  display: grid;
}
li .push {
  display: flex;
  flex-direction: column;
  padding: 8px 8px 10px;
  border-image-source: var(--card);
}
li .gold {
  border-image-source: var(--gold);
}
.art {
  display: grid;
  place-items: center;
  height: 78px;
  margin: -2px -2px 8px;
  background: #1a132680;
}
.gold .art {
  background: #fff6e0a0;
}
.words {
  display: grid;
  gap: 3px;
  line-height: 1.1;
}
small {
  color: var(--px-dim);
  font-size: 18px;
}
b {
  font: 400 28px/1.05 var(--font-label);
}
.words span {
  font-size: 21px;
}
em {
  margin-top: 4px;
  color: #a6ee86;
  font-style: normal;
}
.gold small,
.gold em {
  color: #5b3d0a;
}
kbd {
  position: absolute;
  top: 2px;
  left: 2px;
  min-width: 24px;
  background: var(--px-gold);
  color: var(--px-ink);
  font: 400 20px/24px var(--font-label);
  text-align: center;
  text-shadow: none;
}
@media (max-width: 640px) {
  ol {
    grid-template-columns: 1fr;
    gap: 5px;
  }
  li .push {
    display: grid;
    grid-template-columns: 92px 1fr;
    align-items: center;
    gap: 10px;
    padding: 4px 6px;
  }
  .art {
    align-self: stretch;
    height: auto;
    min-height: 70px;
    margin: 0;
  }
}
@media (max-height: 480px) {
  .art {
    height: 52px;
    margin-bottom: 4px;
  }
  h2 {
    font-size: 26px;
  }
  .words span {
    font-size: 18px;
  }
}
</style>
