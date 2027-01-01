<script setup lang="ts">
import { sketch } from './art'
import { icon } from './icons'
import { HIGHEST, IDEAS } from './rules'
import type { town } from './town'

/** The town behind the front: seven kinds of buildings, a new one or a bigger one. */
defineProps<{ list: ReturnType<typeof town>; side: number; money: number; here: boolean; earns: number; loan: number; crews: number; waits: boolean }>()
const emit = defineEmits<{ close: []; build: [slot: number, kind: number] }>()
</script>

<template>
  <section class="shelf panel town" aria-label="Build">
    <header>
      <h2>Build</h2>
      <p>{{ !crews ? 'Both building crews are busy.' : here ? 'A new one goes on the place you picked.' : 'Tap a place behind your front to pick where.' }} {{ waits ? 'The war waits.' : 'The war goes on.' }}</p>
      <button class="push" aria-label="Close the build list" @click="emit('close')"><img :src="icon('close')" alt="" width="36" height="36"></button>
    </header>
    <ul>
      <li v-for="b in list" :key="b.kind" class="tile" :class="{ none: !b.count }">
        <img class="sketch" :src="sketch(b.kind, side, b.top)" alt="" width="72" height="72">
        <div class="what">
          <h3>{{ b.name }} <small v-if="b.count">×{{ b.count }}</small></h3>
          <p>{{ b.about }}</p>
          <p v-if="b.kind === 0 && (earns || loan)" class="earns">+{{ earns.toFixed(1) }} every second<template v-if="loan >= 0.05">, and +{{ loan.toFixed(1) }} from friends overseas</template></p>
        </div>
        <p v-if="b.locked" class="locked"><img :src="icon('lock')" alt="" width="18" height="18"> First invent {{ IDEAS[b.idea!]!.name.toLowerCase() }}</p>
        <div v-else class="deals">
          <button class="push gold" :disabled="!crews || b.place < 0 || money < b.cost" :aria-label="`New ${b.name.toLowerCase()} for ${b.cost}`" @click="emit('build', b.place, b.kind)">{{ b.place < 0 ? 'No room' : 'New' }} <b v-if="b.place >= 0">{{ b.cost }}</b><i v-if="b.gain">+{{ b.gain.toFixed(1) }}</i></button>
          <button v-if="b.count" class="push" :disabled="!crews || b.better < 0 || money < b.upCost" :aria-label="b.better < 0 ? 'Nothing to make bigger' : `Make one bigger, to level ${b.next}, for ${b.upCost}`" @click="emit('build', b.better, b.kind)">
            <template v-if="b.better >= 0">Level {{ b.next }} <b>{{ b.upCost }}</b><i v-if="b.upGain">+{{ b.upGain.toFixed(1) }}</i></template>
            <template v-else>{{ b.busy ? 'Busy' : 'Done' }}</template>
          </button>
          <span class="pips" role="img" :aria-label="`${b.steps} levels in all`"><i v-for="n in Math.min(b.steps, HIGHEST * 3)" :key="n" /></span>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
ul {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
}
li {
  display: grid;
  grid-template-columns: 72px 1fr;
  align-content: start;
  gap: 4px 12px;
  padding: 4px 8px 6px;
}
.none .sketch {
  filter: grayscale(1) brightness(0.75);
}
.sketch {
  align-self: end;
}
small {
  color: var(--px-gold);
  font-size: 20px;
}
.earns {
  color: var(--px-gold) !important;
}
.deals,
.locked {
  grid-column: 1 / -1;
}
.deals {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.locked {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  color: var(--px-dim);
}
.deals .push {
  min-height: 44px;
  padding-inline: 8px;
}
.push b {
  margin-left: 6px;
  font-weight: 400;
  font-size: 24px;
}
.push:not(.gold):enabled b {
  color: var(--px-gold);
}
.push i {
  margin-left: 6px;
  font-style: normal;
}
.pips {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 3px;
  min-width: 60px;
}
.pips i {
  width: 6px;
  height: 12px;
  background: var(--px-gold);
  box-shadow: inset 0 -3px 0 #b06f14;
}
@media (min-width: 900px) {
  .town {
    right: auto;
    width: min(740px, 62%);
  }
}
</style>
