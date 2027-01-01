<script setup lang="ts">
import type { Player, PokerView } from './engine'
import { around, chair, places } from './look'
import PokerCard from './PokerCard.vue'
import PokerMatches from './PokerMatches.vue'
import { BETS, variant } from './variants'

/** The felt: everyone else's chair, the open cards and the pot. */
const props = defineProps<{ view: PokerView; you: number; left?: number }>()
const el = ref<HTMLElement>()
const tall = ref(false)
/** A small phone, or one on its side */
const low = ref(false)
let watcher: ResizeObserver | undefined
onMounted(() => {
  watcher = new ResizeObserver(([entry]) => {
    const { width, height } = entry!.contentRect
    tall.value = width < Math.max(560, height * 1.25)
    low.value = height < 300
  })
  watcher.observe(el.value!)
})
onBeforeUnmount(() => watcher?.disconnect())

const tv = computed(() => props.you < 0)
const game = computed(() => variant(props.view.variant))
const others = computed(() => around(props.view.players, props.you))
const spots = computed(() => places(others.value.length, tv.value ? 'round' : tall.value ? 'tall' : 'wide'))
const middle = computed(() => tv.value ? { x: 50, y: 50 } : { x: 50, y: tall.value ? others.value.length > 3 ? 52 : 46 : 60 })
const seats = computed(() => others.value.flatMap((player, i) => {
  const spot = spots.value[i]
  return spot ? [{ player, spot, chip: towards(spot), prize: towards(spot, 0.28), look: chair(player.id) }] : []
}))
/** Bets lie between the chair and the middle. */
function towards(spot: { x: number; y: number }, near?: number) {
  const { x, y } = middle.value, side = Math.abs(spot.x - x) > 25 && Math.abs(spot.y - y) < 24
  const step = near ?? (tall.value ? side ? 0.56 : 0.5 : side ? 0.36 : 0.44)
  return { x: spot.x + (x - spot.x) * step, y: spot.y + (y - spot.y) * step }
}
const mine = computed(() => props.view.players.find(({ id }) => id === props.you))
const dealer = computed(() => props.view.players[props.view.button]?.id)
const gathering = computed(() => props.view.phase === 'settle')
const pot = computed(() => props.view.total - (gathering.value ? 0 : props.view.players.reduce((sum, { bet }) => sum + bet, 0)))
const lit = computed(() => new Set(props.view.wins?.flatMap(({ cards }) => cards ?? [])))
const winners = computed(() => new Set(props.view.wins?.flatMap(({ who }) => who)))
const name = (id: number) => id === props.you ? 'You' : props.view.players.find(player => player.id === id)?.name
const wins = computed(() => {
  const list = props.view.wins ?? []
  return list.map(({ pot, size, half, who, hand }) => ({
    size, hand, half: half && { high: 'High', low: 'Low', badugi: 'Badugi' }[half], side: pot > 0,
    who: who.map(name).join(' and '), verb: who.length > 1 ? 'split' : who[0] === props.you ? 'win' : 'wins'
  }))
})
const waiting = (player: Player) => props.view.turn === player.id
const clock = (player: Player) => waiting(player) && !player.bot && props.view.end && props.left !== undefined ? props.left / props.view.duration : undefined
const street = computed(() => game.value.streets[props.view.street]?.name)
/** Where the bets of a round come together */
const heap = computed(() => ({ x: 50, y: tv.value ? 36 : tall.value ? middle.value.y : 48 }))
const at = ({ x, y }: { x: number; y: number }) => ({ left: `${x}%`, top: `${y}%` })
/** Where a chair lies from the middle, so cards and matches know where to fly */
const from = (spot: { x: number; y: number }) => ({ '--dx': `${(middle.value.x - spot.x)}cqw`, '--dy': `${(middle.value.y - spot.y)}cqh` })
</script>

