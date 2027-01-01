<script setup lang="ts">
import { beastsOf } from '../content/beasts'
import { piecesOf } from '../content/items'
import { CHARTS, placesToFind } from '../content/places'
import { SIGHTS } from '../content/story'
import { ZONES, type ZoneId } from '../content/zones'
import { KNOWN, pagesOf } from '../hero'
import { useAuralis } from '../play'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** The Aurapedia: every creature, thing and place you ever met. A full page makes you stronger for good. */
const game = useAuralis(), desk = useDesk(), { hero } = game
const lands = ZONES.filter(zone => zone.id !== 'town' && CHARTS[zone.id])
const land = ref<ZoneId>(hero.value.zone === 'town' ? 'steppe' : hero.value.zone)
const pages = computed(() => pagesOf(hero.value, land.value, placesToFind(land.value)))
const mine = (id: string) => hero.value.claimed.includes(id)
const ready = (zone: ZoneId) => pagesOf(hero.value, zone, placesToFind(zone)).some(page => page.have >= page.of && page.of && !mine(page.id))
const open = ref<string>()
watch(land, () => open.value = undefined)
const beast = computed(() => beastsOf(land.value).find(one => one.id === open.value))
const thing = computed(() => piecesOf(land.value).find(one => one.id === open.value))
const met = computed(() => Object.keys(hero.value.won).length)
const sight = computed(() => hero.value.places.includes(land.value + ':sight') ? SIGHTS[land.value + ':sight'] : undefined)
function claim(id: string) {
  game.say({ do: 'claim', page: id })
  game.hear('quest')
}
</script>

<template>
  <div class="book col">
    <p class="small ink2">{{ met }} of {{ KNOWN.beasts + 4 }} creatures and {{ hero.found.length }} of {{ KNOWN.pieces }} things</p>
    <div class="lands"><button v-for="zone in lands" :key="zone.id" :class="{ on: land === zone.id }" @click="land = zone.id">{{ zone.name }}<i v-if="ready(zone.id)" title="A full page" /></button></div>
    <template v-for="page in pages" :key="page.id">
      <div class="head"><h3>{{ page.name }}</h3><b>{{ page.have }} of {{ page.of }}</b></div>
      <div v-if="page.id.endsWith(':beasts')" class="page">
        <button v-for="one in beastsOf(land)" :key="one.id" class="cell" :class="{ no: !hero.won[one.id], on: open === one.id, big: one.rank !== 'common' }" @click="open = open === one.id ? undefined : one.id">
          <em v-if="one.rank !== 'common'">{{ one.rank === 'rare' ? 'Rare' : 'Champion' }}</em><img :src="`/games/auralis/art/small/${one.id}.webp`" alt=""><span>{{ hero.won[one.id] ? one.name : 'Not met yet' }}</span>
        </button>
      </div>
      <div v-else-if="page.id.endsWith(':pieces')" class="things"><ItemBox v-for="one in piecesOf(land)" :key="one.id" :id="one.id" :dark="!hero.found.includes(one.id)" :on="open === one.id" @click="open = open === one.id ? undefined : one.id" /></div>
      <p v-else class="small">{{ sight ? sight.title + '. ' + sight.text : 'Walk past every camp, lair, herb and rock, and find the one odd thing.' }}</p>
      <p v-if="page.id.endsWith(':beasts') && beast" class="note"><template v-if="hero.won[beast.id]"><b>{{ beast.name }}</b>, level {{ beast.level }}. {{ beast.about }} <i>Beaten {{ hero.won[beast.id] }} {{ hero.won[beast.id] === 1 ? 'time' : 'times' }}.</i></template><template v-else>Something of level {{ beast.level }}. Win once to write it down.</template> <button v-if="beast.rank !== 'rare'" class="link" @click="desk.go({ zone: land, place: `${land}:${beast.id}` })">Show me</button></p>
      <p v-if="page.id.endsWith(':pieces') && thing" class="note"><template v-if="hero.found.includes(thing.id)"><b>{{ thing.name }}</b>. {{ thing.about ?? 'Made by hand, or found on somebody who didn’t need it any more.' }}</template><template v-else>You haven’t held this yet. {{ thing.kind === 'gear' ? thing.gift ? 'Only the champion has it.' : 'A beast may drop it, and the forge can make it.' : thing.node ? 'It grows or lies somewhere on the map.' : 'A beast here leaves it.' }}</template></p>
      <div class="gift"><div class="meter xp"><i :style="{ width: page.have / Math.max(1, page.of) * 100 + '%' }" /></div><button v-if="page.have >= page.of && page.of && !mine(page.id)" class="b go slim" @click="claim(page.id)">Turn the page: {{ page.gives }}</button><span v-else class="small">{{ mine(page.id) ? 'Full. You have' : 'Full page:' }} {{ page.gives }}</span></div>
    </template>
  </div>
</template>

<style scoped>
.book {
  --paper: #e9d9b8;
  margin: -16px;
  padding: 16px;
  min-height: 100%;
  background: #e9d9b8;
  color: #2d1d10;
}
.ink2 {
  color: #6d5335;
}
.lands {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.lands button {
  position: relative;
  min-height: 40px;
  padding: 6px 11px;
  border: 1.5px solid #9a7744;
  border-radius: 4px;
  font-weight: 700;
  font-size: 15px;
}
.lands button.on {
  background: #4a2c14;
  color: #f3e6cb;
  border-color: #4a2c14;
}
.lands i {
  position: absolute;
  right: -4px;
  top: -4px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--blood);
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 4px;
}
.page {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 7px;
}
.cell {
  position: relative;
  padding: 5px 2px 6px;
  border: 1.5px solid #9a7744;
  border-radius: 4px;
  background: #d8c398;
  text-align: center;
  line-height: 1.05;
}
.cell img {
  width: 100%;
  height: 72px;
  object-fit: contain;
  margin-bottom: 3px;
}
.cell.big {
  background: #c9d4c8;
}
.cell:nth-child(6) {
  grid-column: span 1;
}
.cell:nth-child(7) {
  grid-column: span 2;
}
.cell span {
  font-weight: 700;
  font-size: 13.5px;
}
.cell em {
  position: absolute;
  left: 4px;
  top: 3px;
  font-style: normal;
  font-weight: 700;
  font-size: 12px;
  color: #8a3a1c;
}
.cell.no img {
  filter: brightness(0) opacity(0.45);
}
.cell.no span {
  color: #7d6340;
}
.cell.on {
  outline: 2.5px solid #8a3a1c;
}
.things {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(50px, 1fr));
  gap: 5px;
}
.note {
  padding: 8px 10px;
  background: #f4e9cf;
  border-left: 3px solid #8a3a1c;
}
.note i {
  color: #6d5335;
}
.link {
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  color: #8a3a1c;
  min-height: 30px;
}
.gift {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.gift .meter {
  background: #cdb588;
  border-color: #9a7744;
}
.gift .b {
  color: #fff3de;
}
</style>
