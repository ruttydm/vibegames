<script setup lang="ts">
import { RANKS, type Card } from '../auldlangsea/cards'
import PokerCard from './PokerCard.vue'
import type { Rule } from './hands'
import { BETS, variant, type Bet, type VariantId } from './variants'

/** How the game goes and which hand beats which */
const props = defineProps<{ id: VariantId; bet: Bet }>()
const game = computed(() => variant(props.id))
const cards = (text: string): Card[] => text.split(' ').map(card => RANKS.indexOf(card.slice(0, -1)) * 4 + 'shdc'.indexOf(card.at(-1)!))
const HIGH: [name: string, example: string, best: number][] = [
  ['Straight flush', '9h 8h 7h 6h 5h', 5], ['Four of a kind', 'Qs Qh Qd Qc 7s', 4], ['Full house', 'Ks Kh Kc 8d 8s', 5], ['Flush', 'Ac Jc 9c 6c 3c', 5], ['Straight', '8d 7s 6h 5c 4s', 5],
  ['Three of a kind', '5s 5h 5d Kc 9h', 3], ['Two pair', 'Jh Jc 4s 4d As', 4], ['Pair', '10s 10d Kh 7c 2s', 2], ['High card', 'Ah Qs 9d 6c 3h', 1]
]
const LISTS: Record<Rule, { title: string; hands: [string, string, number][] }> = {
  high: { title: 'Best hand first', hands: HIGH },
  short: { title: 'Best hand first', hands: [HIGH[0]!, HIGH[1]!, HIGH[3]!, HIGH[2]!, ['Straight', '9d 8s 7h 6c As', 5], ...HIGH.slice(5, 6), ['Two pair', 'Jh Jc 7s 7d As', 4], ['Pair', '10s 10d Kh 7c 6s', 2], ['High card', 'Ah Qs 9d 7c 6h', 1]] },
  ace5: { title: 'Best low hand first', hands: [['The best there is', '5d 4s 3h 2c As', 5], ['Six-four', '6h 4c 3d 2s Ah', 5], ['Eight-six', '8s 6h 4d 3c 2s', 5], ['A pair loses to any of these', '2s 2h 3d 4c 5h', 2]] },
  eight: { title: 'Best low hand first', hands: [['The best there is', '5d 4s 3h 2c As', 5], ['Seven-six', '7h 6c 4d 2s Ah', 5], ['The worst that counts', '8s 7h 6d 5c 4s', 5], ['Nine or higher: no low', '9s 6h 4d 3c 2s', 0]] },
  deuce7: { title: 'Best low hand first', hands: [['The best there is', '7d 5s 4h 3c 2s', 5], ['Eight-six', '8h 6c 4d 3s 2h', 5], ['Jack low', 'Js 9h 6d 4c 2s', 5], ['A straight is bad', '6s 5h 4d 3c 2s', 0]] },
  badugi: { title: 'Best badugi first', hands: [['The best there is', '4c 3d 2h As', 4], ['Any four beat any three', 'Ks 10h 6d 2c', 4], ['Three cards: two share a suit', '5s 3h 2d 7d', 3], ['Two cards', 'As 4h 9h Ks', 2]] }
}
</script>

<template>
  <div class="rules">
    <ol><li v-for="step in game.how" :key="step">{{ step }}</li></ol>
    <p class="bets"><b>{{ BETS[bet] }}.</b> {{ { no: 'You may bet everything you have, at any time.', pot: 'You may bet as much as there is in the pot.', fixed: 'Every bet has a set size, and there are at most four bets in a round.' }[bet] }}</p>
    <section v-for="rule in game.rules" :key="rule">
      <h3>{{ LISTS[rule].title }}</h3>
      <ul>
        <li v-for="[name, example, best] in LISTS[rule].hands" :key="name"><span class="hand"><PokerCard v-for="(card, i) in cards(example)" :key="card" :card="card" :lit="i < best" /></span>{{ name }}</li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.rules {
  display: grid;
  gap: 18px;
  font-size: 17px;
  line-height: 1.4;
}
ol {
  display: grid;
  gap: 8px;
  padding-left: 1.2em;
  list-style: decimal;
}
h3 {
  margin-bottom: 10px;
  font-size: 19px;
}
ul {
  display: grid;
  gap: 7px;
}
ul li {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 600;
  line-height: 1.2;
}
.hand {
  --card: 31px;
  display: flex;
  gap: 2px;
  flex: 0 0 163px;
}
</style>
