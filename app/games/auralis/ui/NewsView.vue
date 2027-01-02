<script setup lang="ts">
import { beastOf } from '../content/beasts'
import { itemOf } from '../content/items'
import { folkOf, questOf } from '../content/story'
import { zoneOf } from '../content/zones'
import { long, short, useAuralis } from '../play'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** What you should hear about right away: thanks for a quest, what happened while you were gone, and somebody who asks you along. */
const game = useAuralis(), desk = useDesk(), { thanks, away, asked, hero, fight } = game
const quest = computed(() => thanks.value && questOf(thanks.value.quest))
const answer = (yes: boolean) => {
  game.say({ do: yes ? 'yes' : 'no', id: asked.value!.id })
  asked.value = undefined
}
const quiet = computed(() => !fight.value || fight.value.over)
</script>

<template>
  <Transition name="fade">
    <div v-if="quest && thanks && quiet" class="veil" @click.self="thanks = undefined">
      <div class="box scroll" role="dialog" :aria-label="quest.title">
        <img :src="`/games/auralis/art/folk/${quest.to ?? quest.who}.webp`" alt="" width="104" height="104">
        <h2>{{ quest.title }}</h2>
        <p class="text">{{ quest.thanks }}</p>
        <p class="dim small">{{ folkOf(quest.to ?? quest.who)?.name }}</p>
        <p v-if="quest.stone" class="stone"><i /> The stone of {{ zoneOf(quest.stone).name }} burns again.</p>
        <p class="gains"><span v-if="thanks.xp">+{{ short(thanks.xp) }} experience</span><span class="gold">+{{ short(thanks.gold) }} gold</span></p>
        <div v-if="thanks.items.length" class="got"><div v-for="[id, n] in thanks.items" :key="id"><ItemBox :id="id" as="span" :n="n > 1 ? n : undefined" /><span class="small">{{ itemOf(id)?.name }}</span></div></div>
        <button class="b go" @click="thanks = undefined">Go on</button>
      </div>
    </div>
    <div v-else-if="away && quiet" class="veil" @click.self="away = undefined">
      <div class="box scroll" role="dialog" aria-label="While you were away">
        <img :src="`/games/auralis/art/small/${away.beast}.webp`" alt="" class="beast">
        <h2>While you were away</h2>
        <p>{{ hero.name }} hunted {{ beastOf(away.beast)?.name.toLowerCase() }} for {{ long(away.seconds) }}{{ away.falls ? ',' : ' and' }} won {{ away.wins }} {{ away.wins === 1 ? 'fight' : 'fights' }}{{ away.falls ? ` and fell ${away.falls === 1 ? 'once' : away.falls + ' times'}` : '' }}.</p>
        <p class="gains"><span>+{{ short(away.xp) }} experience</span><span class="gold">+{{ short(away.gold) }} gold</span><span v-if="away.levels" class="gold">{{ away.levels }} {{ away.levels > 1 ? 'levels' : 'level' }}</span></p>
        <p v-for="id in away.tamed" :key="id" class="good">{{ beastOf(id)?.name }} follows you now.</p>
        <div v-if="away.items.length" class="got"><div v-for="[id, n] in away.items.slice(0, 8)" :key="id"><ItemBox :id="id" as="span" :n="n" /></div></div>
        <p class="small dim">Away from home your hero hunts at half the speed, for eight hours at most. Rare beasts and rare gear wait for you.</p>
        <button class="b go" @click="away = undefined">Go on</button>
      </div>
    </div>
  </Transition>
  <Transition name="rise">
    <div v-if="asked" class="asked" role="alertdialog" :aria-label="`${asked.name} asks you something`">
      <p><b>{{ asked.name }}</b> {{ asked.what === 'party' ? 'wants to hunt together.' : 'challenges you, for the honour.' }}</p>
      <div class="row"><button class="b go wide" @click="answer(true); desk.close()">{{ asked.what === 'party' ? 'Come along' : 'Accept' }}</button><button class="b wide" @click="answer(false)">No, thanks</button></div>
    </div>
  </Transition>
</template>

<style scoped>
.veil {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  padding: 14px;
  background: #0d0805b8;
}
.box {
  width: min(440px, 100%);
  max-height: calc(100cqh - 28px);
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
  background: #1f140d;
  border: 2px solid var(--edge);
  border-radius: 8px;
}
.box > * {
  flex: none;
}
.box img {
  border-radius: 6px;
}
.box > img:not(.beast) {
  border: 2px solid var(--edge);
}
.beast {
  height: 110px;
  object-fit: contain;
}
.text {
  font-size: 18px;
  line-height: 1.4;
}
.stone {
  color: #b5e4ff;
  font-weight: 700;
  display: flex;
  gap: 9px;
  align-items: center;
}
.stone i {
  width: 14px;
  height: 24px;
  border-radius: 7px 7px 2px 2px;
  background: #9fdcff;
  box-shadow: 0 0 14px #7cc8ff;
}
.gains {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 16px;
  font-weight: 700;
}
.got {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.got > div {
  width: 62px;
  line-height: 1.1;
}
.box .b {
  min-width: 150px;
  margin-top: 4px;
}
.asked {
  position: absolute;
  z-index: 42;
  left: 12px;
  right: 12px;
  top: 12px;
  max-width: 420px;
  margin-inline: auto;
  padding: 14px;
  background: #1f140df7;
  border: 2px solid var(--gold);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
