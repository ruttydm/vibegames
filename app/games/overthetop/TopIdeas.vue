<script setup lang="ts">
import { icon } from './icons'
import { monthName } from './rules'

/** Everything there is to invent: what is possible now comes first. */
export interface Notion { id: number; name: string; about: string; from: number; cost: number; known: boolean; now: boolean; blocked: string; theirs: boolean }
const props = defineProps<{ ideas: Notion[]; busy: number; done: number; money: number; waits: boolean }>()
const emit = defineEmits<{ close: []; invent: [id: number] }>()
const order = (i: Notion) => props.busy === i.id ? 0 : i.known ? 3 : i.now && !i.blocked ? 1 : 2
const sorted = computed(() => [...props.ideas].sort((a, b) => order(a) - order(b) || a.from - b.from))
</script>

<template>
  <section class="shelf panel" aria-label="Ideas">
    <header>
      <h2>Ideas</h2>
      <p>One at a time, and there is no money for all of them. {{ waits ? 'The war waits while you read.' : 'The war goes on while you read.' }}</p>
      <button class="push" aria-label="Close ideas" @click="emit('close')"><img :src="icon('close')" alt="" width="36" height="36"></button>
    </header>
    <ul>
      <li v-for="idea in sorted" :key="idea.id" class="tile" :class="{ known: idea.known, later: !idea.known && (!idea.now || idea.blocked) }">
        <div>
          <h3>{{ idea.name }}</h3>
          <p>{{ idea.about }}</p>
          <p v-if="idea.theirs && !idea.known" class="warn">They have it already.</p>
        </div>
        <span v-if="idea.known" class="state"><img :src="icon('done')" alt="Done" width="36" height="36"></span>
        <span v-else-if="busy === idea.id" class="state busy">Busy<i :style="{ width: done * 100 + '%' }" /></span>
        <span v-else-if="!idea.now" class="state">{{ monthName(idea.from) }} <b>{{ idea.cost }}</b></span>
        <span v-else-if="idea.blocked" class="state">After {{ idea.blocked.toLowerCase() }} <b>{{ idea.cost }}</b></span>
        <button v-else class="push gold" :disabled="busy >= 0 || money < idea.cost" :aria-label="`Invent ${idea.name} for ${idea.cost}`" @click="emit('invent', idea.id)"><img :src="icon('money')" alt="" width="36" height="36">{{ idea.cost }}</button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
ul {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
}
li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 8px;
}
li .push {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 92px;
  font-size: 24px;
}
li p.warn {
  color: #ff9b8a;
}
.state b {
  display: block;
  color: var(--px-gold);
  font-weight: 400;
  font-size: 24px;
  text-align: right;
}
.state {
  position: relative;
  flex: none;
  max-width: 6.5em;
  color: var(--px-dim);
  text-align: right;
}
.later h3,
.known h3 {
  color: var(--px-dim);
}
.busy {
  min-width: 90px;
  padding-bottom: 12px;
  color: var(--px-gold);
}
.busy i {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 6px;
  background: var(--px-gold);
}
</style>