<template>
  <div ref="el" class="table" :class="{ tall, tv, crowd: others.length > 5, low, slim: low || tall && others.length > 5 }">
    <div class="felt" />
    <div class="news">
      <b>{{ game.name }}</b>
      <span>{{ BETS[view.bet] }} · {{ view.ante ? `ante ${view.ante}, bets ${view.big}/${view.big * 2}` : view.bet === 'fixed' ? `blinds ${view.big / 2}/${view.big}, bets ${view.big}/${view.big * 2}` : `blinds ${view.big / 2}/${view.big}` }}</span>
      <span v-if="tv">Hand {{ view.hand }}{{ street ? ` · ${street}` : '' }}</span>
    </div>

    <div class="middle" :class="{ few: others.length < 4, bare: !['holdem', 'omaha'].includes(game.family) }">
      <div v-if="!view.wins && (pot > 0 || view.pots.length > 1)" class="pot">
        <span class="sr-only">In the pot: </span><PokerMatches :key="pot" :n="pot" />
        <small v-if="view.pots.length > 1">{{ view.pots.map(({ size }, i) => i ? `side ${size}` : `main ${size}`).join(' · ') }}</small>
      </div>
      <ul v-if="view.wins" class="wins" role="status">
        <li v-for="(win, i) in wins" :key="i"><b>{{ win.who }} {{ win.verb }} <PokerMatches :n="win.size" /></b><span v-if="win.hand">{{ [win.side && 'Side pot', win.half].filter(Boolean).join(', ') }}{{ win.side || win.half ? ': ' : '' }}{{ win.hand }}</span></li>
      </ul>
      <div v-if="view.board.length || ['holdem', 'omaha'].includes(game.family)" class="board">
        <template v-for="i in 5" :key="i">
          <PokerCard v-if="view.board[i - 1] !== undefined" :card="view.board[i - 1]!" :lit="lit.has(view.board[i - 1]!)" :dim="!!lit.size && !lit.has(view.board[i - 1]!)" />
          <span v-else-if="['holdem', 'omaha'].includes(game.family)" class="blank" />
        </template>
      </div>
    </div>

    <div
      v-for="{ player, spot, look } in seats" :key="player.id" class="seat" :style="{ ...at(spot), ...from(spot) }"
      :class="{ turn: waiting(player), gone: player.state === 'folded' || player.state === 'out', away: !player.online || player.away, won: winners.has(player.id) }"
    >
      <div class="cards" :style="{ '--n': Math.max(2, player.cards.length) }">
        <PokerCard v-for="(card, i) in player.cards" :key="i" :card="card" :lit="card !== null && lit.has(card)" :dim="!!lit.size && card !== null && !lit.has(card)" :style="{ animationDelay: `${i * 60}ms` }" />
      </div>
      <div class="plate" :data-on="look.on" :style="{ background: look.ink }">
        <b>{{ player.name }}</b>
        <PokerMatches :n="player.stack" />
        <i v-if="player.id === dealer" class="dealer" title="Dealer">D</i>
        <span v-if="view.chances?.[player.id] !== undefined" class="chance">{{ view.chances[player.id] }}%</span>
        <span v-if="clock(player) !== undefined" class="fuse"><i :style="{ transform: `scaleX(${clock(player)})` }" /></span>
      </div>
      <p class="last">{{ view.hands?.[player.id] ?? (player.state === 'out' && player.place ? 'Out' : !player.online ? 'Gone for a moment' : player.last ?? (waiting(player) ? 'Thinking…' : '')) }}</p>
    </div>

    <template v-for="{ player, spot, chip, prize } in seats" :key="player.id">
      <div v-if="player.bet" class="chip" :class="{ gathering }" :style="at(gathering ? heap : chip)"><PokerMatches :n="player.bet" /></div>
      <div v-if="player.won" class="chip prize" :style="{ ...at(prize), ...from(spot) }"><PokerMatches :n="`+${player.won}`" /></div>
    </template>
    <div v-if="mine?.bet" class="chip own" :class="{ gathering }" :style="gathering ? at(heap) : undefined"><PokerMatches :n="mine.bet" /></div>

    <Transition name="name">
      <div v-if="view.fresh && view.phase === 'deal' && !view.street" class="title"><h2>{{ game.name }}</h2><p>{{ game.line }}</p></div>
    </Transition>
  </div>
