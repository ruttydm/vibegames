<script setup lang="ts">
import { BUY_IN, standings, type PokerView } from './engine'
import { chair, net } from './look'
import PokerChip from './PokerChip.vue'
import PokerChips from './PokerChips.vue'
import PokerRow from './PokerRow.vue'
import PokerStack from './PokerStack.vue'

/** The end of the evening: who has the chips. The slot holds the buttons. */
const props = defineProps<{ view: PokerView; you: number }>()
const ranked = computed(() => standings(props.view))
const winner = computed(() => ranked.value[0]!)
const played = computed(() => props.view.hand === 1 ? 'one hand' : `${props.view.hand} hands`)
const friendly = computed(() => props.view.format === 'friendly')
const signed = (n: number) => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'
/** Some of every colour, whatever the winner has */
const PILES = 894
</script>

<template>
  <div class="final">
    <div class="inner">
      <div>
        <div class="crown" aria-hidden="true"><PokerChip :ink="chair(winner.id).ink" :on="chair(winner.id).on" :name="winner.name" /><PokerStack :n="PILES" /></div>
        <h2>{{ winner.id === you ? 'You win' : `${winner.name} wins` }}</h2>
        <p v-if="friendly">{{ signed(net(winner, view)) }} chips after {{ played }}.</p>
        <p v-else>{{ winner.stack === view.players.length * BUY_IN ? `All ${winner.stack} chips, after ${played}.` : `${winner.stack} chips after ${played}.` }}</p>
        <PlayHaul />
        <div class="buttons"><slot /></div>
        <RateGame />
      </div>
      <ol>
        <PokerRow v-for="player in ranked" :id="player.id" :key="player.id" :name="player.name" :you="player.id === you" :first="player.place === 1">
          <template #before><span class="place">{{ player.place }}</span></template>
          <small v-if="friendly && player.buyIns > 1">{{ player.buyIns }} stacks</small><PokerChips :n="friendly ? signed(net(player, view)) : player.stack" />
        </PokerRow>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.final {
  --star: var(--color-sulphur);
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: clamp(18px, 3cqh, 40px) clamp(16px, 4cqw, 64px);
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  align-items: center;
  gap: 30px clamp(24px, 4cqw, 72px);
  width: min(100%, 1100px);
  margin: auto;
}
h2 {
  font-size: clamp(38px, 6cqw, 92px);
}
p {
  margin-block: 0.4em 1em;
  font-size: clamp(18px, 1.8cqw, 30px);
}
.crown {
  display: flex;
  align-items: flex-end;
  gap: 0.3em;
  margin-bottom: 18px;
  font-size: clamp(40px, 7cqh, 72px);
}
.crown .poker-chip {
  font-size: 1.7em;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
ol {
  display: grid;
  gap: 8px;
}
.place {
  min-width: 1.2em;
  font: 400 1.1em/1 var(--font-display);
  text-align: center;
}
</style>
