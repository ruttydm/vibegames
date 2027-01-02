<script setup lang="ts">
import { beastOf } from '~/games/auralis/content/beasts'
import { SKILLS } from '~/games/auralis/content/skills'
import { SIGHTS, QUESTS , folkOf  } from '~/games/auralis/content/story'
import { ZONES, zoneOf } from '~/games/auralis/content/zones'
import { isOpen, isReady } from '~/games/auralis/errands'
import { best, pointsLeft } from '~/games/auralis/hero'
import { AURALIS, clock, errands, playAuralis, short, type Errand } from '~/games/auralis/play'
import { need } from '~/games/auralis/rules'
import BeastPanel from '~/games/auralis/ui/BeastPanel.vue'
import BookPanel from '~/games/auralis/ui/BookPanel.vue'
import DoorView from '~/games/auralis/ui/DoorView.vue'
import FightView from '~/games/auralis/ui/FightView.vue'
import ForgePanel from '~/games/auralis/ui/ForgePanel.vue'
import HeroPanel from '~/games/auralis/ui/HeroPanel.vue'
import ItemBox from '~/games/auralis/ui/ItemBox.vue'
import LandsPanel from '~/games/auralis/ui/LandsPanel.vue'
import MapView from '~/games/auralis/ui/MapView.vue'
import NewsView from '~/games/auralis/ui/NewsView.vue'
import QuestPanel from '~/games/auralis/ui/QuestPanel.vue'
import ShopPanel from '~/games/auralis/ui/ShopPanel.vue'
import TalkPanel from '~/games/auralis/ui/TalkPanel.vue'
import TogetherPanel from '~/games/auralis/ui/TogetherPanel.vue'
import { DESK, makeDesk, type Tab } from '~/games/auralis/ui/desk'

/** Auralis: a world that is always on. This is the frame around it; the screens are in `app/games/auralis/ui`. */
const emit = defineEmits<{ score: [score: number | undefined]; exit: [] }>()
const game = playAuralis(), desk = makeDesk(game)
provide(AURALIS, game)
provide(DESK, desk)
const { phase, why, hero, state, fight, notes, bell, online, party } = game
const { tab, peek, now, talking } = desk
const { playSfx, startSong, stopSong } = useAudio()

const TABS: [Tab, string, string][] = [['map', 'Map', 'mdi:map'], ['hero', 'Hero', 'mdi:account'], ['beasts', 'Beasts', 'mdi:paw'], ['forge', 'Forge', 'mdi:anvil'], ['book', 'Book', 'mdi:book-open-page-variant'], ['together', 'People', 'mdi:account-group']]
const TITLES: Partial<Record<Tab, string>> = { hero: 'Your hero', beasts: 'Your beasts', forge: 'The forge', book: 'Aurapedia', together: 'Together', quests: 'Quests', lands: 'The nine lands', shop: 'Zara’s cart', sight: '' }
const title = computed(() => tab.value === 'talk' ? folkOf(talking.value ?? '')?.name ?? '' : tab.value === 'sight' ? SIGHTS[desk.sight.value ?? '']?.title ?? '' : TITLES[tab.value] ?? '')
const news = computed<Partial<Record<Tab, boolean>>>(() => phase.value === 'world' ? { hero: best(hero.value).length > 0 || pointsLeft(hero.value) > 0, together: !!bell.value && !bell.value.in } : {})

// The fight takes the place of the map, and gives it back.
const inFight = ref(false)
watch(() => fight.value?.id, (id) => {
  if (!id) return void (inFight.value = false)
  inFight.value = true
  if (!state.value.hunt) peek.value = false
  // You read on while you hunt, but nobody wants to miss this.
  if (fight.value?.kind !== 'wild') desk.close()
  desk.place.value = desk.person.value = undefined
})
function done() {
  if (state.value.hunt) return
  inFight.value = false
  fight.value = undefined
}
watch(() => state.value.doing, (doing) => {
  // Walking away from it, or just called somewhere else
  if ((doing === 'walk' || doing === 'gather') && fight.value?.over) inFight.value = false
})
const showFight = computed(() => inFight.value && !!fight.value && !peek.value)
function press(next: Tab) {
  if (next !== 'map') return desk.open(next)
  if (tab.value !== 'map') return desk.close()
  if (inFight.value) peek.value = !peek.value
}

