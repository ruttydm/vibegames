<script setup lang="ts">
import { fits, gearOf, itemOf, piecesOf, type Gear } from '../content/items'
import { CHARTS } from '../content/places'
import { ZONES, type ZoneId } from '../content/zones'
import { affords, pieceAt, powerOf, statsFor, stuffOf } from '../hero'
import { short, useAuralis } from '../play'
import { MOST_PLUS, RARITIES, chanceOf, makeCost, opens, plusCost, statsOf, wearLevel } from '../rules'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** Brunna's anvil: make a piece out of what a land leaves, or work on one you have. */
const game = useAuralis(), desk = useDesk(), { hero, forged } = game, { anvil } = desk
const part = ref<'better' | 'make'>(anvil.value ? 'better' : hero.value.quests.brunna1 && hero.value.quests.brunna1 !== 1 ? 'make' : 'better')
const piece = computed(() => anvil.value === undefined ? undefined : pieceAt(hero.value, anvil.value))
const gear = computed(() => piece.value && gearOf(piece.value.id))
const cost = computed(() => gear.value && piece.value && piece.value.p < MOST_PLUS ? plusCost(gear.value, piece.value.p, stuffOf(gear.value.zone)) : undefined)
const all = computed(() => [...Object.values(hero.value.worn), ...[...hero.value.bag].sort((a, b) => powerOf(statsOf(gearOf(b.id)!, b)) - powerOf(statsOf(gearOf(a.id)!, a)))].filter(one => one && one.p < MOST_PLUS || one?.u === anvil.value))
const gain = computed(() => {
  if (!piece.value || !gear.value) return 0
  const now = hero.value, slot = gear.value.slot
  if (now.worn[slot]?.u !== piece.value.u) return powerOf(statsOf(gear.value, { ...piece.value, p: piece.value.p + 1 })) - powerOf(statsOf(gear.value, piece.value))
  return powerOf(statsFor({ ...now, worn: { ...now.worn, [slot]: { ...piece.value, p: piece.value.p + 1 } } })) - powerOf(statsFor(now))
})
const lands = computed(() => ZONES.filter(zone => zone.id !== 'town' && CHARTS[zone.id] && hero.value.level >= opens(zone.id)))
const land = ref<ZoneId>((lands.value.find(zone => zone.id === hero.value.zone) ?? lands.value.at(-1) ?? ZONES[1]!).id)
const makes = computed(() => piecesOf(land.value).filter((item): item is Gear => item.kind === 'gear' && !item.gift && fits(item, hero.value.who)))
const made = ref<string>()
const plan = computed(() => made.value ? gearOf(made.value) : undefined)
const makes2 = computed(() => plan.value && makeCost(plan.value, stuffOf(plan.value.zone)))
watch(land, () => made.value = undefined)
/** What the anvil says back */
const word = ref<{ text: string; good: boolean; key: number; u: number }>()
const busy = ref(false)
watch(forged, (news) => {
  if (!news) return
  busy.value = false
  const one = pieceAt(hero.value, news.u)
  word.value = { key: Date.now(), good: news.what !== 'bad', u: news.u, text: news.what === 'bad' ? 'It didn’t take. Next time it goes better.' : news.what === 'made' ? `${RARITIES[one?.r ?? 0]}!` : `+${one?.p}!` }
  if (news.what === 'made') anvil.value = news.u
})
function work(ask: Parameters<typeof game.say>[0]) {
  busy.value = true
  word.value = undefined
  game.hear('hammer')
  // The hammer falls three times before you see what it did.
  setTimeout(() => game.say(ask), 620)
  setTimeout(() => busy.value = false, 2500)
}
const need = (id: string, n: number) => `${hero.value.stock[id] ?? 0}/${n}`
const source = (id: string) => {
  const item = itemOf(id)
  return item?.kind === 'material' ? item.name : ''
}
</script>

