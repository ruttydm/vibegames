<script setup lang="ts">
import { fits, gearOf } from '../content/items'
import { zoneOf } from '../content/zones'
import { MOST_PLUS, RARITIES, SET_BONUS, sellPrice, statsOf, wearLevel, type Piece, type Stats } from '../rules'
import { powerOf, scrapWorth, setsOf } from '../hero'
import { useAuralis } from '../play'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** One piece up close: what it does, next to what you wear there now. */
const props = defineProps<{ piece: Piece }>()
const emit = defineEmits<{ close: [] }>()
const game = useAuralis(), desk = useDesk(), { hero, guest } = game
const gear = computed(() => gearOf(props.piece.id)!)
const worn = computed(() => hero.value.worn[gear.value.slot])
const isWorn = computed(() => worn.value?.u === props.piece.u)
const LINES: [key: keyof Stats, name: string, part?: 1][] = [['attack', 'Attack'], ['health', 'Health'], ['armour', 'Armour'], ['mana', 'Mana'], ['luck', 'Luck', 1], ['haste', 'Speed', 1]]
const lines = computed(() => {
  const mine = statsOf(gear.value, props.piece), other = worn.value && !isWorn.value ? statsOf(gearOf(worn.value.id)!, worn.value) : undefined
  return LINES.filter(([key]) => mine[key] || other?.[key]).map(([key, name, part]) => {
    const show = (n: number) => part ? `${(n * 100).toFixed(1)}%` : String(Math.round(n)), gap = mine[key] - (other?.[key] ?? 0)
    return { name, now: show(mine[key]), gap: other && Math.abs(gap) > (part ? 0.0005 : 0.5) ? { good: gap > 0, text: (gap > 0 ? '+' : '−') + show(Math.abs(gap)) } : undefined }
  })
})
const no = computed(() => !fits(gear.value, hero.value.who) ? 'Your class can’t use this.' : hero.value.level < wearLevel(gear.value) ? `From level ${wearLevel(gear.value)}.` : '')
const better = computed(() => !isWorn.value && (!worn.value || powerOf(statsOf(gear.value, props.piece)) > powerOf(statsOf(gearOf(worn.value.id)!, worn.value))))
const set = computed(() => setsOf(hero.value).get(gear.value.zone) ?? 0)
function act(what: 'wear' | 'doff' | 'sell' | 'scrap') {
  if (what === 'wear') game.say({ do: 'wear', u: props.piece.u })
  else if (what === 'doff') game.say({ do: 'doff', slot: gear.value.slot })
  else game.say({ do: what, list: [props.piece.u] })
  game.hear(what === 'sell' ? 'coins' : 'wear')
  emit('close')
}
function improve() {
  desk.anvil.value = props.piece.u
  desk.open('forge')
}
function offer() {
  desk.offering.value = { u: props.piece.u }
  desk.together.value = 'market'
  desk.open('together')
}
</script>

<template>
  <div class="card">
    <div class="top">
      <div class="pic"><ItemBox :id="piece.id" as="span" :piece="piece" /></div>
      <div class="grow">
        <h3>{{ gear.name }}<template v-if="piece.p"> +{{ piece.p }}</template></h3>
        <p class="small" :class="'q' + piece.r">{{ RARITIES[piece.r] }} {{ gear.slot }}<span class="dim">, {{ zoneOf(gear.zone).name }}</span></p>
      </div>
      <button class="shut" aria-label="Close" @click="emit('close')"><Icon name="mdi:close" /></button>
    </div>
    <div class="stats"><div v-for="line in lines" :key="line.name"><span>{{ line.name }}</span><b>{{ line.now }} <em v-if="line.gap" :class="line.gap.good ? 'good' : 'bad'">{{ line.gap.text }}</em></b></div></div>
    <p v-if="gear.about" class="gold small">{{ gear.about }}</p>
    <p v-else class="small dim">Set of this land, you wear {{ set }}: {{ SET_BONUS.map(([n, text]) => `${n} give ${text}`).join(', ') }}.</p>
    <p v-if="no" class="small bad">{{ no }}</p>
    <div class="row">
      <button v-if="isWorn" class="b" @click="act('doff')">Take off</button>
      <button v-else-if="!no" class="b" :class="{ go: better }" @click="act('wear')">Wear it</button>
      <button v-if="piece.p < MOST_PLUS" class="b" @click="improve">Improve</button>
      <template v-if="!isWorn">
        <button class="b" @click="act('sell')">Sell, {{ sellPrice(gear, piece) }} gold</button>
        <button class="b" @click="act('scrap')">Take apart, {{ scrapWorth(piece) }} bits</button>
        <button v-if="!guest && !piece.b" class="b" @click="offer">To the market</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.top {
  display: flex;
  gap: 12px;
  align-items: center;
}
.pic {
  width: 64px;
  flex: none;
}
.grow {
  flex: 1;
  min-width: 0;
}
.shut {
  width: 40px;
  height: 40px;
  align-self: flex-start;
  margin: -8px -8px 0 0;
  font-size: 22px;
  color: var(--dim);
}
em {
  font-style: normal;
  font-size: 14px;
}
.q1 {
  color: var(--r1);
}
.q2 {
  color: var(--r2);
}
.q3 {
  color: var(--r3);
}
</style>