</template>

<style scoped>
.table {
  --seat: clamp(92px, 15cqw, 210px);
  --card: clamp(26px, 4.4cqw, 54px);
  position: relative;
  container-type: size;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--color-paper);
}
/* A wooden rim around the felt, like the edge of a matchbox */
.felt {
  position: absolute;
  inset: 7% 4% 5%;
  background: #0f7a46;
  border: clamp(6px, 1.1cqw, 16px) solid var(--color-splint);
  outline: 3px solid var(--color-ink);
  border-radius: 50% / 50%;
  box-shadow: inset 0 0 0 3px var(--color-ink);
}
.tall .felt {
  inset: 6% 3% 2%;
  border-radius: 46% / 30%;
}
.tv .felt {
  inset: 7% 7% 11%;
}
.news {
  position: absolute;
  z-index: 2;
  left: 12px;
  top: 8px;
  display: grid;
  font-size: clamp(14px, 1.25cqw, 22px);
  line-height: 1.25;
  color: var(--color-stage-dim);
}
.news b {
  font: 400 1.15em/1.2 var(--font-display);
  color: var(--color-paper);
}
.tall .news,
.low .news {
  display: none;
}

/* ---- The middle */
.middle {
  position: absolute;
  left: 50%;
  top: 60%;
  display: grid;
  justify-items: center;
  gap: clamp(6px, 1.6cqh, 18px);
  translate: -50% -50%;
}
.tv .middle {
  --card: clamp(48px, 6.6cqw, 128px);
  top: 48%;
}
.table:not(.tall, .tv) .middle {
  --card: clamp(40px, min(5.6cqw, 15cqh), 88px);
}
.tall .middle {
  --card: clamp(40px, 13.5cqw, 76px);
  inset: auto 0 4%;
  translate: none;
}
.tall .middle.few {
  bottom: 12%;
}
.board {
  display: flex;
  gap: clamp(3px, 0.6cqw, 10px);
}
.blank {
  width: var(--card);
  aspect-ratio: 5 / 7;
  border: 2px dashed #ffffff52;
  border-radius: 4px;
}
.pot {
  display: grid;
  justify-items: center;
  gap: 4px;
  font-size: clamp(22px, 2.6cqw, 48px);
}
.pot .matches {
  animation: pop 0.25s ease-out;
}
.pot small {
  font: 600 max(14px, 0.5em)/1.2 var(--font-label);
}
@keyframes pop {
  50% {
    transform: scale(1.18);
  }
}
.wins {
  display: grid;
  justify-items: center;
  gap: 4px;
  z-index: 4;
  max-width: min(86cqw, 30em);
  padding: 0.5em 0.9em;
  font-size: clamp(16px, 1.65cqw, 28px);
  line-height: 1.25;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  animation: rise 0.3s ease-out;
}
.wins b {
  display: block;
  font: 400 1.1em/1.2 var(--font-display);
}
@keyframes rise {
  from {
    transform: translateY(14px);
    opacity: 0;
  }
}

