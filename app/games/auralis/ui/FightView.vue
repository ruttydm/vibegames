<script setup lang="ts">
import { beastOf } from '../content/beasts'
import { itemOf } from '../content/items'
import { CLASS_NAMES, TRICKS, skillOf } from '../content/skills'
import { LATE, type Actor } from '../fight'
import { clock, moveName, short, useAuralis } from '../play'
import { RANKS } from '../rules'
import { Stage } from '../stage'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'
import SkillBox from './SkillBox.vue'

/** The fight: the stage, and around it whose health is what, what the others are up to, and what you can do about it. */
const game = useAuralis(), desk = useDesk(), { fight, hero, me, state, beatCount } = game
const canvas = ref<HTMLCanvasElement>(), over = ref<HTMLCanvasElement>(), head = ref<HTMLElement>(), foot = ref<HTMLElement>(), root = ref<HTMLElement>()
const emit = defineEmits<{ done: []; hit: [what: string, heavy: boolean] }>()
let stage: Stage | undefined, off: (() => void) | undefined, watcher: ResizeObserver | undefined

const side = computed(() => me.value?.side ?? 0)
const all = computed(() => {
  void beatCount.value
  return [...fight.value?.actors ?? []]
})
const foes = computed(() => all.value.filter(one => one.side !== side.value).sort((a, b) => Number(a.kind === 'pet') - Number(b.kind === 'pet')))
const mates = computed(() => all.value.filter(one => one.side === side.value && one !== me.value))
const target = computed(() => foes.value.find(one => one.id === me.value?.focus && one.hp > 0) ?? foes.value.find(one => one.hp > 0) ?? foes.value[0])
const ended = computed(() => fight.value?.over)
const t = ref(0)
const ticker = setInterval(() => t.value = fight.value?.clock() ?? 0, 100)

const ICONS: Record<string, [icon: string, text: string, bad?: 1]> = {
  burn: ['mdi:fire', 'Burning or poisoned', 1], mend: ['mdi:leaf', 'Getting better'], shield: ['mdi:shield', 'Shielded'], slow: ['mdi:snail', 'Slowed', 1], haste: ['mdi:run-fast', 'Faster'], stun: ['mdi:star-circle', 'Stunned', 1], weak: ['mdi:arm-flex-outline', 'Hits softer', 1], open: ['mdi:target', 'Takes more', 1], might: ['mdi:arm-flex', 'Hits harder'], taunt: ['mdi:bullhorn', 'Draws their attention'], dodge: ['mdi:weather-windy', 'Hard to hit'], thorns: ['mdi:cactus', 'Hurts whoever hits them']
}
const part = (one: Actor) => Math.max(0, Math.min(100, one.hp / one.stats.health * 100))
const casting = computed(() => {
  const one = target.value, cast = one?.cast
  if (!cast || !fight.value) return
  const move = one!.moves.find(other => other.id === cast.move), trick = TRICKS[cast.move.replace(/\d+$/, '') as keyof typeof TRICKS]
  return { name: moveName(one, cast.move), heavy: move?.heavy, about: trick?.about, long: (move?.cast ?? 1) * 1000, left: cast.ends - t.value, key: cast.ends }
})
/** When a skill is ready again */
const waits = (id: string) => Math.max(0, (me.value?.ready[id] ?? 0) - t.value)
const coolOf = (id: string) => (me.value?.moves.find(move => move.id === id)?.cool ?? 1) * 1000
const poor = (id: string) => (me.value?.moves.find(move => move.id === id)?.cost ?? 0) > (me.value?.mp ?? 0)
const sipping = computed(() => Math.max(0, (me.value?.drank ?? -12000) + 12000 - t.value))
const use = (what: string) => {
  if (ended.value || !me.value || me.value.hp <= 0) return
  if (me.value.moves.some(move => move.id === what)) me.value.want = what
  game.beatCount.value++
  game.say({ do: 'use', what })
}
const aim = (id: string) => {
  if (!me.value) return
  me.value.focus = id
  game.beatCount.value++
  game.say({ do: 'aim', at: id })
}
const auto = computed(() => !hero.value.manual)
const title = computed(() => {
  const { kind, beast, lair } = fight.value!
  return kind === 'duel' || kind === 'dare' ? 'In the arena' : kind === 'boss' ? 'World boss' : lair ? 'Champion' : beastOf(beast ?? '')?.rank === 'rare' ? 'Rare' : ''
})
const late = computed(() => t.value > LATE - 30000)

