<script setup lang="ts">
import {
  RULES, crashRisk, rival, score, targets, tileOf,
  type Action, type GameEvent, type PlayerId
} from './engine/engine'
import { marketName, mashup } from './engine/markets'
import { PIVOT_GRACE_MS, type PivotView } from './room'
import { money } from './ui/hud'

const props = defineProps<{
  view: PivotView
  you: number
  leading: boolean
  serverTime: () => number
}>()
const emit = defineEmits<{
  action: [action: Action]
  pause: [on: boolean]
  rematch: []
  lobby: []
}>()

const state = computed(() => props.view.state!)
const me = computed(() => props.view.people.find(p => p.id === props.you))
const mySide = computed<PlayerId | null>(() => me.value?.side ?? null)
const paused = computed(() => props.view.paused !== null)
const active = computed(() => state.value.active)
const isMyTurn = computed(() => mySide.value !== null && mySide.value === active.value)
const isMyDare = computed(() => state.value.phase === 'dare' && mySide.value !== null && mySide.value === rival(active.value))
const isMyCrash = computed(() => state.value.phase === 'crash' && mySide.value !== null && mySide.value === active.value)
const legalTargets = computed(() => targets(state.value))
const risk = computed(() => Math.round(crashRisk(state.value) * 100))

const targetTile = computed(() => state.value.target !== null ? state.value.tiles[state.value.target] : undefined)
const shipPreview = computed(() => {
  const s = state.value
  const t = targetTile.value
  if (!t) return ''
  const name = marketName(t.market)
  const pot = s.pot
  if (t.owner === s.active) return pot ? `${name} grows ${t.users} → ${Math.min(RULES.cap, t.users + pot)}` : `Growing ${name} (${t.users})`
  if (t.owner === null) return pot ? `Launches ${name} with ${Math.min(RULES.cap, pot)}` : `Launching ${name}`
  if (pot > t.users) return `Captures ${name} with ${Math.min(RULES.cap, pot - t.users)} left`
  if (pot === t.users && pot) return `Wipes out ${name}, 1 more to capture`
  return `${t.users - pot + 1} ${pot ? 'more ' : ''}to capture ${name}`
})

const headline = computed(() => {
  const events: GameEvent[] = props.view.last?.events ?? []
  const names = props.view.names
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!
    if (e.type === 'win') return `${names[e.player]} hit $1B and won!`
    if (e.type === 'heist') return `${names[e.by]} called it and stole ${e.users} users!`
    if (e.type === 'busted') return `${names[e.by]} busted!`
    if (e.type === 'pivoted') return `${names[props.view.last!.before.active]} pivoted with ${e.pot} users!`
    if (e.type === 'proven') return `Proven! +${RULES.proveBonus} bonus users.`
    if (e.type === 'dared') return `${names[e.by]} shouted PROVE IT!`
    if (e.type === 'deal') return `${names[e.by]} closed ${mashup(e.deal.a, e.deal.b)} for ${money(e.deal.points)}!`
    if (e.type === 'landed') {
      const m = marketName(state.value.tiles[e.tile]!.market)
      if (e.kind === 'capture') return `${names[e.by]} captured ${m}!`
      return `${names[e.by]} shipped ${e.pot} to ${m}.`
    }
  }
  return `${names[active.value]} goes first.`
})

// Live fuse bar for dare/crash
const fuseRatio = ref(1)
const fuseSeconds = ref(0)
let raf = 0
function tickFuse() {
  const { end, fuseMs, paused: p } = props.view
  if (!end || !fuseMs) {
    fuseRatio.value = 0
    fuseSeconds.value = 0
    return
  }
  const left = p !== null
    ? Math.max(0, p - PIVOT_GRACE_MS)
    : Math.max(0, (end - PIVOT_GRACE_MS) - props.serverTime())
  fuseRatio.value = Math.min(1, left / fuseMs)
  fuseSeconds.value = Math.ceil(left / 1000)
  if (p === null && left > 0) raf = requestAnimationFrame(tickFuse)
}
watch(() => [props.view.serial, props.view.end, props.view.paused], () => {
  cancelAnimationFrame(raf)
  tickFuse()
}, { immediate: true })
onBeforeUnmount(() => cancelAnimationFrame(raf))

function ownerClass(owner: PlayerId | null) {
  return owner === null ? 'empty' : owner === 0 ? 'red' : 'blue'
}
function sendAction(action: Action) {
  if (!paused.value) emit('action', action)
}
</script>

