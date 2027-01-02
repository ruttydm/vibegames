<script setup lang="ts">
import { beastOf } from '../content/beasts'
import { SLOTS, gearOf, itemOf } from '../content/items'
import { CHARTS } from '../content/places'
import { CLASS_NAMES } from '../content/skills'
import { ZONES, zoneOf, type ZoneId } from '../content/zones'
import { an, clock, short, useAuralis } from '../play'
import { CLAN, DUELS, HIRE, LAUREL_SHOP, MARKET, PARTY, RARITIES, clanGain, priceOf, rankNow, sellPrice } from '../rules'
import { MOODS, PHRASES } from '../talk'
import { useDesk } from './desk'
import ItemBox from './ItemBox.vue'

/** Everybody else: who walks along, who you can hire, the games, the market and your clan. None of it is ever needed. */
const game = useAuralis(), desk = useDesk(), { hero, party, others, inn, games, market, clans, bell, guest, you, fight } = game, { together, offering, now } = desk
const PARTS = [['party', 'People'], ['inn', 'Inn'], ['arena', 'Arena'], ['market', 'Market'], ['clan', 'Clan']] as const
const people = computed(() => [...others.values()].filter(one => !party.value.some(mate => mate.id === one.id)).sort((a, b) => Math.abs(a.level - hero.value.level) - Math.abs(b.level - hero.value.level)).slice(0, 30))
const leads = computed(() => party.value[0]?.id === you.value)
const me = computed(() => party.value.find(mate => mate.id === you.value))
const { door } = useAccount()
const fighting = computed(() => fight.value?.kind === 'boss' && !fight.value.over), fought = computed(() => !!bell.value && hero.value.back.bell === bell.value.starts)

watch(together, (part) => {
  if (part === 'inn') game.say({ do: 'inn' })
  else if (part === 'arena') game.say({ do: 'games' })
  else if (part === 'market' && !guest.value) look()
  else if (part === 'clan' && !guest.value) game.say({ do: 'clans' })
}, { immediate: true })
// After a duel there are new rivals, and a new place on the list.
watch(() => hero.value.arena?.favour, () => together.value === 'arena' && game.say({ do: 'games' }))

// The market
const slot = ref(''), zone = ref<ZoneId | ''>('')
function look() {
  game.say({ do: 'market', ...slot.value && { slot: slot.value }, ...zone.value && { zone: zone.value } })
}
const price = ref(100), many = ref(5)
const selling = computed(() => {
  const { u, id } = offering.value ?? {}
  if (u !== undefined) {
    const piece = hero.value.bag.find(one => one.u === u)
    return piece && { id: piece.id, piece, name: gearOf(piece.id)!.name, have: 1, guess: sellPrice(gearOf(piece.id)!, piece) * 4 }
  }
  const item = id ? itemOf(id) : undefined
  return item && { id: item.id, piece: undefined, name: item.name, have: hero.value.stock[item.id] ?? 0, guess: priceOf(item, hero.value.level) }
})
watch(selling, (now, before) => {
  if (now && now.id !== before?.id) {
    many.value = Math.min(now.have, 10)
    price.value = Math.max(1, now.guess * (now.piece ? 1 : many.value))
  }
}, { immediate: true })
function put() {
  if (!offering.value) return
  game.say({ do: 'offer', ...offering.value, ...offering.value.id && { n: many.value }, price: price.value })
  offering.value = undefined
}
const stuff = computed(() => Object.keys(hero.value.stock).filter(id => itemOf(id)?.kind === 'material'))

// The clan
const clanName = ref(''), crest = ref(0), sure = ref(false)
const CRESTS = ['mdi:fire', 'mdi:waves', 'mdi:paw', 'mdi:shield', 'mdi:sword-cross', 'mdi:pine-tree', 'mdi:snowflake', 'mdi:white-balance-sunny', 'mdi:moon-waning-crescent', 'mdi:anchor', 'mdi:crown', 'mdi:bird']
</script>

