<script setup lang="ts">
import { CLASS_WEIGHT, SLOTS, gearOf, itemOf, type Slot } from '../content/items'
import { CLASS_NAMES, skillOf, type When } from '../content/skills'
import { MOST_RANK, WHENS, barSize, best, learned, piecesWorn, pointsLeft, powerOf, rankOf, sideSize, statsFor } from '../hero'
import { long, short, useAuralis } from '../play'
import { BAG, MOST_PLUS, RARITIES, forgetPrice, need, sellPrice, type Piece } from '../rules'
import { SKILLS } from '../content/skills'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'
import PieceCard from './PieceCard.vue'
import SkillBox from './SkillBox.vue'

/** You: what you wear and carry, what you can do, and when you do it by yourself. */
const game = useAuralis(), desk = useDesk(), { hero } = game
const part = ref<'gear' | 'skills' | 'deeds'>('gear')
const open = ref<number>()
const piece = computed(() => hero.value.bag.find(one => one.u === open.value) ?? Object.values(hero.value.worn).find(one => one?.u === open.value))
const stats = computed(() => statsFor(hero.value))
const LEFT: Slot[] = ['head', 'body', 'feet'], RIGHT: Slot[] = ['weapon', 'amulet', 'ring']
const SLOT_ICONS: Record<Slot, string> = { head: 'mdi:hat-fedora', body: 'mdi:tshirt-crew', feet: 'mdi:shoe-formal', weapon: 'mdi:sword', amulet: 'mdi:necklace', ring: 'mdi:ring' }
const bag = computed(() => [...hero.value.bag].sort((a, b) => SLOTS.indexOf(gearOf(a.id)!.slot) - SLOTS.indexOf(gearOf(b.id)!.slot) || worth(b) - worth(a)))
const worth = (one: Piece) => sellPrice(gearOf(one.id)!, one)
const stuff = computed(() => Object.entries(hero.value.stock).filter(([id]) => itemOf(id)?.kind === 'material'))
const supplies = computed(() => Object.entries(hero.value.stock).filter(([id]) => itemOf(id)?.kind === 'supply'))
const thing = ref<string>()
const upgrade = computed(() => best(hero.value).length)
/** What nobody will miss: plain and fine ones without work in them, and worse than what you wear */
const junk = computed(() => hero.value.bag.filter(one => one.r < 2 && !one.p && !best(hero.value).includes(one.u)))
const gold = computed(() => junk.value.reduce((all, one) => all + worth(one), 0))
const weight = computed(() => CLASS_WEIGHT[hero.value.who])

const skills = computed(() => SKILLS[hero.value.who]), known = computed(() => new Set(learned(hero.value).map(one => one.id)))
const skill = ref<string>()
const chosen = computed(() => skill.value ? skillOf(skill.value) : undefined)
const points = computed(() => pointsLeft(hero.value))
function toggle(id: string) {
  const { bar } = hero.value, size = barSize(hero.value.level)
  game.say({ do: 'bar', list: bar.includes(id) ? bar.filter(one => one !== id) : bar.length < size ? [...bar, id] : [...bar.slice(0, size - 1), id] })
}
const when = (id: string, value: string) => game.say({ do: 'rules', list: hero.value.rules.map(rule => rule[0] === id ? [id, value as When] : rule) })
function up(i: number) {
  const list = [...hero.value.rules]
  ;[list[i - 1], list[i]] = [list[i]!, list[i - 1]!]
  game.say({ do: 'rules', list })
}
const sip = (event: Event) => game.say({ do: 'sip', at: Number((event.target as HTMLInputElement).value) })
</script>