/** What a win brought, counted in */
const loot = computed(() => ended.value?.loot)
const next = computed(() => state.value.hunt && state.value.until ? Math.max(0, state.value.until - desk.now.value) : 0)
const known = (id: string) => itemOf(id)?.name ?? id
const rankUp = computed(() => {
  const favour = ended.value?.favour
  if (!favour) return
  const was = RANKS.filter(([least]) => favour[0] >= least).length, is = RANKS.filter(([least]) => favour[1] >= least).length
  return is > was ? RANKS[is - 1]![1] : undefined
})

function keys(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey || event.altKey || !fight.value) return
  const skill = me.value && hero.value.bar[Number(event.key) - 1]
  if (skill) use(skill)
  else if (event.key === 'q') use('health')
  else if (event.key === 'e') use('mana')
  else if (event.key === 'Tab' && foes.value.filter(one => one.hp > 0).length > 1) {
    const up = foes.value.filter(one => one.hp > 0)
    aim(up[(up.findIndex(one => one.id === target.value?.id) + 1) % up.length]!.id)
  } else return
  event.preventDefault()
}

let shown: string | undefined
function begin() {
  const now = fight.value
  if (!stage || !now) return
  if (shown === now.id) return
  shown = now.id
  stage.set(now.zone, !!now.lair, now.actors, { mine: now.you, turned: now.actors.find(one => one.id === now.you)?.side === 1 })
  measure()
}
function measure() {
  if (!stage || !root.value) return
  const h = root.value.clientHeight || 1
  stage.inset = [(head.value?.offsetHeight ?? 0) / h, (foot.value?.offsetHeight ?? 0) / h]
  stage.arrange()
}
onMounted(() => {
  stage = new Stage(canvas.value!, over.value!)
  stage.onHit = (what, heavy) => emit('hit', what, heavy)
  off = game.on((beat, actors) => {
    if (!stage) return
    const now = fight.value!
    if (beat.k === 'join') stage.add(beat.actor)
    stage.tell(beat, (actor, move) => {
      const one = actors.find(other => other.id === actor)
      return one?.moves.find(other => other.id === move)?.glow ?? one?.basic.glow
    })
    if ('to' in beat && beat.to === now.you && me.value) stage.wounded = me.value.hp / me.value.stats.health
  })
  watcher = new ResizeObserver(measure)
  for (const el of [root.value, head.value, foot.value]) if (el) watcher.observe(el)
  begin()
  window.addEventListener('keydown', keys)
})
watch(() => fight.value?.id, () => nextTick(begin))
watch(() => me.value && me.value.hp / me.value.stats.health, left => stage && left !== undefined && (stage.wounded = left))
onBeforeUnmount(() => {
  clearInterval(ticker)
  off?.()
  watcher?.disconnect()
  stage?.stop()
  window.removeEventListener('keydown', keys)
})
function look(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !root.value) return
  const { left, top, width, height } = root.value.getBoundingClientRect()
  stage?.look((event.clientX - left) / width * 2 - 1, (event.clientY - top) / height * 2 - 1)
}
/** Tap on somebody to go for them. */
function pick(event: MouseEvent) {
  if (!root.value || foes.value.length < 2) return
  const { left, top, width, height } = root.value.getBoundingClientRect(), id = stage?.pick((event.clientX - left) / width, (event.clientY - top) / height)
  if (id) aim(id)
}
</script>

