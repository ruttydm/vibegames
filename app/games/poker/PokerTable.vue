<script setup lang="ts">
import type { Player, PokerView } from './engine'
import { around, chair, PIPS, places } from './look'
import PokerCard from './PokerCard.vue'
import PokerChips from './PokerChips.vue'
import PokerSeat from './PokerSeat.vue'
import PokerStack from './PokerStack.vue'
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
const spots = computed(() => places(others.value.length, tv.value ? 'round' : tall.value ? 'tall' : low.value ? 'low' : 'wide'))
const middle = computed(() => tv.value ? { x: 50, y: 50 } : { x: 50, y: tall.value ? others.value.length > 3 ? 52 : 46 : 60 })
const seats = computed(() => others.value.flatMap((player, i) => {
  const spot = spots.value[i]
  return spot ? [{ player, spot, chip: towards(spot), look: chair(player.id) }] : []
}))
/** Bets lie between the chair and the middle. */
function towards(spot: { x: number; y: number }) {
  const { x, y } = middle.value, side = Math.abs(spot.x - x) > 25 && Math.abs(spot.y - y) < 24
  const step = tall.value ? side ? 0.56 : 0.5 : side ? low.value ? 0.25 : 0.36 : 0.44
  return { x: spot.x + (x - spot.x) * step, y: spot.y + (y - spot.y) * step }
}
/** Names and chips on one line; the winner is only in the middle */
const slim = computed(() => low.value || tall.value && others.value.length > 5)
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
const shared = computed(() => ['holdem', 'omaha'].includes(game.value.family))
const street = computed(() => game.value.streets[props.view.street]?.name)
/** Where the bets of a round come together */
const heap = computed(() => ({ x: 50, y: tv.value ? 36 : tall.value ? middle.value.y : 48 }))
const at = ({ x, y }: { x: number; y: number }) => ({ left: `${x}%`, top: `${y}%` })
/** Where a chair lies from the middle, so chips know where to fly */
const from = (spot: { x: number; y: number }) => ({ '--dx': `${(middle.value.x - spot.x)}cqw`, '--dy': `${(middle.value.y - spot.y)}cqh` })
</script>

<template>
  <div ref="el" class="table" :class="{ tall, tv, crowd: others.length > 5, low, slim }">
    <div class="rug" />
    <div class="rail"><div class="felt"><div class="line" /></div></div>
    <div class="news">
      <b>{{ game.name }}</b>
      <span>{{ BETS[view.bet] }} · {{ view.ante ? `ante ${view.ante}, bets ${view.big}/${view.big * 2}` : view.bet === 'fixed' ? `blinds ${view.big / 2}/${view.big}, bets ${view.big}/${view.big * 2}` : `blinds ${view.big / 2}/${view.big}` }}</span>
      <span v-if="tv">Hand {{ view.hand }}{{ street ? ` · ${street}` : '' }}</span>
    </div>

    <div class="middle" :class="{ few: others.length < 4, bare: !shared }">
      <div v-if="!view.wins && (pot > 0 || view.pots.length > 1)" class="pot">
        <span class="sr-only">In the pot: {{ pot }} chips</span>
        <span :key="pot" class="heap" aria-hidden="true"><PokerStack :n="pot" /><b>{{ pot }}</b></span>
        <small v-if="view.pots.length > 1">{{ view.pots.map(({ size }, i) => i ? `side ${size}` : `main ${size}`).join(' · ') }}</small>
      </div>
      <ul v-if="view.wins" class="wins" role="status">
        <li v-for="(win, i) in wins" :key="i"><b>{{ win.who }} {{ win.verb }} <PokerChips :n="win.size" /></b><span v-if="win.hand">{{ [win.side && 'Side pot', win.half].filter(Boolean).join(', ') }}{{ win.side || win.half ? ': ' : '' }}{{ win.hand }}</span></li>
      </ul>
      <div v-if="shared" class="board">
        <template v-for="i in 5" :key="i">
          <PokerCard v-if="view.board[i - 1] !== undefined" :card="view.board[i - 1]!" :lit="lit.has(view.board[i - 1]!)" :dim="!!lit.size && !lit.has(view.board[i - 1]!)" />
          <span v-else class="blank" />
        </template>
      </div>
      <div v-else-if="view.board.length" class="board"><PokerCard v-for="card in view.board" :key="card" :card="card" :lit="lit.has(card)" :dim="!!lit.size && !lit.has(card)" /></div>
      <svg v-else class="print" viewBox="0 0 120 24" aria-hidden="true"><path v-for="(pip, i) in PIPS" :key="i" :d="pip" :transform="`translate(${i * 32} 0)`" /></svg>
    </div>

    <PokerSeat
      v-for="{ player, spot, look } in seats" :key="player.id" :style="at(spot)" :player="player" :look="look" :turn="waiting(player)" :won="winners.has(player.id)" :dealer="player.id === dealer"
      :hand="view.hands?.[player.id]" :chance="view.chances?.[player.id]" :time="clock(player)" :lit="lit" :quiet="low && player.bet > 0"
    />

    <template v-for="{ player, spot, chip } in seats" :key="player.id">
      <div v-if="player.bet" class="bet" :class="{ gathering }" :style="at(gathering ? heap : chip)"><PokerStack :n="player.bet" /><b>{{ player.bet }}</b><span class="sr-only"> chips bet</span></div>
      <div v-if="player.won && !slim" class="bet prize" :style="{ ...at(chip), ...from(spot) }"><PokerChips :n="`+${player.won}`" /></div>
    </template>
    <div v-if="mine?.bet" class="bet own" :class="{ gathering }" :style="gathering ? at(heap) : undefined"><PokerStack :n="mine.bet" /><b>{{ mine.bet }}</b><span class="sr-only"> chips bet</span></div>

    <Transition name="name">
      <div v-if="view.fresh && view.phase === 'deal' && !view.street" class="title"><h2>{{ game.name }}</h2><p>{{ game.line }}</p></div>
    </Transition>
  </div>