<template>
  <div class="col">
    <div class="tabs2" role="tablist">
      <button :class="{ on: part === 'gear' }" role="tab" :aria-selected="part === 'gear'" @click="part = 'gear'">Gear and bag<span v-if="upgrade" class="mark" title="Something in your bag is better" /></button>
      <button :class="{ on: part === 'skills' }" role="tab" :aria-selected="part === 'skills'" @click="part = 'skills'">Skills<span v-if="points" class="mark" title="Points to spend" /></button>
      <button :class="{ on: part === 'deeds' }" role="tab" :aria-selected="part === 'deeds'" @click="part = 'deeds'">Deeds</button>
    </div>

    <template v-if="part === 'gear'">
      <div class="doll">
        <div class="side"><div v-for="slot in LEFT" :key="slot" class="slot"><ItemBox v-if="hero.worn[slot]" :id="hero.worn[slot]!.id" :piece="hero.worn[slot]" :on="open === hero.worn[slot]!.u" @click="open = hero.worn[slot]!.u" /><span v-else class="none" :title="`Nothing on: ${slot}`"><Icon :name="SLOT_ICONS[slot]" /></span></div></div>
        <div class="me">
          <img :src="`/games/auralis/art/faces/${hero.who}-${hero.look}.webp`" alt="">
          <div class="name"><h3>{{ hero.name }}<small v-if="hero.title" class="gold"> {{ hero.title }}</small></h3><p class="small dim">{{ CLASS_NAMES[hero.who].name }}, level {{ hero.level }}</p></div>
        </div>
        <div class="side"><div v-for="slot in RIGHT" :key="slot" class="slot"><ItemBox v-if="hero.worn[slot]" :id="hero.worn[slot]!.id" :piece="hero.worn[slot]" :on="open === hero.worn[slot]!.u" @click="open = hero.worn[slot]!.u" /><span v-else class="none" :title="`Nothing on: ${slot}`"><Icon :name="SLOT_ICONS[slot]" /></span></div></div>
      </div>
      <div v-if="piece" class="plank on"><PieceCard :piece="piece" @close="open = undefined" /></div>
      <div class="stats">
        <div><span>Power</span><b class="gold">{{ short(powerOf(stats)) }}</b></div><div><span>Attack</span><b>{{ short(stats.attack) }}</b></div><div><span>Health</span><b>{{ short(stats.health) }}</b></div><div><span>Armour</span><b>{{ short(stats.armour) }}</b></div><div><span>Luck</span><b>{{ Math.round(stats.luck * 100) }}%</b></div><div><span>Speed</span><b>+{{ Math.round(stats.haste * 100) }}%</b></div>
      </div>
      <button v-if="upgrade" class="b go" @click="game.say({ do: 'best' }); game.hear('wear')">Wear the best I have</button>
      <div class="line" />
      <div class="head"><h3>Bag</h3><span class="small dim">{{ hero.bag.length }} of {{ BAG }}</span><button class="b slim push" @click="desk.open('shop')">Shop</button></div>
      <div v-if="bag.length" class="grid"><ItemBox v-for="one in bag" :key="one.u" :id="one.id" :piece="one" :on="open === one.u" :short="gearOf(one.id)!.weight !== undefined && gearOf(one.id)!.weight !== weight" @click="open = open === one.u ? undefined : one.u" /></div>
      <p v-else class="empty">No gear in here yet. Beasts drop some, and Brunna makes it.</p>
      <div v-if="junk.length > 2" class="row">
        <button class="b slim" @click="game.say({ do: 'sell', list: junk.map(one => one.u) }); game.hear('coins')">Sell {{ junk.length }} plain ones, {{ gold }} gold</button>
        <button class="b slim" @click="game.say({ do: 'scrap', list: junk.map(one => one.u) })">Take them apart</button>
      </div>
      <div v-if="thing" class="plank on thing">
        <div class="pic"><ItemBox as="span" :id="thing" /></div>
        <div><b>{{ itemOf(thing)?.name }}</b><p class="small dim">{{ (itemOf(thing) as { about: string }).about }}</p></div>
        <button v-if="thing === 'homestone' && hero.zone !== 'town'" class="b slim push" @click="game.say({ do: 'home' }); desk.close()">Use</button>
        <button v-else-if="thing === 'lure' && !hero.lure" class="b slim push" @click="game.say({ do: 'apply', id: 'lure' }); thing = undefined">Use</button>
      </div>
      <div class="grid">
        <ItemBox v-for="[id, n] in supplies" :key="id" :id="id" :n="n" :on="thing === id" @click="thing = thing === id ? undefined : id" />
        <ItemBox v-for="[id, n] in stuff" :key="id" :id="id" :n="n" :on="thing === id" @click="thing = thing === id ? undefined : id" />
      </div>
    </template>

    <template v-else-if="part === 'skills'">
      <p class="dim">Your hero uses these alone, in the order below. Tap one in a fight to use it right now.<template v-if="points"> You have <b class="gold">{{ points }} {{ points > 1 ? 'points' : 'point' }}</b> to spend.</template></p>
      <div class="skills">
        <button v-for="one in skills" :key="one.id" class="skillbox" :class="{ on: skill === one.id, off: !known.has(one.id), bar: hero.bar.includes(one.id) }" @click="skill = skill === one.id ? undefined : one.id">
          <SkillBox :id="one.id" /><span>{{ known.has(one.id) ? one.name : `Level ${one.level}` }}</span>
          <em v-if="known.has(one.id)" :aria-label="`Rank ${rankOf(hero, one.id)}`"><i v-for="n in MOST_RANK" :key="n" :class="{ on: n <= rankOf(hero, one.id) }" /></em>
        </button>
      </div>
      <div v-if="chosen" class="plank on col card">
        <div class="head"><h3>{{ chosen.name }}</h3><span class="small dim">{{ chosen.cost }} {{ CLASS_NAMES[hero.who].mana.toLowerCase() }}, {{ chosen.cast ? chosen.cast + ' s to cast, ' : '' }}ready every {{ chosen.cool }} s</span></div>
        <p>{{ chosen.about }}</p>
        <div v-if="known.has(chosen.id)" class="row">
          <button class="b" :class="{ go: !hero.bar.includes(chosen.id) }" :disabled="hero.bar.includes(chosen.id) && hero.bar.length === 1" @click="toggle(chosen.id)">{{ hero.bar.includes(chosen.id) ? 'Leave it at home' : 'Take it along' }}</button>
          <button v-if="rankOf(hero, chosen.id) < MOST_RANK" class="b" :disabled="points < rankOf(hero, chosen.id)" @click="game.say({ do: 'train', id: chosen.id }); game.hear('train')">Train, {{ rankOf(hero, chosen.id) }} {{ rankOf(hero, chosen.id) > 1 ? 'points' : 'point' }}: 12% stronger</button>
        </div>
        <p v-else class="small dim">You learn this at level {{ chosen.level }}.</p>
      </div>
      <div class="line" />
      <h3>In a fight, in this order</h3>
      <div v-for="(rule, i) in hero.rules" :key="rule[0]" class="rule">
        <button :disabled="!i" aria-label="Earlier" @click="up(i)"><Icon :name="i ? 'mdi:arrow-up' : 'mdi:numeric-1'" /></button>
        <div class="mini"><SkillBox :id="rule[0]" /></div>
        <b>{{ skillOf(rule[0])?.name }}</b>
        <select :value="rule[1]" :aria-label="`When to use ${skillOf(rule[0])?.name}`" @change="when(rule[0], ($event.target as HTMLSelectElement).value)"><option v-for="(text, key) in WHENS" :key="key" :value="key">{{ text }}</option></select>
      </div>
      <label class="sip"><span>Drink a health potion below <b>{{ Math.round(hero.sip * 100) }}%</b></span><input type="range" min="0" max="0.8" step="0.05" :value="hero.sip" @change="sip"></label>
      <div class="row">
        <button class="b slim" @click="game.say({ do: 'bar', list: [], auto: 1 })">Choose for me</button>
        <button v-if="Object.keys(hero.ranks).length" class="b slim" :disabled="hero.gold < forgetPrice(hero.level)" @click="game.say({ do: 'unlearn' })">All points back, {{ forgetPrice(hero.level) }} gold</button>
      </div>
    </template>

    <template v-else>
      <div class="stats">
        <div><span>Fights won</span><b>{{ hero.tally.wins }}</b></div><div><span>Times you fell</span><b>{{ hero.tally.falls }}</b></div><div><span>In battle</span><b>{{ long(hero.tally.seconds) }}</b></div><div><span>Duels won</span><b>{{ hero.tally.duels }}</b></div><div><span>World bosses</span><b>{{ hero.tally.bosses }}</b></div><div><span>To next level</span><b>{{ hero.level < 40 ? short(need(hero.level) - hero.xp) : 'The top' }}</b></div>
      </div>
      <p class="small dim">Up to {{ sideSize(hero) }} {{ sideSize(hero) > 1 ? 'beasts' : 'beast' }} at your side, {{ barSize(hero.level) }} skills on your belt, {{ piecesWorn(hero).filter(({ piece: one }) => one.p === MOST_PLUS).length }} pieces at +{{ MOST_PLUS }}, {{ piecesWorn(hero).filter(({ piece: one }) => one.r === 3).length }} {{ RARITIES[3].toLowerCase() }} ones on you.</p>
      <h3>Titles</h3>
      <p v-if="!hero.titles?.length" class="empty">The arena sells these for laurels. They go behind your name.</p>
      <div v-else class="row"><button class="b slim" :class="{ go: !hero.title }" @click="game.say({ do: 'title' })">No title</button><button v-for="title in hero.titles" :key="title" class="b slim" :class="{ go: hero.title === title }" @click="game.say({ do: 'title', id: title })">{{ title }}</button></div>
      <div class="line" />
      <button class="b" @click="game.leave()"><Icon name="mdi:swap-horizontal" /> Play another hero</button>
    </template>
  </div>
