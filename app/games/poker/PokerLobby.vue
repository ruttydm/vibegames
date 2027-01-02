<script setup lang="ts">
import { BUY_IN, CLOCKS, SEATS, type PokerView } from './engine'
import { sample } from './look'
import PokerCard from './PokerCard.vue'
import PokerRow from './PokerRow.vue'
import { gameName, isMix, MIXES, variant } from './variants'

/** Before the game: who is at the table, and what they will play */
const props = defineProps<{ view: PokerView; you: number; tv: boolean; leading: boolean; code?: string; qr: string; address: string }>()
const emit = defineEmits<{ send: [data: object]; menu: [] }>()
const FORMATS = { knockout: ['Knockout', 'Blinds go up. Play until one has it all.'], friendly: ['Friendly', 'Blinds stay low, and whoever runs out gets new chips.'] } as const
/** What a hand of the chosen game looks like */
const shown = computed(() => sample(props.view.game))
</script>

<template>
  <div class="lobby" :class="{ tv, solo: view.solo }" data-on="paper">
    <div class="inner">
      <TableTicket v-if="!view.solo" :class="{ late: !tv }" title="Poker" :code="code" :qr="qr" :address="address" alt="QR code to join this table" :share="!tv">
        <template v-if="tv" #before><p class="scan">Scan to play</p></template>
      </TableTicket>
      <section>
        <h2>At the table</h2>
        <ul class="people">
          <PokerRow v-for="player in view.players" :id="player.id" :key="player.id" :name="player.name" :class="{ away: !player.online }">
            <WornBy :id="player.id" /><span v-if="player.id === you">you</span><Icon v-if="player.bot" name="mdi:robot-outline" aria-label="Computer" />
            <button v-if="leading && player.id !== you" :aria-label="`Remove ${player.name}`" @click="emit('send', { remove: player.id })"><Icon name="mdi:close" /></button>
          </PokerRow>
          <li v-for="i in SEATS - view.players.length" :key="`free${i}`" class="free">Free chair</li>
        </ul>
        <Button v-if="leading && view.players.length < SEATS" variant="line" icon="mdi:robot-outline" @click="emit('send', { bot: true })">Add a computer player</Button>
      </section>
      <section>
        <h2>Tonight’s game</h2>
        <div class="chosen" data-on="ink">
          <div class="fan" aria-hidden="true"><PokerCard v-for="(card, i) in shown" :key="i" :card="card" :style="{ '--i': i - (shown.length - 1) / 2 }" /></div>
          <div>
            <b>{{ gameName(view.game) }}</b>
            <p>{{ isMix(view.game) ? MIXES[view.game].line : variant(view.game).line }}</p>
          </div>
          <Button v-if="leading" variant="line" icon="mdi:cards" @click="emit('menu')">Choose another game</Button>
        </div>
        <template v-if="leading">
          <div class="options" role="group" aria-label="Kind of evening">
            <button v-for="([title, line], key) in FORMATS" :key="key" :class="{ on: view.format === key }" :aria-pressed="view.format === key" @click="emit('send', { format: key })"><b>{{ title }}</b><span>{{ line }}</span></button>
          </div>
          <div class="options thin" role="group" aria-label="Time for a turn">
            <button v-for="clock in CLOCKS" :key="clock" :class="{ on: view.clock === clock }" :aria-pressed="view.clock === clock" @click="emit('send', { clock })">{{ clock ? `${clock} seconds` : 'No clock' }}</button>
          </div>
          <Button size="lg" icon="mdi:cards-playing-outline" :disabled="view.players.length < 2" @click="emit('send', { start: true })">{{ view.players.length < 2 ? 'Waiting for players' : 'Deal the cards' }}</Button>
        </template>
        <p v-else>{{ FORMATS[view.format][0] }}, {{ view.clock ? `${view.clock} seconds for a turn` : 'no clock' }}. The first one at the table starts the game{{ view.tv ? ', or the TV does' : '' }}.</p>
        <p class="note">Everyone starts with {{ BUY_IN }} chips. They are never worth money.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.lobby {
  display: grid;
  height: 100%;
  overflow-y: auto;
  padding: clamp(18px, 3cqh, 40px) clamp(16px, 4cqw, 64px);
}
.inner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 30px clamp(24px, 4cqw, 72px);
  width: min(100%, 1500px);
  margin: auto;
}
.solo .inner {
  max-width: 1080px;
}
.lobby section:not(.ticket) {
  display: grid;
  align-content: start;
  justify-items: stretch;
  min-width: 0;
  gap: 12px;
}
.lobby section > .btn {
  justify-self: start;
}
.lobby h2 {
  font-size: clamp(24px, 2.4cqw, 42px);
}
.ticket {
  align-self: start;
  padding: clamp(14px, 2cqh, 28px);
  border-radius: 12px;
}
.tv .ticket :deep(img) {
  width: min(100%, 46cqh);
}
.tv .ticket :deep(.code) {
  font-size: clamp(26px, 2.6cqw, 50px);
}
.scan {
  font: 400 clamp(22px, 2.2cqw, 40px)/1.1 var(--font-display);
}
.people {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.people span,
.people .iconify {
  flex: none;
}
.people span {
  color: var(--dim);
}
.people button {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  margin: 0 -10px 0 -8px;
}
.away {
  opacity: 0.55;
}
.free {
  display: grid;
  place-items: center;
  min-height: 52px;
  font-size: clamp(16px, 1.3cqw, 25px);
  color: var(--dim);
  border: 2px dashed var(--edge);
  border-radius: 8px;
}
.chosen {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 14px 18px;
  padding: 16px 18px 18px;
  line-height: 1.35;
  color: var(--color-ink);
  background: var(--color-paper);
  border-radius: 12px;
}
.chosen b {
  display: block;
  margin-bottom: 0.25em;
  font: 400 clamp(22px, 2.1cqw, 38px)/1.1 var(--font-display);
}
.chosen .btn {
  grid-column: 1 / 3;
  justify-self: start;
}
.fan {
  --card: clamp(40px, 3.7cqw, 68px);
  display: flex;
  justify-content: center;
  min-width: calc(var(--card) * 2.3);
  padding: 4px 8px 10px;
}
.fan > * {
  rotate: calc(var(--i) * 7deg);
  translate: 0 calc(var(--i) * var(--i) * 2px);
}
.fan > * + * {
  margin-left: calc(var(--card) * -0.52);
}
.fan > :nth-last-child(n + 6),
.fan > :nth-last-child(n + 6) ~ * {
  margin-left: calc(var(--card) * -0.72);
}
.options {
  display: flex;
  gap: 8px;
}
.options button {
  flex: 1;
  display: grid;
  align-content: start;
  gap: 2px;
  min-height: 48px;
  padding: 10px 13px;
  text-align: left;
  font-size: 16px;
  line-height: 1.25;
  background: var(--panel);
  border: 2px solid var(--edge);
  border-radius: 8px;
}
.options b {
  font: 400 18px/1.2 var(--font-display);
}
.options .on {
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-color: var(--color-sulphur);
}
.thin button {
  align-content: center;
  justify-items: center;
  text-align: center;
  font-weight: 700;
}
.note {
  font-size: 16px;
  color: var(--dim);
}

@container (min-width: 760px) {
  .ticket.late {
    order: 2;
  }
}
@container (max-width: 640px) {
  .ticket.late {
    order: 3;
  }
}
</style>