<template>
  <div class="phone" data-on="paper">
    <header class="race">
      <div v-for="side in ([0, 1] as const)" :key="side" class="startup" :class="[side === 0 ? 'red' : 'blue', { up: state.active === side && view.phase === 'play', mine: mySide === side }]">
        <div class="row-top">
          <strong>{{ view.names[side] }}<em v-if="mySide === side"> (you)</em></strong>
          <b>{{ money(score(state, side)) }}</b>
        </div>
        <div class="bar"><i :style="{ width: `${Math.min(100, (score(state, side) / RULES.goal) * 100)}%` }" /></div>
        <div class="tokens">
          <span>{{ state.players[side].pivots }} PIVOT</span>
          <span>{{ state.players[side].proves }} PROVE IT</span>
        </div>
      </div>
    </header>

    <p v-if="mySide === null" class="spectator">Watching live · {{ headline }}</p>
    <p v-else class="newsline">{{ headline }}</p>

    <!-- Game over -->
    <section v-if="view.phase === 'over' && state.winner !== null" class="panel over" :class="state.winner === 0 ? 'red' : 'blue'">
      <p class="eyebrow">Unicorn status: confirmed</p>
      <h2>{{ view.names[state.winner] }} wins</h2>
      <p>{{ state.players[state.winner].deals.length }} {{ state.players[state.winner].deals.length === 1 ? 'deal' : 'deals' }} closed in {{ state.turn }} turns.</p>
      <div class="actions">
        <Button v-if="leading" size="lg" icon="mdi:replay" @click="emit('rematch')">Rematch</Button>
        <Button v-if="leading" variant="line" icon="mdi:account-group" @click="emit('lobby')">Lobby</Button>
        <NightNext big />
      </div>
    </section>

    <!-- Urgent dare / crash -->
    <section v-else-if="state.phase === 'dare' || state.phase === 'crash'" class="panel urgent" :class="state.phase">
      <div class="fuse"><i :style="{ transform: `scaleX(${fuseRatio})` }" /></div>
      <template v-if="isMyDare">
        <h2>{{ view.names[active] }} is shipping {{ state.pot }} users</h2>
        <p>Force one more card? Safe gives them +{{ RULES.proveBonus }}. Crash steals the pot.</p>
        <button type="button" class="big-btn" @click="sendAction({ type: 'prove' })">
          PROVE IT! <span>{{ fuseSeconds }}s</span>
        </button>
      </template>
      <template v-else-if="isMyCrash">
        <h2>CRASH! Save your {{ state.pot }} users</h2>
        <p>Spend a PIVOT token to move your pot to a different market.</p>
        <button type="button" class="big-btn" @click="sendAction({ type: 'pivot' })">
          PIVOT! <span>{{ fuseSeconds }}s</span>
        </button>
      </template>
      <template v-else>
        <h2>{{ state.phase === 'dare' ? `Waiting for ${view.names[rival(active)]}…` : `${view.names[active]} hit a CRASH!` }}</h2>
        <p>{{ state.phase === 'dare' ? `Shipping ${state.pot} users unless they call PROVE IT (${fuseSeconds}s).` : `Waiting to see if they shout PIVOT (${fuseSeconds}s).` }}</p>
      </template>
    </section>

    <!-- Your turn: Pick or Repick -->
    <section v-else-if="isMyTurn && (state.phase === 'pick' || state.phase === 'repick')" class="panel">
      <h2>{{ state.phase === 'repick' ? `PIVOT! Move your ${state.pot} users` : state.watch === rival(active) ? 'Last chance! Pick a market' : 'Pick a market' }}</h2>
      <div class="markets">
        <button
          v-for="idx in legalTargets"
          :key="state.tiles[idx]!.market"
          type="button"
          class="market-btn"
          :class="ownerClass(state.tiles[idx]!.owner)"
          @click="sendAction({ type: 'pick', tile: idx })"
        >
          <strong>{{ marketName(state.tiles[idx]!.market) }}</strong>
          <span>
            <i class="dot" />
            <template v-if="state.tiles[idx]!.owner === null">Empty</template>
            <template v-else-if="state.tiles[idx]!.owner === mySide">Yours · {{ state.tiles[idx]!.users }}</template>
            <template v-else>Rival · {{ state.tiles[idx]!.users }}</template>
          </span>
          <em v-if="state.tiles[idx]!.perk" class="perk">+1 {{ state.tiles[idx]!.perk === 'pivot' ? 'PIVOT' : 'PROVE IT' }}</em>
        </button>
      </div>
    </section>

    <!-- Your turn: Push or Ship -->
    <section v-else-if="isMyTurn && state.phase === 'push'" class="panel push-panel">
      <div class="push-head">
        <div>
          <p class="eyebrow">Target market</p>
          <h2>{{ targetTile ? marketName(targetTile.market) : '' }}</h2>
          <p>{{ shipPreview }}</p>
        </div>
        <div class="stat-box">
          <span>POT</span>
          <b>{{ state.pot }}</b>
          <small :class="{ hot: risk >= 35, warm: risk >= 18 }">{{ risk }}% crash</small>
        </div>
      </div>

      <div v-if="state.drawn.length" class="cards">
        <span v-for="(c, i) in state.drawn" :key="i" class="card" :class="String(c)">
          {{ c === 'viral' ? '×2' : c === 'crash' ? '!' : c }}
        </span>
      </div>

      <div class="push-actions">
        <button type="button" class="big-btn" @click="sendAction({ type: 'push' })">
          PUSH
        </button>
        <button
          v-if="state.drawn.length > 0"
          type="button"
          class="big-btn ship"
          @click="sendAction({ type: 'ship' })"
        >
          SHIP IT ({{ state.pot }})
        </button>
        <button
          v-else
          type="button"
          class="big-btn undo"
          @click="sendAction({ type: 'undo' })"
        >
          UNDO
        </button>
      </div>
    </section>

    <!-- Waiting on rival or spectating -->
    <section v-else class="panel waiting">
      <h2>{{ view.names[active] }}’s turn</h2>
      <p v-if="state.phase === 'push' && targetTile">
        Pushing on <strong>{{ marketName(targetTile.market) }}</strong> · Pot: <b>{{ state.pot }}</b> · Crash risk: <b>{{ risk }}%</b>
      </p>
      <p v-else>Choosing a market…</p>
      <div v-if="state.drawn.length" class="cards">
        <span v-for="(c, i) in state.drawn" :key="i" class="card" :class="String(c)">
          {{ c === 'viral' ? '×2' : c === 'crash' ? '!' : c }}
        </span>
      </div>
    </section>

    <!-- Deals & compact board summary (essential when playing without a TV, handy on phones too) -->
    <section class="meta">
      <div class="deals">
        <h3>Open deals</h3>
        <div class="deal-list">
          <div v-for="(deal, i) in state.deals" :key="i" class="deal">
            <template v-if="deal">
              <div class="deal-top">
                <strong>{{ mashup(deal.a, deal.b) }}</strong>
                <b>{{ money(deal.points) }}</b>
              </div>
              <div class="deal-ends">
                <span :class="ownerClass(state.tiles[tileOf(state, deal.a)]!.owner)">{{ marketName(deal.a) }}</span>
                <span>↔</span>
                <span :class="ownerClass(state.tiles[tileOf(state, deal.b)]!.owner)">{{ marketName(deal.b) }}</span>
              </div>
            </template>
          </div>
        </div>
      </div>

      <div v-if="!view.tv" class="board-summary">
        <h3>Markets</h3>
        <div class="chips">
          <span v-for="t in state.tiles" :key="t.market" class="chip" :class="ownerClass(t.owner)">
            {{ marketName(t.market) }}<b v-if="t.users"> {{ t.users }}</b>
          </span>
        </div>
      </div>
    </section>

    <div v-if="paused" class="pause-veil">
      <div class="pause-card">
        <h2>Paused</h2>
        <Button v-if="leading" size="lg" icon="mdi:play" @click="emit('pause', false)">Resume</Button>
        <p v-else>Waiting for the host to resume…</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.phone {
  position: relative;
  height: 100%;
  overflow: auto;
  background: #0b3a2e;
  color: var(--color-paper);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.race {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.startup {
  background: #082820;
  border: 3px solid #195e4c;
  border-radius: 4px;
  padding: 10px;
}
.startup.red { border-color: #c83e32; }
.startup.blue { border-color: #2f77e0; }
.startup.up {
  background: #103f33;
  outline: 3px solid #f5c400;
}
.row-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 6px;
}
.row-top strong {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 16px;
  overflow-wrap: anywhere;
}
.row-top em {
  font-family: var(--font-body);
  font-style: normal;
  font-size: 13px;
  opacity: 0.8;
}
.row-top b {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 18px;
  color: #f5c400;
  white-space: nowrap;
}
.bar {
  height: 8px;
  background: #041914;
  border-radius: 4px;
  overflow: hidden;
  margin-block: 6px;
}
.bar i {
  display: block;
  height: 100%;
}
.startup.red .bar i { background: #e84838; }
.startup.blue .bar i { background: #3b88f5; }
.tokens {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  opacity: 0.88;
}
.spectator,
.newsline {
  font-size: 16px;
  font-weight: 700;
  background: #082820;
  border-radius: 4px;
  padding: 8px 12px;
}
.panel {
  background: #082820;
  border: 3px solid #1e6b57;
  border-radius: 4px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.panel h2 {
  font-size: clamp(20px, 5vw, 28px);
  line-height: 1.15;
}
.panel p {
  font-size: 16px;
}
.eyebrow {
  font-family: var(--font-label);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.8;
}
.markets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
  gap: 8px;
}
.market-btn {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  background: #f5c400;
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  padding: 10px;
}
.market-btn:active {
  transform: translateY(1px);
}
.market-btn strong {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 16px;
  line-height: 1.15;
}
.market-btn span {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid var(--color-ink);
  background: var(--color-paper);
  flex: none;
}
.market-btn.red .dot { background: #e84838; }
.market-btn.blue .dot { background: #2f77e0; }
.perk {
  align-self: flex-start;
  font-style: normal;
  font-size: 12px;
  font-weight: 700;
  background: var(--color-ink);
  color: #f5c400;
  padding: 2px 6px;
  border-radius: 4px;
}
.push-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.stat-box {
  text-align: center;
  background: #041914;
  border: 3px solid #f5c400;
  border-radius: 4px;
  padding: 8px 14px;
  min-width: 92px;
}
.stat-box span {
  display: block;
  font-size: 12px;
  font-weight: 700;
  opacity: 0.8;
}
.stat-box b {
  display: block;
  font-family: var(--font-display);
  font-size: 30px;
  line-height: 1.05;
  color: #f5c400;
}
.stat-box small {
  font-size: 13px;
  font-weight: 700;
}
.stat-box small.warm { color: #f5c400; }
.stat-box small.hot { color: #ff6b57; }
.cards {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.card {
  min-width: 44px;
  height: 54px;
  display: grid;
  place-items: center;
  background: var(--color-paper);
  color: var(--color-ink);
  border: 3px solid var(--color-ink);
  border-radius: 4px;
  font-family: var(--font-display);
  font-size: 22px;
}
.card.viral {
  background: #f5c400;
}
.card.crash {
  background: #d93829;
  color: var(--color-paper);
}
.push-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.big-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 64px;
  padding: 12px 16px;
  background: #f5c400;
  color: var(--color-ink);
  border: 4px solid var(--color-ink);
  border-radius: 4px;
  font-family: var(--font-display);
  font-size: clamp(20px, 4.8vw, 28px);
}
.big-btn.ship {
  background: var(--color-paper);
}
.big-btn.undo {
  background: #144d3e;
  color: var(--color-paper);
  border-color: var(--color-paper);
}
.urgent {
  border-color: #f5c400;
}
.urgent.crash {
  border-color: #e84838;
}
.fuse {
  height: 12px;
  background: #041914;
  border-radius: 4px;
  overflow: hidden;
}
.fuse i {
  display: block;
  height: 100%;
  background: #f5c400;
  transform-origin: left center;
}
.urgent.crash .fuse i {
  background: #e84838;
}
.over.red { border-color: #e84838; }
.over.blue { border-color: #3b88f5; }
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.meta {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.meta h3 {
  font-size: 16px;
  margin-bottom: 6px;
  opacity: 0.85;
}
.deal-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 8px;
}
.deal {
  background: #082820;
  border: 2px solid #195e4c;
  border-radius: 4px;
  padding: 8px 10px;
}
.deal-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 15px;
}
.deal-top b {
  color: #f5c400;
}
.deal-ends {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
  font-size: 13px;
  font-weight: 700;
}
.deal-ends span.red { color: #ff8073; }
.deal-ends span.blue { color: #7db4ff; }
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  background: #082820;
  border: 2px solid #195e4c;
  border-radius: 4px;
  padding: 4px 8px;
  font-size: 13px;
  font-weight: 700;
}
.chip.red { border-color: #e84838; color: #ffb3aa; }
.chip.blue { border-color: #3b88f5; color: #b5d4ff; }
.pause-veil {
  position: fixed;
  inset: 0;
  z-index: 20;
  background: rgba(6, 20, 16, 0.86);
  display: grid;
  place-items: center;
  padding: 20px;
}
.pause-card {
  background: #0d4a3b;
  border: 4px solid var(--color-paper);
  border-radius: 4px;
  padding: 24px 28px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
</style>