</template>

<style scoped>
.doll {
  display: grid;
  grid-template-columns: 68px 1fr 68px;
  gap: 12px;
  align-items: center;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.slot {
  width: 68px;
}
.none {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border: 1.5px dashed #5d4020;
  border-radius: 5px;
  color: #6b5230;
  font-size: 26px;
}
.me {
  position: relative;
  text-align: center;
}
.me img {
  width: 100%;
  max-width: 236px;
  aspect-ratio: 1;
  margin: auto;
  object-fit: cover;
  mask: radial-gradient(ellipse 52% 54% at 50% 46%, #000 62%, #0000 100%);
}
.name {
  margin-top: -18px;
  position: relative;
  text-shadow: 0 1px 4px #000;
}
.head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}
.thing {
  display: flex;
  gap: 12px;
  align-items: center;
}
.pic {
  width: 52px;
  flex: none;
}
.skills {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.skillbox {
  position: relative;
  border: 1.5px solid #5d4020;
  border-radius: 6px;
  overflow: hidden;
  background: #0d0805;
}
.skillbox .skill {
  aspect-ratio: 1.25;
  background-size: 300% 375%;
}
.skillbox span:not(.skill) {
  display: block;
  padding: 5px 3px 2px;
  font-weight: 700;
  font-size: 14px;
  line-height: 1.1;
}
.skillbox.bar {
  border-color: var(--gold);
}
.skillbox.on {
  outline: 2.5px solid var(--bright);
}
.skillbox.off .skill {
  filter: grayscale(1) brightness(0.45);
}
.skillbox em {
  display: flex;
  justify-content: center;
  gap: 3px;
  padding: 2px 0 7px;
}
.skillbox em i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4a3520;
}
.skillbox em i.on {
  background: var(--bright);
}
.card {
  gap: 8px;
}
.rule {
  display: grid;
  grid-template-columns: 40px 36px 1fr minmax(0, 1.25fr);
  gap: 8px;
  align-items: center;
  line-height: 1.1;
}
.rule button {
  height: 44px;
  font-size: 20px;
  color: var(--dim);
}
.mini .skill {
  border-radius: 4px;
}
.sip {
  display: flex;
  flex-direction: column;
}
</style>