/* ---- Chairs */
.seat {
  position: absolute;
  z-index: 1;
  display: grid;
  justify-items: center;
  width: var(--seat);
  translate: -50% -50%;
}
.cards {
  display: flex;
  justify-content: center;
  height: calc(var(--card) * 1.25);
}
/* However many there are, they stay within the chair. */
.cards > * + * {
  margin-left: min(var(--card) * -0.2, (var(--seat) - 6px - var(--card)) / (var(--n) - 1) - var(--card));
}
.plate {
  position: relative;
  display: grid;
  justify-items: center;
  width: 100%;
  padding: 0.25em 0.4em 0.35em;
  font-size: clamp(15px, 1.5cqw, 25px);
  line-height: 1.2;
  color: var(--on);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.plate > b {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.turn .plate {
  outline: 4px solid var(--color-sulphur);
  outline-offset: 1px;
}
.won .plate {
  animation: cheer 0.5s ease-in-out 3;
}
@keyframes cheer {
  50% {
    transform: translateY(-5px) rotate(-1.5deg);
  }
}
.gone .plate {
  opacity: 0.45;
}
.dealer {
  position: absolute;
  right: -0.6em;
  top: -0.6em;
  display: grid;
  place-items: center;
  width: 1.5em;
  height: 1.5em;
  font: 400 0.85em/1 var(--font-display);
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 50%;
}
.chance {
  position: absolute;
  left: -0.5em;
  top: -0.9em;
  padding: 0.15em 0.4em;
  font: 400 0.95em/1.2 var(--font-display);
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.fuse {
  position: absolute;
  inset: auto 3px 2px;
  height: 4px;
  background: #0000004d;
}
.fuse i {
  display: block;
  height: 100%;
  background: var(--color-paper);
  transform-origin: left;
  transition: transform 0.25s linear;
}
.last {
  position: absolute;
  top: 100%;
  width: calc(var(--seat) * 1.15);
  min-height: 1.3em;
  margin-top: 3px;
  padding-inline: 4px;
  font: 600 clamp(14px, 1.25cqw, 21px)/1.2 var(--font-label);
  text-align: center;
  color: var(--color-paper);
}
.chip {
  position: absolute;
  z-index: 2;
  padding: 0.22em 0.5em;
  font-size: clamp(15px, 1.5cqw, 26px);
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
  translate: -50% -50%;
  transition: left 0.5s ease-in, top 0.5s ease-in, opacity 0.2s 0.45s;
  animation: pop 0.2s ease-out;
}
.chip.own {
  left: 50%;
  top: 96%;
}
.tall .chip.own {
  left: 88%;
  top: 95%;
}
.chip.gathering {
  opacity: 0;
}
.prize {
  z-index: 3;
  background: var(--color-sulphur);
  animation: fly 0.7s ease-out backwards;
}
@keyframes fly {
  from {
    transform: translate(calc(var(--dx) * 0.5), calc(var(--dy) * 0.5));
    opacity: 0;
  }
}

/* ---- The name of a new game */
.title {
  position: absolute;
  z-index: 5;
  inset: 50% 0 auto;
  translate: 0 -50%;
  padding: 3cqh 20px 3.4cqh;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border-block: 4px solid var(--color-ink);
}
.title h2 {
  font-size: clamp(34px, 7cqw, 110px);
}
.title p {
  margin-top: 0.3em;
  font-size: clamp(17px, 2.1cqw, 34px);
  line-height: 1.3;
}
.name-enter-active,
.name-leave-active {
  transition: clip-path 0.35s ease-in-out;
}
.name-enter-from {
  clip-path: inset(0 100% 0 0);
}
.name-enter-to,
.name-leave-from {
  clip-path: inset(0);
}
.name-leave-to {
  clip-path: inset(0 0 0 100%);
}
.tall {
  --seat: 30cqw;
  --card: clamp(25px, 8.2cqw, 46px);
}
.tall .cards {
  height: calc(var(--card) * 1.15);
}
.tall .middle.bare {
  bottom: 30%;
}
.tall.crowd .middle.bare {
  bottom: 20%;
}
/* Little room: name and matches on one line */
.slim .plate {
  display: flex;
  justify-content: space-between;
  gap: 5px;
  padding-inline: 6px;
}
.slim .plate > b {
  flex: 1;
  text-align: left;
}
.tall.crowd .middle {
  --card: clamp(36px, 12cqw, 64px);
}
.tall.crowd .last {
  margin-top: 1px;
}
.crowd.tv {
  --seat: clamp(92px, 13.5cqw, 210px);
}
</style>
