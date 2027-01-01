<script setup lang="ts">
import { ITEMS, itemOf, type Material, type Supply } from '../content/items'
import { short, useAuralis } from '../play'
import { priceOf } from '../rules'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** Zara's cart. She buys what the beasts leave, for a quarter of what it's worth, and looks sorry about it. */
const game = useAuralis(), desk = useDesk(), { hero } = game
const part = ref<'buy' | 'sell'>('buy')
const wares = ITEMS.filter((item): item is Supply => item.kind === 'supply' && !!item.price)
const stuff = computed(() => Object.entries(hero.value.stock).map(([id, n]) => ({ item: itemOf(id)!, n })).filter((one): one is { item: Material; n: number } => one.item?.kind === 'material').sort((a, b) => b.n - a.n))
const worth = (item: Material) => Math.max(1, Math.round(priceOf(item, hero.value.level) * 0.25))
function buy(id: string, n: number) {
  game.say({ do: 'buy', id, n })
  game.hear('coins')
}
</script>

<template>
  <div class="col">
    <div class="tabs2"><button :class="{ on: part === 'buy' }" @click="part = 'buy'">Buy</button><button :class="{ on: part === 'sell' }" @click="part = 'sell'">Sell materials</button></div>
    <template v-if="part === 'buy'">
      <div v-for="item in wares" :key="item.id" class="ware">
        <div class="pic"><ItemBox as="span" :id="item.id" :n="hero.stock[item.id]" /></div>
        <div class="grow"><b>{{ item.name }}</b><p class="small dim">{{ item.about }}</p></div>
        <div class="buys">
          <button class="b slim" :disabled="hero.gold < priceOf(item, hero.level)" @click="buy(item.id, 1)">{{ short(priceOf(item, hero.level)) }} gold</button>
          <button v-if="item.drink" class="b slim" :disabled="hero.gold < priceOf(item, hero.level) * 10" @click="buy(item.id, 10)">Ten, {{ short(priceOf(item, hero.level) * 10) }}</button>
        </div>
      </div>
    </template>
    <template v-else>
      <p class="dim">Gear goes from your bag. Keep enough of this for the forge.</p>
      <p v-if="!stuff.length" class="empty">You have nothing she wants.</p>
      <div v-for="{ item, n } in stuff" :key="item.id" class="ware">
        <div class="pic"><ItemBox as="span" :id="item.id" :n="n" /></div>
        <div class="grow"><b>{{ item.name }}</b><p class="small dim">{{ worth(item) }} gold each</p></div>
        <div class="buys"><button class="b slim" @click="game.say({ do: 'sellstuff', id: item.id, n: Math.ceil(n / 2) }); game.hear('coins')">Half</button><button class="b slim" @click="game.say({ do: 'sellstuff', id: item.id, n }); game.hear('coins')">All, {{ short(worth(item) * n) }}</button></div>
      </div>
      <button class="b" @click="desk.open('hero')">To my bag</button>
    </template>
  </div>
</template>

<style scoped>
.ware {
  display: flex;
  gap: 12px;
  align-items: center;
}
.pic {
  width: 56px;
  flex: none;
}
.grow {
  flex: 1;
  min-width: 0;
}
.buys {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
</style>