const list = computed(() => phase.value === 'world' ? errands(hero.value) : [])
/** The quest at the top of the screen: what you were sent for last, or whoever is waiting */
const goal = computed<Pick<Errand, 'zone' | 'place' | 'hunt' | 'tab' | 'text' | 'have' | 'of'> & { title: string } | undefined>(() => {
  const main = list.value.find(one => isReady(hero.value, one.quest)) ?? list.value.filter(one => one.quest.level <= hero.value.level + 1).at(-1) ?? list.value.at(-1)
  if (main) return { ...main, title: main.quest.title }
  const open = QUESTS.filter(quest => isOpen(hero.value, quest)).at(-1), who = open && folkOf(open.who)!
  return who && { title: open.title, text: `Talk to ${who.name}${who.zone === hero.value.zone ? '' : ' in ' + zoneOf(who.zone).name}`, have: 0, of: 1, zone: who.zone, place: who.zone === 'town' ? 'town:' + who.id : who.zone + ':camp' }
})

/** A new level, with what it opened */
const risen = ref<{ level: number; news: string[] }>()
watch(() => phase.value === 'world' ? hero.value.level : 0, (level, before) => {
  if (!before || level <= before) return
  const news = [...SKILLS[hero.value.who].filter(skill => skill.level > before && skill.level <= level).map(skill => `New skill: ${skill.name}`), ...ZONES.filter(zone => zone.id !== 'town' && zone.from > before && zone.from <= level).map(zone => `The road to ${zone.name} is open`)]
  risen.value = { level, news }
  const mine = risen.value
  setTimeout(() => risen.value === mine && (risen.value = undefined), 5200)
})

const hud = ref<HTMLElement>(), hudHigh = ref(120)
let watcher: ResizeObserver | undefined
watch(hud, (el) => {
  watcher?.disconnect()
  if (!el) return
  watcher = new ResizeObserver(() => hudHigh.value = el.offsetHeight)
  watcher.observe(el)
})
const over = computed<[number, number]>(() => [hudHigh.value, 12])

// Sound
const song = computed(() => phase.value !== 'world' ? 'auralis-town' : fight.value && !fight.value.over && (fight.value.kind !== 'wild' || fight.value.lair) ? 'auralis-boss' : `auralis-${hero.value.zone}`)
watch(song, id => void startSong(id as Parameters<typeof startSong>[0]))
let lastHit = 0
function hit(what: string, heavy: boolean) {
  const at = performance.now()
  if (at - lastHit < 70 && !heavy) return
  lastHit = at
  void playSfx(`auralis.${what}${heavy && (what === 'hit' || what === 'cast') ? '.big' : ''}`)
}
const silent = game.sound(what => void playSfx('auralis.' + what))

function keys(event: KeyboardEvent) {
  game.touch()
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.metaKey || event.ctrlKey || event.altKey || phase.value !== 'world') return
  const key = event.key.toLowerCase(), to = ({ h: 'hero', b: 'beasts', f: 'forge', k: 'book', p: 'together', j: 'quests', l: 'lands' } as Record<string, Tab>)[key]
  if (key === 'escape') {
    if (game.thanks.value || game.away.value) game.thanks.value = game.away.value = undefined
    else if (tab.value !== 'map') desk.close()
    else if (desk.place.value || desk.person.value) desk.place.value = desk.person.value = undefined
    else if (inFight.value) peek.value = !peek.value
  } else if (key === 'm') press('map')
  else if (to) desk.open(to)
}
const body = ref<HTMLElement>()
watch([tab, talking], () => body.value?.scrollTo(0, 0))
onMounted(() => {
  emit('score', undefined)
  game.open()
  void startSong('auralis-town' as Parameters<typeof startSong>[0])
  window.addEventListener('keydown', keys)
})
onBeforeUnmount(() => {
  stopSong()
  silent()
  watcher?.disconnect()
  window.removeEventListener('keydown', keys)
})
const GONE = { elsewhere: ['You are somewhere else', 'This hero is in the world on another screen now.'], asleep: ['Your hero sat down', 'Nobody was here for a while. What you started goes on, at half the speed.'], full: ['The world is full', 'Too many people at once. Try again in a minute.'], shut: ['The gate is closed', 'Auralis can’t reach its book of heroes. Try again in a minute.'], moved: ['A new version', 'One moment.'], out: ['You are logged out', 'Your hero is safe in your account. Log in, and you go on from here.'] }
</script>

