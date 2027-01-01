<script setup lang="ts">
import { GOODS, type Cost } from '~/games/mudcrowns/rules'

/** Things to build, train or learn: what each costs, and why you can't have it yet. */
export interface Card { id: number; name: string; about: string; picture?: string; icon?: string; cost: Cost; locked?: string; short: boolean; note?: string }
defineProps<{ cards: Card[] }>()
const emit = defineEmits<{ pick: [id: number] }>()
const ICONS = ['mdi:food-drumstick', 'mdi:pine-tree', 'mdi:gold', 'mdi:terrain']
</script>

<template>
  <ul class="cards">
    <li v-for="card in cards" :key="card.id">
      <button :disabled="!!card.locked" :class="{ short: card.short && !card.locked }" :title="card.about" @click="emit('pick', card.id)">
        <img v-if="card.picture" :src="card.picture" alt="">
        <Icon v-else :name="card.icon!" class="big" />
        <b>{{ card.name }}</b>
        <span v-if="card.locked" class="why">{{ card.locked }}</span>
        <span v-else class="cost">
          <template v-for="(n, i) in card.cost" :key="i"><span v-if="n"><Icon :name="ICONS[i]!" /><span class="sr-only">{{ GOODS[i] }}</span>{{ n }}</span></template>
        </span>
        <i v-if="card.note">{{ card.note }}</i>
      </button>
    </li>
  </ul>
</template>

<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 6px;
}
button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: 100%;
  min-height: 92px;
  padding: 4px 3px 6px;
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
  background: var(--color-stage-panel);
  font: 15px/1.15 var(--font-label);
  text-align: center;
}
button:hover:enabled {
  border-color: var(--color-sulphur);
}
button:disabled {
  cursor: default;
}
button:disabled img,
button:disabled .big {
  opacity: 0.4;
}
img {
  width: 46px;
  height: 46px;
}
.big {
  margin-block: 7px;
  font-size: 32px;
  color: var(--color-sulphur);
}
b {
  font-weight: 700;
}
.cost {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 6px;
  margin-top: auto;
  color: var(--color-stage-text);
  font-variant-numeric: tabular-nums;
}
.cost span {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.short .cost {
  color: #ff9c8f;
}
.why {
  margin-top: auto;
  color: var(--color-stage-dim);
}
i {
  position: absolute;
  top: 3px;
  right: 3px;
  min-width: 20px;
  padding: 1px 4px;
  border-radius: 3px;
  background: var(--color-sulphur);
  color: var(--color-ink);
  font-style: normal;
  font-weight: 700;
}
@media (max-height: 460px) {
  button {
    min-height: 74px;
  }
  img {
    width: 32px;
    height: 32px;
  }
  .big {
    margin-block: 2px;
    font-size: 28px;
  }
}
</style>
