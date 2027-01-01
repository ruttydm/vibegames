<script setup lang="ts">
import DigPic from './DigPic.vue'
import { CHAPTERS, done, open, type Entry } from './notebook'
import { GUNS, MAPS } from './rules'

/** The notebook: everybody you met, every golden gun and every deed, for as long as this browser remembers. */
const emit = defineEmits<{ close: [] }>()
const book = open()
const el = useTemplateRef('el')
onMounted(() => el.value?.focus())
const chapter = ref<(typeof CHAPTERS)[number]['id']>('deeds')
const entries = computed(() => CHAPTERS.find(({ id }) => id === chapter.value)!.entries as readonly Entry[])
const count = (list: readonly Entry[]) => list.filter(entry => done(book, entry)).length
/** What the picture of a deed shows */
const DEED: Record<string, string> = {
  first: 'lamp', tenth: 'built:bell', hundred: 'own:moon', dug: 'own:ditch', dug2: 'weapon:spade', built: 'fence', mended: 'own:spot', buried: 'grave:shut', burned: 'own:fire', felled: 'zed:villager', felled2: 'zed:butcher',
  spaded: 'weapon:spade', shocked: 'turret:coil', heated: 'weapon:burner', trapped: 'own:jaws', raked: 'own:rake', slung: 'turret:catapult', water: 'own:water', oil: 'own:oil', soup: 'built:kitchen', teethOut: 'own:moon',
  crates: 'own:card', lifted: 'own:heart', dog: 'dog:', friend: 'zed:friend', habit: 'own:pair', closed: 'own:dynamite', closed2: 'grave:shut', boss: 'zed:ploughman', bosses: 'zed:mayor', won: 'zed:landlord', petrol: 'own:petrol', alarm: 'own:alarm', lie: 'person:0'
}
const picture = (entry: Entry) => {
  const [kind, id = ''] = entry.id.split(':') as [string, string?]
  return kind === 'met' ? `zed:${id}` : kind === 'gold' ? `weapon:${GUNS.find(gun => gun.id === id)!.id}` : kind === 'card' ? 'own:moon' : DEED[kind] ?? 'own:tooth'
}
const best = MAPS.filter(({ id }) => book.best[id]).map(({ id, name }) => `${name}: night ${book.best[id]}`).join('. ')
</script>

<template>
  <section ref="el" class="shelf panel" role="dialog" aria-label="Notebook" tabindex="-1">
    <header>
      <h2>Notebook</h2>
      <p>{{ best ? best + '.' : 'Empty, for now.' }}</p>
      <button class="push" aria-label="Close" @click="emit('close')">✕</button>
    </header>
    <nav>
      <button v-for="{ id, name, entries: list } in CHAPTERS" :key="id" class="push" :class="{ gold: id === chapter }" :aria-pressed="id === chapter" @click="chapter = id">{{ name }} <small>{{ count(list) }}/{{ list.length }}</small></button>
    </nav>
    <ul>
      <li v-for="entry in entries" :key="entry.id" class="tile" :class="{ shut: !done(book, entry) }">
        <span class="art"><DigPic :of="picture(entry)" :size="2" :max="58" /></span>
        <span>
          <h3>{{ done(book, entry) || !entry.secret ? entry.name : '???' }}</h3>
          <p>{{ done(book, entry) || (!entry.secret && chapter !== 'walks' && chapter !== 'leads') ? entry.what : chapter === 'walks' || chapter === 'leads' ? 'You haven’t beaten this one yet.' : 'You will know when it happens.' }}</p>
          <i v-if="!done(book, entry) && entry.goal > 1 && !entry.secret"><b :style="{ width: Math.min(1, (book.counts[entry.count] ?? 0) / entry.goal) * 100 + '%' }" /><small>{{ Math.floor(book.counts[entry.count] ?? 0) }} of {{ entry.goal }}</small></i>
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.shelf {
  z-index: 5;
}
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
}
nav .push {
  min-height: 44px;
  padding-inline: 8px;
  border-image-source: var(--card);
}
nav .gold {
  border-image-source: var(--gold);
}
nav small {
  font-size: 18px;
  opacity: 0.75;
}
ul {
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
}
li {
  display: grid;
  grid-template-columns: 76px 1fr;
  align-items: center;
  gap: 10px;
  padding: 4px 6px;
}
.art {
  display: grid;
  place-items: center;
  align-self: stretch;
  min-height: 64px;
  background: #1a132680;
}
.shut .art img {
  filter: brightness(0) opacity(0.55);
}
h3 {
  font: 400 26px/1 var(--font-label);
}
.shut h3 {
  color: var(--px-dim);
}
i {
  position: relative;
  display: block;
  height: 20px;
  margin-top: 4px;
  background: var(--px-ink);
}
i b {
  position: absolute;
  inset: 0 auto 0 0;
  background: #6a5ca6;
}
i small {
  position: relative;
  padding-left: 6px;
  font-size: 18px;
  font-style: normal;
  line-height: 20px;
}
</style>
