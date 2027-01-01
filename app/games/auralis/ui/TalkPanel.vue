<script setup lang="ts">
import { itemOf } from '../content/items'
import { SIGHTS, folkOf, type Quest } from '../content/story'
import { asks, hello, later, offers, ready, rewardOf, running } from '../errands'
import { short, stepNow, useAuralis } from '../play'
import { LAUREL_SHOP } from '../rules'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** Somebody to talk to: what they say, what they want, and what they can do for you. */
const game = useAuralis(), desk = useDesk(), { hero } = game, { talking } = desk
const folk = computed(() => folkOf(talking.value ?? ''))
const asked = ref<number>()
const quest = ref<Quest>()
watch(talking, () => asked.value = quest.value = undefined)
const mine = computed(() => folk.value ? { ready: ready(hero.value, folk.value.id), offers: offers(hero.value, folk.value.id), later: later(hero.value, folk.value.id), running: running(hero.value).filter(one => one.who === folk.value!.id) } : undefined)
/** What is on their mind comes first: thanks, then the next question. */
const first = computed(() => quest.value ?? mine.value?.ready[0] ?? mine.value?.offers[0])
const isDone = computed(() => first.value && mine.value?.ready.includes(first.value))
const reward = computed(() => first.value && rewardOf(hero.value, first.value))
const text = computed(() => asked.value !== undefined ? asks(hero.value, folk.value!)[asked.value]?.[1] : first.value && !isDone.value ? first.value.ask : hello(hero.value, folk.value!))
const sight = computed(() => desk.sight.value && SIGHTS[desk.sight.value])
function accept(id: string) {
  game.say({ do: 'accept', quest: id })
  game.hear('accept')
  asked.value = quest.value = undefined
  // Nothing else to settle here: back to the map, where the next step is waiting.
  if (!mine.value?.ready.length && mine.value!.offers.filter(one => one.id !== id).length === 0) desk.close()
}
</script>

<template>
  <div v-if="sight && !folk" class="col">
    <p class="text">{{ sight.text }}</p>
    <button class="b go" @click="desk.close()">Go on</button>
  </div>
  <div v-else-if="folk && mine" class="col">
    <div class="who"><img :src="`/games/auralis/art/folk/${folk.id}.webp`" alt="" width="116" height="116"><p class="text">{{ text }}</p></div>

    <div v-if="first && asked === undefined" class="plank col ask">
      <h3>{{ first.title }}</h3>
      <ul><li v-for="step in first.steps" :key="step.say">{{ step.say }}</li></ul>
      <p class="small gives"><span v-if="reward!.xp">{{ short(reward!.xp) }} experience</span><span class="gold">{{ short(reward!.gold) }} gold</span></p>
      <div v-if="first.items?.length" class="items"><span v-for="[id, n] in first.items" :key="id" :title="itemOf(id)?.name"><ItemBox as="span" :id="id" :n="n > 1 ? n : undefined" /></span></div>
      <button v-if="isDone" class="b go" @click="game.say({ do: 'finish', quest: first.id }); quest = undefined">It’s done</button>
      <button v-else class="b go" @click="accept(first.id)">I’ll do it</button>
    </div>
    <template v-if="asked !== undefined"><button class="b" @click="asked = undefined">Something else</button></template>
    <template v-else>
      <button v-for="one in [...mine.ready, ...mine.offers].filter(other => other !== first)" :key="one.id" class="plank pick" @click="quest = one"><b>{{ one.title }}</b></button>
      <div v-for="one in mine.running.filter(other => !mine!.ready.includes(other))" :key="one.id" class="small dim"><b>{{ one.title }}</b>: {{ stepNow(hero, one).text }}</div>
      <div class="deeds">
        <button v-if="folk.does === 'forge'" class="b" @click="desk.open('forge')"><Icon name="mdi:anvil" /> To the forge</button>
        <button v-if="folk.does === 'shop'" class="b" @click="desk.open('shop')"><Icon name="mdi:sack" /> See what she has</button>
        <button v-if="folk.does === 'inn'" class="b" @click="desk.together.value = 'inn'; desk.open('together')"><Icon name="mdi:glass-mug-variant" /> Who is at the inn?</button>
        <button v-if="folk.does === 'laurels'" class="b" @click="desk.together.value = 'arena'; desk.open('together')"><Icon name="mdi:trophy" /> {{ LAUREL_SHOP.length }} things for laurels</button>
        <button v-for="([question], i) in asks(hero, folk)" :key="question" class="question" @click="asked = i">{{ question }}</button>
      </div>
      <p v-if="mine.later && !first" class="small dim">{{ folk.name }} may need you again at level {{ mine.later.level }}.</p>
    </template>
  </div>
</template>

<style scoped>
.who {
  display: flow-root;
}
.who img {
  float: left;
  margin: 3px 14px 6px 0;
  border-radius: 6px;
  border: 2px solid var(--edge);
}
.text {
  font-size: 18px;
  line-height: 1.42;
  user-select: text;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  padding-left: 18px;
  position: relative;
}
li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 8px;
  width: 7px;
  height: 7px;
  background: var(--gold);
  transform: rotate(45deg);
}
.ask {
  gap: 9px;
}
.gives {
  display: flex;
  gap: 16px;
  font-weight: 700;
}
.items {
  display: flex;
  gap: 6px;
}
.items span {
  width: 48px;
}
.deeds {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.question {
  text-align: left;
  min-height: 44px;
  padding: 8px 2px;
  border-bottom: 1px solid #5d4020;
  color: #e9cf98;
  font-weight: 700;
}
.question:hover {
  color: var(--bright);
}
</style>
