<script setup lang="ts">
import { gameBySlug } from '~/catalog'
import { CHANCES, PRICE } from '~/utils/finds'

/** On your own page: the packs that wait, and every picture with what you found so far. */
const { shelf, unboxing, load } = useFinds()
onMounted(load)
const pictures = computed(() => {
  const all = (shelf.value?.pictures ?? []).map(picture => ({
    ...picture, have: picture.finds.filter(({ have }) => have).map(({ id }) => id),
    from: picture.games.map(game => gameBySlug(game)?.label).join(', ') || 'The whole site',
    table: picture.id === shelf.value?.table
  }))
  // The one on your table first, then the fullest.
  return all.sort((a, b) => Number(b.table) - Number(a.table) || b.have.length - a.have.length)
})
const found = computed(() => pictures.value.reduce((sum, { have }) => sum + have.length, 0))
const spares = computed(() => shelf.value?.spares ?? 0)
</script>

<template>
  <section v-if="shelf" class="pictures">
    <h2>Your pictures</h2>
    <p>{{ found }} of {{ pictures.length * 12 }} finds, {{ spares }} {{ spares === 1 ? 'spare' : 'spares' }}. Now and then a game brings a pack, and every pack holds a find that fits in one of these.{{ spares >= PRICE ? ` Three spares buy any find you miss: open a picture and pick one.` : '' }}</p>
    <div v-if="shelf.boxes.length" class="waiting" data-on="ink">
      <FindPack :game="shelf.boxes[0]!" :count="shelf.boxes.length" />
      <p><b>{{ shelf.boxes.length === 1 ? 'A pack to open.' : `${shelf.boxes.length} packs to open.` }}</b><br>They wait as long as you like.</p>
      <Button icon="mdi:package-variant" @click="unboxing = shelf.boxes[0]">Open {{ shelf.boxes.length === 1 ? 'it' : 'one' }}</Button>
    </div>
    <ul>
      <li v-for="picture in pictures" :key="picture.id">
        <span v-if="picture.table" class="flag">On your table</span>
        <span v-else-if="picture.have.length === 12" class="flag done">Complete</span>
        <NuxtLink :to="`/pictures/${picture.id}`">
          <span class="frame" :data-on="picture.on" :style="{ '--ground': picture.ground }">
            <FindPicture :id="picture.id" :title="picture.title" :have="picture.have" />
            <span class="plate"><h3>{{ picture.title }}</h3><span>{{ picture.from }}</span></span>
          </span>
          <span class="far"><LevelBar :have="picture.have.length / 12" /><b>{{ picture.have.length }} of 12</b></span>
        </NuxtLink>
      </li>
    </ul>
    <p class="odds">Of a hundred packs, {{ CHANCES.common }} hold a common find, {{ CHANCES.uncommon }} an uncommon one and {{ CHANCES.rare }} a rare one. Half of them are for the picture of the game you played, the other half for the one on your table. Packs come from playing and can’t be bought.</p>
  </section>
</template>

<style scoped>
.pictures {
  margin-bottom: 56px;
}
h2 {
  margin-bottom: 10px;
  font-size: clamp(26px, 3vw, 38px);
}
p {
  max-width: 62ch;
}
.waiting {
  --box: 92px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 24px;
  width: fit-content;
  margin-top: 22px;
  padding: 16px 20px;
  color: var(--on);
  background: var(--color-sulphur);
  border: 2px solid var(--color-ink);
  border-radius: 12px;
}
.waiting p {
  line-height: 1.3;
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
  gap: 34px 26px;
  margin-top: 34px;
}
li {
  position: relative;
}
a {
  display: block;
}
.frame {
  position: relative;
  z-index: 1;
  display: block;
  color: var(--on);
  background: var(--ground);
  overflow: hidden;
  border: 2px solid var(--line);
  border-radius: 12px;
  transition: transform 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
a:hover .frame,
a:focus-visible .frame {
  transform: translateY(-6px);
}
.plate {
  display: block;
  padding: 10px 12px 12px;
  font: 500 17px/1.2 var(--font-label);
  text-align: center;
}
h3 {
  margin-bottom: 3px;
  font-size: 22px;
}
.far {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  font: 700 17px/1 var(--font-label);
}
.flag {
  position: absolute;
  top: -15px;
  left: -8px;
  z-index: 2;
  padding: 6px 9px;
  font: 700 16px/1 var(--font-body);
  color: var(--color-paper);
  background: var(--color-match);
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.flag.done {
  color: var(--color-ink);
  background: var(--color-sulphur);
}
.odds {
  margin-top: 30px;
}
/* Two beside each other on a phone, or you scroll for ages. */
@media (max-width: 640px) {
  ul {
    grid-template-columns: 1fr 1fr;
    gap: 30px 12px;
  }
  .plate {
    padding: 8px 4px 10px;
    font-size: 16px;
  }
  h3 {
    font-size: 17px;
  }
}
</style>