</template>

<style scoped>
.table {
  --seat: clamp(104px, 14.5cqw, 220px);
  --card: clamp(28px, 4.6cqw, 62px);
  position: relative;
  container-type: size;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--color-paper);
}

/* The furniture. Everybody but the TV sits at the near side, so the table runs on below the screen. */
.rug {
  position: absolute;
  inset: 2% -8% -30%;
  background: var(--rug);
  border-radius: 50%;
}
.rail {
  position: absolute;
  inset: 19% 7% -24%;
  padding: clamp(9px, 1.5cqw, 24px);
  background: #8f5631;
  border: 3px solid var(--color-ink);
  border-radius: 50cqh;
}
.felt {
  height: 100%;
  padding: clamp(9px, 1.7cqw, 28px);
  background: #0f7a46;
  border: 3px solid var(--color-ink);
  border-radius: inherit;
}
.line {
  height: 100%;
  border: 2px solid #3f9a6b;
  border-radius: inherit;
}
.tall .rail {
  inset: 14% 5% -22%;
  border-radius: 46cqw;
}
.tv .rug {
  inset: 4% -4% -8%;
}
.tv .rail {
  inset: 17% 8% 13%;
}
.news {
  position: absolute;
  z-index: 2;
  left: 16px;
  top: 12px;
  display: grid;
  font-size: clamp(15px, 1.25cqw, 24px);
  line-height: 1.3;
  color: var(--dim);
}
.news b {
  font: 400 1.2em/1.2 var(--font-display);
  color: var(--color-paper);
}
.tall .news,
.low .news {
  display: none;
}