<template>
  <div class="aur" @pointerdown="game.touch()">
    <DoorView v-if="phase === 'door'" />
    <div v-else-if="phase === 'looking'" class="wait"><p>Lighting the lanterns…</p></div>
    <div v-else-if="phase === 'gone'" class="wait"><h2>{{ GONE[why ?? 'asleep'][0] }}</h2><p>{{ GONE[why ?? 'asleep'][1] }}</p><div class="row"><button class="b go" @click="game.again()">{{ why === 'elsewhere' ? 'Play here' : 'Go on' }}</button><button class="b" @click="emit('exit')">Leave</button></div></div>

    <div v-else class="world" :class="{ open: tab !== 'map' }">
      <nav class="tabs" aria-label="Screens">
        <button v-for="[id, name, icon] in TABS" :key="id" :class="{ on: tab === id || (id === 'map' && !TABS.some(one => one[0] === tab)) }" :aria-current="tab === id ? 'page' : undefined" @click="press(id)">
          <Icon :name="id === 'map' && inFight && (peek || tab !== 'map') ? 'mdi:sword-cross' : icon" /><span>{{ id === 'map' && inFight && (peek || tab !== 'map') ? 'Fight' : name }}</span><i v-if="news[id]" class="mark" />
        </button>
      </nav>

      <div class="view">
        <FightView v-if="showFight" @done="done" @hit="hit" />
        <template v-else>
          <MapView :over="over" />
          <div ref="hud" class="hud">
            <div class="strip">
              <button class="self" @click="desk.open('hero')">
                <img class="face" width="50" height="50" :src="`/games/auralis/art/faces/${hero.who}-${hero.look}.webp`" alt="">
                <span class="level">{{ hero.level }}</span>
                <span class="bars"><span class="meter" title="Health"><i :style="{ width: state.hp * 100 + '%' }" /></span><span class="meter mana" title="Mana"><i :style="{ width: state.mp * 100 + '%' }" /></span><span class="meter xp" :title="hero.level < 40 ? `${short(hero.xp)} of ${short(need(hero.level))} experience` : 'The top'"><i :style="{ width: (hero.level < 40 ? hero.xp / need(hero.level) : 1) * 100 + '%' }" /></span></span>
              </button>
              <span class="purse"><Icon name="mdi:circle-multiple" /> {{ short(hero.gold) }}</span>
              <button class="round" aria-label="The nine lands" title="The nine lands" @click="desk.open('lands')"><Icon name="mdi:compass" /></button>
            </div>
            <div v-if="goal" class="goal">
              <button class="what" @click="desk.open('quests')"><b>{{ goal.title }}</b><span>{{ goal.text }}<template v-if="goal.of > 1"> ({{ goal.have }} of {{ goal.of }})</template></span></button>
              <button v-if="goal.zone || goal.tab" class="b go slim" @click="desk.go(goal)">Go</button>
            </div>
            <button v-else class="goal what" @click="desk.open('quests')"><span>Nobody needs you right now. Hunt, grow, and look around.</span></button>
            <button v-if="bell && !bell.in && bell.starts > now" class="goal bell" @click="desk.together.value = 'party'; desk.open('together')"><Icon name="mdi:bell-ring" /><span><b>{{ beastOf(bell.boss)?.name }}</b> comes in {{ clock(bell.starts - now) }}</span></button>
            <div v-if="party.length > 1" class="mates"><img v-for="mate in party.filter(one => one.id !== game.you.value)" :key="mate.id" class="face" width="32" height="32" :src="`/games/auralis/art/faces/${mate.who}-${mate.look}.webp`" :alt="mate.name" :title="mate.name"></div>
          </div>
          <div v-if="state.hunt || inFight" class="hunting">
            <span class="small"><b>Hunting {{ beastOf(state.hunt ?? '')?.name ?? '' }}</b></span>
            <button v-if="inFight" class="b slim go" @click="peek = false">Watch</button><button v-if="state.hunt" class="b slim" @click="game.say({ do: 'stop' })">Stop</button>
          </div>
        </template>

        <div class="notes" aria-live="polite">
          <TransitionGroup name="rise"><div v-for="one in notes" :key="one.id" class="note" :class="{ no: one.bad }"><template v-if="one.items"><span v-for="[id, n] in one.items" :key="id" class="pic"><ItemBox :id="id" as="span" :n="'+' + n" /></span></template><template v-else>{{ one.text }}</template></div></TransitionGroup>
        </div>
        <Transition name="fade"><div v-if="risen" class="risen"><h2>Level {{ risen.level }}</h2><p v-for="line in risen.news" :key="line">{{ line }}</p></div></Transition>
        <p v-if="!online" class="lost">The line is gone for a moment…</p>
      </div>

      <Transition name="rise">
        <section v-if="tab !== 'map'" class="panel" :class="{ paper: tab === 'book' }" :aria-label="title">
          <header><h2>{{ title }}<small v-if="tab === 'talk'">{{ folkOf(talking ?? '')?.role }}</small></h2><span v-if="tab !== 'talk' && tab !== 'sight'" class="purse"><Icon name="mdi:circle-multiple" /> {{ short(hero.gold) }}</span><button class="shut" aria-label="Close" @click="desk.close()"><Icon name="mdi:close" /></button></header>
          <div ref="body" class="inner scroll">
            <HeroPanel v-if="tab === 'hero'" />
            <BeastPanel v-else-if="tab === 'beasts'" />
            <ForgePanel v-else-if="tab === 'forge'" />
            <BookPanel v-else-if="tab === 'book'" />
            <TogetherPanel v-else-if="tab === 'together'" />
            <QuestPanel v-else-if="tab === 'quests'" />
            <LandsPanel v-else-if="tab === 'lands'" />
            <ShopPanel v-else-if="tab === 'shop'" />
            <TalkPanel v-else />
          </div>
        </section>
      </Transition>
      <NewsView />
    </div>
  </div>