<template>
  <div class="col">
    <div class="tabs2"><button :class="{ on: part === 'better' }" @click="part = 'better'">Make it better</button><button :class="{ on: part === 'make' }" @click="part = 'make'">Make something new</button></div>

    <template v-if="part === 'better'">
      <p v-if="!piece" class="dim">Put something on the anvil. Every plus makes a piece 5% stronger, up to +{{ MOST_PLUS }}.</p>
      <div v-else-if="gear" class="anvil" :class="{ busy, good: word?.good, bad: word && !word.good }">
        <div class="big" :key="word?.key"><ItemBox as="span" :id="piece.id" :piece="piece" /></div>
        <div class="col tight">
          <h3>{{ gear.name }}<template v-if="piece.p"> +{{ piece.p }}</template></h3>
          <p v-if="word" class="word" :class="word.good ? 'gold' : 'bad'">{{ word.text }}</p>
          <p v-else-if="cost" class="small dim">To +{{ piece.p + 1 }}: <b class="good">+{{ short(gain) }} power</b></p>
          <p v-else class="gold">It can’t get any better.</p>
          <template v-if="cost">
            <div class="needs"><div v-for="[id, n] in cost.items" :key="id" :title="source(id)"><ItemBox as="span" :id="id" :n="need(id, n)" :short="(hero.stock[id] ?? 0) < n" /></div><div><ItemBox as="span" id="gold" :n="short(cost.gold)" :short="hero.gold < cost.gold" /></div></div>
            <p class="small" :class="chanceOf(piece) < 0.6 && !hero.whet ? 'bad' : 'dim'">{{ hero.whet ? 'This one can’t fail' : `${Math.round(chanceOf(piece) * 100)}% goes well` }}</p>
          </template>
        </div>
      </div>
      <div v-if="cost && piece" class="row">
        <button class="b go wide" :disabled="busy || !affords(hero, cost)" @click="work({ do: 'upgrade', u: piece.u })"><Icon name="mdi:hammer" /> {{ busy ? 'Clang…' : `Forge to +${piece.p + 1}` }}</button>
        <button v-if="hero.stock.whetstone && !hero.whet && chanceOf(piece) < 1" class="b" @click="game.say({ do: 'apply', id: 'whetstone' })">Use a whetstone</button>
      </div>
      <p v-if="cost && !affords(hero, cost)" class="small dim">You still need {{ cost.items.filter(([id, n]) => (hero.stock[id] ?? 0) < n).map(([id]) => source(id).toLowerCase()).concat(hero.gold < cost.gold ? ['gold'] : []).join(' and ') }}.</p>
      <div class="grid"><ItemBox v-for="one in all" :key="one!.u" :id="one!.id" :piece="one" :on="one!.u === anvil" @click="anvil = one!.u; word = undefined" /></div>
    </template>

    <template v-else>
      <div class="row tight"><button v-for="zone in lands" :key="zone.id" class="b slim" :class="{ go: land === zone.id }" @click="land = zone.id">{{ zone.name }}</button></div>
      <div class="grid wide"><ItemBox v-for="item in makes" :key="item.id" :id="item.id" :on="made === item.id" :short="wearLevel(item) > hero.level" @click="made = item.id" /></div>
      <div v-if="plan && makes2" class="plank on col">
        <div><h3>{{ plan.name }}</h3><p class="small dim">A {{ plan.slot === 'feet' ? 'pair of boots' : plan.slot === 'head' ? 'hat' : plan.slot }} from level {{ wearLevel(plan) }}. How good it gets, you see when it’s done: about half are plain, one in eight is rare.</p></div>
        <div class="needs"><div v-for="[id, n] in makes2.items" :key="id" :title="source(id)"><ItemBox as="span" :id="id" :n="need(id, n)" :short="(hero.stock[id] ?? 0) < n" /></div><div><ItemBox as="span" id="gold" :n="short(makes2.gold)" :short="hero.gold < makes2.gold" /></div></div>
        <p class="small dim">{{ makes2.items.map(([id]) => source(id)).join(', ') }}</p>
        <button class="b go" :disabled="busy || !affords(hero, makes2)" @click="work({ do: 'make', id: plan.id })"><Icon name="mdi:hammer" /> {{ busy ? 'Clang…' : 'Make it' }}</button>
      </div>
      <p v-else class="dim">Pick what you want. The materials come from the beasts, the herbs and the rocks of that land.</p>
      <div v-if="word && piece && part === 'make'" class="plank fresh"><div class="pic"><ItemBox as="span" :id="piece.id" :piece="piece" /></div><div><p class="word gold">{{ word.text }}</p><p class="small">{{ gearOf(piece.id)?.name }} is in your bag.</p></div></div>
    </template>
  </div>
</template>

<style scoped>
.anvil {
  display: flex;
  gap: 16px;
  align-items: center;
}
.big {
  width: 124px;
  flex: none;
}
.col.tight {
  gap: 7px;
  flex: 1;
  min-width: 0;
}
.busy .big {
  animation: struck 0.21s ease-in 3;
}
@keyframes struck {
  40% {
    transform: translateY(5px) scale(1.04, 0.95);
    filter: brightness(1.7);
  }
}
.good:not(.busy) .big {
  animation: shine 0.7s ease-out;
}
.bad:not(.busy) .big {
  animation: fizzle 0.5s ease-out;
}
@keyframes shine {
  from {
    filter: brightness(2.6) saturate(1.3);
    transform: scale(1.12);
  }
}
@keyframes fizzle {
  20% {
    transform: translateX(-6px);
    filter: grayscale(1);
  }
  60% {
    transform: translateX(5px);
  }
}
.word {
  font: 700 22px/1.1 Almendra, serif;
}
.needs {
  display: flex;
  gap: 7px;
}
.needs > div {
  width: 54px;
}
.grid.wide {
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
}
.fresh {
  display: flex;
  gap: 14px;
  align-items: center;
}
.pic {
  width: 64px;
}
</style>