/* The middle */
.middle {
  position: absolute;
  left: 50%;
  top: 60%;
  display: grid;
  justify-items: center;
  gap: clamp(6px, 1.8cqh, 20px);
  translate: -50% -50%;
}
.tv .middle {
  --card: clamp(48px, 6.6cqw, 128px);
  top: 49%;
}
.table:not(.tall, .tv) .middle {
  --card: clamp(40px, min(5.8cqw, 16cqh), 92px);
}
.tall .middle {
  --card: clamp(40px, 13.5cqw, 76px);
  inset: auto 0 5%;
  translate: none;
}
.tall .middle.few {
  bottom: 12%;
}
.board {
  display: flex;
  gap: clamp(4px, 0.7cqw, 12px);
}
.blank {
  width: var(--card);
  aspect-ratio: 5 / 7;
  background: #0c6339;
  border-radius: calc(var(--card) * 0.12);
}
.print {
  width: clamp(110px, 17cqw, 300px);
  fill: #0c6339;
}
.pot {
  display: grid;
  justify-items: center;
  gap: 4px;
  font-size: clamp(22px, 2.3cqw, 44px);
}
.heap {
  display: flex;
  align-items: flex-end;
  gap: 0.35em;
  animation: pop 0.25s ease-out;
}
.heap b {
  font: 400 1.1em/1 var(--font-display);
}
.pot small {
  font: 600 max(15px, 0.5em)/1.2 var(--font-label);
}
@keyframes pop {
  50% {
    transform: scale(1.15);
  }
}
.wins {
  display: grid;
  justify-items: center;
  gap: 6px;
  z-index: 4;
  max-width: min(86cqw, 30em);
  padding: 0.5em 1em 0.6em;
  font-size: clamp(16px, 1.65cqw, 30px);
  line-height: 1.25;
  text-align: center;
  color: var(--color-ink);
  background: var(--color-paper);
  border: 2px solid var(--color-ink);
  border-radius: 12px;
  animation: rise 0.3s ease-out;
}
.wins b {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0 0.35em;
  font: 400 1.1em/1.3 var(--font-display);
}
@keyframes rise {
  from {
    transform: translateY(14px);
    opacity: 0;
  }
}

.bet {
  position: absolute;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  gap: 0.3em;
  font-size: clamp(17px, 1.6cqw, 32px);
  translate: -50% -50%;
  transition: left 0.5s ease-in, top 0.5s ease-in, opacity 0.2s 0.45s;
  animation: pop 0.2s ease-out;
}
.bet > b {
  font: 400 1em/1 var(--font-display);
}
.bet.own {
  left: 50%;
  top: 92%;
}
.tall .bet.own {
  left: 84%;
  top: 95%;
}
.bet.gathering {
  opacity: 0;
}
.prize {
  z-index: 3;
  padding: 0.25em 0.55em;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 2px solid var(--color-ink);
  border-radius: 99px;
  animation: fly 0.7s ease-out backwards;
}
@keyframes fly {
  from {
    transform: translate(calc(var(--dx) * 0.5), calc(var(--dy) * 0.5));
    opacity: 0;
  }
}

/* The name of a new game */
.title {
  position: absolute;
  z-index: 5;
  left: 50%;
  top: 54%;
  width: max-content;
  max-width: 92cqw;
  translate: -50% -50%;
  padding: clamp(14px, 3.4cqh, 44px) clamp(20px, 4cqw, 80px) clamp(16px, 3.8cqh, 48px);
  text-align: center;
  color: var(--color-ink);
  background: var(--color-sulphur);
  border: 3px solid var(--color-ink);
  border-radius: 12px;
}
.title h2 {
  font-size: clamp(28px, 5cqw, 92px);
}
.title p {
  margin-top: 0.4em;
  font-size: clamp(17px, 1.8cqw, 34px);
  line-height: 1.3;
}
.name-enter-active,
.name-leave-active {
  transition: transform 0.25s ease-out, opacity 0.2s;
}
.name-enter-from {
  transform: translateY(24px) rotate(-2deg);
  opacity: 0;
}
.name-leave-to {
  transform: translateY(-24px);
  opacity: 0;
}

/* Little room */
.tall {
  --seat: 30cqw;
  --card: clamp(25px, 9cqw, 46px);
}
.tall .middle.bare {
  bottom: 30%;
}
.tall.crowd .middle.bare {
  bottom: 20%;
}
.tall.crowd .wins {
  max-width: 37cqw;
  padding-inline: 8px;
  font-size: 15px;
}
.tall.crowd .middle {
  --card: clamp(36px, 12cqw, 64px);
}
.crowd:not(.tall) {
  --seat: clamp(104px, 13.2cqw, 220px);
}
</style>