</template>

<style src="~/games/auralis/ui/look.css"></style>
<style scoped>
.wait {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 20px;
  text-align: center;
  background: radial-gradient(#2b1c12, #120b07);
}
.world {
  height: 100%;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  grid-template-columns: minmax(0, 1fr);
}
.view {
  position: relative;
  overflow: hidden;
  grid-area: 1 / 1;
}
.tabs {
  grid-area: 2 / 1;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  background: #1b120c;
  border-top: 2px solid var(--edge);
  padding-bottom: env(safe-area-inset-bottom);
  z-index: 8;
}
.tabs button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 2px 7px;
  min-height: 54px;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1;
  color: var(--dim);
}
.tabs button > svg, .tabs button > .iconify {
  font-size: 24px;
}
.tabs button.on {
  color: var(--bright);
  background: #2f1e12;
}
.tabs .mark {
  position: absolute;
  top: 6px;
  left: calc(50% + 10px);
}
.panel {
  grid-area: 1 / 1;
  position: relative;
  z-index: 7;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #1f140d;
}
.panel header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: none;
  padding: 9px 6px 9px 16px;
  border-bottom: 2px solid var(--edge);
}
.panel header h2 {
  flex: 1;
}
.panel header small {
  margin-left: 10px;
  font: 500 16px/1 'Alegreya Sans', sans-serif;
  color: var(--dim);
}
.panel.paper {
  background: #e9d9b8;
}
.panel.paper header {
  background: #1f140d;
}
.shut {
  width: 46px;
  height: 42px;
  font-size: 25px;
  color: var(--dim);
}
.inner {
  flex: 1;
  min-height: 0;
  padding: 16px;
}
.hud {
  position: absolute;
  inset: 0 0 auto;
  padding: 9px 10px 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
  pointer-events: none;
  z-index: 4;
}
.hud > *, .strip > * {
  pointer-events: auto;
}
.strip {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  pointer-events: none;
}
.self {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 3px 12px 3px 3px;
  background: #1b120ce0;
  border: 1.5px solid var(--edge);
  border-radius: 30px 8px 8px 30px;
}
.level {
  position: absolute;
  left: 38px;
  bottom: 0;
  min-width: 23px;
  padding: 1px 4px;
  border-radius: 11px;
  background: var(--gold);
  color: #22140a;
  font-weight: 700;
  font-size: 14px;
  line-height: 1.25;
  text-align: center;
}
.bars {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 118px;
  margin-left: 6px;
}
.bars .meter {
  height: 10px;
}
.bars .xp {
  height: 7px;
}
.purse {
  display: flex;
  align-items: center;
  gap: 5px;
  font-weight: 700;
  color: var(--bright);
}
.strip .purse {
  margin-left: auto;
  padding: 6px 11px;
  border-radius: 6px;
  background: #1b120ce0;
}
.round {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 25px;
  border-radius: 50%;
  background: #1b120ce0;
  border: 1.5px solid var(--edge);
  color: var(--bright);
}
.goal {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(400px, 100%);
  padding: 7px 8px 7px 12px;
  border-radius: 6px;
  background: #1b120ce0;
  border: 1.5px solid var(--edge);
  line-height: 1.2;
  text-align: left;
}
.what {
  flex: 1;
  text-align: left;
}
.what b {
  display: block;
  font: 700 17px/1.1 Almendra, serif;
  color: var(--bright);
}
.what span {
  font-size: 15px;
}
.bell {
  border-color: var(--gold);
  min-height: 42px;
}
.bell > svg, .bell > .iconify {
  font-size: 22px;
  color: var(--bright);
}
.mates {
  display: flex;
  gap: 5px;
}
.hunting {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 7px 6px 13px;
  background: #1b120cf0;
  border: 1.5px solid var(--edge);
  border-radius: 7px;
  white-space: nowrap;
  z-index: 5;
}
.notes {
  position: absolute;
  left: 50%;
  top: 31%;
  transform: translateX(-50%);
  width: min(380px, calc(100% - 24px));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  pointer-events: none;
  z-index: 9;
}
.note {
  display: flex;
  gap: 6px;
  padding: 8px 14px;
  background: #1b120cf2;
  border: 1.5px solid var(--edge);
  border-radius: 6px;
  text-align: center;
  font-weight: 700;
}
.note.no {
  border-color: #a8452f;
}
.pic {
  width: 46px;
}
.risen {
  position: absolute;
  inset: 24% 0 auto;
  text-align: center;
  pointer-events: none;
  z-index: 9;
  text-shadow: 0 2px 6px #000, 0 0 22px #000;
  font-weight: 700;
  font-size: 18px;
}
.risen h2 {
  font-size: 52px;
  color: var(--bright);
  animation: rise 0.6s cubic-bezier(0.2, 1.4, 0.4, 1);
}
@keyframes rise {
  from {
    transform: scale(0.4);
  }
}
.lost {
  position: absolute;
  inset: auto 0 20%;
  text-align: center;
  font-weight: 700;
  text-shadow: 0 1px 4px #000, 0 0 12px #000;
  z-index: 9;
}
@container aur (min-aspect-ratio: 1/1) {
  .world {
    grid-template-rows: minmax(0, 1fr);
    grid-template-columns: 74px minmax(0, 1fr);
  }
  .world.open {
    grid-template-columns: 74px minmax(0, 1fr) clamp(330px, 38cqw, 470px);
  }
  .view {
    grid-area: 1 / 2;
  }
  .panel {
    grid-area: 1 / 3;
    border-left: 2px solid var(--edge);
  }
  .tabs {
    grid-area: 1 / 1;
    grid-auto-flow: row;
    grid-auto-columns: 1fr;
    align-content: start;
    border-top: 0;
    border-right: 2px solid var(--edge);
    padding: 6px 0 0 env(safe-area-inset-left);
  }
  .tabs button {
    min-height: 62px;
    justify-content: center;
  }
  .hud {
    padding: 12px 14px 0;
  }
  .strip {
    width: 100%;
  }
}
@container aur (min-aspect-ratio: 1/1) and (max-height: 480px) {
  .world, .world.open {
    grid-template-columns: 58px minmax(0, 1fr);
  }
  .world.open {
    grid-template-columns: 58px minmax(0, 1fr) minmax(330px, 54cqw);
  }
  .tabs {
    align-content: stretch;
    padding-top: 0;
  }
  .tabs button {
    min-height: 0;
    font-size: 12px;
    padding: 3px 0;
  }
  .tabs button > svg, .tabs button > .iconify {
    font-size: 21px;
  }
  .panel header {
    padding-block: 2px;
  }
  .panel header h2 {
    font-size: 21px;
  }
  .notes {
    top: 24%;
  }
}
</style>