<template>
  <div class="col">
    <div class="tabs2"><button v-for="[id, name] in PARTS" :key="id" :class="{ on: together === id }" @click="together = id">{{ name }}</button></div>

    <template v-if="together === 'party'">
      <div v-if="bell" class="plank on col">
        <h3>{{ beastOf(bell.boss)?.name }}</h3>
        <p>{{ bell.starts > now ? `Comes up in ${zoneOf(bell.zone).name} in ${clock(bell.starts - now)}. Ten fight it together, and everybody is equally strong.` : fought ? 'You were there. The next one comes within the hour.' : fighting ? 'It is here, and you are in the middle of it.' : 'It is here. There may still be room.' }}</p>
        <button v-if="bell.starts > now || !fought && !fighting" class="b go" @click="game.say({ do: 'bell' })">{{ bell.starts > now ? bell.in ? 'Stay home after all' : 'Count me in' : 'Join the fight' }}</button>
        <p class="small dim">{{ bell.people === 1 ? 'One' : bell.people }} so far. Regulars of the inn fill the places.</p>
      </div>
      <template v-if="party.length > 1">
        <h3>Your party</h3>
        <div v-for="mate in party" :key="mate.id" class="person"><img class="face" width="42" height="42" :src="`/games/auralis/art/faces/${mate.who}-${mate.look}.webp`" alt=""><span class="grow"><b>{{ mate.name }}<template v-if="mate.id === you"> (you)</template></b><br><span class="small dim">Level {{ mate.level }}, {{ mate.gone ? 'away for a moment' : zoneOf(mate.zone).name }}{{ mate.leads ? ', leads' : mate.follows ? ', walks along' : '' }}</span></span></div>
        <div class="row"><button v-if="!leads" class="b" @click="game.say({ do: 'follow', on: !me?.follows })">{{ me?.follows ? 'Go my own way' : 'Walk along' }}</button><button class="b" @click="game.say({ do: 'part' })">Leave the party</button></div>
      </template>
      <h3>Say it</h3>
      <div class="row tight"><button v-for="(mood, i) in MOODS" :key="mood" class="b slim mood" :aria-label="mood.slice(4)" @click="game.say({ do: 'mood', n: i })"><Icon :name="mood" /></button></div>
      <div class="row tight"><button v-for="(phrase, i) in PHRASES" :key="phrase" class="b slim" @click="game.say({ do: 'say', n: i })">{{ phrase }}</button></div>
      <h3>In {{ zoneOf(hero.zone).name }} now</h3>
      <p v-if="!people.length" class="empty">Nobody else. Everything here works alone too, and there are always people at the inn.</p>
      <div v-for="one in people" :key="one.id" class="person"><img class="face" width="42" height="42" :src="`/games/auralis/art/faces/${one.who}-${one.look}.webp`" alt=""><span class="grow"><b>{{ one.name }}</b><br><span class="small dim">Level {{ one.level }} {{ CLASS_NAMES[one.who].name.toLowerCase() }}{{ one.clan ? ', ' + one.clan : '' }}</span></span><button v-if="one.fight" class="b slim go" @click="game.say({ do: 'help', fight: one.fight })">Help</button><button v-if="party.length < PARTY" class="b slim" @click="game.say({ do: 'invite', id: one.id })">Ask along</button><button v-if="hero.zone === 'arena'" class="b slim" @click="game.say({ do: 'dare', id: one.id })">Challenge</button></div>
    </template>

    <template v-else-if="together === 'inn'">
      <p class="dim">Somebody from the inn fights next to you for {{ HIRE.minutes }} minutes, as strong as somebody of your level. Real players earn something when you take their hero along.</p>
      <div v-if="hero.ally && hero.ally.until > now" class="plank on person"><img class="face" width="42" height="42" :src="`/games/auralis/art/faces/${hero.ally.plan.who}-${hero.ally.plan.look}.webp`" alt=""><span class="grow"><b>{{ hero.ally.name }}</b> walks with you<br><span class="small dim">{{ clock(hero.ally.until - now) }} left</span></span><button class="b slim" @click="game.say({ do: 'goodbye' })">Say goodbye</button></div>
      <div v-for="one in inn" :key="one.id" class="person">
        <img class="face" width="42" height="42" :src="`/games/auralis/art/faces/${one.who}-${one.look}.webp`" alt=""><span class="grow"><b>{{ one.name }}</b><br><span class="small dim">Level {{ one.level }} {{ CLASS_NAMES[one.who].name.toLowerCase() }}{{ one.pets[0] ? ', with ' + an(beastOf(one.pets[0])!.name) : '' }}</span></span>
        <button class="b slim" :disabled="hero.gold < one.price" @click="game.say({ do: 'hire', id: one.id }); game.hear('coins')">{{ one.price }} gold</button>
      </div>
      <p class="small dim">New faces every hour.</p>
    </template>

    <template v-else-if="together === 'arena'">
      <p v-if="hero.level < DUELS.from" class="dim">The games are for level {{ DUELS.from }} and up. Come back when you’ve seen something.</p>
      <template v-else>
        <div class="plank"><h3>{{ rankNow(hero.arena?.favour ?? DUELS.start) }}</h3><p class="small dim">Favour {{ hero.arena?.favour ?? DUELS.start }}<template v-if="games?.place">, number {{ games.place }} of {{ games.of }}</template>. {{ hero.stock.laurels ?? 0 }} laurels. {{ Math.max(0, DUELS.day - (hero.arena?.paid ?? 0)) }} duels still pay today.</p></div>
        <h3>Who do you fight?</h3>
        <div v-for="one in games?.rivals" :key="one.id" class="person"><img class="face" width="42" height="42" :src="`/games/auralis/art/faces/${one.who}-${one.look}.webp`" alt=""><span class="grow"><b>{{ one.name }}</b><br><span class="small dim">{{ CLASS_NAMES[one.who].name }}{{ one.pet ? ' with ' + an(beastOf(one.pet)!.name) : '' }}, favour {{ one.favour }}</span></span><button class="b slim go" @click="game.say({ do: 'duel', id: one.id })">Duel</button></div>
        <p class="small dim">Both of you start fresh, without potions, and the other one is fought by the computer. Real players can challenge each other in the arena itself.</p>
        <h3>For laurels</h3>
        <div v-for="ware in LAUREL_SHOP" :key="ware.id" class="person"><span class="grow">{{ ware.name }}</span><button class="b slim" :disabled="(hero.stock.laurels ?? 0) < ware.price || !!ware.title && hero.titles?.includes(ware.title)" @click="game.say({ do: 'laurels', id: ware.id })">{{ ware.title && hero.titles?.includes(ware.title) ? 'Yours' : ware.price }}</button></div>
        <template v-if="games?.top.length"><h3>Loved by the crowd</h3><ol><li v-for="one in games.top" :key="one.name"><b>{{ one.name }}</b> <span class="dim">{{ CLASS_NAMES[one.who].name }}</span><span class="push">{{ one.favour }}</span></li></ol></template>
      </template>
    </template>

    <template v-else-if="guest">
      <p>{{ together === 'market' ? 'The market is where players sell each other what they found.' : 'A clan hunts together under one crest, and has a task for everybody each week.' }} For that you need an account: a name and a password, nothing else. Your hero comes along.</p>
      <button class="b go" @click="door = 'new'">Make an account</button>
      <button class="b" @click="door = 'login'">I have one</button>
    </template>

    <template v-else-if="together === 'market'">
      <div v-if="selling" class="plank on col">
        <div class="person"><div class="pic"><ItemBox :id="selling.id" as="span" :piece="selling.piece" /></div><span class="grow"><b>{{ selling.name }}</b><br><span class="small dim">{{ selling.piece ? RARITIES[selling.piece.r] : `You have ${selling.have}` }}</span></span><button class="b slim" @click="offering = undefined">Keep it</button></div>
        <div class="row"><label v-if="!selling.piece">How many <input v-model.number="many" type="number" min="1" :max="selling.have"></label><label>Gold for it <input v-model.number="price" type="number" min="1" :max="MARKET.top"></label></div>
        <button class="b go" :disabled="!(price >= 1) || !(many >= 1 && many <= selling.have)" @click="put">Offer it</button>
        <p class="small dim">It stays for {{ MARKET.days }} days. The market keeps {{ MARKET.cut * 100 }}% when it sells.</p>
      </div>
      <div v-else class="row"><select aria-label="Sell a material" @change="offering = { id: ($event.target as HTMLSelectElement).value }"><option value="">Sell a material…</option><option v-for="id in stuff" :key="id" :value="id">{{ itemOf(id)?.name }} ({{ hero.stock[id] }})</option></select><button class="b" @click="desk.open('hero')">Sell gear from my bag</button></div>
      <template v-if="market?.mine.length"><h3>Your offers</h3><div v-for="one in market.mine" :key="one.id" class="person"><div class="pic"><ItemBox :id="one.piece?.id ?? one.item!" as="span" :piece="one.piece" :n="one.item ? one.n : undefined" /></div><span class="grow"><b>{{ itemOf(one.piece?.id ?? one.item!)?.name }}</b><br><span class="small gold">{{ short(one.price) }} gold</span></span><button class="b slim" @click="game.say({ do: 'back', id: one.id })">Take it back</button></div></template>
      <div class="line" />
      <div class="row"><select v-model="slot" aria-label="What" @change="look"><option value="">Everything</option><option v-for="one in SLOTS" :key="one" :value="one">{{ one[0]!.toUpperCase() + one.slice(1) }}</option><option value="material">Materials</option></select><select v-model="zone" aria-label="From which land" @change="look"><option value="">All lands</option><option v-for="one in ZONES.filter(other => other.id !== 'town' && CHARTS[other.id])" :key="one.id" :value="one.id">{{ one.name }}</option></select></div>
      <p v-if="market && !market.offers.length" class="empty">Nobody sells anything like that now. You could be the first.</p>
      <div v-for="one in market?.offers" :key="one.id" class="person"><div class="pic"><ItemBox :id="one.piece?.id ?? one.item!" as="span" :piece="one.piece" :n="one.item ? one.n : undefined" /></div><span class="grow"><b>{{ itemOf(one.piece?.id ?? one.item!)?.name }}</b><br><span class="small dim">{{ one.piece ? RARITIES[one.piece.r] + ', ' : '' }}from {{ one.seller }}</span></span><button class="b slim" :disabled="hero.gold < one.price" @click="game.say({ do: 'take', id: one.id }); game.hear('coins')">{{ short(one.price) }} gold</button></div>
    </template>

    <template v-else>
      <template v-if="clans?.mine">
        <div class="crest"><Icon :name="CRESTS[clans.mine.crest]!" /><div><h2>{{ clans.mine.name }}</h2><p class="dim">Level {{ clans.mine.level }}: {{ Math.round(clanGain(clans.mine.level) * 100) }}% more experience for everybody</p></div></div>
        <div v-if="clans.mine.next" class="meter xp"><i :style="{ width: clans.mine.points / clans.mine.next * 100 + '%' }" /><b>{{ clans.mine.points }} / {{ clans.mine.next }}</b></div>
        <div class="plank col"><b>This week: {{ clans.mine.task.text.toLowerCase() }}</b><div class="meter tame"><i :style="{ width: clans.mine.task.have / clans.mine.task.of * 100 + '%' }" /><b>{{ clans.mine.task.have }} / {{ clans.mine.task.of }}</b></div><p class="small dim">When it’s full, everybody gets 1,500 gold, honey cakes and a whetstone.</p></div>
        <h3>{{ clans.mine.people.length }} of {{ CLAN.most }} people</h3>
        <div v-for="one in clans.mine.people" :key="one.id" class="person"><i class="dot" :class="{ on: one.here }" :title="one.here ? 'Here now' : 'Away'" /><span class="grow"><b>{{ one.name }}</b>{{ one.me ? ' (you)' : '' }}{{ one.role === 'head' ? ', leads' : '' }}</span><span class="dim small">{{ one.points }}</span><button v-if="!one.me && clans.mine.people.some(other => other.me && other.role === 'head')" class="b slim" @click="game.say({ do: 'clan', deed: 'out', member: one.id })">Send away</button></div>
        <div class="row">
          <button v-if="clans.mine.people.some(one => one.me && one.role === 'head')" class="b slim" @click="game.say({ do: 'clan', deed: 'open', on: !clans.mine.open })">{{ clans.mine.open ? 'Close the door' : 'Open the door' }}</button>
          <button class="b slim" @click="sure ? (game.say({ do: 'clan', deed: 'leave' }), sure = false) : sure = true">{{ sure ? 'Yes, leave' : 'Leave the clan' }}</button>
        </div>
      </template>
      <template v-else-if="clans">
        <p class="dim">Together you get more experience and a task each week. Everything you hunt and finish counts.</p>
        <div v-for="one in clans.list" :key="one.id" class="person"><Icon class="badge" :name="CRESTS[one.crest]!" /><span class="grow"><b>{{ one.name }}</b><br><span class="small dim">Level {{ one.level }}, {{ one.people }} {{ one.people === 1 ? 'person' : 'people' }}</span></span><button class="b slim" :disabled="!one.open || one.people >= CLAN.most" @click="game.say({ do: 'clan', deed: 'join', id: one.id })">{{ one.open ? one.people >= CLAN.most ? 'Full' : 'Join' : 'Closed' }}</button></div>
        <p v-if="!clans.list.length" class="empty">There are no clans yet. Yours could be the first.</p>
        <div class="plank col">
          <h3>Start your own</h3>
          <input v-model="clanName" type="text" maxlength="20" placeholder="Name of the clan" aria-label="Name of the clan">
          <div class="row tight"><button v-for="(icon, i) in CRESTS" :key="icon" class="b slim mood" :class="{ go: crest === i }" :aria-label="`Crest ${i + 1}`" @click="crest = i"><Icon :name="icon" /></button></div>
          <button class="b go" :disabled="clanName.trim().length < 3 || hero.gold < CLAN.price || hero.level < CLAN.from" @click="game.say({ do: 'clan', deed: 'found', name: clanName, crest })">{{ hero.level < CLAN.from ? `From level ${CLAN.from}` : `Found it, ${CLAN.price} gold` }}</button>
        </div>
      </template>
      <p v-else class="empty">Knocking on the door of the hall…</p>
    </template>
  </div>
</template>

<style scoped>
.person {
  display: flex;
  align-items: center;
  gap: 11px;
  line-height: 1.2;
}
.grow {
  flex: 1;
  min-width: 0;
}
.pic {
  width: 50px;
  flex: none;
}
.mood {
  font-size: 21px;
  padding: 4px 10px;
}
label {
  display: flex;
  flex-direction: column;
  font-size: 14.5px;
}
input[type='number'] {
  width: 120px;
}
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  gap: 8px;
  padding: 4px 0;
  border-bottom: 1px solid #3d2818;
}
.crest {
  display: flex;
  gap: 14px;
  align-items: center;
}
.crest > .iconify, .crest > svg {
  font-size: 52px;
  color: var(--gold);
}
.badge {
  font-size: 28px;
  color: var(--gold);
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #5d4020;
}
.dot.on {
  background: var(--good);
}
</style>
