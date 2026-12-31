<script setup lang="ts">
import { handName } from './cards'
import { ISLES } from './chart'
import type { Battle, SeaView } from './engine'
import { look } from './room'
import SeaCard from './SeaCard.vue'

const props = defineProps<{ sea: SeaView; battle: Battle; me: number; done: boolean }>()
const name = (who: number) => who === props.me ? 'You' : who < 0 ? 'The mermaids' : props.sea.captains.find(({ id }) => id === who)?.name ?? 'Nobody'
const does = (who: number, one: string, many: string) => `${name(who)} ${who === props.me || who < 0 ? many : one}`
const title = computed(() => {
  const { battle } = props, [holder, ...raiders] = battle.sides, isle = ISLES[battle.isle]!.name, result = battle.result!
  if (!result.quiet) return `${raiders.length > 1 ? 'Brawl' : 'Battle'} for ${isle}`
  if (holder!.state === 'fled') return `${name(holder!.who)} fled. ${does(result.winner, 'takes', 'take')} ${isle}`
  return `${raiders.map(side => name(side.who)).join(' and ')} turned back. ${does(result.winner, 'keeps', 'keep')} ${isle}`
})
const outcome = computed(() => {
  const { winner, taken, coins, bonus, lost } = props.battle.result!
  const gold = coins + bonus
  return [
    `${taken ? does(winner, 'takes', 'take') : does(winner, 'holds', 'hold')} ${ISLES[props.battle.isle]!.name}`,
    gold ? `${gold} ${gold === 1 ? 'doubloon' : 'doubloons'} won` : '',
    lost ? `${lost} ${lost === 1 ? 'ship' : 'ships'} lost in the fight` : ''
  ].filter(Boolean).join(', ')
})
</script>

<template>
  <div class="battle" role="status">
    <h2>{{ title }}</h2>
    <template v-if="!battle.result!.quiet">
      <p v-if="battle.bet" class="bet">Bet: {{ battle.bet }}{{ battle.doubled ? ', doubled' : '' }}</p>
      <ul>
        <template v-for="side in battle.sides" :key="side.who">
          <li v-if="side.state === 'in'" :data-on="look(side.who).on" :style="{ '--ink': look(side.who).ink }" :class="{ won: done && battle.result!.winner === side.who, lost: done && battle.result!.winner !== side.who }">
            <p class="who"><Icon :name="look(side.who).icon" /> <b>{{ name(side.who) }}</b> <span>{{ side.ships }} {{ side.ships === 1 ? 'ship' : 'ships' }}</span></p>
            <p class="cards">
              <SeaCard v-for="card in side.cards" :key="card" :card="card" :lit="done && side.hand!.best.includes(card)" />
              <template v-if="side.extra?.length"><span class="plus">+</span><SeaCard v-for="card in side.extra" :key="card" :card="card" :lit="done && side.hand!.best.includes(card)" /></template>
            </p>
            <p class="hand">{{ handName(side.hand!) }}</p>
          </li>
        </template>
      </ul>
      <p class="outcome">{{ done ? outcome : '…' }}</p>
    </template>
  </div>
</template>

<style scoped>
.battle {
  width: min(100%, 1000px);
  padding: clamp(12px, 2.4cqmin, 28px);
  background: var(--color-stage);
  color: var(--color-stage-text);
  border: 3px solid var(--color-paper);
  border-radius: 4px;
  text-align: center;
  animation: rise 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
}
@keyframes rise {
  from {
    transform: translateY(30px);
    opacity: 0;
  }
}
h2 {
  font-size: clamp(20px, 5cqmin, 44px);
}
.bet {
  margin-top: 4px;
  color: var(--color-sulphur);
  font-weight: 700;
  font-size: clamp(16px, 2.6cqmin, 26px);
}
ul {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 12px;
}
li {
  flex: 1 1 150px;
  max-width: 460px;
  padding: 8px;
  background: var(--ink);
  color: var(--on);
  border-radius: 4px;
  transition: opacity 0.3s, transform 0.3s;
}
li.lost {
  opacity: 0.5;
}
li.won {
  transform: scale(1.03);
  outline: 4px solid var(--color-sulphur);
  outline-offset: 2px;
}
.who {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0 6px;
  line-height: 1.2;
  font-size: clamp(16px, 2.6cqmin, 26px);
}
.cards {
  --card: clamp(34px, 7.6cqmin, 80px);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-block: 8px;
}
.plus {
  font: 400 20px/1 var(--font-display);
}
.hand {
  font-weight: 700;
  font-size: clamp(16px, 2.6cqmin, 26px);
  line-height: 1.2;
}
.outcome {
  margin-top: 12px;
  font-weight: 700;
  font-size: clamp(17px, 3cqmin, 30px);
  line-height: 1.25;
}
</style>