<template>
  <div v-if="fight" ref="root" class="fight" :class="{ hurt: me && part(me) < 30 }" @pointermove="look" @pointerleave="stage?.away()" @click="pick">
    <canvas ref="canvas" />
    <canvas ref="over" />
    <div ref="head" class="head">
      <template v-if="target">
        <div class="who">
          <h3>{{ target.name }}</h3><span class="small dim">Level {{ target.level }}</span><span v-if="title" class="rank">{{ title }}</span>
          <span class="marks"><Icon v-for="one in target.states" :key="one.state + one.by" :name="ICONS[one.state]![0]" :title="ICONS[one.state]![1]" :class="{ theirs: ICONS[one.state]![2] }" /></span>
        </div>
        <div class="meter big"><i :style="{ width: part(target) + '%' }" /><b>{{ short(Math.max(0, target.hp)) }} / {{ short(target.stats.health) }}</b></div>
        <div class="cast" :class="{ on: casting, heavy: casting?.heavy }">
          <template v-if="casting"><i :key="casting.key" :style="{ animationDuration: casting.long + 'ms', animationDelay: -(casting.long - casting.left) + 'ms' }" /><b>{{ casting.name }}<template v-if="casting.about">: {{ casting.about }}</template></b></template>
        </div>
      </template>
      <div v-if="foes.length > 1" class="foes">
        <button v-for="one in foes" :key="one.id" class="foe" :class="{ on: one === target, out: one.hp <= 0 }" :disabled="one.hp <= 0" @click.stop="aim(one.id)"><span>{{ one.name }}</span><span class="meter"><i :style="{ width: part(one) + '%' }" /></span></button>
      </div>
    </div>

    <p v-if="late && !ended" class="late">This is taking too long. It gets stronger.</p>

    <div ref="foot" class="foot" @click.stop>
      <div v-if="mates.length" class="mates">
        <div v-for="one in mates" :key="one.id" class="mate" :class="{ out: one.hp <= 0 }">
          <img :src="one.kind === 'pet' ? `/games/auralis/art/small/${one.art}.webp` : `/games/auralis/art/faces/${one.art}.webp`" alt="" :class="{ round: one.kind !== 'pet' }">
          <div><span>{{ one.name }}</span><span class="meter"><i :style="{ width: part(one) + '%' }" /></span></div>
        </div>
      </div>
      <div v-if="me" class="bars">
        <div><div class="meter"><i :style="{ width: part(me) + '%' }" /><b>{{ short(Math.max(0, me.hp)) }} / {{ short(me.stats.health) }}</b></div></div>
        <div><div class="meter mana" :title="CLASS_NAMES[hero.who].mana"><i :style="{ width: me.mp / me.stats.mana * 100 + '%' }" /><b>{{ CLASS_NAMES[hero.who].mana }} {{ Math.round(me.mp) }}</b></div></div>
        <span class="marks"><Icon v-for="one in me.states" :key="one.state + one.by" :name="ICONS[one.state]![0]" :title="ICONS[one.state]![1]" :class="{ ours: ICONS[one.state]![2] }" /></span>
      </div>
      <div v-if="me" class="keys">
        <button v-for="(id, i) in hero.bar" :key="id" class="key2" :class="{ want: me.want === id, poor: poor(id), cold: waits(id) > 0 }" :disabled="!!ended || me.hp <= 0" :title="`${skillOf(id)?.name}: ${skillOf(id)?.about}`" @click="use(id)">
          <SkillBox :id="id" />
          <i v-if="waits(id)" :key="me.ready[id]" :style="{ animationDuration: coolOf(id) + 'ms', animationDelay: -(coolOf(id) - waits(id)) + 'ms' }" />
          <b v-if="waits(id) > 900">{{ Math.ceil(waits(id) / 1000) }}</b>
          <span class="name">{{ skillOf(id)?.name }}</span><em class="hint">{{ i + 1 }}</em>
        </button>
        <button v-for="what in (['health', 'mana'] as const)" :key="what" class="key2 sip" :disabled="!me.belt?.[what] || !!ended || me.hp <= 0" :class="{ want: me.want === what, poor: !me.belt?.[what], cold: sipping > 0 }" @click="use(what)">
          <ItemBox :id="what + 'potion'" as="span" />
          <i v-if="sipping" :key="me.drank" :style="{ animationDuration: '12s', animationDelay: -(12000 - sipping) + 'ms' }" />
          <b class="count">{{ me.belt?.[what] ?? 0 }}</b><em class="hint">{{ what === 'health' ? 'Q' : 'E' }}</em>
        </button>
      </div>
      <div class="row tight deeds">
        <button class="b slim" :aria-pressed="auto" @click="game.say({ do: 'manual', on: auto })"><Icon :name="auto ? 'mdi:autorenew' : 'mdi:gesture-tap'" /> {{ auto ? 'Skills by themselves' : 'You say which skills' }}</button>
        <button v-if="state.hunt" class="b slim push" @click="game.say({ do: 'stop' })">Stop after this</button>
        <button v-if="!ended && fight.kind !== 'boss'" class="b slim" :class="{ push: !state.hunt }" @click="game.say({ do: 'flee' })">{{ fight.kind === 'wild' ? 'Run' : 'Give up' }}</button>
      </div>
    </div>

    <Transition name="rise">
      <div v-if="ended" class="end" @click.stop="emit('done')">
        <h2>{{ ended.won ? fight.kind === 'duel' || fight.kind === 'dare' ? 'The crowd is yours' : loot?.tamed ? 'It follows you now' : 'You won' : fight.kind === 'duel' || fight.kind === 'dare' ? 'Not this time' : 'You fell' }}</h2>
        <p v-if="!ended.won && fight.kind === 'wild'" class="small">You wake up at the camp, with everything you had. Better gear, a potion or a beast at your side make the difference.</p>
        <template v-if="loot">
          <p v-if="loot.levels" class="level">Level {{ hero.level }}</p>
          <p class="gains"><span v-if="loot.xp">+{{ short(loot.xp) }} experience</span><span class="gold">+{{ short(loot.gold + loot.sold) }} gold</span></p>
          <p v-if="loot.tamed" class="good">{{ beastOf(loot.tamed)?.name }} eats from your hand.</p>
          <p v-if="loot.star" class="good">{{ beastOf(loot.star)?.name }} has earned a star.</p>
          <div v-if="loot.items.length || loot.pieces.length" class="got">
            <div v-for="piece in loot.pieces" :key="piece.u"><ItemBox :id="piece.id" as="span" :piece="piece" /></div>
            <div v-for="[id, n] in loot.items" :key="id"><ItemBox :id="id" as="span" :n="n" /></div>
          </div>
          <p v-if="loot.pieces.length" class="small">{{ loot.pieces.map(piece => known(piece.id)).join(', ') }}</p>
          <p v-if="loot.rare" class="rare"><Icon name="mdi:star-four-points" /> Something rare has shown itself. Look at the map.</p>
        </template>
        <p v-if="ended.laurels" class="gold">+{{ ended.laurels }} laurels</p>
        <p v-if="ended.favour" class="small">Favour {{ ended.favour[0] }} → {{ ended.favour[1] }}<template v-if="rankUp">. You are a {{ rankUp }} now</template></p>
        <p v-if="state.hunt" class="small dim">{{ state.doing === 'rest' && next > 1500 ? `Catching your breath, ${clock(next)}` : 'Looking for the next one…' }}</p>
        <button v-else class="b go" @click.stop="emit('done')">Go on</button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.fight {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #120c08;
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
canvas + canvas {
  pointer-events: none;
}
.head {
  position: absolute;
  inset: 0 0 auto;
  padding: 12px 16px 22px;
  background: linear-gradient(#120b07d9, #120b0700);
}
.who {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 10px;
  margin-bottom: 6px;
}
h3 {
  text-shadow: 0 2px 4px #000;
}
.rank {
  color: var(--bright);
  font-weight: 700;
  font-size: 14.5px;
}
.marks {
  display: flex;
  gap: 4px;
  font-size: 19px;
  color: var(--good);
  min-height: 19px;
  margin-left: auto;
}
.marks .theirs {
  color: #ffc46b;
}
.marks .ours {
  color: var(--bad);
}
.meter.big {
  height: 17px;
}
.meter.big b {
  font-size: 13.5px;
}
.cast {
  position: relative;
  height: 20px;
  margin-top: 5px;
  border-radius: 3px;
  overflow: hidden;
}
.cast.on {
  background: #0009;
}
.cast i {
  position: absolute;
  inset: 0;
  background: #b98a3a;
  transform-origin: left;
  animation: fill linear both;
}
.cast.heavy i {
  background: #d8542f;
}
.cast b {
  position: relative;
  display: block;
  text-align: center;
  font-size: 14px;
  line-height: 20px;
  text-shadow: 0 1px 2px #000;
}
@keyframes fill {
  from {
    transform: scaleX(0);
  }
}
.foes {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.foe {
  flex: 1;
  max-width: 170px;
  min-height: 40px;
  padding: 4px 8px 6px;
  text-align: left;
  border: 1.5px solid #5d4020;
  border-radius: 5px;
  background: #1b120cc4;
  font-size: 14px;
  font-weight: 700;
}
.foe.on {
  border-color: var(--bright);
}
.foe .meter {
  display: block;
  height: 7px;
  margin-top: 3px;
}
.out {
  opacity: 0.4;
}
.late {
  position: absolute;
  top: 34%;
  inset-inline: 0;
  text-align: center;
  font-weight: 700;
  color: #ffb08f;
  text-shadow: 0 1px 4px #000, 0 0 12px #000;
}
.foot {
  position: absolute;
  inset: auto 0 0;
  padding: 10px 12px 12px;
  background: linear-gradient(#1b120cd9, #1b120cf7);
  border-top: 2px solid var(--edge);
}
.mates {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}
.mate {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 112px;
  font-size: 13.5px;
  font-weight: 700;
}
.mate img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}
.mate img.round {
  object-fit: cover;
  border-radius: 50%;
}
.mate div {
  flex: 1;
  min-width: 0;
}
.mate span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mate .meter {
  height: 7px;
  margin-top: 2px;
}
.bars {
  display: flex;
  gap: 9px;
  align-items: center;
}
.bars > div {
  flex: 1;
}
.bars .meter {
  height: 18px;
}
.bars .meter b {
  font-size: 13.5px;
}
.keys {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 6px;
  margin: 9px 0;
  max-width: 640px;
}
.key2 {
  position: relative;
  aspect-ratio: 1;
  max-height: 84px;
  border: 1.5px solid var(--rim);
  border-radius: 6px;
  overflow: hidden;
  background: #0d0805;
}
.key2 > .skill, .key2 > .thing {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
}
.key2:active:not(:disabled) {
  transform: scale(0.95);
}
.key2.want {
  border-color: var(--bright);
  box-shadow: 0 0 0 1.5px var(--bright);
}
.key2.poor > .skill, .key2.poor > .thing {
  filter: grayscale(0.8) brightness(0.6);
}
.key2 i {
  position: absolute;
  inset: 0;
  background: #0d0805c4;
  transform-origin: top;
  animation: cool linear both;
}
@keyframes cool {
  to {
    transform: scaleY(0);
  }
}
.key2 b {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font: 700 22px/1 'Alegreya Sans', sans-serif;
  text-shadow: 0 1px 4px #000, 0 0 3px #000;
}
.key2 b.count {
  place-items: end;
  padding: 0 6px 5px;
  font-size: 17px;
}
.key2 .name {
  position: absolute;
  inset: auto 0 0;
  padding: 7px 2px 2px;
  font-size: 12px;
  line-height: 1;
  font-weight: 700;
  text-align: center;
  background: linear-gradient(#0000, #000c);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hint {
  display: none;
}
.end {
  position: absolute;
  left: 50%;
  top: 40%;
  transform: translate(-50%, -50%);
  width: min(360px, calc(100% - 32px));
  padding: 15px 18px 17px;
  text-align: center;
  background: #1b120cf0;
  border: 2px solid var(--edge);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  cursor: pointer;
}
.end.rise-enter-from, .end.rise-leave-to {
  transform: translate(-50%, -42%);
}
.level {
  font: 700 22px/1 Almendra, serif;
  color: var(--bright);
}
.gains {
  display: flex;
  gap: 16px;
  font-weight: 700;
}
.got {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}
.got > div {
  width: 50px;
}
.rare {
  color: var(--bright);
  font-weight: 700;
}
.end .b {
  margin-top: 3px;
  min-width: 140px;
}
@media (hover: hover) and (pointer: fine) {
  .hint {
    display: block;
    position: absolute;
    left: 5px;
    top: 3px;
    font-style: normal;
    font-size: 13px;
    font-weight: 700;
    line-height: 1;
    text-shadow: 0 1px 2px #000, 0 0 3px #000;
  }
}
@container aur (min-aspect-ratio: 1/1) {
  .head {
    left: 50%;
    padding: 10px 16px 20px;
    background: none;
  }
  .who {
    text-shadow: 0 1px 4px #000;
  }
  .foot {
    display: grid;
    grid-template-columns: minmax(170px, 260px) minmax(0, 1fr);
    gap: 4px 16px;
    align-items: center;
  }
  .bars {
    flex-direction: column;
    align-items: stretch;
    gap: 5px;
    grid-column: 1;
  }
  .bars > div {
    flex: none;
  }
  .bars .marks {
    margin: 0;
  }
  .mates {
    grid-column: 1 / -1;
    margin: 0;
  }
  .keys {
    grid-column: 2;
    grid-row: 2;
    grid-auto-columns: minmax(44px, 76px);
    margin: 4px 0;
  }
  .foot:not(:has(.mates)) .keys {
    grid-row: 1;
  }
  .deeds {
    grid-column: 1 / -1;
  }
}
@container aur (min-aspect-ratio: 1/1) and (max-height: 520px) {
  .head {
    padding: 5px 12px 8px;
  }
  .who {
    margin-bottom: 2px;
  }
  .meter.big {
    height: 14px;
  }
  .cast {
    height: 15px;
    margin-top: 3px;
  }
  .foes {
    margin-top: 2px;
  }
  .foe {
    min-height: 30px;
    padding: 2px 8px 5px;
  }
  .foot {
    padding: 6px 10px 7px;
  }
  .keys {
    grid-auto-columns: 52px;
  }
  .key2 .name {
    display: none;
  }
  .deeds {
    grid-column: 2;
    grid-row: 1;
  }
  .foot .mates {
    grid-column: 1;
  }
  .foot .bars .marks {
    display: none;
  }
  .foot:not(:has(.mates)) .deeds {
    grid-row: 2;
    grid-column: 1 / -1;
  }
}
</style>
