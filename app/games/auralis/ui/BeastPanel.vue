<script setup lang="ts">
import { BEASTS, beastOf } from '../content/beasts'
import { itemOf } from '../content/items'
import { CHARTS } from '../content/places'
import { TRICKS } from '../content/skills'
import { ZONES, zoneOf } from '../content/zones'
import { friendStats, powerOf, sideSize } from '../hero'
import { short, useAuralis } from '../play'
import { HEARTS, STARS, TAME, heartsOf, petLevel, starCost } from '../rules'
import { useDesk } from './desk'

/** The beasts that follow you, and the ones that are thinking about it. */
const game = useAuralis(), desk = useDesk(), { hero } = game
const mine = computed(() => BEASTS.filter(beast => hero.value.friends[beast.id]?.mine).sort((a, b) => Number(hero.value.side.includes(b.id)) - Number(hero.value.side.includes(a.id)) || b.level - a.level))
const nearly = computed(() => BEASTS.filter(beast => hero.value.friends[beast.id] && !hero.value.friends[beast.id]!.mine).sort((a, b) => hero.value.friends[b.id]!.tame - hero.value.friends[a.id]!.tame))
const open = ref(hero.value.side[0])
const beast = computed(() => open.value ? beastOf(open.value) : undefined)
const friend = computed(() => open.value ? hero.value.friends[open.value] : undefined)
const size = computed(() => sideSize(hero.value))
const hearts = computed(() => heartsOf(friend.value?.bond ?? 0))
const toHeart = computed(() => {
  const now = friend.value?.bond ?? 0, next = HEARTS.find(least => least > now), was = HEARTS.filter(least => least <= now).at(-1) ?? 0
  return next ? (now - was) / (next - was) * 100 : 100
})
const foods = computed(() => (['meat', 'honeycake'] as const).filter(id => hero.value.stock[id]))
const choose = (id: string) => game.say({ do: 'side', list: hero.value.side.includes(id) ? hero.value.side.filter(one => one !== id) : [id, ...hero.value.side].slice(0, size.value) })
const ROLES = { striker: 'hits hard', guardian: 'takes the blows', support: 'looks after you' }
</script>

<template>
  <div class="col">
    <p v-if="!mine.length" class="dim">Win from the same kind often enough and one of them comes along. After {{ TAME.common }} times it trusts you.</p>
    <div v-if="beast && friend?.mine" class="stage">
      <img :src="`/games/auralis/art/beasts/${beast.id}.webp`" alt="">
      <h2>{{ beast.name }} <span class="stars" :aria-label="`${friend.stars ?? 0} stars`"><Icon v-for="n in STARS" :key="n" :name="n <= (friend.stars ?? 0) ? 'mdi:star' : 'mdi:star-outline'" /></span></h2>
      <p class="small dim">Level {{ petLevel(hero.level, friend.bond ?? 0) }}, {{ ROLES[beast.role] }}. {{ beast.tricks[0]![0] }}: {{ TRICKS[beast.tricks[0]![1]].about }}.</p>
      <div class="bond"><span class="hearts" :aria-label="`${hearts} hearts`"><Icon v-for="n in HEARTS.length" :key="n" :name="n <= hearts ? 'mdi:heart' : 'mdi:heart-outline'" /></span><div class="meter tame"><i :style="{ width: toHeart + '%' }" /></div></div>
      <div class="stats"><div><span>Power</span><b class="gold">{{ short(powerOf(friendStats(hero, beast.id))) }}</b></div><div><span>Attack</span><b>{{ short(friendStats(hero, beast.id).attack) }}</b></div><div><span>Health</span><b>{{ short(friendStats(hero, beast.id).health) }}</b></div></div>
      <div class="row">
        <button class="b wide" :class="{ go: !hero.side.includes(beast.id) }" @click="choose(beast.id)">{{ hero.side.includes(beast.id) ? 'Let it rest' : 'Come along' }}</button>
        <template v-if="hearts < HEARTS.length">
          <button v-for="id in foods" :key="id" class="b" @click="game.say({ do: 'feed', id: beast.id, food: id }); game.hear('feed')">Give {{ itemOf(id)!.name.toLowerCase() }} ({{ hero.stock[id] }})</button>
          <button v-if="!foods.length" class="b" @click="desk.open('shop')">Buy food</button>
        </template>
      </div>
      <p v-if="(friend.stars ?? 0) < STARS" class="small dim">Next star: {{ Math.round(friend.tame * 100) }}%. Win {{ Math.ceil((1 - friend.tame) * TAME[beast.rank] * starCost(friend.stars ?? 0)) }} more times from its own kind.</p>
    </div>
    <div v-if="mine.length" class="cards">
      <button v-for="one in mine" :key="one.id" class="card" :class="{ on: open === one.id, along: hero.side.includes(one.id) }" @click="open = one.id"><img :src="`/games/auralis/art/small/${one.id}.webp`" alt=""><b>{{ one.name }}</b><Icon v-if="hero.side.includes(one.id)" name="mdi:paw" class="paw" /></button>
    </div>
    <template v-if="nearly.length">
      <h3>Getting used to you</h3>
      <button v-for="one in nearly" :key="one.id" class="plank pick near" @click="desk.go({ zone: one.zone, place: `${one.zone}:${one.id}`, hunt: one.id })">
        <img :src="`/games/auralis/art/small/${one.id}.webp`" alt=""><span class="grow"><b>{{ one.name }}</b><span class="meter tame"><i :style="{ width: hero.friends[one.id]!.tame * 100 + '%' }" /></span></span><span class="small dim">{{ zoneOf(one.zone).name }}</span>
      </button>
    </template>
    <p class="small dim">{{ mine.length }} of {{ BEASTS.filter(one => one.rank !== 'world').length }} follow you, in {{ ZONES.filter(zone => CHARTS[zone.id]).length - 1 }} lands.</p>
  </div>
</template>

<style scoped>
.stage {
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: center;
}
.stage img {
  height: 210px;
  object-fit: contain;
  filter: drop-shadow(0 10px 8px #0009);
}
.stars {
  color: var(--bright);
  font-size: 21px;
  white-space: nowrap;
}
.bond {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bond .meter {
  flex: 1;
}
.hearts {
  color: #e8735a;
  font-size: 20px;
  display: flex;
}
.stats {
  text-align: left;
}
.card {
  position: relative;
  padding: 6px 4px 7px;
  border: 1.5px solid #5d4020;
  border-radius: 6px;
  background: #24170e;
  font-size: 14px;
  line-height: 1.1;
}
.card img {
  width: 100%;
  height: 74px;
  object-fit: contain;
  margin-bottom: 4px;
}
.card.along {
  border-color: var(--gold);
}
.card.on {
  outline: 2.5px solid var(--bright);
}
.paw {
  position: absolute;
  right: 5px;
  top: 5px;
  color: var(--bright);
  font-size: 18px;
}
.near {
  display: flex !important;
  align-items: center;
  gap: 12px;
  padding: 7px 12px !important;
}
.near img {
  width: 54px;
  height: 46px;
  object-fit: contain;
}
.grow {
  flex: 1;
}
.near .meter {
  display: block;
  margin-top: 4px;
}
</style>
