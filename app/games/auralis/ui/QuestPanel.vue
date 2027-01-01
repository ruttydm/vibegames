<script setup lang="ts">
import { QUESTS, folkOf } from '../content/story'
import { ZONES, zoneOf } from '../content/zones'
import { isOpen, isReady, running, stepOf, stonesLit } from '../errands'
import { stepNow, useAuralis } from '../play'
import { useDesk } from './desk'

/** What you promised, how far it is, and who else is waiting for you. */
const { hero } = useAuralis(), desk = useDesk()
const now = computed(() => running(hero.value))
const waiting = computed(() => QUESTS.filter(quest => isOpen(hero.value, quest)))
const lit = computed(() => stonesLit(hero.value))
const done = computed(() => QUESTS.filter(quest => hero.value.quests[quest.id] === 1).length)
const to = (who: string) => desk.go({ zone: folkOf(who)!.zone, place: folkOf(who)!.zone === 'town' ? 'town:' + who : folkOf(who)!.zone + ':camp' })
</script>

<template>
  <div class="col">
    <div class="stones" :aria-label="`${lit.length + 1} of nine stones burn`">
      <i v-for="zone in ZONES" :key="zone.id" :class="{ lit: zone.id === 'town' || lit.includes(zone.id) }" :title="zone.name" />
      <span class="small dim">{{ lit.length + 1 }} of nine stones burn</span>
    </div>
    <p v-if="!now.length && !waiting.length" class="empty">Nobody needs you right now. Hunt a bit, and come back when you’re stronger.</p>
    <div v-for="quest in now" :key="quest.id" class="plank col">
      <div class="head"><h3>{{ quest.title }}</h3><span class="small dim">{{ folkOf(quest.who)!.name }}</span></div>
      <div v-for="(step, i) in quest.steps" :key="i">
        <template v-if="step.do !== 'talk' || isReady(hero, quest)">
          <div class="step" :class="{ done: stepOf(hero, quest, i)[0] >= stepOf(hero, quest, i)[1] }"><span>{{ step.say }}</span><b v-if="stepOf(hero, quest, i)[1] > 1">{{ stepOf(hero, quest, i).join(' of ') }}</b><Icon v-else-if="stepOf(hero, quest, i)[0]" name="mdi:check" /></div>
        </template>
      </div>
      <button class="b slim go" @click="desk.go(stepNow(hero, quest))">{{ isReady(hero, quest) ? `${quest.to && quest.to !== quest.who ? 'To' : 'Back to'} ${folkOf(quest.to ?? quest.who)!.name}` : 'Take me there' }}</button>
    </div>
    <template v-if="waiting.length">
      <h3>Somebody is waiting for you</h3>
      <button v-for="quest in waiting" :key="quest.id" class="plank pick wait" @click="to(quest.who)">
        <img class="face" width="44" height="44" :src="`/games/auralis/art/folk/${quest.who}.webp`" alt="">
        <span><b>{{ folkOf(quest.who)!.name }}</b><br><span class="small dim">{{ zoneOf(folkOf(quest.who)!.zone).name }}</span></span><Icon name="mdi:chevron-right" class="push" />
      </button>
    </template>
    <p class="small dim">{{ done }} of {{ QUESTS.length }} stories finished</p>
  </div>
</template>

<style scoped>
.stones {
  display: flex;
  align-items: center;
  gap: 5px;
}
.stones i {
  width: 14px;
  height: 24px;
  border-radius: 7px 7px 2px 2px;
  background: #4a4038;
  border: 1px solid #0006;
}
.stones i.lit {
  background: #9fdcff;
  box-shadow: 0 0 9px #7cc8ff;
}
.stones span {
  margin-left: 8px;
}
.plank.col {
  gap: 7px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
}
.step {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
.step b {
  white-space: nowrap;
  color: var(--bright);
}
.step.done {
  color: var(--good);
}
.step.done b {
  color: inherit;
}
.wait {
  display: flex !important;
  align-items: center;
  gap: 12px;
}
</style>
